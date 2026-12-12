/**
 * From 26 September 2026 Google answered some automated requests with "poisoned" pages: a normal
 * looking SERP whose organic results are unrelated. DataForSEO detects and replaces them when
 * `resolve_poisoned_results` is set, for the price of one extra results page on every task, clean
 * or not. The parameter defaults to true on their side from 21 December 2026, so requests always
 * send it explicitly.
 * https://dataforseo.com/update/detect-and-resolve-poisoned-google-results-with-dataforseo-serp-api
 */
export const VERIFY_STANDARD_COST = 0.0006;
export const VERIFY_LIVE_COST = 0.002;

/** DataForSEO's worst weeks: it estimates 20-30% of the pages were poisoned from 26 September to mid-October. */
const SUSPECT_FROM = '2026-09-26';
const SUSPECT_TO = '2026-10-15';

/** Whether a rank check (YYYY-MM-DD) dates from the weeks when Google often returned wrong results. */
export function isSuspectRankCheck(date: string): boolean {
  return date >= SUSPECT_FROM && date <= SUSPECT_TO;
}

/** DataForSEO documents up to 260 seconds for Live tasks that resolve Google redirect URLs. */
export const RESOLVE_GOTO_TIMEOUT_MS = 270_000;
