'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Clock,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Truck,
  Webhook,
} from 'lucide-react';
import {
  calculateAdminRateAction,
  reconcileStaleShipmentsAction,
  registerUpayaWebhookAction,
  syncShipmentTrackingAction,
  syncUpayaLocationsAction,
} from '@/app/actions/shipping';
import {
  UPAYA_PICKUP_SLOTS,
  UPAYA_SERVICE_TYPES,
} from '@/lib/shipping/upaya/config';
import { UpayaAreaPicker, type UpayaAreaOption } from '@/components/UpayaAreaPicker';
import { formatMoney } from '@/data/catalog';
import type { UpayaOrderType } from '@/lib/shipping/upaya/types';

interface UpayaPublicStatus {
  enabled: boolean;
  configured: boolean;
  environment: 'staging' | 'production';
  baseUrl: string;
  hasApiKey: boolean;
  hasWebhookSecret: boolean;
  hasSyncSecret: boolean;
  defaultServiceTypeId: number;
  defaultProductCategoryId: number;
  defaultWeightKg: number;
  isStaging: boolean;
}

interface ShippingStats {
  migrationReady: boolean;
  locationsCount: number;
  areasCount: number;
  totalShipments: number;
  activeShipments: number;
  webhookEventsCount: number;
  lastSyncedAt: string | null;
}

interface ShipmentRow {
  id: string;
  orderId: string;
  orderType: string;
  orderReferenceId: string;
  trackingCode: string | null;
  status: string;
  statusDisplay: string;
  isFinal: boolean;
  environment: string;
  currentHub: string | null;
  areaName: string | null;
  codAmount: number;
  estimatedCharge: number | null;
  actualServiceCharge: number | null;
  serviceChargeStatus: string | null;
  codSettlementStatus: string | null;
  lastError: string | null;
  lastSyncedAt: string | null;
  createdAt: string;
  order?: {
    orderReference: string;
    customerName: string;
    customerPhone: string;
  };
}

interface WebhookEventRow {
  id: string;
  updateType: string;
  trackingCode: string | null;
  orderReferenceId: string | null;
  status: string | null;
  processed: boolean;
  error: string | null;
  receivedAt: string;
}

