import { randomUUID } from 'crypto';
import { readFileSync } from 'fs';
import { NextRequest, NextResponse } from 'next/server';
import {
  claimDueGridSchedules, claimDueRankTrackerSchedules, claimDuePromptTrackerSchedules, getCredentials, getPendingGridEntriesForProject,
  getProjects, getTrackedKeywordsForProject, getTrackedPrompts, retryClaimedGridSchedule, retryClaimedRankTrackerSchedule, saveGridSearchPendingForProject, type DuePromptTrackerSchedule, type GridSearchEntry,
} from '@/lib/db';
import { runPromptChecks } from '@/lib/prompt-tracker';
import { postGridTasksQueue } from '@/app/dashboard/local-finder/grid-api';
import { collectGridProgress } from '@/lib/grid-progress';
import { collectRankProgress } from '@/lib/rank-progress';
import { queueStandardRankChecksForProject } from '@/lib/rank-queue';
import { collectReviewTasks } from '@/lib/review-velocity-tasks';
import { collectGoogleReviews } from '@/lib/google-reviews-tasks';
import { collectSiteAudits } from '@/lib/site-audit-tasks';
import { collectAiModeProgress, queueAiModeChecksForProject } from '@/lib/ai-mode';

export const dynamic = 'force-dynamic';

function getCronSecret() {
  if (process.env.CRON_SECRET?.trim()) return process.env.CRON_SECRET.trim();
  if (!process.env.CRON_SECRET_FILE) return null;
  try {
    return readFileSync(process.env.CRON_SECRET_FILE, 'utf8').trim() || null;
  } catch {
    return null;
  }
}

function isAuthorized(request: NextRequest) {
  const secret = getCronSecret();
  if (!secret) return false;
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? request.headers.get('x-cron-secret');
  return token === secret;
}

// One pass at a time per process. A pass walks every project sequentially and can
// outlast the worker interval; overlapping passes would only queue duplicate polling.
let passInProgress = false;

/**
 * Invoke this endpoint every 5–15 minutes from the platform scheduler. It claims
 * all due schedules before posting them to DataForSEO, so overlapping cron calls
 * cannot produce duplicate Geo-grid or Rank Tracker runs.
 */
