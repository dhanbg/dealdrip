import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getUpayaConfig } from '@/lib/shipping/upaya/config';
import { processUpayaWebhook } from '@/lib/shipping/upaya/service';
import type { UpayaWebhookPayload } from '@/lib/shipping/upaya/types';

export const dynamic = 'force-dynamic';

function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Upaya Client API Webhook Receiver
 * Path: POST /api/webhooks/upaya/{UPAYA_WEBHOOK_SECRET}
 *
 * Security:
 * - Fail closed if UPAYA_WEBHOOK_SECRET is not configured.
 * - Constant-time comparison of the path token.
 * - Handles X-Upaya-Test: true / event.test without touching real orders.
 * - Idempotent deduplication and fast 2xx reply (<10s requirement).
 */
export async function POST(
  req: NextRequest,
  ctx: RouteContext<'/api/webhooks/upaya/[secret]'>
) {
  const { secret } = await ctx.params;
  const cfg = getUpayaConfig();

  if (!cfg.webhookSecret) {
    console.error('Upaya webhook received but UPAYA_WEBHOOK_SECRET is not configured.');
    return NextResponse.json({ ok: false, error: 'Webhook endpoint not configured' }, { status: 503 });
  }

  if (!secret || !secretsMatch(secret, cfg.webhookSecret)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const isTestHeader = (req.headers.get('x-upaya-test') || '').toLowerCase() === 'true';

  let payload: UpayaWebhookPayload;
  try {
    payload = (await req.json()) as UpayaWebhookPayload;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON payload' }, { status: 400 });
  }

  try {
    const result = await processUpayaWebhook(payload, isTestHeader);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error('Upaya webhook processing error:', err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Internal webhook error' },
      { status: 500 }
    );
  }
}
