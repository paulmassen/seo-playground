/** DataForSEO price of one Google AI Mode SERP in the Standard queue (normal priority), in USD. */
export const AI_MODE_STANDARD_COST = 0.0012;

/**
 * DataForSEO Google Organic pricing, checked on 2026-12-12: $0.0006 for the first results page in
 * the Standard queue and $0.0012 in the Priority queue. Extra pages were billed 75% of that on real
 * Standard checks (depth 20: $0.00105, depth 100: $0.00465) and are assumed to follow the same rule
 * in Priority. Result verification adds one full page. Pages Google does not return are refunded.
 */
export type RankSpeed = 'standard' | 'priority';
export type RankDepth = 10 | 20 | 50 | 100;

export const RANK_DEPTHS: readonly RankDepth[] = [10, 20, 50, 100];
export const DEFAULT_RANK_DEPTH: RankDepth = 20;

export const RANK_SPEEDS: { value: RankSpeed; label: string; wait: string; pageCost: number }[] = [
  { value: 'standard', label: 'Standard', wait: '5–45 min, in background', pageCost: 0.0006 },
  { value: 'priority', label: 'Priority', wait: '~1–2 min, in background', pageCost: 0.0012 },
];

export function parseRankDepth(value: unknown, fallback: RankDepth = DEFAULT_RANK_DEPTH): RankDepth {
  return RANK_DEPTHS.find((depth) => depth === Number(value)) ?? fallback;
}

/** Estimated price of one run. AI Mode checks always use the Standard queue. */
export function estimateRankCost(
  { keywords, aiModeKeywords, depth, speed, verify }: { keywords: number; aiModeKeywords: number; depth: RankDepth; speed: RankSpeed; verify: boolean },
): number {
  const { pageCost } = RANK_SPEEDS.find((option) => option.value === speed)!;
  const pages = 1 + (depth / 10 - 1) * 0.75 + (verify ? 1 : 0);
  return keywords * pageCost * pages + aiModeKeywords * AI_MODE_STANDARD_COST;
}
