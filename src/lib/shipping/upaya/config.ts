import { env } from '@/lib/env';
import type { UpayaEnvironment } from './types';

export const UPAYA_STAGING_BASE_URL = 'https://staging-api.upaya.com.np/api/v1/client';
export const UPAYA_PRODUCTION_BASE_URL = 'https://portal-api.upaya.com.np/api/v1/client';

export const UPAYA_SERVICE_TYPES = [
  { id: 3, name: 'Door To Door Delivery', slug: 'door-to-door-delivery' },
  { id: 9, name: 'Door To Branch Delivery', slug: 'door-to-branch-delivery' },
  { id: 5, name: 'Branch To Branch Delivery', slug: 'branch-to-branch-delivery' },
  { id: 6, name: 'Activation Delivery', slug: 'activation-delivery' },
  { id: 7, name: 'Bulk Delivery', slug: 'bulk-delivery' },
] as const;

export const UPAYA_PICKUP_SLOTS = [
  '07:00-09:00',
  '09:00-12:00',
  '12:00-17:00',
  '17:00-20:00',
] as const;

export const UPAYA_ORDER_TYPES = [
  { value: 'delivery_order', label: 'Delivery Order', description: 'Send parcel to customer (COD 0–500,000).' },
  { value: 'return_order', label: 'Return Order', description: 'Collect parcel from customer (COD must be 0).' },
  { value: 'exchange_order', label: 'Exchange Order', description: 'Deliver new item and collect old item in one visit.' },
] as const;

export const UPAYA_FINAL_STATUSES = new Set([
  'delivered',
  'returned-to-vendor',
  'cancelled',
  'loss-and-damage',
  'dispose',
]);

export const UPAYA_STATUS_META: Record<string, { stage: string; label: string; rank: number }> = {
  'pending-dispatch': { stage: 'Pending', label: 'Pending Dispatch', rank: 0 },
  'unassigned-pickup': { stage: 'Pickup', label: 'Unassigned Pickup', rank: 10 },
  'assigned-pickup': { stage: 'Pickup', label: 'Assigned Pickup', rank: 15 },
  'failed-pickup': { stage: 'Pickup', label: 'Failed Pickup', rank: 18 },
  'picked-up-by-rider': { stage: 'Pickup', label: 'Picked Up By Rider', rank: 20 },
  'inbound-at-warehouse': { stage: 'Hub', label: 'Inbound At Warehouse', rank: 30 },
  'midmile-sortation': { stage: 'Hub', label: 'Midmile Sortation', rank: 35 },
  'prepared-for-transit': { stage: 'Hub', label: 'Prepared For Transit', rank: 40 },
  'in-transit-to-hub': { stage: 'Transit', label: 'In Transit To Hub', rank: 45 },
  'in-transit': { stage: 'Transit', label: 'In Transit', rank: 48 },
  'received-at-hub': { stage: 'Hub', label: 'Received At Hub', rank: 55 },
  'ready-for-dispatch': { stage: 'Hub', label: 'Ready For Dispatch', rank: 60 },
  'dispatched-with-rider': { stage: 'Delivery', label: 'Dispatched With Rider', rank: 70 },
  'on-field-failed-delivery': { stage: 'Delivery', label: 'Delivery Attempt Failed', rank: 72 },
  hold: { stage: 'Exception', label: 'On Hold', rank: 73 },
  redirected: { stage: 'Exception', label: 'Redirected', rank: 74 },
  'followup-for-return': { stage: 'Return', label: 'Followup For Return', rank: 80 },
  'confirmed-for-return': { stage: 'Return', label: 'Confirmed For Return', rank: 82 },
  'return-processed-from-hub': { stage: 'Return', label: 'Return Processed From Hub', rank: 85 },
  'return-received-at-central-facility': { stage: 'Return', label: 'Return At Central Facility', rank: 88 },
  'out-for-return': { stage: 'Return', label: 'Out For Return', rank: 90 },
  'on-field-failed-return': { stage: 'Return', label: 'Failed Return Attempt', rank: 92 },
  delivered: { stage: 'Final', label: 'Delivered', rank: 100 },
  'returned-to-vendor': { stage: 'Final', label: 'Returned To Vendor', rank: 100 },
  cancelled: { stage: 'Final', label: 'Cancelled', rank: 100 },
  'loss-and-damage': { stage: 'Final', label: 'Loss And Damage', rank: 100 },
  dispose: { stage: 'Final', label: 'Disposed', rank: 100 },
};

