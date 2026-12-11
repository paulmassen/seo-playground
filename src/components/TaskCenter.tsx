'use client';

import Link from 'next/link';
import { Bell, Check, ChevronRight, CircleAlert, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

type GridFeed = {
  running: Array<{ id: string; keyword: string; target: string; ready: number; total: number }>;
  finished: Array<{ id: string; keyword: string; target: string; failed: boolean }>;
};
type RunningAnalysis = { id: string; name: string; keyword: string; pending: number };
type FinishedAnalysis = { id: string; name: string; keyword: string; finishedAt: number; failed: number };
type AnalysisFeed = { running: RunningAnalysis[]; finished: FinishedAnalysis[] };
type RankTask = { taskId: string; keyword: string; domain: string; status: 'posting' | 'pending' | 'done' | 'failed'; finishedAt: number | null };
type RankFeed = { running: RankTask[]; finished: RankTask[] };
type LongTask = { id: string; tool: 'reviews' | 'audit'; label: string; failed: boolean };
type LongFeed = { running: LongTask[]; finished: LongTask[] };
type Seen = { grids?: string[]; rankTasks?: string[]; analyses?: string[]; reviews?: string[]; audits?: string[] };

const POLL_MS = 15_000;

const LONG_TOOLS = {
  reviews: { name: 'Google Reviews', done: 'Reviews ready', href: (id: string) => `/dashboard/google-reviews?id=${encodeURIComponent(id)}` },
  audit: { name: 'Site Audit', done: 'Audit ready', href: (id: string) => `/dashboard/on-page/site-audit?task_id=${encodeURIComponent(id)}` },
};

/** A daily run checks every keyword of a domain at once: one line per domain, not per keyword. */
function groupByDomain(tasks: RankTask[]) {
  const groups = new Map<string, RankTask[]>();
  for (const task of tasks) groups.set(task.domain, [...(groups.get(task.domain) ?? []), task]);
  return [...groups].map(([domain, items]) => ({ domain, items, failed: items.filter((task) => task.status === 'failed').length }));
}

function checks(count: number) {
  return `${count} check${count === 1 ? '' : 's'}`;
}

/**
 * Top-bar bell, only for work that runs in the background for more than about 10 seconds: Geo-grid,
 * Rank Tracker, Review Velocity, Google Reviews and Site Audit (running, then ready to open).
 */
export default function TaskCenter() {
  const router = useRouter();
  const [grids, setGrids] = useState<GridFeed>({ running: [], finished: [] });
  const [analyses, setAnalyses] = useState<AnalysisFeed>({ running: [], finished: [] });
  const [rankTasks, setRankTasks] = useState<RankFeed>({ running: [], finished: [] });
  const [longTasks, setLongTasks] = useState<LongFeed>({ running: [], finished: [] });
  const [open, setOpen] = useState(false);
  const polling = useRef(new Set<string>());
  const runningGridIds = useRef(new Set<string>());

  useEffect(() => {
    const load = async <Feed,>(url: string, apply: (feed: Feed) => void) => {
      if (polling.current.has(url)) return;
      polling.current.add(url);
      try {
        const response = await fetch(url, { cache: 'no-store' });
        if (response.ok) apply(await response.json() as Feed);
      } catch {
        // A background status check never disturbs the current work: keep the last known state.
      } finally {
        polling.current.delete(url);
      }
    };

    const poll = () => {
      void load<GridFeed>('/api/grid-tasks', (feed) => {
        // Show a run that just finished on the page currently open.
        if (feed.finished.some((run) => runningGridIds.current.has(run.id))) router.refresh();
        runningGridIds.current = new Set(feed.running.map((run) => run.id));
        setGrids(feed);
      });
      void load<AnalysisFeed>('/api/review-velocity-tasks', setAnalyses);
      void load<RankFeed>('/api/rank-tracker-tasks', setRankTasks);
      void load<LongFeed>('/api/long-tasks', setLongTasks);
    };
    poll();
    const interval = window.setInterval(poll, POLL_MS);
    return () => window.clearInterval(interval);
  }, [router]);

  const markSeen = (seen: Seen) => {
    setGrids((feed) => ({ ...feed, finished: feed.finished.filter((run) => !seen.grids?.includes(run.id)) }));
    setRankTasks((feed) => ({ ...feed, finished: feed.finished.filter((task) => !seen.rankTasks?.includes(task.taskId)) }));
    setAnalyses((feed) => ({ ...feed, finished: feed.finished.filter((analysis) => !seen.analyses?.includes(analysis.id)) }));
    setLongTasks((feed) => ({ ...feed, finished: feed.finished.filter((task) => !(task.tool === 'reviews' ? seen.reviews : seen.audits)?.includes(task.id)) }));
    // If this fails the notification simply comes back with the next poll.
    void fetch('/api/notifications/seen', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(seen), keepalive: true,
    }).catch(() => undefined);
  };

  const pending = grids.running;
  const rankRunning = groupByDomain(rankTasks.running);
  const rankFinished = groupByDomain(rankTasks.finished);
  const runningCount = pending.length + analyses.running.length + rankRunning.length + longTasks.running.length;
  const finishedCount = grids.finished.length + analyses.finished.length + rankFinished.length + longTasks.finished.length;
  const total = runningCount + finishedCount;

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Tasks and notifications"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={`relative grid h-8 w-8 place-items-center rounded-lg transition-colors ${total > 0 ? 'bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'}`}
      >
        {runningCount > 0 ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
        {total > 0 && <span className={`absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[9px] font-black text-white ${runningCount > 0 ? 'bg-blue-600' : 'bg-emerald-600'}`}>{total}</span>}
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-950/10 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <div><p className="text-xs font-black text-slate-900 dark:text-white">Tasks</p><p className="mt-0.5 text-[10px] text-slate-400">Progress continues while you work.</p></div>
            <div className="flex items-center gap-3">
              {runningCount > 0 && <span className="text-[10px] font-bold tabular-nums text-blue-600 dark:text-blue-400">{runningCount} running</span>}
              {finishedCount > 0 && (
                <button
                  type="button"
                  onClick={() => markSeen({
                    grids: grids.finished.map((run) => run.id),
                    rankTasks: rankTasks.finished.map((task) => task.taskId),
                    analyses: analyses.finished.map((analysis) => analysis.id),
                    reviews: longTasks.finished.filter((task) => task.tool === 'reviews').map((task) => task.id),
                    audits: longTasks.finished.filter((task) => task.tool === 'audit').map((task) => task.id),
                  })}
                  className="text-[10px] font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  Mark all as read
                </button>
              )}
            </div>
          </div>
          {total === 0 ? <p className="px-4 py-6 text-center text-xs text-slate-400">Nothing in progress.</p> : (
            <div className="max-h-[70vh] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {rankFinished.map(({ domain, items, failed }) => <Link key={`rank-done-${domain}`} href={`/dashboard/rank-tracker?domain=${encodeURIComponent(domain)}#results`} onClick={() => { setOpen(false); markSeen({ rankTasks: items.map((task) => task.taskId) }); }} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${failed > 0 ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300'}`}>{failed > 0 ? <CircleAlert className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">{items.length === 1 ? items[0].keyword : domain}</span><span className={`block truncate text-[10px] ${failed > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>Rank Tracker · {[items.length > failed && `${checks(items.length - failed)} ready`, failed > 0 && `${checks(failed)} failed`].filter(Boolean).join(', ')}{items.length === 1 ? ` · ${domain}` : ''}</span></span><ChevronRight className="h-3.5 w-3.5 text-slate-400" /></Link>)}
              {analyses.finished.map((analysis) => <Link key={`analysis-done-${analysis.id}`} href={`/dashboard/review-velocity?id=${analysis.id}`} onClick={() => { setOpen(false); markSeen({ analyses: [analysis.id] }); }} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300"><Check className="h-3.5 w-3.5" /></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">{analysis.name}</span><span className={`block truncate text-[10px] ${analysis.failed > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>Review Velocity · {analysis.failed > 0 ? `${analysis.failed} fetch${analysis.failed > 1 ? 'es' : ''} failed` : 'Analysis ready'}</span></span><ChevronRight className="h-3.5 w-3.5 text-slate-400" /></Link>)}
              {grids.finished.map((task) => <Link key={`done-${task.id}`} href={`/dashboard/geo-grid?grid_history_id=${task.id}#results`} onClick={() => { setOpen(false); markSeen({ grids: [task.id] }); }} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${task.failed ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300'}`}>{task.failed ? <CircleAlert className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">{task.keyword}</span><span className={`block truncate text-[10px] ${task.failed ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>Geo-grid · {task.failed ? 'Run failed' : 'Report ready'} · {task.target}</span></span><ChevronRight className="h-3.5 w-3.5 text-slate-400" /></Link>)}
              {[...longTasks.finished, ...longTasks.running].map((task) => {
                const tool = LONG_TOOLS[task.tool];
                const running = longTasks.running.includes(task);
                const tone = running ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300'
                  : task.failed ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300';
                const Icon = running ? LoaderCircle : task.failed ? CircleAlert : Check;
                return (
                  <Link
                    key={`${task.tool}-${task.id}`}
                    href={tool.href(task.id)}
                    onClick={() => {
                      setOpen(false);
                      if (!running) markSeen(task.tool === 'reviews' ? { reviews: [task.id] } : { audits: [task.id] });
                    }}
                    className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${tone}`}><Icon className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">{task.label}</span>
                      <span className={`block truncate text-[10px] ${running ? 'text-slate-400' : task.failed ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{tool.name} · {running ? 'In progress' : task.failed ? 'Failed' : tool.done}</span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                  </Link>
                );
              })}
              {pending.map((task) => <Link key={task.id} href={`/dashboard/geo-grid?grid_history_id=${task.id}#results`} onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300"><LoaderCircle className="h-3.5 w-3.5 animate-spin" /></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">{task.keyword}</span><span className="block truncate text-[10px] text-slate-400">{task.target} · {task.ready}/{task.total} points</span></span><ChevronRight className="h-3.5 w-3.5 text-slate-400" /></Link>)}
              {rankRunning.map(({ domain, items }) => <Link key={`rank-running-${domain}`} href={`/dashboard/rank-tracker?domain=${encodeURIComponent(domain)}#results`} onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300"><LoaderCircle className="h-3.5 w-3.5 animate-spin" /></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">{items.length === 1 ? items[0].keyword : domain}</span><span className="block truncate text-[10px] text-slate-400">Rank Tracker · {checks(items.length)} in progress{items.length === 1 ? ` · ${domain}` : ''}</span></span><ChevronRight className="h-3.5 w-3.5 text-slate-400" /></Link>)}
              {analyses.running.map((analysis) => <Link key={`analysis-running-${analysis.id}`} href={`/dashboard/review-velocity?id=${analysis.id}`} onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300"><LoaderCircle className="h-3.5 w-3.5 animate-spin" /></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">{analysis.name}</span><span className="block truncate text-[10px] text-slate-400">Review Velocity · {analysis.pending} fetch{analysis.pending > 1 ? 'es' : ''} in progress</span></span><ChevronRight className="h-3.5 w-3.5 text-slate-400" /></Link>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
