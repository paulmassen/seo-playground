import { describe, expect, it } from 'vitest';
import { RANK_DEPTHS, estimateRankCost, parseRankDepth } from './rank-pricing';

const ten = { keywords: 10, aiModeKeywords: 0, speed: 'standard', verify: false } as const;

describe('estimateRankCost', () => {
  it('matches the amounts billed for Standard checks', () => {
    const perKeyword = RANK_DEPTHS.map((depth) => estimateRankCost({ ...ten, keywords: 1, depth }));
    [0.0006, 0.00105, 0.0024, 0.00465].forEach((cost, index) => expect(perKeyword[index]).toBeCloseTo(cost, 8));
    // Real verified depth-100 check, 12 December 2026.
    expect(estimateRankCost({ ...ten, keywords: 1, depth: 100, verify: true })).toBeCloseTo(0.00525, 8);
  });

  it('doubles the organic part in Priority but keeps AI Mode at its Standard price', () => {
    const standard = estimateRankCost({ ...ten, depth: 20, verify: true });
    expect(standard).toBeCloseTo(0.0165, 8);
    expect(estimateRankCost({ ...ten, depth: 20, verify: true, speed: 'priority', aiModeKeywords: 2 })).toBeCloseTo(standard * 2 + 0.0024, 8);
  });
});

describe('parseRankDepth', () => {
  it('only accepts offered depths', () => {
    expect(parseRankDepth('100')).toBe(100);
    expect(parseRankDepth('30')).toBe(20);
    expect(parseRankDepth(null, 50)).toBe(50);
  });
});
