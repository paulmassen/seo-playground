import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dfsui-cron-'));
process.env.DB_PATH = path.join(tmpDir, 'test.db');
process.env.CRON_SECRET = 'cron-secret';

import { NextRequest } from 'next/server';
import {
  addTrackedKeyword, createProject, getGridTaskActivity, getLongTaskActivity, markLongTaskSeen, getPendingRankTasksForProject, getRankTaskActivity,
  getRankTrackerSchedule, getReviewsTasks, getSiteAuditTask, markGridRunSeen, reserveRankTasksForProject, runInProjectScope,
  saveGridSearchPendingForProject, saveRankTrackerSchedule, saveReviewsTask, saveCredentials, upsertSiteAuditTask,
} from '@/lib/db';
import { POST } from './route';

saveCredentials('login', 'pass');
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
afterAll(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

// Never the active project: nothing here may depend on what is open in a browser.
let count = 0;
function backgroundProject() {
  count += 1;
  return createProject({
    name: `Background ${count}`, domain: `background-${count}.example`, defaultLocation: '', defaultLanguage: '', defaultCoordinates: '', rankTrackerDepth: '20',
  }).id;
}

async function runWorker() {
  const response = await POST(new NextRequest('http://localhost/api/cron/geo-grid', { method: 'POST', headers: { Authorization: 'Bearer cron-secret' } }));
  expect(response.status).toBe(200);
  return response.json();
}

function stubApi(handler: (url: string, body: unknown[]) => unknown) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => (
    new Response(JSON.stringify(handler(String(url), init?.body ? JSON.parse(String(init.body)) : [])), { status: 200 })
  )));
}

describe('worker pass', () => {
  it('collects Google Reviews, Site Audit and Geo-grid tasks of a project that is not open', async () => {
    const id = backgroundProject();
    await runInProjectScope(id, async () => {
      saveReviewsTask('reviews-1', 'Cafe', 'France', 'French', 10, 'newest', 0.01);
      saveReviewsTask('reviews-bad', 'Nope', 'France', 'French', 10, 'newest', 0.01);
      upsertSiteAuditTask({ id: 'audit-1', ts: Date.now(), target: 'example.com', maxCrawlPages: 50, status: 'pending' });
    });
    saveGridSearchPendingForProject(id, {
      id: 'grid-1', series_id: 's', ts: Date.now(), keyword: 'coffee', target: 'example.com', center: '48,2', grid_size: 1, spacing_km: 1,
      language: 'English', status: 'pending', queue_mode: 'standard',
    }, [{ task_id: 'point-1', row: 0, col: 0, lat: 48, lng: 2 }]);

    stubApi((url) => {
      if (url.endsWith('reviews-bad')) return { tasks: [{ status_code: 40501, status_message: 'Invalid Field' }] };
      if (url.includes('/reviews/')) return { tasks: [{ status_code: 20000, result: [{ title: 'Cafe', items: [{ rating: { value: 5 } }] }] }] };
      if (url.includes('/summary/')) return { tasks: [{ status_code: 20000, result: [{ crawl_progress: 'finished', crawl_status: { pages_crawled: 3 } }] }] };
      return { tasks: [{ status_code: 20000, result: [{ items: [] }] }] };
    });

    expect(await runWorker()).toMatchObject({ googleReviewsCompleted: 1, siteAuditsCompleted: 1, completed: 1 });
    await runInProjectScope(id, async () => {
      expect(getReviewsTasks().map((task) => [task.id, task.status]).sort()).toEqual([['reviews-1', 'ready'], ['reviews-bad', 'error']]);
      expect(getSiteAuditTask('audit-1')).toMatchObject({ status: 'finished', pagesCrawled: 3 });
    });
    // Collected with no browser open, and still announced until it is opened.
    expect(getGridTaskActivity(id).finished).toEqual([{ id: 'grid-1', keyword: 'coffee', target: 'example.com', failed: false }]);
    expect(getLongTaskActivity(id).finished.map((task) => [task.id, task.failed]).sort()).toEqual([['audit-1', false], ['reviews-1', false], ['reviews-bad', true]]);
    markLongTaskSeen('audit', 'audit-1', id);
    expect(getLongTaskActivity(id).finished.map((task) => task.tool)).toEqual(['reviews', 'reviews']);
    markGridRunSeen('grid-1', id);
    expect(getGridTaskActivity(id).finished).toEqual([]);
  });

  it('does not post accepted keywords again when one is rejected', async () => {
    const id = backgroundProject();
    await runInProjectScope(id, async () => {
      addTrackedKeyword('good', 'a.example', 'France', 'French');
      addTrackedKeyword('bad', 'a.example', 'Nowhere', 'French');
      saveRankTrackerSchedule({ timeOfDay: '08:00', timeZone: 'UTC' });
    });
    const slot = (await runInProjectScope(id, async () => getRankTrackerSchedule()))!.nextRunAt;
    vi.useFakeTimers({ now: slot + 1_000, toFake: ['Date'] });
    let posts = 0;
    stubApi((url, body) => {
      if (!url.includes('/organic/task_post')) return { tasks: [{ status_code: 20000, result: [{ items: [] }] }] };
      posts += 1;
      return { tasks: (body as Array<{ keyword: string }>).map(({ keyword }) => (
        keyword === 'good' ? { id: 'rank-good', status_code: 20100 } : { id: 'rank-bad', status_code: 40501, status_message: 'Invalid Field' }
      )) };
    });

    await runWorker();
    vi.setSystemTime(slot + 10 * 60_000);
    await runWorker();
    expect(posts).toBe(1);
    expect(getRankTaskActivity(id).finished.map((task) => [task.keyword, task.status]).sort()).toEqual([['bad', 'failed'], ['good', 'done']]);
  });

  it('retries a run that queued nothing for 6 hours, with one notification per keyword', async () => {
    const id = backgroundProject();
    await runInProjectScope(id, async () => {
      addTrackedKeyword('down', 'a.example', 'France', 'French');
      saveRankTrackerSchedule({ timeOfDay: '08:00', timeZone: 'UTC' });
    });
    const schedule = () => runInProjectScope(id, async () => getRankTrackerSchedule()!.nextRunAt);
    const slot = await schedule();
    vi.useFakeTimers({ now: slot + 1_000, toFake: ['Date'] });
    stubApi(() => ({ status_code: 50000, status_message: 'Down' }));

    await runWorker();
    expect(await schedule()).toBe(slot + 1_000 + 5 * 60_000);
    vi.setSystemTime(slot + 3_600_000);
    await runWorker();
    expect(await schedule()).toBe(slot + 3_600_000 + 5 * 60_000);
    expect(getRankTaskActivity(id).finished).toHaveLength(1);
    vi.setSystemTime(slot + 6 * 3_600_000);
    await runWorker();
    expect(await schedule()).toBe(slot + 86_400_000);
  });

  it('frees a keyword whose posting was interrupted by a restart', async () => {
    const id = backgroundProject();
    const keywordId = await runInProjectScope(id, async () => addTrackedKeyword('stuck', 'a.example', 'France', 'French'));
    reserveRankTasksForProject(id, [keywordId]);
    expect(reserveRankTasksForProject(id, [keywordId])).toEqual([]);
    vi.useFakeTimers({ now: Date.now() + 11 * 60_000, toFake: ['Date'] });
    stubApi(() => ({ tasks: [] }));
    await runWorker();
    expect(getPendingRankTasksForProject(id)).toEqual([]);
    expect(reserveRankTasksForProject(id, [keywordId])).toHaveLength(1);
  });
});
