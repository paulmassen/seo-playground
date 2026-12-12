'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import type { TrackedKeyword, RankCheck, RankTopResultsCheck, AiModeCheck, AiModeCheckDetail } from '@/lib/db';
import { isSuspectRankCheck } from '@/lib/google-verification';
import type { RankDepth } from '@/lib/rank-pricing';
import RankCheckButton from './RankCheckButton';
import TopResultsPanel from './TopResultsPanel';
import AiModePanel from './AiModePanel';
import { getAiModeDetailsAction, getTopResultsAction } from './actions';

// ─── Badges ───────────────────────────────────────────────────────────────────

/** Checks made before 0.8.5 did not save how many results they looked at. */
function notFoundLabel(depth: number | null) {
  return depth ? `Not in top\u00a0${depth}` : 'Not found';
}

function PositionBadge({ pos, depth }: { pos: number | null; depth: number | null }) {
  if (pos === null)
    return (
      <span title="The domain was not in the results returned for this check" className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-red-50 text-red-400 border border-red-100 leading-tight">
        {notFoundLabel(depth)}
      </span>
    );
  const cls =
    pos <= 3 ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
    : pos <= 10 ? 'bg-blue-50 text-blue-600 border-blue-200'
    : pos <= 30 ? 'bg-yellow-50 text-yellow-600 border-yellow-200'
    : 'bg-slate-100 text-slate-500 border-slate-200';
  return <span className={`px-2 py-0.5 rounded-lg text-[11px] font-black border tabular-nums ${cls}`}>#{pos}</span>;
}

function AiOverviewBadge() {
  return (
    <span title="Cited as a source in Google's AI Overview for this check" className="px-1.5 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-violet-50 text-violet-600 border border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-900">
      AI
    </span>
  );
}

function AiModeCell({ enabled, pending, latest, previous }: { enabled: boolean; pending: boolean; latest: AiModeCheck | undefined; previous: AiModeCheck | undefined }) {
  if (pending) return <span className="text-[9px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">Queued</span>;
  if (!latest) return <span className="text-[10px] text-slate-300" title={enabled ? 'Tracked; no check yet' : 'Not tracked'}>{enabled ? 'next check' : '—'}</span>;
  const moved = previous && previous.status !== latest.status
    ? latest.status === 'cited' ? ' · new' : previous.status === 'cited' ? ' · lost' : ''
    : '';
  if (latest.status === 'cited') {
    return (
      <span title={`Cited by Google AI Mode, #${latest.citationPosition} among the cited sites`} className="px-1.5 py-0.5 rounded-lg text-[10px] font-black tabular-nums bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-900 whitespace-nowrap">
        #{latest.citationPosition}{moved}
      </span>
    );
  }
  if (latest.status === 'not_cited') {
    return <span title="Google AI Mode answered without citing this domain" className={`text-[10px] font-bold whitespace-nowrap ${moved ? 'text-red-500' : 'text-slate-400'}`}>not cited{moved}</span>;
  }
  return <span title="No AI Mode answer was returned" className="text-[10px] text-slate-300 whitespace-nowrap">no answer</span>;
}

function TrendBadge({ current, previous }: { current: number | null; previous: number | null }) {
  if (current === null && previous === null) return null;
  // Not found this time: the position column already says so, and a shallower check proves nothing.
  if (current === null) return <span className="text-[11px] text-slate-300">—</span>;
  if (previous === null) return <span className="text-[10px] font-bold text-slate-300">new</span>;
  const diff = previous - current;
  if (diff === 0) return <span className="text-[11px] text-slate-300">—</span>;
  if (diff > 0) return <span className="text-[10px] font-black text-emerald-500">↑{diff}</span>;
  return <span className="text-[10px] font-black text-red-400">↓{Math.abs(diff)}</span>;
}

// ─── Sparkline ────────────────────────────────────────────────────────────────

function Sparkline({ history }: { history: RankCheck[] }) {
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const last14 = sorted.slice(-14);
  if (last14.length < 2) return <span className="text-[10px] text-slate-300">—</span>;

  const positions = last14.map((c) => c.position);
  const definedPositions = positions.filter((p): p is number => p !== null);
  if (definedPositions.length < 2) return <span className="text-[10px] text-slate-300">—</span>;

  const maxPos = Math.max(...definedPositions, 10);
  const minPos = Math.min(...definedPositions, 1);
  const range = Math.max(maxPos - minPos, 5);
  const W = 64, H = 24;
  const xStep = W / (last14.length - 1);
  const toY = (p: number) => ((p - minPos) / range) * (H - 4) + 2;

  const points: { x: number; y: number }[] = [];
  last14.forEach((c, i) => {
    if (c.position !== null) points.push({ x: i * xStep, y: toY(c.position) });
  });

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const latest = positions[positions.length - 1];
  const stroke = latest !== null && latest <= 10 ? '#3b82f6' : '#94a3b8';

  return (
    <svg width={W} height={H} className="overflow-visible">
      <path d={pathD} fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {points.length > 0 && (
        <circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r="2.5" fill={stroke} />
      )}
    </svg>
  );
}

