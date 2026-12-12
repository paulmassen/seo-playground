'use server';

import { runWithCurrentProject } from '@/lib/db';

import {
  getCredentials, getTrackedKeywords, addTrackedKeyword, setGoogleVerificationEnabled,
  removeTrackedKeyword, getSetting, setSetting,
  addTargetDomain, removeTargetDomain, getCurrentProject,
  saveRankTrackerSchedule, deleteRankTrackerSchedule, getRankTopResultsHistory,
  setTrackedKeywordsAiMode, getAiModeDetails,
  type RankTopResultsCheck, type AiModeCheckDetail,
} from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { parseRankDepth } from '@/lib/rank-pricing';
import { queueRankChecksForProject } from '@/lib/rank-queue';
import { queueAiModeChecksForProject } from '@/lib/ai-mode';

export type StartCheckResult = { error: string } | null;

/**
 * Starts the paid checks confirmed in the dialog: one keyword (`id`), one domain (`domain`), or the
 * whole project. The depth is saved for the project, so daily tracking uses it too; the speed only
 * applies to this run. Keywords that opted in also get a Google AI Mode check, always Standard.
 */
export async function startCheckAction(formData: FormData): Promise<StartCheckResult> {
  return runWithCurrentProject(async () => {
    const credentials = getCredentials();
    if (!credentials) return { error: 'Configure your DataForSEO credentials in Settings first.' };
    const id = Number(formData.get('id'));
    const domain = String(formData.get('domain') ?? '').trim();
    const keywords = getTrackedKeywords().filter((keyword) => (id ? keyword.id === id : !domain || keyword.domain === domain));
    if (keywords.length === 0) return { error: 'There is no keyword to check.' };

    const depth = parseRankDepth(formData.get('depth'), parseRankDepth(getSetting('rank_tracker_depth')));
    setSetting('rank_tracker_depth', String(depth));
    const projectId = getCurrentProject().id;
    const result = await queueRankChecksForProject(projectId, keywords, credentials, depth, formData.get('speed') === 'priority' ? 'priority' : 'standard');
    if (result.failed && result.queued === 0) {
      revalidatePath('/dashboard/rank-tracker');
      return { error: 'DataForSEO did not accept the checks. Open the notification bell for details.' };
    }
    const aiKeywords = keywords.filter((keyword) => keyword.aiMode);
    if (aiKeywords.length > 0) await queueAiModeChecksForProject(projectId, aiKeywords, credentials);
    revalidatePath('/dashboard/rank-tracker');
    return null;
  });
}

export async function setVerificationAction(formData: FormData) {
  return runWithCurrentProject(async () => {
    setGoogleVerificationEnabled(formData.get('enabled') === '1');
    revalidatePath('/dashboard/rank-tracker');
  });
}

export async function saveRankScheduleAction(formData: FormData) {
  return runWithCurrentProject(async () => {
    const enabled = formData.get('enabled') === 'on';
    if (!enabled) deleteRankTrackerSchedule();
    else {
      saveRankTrackerSchedule({
        timeOfDay: String(formData.get('time_of_day') ?? '08:00'),
        timeZone: String(formData.get('time_zone') ?? 'UTC'),
      });
    }
    revalidatePath('/dashboard/rank-tracker');
  });
}

export async function addDomainAction(formData: FormData) {
  return runWithCurrentProject(async () => {
    const domain = (formData.get('domain') as string)?.trim();
    if (!domain) return;
    addTargetDomain(domain);
    revalidatePath('/dashboard/rank-tracker');
    redirect(`/dashboard/rank-tracker?domain=${encodeURIComponent(domain.toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, ''))}`);
  });
}

export async function removeDomainAction(formData: FormData) {
  return runWithCurrentProject(async () => {
    const domain = formData.get('domain') as string;
    if (!domain) return;
    removeTargetDomain(domain);
    redirect('/dashboard/rank-tracker');
  });
}

export async function addKeywordAction(formData: FormData) {
  return runWithCurrentProject(async () => {
    const raw = (formData.get('keywords') as string) ?? '';
    const domain = (formData.get('domain') as string)?.trim();
    const location = (formData.get('location') as string)?.trim() || 'France';
    const language = (formData.get('language') as string)?.trim() || 'French';

    if (!domain) return;
    addTargetDomain(domain);

    const kwList = raw.split('\n').map((k) => k.trim()).filter(Boolean).slice(0, 50);
    if (kwList.length === 0) return;
    const aiMode = formData.get('ai_mode') === 'on';

    // Adding only saves the keywords, so they show up at once. Checking is a separate step (Queue, or ↻ on a row).
    const ids = kwList.map((keyword) => addTrackedKeyword(keyword, domain, location, language));
    if (aiMode) setTrackedKeywordsAiMode(ids, true);
    revalidatePath('/dashboard/rank-tracker');
  });
}

export async function removeKeywordAction(formData: FormData) {
  return runWithCurrentProject(async () => {
    const id = Number(formData.get('id'));
    if (!id) return;
    removeTrackedKeyword(id);
    revalidatePath('/dashboard/rank-tracker');
  });
}

/** Loaded when a keyword row is expanded, so the list page does not carry ten results per check. */
export async function getTopResultsAction(keywordId: number): Promise<RankTopResultsCheck[]> {
  return runWithCurrentProject(async () => {
    if (!Number.isInteger(keywordId) || keywordId <= 0) return [];
    return getRankTopResultsHistory(keywordId, 30);
  });
}

export async function setAiModeAction(formData: FormData) {
  return runWithCurrentProject(async () => {
    const id = Number(formData.get('id'));
    if (!Number.isInteger(id) || id <= 0) return;
    setTrackedKeywordsAiMode([id], formData.get('enabled') === '1');
    revalidatePath('/dashboard/rank-tracker');
  });
}

/** Turns Google AI Mode tracking on or off for every keyword of a domain. */
export async function setDomainAiModeAction(formData: FormData) {
  return runWithCurrentProject(async () => {
    const domain = (formData.get('domain') as string | null)?.trim();
    if (!domain) return;
    const ids = getTrackedKeywords().filter((k) => k.domain === domain).map((k) => k.id);
    setTrackedKeywordsAiMode(ids, formData.get('enabled') === '1');
    revalidatePath('/dashboard/rank-tracker');
  });
}

/** Saved AI Mode answers and sources, loaded when a keyword row is expanded. */
export async function getAiModeDetailsAction(keywordId: number): Promise<AiModeCheckDetail[]> {
  return runWithCurrentProject(async () => {
    if (!Number.isInteger(keywordId) || keywordId <= 0) return [];
    return getAiModeDetails(keywordId, 30);
  });
}