export async function POST(request: NextRequest) {
  if (!getCronSecret()) {
    return NextResponse.json({ error: 'The Geo-grid worker secret is not configured.' }, { status: 503 });
  }
  if (!isAuthorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const credentials = getCredentials();
  if (!credentials) return NextResponse.json({ error: 'DataForSEO credentials are not configured.' }, { status: 503 });

  if (passInProgress) return NextResponse.json({ busy: true });
  passInProgress = true;
  try {
    return NextResponse.json(await runPass(credentials));
  } finally {
    passInProgress = false;
  }
}

async function runPass(credentials: { login: string; pass: string }) {

  const due = claimDueGridSchedules();
  const dueRankSchedules = claimDueRankTrackerSchedules();
  const started: string[] = [];
  const failed: Array<{ seriesId: string; error: string }> = [];

  let gridRetries = 0;
  for (const schedule of due) {
    try {
      const result = await postGridTasksQueue(
        schedule.keyword, schedule.center, schedule.grid_size, schedule.spacing_km, schedule.language,
        credentials.login, credentials.pass, schedule.queue_mode === 'priority' ? 'priority' : 'standard',
        schedule.layout, schedule.depth,
      );
      if (result.error) failed.push({ seriesId: schedule.series_id, error: result.error });
      if (result.taskPoints.length === 0) {
        // Nothing was queued or billed, so the slot can safely be attempted again.
        if (retryClaimedGridSchedule(schedule.projectId, schedule)) gridRetries += 1;
        continue;
      }
      // A partial post is kept as-is: re-posting would bill the queued points twice.
      const entry: GridSearchEntry = {
        id: randomUUID(),
        series_id: schedule.series_id,
        ts: Date.now(),
        keyword: schedule.keyword,
        target: schedule.target,
        center: schedule.center,
        grid_size: schedule.grid_size,
        spacing_km: schedule.spacing_km,
        language: schedule.language,
        status: 'pending',
        queue_mode: schedule.queue_mode,
        layout: schedule.layout,
        depth: schedule.depth,
        cost: result.cost,
      };
      saveGridSearchPendingForProject(schedule.projectId, entry, result.taskPoints);
      started.push(entry.id);
    } catch (error) {
      // postGridTasksQueue reports API failures itself, so this is a local failure after
      // posting; retrying would bill the same points again.
      failed.push({ seriesId: schedule.series_id, error: error instanceof Error ? error.message : 'Could not start grid run.' });
    }
  }

  let rankScheduled = 0;
  let rankScheduleRetries = 0;
  let aiModeScheduled = 0;
  for (const schedule of dueRankSchedules) {
    try {
      const result = await queueStandardRankChecksForProject(
        schedule.projectId,
        getTrackedKeywordsForProject(schedule.projectId),
        credentials,
        parseInt(schedule.depth, 10) || 20,
      );
      rankScheduled += result.queued;
      // Only a run that queued nothing is retried: after a partial one, the accepted keywords would
      // be billed again on every retry. Rejected keywords are announced as failed by the bell.
      if (result.failed && result.queued === 0 && retryClaimedRankTrackerSchedule(schedule.projectId, schedule.nextRunAt)) {
        rankScheduleRetries += 1;
        continue;
      }
      // AI Mode is opt-in per keyword. A failure here does not reopen the schedule: the organic
      // checks were already posted, and retrying would bill them twice.
      try {
        const aiKeywords = getTrackedKeywordsForProject(schedule.projectId).filter((keyword) => keyword.aiMode);
        aiModeScheduled += (await queueAiModeChecksForProject(schedule.projectId, aiKeywords, credentials)).queued;
      } catch {
        // Recorded as failed tasks by the queue; nothing to retry.
      }
    } catch {
      // The queue reports API failures itself, so this is a local failure that may follow a billed post.
    }
  }

  let pendingChecked = 0;
  let completed = 0;
  let rankPendingChecked = 0;
  let rankCompleted = 0;
  let rankFailed = 0;
  let aiModeCompleted = 0;
  let reviewVelocityCompleted = 0;
  let googleReviewsCompleted = 0;
  let siteAuditsCompleted = 0;
  for (const project of getProjects()) {
    const pending = getPendingGridEntriesForProject(project.id);
    for (const entry of pending) {
      try {
        const status = await collectGridProgress(project.id, entry, credentials);
        pendingChecked += 1;
        if (status.status === 'done') completed += 1;
      } catch {
        // A temporary DataForSEO failure is retried by the next cron invocation.
      }
    }
    try {
      const rankProgress = await collectRankProgress(project.id, credentials);
      rankPendingChecked += rankProgress.pending;
      rankCompleted += rankProgress.completed;
      rankFailed += rankProgress.failed;
    } catch {
      // A temporary API failure leaves local rank tasks pending for the next worker pass.
    }
    try {
      const aiProgress = await collectAiModeProgress(project.id, credentials);
      aiModeCompleted += aiProgress.completed;
    } catch {
      // Same: pending AI Mode tasks are collected on the next pass.
    }
    try {
      reviewVelocityCompleted += (await collectReviewTasks(project.id, credentials, null)).completed;
    } catch {
      // Same for Review Velocity.
    }
    try {
      googleReviewsCompleted += (await collectGoogleReviews(project.id, credentials)).completed;
    } catch {
      // Same for Google Reviews.
    }
    try {
      siteAuditsCompleted += await collectSiteAudits(project.id, credentials);
    } catch {
      // Same for Site Audit.
    }
  }

  // Not awaited: answers come one by one and can take minutes, which would hold back the Geo-grid and
  // Rank Tracker runs of the next passes. Claiming already prevents a second run of the same batch.
  const duePromptSchedules = claimDuePromptTrackerSchedules();
  if (duePromptSchedules.length > 0) void runDuePrompts(duePromptSchedules, credentials);

  return {
    due: due.length, started, failed, gridRetries, pendingChecked, completed,
    rankSchedulesDue: dueRankSchedules.length, rankScheduled, rankScheduleRetries, rankPendingChecked, rankCompleted, rankFailed,
    aiModeScheduled, aiModeCompleted, reviewVelocityCompleted, googleReviewsCompleted, siteAuditsCompleted,
    promptSchedulesDue: duePromptSchedules.length,
  };
}

/** A failed run is not retried: the calls already made would be billed again. */
async function runDuePrompts(schedules: DuePromptTrackerSchedule[], credentials: { login: string; pass: string }) {
  for (const schedule of schedules) {
    try {
      const summary = await runPromptChecks(getTrackedPrompts(schedule.projectId), credentials, schedule.projectId);
      console.info(`[prompt-tracker] Scheduled run finished: checks=${summary.ran} failed=${summary.failed}`);
    } catch (error) {
      console.error('[prompt-tracker] Scheduled run failed:', error);
    }
  }
}
