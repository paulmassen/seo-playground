import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchGridSearch, postGridTasksQueue } from './grid-api';

function captureBodies() {
  const bodies: Array<Record<string, unknown>> = [];
  vi.stubGlobal('fetch', vi.fn(async (...args: unknown[]) => {
    const tasks = JSON.parse((args[1] as RequestInit).body as string) as Array<Record<string, unknown>>;
    bodies.push(...tasks);
    const live = String(args[0]).includes('/live/');
    return new Response(JSON.stringify({
      tasks: tasks.map((_, index) => ({ id: `t${index}`, status_code: live ? 20000 : 20100, cost: 0, result: [{ items: [] }] })),
    }));
  }));
  return bodies;
}

afterEach(() => vi.unstubAllGlobals());

describe('Google redirect URLs in Geo-grid requests', () => {
  it('asks Live to resolve them unless the target is matched by CID', async () => {
    const bodies = captureBodies();
    await fetchGridSearch('plumber', '48.85,2.35', 3, 1, 'French', 'example.com', 'l', 'p');
    expect(bodies).toHaveLength(9);
    expect(bodies.every((body) => body.resolve_goto_urls === true)).toBe(true);

    bodies.length = 0;
    await fetchGridSearch('plumber', '48.85,2.35', 3, 1, 'French', 'Example (cid:123)', 'l', 'p');
    expect(bodies.every((body) => body.resolve_goto_urls === false)).toBe(true);
  });

  it('asks Priority only, as Standard resolves them by itself', async () => {
    const bodies = captureBodies();
    await postGridTasksQueue('plumber', '48.85,2.35', 3, 1, 'French', 'l', 'p', 'priority');
    expect(bodies.every((body) => body.priority === 2 && body.resolve_goto_urls === true)).toBe(true);

    bodies.length = 0;
    await postGridTasksQueue('plumber', '48.85,2.35', 3, 1, 'French', 'l', 'p', 'standard');
    expect(bodies.some((body) => 'resolve_goto_urls' in body)).toBe(false);
  });
});
