import { NextResponse } from 'next/server';
import { getActiveProject, getLongTaskActivity } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Google Reviews and Site Audit feed for the top bar. Read-only: the worker collects the results. */
export async function GET() {
  return NextResponse.json(getLongTaskActivity(getActiveProject().id));
}