export interface UpayaConfig {
  enabled: boolean;
  environment: UpayaEnvironment;
  baseUrl: string;
  apiKey: string | undefined;
  webhookSecret: string | undefined;
  syncSecret: string | undefined;
  defaultServiceTypeId: number;
  defaultProductCategoryId: number;
  defaultWeightKg: number;
  configured: boolean;
}

export function getUpayaConfig(): UpayaConfig {
  const environment: UpayaEnvironment = env.UPAYA_ENV === 'production' ? 'production' : 'staging';
  const defaultBaseUrl =
    environment === 'production' ? UPAYA_PRODUCTION_BASE_URL : UPAYA_STAGING_BASE_URL;
  const baseUrl = (env.UPAYA_API_BASE_URL || defaultBaseUrl).replace(/\/+$/, '');
  const apiKey = env.UPAYA_API_KEY?.trim() || undefined;
  const enabled = env.UPAYA_ENABLED !== 'false';
  const defaultServiceTypeId = parseInt(env.UPAYA_DEFAULT_SERVICE_TYPE_ID || '3', 10) || 3;
  const defaultProductCategoryId = parseInt(env.UPAYA_DEFAULT_PRODUCT_CATEGORY_ID || '5', 10) || 5;
  const parsedWeight = parseFloat(env.UPAYA_DEFAULT_WEIGHT_KG || '0.5');
  const defaultWeightKg = Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : 0.5;

  return {
    enabled,
    environment,
    baseUrl,
    apiKey,
    webhookSecret: env.UPAYA_WEBHOOK_SECRET?.trim() || undefined,
    syncSecret: env.UPAYA_SYNC_SECRET?.trim() || undefined,
    defaultServiceTypeId,
    defaultProductCategoryId,
    defaultWeightKg,
    configured: Boolean(enabled && apiKey),
  };
}

export function isUpayaConfigured(): boolean {
  return getUpayaConfig().configured;
}

export function getUpayaPublicStatus() {
  const cfg = getUpayaConfig();
  return {
    enabled: cfg.enabled,
    configured: cfg.configured,
    environment: cfg.environment,
    baseUrl: cfg.baseUrl,
    hasApiKey: Boolean(cfg.apiKey),
    hasWebhookSecret: Boolean(cfg.webhookSecret),
    hasSyncSecret: Boolean(cfg.syncSecret),
    defaultServiceTypeId: cfg.defaultServiceTypeId,
    defaultProductCategoryId: cfg.defaultProductCategoryId,
    defaultWeightKg: cfg.defaultWeightKg,
    isStaging: cfg.environment === 'staging' || cfg.baseUrl.includes('staging-api'),
  };
}

/**
 * Normalizes order reference ID for Upaya:
 * Upaya only accepts letters, numbers, underscore, and space (max 250).
 * Deal Drip references use hyphens (e.g. 'DD-73920194' -> 'DD_73920194').
 */
export function sanitizeOrderReferenceId(ref: string): string {
  return ref
    .replace(/[^A-Za-z0-9_ ]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 250);
}

/**
 * Normalizes a Nepal mobile number to strict 10-digit digits-only format required by Upaya.
 */
export function normalizeUpayaPhone(phone: string): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00977') && digits.length === 15) {
    digits = digits.slice(5);
  } else if (digits.startsWith('977') && digits.length === 13) {
    digits = digits.slice(3);
  }
  if (/^9[678]\d{8}$/.test(digits)) {
    return digits;
  }
  return null;
}

