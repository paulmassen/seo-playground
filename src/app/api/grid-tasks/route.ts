import { NextResponse } from 'next/server';
import { getActiveProject, getCredentials, getGridTaskActivity, getPendingGridEntriesForProject } from '@/lib/db';
import { collectGridProgress } from '@/lib/grid-progress';

export const dynamic = 'force-dynamic';

/**
 * Geo-grid feed for the top bar. Collecting here only speeds things up: the worker does it too, and
 * the feed is read from the database so a run announces itself whoever collected it.
 */
export async function GET() {
  const project = getActiveProject();
  const credentials = getCredentials();
  if (credentials) {
    for (const entry of getPendingGridEntriesForProject(project.id)) {
      // A failed run stays in the feed; the next poll or worker pass retries it.
      await collectGridProgress(project.id, entry, credentials).catch(() => undefined);
    }
  }
  return NextResponse.json(getGridTaskActivity(project.id));
}
