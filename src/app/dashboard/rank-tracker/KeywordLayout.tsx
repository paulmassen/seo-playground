'use client';

import { useState, type ReactNode } from 'react';

export default function KeywordLayout({ table, panel }: { table: ReactNode; panel: ReactNode }) {
  const [panelOpen, setPanelOpen] = useState(true);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button
          type="button"
          aria-expanded={panelOpen}
          aria-controls="keyword-management-panel"
          onClick={() => setPanelOpen((open) => !open)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[10px] font-black uppercase tracking-widest text-slate-500 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          {panelOpen ? 'Hide keyword form' : 'Show keyword form'}
        </button>
      </div>
      <div className={panelOpen ? 'grid grid-cols-1 gap-6 xl:grid-cols-3' : ''}>
        <div className={panelOpen ? 'min-w-0 xl:col-span-2' : 'min-w-0'}>{table}</div>
        <div id="keyword-management-panel" hidden={!panelOpen}>{panel}</div>
      </div>
    </div>
  );
}