// ─── History chart ────────────────────────────────────────────────────────────

interface TooltipData {
  x: number;
  y: number;
  date: string;
  position: number | null;
  depth: number | null;
  url: string | null;
  /** null when no top 10 data was loaded for this keyword. */
  hasTop: boolean | null;
}

interface HistoryChartProps {
  history: RankCheck[];
  keywordId: number;
  /** Dates that saved a top 10 (clickable); null while loading or when none were saved. */
  topDates: Set<string> | null;
  selectedDate: string | null;
  onSelect: (date: string) => void;
}

function HistoryChart({ history, keywordId, topDates, selectedDate, onSelect }: HistoryChartProps) {
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);

  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));

  if (sorted.length === 0)
    return <div className="py-6 text-center text-slate-400 text-xs">No checks recorded yet.</div>;

  const positions = sorted.map((h) => h.position).filter((p): p is number => p !== null);

  // A domain that was never found has no point to plot, but its days still have a top 10 to open.
  if (positions.length === 0 && !topDates)
    return <div className="py-6 text-center text-slate-400 text-xs">No ranking data recorded yet.</div>;

  const W = 600, H = 150;
  const PAD = { l: 44, r: 20, t: 20, b: 36 };
  const chartW = W - PAD.l - PAD.r;
  const chartH = H - PAD.t - PAD.b;

  const minPos = positions.length > 0 ? Math.max(1, Math.min(...positions) - 2) : 1;
  const maxPos = positions.length > 0 ? Math.max(...positions) + 2 : 11;
  const posRange = Math.max(maxPos - minPos, 5);

  const n = sorted.length;
  const toX = (i: number) => PAD.l + (i / Math.max(n - 1, 1)) * chartW;
  const toY = (pos: number) => PAD.t + ((pos - minPos) / posRange) * chartH;

  const allPoints = sorted.map((entry, i) => ({ x: toX(i), y: entry.position !== null ? toY(entry.position) : null, entry }));
  const validPoints = allPoints.filter((p): p is typeof p & { y: number } => p.y !== null);

  // Build path — restart subpath after gaps
  const segments: string[] = [];
  let penDown = false;
  for (const p of allPoints) {
    if (p.y !== null) {
      segments.push(`${penDown ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
      penDown = true;
    } else {
      penDown = false;
    }
  }
  const pathD = segments.join(' ');

  // Area fill under valid points
  const areaD = validPoints.length >= 2
    ? `M ${validPoints.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L ')} L ${validPoints[validPoints.length - 1].x.toFixed(1)} ${(PAD.t + chartH).toFixed(1)} L ${validPoints[0].x.toFixed(1)} ${(PAD.t + chartH).toFixed(1)} Z`
    : '';

  const latestPos = positions[positions.length - 1];
  const stroke = latestPos === undefined || latestPos <= 10 ? '#3b82f6' : '#6366f1';
  const gradId = `kw-grad-${keywordId}`;

  // Y-axis labels
  const ySteps = 4;
  const yLabels = Array.from({ length: ySteps + 1 }, (_, i) => {
    const pos = Math.round(minPos + (i / ySteps) * posRange);
    return { pos, y: toY(pos) };
  });

  // X-axis labels — up to 7 evenly spaced
  const xCount = Math.min(n, 7);
  const xLabels = Array.from({ length: xCount }, (_, i) => {
    const idx = xCount <= 1 ? 0 : Math.round((i / (xCount - 1)) * (n - 1));
    return { x: toX(idx), label: sorted[idx].date.slice(5) };
  });

  // Page-1 boundary line at position 10
  const y10 = toY(10);
  const showBoundary = y10 > PAD.t && y10 < PAD.t + chartH;

  return (
    <div className="relative select-none">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: `${H}px` }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.18" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {yLabels.map(({ y }, i) => (
          <line key={i} x1={PAD.l} y1={y} x2={W - PAD.r} y2={y} stroke="#f1f5f9" strokeWidth="1" />
        ))}

        {/* Page-1 boundary */}
        {showBoundary && (
          <>
            <line x1={PAD.l} y1={y10} x2={W - PAD.r} y2={y10} stroke="#bfdbfe" strokeWidth="1" strokeDasharray="4 3" />
            <text x={W - PAD.r + 2} y={y10 + 4} fontSize="8" fill="#93c5fd">10</text>
          </>
        )}

        {/* Area */}
        {areaD && <path d={areaD} fill={`url(#${gradId})`} />}

        {/* Line */}
        <path d={pathD} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

        {/* Y-axis labels */}
        {yLabels.map(({ pos, y }) => (
          <text key={pos} x={PAD.l - 6} y={y + 4} textAnchor="end" fontSize="9" fill="#94a3b8" fontWeight="600">
            #{pos}
          </text>
        ))}

        {/* X-axis labels */}
        {xLabels.map(({ x, label }, i) => (
          <text key={i} x={x} y={H - 6} textAnchor="middle" fontSize="9" fill="#94a3b8">{label}</text>
        ))}

        {/* Bottom axis */}
        <line x1={PAD.l} y1={PAD.t + chartH} x2={W - PAD.r} y2={PAD.t + chartH} stroke="#e2e8f0" strokeWidth="1" />

        {positions.length === 0 && (
          <text x={W / 2} y={PAD.t + chartH / 2} textAnchor="middle" fontSize="10" fill="#94a3b8">
            Domain not found in these checks — click a day to see who ranks
          </text>
        )}

        {/* Days not ranked but with a saved top 10: marker on the bottom axis so they can still be selected */}
        {topDates && allPoints.filter((p) => p.y === null && topDates.has(p.entry.date)).map(({ x, entry }) => {
          const y = PAD.t + chartH;
          const isSelected = selectedDate === entry.date;
          return (
            <circle
              key={`unranked-${entry.date}`}
              cx={x}
              cy={y}
              r={isSelected ? 5 : 3.5}
              fill={isSelected ? '#94a3b8' : 'white'}
              stroke="#94a3b8"
              strokeWidth="2"
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setTooltip({ x, y, date: entry.date, position: null, depth: entry.depth, url: null, hasTop: true })}
              onMouseLeave={() => setTooltip(null)}
              onClick={() => onSelect(entry.date)}
            />
          );
        })}

        {/* Data points */}
        {validPoints.map(({ x, y, entry }, i) => {
          const isHovered = tooltip?.date === entry.date;
          const hasTop = topDates ? topDates.has(entry.date) : null;
          const isSelected = hasTop === true && selectedDate === entry.date;
          return (
            <g key={i}>
              {isSelected && <circle cx={x} cy={y} r={9} fill="none" stroke={stroke} strokeWidth="1.5" strokeOpacity="0.35" />}
              <circle
                cx={x}
                cy={y}
                r={isHovered || isSelected ? 5 : 3.5}
                fill={isHovered || isSelected ? stroke : 'white'}
                stroke={stroke}
                strokeWidth="2"
                style={{ cursor: hasTop ? 'pointer' : 'crosshair' }}
                onMouseEnter={() => setTooltip({ x, y, date: entry.date, position: entry.position, depth: entry.depth, url: entry.url ?? null, hasTop })}
                onMouseLeave={() => setTooltip(null)}
                onClick={hasTop ? () => onSelect(entry.date) : undefined}
              />
            </g>
          );
        })}

        {/* Tooltip */}
        {tooltip && (() => {
          const hasUrl = !!tooltip.url;
          const hint = tooltip.hasTop === null ? null : tooltip.hasTop ? 'Click to see the top 10' : 'No top 10 saved';
          const tipW = 180, tipH = 38 + (hasUrl ? 16 : 0) + (hint ? 14 : 0);
          const tipX = Math.max(PAD.l, Math.min(tooltip.x - tipW / 2, W - PAD.r - tipW));
          const tipY = Math.max(PAD.t, tooltip.y - tipH - 12);
          return (
            <g style={{ pointerEvents: 'none' }}>
              <rect x={tipX} y={tipY} width={tipW} height={tipH} rx="6" fill="white" stroke="#e2e8f0" strokeWidth="1"
                style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.08))' }} />
              <text x={tipX + 10} y={tipY + 15} fontSize="9" fill="#64748b" fontWeight="600">{tooltip.date}</text>
              <text x={tipX + 10} y={tipY + 30} fontSize="12" fill={stroke} fontWeight="800">
                {tooltip.position !== null ? `#${tooltip.position}` : notFoundLabel(tooltip.depth)}
              </text>
              {hasUrl && (
                <text x={tipX + 10} y={tipY + 46} fontSize="8.5" fill="#94a3b8">
                  {(tooltip.url!.replace(/^https?:\/\//, '')).slice(0, 30) + (tooltip.url!.length > 35 ? '…' : '')}
                </text>
              )}
              {hint && (
                <text x={tipX + 10} y={tipY + (hasUrl ? 60 : 44)} fontSize="8.5" fill={tooltip.hasTop ? stroke : '#94a3b8'} fontWeight="600">
                  {hint}
                </text>
              )}
            </g>
          );
        })()}
      </svg>
    </div>
  );
}

