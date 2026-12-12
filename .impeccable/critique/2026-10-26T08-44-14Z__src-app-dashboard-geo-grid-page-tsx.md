---
target: vue geo-grid ranking
total_score: 22
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 3
target_identity: "file:/Users/paulmassendari/code/dataforseo/dfsui/src/app/dashboard/geo-grid/page.tsx"
target_fingerprint: "sha256:65f457caffbd37c4db1e46a9fa0b45aeea8f9fdb67575b3e15853cb7252e6bd0"
target_path: /Users/paulmassendari/code/dataforseo/dfsui/src/app/dashboard/geo-grid/page.tsx
timestamp: 2026-10-26T08-44-14Z
slug: src-app-dashboard-geo-grid-page-tsx
---
# Critique: Geo-grid ranking view

## Design Health Score: 22/40 (Acceptable)
| # | Heuristic | Score | Key Issue |
|---|---|---|---|
| 1 | Visibility of System Status | 3 | Good pending view; snapshot times in UTC vs local elsewhere |
| 2 | Match System / Real World | 3 | Same metric called "Visibility" and "ATO Score" |
| 3 | User Control and Freedom | 2 | No cancel for queued runs; delete via window.confirm, no undo |
| 4 | Consistency and Standards | 2 | 2 maps, 2 KPI rows, 2 Export PDF; emerald on 0% |
| 5 | Error Prevention | 1 | GET links trigger paid runs with no cost/mode/confirm |
| 6 | Recognition Rather Than Recall | 3 | Legend only near 2nd map; monitors distinguished by lat,lng |
| 7 | Flexibility and Efficiency | 2 | No bulk run, no side-by-side compare, no point CSV |
| 8 | Aesthetic and Minimalist Design | 2 | ~3400px result page, heavy duplication, 10px text everywhere |
| 9 | Error Recovery | 2 | Bare "Monitor not found."; raw API error strings |
| 10 | Help and Documentation | 2 | Visibility formula unexplained |

## Priority Issues
- [P0] Paid re-runs via plain GET links (GridTimeline.tsx:42-45,64-66; page.tsx:53-66,268-274; billing at page.tsx:120-157). No cost, mode, confirm; reuses original queue_mode (maybe Live); re-bills on refresh/back after stableGridId window. Fix: POST server action + confirm popover with mode (default Standard) and cost; label "Run · ≈$x".
- [P1] Duplicated results architecture buries the map (GridTimeline + GridAnalysisPanel/GridResults: 2 KPI rows, 2 maps, 2 exports). Fix: single map-first layout, one KPI strip, one export, schedule collapsed.
- [P1] Rank colour scale non-ordinal and low contrast (GridMap.tsx:22-31, dup GridResults.tsx:33-42): white on #10b981 2.54, #14b8a6 2.49, #f59e0b 2.15; blue breaks lightness order; 8 map buckets vs 4 trend buckets. Fix: one shared token module, 5 buckets, lightness-monotonic ramp, ≥4.5:1 digits.
- [P1] Dishonest zero/empty states: emerald 0%, blank trend chart with no not-found band, no diagnosis when foundCount=0, single-run comparison panel, bare 404. Fix: threshold colours, not-found band, "check target match" callout with Edit target.
- [P2] Legibility & a11y floor: 96 undersized (10px/9px) UI text, 53 low-contrast (slate-400 2.4-2.6:1), white on emerald button 3.7:1; 7 unlabelled selects, 4 placeholder-only inputs (placeholder 1.5:1); 50 nameless marker tab stops; mode cards lack radio semantics; shell does not collapse at 390px.

## Persona Red Flags
- Alex: no bulk run/compare/CSV; re-runs silently reuse mode; UTC dates without year.
- Sam: 50 "Marker"/"—" tab stops; unlabelled schedule selects; mode state unannounced; rank only in visual divIcons.
- Agency consultant: no monthly schedule; monitors told apart by coordinates; two exports, unclear snapshot; no per-client cost totals.

## Minor Observations
Run ↻ and Delete adjacent at 10px; "center dashed" cryptic; $0.0600 4 decimals; Live "~45s" vs pending "~6 seconds"; kicker eyebrow on every block; nested cards x10; Language label doesn't say SERP language.

## Questions to Consider
- If the map is the product, why isn't the result page a map-first canvas with everything else as a side panel?
- Should repeat runs ever default to Live?
- Is the client deliverable one snapshot, or this-month-vs-last-month? If the diff, why is comparison a tab switcher?
