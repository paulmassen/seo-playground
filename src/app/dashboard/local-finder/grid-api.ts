import type { GridPoint, GridLocalItem, GridTaskPoint } from '@/lib/db';
import { matchesGridTarget, parseTargetCid } from '@/lib/grid-target';
import { RESOLVE_GOTO_TIMEOUT_MS } from '@/lib/google-verification';
import { DEFAULT_GRID_LAYOUT, generateGridCoords, gridLayoutKey, type GridLayout } from '@/lib/grid-layout';
import { organicLocalPack } from '@/lib/grid-local-pack';
import { LEGACY_GRID_DEPTH, liveGridPace, type GridDepth } from '@/lib/grid-pricing';

export interface LocalPackItem {
  type: string;
  rank_group: number;
  rank_absolute: number;
  title?: string;
  description?: string;
  domain?: string;
  url?: string;
  phone?: string;
  booking_url?: string;
  is_paid?: boolean;
  rating?: { value?: number; votes_count?: number; rating_max?: number };
  cid?: string;
}

/** Runs `fn` over `items` with at most `limit` calls in flight at once. */
async function mapWithConcurrency<T, R>(
  items: T[], limit: number, fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function requestGridPoint(
  keyword: string, lat: number, lng: number, language: string, auth: string, depth: GridDepth, resolveUrls: boolean,
): Promise<{ items: LocalPackItem[]; cost: number; error?: string }> {
  let res: Response;
  try {
    res = await fetch('https://api.dataforseo.com/v3/serp/google/local_finder/live/advanced', {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([{
        keyword,
        location_coordinate: `${lat.toFixed(6)},${lng.toFixed(6)}`,
        language_name: language,
        depth,
        resolve_goto_urls: resolveUrls,
      }]),
      signal: AbortSignal.timeout(resolveUrls ? RESOLVE_GOTO_TIMEOUT_MS : 45_000),
    });
  } catch (e) {
    return { items: [], cost: 0, error: e instanceof Error ? e.name : 'fetch failed' };
  }
  if (!res.ok) return { items: [], cost: 0, error: `HTTP ${res.status}` };
  const data = await res.json() as {
    tasks?: Array<{ status_code?: number; status_message?: string; cost?: number; result?: Array<{ items?: LocalPackItem[] }> }>;
  };
  const task = data?.tasks?.[0];
  if (!task || task.status_code !== 20000) {
    return { items: [], cost: 0, error: task?.status_message ?? 'no task in response' };
  }
  const items = organicLocalPack(task.result?.[0]?.items ?? []);
  return { items, cost: task.cost ?? 0 };
}

export async function fetchOneGridPoint(
  keyword: string, lat: number, lng: number, language: string, auth: string, depth: GridDepth = LEGACY_GRID_DEPTH,
  resolveUrls = true,
): Promise<{ items: LocalPackItem[]; cost: number }> {
  let result = await requestGridPoint(keyword, lat, lng, language, auth, depth, resolveUrls);
  if (result.error) {
    // Transient failures (timeouts, rate limiting) are common under concurrent load; retry once.
    result = await requestGridPoint(keyword, lat, lng, language, auth, depth, resolveUrls);
  }
  return { items: result.items, cost: result.cost };
}

export async function fetchGridSearch(
  keyword: string, center: string, gridSize: number, spacingKm: number,
  language: string, target: string, login: string, pass: string, layout: GridLayout = DEFAULT_GRID_LAYOUT,
  depth: GridDepth = LEGACY_GRID_DEPTH,
): Promise<{ results: GridPoint[]; cost: number; error?: string }> {
  const parts = center.split(',').map(Number);
  if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) {
    return { results: [], cost: 0, error: 'Invalid coordinates.' };
  }
  const [centerLat, centerLng] = parts;
  const coords = generateGridCoords(centerLat, centerLng, gridSize, spacingKm, layout);
  const auth = btoa(`${login}:${pass}`);

  // Live leaves about half of Google's redirect URLs unresolved, which hides the website of a listing.
  // A target picked from Google Maps is matched by its CID, so it skips the slower resolution.
  const resolveUrls = parseTargetCid(target) === null;
  const pointResults = await mapWithConcurrency(
    coords, liveGridPace(resolveUrls).concurrency,
    async ({ row, col, lat, lng }) => {
      const { items: rawItems, cost } = await fetchOneGridPoint(keyword, lat, lng, language, auth, depth, resolveUrls);

      const isTarget = (item: LocalPackItem) => matchesGridTarget(target, item);

      const match = rawItems.find(isTarget);
      const items: GridLocalItem[] = rawItems.slice(0, 20).map((item) => ({
        rank_group: item.rank_group,
        title: item.title ?? '—',
        domain: item.domain,
        url: item.url,
        cid: item.cid,
        rating_value: item.rating?.value,
        rating_votes: item.rating?.votes_count,
        is_target: isTarget(item),
      }));

      return { point: { row, col, lat, lng, rank: match ? match.rank_group : null, items }, cost };
    },
  );

  const results = pointResults.map((r) => r.point);
  const totalCost = pointResults.reduce((s, r) => s + r.cost, 0);
  return { results, cost: totalCost };
}