// ─── Keyword row ──────────────────────────────────────────────────────────────

function formatDay(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

// The server's timezone is not the browser's, so the first render pins UTC on
// both sides and the local time is swapped in once hydration is done.
function formatDate(ts: number, timeZone?: string) {
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone });
}

const subscribeNever = () => () => {};

interface Props {
  kw: TrackedKeyword;
  history: RankCheck[];
  latest: RankCheck | null;
  previous: RankCheck | null;
  aiModeHistory: AiModeCheck[];
  hasCreds: boolean;
  pending: boolean;
  aiModePending: boolean;
  /** The project's depth, preselected in the check dialog. */
  depth: RankDepth;
  verify: boolean;
  removeAction: (fd: FormData) => Promise<void>;
  aiModeAction: (fd: FormData) => Promise<void>;
}

export default function KeywordRow({ kw, history, latest, previous, aiModeHistory, hasCreds, pending, aiModePending, depth, verify, removeAction, aiModeAction }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [topChecks, setTopChecks] = useState<RankTopResultsCheck[] | null>(null);
  const [topFailed, setTopFailed] = useState(false);
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const [aiChecks, setAiChecks] = useState<AiModeCheckDetail[] | null>(null);
  const [aiFailed, setAiFailed] = useState(false);
  const latestAiCheckedAt = aiModeHistory[0]?.checkedAt ?? null;
  useEffect(() => {
    if (!expanded) return;
    let cancelled = false;
    getAiModeDetailsAction(kw.id)
      .then((result) => { if (!cancelled) { setAiChecks(result); setAiFailed(false); } })
      .catch(() => { if (!cancelled) setAiFailed(true); });
    return () => { cancelled = true; };
  }, [expanded, kw.id, latestAiCheckedAt]);
  const currPos = latest?.position ?? null;
  const prevPos = previous?.position ?? null;
  // The latest check can miss a domain that ranked days earlier; keep that position in view.
  const lastRanked = latest && currPos === null ? history.find((check) => check.position !== null) ?? null : null;

  // Loaded once the row is open, and again after a re-check, so the list page does not carry ten results per check.
  const latestCheckedAt = latest?.checkedAt ?? null;
  useEffect(() => {
    if (!expanded) return;
    let cancelled = false;
    getTopResultsAction(kw.id)
      .then((result) => { if (!cancelled) { setTopChecks(result); setTopFailed(false); } })
      .catch(() => { if (!cancelled) setTopFailed(true); });
    return () => { cancelled = true; };
  }, [expanded, kw.id, latestCheckedAt]);

  // Newest saved top 10 until a day is picked on the chart or in the panel.
  const topDates = topChecks && topChecks.length > 0 ? new Set(topChecks.map((check) => check.date)) : null;
  const selectedDate = topChecks?.find((check) => check.date === pickedDate)?.date ?? topChecks?.[0]?.date ?? null;

  return (
    <>
      <tr
        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors cursor-pointer select-none"
        onClick={() => setExpanded((v) => !v)}
      >
        <td className="min-w-0 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-1.5 font-bold text-slate-800 dark:text-white">
            <span
              className="shrink-0 text-[8px] text-slate-300 transition-transform duration-200"
              style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
            >
              ▼
            </span>
            <span className="truncate" title={kw.keyword}>{kw.keyword}</span>
          </div>
          <div className="truncate pl-4 text-[10px] text-slate-400" title={`${kw.location} · ${kw.language}`}>{kw.location} · {kw.language}</div>
        </td>
        <td className="px-2 py-3.5 text-center">
          {pending ? <span className="text-[9px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">Queued</span> : !latest ? <span className="text-[10px] text-slate-300">—</span> : (
            <div className="flex flex-col items-center gap-1">
              <div className="flex flex-wrap items-center justify-center gap-1">
                <PositionBadge pos={currPos} depth={latest.depth} />
                {latest.aiOverview && <AiOverviewBadge />}
              </div>
              {isSuspectRankCheck(latest.date) && (
                <span title="Checked while Google often returned wrong results (26 Sep – 15 Oct 2026). Check this keyword again." className="text-[9px] font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                  may be wrong
                </span>
              )}
              {lastRanked && (
                <span className="text-[9px] font-semibold text-slate-400 whitespace-nowrap">
                  last #{lastRanked.position} · {formatDay(lastRanked.date)}
                </span>
              )}
            </div>
          )}
        </td>
        <td className="px-2 py-3.5 text-center">
          <AiModeCell enabled={kw.aiMode} pending={aiModePending} latest={aiModeHistory[0]} previous={aiModeHistory[1]} />
        </td>
        <td className="hidden px-2 py-3.5 text-center sm:table-cell">
          <TrendBadge current={currPos} previous={prevPos} />
        </td>
        <td className="hidden px-2 py-3.5 2xl:table-cell">
          <div className="flex justify-center">
            <Sparkline history={history} />
          </div>
        </td>
        <td className="hidden whitespace-nowrap px-2 py-3.5 text-[10px] text-slate-400 2xl:table-cell">
          {latest ? formatDate(latest.checkedAt, hydrated ? undefined : 'UTC') : '—'}
        </td>
        <td className="px-2 py-3.5" onClick={(e) => e.stopPropagation()}>
          <div className="flex gap-1">
            {hasCreds && (
              <RankCheckButton
                scope={{ id: kw.id }}
                subject={kw.keyword}
                keywordCount={pending ? 0 : 1}
                aiModeCount={kw.aiMode && !aiModePending ? 1 : 0}
                depth={depth}
                verify={verify}
                compact
                className="px-2 py-1 text-[9px] font-black uppercase tracking-widest rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition-all disabled:cursor-not-allowed disabled:bg-blue-100 disabled:text-blue-300"
              >
                {pending ? '…' : '↻'}
              </RankCheckButton>
            )}
            <form action={aiModeAction}>
              <input type="hidden" name="id" value={kw.id} />
              <input type="hidden" name="enabled" value={kw.aiMode ? '0' : '1'} />
              <button
                type="submit"
                aria-pressed={kw.aiMode}
                title={kw.aiMode ? 'Stop tracking Google AI Mode for this keyword' : 'Also track Google AI Mode for this keyword (about $0.0012 more per check)'}
                className={`px-2 py-1 text-[9px] font-black uppercase tracking-wider rounded-lg transition-all ${kw.aiMode ? 'bg-violet-600 text-white hover:bg-violet-700' : 'bg-violet-50 text-violet-500 hover:bg-violet-100 dark:bg-violet-950/50 dark:text-violet-300'}`}
              >
                AI
              </button>
            </form>
            <form action={removeAction}>
              <input type="hidden" name="id" value={kw.id} />
              <button type="submit" className="px-2 py-1 text-[9px] font-black uppercase tracking-widest rounded-lg bg-red-50 text-red-400 hover:bg-red-500 hover:text-white transition-all">
                ✕
              </button>
            </form>
          </div>
        </td>
      </tr>

      {expanded && (
        <tr className="bg-slate-50/40 dark:bg-slate-800/30">
          <td colSpan={7} className="overflow-hidden px-5 pt-1 pb-5">
            <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
              Position history — last 30 days
            </div>
            <HistoryChart history={history} keywordId={kw.id} topDates={topDates} selectedDate={selectedDate} onSelect={setPickedDate} />
            {history.some((check) => isSuspectRankCheck(check.date)) && (
              <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-400">
                Checks from 26 September to 15 October 2026 may be wrong: Google often returned unrelated results to automated checks.
              </p>
            )}
            {latest?.url && (
              <div className="mt-2 flex items-center gap-2">
                <span className="text-[10px] text-slate-400 font-semibold shrink-0">Ranked URL:</span>
                <a
                  href={latest.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-blue-600 hover:underline font-mono truncate"
                  onClick={(e) => e.stopPropagation()}
                >
                  {latest.url}
                </a>
              </div>
            )}
            <TopResultsPanel checks={topChecks} failed={topFailed} trackedDomain={kw.domain} selectedDate={selectedDate} onSelect={setPickedDate} />
            <AiModePanel checks={aiChecks} failed={aiFailed} trackedDomain={kw.domain} enabled={kw.aiMode} />
          </td>
        </tr>
      )}
    </>
  );
}
