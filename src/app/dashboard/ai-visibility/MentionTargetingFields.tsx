'use client';

import { useState } from 'react';
import LlmLocaleFields from '@/components/LlmLocaleFields';

interface Props {
  defaultPlatform: string;
  defaultLocation: string;
  defaultLanguage: string;
}

const FIELD_CLASS = 'w-full px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white dark:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed';
/** Locale controls shared by the current-snapshot LLM Mentions endpoints. */
export default function MentionTargetingFields({ defaultPlatform, defaultLocation, defaultLanguage }: Props) {
  const [platform, setPlatform] = useState(defaultPlatform);

  return (
    <>
      <div>
        <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-1.5">Platform</label>
        <select name="platform" value={platform} onChange={(event) => setPlatform(event.target.value)} className={FIELD_CLASS}>
          <option value="chat_gpt">ChatGPT</option>
          <option value="google">Google AI</option>
        </select>
      </div>
      <LlmLocaleFields platform={platform} defaultLocation={defaultLocation} defaultLanguage={defaultLanguage} className={FIELD_CLASS} />
    </>
  );
}
