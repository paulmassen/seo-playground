// Site Audit — collects finished DataForSEO crawls. Takes an explicit project ID so the worker can
// run it for every project, not only for the one open in a browser.
import { getUnfinishedSiteAuditIdsForProject, saveSiteAuditProgressForProject, saveSiteAuditResultForProject } from '@/lib/db';

export interface SummaryResult {
  crawl_progress: 'in_progress' | 'finished';
  crawl_status: { max_crawl_pages: number; pages_in_queue: number; pages_crawled: number };
  domain_info?: {
    name?: string;
    ip?: string;
    server?: string;
    cms?: string;
    ssl_info?: {
      valid_certificate?: boolean;
      certificate_issuer?: string;
      certificate_expiration_date?: string;
    };
    checks?: Record<string, boolean | undefined>;
  };
  page_metrics?: {
    onpage_score?: number;
    internal_links_count?: number;
    external_links_count?: number;
    broken_links?: number;
    duplicate_content?: number;
    duplicate_description?: number;
    duplicate_title?: number;
    non_indexable?: number;
    checks?: Record<string, number | undefined>;
  };
}

export interface AuditPage {
  url?: string;
  resource_type?: string;
  status_code?: number;
  onpage_score?: number;
  size?: number;
  meta?: {
    title?: string;
    description?: string;
    title_length?: number;
    description_length?: number;
    internal_links_count?: number;
    external_links_count?: number;
    images_count?: number;
    content?: { plain_text_word_count?: number };
  };
  page_timing?: { duration_time?: number; waiting_time?: number };

  checks?: Record<string, boolean | undefined>;
}

function auth(login: string, pass: string) { return `Basic ${btoa(`${login}:${pass}`)}`; }

async function fetchSummary(taskId: string, login: string, pass: string): Promise<{ summary?: SummaryResult; error?: string }> {
  const res = await fetch(`https://api.dataforseo.com/v3/on_page/summary/${taskId}`, {
    headers: { Authorization: auth(login, pass) },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) return { error: `HTTP ${res.status}` };
  const data = await res.json() as { tasks?: Array<{ status_code?: number; status_message?: string; result?: SummaryResult[] }> };
  const task = data?.tasks?.[0];
  if (!task || (task.status_code && task.status_code !== 20000)) return { error: `DataForSEO: ${task?.status_message}` };
  return { summary: task.result?.[0] };
}

async function fetchPages(taskId: string, login: string, pass: string): Promise<{ pages?: AuditPage[]; error?: string }> {
  const res = await fetch('https://api.dataforseo.com/v3/on_page/pages', {
    method: 'POST',
    headers: { Authorization: auth(login, pass), 'Content-Type': 'application/json' },
    body: JSON.stringify([{
      id: taskId,
      limit: 1000,
      filters: [['resource_type', '=', 'html']],
    }]),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) return { error: `HTTP ${res.status}` };
  const data = await res.json() as { tasks?: Array<{ status_code?: number; status_message?: string; result?: Array<{ items?: AuditPage[] }> }> };
  const task = data?.tasks?.[0];
  if (!task || (task.status_code && task.status_code !== 20000)) return { error: `DataForSEO: ${task?.status_message}` };
  return { pages: task.result?.[0]?.items ?? [] };
}

/** A crawl takes minutes; after a week the worker stops asking (opening the audit still retries). */
const WORKER_MAX_AGE_MS = 7 * 86_400_000;

/** Saves the audit when its crawl is finished, otherwise its progress. API errors leave it in progress. */
export async function collectSiteAudit(projectId: string, taskId: string, credentials: { login: string; pass: string }): Promise<boolean> {
  const { summary } = await fetchSummary(taskId, credentials.login, credentials.pass);
  const pagesCrawled = summary?.crawl_status.pages_crawled;
  if (summary?.crawl_progress === 'finished') {
    const { pages, error } = await fetchPages(taskId, credentials.login, credentials.pass);
    if (!error) {
      saveSiteAuditResultForProject(projectId, taskId, summary, pages ?? [], pagesCrawled);
      return true;
    }
  }
  saveSiteAuditProgressForProject(projectId, taskId, pagesCrawled);
  return false;
}

/** Worker pass over every unfinished audit of a project. Returns how many finished. */
export async function collectSiteAudits(projectId: string, credentials: { login: string; pass: string }): Promise<number> {
  let completed = 0;
  for (const id of getUnfinishedSiteAuditIdsForProject(projectId, Date.now() - WORKER_MAX_AGE_MS)) {
    try {
      if (await collectSiteAudit(projectId, id, credentials)) completed += 1;
    } catch {
      // Network failure: retried on the next pass.
    }
  }
  return completed;
}
