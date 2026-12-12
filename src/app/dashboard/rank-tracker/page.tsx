import { withProjectScope } from '@/lib/db';
export const dynamic = 'force-dynamic';

import {
  getCredentials, getTrackedKeywords, getRankHistory, getLatestRankCheck,
  getSetting, getTargetDomains, getPendingRankTasks, getRankTrackerSchedule,
  getAiModeHistory, getPendingAiModeKeywordIds, isGoogleVerificationEnabled,
} from '@/lib/db';
import { AI_MODE_STANDARD_COST, parseRankDepth } from '@/lib/rank-pricing';
import { formatUsd } from '@/lib/grid-pricing';
import { isSuspectRankCheck, VERIFY_STANDARD_COST } from '@/lib/google-verification';
import { LANGUAGES } from '@/lib/geo-options';
import {
  addKeywordAction, removeKeywordAction,
  addDomainAction, removeDomainAction, saveRankScheduleAction,
  setAiModeAction, setDomainAiModeAction, setVerificationAction,
} from './actions';
import RankCheckButton from './RankCheckButton';
import RankTrackerTable from './RankTrackerTable';
import KeywordLayout from './KeywordLayout';
import PendingButton from '@/components/PendingButton';
import LocationPicker from '@/components/LocationPicker';
import CopyMarkdownButton from '@/components/CopyMarkdownButton';
import RankTrackerQueueStatus from './RankTrackerQueueStatus';
import RankTrackerScheduleControl from './RankTrackerScheduleControl';

// ─── Types ────────────────────────────────────────────────────────────────────

type SearchParams = { domain?: string };

const inputCls = 'w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-slate-900 dark:text-white text-sm font-medium transition-all';

// ─── Page ─────────────────────────────────────────────────────────────────────

