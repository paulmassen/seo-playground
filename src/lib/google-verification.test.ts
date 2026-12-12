import { describe, expect, it } from 'vitest';
import { isSuspectRankCheck } from './google-verification';

describe('isSuspectRankCheck', () => {
  it('covers 26 September to 15 October 2026, both included', () => {
    expect(['2026-09-25', '2026-09-26', '2026-10-15', '2026-10-16'].map(isSuspectRankCheck)).toEqual([false, true, true, false]);
  });
});