/**
 * Converts Title Case status strings from /track-order (e.g. "Picked Up By Rider")
 * to canonical lowercase-hyphen webhook format ("picked-up-by-rider").
 */
export function normalizeUpayaStatus(rawStatus: string | null | undefined): string {
  if (!rawStatus) return 'in-progress';
  const cleaned = rawStatus.trim().toLowerCase().replace(/[\s_]+/g, '-');
  return cleaned || 'in-progress';
}

export function getUpayaStatusMeta(rawStatus: string | null | undefined): {
  status: string;
  stage: string;
  label: string;
  isFinal: boolean;
  rank: number;
} {
  const status = normalizeUpayaStatus(rawStatus);
  const meta = UPAYA_STATUS_META[status];
  if (meta) {
    return {
      status,
      stage: meta.stage,
      label: meta.label,
      isFinal: UPAYA_FINAL_STATUSES.has(status),
      rank: meta.rank,
    };
  }
  // Spec: treat unknown statuses as "in progress"; never fail.
  return {
    status,
    stage: 'In Progress',
    label: status
      .split('-')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' '),
    isFinal: false,
    rank: 50,
  };
}

export function isUpayaFinalStatus(rawStatus: string | null | undefined): boolean {
  return UPAYA_FINAL_STATUSES.has(normalizeUpayaStatus(rawStatus));
}

/**
 * Prevents out-of-order webhooks from regressing finalized or later-stage shipments.
 */
export function shouldApplyUpayaStatusTransition(
  currentStatus: string,
  incomingStatus: string
): boolean {
  const current = getUpayaStatusMeta(currentStatus);
  const incoming = getUpayaStatusMeta(incomingStatus);

  // Never overwrite a final status with anything else
  if (current.isFinal) {
    return false;
  }
  if (incoming.isFinal) {
    return true;
  }
  if (current.status === incoming.status) {
    return false;
  }
  // Exception / retry states can update even if same stage or slightly earlier retry
  if (
    incoming.status === 'failed-pickup' ||
    incoming.status === 'on-field-failed-delivery' ||
    incoming.status === 'on-field-failed-return' ||
    incoming.status === 'hold' ||
    incoming.status === 'redirected'
  ) {
    return incoming.rank >= current.rank - 5;
  }
  return incoming.rank >= current.rank;
}

/**
 * Maps Upaya courier status to Deal Drip orders.status without downgrading existing states.
 */
export function mapUpayaStatusToDealDripOrderStatus(
  upayaStatus: string,
  currentOrderStatus: string
): string | null {
  if (currentOrderStatus === 'delivered' || currentOrderStatus === 'cancelled') {
    return null;
  }

  const normalized = normalizeUpayaStatus(upayaStatus);
  if (normalized === 'delivered') {
    return 'delivered';
  }
  if (
    normalized === 'picked-up-by-rider' ||
    normalized === 'inbound-at-warehouse' ||
    normalized === 'midmile-sortation' ||
    normalized === 'prepared-for-transit' ||
    normalized === 'in-transit-to-hub' ||
    normalized === 'in-transit' ||
    normalized === 'received-at-hub' ||
    normalized === 'ready-for-dispatch' ||
    normalized === 'dispatched-with-rider'
  ) {
    if (
      currentOrderStatus === 'confirmed' ||
      currentOrderStatus === 'processing' ||
      currentOrderStatus === 'pending_confirmation'
    ) {
      return 'shipped';
    }
  }
  return null;
}

/**
 * Parses Upaya date strings like "2026-10-08 09:05:41" (Nepal UTC+05:45) or "N/A".
 */
export function parseUpayaDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toUpperCase() === 'N/A') return null;
  return trimmed;
}

export function truncateText(value: string, maxLen: number): string {
  const clean = value.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen).trim();
}
