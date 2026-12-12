'use client';

import { useState } from 'react';
import LocationPicker from '@/components/LocationPicker';
import { CHAT_GPT_LANGUAGES_BY_COUNTRY, LANGUAGES, labsLanguagesFor, resolveLlmLocale } from '@/lib/geo-options';

interface Props {
  platform: string;
  defaultLocation: string;
  defaultLanguage: string;
  className: string;
}

const LABEL_CLASS = 'block text-xs font-black uppercase tracking-widest text-slate-400 mb-1.5';

/** Location and Language fields of the LLM Mentions tools, limited to what the platform has data for. */
export default function LlmLocaleFields({ platform, defaultLocation, defaultLanguage, className }: Props) {
  const [location, setLocation] = useState(defaultLocation);
  const [language, setLanguage] = useState(defaultLanguage);
  const isChatGpt = platform === 'chat_gpt';
  const chatGpt = resolveLlmLocale('chat_gpt', location, language);

  const languageOptions = isChatGpt
    ? CHAT_GPT_LANGUAGES_BY_COUNTRY[chatGpt.location].map((value) => LANGUAGES.find((item) => item.value === value) ?? { value, label: value })
    : labsLanguagesFor(location);
  const selectedLanguage = languageOptions.some((item) => item.value === language) ? language : languageOptions[0]?.value ?? language;

  return (
    <>
      <div>
        <label className={LABEL_CLASS}>Location</label>
        {isChatGpt ? (
          <select name="location" value={chatGpt.location} onChange={(event) => setLocation(event.target.value)} className={className}>
            {Object.keys(CHAT_GPT_LANGUAGES_BY_COUNTRY).map((country) => <option key={country} value={country}>{country}</option>)}
          </select>
        ) : (
          <LocationPicker name="location" defaultValue={location} onChange={setLocation} className={className} scope="labs" />
        )}
        {isChatGpt && <p className="text-[11px] text-slate-400 mt-1">Countries with ChatGPT data in DataForSEO.</p>}
      </div>
      <div>
        <label className={LABEL_CLASS}>Language</label>
        <select name="language" value={selectedLanguage} onChange={(event) => setLanguage(event.target.value)} className={className}>
          {languageOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </div>
    </>
  );
}