async function RankTrackerPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;

  const creds = getCredentials();
  const defaultLocation = getSetting('default_location') ?? 'France';
  const defaultLanguage = getSetting('default_language') ?? 'French';
  const rankDepth = parseRankDepth(getSetting('rank_tracker_depth'));

  // Merge target_domains table with unique domains from tracked keywords
  const savedDomains = getTargetDomains();
  const allKeywords = getTrackedKeywords();
  const pendingRankTasks = getPendingRankTasks();
  const rankSchedule = getRankTrackerSchedule();
  const pendingKeywordIds = pendingRankTasks.map((task) => task.keywordId);
  const pendingAiModeIds = getPendingAiModeKeywordIds();
  // Only what a new run would queue and bill: keywords already waiting for a result are skipped.
  const checkCounts = (list: typeof allKeywords) => ({
    keywordCount: list.filter((k) => !pendingKeywordIds.includes(k.id)).length,
    aiModeCount: list.filter((k) => k.aiMode && !pendingAiModeIds.includes(k.id)).length,
  });
  const kwDomains = [...new Set(allKeywords.map((k) => k.domain))];
  const domains = [...new Set([...savedDomains, ...kwDomains])];

  // Active domain from URL, or first available
  const activeDomain = params.domain ?? domains[0] ?? null;

  // Keywords for the active domain
  const keywords = activeDomain ? allKeywords.filter((k) => k.domain === activeDomain) : [];

  const rows = keywords.map((kw) => {
    const history = getRankHistory(kw.id, 30);
    const latest = getLatestRankCheck(kw.id);
    const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
    const previous = sorted.length >= 2 ? sorted[sorted.length - 2] : null;
    const aiModeHistory = getAiModeHistory(kw.id, 30);
    return { kw, history, latest, previous, aiModeHistory };
  });
  const verifyResults = isGoogleVerificationEnabled();
  const suspectCount = rows.filter(({ latest }) => latest && isSuspectRankCheck(latest.date)).length;
  const domainAiModeCount = keywords.filter((k) => k.aiMode).length;

  const csvData = rows.map(({ kw, latest, previous, aiModeHistory }) => ({
    keyword: kw.keyword,
    location: kw.location,
    language: kw.language,
    position: latest?.position ?? '',
    previous_position: previous?.position ?? '',
    checked_at: latest ? new Date(latest.checkedAt).toISOString().split('T')[0] : '',
    url: latest?.url ?? '',
    ai_overview: latest?.aiOverview == null ? '' : latest.aiOverview ? 'Cited' : 'Not cited',
    ai_mode: !kw.aiMode && !aiModeHistory[0] ? '' : aiModeHistory[0]?.status === 'cited' ? `Cited (#${aiModeHistory[0].citationPosition})`
      : aiModeHistory[0]?.status === 'not_cited' ? 'Not cited' : aiModeHistory[0] ? 'No AI answer' : 'Not checked yet',
  }));
  const csvColumns = [
    { key: 'keyword', label: 'Keyword' },
    { key: 'location', label: 'Location' },
    { key: 'language', label: 'Language' },
    { key: 'position', label: 'Position' },
    { key: 'previous_position', label: 'Previous Position' },
    { key: 'checked_at', label: 'Checked' },
    { key: 'url', label: 'Ranked URL' },
    { key: 'ai_overview', label: 'AI Overview' },
    { key: 'ai_mode', label: 'AI Mode' },
  ];

  return (
    <div className="space-y-6 pb-12">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">Rank Tracker</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1 font-medium">
            {allKeywords.length} keyword{allKeywords.length !== 1 ? 's' : ''} across {domains.length} domain{domains.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <RankTrackerQueueStatus count={pendingRankTasks.length} />
          {allKeywords.length > 0 && creds && (
            <RankCheckButton
              scope={{}}
              subject={`All ${domains.length === 1 ? 'keywords' : 'domains'}`}
              {...checkCounts(allKeywords)}
              depth={rankDepth}
              verify={verifyResults}
              className="px-5 py-3 bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-slate-700 transition-all shadow-xl shadow-slate-200 dark:shadow-none disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              Queue all
            </RankCheckButton>
          )}
        </div>
      </div>

      <RankTrackerScheduleControl schedule={rankSchedule} saveAction={saveRankScheduleAction} />

      <form action={setVerificationAction} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="mr-auto max-w-3xl">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${verifyResults ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} aria-hidden="true" />
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300">Result verification {verifyResults ? 'on' : 'off'}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Google sometimes returns unrelated results to automated checks. DataForSEO can detect and replace them for about {formatUsd(VERIFY_STANDARD_COST)} more per keyword per check. Applies to every project and to SERP Checker.
          </p>
        </div>
        <input type="hidden" name="enabled" value={verifyResults ? '0' : '1'} />
        <PendingButton
          type="submit"
          className="rounded-lg bg-slate-100 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-slate-600 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          pendingClassName="rounded-lg bg-slate-100 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-slate-400 dark:bg-slate-800"
          pendingChildren="Saving…"
        >
          {verifyResults ? 'Turn off' : 'Turn on'}
        </PendingButton>
      </form>

      {!creds && (
        <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-400 rounded-2xl px-6 py-4 text-sm font-medium">
          Configure your DataForSEO credentials in Settings to enable rank checking.
        </div>
      )}

      {/* ── Domain tabs ────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 flex-wrap">
        {domains.map((domain) => {
          const isActive = domain === activeDomain;
          const kwCount = allKeywords.filter((k) => k.domain === domain).length;
          return (
            <div key={domain} className="flex items-center gap-0.5">
              <a
                href={`/dashboard/rank-tracker?domain=${encodeURIComponent(domain)}`}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-slate-900 dark:bg-slate-700 text-white shadow-lg shadow-slate-200 dark:shadow-none'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {domain}
                <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md ${isActive ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                  {kwCount}
                </span>
              </a>
              <form action={removeDomainAction}>
                <input type="hidden" name="domain" value={domain} />
                <button
                  type="submit"
                  title="Remove domain"
                  className={`px-1.5 py-2 text-[10px] rounded-lg transition-all ${
                    isActive
                      ? 'text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950'
                      : 'text-slate-300 dark:text-slate-600 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950'
                  }`}
                >
                  ×
                </button>
              </form>
            </div>
          );
        })}

        {/* Add domain inline form */}
        <form action={addDomainAction} className="flex items-center gap-2 ml-2">
          <input
            name="domain"
            type="text"
            placeholder="newdomain.com"
            className="px-3 py-2 bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 placeholder-slate-300 dark:placeholder-slate-600 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none w-40 transition-all"
          />
          <button
            type="submit"
            className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-slate-900 dark:hover:bg-slate-700 hover:text-white hover:border-slate-900 dark:hover:border-slate-700 transition-all"
          >
            + Add
          </button>
        </form>
      </div>

      {/* ── Empty state: no domains ─────────────────────────────────────────── */}
      {domains.length === 0 && (
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-3xl p-16 text-center">
          <div className="text-3xl mb-3">🎯</div>
          <p className="font-bold text-slate-700 dark:text-slate-300 mb-1">No domains yet</p>
          <p className="text-slate-400 text-sm">Add a domain above to start tracking keyword rankings.</p>
        </div>
      )}

      {suspectCount > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 rounded-2xl px-5 py-3.5 text-sm">
          <span className="font-bold">{suspectCount} keyword{suspectCount !== 1 ? 's' : ''} to check again.</span>
          {' '}The latest position dates from 26 September to 15 October 2026, when Google often returned wrong results to automated checks. It may be wrong, including “Not found”.
        </div>
      )}

      {/* ── Domain view ────────────────────────────────────────────────────── */}
      {activeDomain && (
        <KeywordLayout
          table={
            rows.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-3xl p-12 text-center">
                <p className="text-slate-500 dark:text-slate-400 font-semibold mb-1">No keywords for {activeDomain}</p>
                <p className="text-slate-400 text-xs">Add some keywords using the keyword form.</p>
              </div>
            ) : (
              <div id="results" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    {activeDomain} — {rows.length} keyword{rows.length !== 1 ? 's' : ''}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] text-slate-300 dark:text-slate-600 hidden 2xl:block">Click a row to see history</span>
                    <CopyMarkdownButton data={csvData} columns={csvColumns} />
                    {creds && (
                      <RankCheckButton
                        scope={{ domain: activeDomain }}
                        subject={activeDomain}
                        {...checkCounts(keywords)}
                        depth={rankDepth}
                        verify={verifyResults}
                        className="px-3 py-1.5 bg-blue-600 text-white text-[9px] font-black uppercase tracking-widest rounded-lg hover:bg-blue-700 transition-all shadow-md shadow-blue-100 dark:shadow-none disabled:cursor-not-allowed disabled:bg-blue-300"
                      >
                        Queue
                      </RankCheckButton>
                    )}
                  </div>
                </div>
                <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-violet-50/40 dark:bg-violet-950/20">
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    <span className="font-bold text-violet-700 dark:text-violet-300">Google AI Mode</span> tracked on {domainAiModeCount} of {rows.length} keyword{rows.length !== 1 ? 's' : ''}.
                    {' '}Each AI Mode check is a separate Standard task, about {formatUsd(AI_MODE_STANDARD_COST)} per keyword, on top of the organic check.
                  </p>
                  <form action={setDomainAiModeAction}>
                    <input type="hidden" name="domain" value={activeDomain} />
                    <input type="hidden" name="enabled" value={domainAiModeCount === rows.length ? '0' : '1'} />
                    <PendingButton
                      type="submit"
                      className="px-2.5 py-1 text-[9px] font-black uppercase tracking-widest rounded-lg border border-violet-200 text-violet-700 hover:bg-violet-600 hover:text-white dark:border-violet-900 dark:text-violet-300 transition-all"
                      pendingClassName="px-2.5 py-1 text-[9px] font-black uppercase tracking-widest rounded-lg border border-violet-100 text-violet-300 cursor-not-allowed"
                    >
                      {domainAiModeCount === rows.length ? 'Turn off for all' : `Track all (+${formatUsd(AI_MODE_STANDARD_COST * (rows.length - domainAiModeCount))}/check)`}
                    </PendingButton>
                  </form>
                </div>
                <RankTrackerTable
                  rows={rows}
                  hasCreds={!!creds}
                  pendingKeywordIds={pendingKeywordIds}
                  pendingAiModeIds={pendingAiModeIds}
                  depth={rankDepth}
                  verify={verifyResults}
                  removeAction={removeKeywordAction}
                  aiModeAction={setAiModeAction}
                />
              </div>
            )
          }
          panel={
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sticky top-6">
              <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest mb-1">Add Keywords</h2>
              <p className="text-[10px] text-slate-400 font-medium mb-5">for {activeDomain}</p>
              <form action={addKeywordAction} className="space-y-4">
                <input type="hidden" name="domain" value={activeDomain} />

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    Keywords <span className="text-slate-300 normal-case font-normal tracking-normal">(one per line, max 50)</span>
                  </label>
                  <textarea
                    name="keywords"
                    required
                    rows={5}
                    placeholder={"plumber paris\nemergency plumber\ndrain unclogging"}
                    className={`${inputCls} resize-y font-mono`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Location</label>
                  <LocationPicker name="location" defaultValue={defaultLocation} className={inputCls} />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Language</label>
                  <select name="language" defaultValue={defaultLanguage} className={inputCls}>
                    {LANGUAGES.map((l) => (
                      <option key={l.value} value={l.value}>{l.label}</option>
                    ))}
                  </select>
                </div>

                <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 cursor-pointer">
                  <input type="checkbox" name="ai_mode" className="mt-0.5 h-4 w-4 accent-violet-600" />
                  <span>
                    <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">Also track Google AI Mode</span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400">Whether AI Mode cites {activeDomain}, and who it cites. About {formatUsd(AI_MODE_STANDARD_COST)} more per keyword per check.</span>
                  </span>
                </label>

                <PendingButton
                  type="submit"
                  className="w-full bg-blue-600 text-white py-3 rounded-xl font-black uppercase text-[10px] tracking-[0.2em] hover:bg-blue-700 shadow-lg shadow-blue-200 dark:shadow-none transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
                  pendingClassName="w-full bg-blue-400 text-white py-3 rounded-xl font-black uppercase text-[10px] tracking-[0.2em] shadow-lg shadow-blue-100 dark:shadow-none cursor-not-allowed"
                  pendingChildren="Adding…"
                >
                  Add
                </PendingButton>
              </form>
            </div>
          }
        />
      )}
    </div>
  );
}

export default withProjectScope(RankTrackerPage);
