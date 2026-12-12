'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { LoaderCircle, Play, X } from 'lucide-react';
import { formatUsd } from '@/lib/grid-pricing';
import { RANK_DEPTHS, RANK_SPEEDS, estimateRankCost, type RankDepth, type RankSpeed } from '@/lib/rank-pricing';
import { startCheckAction } from './actions';

interface Props {
  /** One keyword, one domain, or the whole project when both are left out. */
  scope: { id?: number; domain?: string };
  /** What is being checked, shown under the dialog title. */
  subject: string;
  /** Checks a new run would bill, without the ones already queued. */
  keywordCount: number;
  aiModeCount: number;
  /** The project's current depth. */
  depth: RankDepth;
  verify: boolean;
  /** Icon-only trigger for table rows. */
  compact?: boolean;
  className: string;
  children: React.ReactNode;
}

const optionCls = (active: boolean) =>
  `cursor-pointer rounded-lg border text-xs transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue-600 ${active ? 'border-blue-500 bg-blue-50 dark:bg-blue-950' : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'}`;
const optionTextCls = (active: boolean) => (active ? 'text-blue-800 dark:text-blue-200' : 'text-slate-800 dark:text-slate-200');
const legendCls = 'mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300';

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function StartButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-wait disabled:opacity-70 dark:bg-white dark:text-slate-900 dark:hover:bg-blue-200"
    >
      {pending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
      {pending ? 'Queuing…' : 'Start check'}
    </button>
  );
}

/** Mounted only while open, so every opening starts from the project's depth and the Standard queue. */
function CheckDialog({ scope, subject, keywordCount, aiModeCount, depth: projectDepth, verify, onClose }: Omit<Props, 'compact' | 'className' | 'children'> & { onClose: () => void }) {
  const [depth, setDepth] = useState<RankDepth>(projectDepth);
  const [speed, setSpeed] = useState<RankSpeed>('standard');
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function start(formData: FormData) {
    setError(null);
    const result = await startCheckAction(formData).catch(() => ({ error: 'The check could not be started. Look at the notification bell before trying again.' }));
    if (result) setError(result.error);
    else onClose();
  }

  const estimate = (option: RankSpeed) => formatUsd(estimateRankCost({ keywords: keywordCount, aiModeKeywords: aiModeCount, depth, speed: option, verify }));

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 text-left shadow-2xl shadow-slate-900/20 backdrop:bg-slate-900/40 backdrop:backdrop-blur-[2px] dark:border-slate-700 dark:bg-slate-900"
    >
      <form action={start} className="p-5">
        {scope.id !== undefined && <input type="hidden" name="id" value={scope.id} />}
        {scope.domain !== undefined && <input type="hidden" name="domain" value={scope.domain} />}
        {/* Controlled values: React resets a form's own fields once its action has run. */}
        <input type="hidden" name="depth" value={depth} />
        <input type="hidden" name="speed" value={speed} />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-bold text-slate-900 dark:text-white">Check {plural(keywordCount, 'keyword')}</h2>
            <p className="mt-0.5 truncate text-sm text-slate-700 dark:text-slate-300" title={subject}>{subject}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-m-1 shrink-0 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:bg-slate-800 dark:hover:text-white">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <fieldset className="mt-4">
          <legend className={legendCls}>Depth</legend>
          <div className="grid grid-cols-4 gap-1.5">
            {RANK_DEPTHS.map((option) => (
              <label key={option} className={`px-1 py-2 text-center font-bold ${optionCls(option === depth)} ${optionTextCls(option === depth)}`}>
                <input type="radio" name="depth_choice" value={option} checked={option === depth} onChange={() => setDepth(option)} className="sr-only" />
                Top {option}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">Saved for this project. Depth is also used by daily tracking.</p>
        </fieldset>

        <fieldset className="mt-4">
          <legend className={legendCls}>Speed</legend>
          <div className="space-y-1.5">
            {RANK_SPEEDS.map((option) => (
              <label key={option.value} className={`flex items-center justify-between gap-3 px-3 py-2 ${optionCls(option.value === speed)}`}>
                <input type="radio" name="speed_choice" value={option.value} checked={option.value === speed} onChange={() => setSpeed(option.value)} className="sr-only" />
                <span>
                  <span className={`block font-bold ${optionTextCls(option.value === speed)}`}>{option.label}</span>
                  <span className="block text-slate-600 dark:text-slate-400">{option.wait}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">≈{estimate(option.value)}</span>
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">For this check only. Daily tracking always uses Standard.</p>
        </fieldset>

        <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex items-baseline justify-between gap-3 text-sm font-bold text-slate-900 dark:text-white">
            <span>Estimated cost</span>
            <span className="font-mono tabular-nums">≈{estimate(speed)}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
            {verify ? 'Includes result verification' : 'Without result verification'}
            {aiModeCount > 0 && ` and ${plural(aiModeCount, 'Google AI Mode check')}, always run in Standard`}.
          </p>
        </div>

        {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}

        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
            Cancel
          </button>
          <StartButton />
        </div>
      </form>
    </dialog>
  );
}

/** A check is a paid call: the button opens a dialog with the depth, the speed and the price before anything is billed. */
export default function RankCheckButton({ compact = false, className, children, ...check }: Props) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-label={compact ? `Check ${check.subject}` : undefined}
        title={check.keywordCount === 0 ? 'Already queued' : undefined}
        disabled={check.keywordCount === 0}
        onClick={() => setOpen(true)}
        className={`whitespace-nowrap ${className}`}
      >
        {compact ? children : check.keywordCount === 0 ? 'All queued' : (
          <>{children} {check.keywordCount}{check.aiModeCount > 0 && ` + ${check.aiModeCount} AI`} · Top {check.depth}</>
        )}
      </button>
      {open && <CheckDialog {...check} onClose={close} />}
    </>
  );
}
