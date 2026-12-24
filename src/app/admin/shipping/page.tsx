import React from 'react';
import { getUpayaPublicStatus } from '@/lib/shipping/upaya/config';
import {
  getAllShipmentsAdmin,
  getRecentWebhookEventsAdmin,
  getShippingAdminStats,
} from '@/lib/shipping/upaya/service';
import { env } from '@/lib/env';
import { ShippingConsole } from './ShippingConsole';

export const dynamic = 'force-dynamic';

export default async function AdminShippingPage() {
  const [status, stats, shipments, webhookEvents] = await Promise.all([
    Promise.resolve(getUpayaPublicStatus()),
    getShippingAdminStats(),
    getAllShipmentsAdmin(100),
    getRecentWebhookEventsAdmin(40),
  ]);

  const baseAppUrl = (env.NEXT_PUBLIC_APP_URL || '').replace(/\/+$/, '');
  const suggestedWebhookUrl =
    baseAppUrl && status.hasWebhookSecret
      ? `${baseAppUrl}/api/webhooks/upaya/[UPAYA_WEBHOOK_SECRET]`
      : `${baseAppUrl || 'https://your-domain.com'}/api/webhooks/upaya/<random-secret>`;

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: '0 0 0.35rem 0', letterSpacing: '-0.02em' }}>
          Upaya Logistics &amp; Shipping
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '0.9rem', margin: 0 }}>
          Sync Nepal delivery zones, test live rates, manage webhooks, and reconcile Upaya shipments.
        </p>
      </div>

      <ShippingConsole
        status={status}
        initialStats={stats}
        initialShipments={shipments.map((s) => ({
          ...s,
          lastSyncedAt: s.lastSyncedAt ? s.lastSyncedAt.toISOString() : null,
          createdAt: s.createdAt.toISOString(),
        }))}
        initialWebhookEvents={webhookEvents.map((ev) => ({
          ...ev,
          receivedAt: ev.receivedAt.toISOString(),
        }))}
        suggestedWebhookUrl={suggestedWebhookUrl}
      />
    </div>
  );
}
