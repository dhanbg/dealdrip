import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { getUpayaConfig } from '@/lib/shipping/upaya/config';
import { reconcileStaleShipments, syncUpayaLocations } from '@/lib/shipping/upaya/service';

export const dynamic = 'force-dynamic';

function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Scheduled reconciliation endpoint for Upaya:
 * - Refreshes cached locations/areas daily (when ?locations=true or body.syncLocations=true)
 * - Polls /track-order for open shipments without updates in `staleHours` (default 48h)
 *
 * Auth: Authorization: Bearer <UPAYA_SYNC_SECRET> OR authenticated admin session.
 */
export async function POST(req: NextRequest) {
  const cfg = getUpayaConfig();
  const authHeader = req.headers.get('authorization') || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  let authorized = false;
  if (cfg.syncSecret && bearerToken && secretsMatch(bearerToken, cfg.syncSecret)) {
    authorized = true;
  } else {
    const session = await auth.api.getSession({ headers: await headers() });
    if (session?.user && (session.user as { role?: string }).role === 'admin') {
      authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  if (!cfg.configured) {
    return NextResponse.json(
      { success: false, error: 'Upaya API is not configured (set UPAYA_API_KEY).' },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  const { searchParams } = new URL(req.url);
  const shouldSyncLocations =
    searchParams.get('locations') === 'true' || Boolean(body?.syncLocations);
  const shouldReconcile =
    searchParams.get('reconcile') !== 'false' && body?.reconcile !== false;
  const staleHours =
    typeof body?.staleHours === 'number' && Number.isFinite(body.staleHours)
      ? body.staleHours
      : 48;

  try {
    const response: {
      success: boolean;
      locations?: Awaited<ReturnType<typeof syncUpayaLocations>>;
      reconciliation?: Awaited<ReturnType<typeof reconcileStaleShipments>>;
    } = { success: true };

    if (shouldSyncLocations) {
      response.locations = await syncUpayaLocations();
    }
    if (shouldReconcile) {
      response.reconciliation = await reconcileStaleShipments(staleHours);
    }

    return NextResponse.json(response, { status: 200 });
  } catch (err) {
    console.error('Upaya scheduled sync error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Upaya sync failed.',
      },
      { status: 500 }
    );
  }
}
