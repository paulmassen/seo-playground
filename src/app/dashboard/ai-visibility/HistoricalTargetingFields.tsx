'use client';

import { useState } from 'react';
import LlmLocaleFields from '@/components/LlmLocaleFields';

interface Props {
  defaultPlatform: string;
  defaultLocation: string;
  defaultLanguage: string;
  defaultDateFrom: string;
  defaultDateTo: string;
}

const FIELD_CLASS = 'w-full px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white dark:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed';

export default function HistoricalTargetingFields({
  defaultPlatform, defaultLocation, defaultLanguage, defaultDateFrom, defaultDateTo,
}: Props) {
  const [platform, setPlatform] = useState(defaultPlatform);

  return (
    <>
      <div>
        <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-1.5">Platform</label>
        <select name="platform" value={platform} onChange={(e) => setPlatform(e.target.value)} className={FIELD_CLASS}>
          <option value="chat_gpt">ChatGPT</option>
          <option value="google">Google AI</option>
        </select>
      </div>

      <LlmLocaleFields platform={platform} defaultLocation={defaultLocation} defaultLanguage={defaultLanguage} className={FIELD_CLASS} />

      <div className="flex gap-2">
        <div className="flex-1">
          <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-1.5">From</label>
          <input type="date" name="date_from" defaultValue={defaultDateFrom} min="2025-08-01" className={FIELD_CLASS} />
        </div>
        <div className="flex-1">
          <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-1.5">To</label>
          <input type="date" name="date_to" defaultValue={defaultDateTo} min="2025-08-01" className={FIELD_CLASS} />
        </div>
      </div>
    </>
  );
}