export function ShippingConsole({
  status,
  initialStats,
  initialShipments,
  initialWebhookEvents,
  suggestedWebhookUrl,
}: {
  status: UpayaPublicStatus;
  initialStats: ShippingStats;
  initialShipments: ShipmentRow[];
  initialWebhookEvents: WebhookEventRow[];
  suggestedWebhookUrl: string;
}) {
  const [stats, setStats] = useState(initialStats);
  const [shipments, setShipments] = useState(initialShipments);
  const [webhookEvents] = useState(initialWebhookEvents);

  const [syncingLocations, setSyncingLocations] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [syncingShipmentId, setSyncingShipmentId] = useState<string | null>(null);

  const [webhookUrl, setWebhookUrl] = useState('');
  const [savingWebhook, setSavingWebhook] = useState(false);

  // Rate calculator state
  const [calcArea, setCalcArea] = useState<UpayaAreaOption | null>(null);
  const [calcWeight, setCalcWeight] = useState(String(status.defaultWeightKg || 0.5));
  const [calcServiceTypeId, setCalcServiceTypeId] = useState(status.defaultServiceTypeId || 3);
  const [calcOrderType, setCalcOrderType] = useState<UpayaOrderType>('delivery_order');
  const [calculating, setCalculating] = useState(false);
  const [rateResult, setRateResult] = useState<{
    fromLocationId: number;
    toLocationId: number;
    totalDeliveryCharge: number;
    totalReturnCharge: number;
    targetWeight: number;
  } | null>(null);

  const handleSyncLocations = async () => {
    setSyncingLocations(true);
    try {
      const res = await syncUpayaLocationsAction();
      if (!res.success || !('locationsCount' in res)) {
        toast.error(res.error || 'Failed to sync locations');
        return;
      }
      setStats((prev) => ({
        ...prev,
        migrationReady: true,
        locationsCount: res.locationsCount,
        areasCount: res.areasCount,
        lastSyncedAt: res.syncedAt,
      }));
      toast.success(`Synced ${res.locationsCount} locations (${res.areasCount} areas).`);
    } finally {
      setSyncingLocations(false);
    }
  };

  const handleReconcile = async () => {
    setReconciling(true);
    try {
      const res = await reconcileStaleShipmentsAction(48);
      if (!res.success || !('result' in res) || !res.result) {
        toast.error(res.error || 'Reconciliation failed');
        return;
      }
      toast.success(
        `Checked ${res.result.checked} stale shipment(s): ${res.result.succeeded} updated, ${res.result.failed} failed.`
      );
    } finally {
      setReconciling(false);
    }
  };

  const handleSyncSingle = async (shipmentId: string) => {
    setSyncingShipmentId(shipmentId);
    try {
      const res = await syncShipmentTrackingAction(shipmentId);
      if (!res.success || !('result' in res) || !res.result) {
        toast.error(res.error || 'Tracking sync failed');
        return;
      }
      const r = res.result;
      setShipments((prev) =>
        prev.map((s) =>
          s.id === shipmentId
            ? {
                ...s,
                status: r.status,
                statusDisplay: r.statusDisplay,
                isFinal: r.isFinal,
                currentHub: r.currentHub,
                codSettlementStatus: r.codSettlementStatus,
                actualServiceCharge: r.serviceCharge,
                serviceChargeStatus: r.serviceChargeStatus,
                lastSyncedAt: r.syncedAt,
                lastError: null,
              }
            : s
        )
      );
      toast.success(`Tracking updated: ${r.statusDisplay}`);
    } finally {
      setSyncingShipmentId(null);
    }
  };

  const handleRegisterWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookUrl.trim()) {
      toast.error('Enter the full HTTPS webhook URL including your secret path segment.');
      return;
    }
    setSavingWebhook(true);
    try {
      const res = await registerUpayaWebhookAction(webhookUrl.trim());
      if (!res.success) {
        toast.error(res.error || 'Failed to update webhook URL');
        return;
      }
      toast.success(res.message || 'Webhook URL updated on Upaya.');
    } finally {
      setSavingWebhook(false);
    }
  };

  const handleCalculateRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calcArea) {
      toast.error('Select a destination Upaya area first.');
      return;
    }
    const weight = parseFloat(calcWeight);
    if (!Number.isFinite(weight) || weight <= 0) {
      toast.error('Weight must be greater than 0 kg.');
      return;
    }
    setCalculating(true);
    setRateResult(null);
    try {
      const res = await calculateAdminRateAction({
        locationId: calcArea.locationId,
        serviceTypeId: calcServiceTypeId,
        orderType: calcOrderType,
        weightKg: weight,
      });
      if (!res.success || !('quote' in res) || !res.quote) {
        toast.error(res.error || 'Failed to calculate rate.');
        return;
      }
      setRateResult(res.quote);
    } finally {
      setCalculating(false);
    }
  };

  const cardStyle: React.CSSProperties = {
    background: '#12141a',
    border: '1px solid #1e222b',
    borderRadius: '12px',
    padding: '1.25rem',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {!stats.migrationReady && (
        <div
          style={{
            padding: '1rem 1.25rem',
            borderRadius: '10px',
            background: 'rgba(234, 179, 8, 0.1)',
            border: '1px solid rgba(234, 179, 8, 0.35)',
            color: '#facc15',
            fontSize: '0.85rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
          }}
        >
          <AlertTriangle size={18} />
          <span>
            Database migration <code>0002_confused_captain_stacy.sql</code> has not been applied yet. Run{' '}
            <code>npm run db:migrate</code> to enable Upaya tables.
          </span>
        </div>
      )}

      {/* Connection Status & KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Environment</span>
            <ShieldCheck size={16} style={{ color: status.configured ? (status.isStaging ? '#facc15' : '#4ade80') : '#64748b' }} />
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fff', textTransform: 'capitalize' }}>
            {status.environment}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.35rem', wordBreak: 'break-all' }}>
            {status.baseUrl}
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.6rem', flexWrap: 'wrap' }}>
            <Badge ok={status.hasApiKey} label={status.hasApiKey ? 'API Key Set' : 'Missing API Key'} />
            <Badge ok={status.hasWebhookSecret} label={status.hasWebhookSecret ? 'Webhook Secret Set' : 'No Webhook Secret'} />
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.5rem' }}>Cached Delivery Zones</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#dfff4f', lineHeight: 1 }}>
            {stats.areasCount}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.45rem' }}>
            {stats.locationsCount} locations
          </div>
          <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.25rem' }}>
            Last sync: {stats.lastSyncedAt ? new Date(stats.lastSyncedAt).toLocaleString() : 'Never'}
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.5rem' }}>Shipments</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fff', lineHeight: 1 }}>
            {stats.totalShipments}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.45rem' }}>
            {stats.activeShipments} active · {stats.webhookEventsCount} webhook events
          </div>
          <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.25rem' }}>
            Pickup slots: {UPAYA_PICKUP_SLOTS.join(' · ')}
          </div>
        </div>
      </div>

      {/* Operations Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1rem' }}>
        {/* Sync & Reconciliation */}
        <div style={cardStyle}>
          <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 0.5rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <RefreshCw size={16} style={{ color: '#dfff4f' }} />
            <span>Sync &amp; Reconciliation</span>
          </h2>
          <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 1rem 0', lineHeight: 1.5 }}>
            Refresh Upaya&apos;s locations and areas daily (used for checkout quotes and dispatch). Reconcile checks open shipments with no update in 48 hours (webhooks are not retried).
          </p>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={!status.configured || syncingLocations}
              onClick={handleSyncLocations}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.55rem 1rem',
                borderRadius: '8px',
                border: 'none',
                background: '#dfff4f',
                color: '#000',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: !status.configured || syncingLocations ? 'not-allowed' : 'pointer',
                opacity: !status.configured || syncingLocations ? 0.55 : 1,
              }}
            >
              <RefreshCw size={14} className={syncingLocations ? 'animate-spin' : ''} />
              <span>{syncingLocations ? 'Syncing...' : 'Sync Locations & Areas'}</span>
            </button>

            <button
              type="button"
              disabled={!status.configured || reconciling}
              onClick={handleReconcile}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.55rem 1rem',
                borderRadius: '8px',
                border: '1px solid #282d38',
                background: '#1a1d24',
                color: '#fff',
                fontWeight: 600,
                fontSize: '0.82rem',
                cursor: !status.configured || reconciling ? 'not-allowed' : 'pointer',
                opacity: !status.configured || reconciling ? 0.55 : 1,
              }}
            >
              <RotateCw size={14} className={reconciling ? 'animate-spin' : ''} />
              <span>{reconciling ? 'Reconciling...' : 'Reconcile Stale (48h+)'}</span>
            </button>
          </div>
          <div style={{ marginTop: '0.85rem', fontSize: '0.72rem', color: '#64748b' }}>
            Cron endpoint: <code>POST /api/shipping/upaya/sync</code> (Bearer <code>UPAYA_SYNC_SECRET</code>)
          </div>
        </div>

        {/* Webhook Registration */}
        <div style={cardStyle}>
          <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 0.5rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Webhook size={16} style={{ color: '#38bdf8' }} />
            <span>Webhook Registration</span>
          </h2>
          <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 0.75rem 0', lineHeight: 1.5 }}>
            Calls <code>PUT /update-webhook</code> to register this server&apos;s receiver URL. Expected format:{' '}
            <code style={{ color: '#cbd5e1', wordBreak: 'break-all' }}>{suggestedWebhookUrl}</code>
          </p>
          <form onSubmit={handleRegisterWebhook} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://yourdomain.com/api/webhooks/upaya/your-secret"
              style={{
                flex: 1,
                minWidth: '200px',
                padding: '0.55rem 0.75rem',
                borderRadius: '8px',
                background: '#0e1014',
                border: '1px solid #282d38',
                color: '#fff',
                fontSize: '0.8rem',
              }}
            />
            <button
              type="submit"
              disabled={!status.configured || savingWebhook}
              style={{
                padding: '0.55rem 1rem',
                borderRadius: '8px',
                border: 'none',
                background: '#38bdf8',
                color: '#000',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: !status.configured || savingWebhook ? 'not-allowed' : 'pointer',
                opacity: !status.configured || savingWebhook ? 0.55 : 1,
              }}
            >
              {savingWebhook ? 'Saving...' : 'Set Webhook'}
            </button>
          </form>
        </div>
      </div>

      {/* Live Rate Calculator */}
      <div style={cardStyle}>
        <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 0.85rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Calculator size={16} style={{ color: '#dfff4f' }} />
          <span>Live Rate Calculator (POST /order-rates)</span>
        </h2>
        <form
          onSubmit={handleCalculateRate}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: '0.75rem',
            alignItems: 'end',
          }}
        >
          <div style={{ gridColumn: 'span 2', minWidth: '240px' }}>
            <UpayaAreaPicker
              theme="admin"
              selectedAreaId={calcArea?.id}
              selectedAreaName={calcArea?.searchTitle}
              onSelect={setCalcArea}
              label="Destination Area / Location"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.35rem' }}>
              Weight (kg)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={calcWeight}
              onChange={(e) => setCalcWeight(e.target.value)}
              style={{
                width: '100%',
                padding: '0.55rem 0.75rem',
                borderRadius: '8px',
                background: '#14161c',
                border: '1px solid #282d38',
                color: '#fff',
                fontSize: '0.82rem',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.35rem' }}>
              Service Type
            </label>
            <select
              value={calcServiceTypeId}
              onChange={(e) => setCalcServiceTypeId(Number(e.target.value))}
              style={{
                width: '100%',
                padding: '0.55rem 0.75rem',
                borderRadius: '8px',
                background: '#14161c',
                border: '1px solid #282d38',
                color: '#fff',
                fontSize: '0.82rem',
              }}
            >
              {UPAYA_SERVICE_TYPES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.id} · {st.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.35rem' }}>
              Order Type
            </label>
            <select
              value={calcOrderType}
              onChange={(e) => setCalcOrderType(e.target.value as UpayaOrderType)}
              style={{
                width: '100%',
                padding: '0.55rem 0.75rem',
                borderRadius: '8px',
                background: '#14161c',
                border: '1px solid #282d38',
                color: '#fff',
                fontSize: '0.82rem',
              }}
            >
              <option value="delivery_order">delivery_order</option>
              <option value="return_order">return_order</option>
              <option value="exchange_order">exchange_order</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={!status.configured || calculating}
            style={{
              padding: '0.58rem 1rem',
              borderRadius: '8px',
              border: 'none',
              background: '#dfff4f',
              color: '#000',
              fontWeight: 700,
              fontSize: '0.82rem',
              cursor: !status.configured || calculating ? 'not-allowed' : 'pointer',
              opacity: !status.configured || calculating ? 0.55 : 1,
            }}
          >
            {calculating ? 'Calculating...' : 'Get Quote'}
          </button>
        </form>

        {rateResult && (
          <div
            style={{
              marginTop: '1rem',
              padding: '0.85rem 1rem',
              borderRadius: '8px',
              background: '#0e1014',
              border: '1px solid #282d38',
              display: 'flex',
              gap: '1.5rem',
              flexWrap: 'wrap',
              fontSize: '0.85rem',
            }}
          >
            <div>
              <span style={{ color: '#64748b' }}>Delivery Charge: </span>
              <strong style={{ color: '#dfff4f' }}>{formatMoney(rateResult.totalDeliveryCharge)}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>Return Charge: </span>
              <strong style={{ color: '#fff' }}>{formatMoney(rateResult.totalReturnCharge)}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>Target Weight: </span>
              <strong style={{ color: '#fff' }}>{rateResult.targetWeight} kg</strong>
            </div>
            <div>
              <span style={{ color: '#64748b' }}>Route: </span>
              <strong style={{ color: '#94a3b8' }}>
                {rateResult.fromLocationId} → {rateResult.toLocationId}
              </strong>
            </div>
          </div>
        )}
      </div>

      {/* Shipments Table */}
      <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #1e222b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Truck size={16} style={{ color: '#dfff4f' }} />
            <span>Upaya Shipments ({shipments.length})</span>
          </h2>
          <Link href="/admin/orders" style={{ fontSize: '0.8rem', color: '#dfff4f', textDecoration: 'none', fontWeight: 600 }}>
            Dispatch from Orders →
          </Link>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ background: '#0e1014', borderBottom: '1px solid #1e222b', color: '#64748b', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '0.75rem 1rem' }}>Tracking Code</th>
                <th style={{ padding: '0.75rem 1rem' }}>Order</th>
                <th style={{ padding: '0.75rem 1rem' }}>Type / Env</th>
                <th style={{ padding: '0.75rem 1rem' }}>Status / Hub</th>
                <th style={{ padding: '0.75rem 1rem' }}>COD / Charge</th>
                <th style={{ padding: '0.75rem 1rem' }}>Settlement</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {shipments.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#64748b' }}>
                    No shipments dispatched yet. Open any order in Admin → Orders to dispatch via Upaya.
                  </td>
                </tr>
              ) : (
                shipments.map((s) => (
                  <tr key={s.id} style={{ borderBottom: '1px solid #161820' }}>
                    <td style={{ padding: '0.85rem 1rem', fontFamily: 'monospace', color: '#dfff4f', fontWeight: 700 }}>
                      {s.trackingCode || 'Missing'}
                      {s.lastError && (
                        <div style={{ fontSize: '0.7rem', color: '#ef4444', fontFamily: 'sans-serif', fontWeight: 400 }}>
                          {s.lastError}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <div style={{ color: '#fff', fontWeight: 600 }}>
                        {s.order?.orderReference || s.orderReferenceId}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                        {s.order?.customerName} {s.areaName ? `· ${s.areaName}` : ''}
                      </div>
                    </td>
                    <td style={{ padding: '0.85rem 1rem', fontSize: '0.75rem', color: '#cbd5e1' }}>
                      <div>{s.orderType}</div>
                      <div style={{ color: '#64748b', textTransform: 'uppercase' }}>{s.environment}</div>
                    </td>
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '0.2rem 0.55rem',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          background: s.isFinal
                            ? s.status === 'delivered'
                              ? 'rgba(74, 222, 128, 0.15)'
                              : 'rgba(239, 68, 68, 0.15)'
                            : 'rgba(56, 189, 248, 0.15)',
                          color: s.isFinal
                            ? s.status === 'delivered'
                              ? '#4ade80'
                              : '#fca5a5'
                            : '#38bdf8',
                        }}
                      >
                        {s.statusDisplay}
                      </span>
                      {s.currentHub && (
                        <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.2rem' }}>
                          Hub: {s.currentHub}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '0.85rem 1rem', fontSize: '0.8rem' }}>
                      <div style={{ color: '#fff' }}>COD: {formatMoney(s.codAmount)}</div>
                      <div style={{ color: '#94a3b8', fontSize: '0.72rem' }}>
                        Fee: {s.actualServiceCharge !== null ? formatMoney(s.actualServiceCharge) : s.estimatedCharge !== null ? `~${formatMoney(s.estimatedCharge)}` : '—'}
                      </div>
                    </td>
                    <td style={{ padding: '0.85rem 1rem', fontSize: '0.75rem', color: '#94a3b8' }}>
                      <div>COD: {s.codSettlementStatus || '—'}</div>
                      <div>Fee: {s.serviceChargeStatus || '—'}</div>
                    </td>
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                      <button
                        type="button"
                        disabled={!s.trackingCode || !status.configured || syncingShipmentId === s.id}
                        onClick={() => handleSyncSingle(s.id)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.35rem 0.65rem',
                          borderRadius: '6px',
                          background: '#1a1d24',
                          border: '1px solid #282d38',
                          color: '#fff',
                          fontSize: '0.75rem',
                          cursor: !s.trackingCode || !status.configured ? 'not-allowed' : 'pointer',
                          opacity: !s.trackingCode || !status.configured ? 0.5 : 1,
                        }}
                      >
                        <RotateCw size={12} className={syncingShipmentId === s.id ? 'animate-spin' : ''} />
                        <span>Sync</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Webhook Events */}
      <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #1e222b' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Clock size={16} style={{ color: '#38bdf8' }} />
            <span>Recent Webhook Events ({webhookEvents.length})</span>
          </h2>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ background: '#0e1014', borderBottom: '1px solid #1e222b', color: '#64748b', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '0.65rem 1rem' }}>Received</th>
                <th style={{ padding: '0.65rem 1rem' }}>Type</th>
                <th style={{ padding: '0.65rem 1rem' }}>Tracking</th>
                <th style={{ padding: '0.65rem 1rem' }}>Status</th>
                <th style={{ padding: '0.65rem 1rem' }}>Result</th>
              </tr>
            </thead>
            <tbody>
              {webhookEvents.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '2rem 1rem', textAlign: 'center', color: '#64748b' }}>
                    No webhook events received yet.
                  </td>
                </tr>
              ) : (
                webhookEvents.map((ev) => (
                  <tr key={ev.id} style={{ borderBottom: '1px solid #161820' }}>
                    <td style={{ padding: '0.65rem 1rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                      {new Date(ev.receivedAt).toLocaleString()}
                    </td>
                    <td style={{ padding: '0.65rem 1rem', fontFamily: 'monospace', color: '#cbd5e1' }}>
                      {ev.updateType}
                    </td>
                    <td style={{ padding: '0.65rem 1rem', fontFamily: 'monospace', color: '#dfff4f' }}>
                      {ev.trackingCode || '—'}
                    </td>
                    <td style={{ padding: '0.65rem 1rem', color: '#fff' }}>
                      {ev.status || '—'}
                    </td>
                    <td style={{ padding: '0.65rem 1rem' }}>
                      {ev.error ? (
                        <span style={{ color: '#fca5a5' }}>{ev.error}</span>
                      ) : ev.processed ? (
                        <span style={{ color: '#4ade80', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                          <CheckCircle2 size={12} /> Processed
                        </span>
                      ) : (
                        <span style={{ color: '#eab308' }}>Pending</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Badge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      style={{
        fontSize: '0.68rem',
        fontWeight: 700,
        padding: '0.15rem 0.45rem',
        borderRadius: '4px',
        background: ok ? 'rgba(74, 222, 128, 0.14)' : 'rgba(239, 68, 68, 0.14)',
        color: ok ? '#4ade80' : '#fca5a5',
      }}
    >
      {label}
    </span>
  );
}
