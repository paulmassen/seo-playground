// Google Reviews — collects finished DataForSEO tasks. Takes an explicit project ID so the worker can
// run it for every project, not only for the one open in a browser.
import { getPendingReviewsTasksForProject, updateReviewsTaskForProject } from '@/lib/db';

interface TaskGetResponse {
  cost?: number;
  tasks?: Array<{
    status_code?: number;
    cost?: number;
    result_count?: number;
    result?: Array<Record<string, unknown> & { items?: unknown[] | null; total_count?: number }> | null;
  }>;
}

const META_FIELDS = [
  'place_id', 'title', 'category', 'additional_categories', 'description', 'address', 'phone', 'website', 'url',
  'rating', 'popular_times', 'popular_times_by_day', 'total_count',
];
const STILL_RUNNING = new Set([20100, 40601, 40602]);
/** Google returned no review for this business. */
const NO_RESULTS = 40102;

export interface CollectOutcome { pending: number; completed: number; failed: number }

const inFlight = new Map<string, Promise<CollectOutcome>>();

/** Concurrent callers (worker, open pages) share one pass per project. */
export function collectGoogleReviews(projectId: string, credentials: { login: string; pass: string }): Promise<CollectOutcome> {
  const existing = inFlight.get(projectId);
  if (existing) return existing;
  const operation = collectOnce(projectId, credentials).finally(() => inFlight.delete(projectId));
  inFlight.set(projectId, operation);
  return operation;
}

async function collectOnce(projectId: string, credentials: { login: string; pass: string }): Promise<CollectOutcome> {
  const pending = getPendingReviewsTasksForProject(projectId);
  const outcome: CollectOutcome = { pending: pending.length, completed: 0, failed: 0 };
  const auth = btoa(`${credentials.login}:${credentials.pass}`);

  for (const entry of pending) {
    // Asked directly rather than through tasks_ready, which forgets tasks after a few days.
    let data: TaskGetResponse;
    try {
      const response = await fetch(`https://api.dataforseo.com/v3/business_data/google/reviews/task_get/${entry.id}`, {
        headers: { Authorization: `Basic ${auth}` }, cache: 'no-store', signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) continue;
      data = await response.json() as TaskGetResponse;
    } catch {
      continue; // Retried on the next pass.
    }
    const task = data.tasks?.[0];
    if (!task?.status_code || STILL_RUNNING.has(task.status_code)) continue;
    outcome.pending -= 1;
    if (task.status_code !== 20000 && task.status_code !== NO_RESULTS) {
      updateReviewsTaskForProject(projectId, entry.id, 'error', []);
      outcome.failed += 1;
      continue;
    }

    const result = task.result?.[0];
    const items = result?.items ?? [];
    const meta = Object.fromEntries(META_FIELDS.map((field) => [field, result?.[field]]));
    // Task-level cost first; 0 means "not reported", which keeps the task_post cost.
    updateReviewsTaskForProject(
      projectId, entry.id, 'ready', items, task.cost || data.cost || undefined,
      result?.total_count ?? task.result_count ?? items.length, meta,
    );
    outcome.completed += 1;
  }
  return outcome;
}
