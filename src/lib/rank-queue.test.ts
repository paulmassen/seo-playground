import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dfsui-rank-queue-'));
process.env.DB_PATH = path.join(tmpDir, 'test.db');

import {
  completeRankTaskForProject, confirmRankTaskReservationForProject, getLatestRankCheck, reserveRankTasksForProject,
  setGoogleVerificationEnabled, createProject, getPendingRankTasksForProject, getTrackedKeywordsForProject, runInProjectScope, addTrackedKeyword,
} from './db';
import { queueRankChecksForProject } from './rank-queue';

const creds = { login: 'login', pass: 'pass' };
let projectId: string;

beforeAll(() => {
  projectId = createProject({
    name: 'Rank Queue', domain: 'rank-queue.example', defaultLocation: '', defaultLanguage: '', defaultCoordinates: '', rankTrackerDepth: '100',
  }).id;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

afterAll(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

function addKeyword(keyword: string) {
  return runInProjectScope(projectId, () => {
    const id = addTrackedKeyword(keyword, 'example.com', 'France', 'French');
    return getTrackedKeywordsForProject(projectId).find((item) => item.id === id)!;
  });
}

function okResponse(id: string) {
  return new Response(JSON.stringify({ status_code: 20000, tasks: [{ id, status_code: 20100, cost: 0.001 }] }), { status: 200 });
}

describe('queueRankChecksForProject', () => {
  it('reserves before posting so concurrent calls do not double bill the same keyword', async () => {
    const keyword = addKeyword(`concurrent-${crypto.randomUUID()}`);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const fetchMock = vi.fn(async () => {
      await gate;
      return okResponse(`task-${crypto.randomUUID()}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const first = queueRankChecksForProject(projectId, [keyword], creds, 20);
    const second = queueRankChecksForProject(projectId, [keyword], creds, 20);
    await Promise.resolve();
    release();

    const results = await Promise.all([first, second]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(results.reduce((sum, result) => sum + result.queued, 0)).toBe(1);
    expect(getPendingRankTasksForProject(projectId).filter((task) => task.keywordId === keyword.id)).toHaveLength(1);
  });

  it('treats DataForSEO business rejections as failures instead of silent success', async () => {
    const keyword = addKeyword(`business-error-${crypto.randomUUID()}`);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      status_code: 20000,
      tasks: [{ status_code: 40501, status_message: 'Invalid Field: location_name.' }],
    }), { status: 200 })));

    const result = await queueRankChecksForProject(projectId, [keyword], creds, 20);
    expect(result).toEqual({ queued: 0, failed: true });
    expect(getPendingRankTasksForProject(projectId).some((task) => task.keywordId === keyword.id)).toBe(false);
  });

  it('considers every active pending task, not only the first 500', async () => {
    const keywords = Array.from({ length: 501 }, (_, index) => addKeyword(`bulk-${crypto.randomUUID()}-${index}`));
    vi.stubGlobal('fetch', vi.fn(async (...args: unknown[]) => {
      const init = args[1] as RequestInit;
      const body = JSON.parse(init.body as string) as unknown[];
      for (const task of body) expect(task).not.toHaveProperty('stop_crawl_on_match');
      return new Response(JSON.stringify({
        status_code: 20000,
        tasks: body.map((_, index) => ({ id: `bulk-task-${crypto.randomUUID()}-${index}`, status_code: 20100, cost: 0.001 })),
      }), { status: 200 });
    }));

    expect((await queueRankChecksForProject(projectId, keywords, creds, 20)).queued).toBe(501);
    vi.mocked(fetch).mockClear();
    expect(await queueRankChecksForProject(projectId, keywords, creds, 20)).toEqual({ queued: 0, failed: false });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('always states whether results are verified, on by default', async () => {
    const sent: unknown[] = [];
    vi.stubGlobal('fetch', vi.fn(async (...args: unknown[]) => {
      sent.push(JSON.parse((args[1] as RequestInit).body as string)[0].resolve_poisoned_results);
      return okResponse(`verify-${crypto.randomUUID()}`);
    }));

    await queueRankChecksForProject(projectId, [addKeyword('verified')], creds, 20);
    setGoogleVerificationEnabled(false);
    await queueRankChecksForProject(projectId, [addKeyword('unverified')], creds, 20);
    setGoogleVerificationEnabled(true);
    expect(sent).toEqual([true, false]);
  });

  it('sends Standard by default and Priority on request, and remembers the depth of each check', async () => {
    const sent: Array<Record<string, unknown>> = [];
    const taskId = `depth-${crypto.randomUUID()}`;
    vi.stubGlobal('fetch', vi.fn(async (...args: unknown[]) => {
      sent.push(JSON.parse((args[1] as RequestInit).body as string)[0]);
      return okResponse(sent.length === 1 ? `standard-${crypto.randomUUID()}` : taskId);
    }));

    await queueRankChecksForProject(projectId, [addKeyword('standard speed')], creds, 20);
    const keyword = addKeyword('priority speed');
    await queueRankChecksForProject(projectId, [keyword], creds, 50, 'priority');
    expect(sent[0]).toMatchObject({ depth: 20, priority: 1 });
    expect(sent[0]).not.toHaveProperty('resolve_goto_urls');
    expect(sent[1]).toMatchObject({ depth: 50, priority: 2, resolve_goto_urls: true });

    const missing = { position: null, url: null, title: null, aiOverview: null, topResults: null };
    completeRankTaskForProject(projectId, taskId, missing, null);
    expect(runInProjectScope(projectId, () => getLatestRankCheck(keyword.id))).toMatchObject({ position: null, depth: 50 });

    // A second check the same day replaces the first one, depth included.
    const [reservation] = reserveRankTasksForProject(projectId, [keyword.id], 10);
    confirmRankTaskReservationForProject(projectId, reservation.reservationId, `${taskId}-2`, null);
    completeRankTaskForProject(projectId, `${taskId}-2`, missing, null);
    expect(runInProjectScope(projectId, () => getLatestRankCheck(keyword.id))?.depth).toBe(10);
  });
});
