import { NextRequest, NextResponse } from 'next/server';
import { getActiveProject, markGridRunSeen, markLongTaskSeen, markRankTaskSeen } from '@/lib/db';
import { markAnalysisSeen } from '@/lib/review-velocity-db';

function ids(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
}

/**
 * Clears bell notifications. The bell sends exactly what it was showing, so work that finished in
 * the meantime, or that belongs to another project, stays announced.
 */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null) as { grids?: unknown; rankTasks?: unknown; analyses?: unknown; reviews?: unknown; audits?: unknown } | null;
  if (!body) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  const { id: projectId } = getActiveProject();
  ids(body.grids).forEach((id) => markGridRunSeen(id, projectId));
  ids(body.rankTasks).forEach((id) => markRankTaskSeen(id, projectId));
  ids(body.analyses).forEach((id) => markAnalysisSeen(id, projectId));
  ids(body.reviews).forEach((id) => markLongTaskSeen('reviews', id, projectId));
  ids(body.audits).forEach((id) => markLongTaskSeen('audit', id, projectId));
  return NextResponse.json({ ok: true });
}