export async function postGridTasksQueue(
  keyword: string, center: string, gridSize: number, spacingKm: number,
  language: string, login: string, pass: string, priorityMode: 'priority' | 'standard' = 'standard',
  layout: GridLayout = DEFAULT_GRID_LAYOUT, depth: GridDepth = LEGACY_GRID_DEPTH,
): Promise<{ taskPoints: GridTaskPoint[]; cost: number; error?: string }> {
  const parts = center.split(',').map(Number);
  if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) {
    return { taskPoints: [], cost: 0, error: 'Invalid coordinates.' };
  }
  const [centerLat, centerLng] = parts;
  const coords = generateGridCoords(centerLat, centerLng, gridSize, spacingKm, layout);
  const auth = btoa(`${login}:${pass}`);
  // DataForSEO: priority=2 processes the task faster for a higher per-task cost; priority=1 is the default standard queue.
  const priority = priorityMode === 'priority' ? 2 : 1;

  const CHUNK = 100;
  const allTaskPoints: GridTaskPoint[] = [];
  let totalCost = 0;
  let rejection: string | undefined;

  for (let i = 0; i < coords.length; i += CHUNK) {
    const chunk = coords.slice(i, i + CHUNK);
    const body = chunk.map(({ lat, lng }) => ({
      keyword,
      location_coordinate: `${lat.toFixed(6)},${lng.toFixed(6)}`,
      language_name: language,
      depth,
      priority,
      // Standard tasks resolve Google's redirect URLs by themselves; Priority tasks only when asked.
      ...(priority === 2 && { resolve_goto_urls: true }),
    }));
    // On failure, still return the chunks already posted: those tasks are billed, and
    // callers keep them as a partial run rather than losing them or posting them twice.
    let data: { status_message?: string; tasks?: Array<{ id?: string; status_code?: number; status_message?: string; cost?: number }> | null };
    try {
      const res = await fetch('https://api.dataforseo.com/v3/serp/google/local_finder/task_post', {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) return { taskPoints: allTaskPoints, cost: totalCost, error: `API error ${res.status}` };
      data = await res.json();
    } catch (error) {
      return { taskPoints: allTaskPoints, cost: totalCost, error: error instanceof Error ? error.message : 'Could not reach DataForSEO.' };
    }
    if (!data.tasks) return { taskPoints: allTaskPoints, cost: totalCost, error: data.status_message ?? 'Empty response from DataForSEO.' };
    data.tasks.forEach((task, j) => {
      const coord = chunk[j];
      // Rejected tasks also carry an id, but they never produce a result.
      if (task.id && task.status_code === 20100) {
        allTaskPoints.push({ task_id: task.id, row: coord.row, col: coord.col, lat: coord.lat, lng: coord.lng });
      } else {
        rejection ??= task.status_message ?? `DataForSEO status ${task.status_code ?? 'missing'}`;
      }
      totalCost += task.cost ?? 0;
    });
  }

  return { taskPoints: allTaskPoints, cost: totalCost, error: rejection };
}

export function stableGridId(
  keyword: string, center: string, gridSize: number,
  spacingKm: number, target: string, queueMode: string, layout: GridLayout = DEFAULT_GRID_LAYOUT,
  depth: GridDepth = LEGACY_GRID_DEPTH,
): string {
  const window = Math.floor(Date.now() / 60_000);
  const layoutKey = gridLayoutKey(layout);
  const key = `${window}|${keyword}|${center}|${gridSize}|${spacingKm}|${target}|${queueMode}${layoutKey ? `|${layoutKey}` : ''}${depth === LEGACY_GRID_DEPTH ? '' : `|d${depth}`}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
