import crypto from 'node:crypto';
import { db } from '@/db';
import * as schema from '@/db/schema';
import { eq, and, or, ilike, desc, asc, isNotNull, lt, isNull, inArray, sql } from 'drizzle-orm';
import { FREE_SHIPPING } from '@/data/products';
import {
  getUpayaConfig,
  getUpayaStatusMeta,
  mapUpayaStatusToDealDripOrderStatus,
  normalizeUpayaPhone,
  normalizeUpayaStatus,
  parseUpayaDate,
  sanitizeOrderReferenceId,
  shouldApplyUpayaStatusTransition,
  truncateText,
} from './config';
import {
  addOrderComment,
  calculateRate,
  createOrdersSafe,
  listLocations,
  setWebhookUrl,
  trackOrder,
  updateCodAmount,
  UpayaApiError,
} from './client';
import type {
  UpayaCreateOrderItem,
  UpayaOrderType,
  UpayaWebhookCommentPayload,
  UpayaWebhookOrderStatusPayload,
  UpayaWebhookPayload,
} from './types';
import type {
  UpayaOrderComment,
  UpayaProofSnapshot,
  UpayaTrackingEvent,
} from '@/db/schema/shipping';

const LOCATION_REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000; // Daily refresh per Upaya spec
let activeLocationsSync: Promise<{ locationsCount: number; areasCount: number; syncedAt: string }> | null = null;

function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; cause?: { code?: string }; message?: string };
  if (e.code === '42P01' || e.cause?.code === '42P01') return true;
  if (typeof e.message === 'string' && e.message.includes('does not exist')) return true;
  return false;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

/**
 * Fetches all locations & areas from Upaya GET /locations and upserts them into Neon PostgreSQL.
 */
export async function syncUpayaLocations(): Promise<{
  locationsCount: number;
  areasCount: number;
  syncedAt: string;
}> {
  if (activeLocationsSync) {
    return activeLocationsSync;
  }

  activeLocationsSync = (async () => {
    const { locations } = await listLocations();
    const now = new Date();

    // Deduplicate by ID (Postgres ON CONFLICT rejects duplicate keys within a single batch statement)
    const locMap = new Map<number, (typeof locations)[number]>();
    const areaMap = new Map<
      number,
      {
        id: number;
        locationId: number;
        name: string;
        searchTitle: string;
        locationName: string;
        hubName: string | null;
        syncedAt: Date;
      }
    >();

    for (const loc of locations) {
      if (!Number.isInteger(loc.id)) continue;
      locMap.set(loc.id, loc);
      for (const a of loc.areas) {
        if (!Number.isInteger(a.id)) continue;
        areaMap.set(a.id, {
          id: a.id,
          locationId: loc.id,
          name: a.name,
          searchTitle: a.searchTitle,
          locationName: loc.name,
          hubName: loc.hubName,
          syncedAt: now,
        });
      }
    }

    const locRows = [...locMap.values()].map((loc) => ({
      id: loc.id,
      name: loc.name,
      hubName: loc.hubName,
      areas: loc.areas,
      syncedAt: now,
    }));

    const LOC_CHUNK = 100;
    for (let i = 0; i < locRows.length; i += LOC_CHUNK) {
      const chunk = locRows.slice(i, i + LOC_CHUNK);
      if (chunk.length === 0) continue;
      await db
        .insert(schema.upayaLocations)
        .values(chunk)
        .onConflictDoUpdate({
          target: schema.upayaLocations.id,
          set: {
            name: sql`excluded.name`,
            hubName: sql`excluded.hub_name`,
            areas: sql`excluded.areas`,
            syncedAt: sql`excluded.synced_at`,
          },
        });
    }

    const areaRows = [...areaMap.values()];
    const AREA_CHUNK = 250;
    for (let i = 0; i < areaRows.length; i += AREA_CHUNK) {
      const chunk = areaRows.slice(i, i + AREA_CHUNK);
      if (chunk.length === 0) continue;
      await db
        .insert(schema.upayaAreas)
        .values(chunk)
        .onConflictDoUpdate({
          target: schema.upayaAreas.id,
          set: {
            locationId: sql`excluded.location_id`,
            name: sql`excluded.name`,
            searchTitle: sql`excluded.search_title`,
            locationName: sql`excluded.location_name`,
            hubName: sql`excluded.hub_name`,
            syncedAt: sql`excluded.synced_at`,
          },
        });
    }

    return {
      locationsCount: locRows.length,
      areasCount: areaRows.length,
      syncedAt: now.toISOString(),
    };
  })().finally(() => {
    activeLocationsSync = null;
  });

  return activeLocationsSync;
}

/**
 * Searches synced Upaya areas for checkout & admin pickers.
 * Lazily refreshes cache if empty or >24h stale and API key is configured.
 */
export async function searchUpayaAreas(query: string, limit = 25): Promise<{
  configured: boolean;
  synced: boolean;
  syncedAt: string | null;
  areas: Array<{
    id: number;
    locationId: number;
    name: string;
    searchTitle: string;
    locationName: string;
    hubName: string | null;
  }>;
  error?: string;
}> {
  const cfg = getUpayaConfig();
  const safeLimit = Math.max(1, Math.min(100, limit));

  try {
    const latest = await db
      .select({ syncedAt: schema.upayaLocations.syncedAt })
      .from(schema.upayaLocations)
      .orderBy(desc(schema.upayaLocations.syncedAt))
      .limit(1);

    const lastSync = latest[0]?.syncedAt ?? null;
    const isStale = !lastSync || Date.now() - lastSync.getTime() > LOCATION_REFRESH_INTERVAL_MS;

    if (isStale && cfg.configured) {
      if (!lastSync) {
        // First time: wait briefly so initial picker returns real data
        try {
          await syncUpayaLocations();
        } catch (err) {
          console.warn('Upaya initial location sync failed:', err);
        }
      } else {
        // Subsequent daily refresh: fire-and-forget so checkout search stays fast
        syncUpayaLocations().catch((err) =>
          console.warn('Upaya background location refresh failed:', err)
        );
      }
    }

    const trimmed = query.trim();
    const rows = trimmed
      ? await db
          .select({
            id: schema.upayaAreas.id,
            locationId: schema.upayaAreas.locationId,
            name: schema.upayaAreas.name,
            searchTitle: schema.upayaAreas.searchTitle,
            locationName: schema.upayaAreas.locationName,
            hubName: schema.upayaAreas.hubName,
          })
          .from(schema.upayaAreas)
          .where(
            or(
              ilike(schema.upayaAreas.searchTitle, `%${trimmed}%`),
              ilike(schema.upayaAreas.name, `%${trimmed}%`),
              ilike(schema.upayaAreas.locationName, `%${trimmed}%`),
              ilike(schema.upayaAreas.hubName, `%${trimmed}%`)
            )
          )
          .orderBy(asc(schema.upayaAreas.searchTitle))
          .limit(safeLimit)
      : await db
          .select({
            id: schema.upayaAreas.id,
            locationId: schema.upayaAreas.locationId,
            name: schema.upayaAreas.name,
            searchTitle: schema.upayaAreas.searchTitle,
            locationName: schema.upayaAreas.locationName,
            hubName: schema.upayaAreas.hubName,
          })
          .from(schema.upayaAreas)
          .orderBy(asc(schema.upayaAreas.locationName), asc(schema.upayaAreas.name))
          .limit(safeLimit);

    return {
      configured: cfg.configured,
      synced: rows.length > 0 || Boolean(lastSync),
      syncedAt: lastSync ? lastSync.toISOString() : null,
      areas: rows,
    };
  } catch (err) {
    if (isMissingTableError(err)) {
      return {
        configured: cfg.configured,
        synced: false,
        syncedAt: null,
        areas: [],
        error: 'Database migration pending. Run npm run db:migrate.',
      };
    }
    throw err;
  }
}

export async function getUpayaAreaById(areaId: number) {
  try {
    const rows = await db
      .select()
      .from(schema.upayaAreas)
      .where(eq(schema.upayaAreas.id, areaId))
      .limit(1);
    return rows[0] ?? null;
  } catch (err) {
    if (isMissingTableError(err)) return null;
    throw err;
  }
}

export interface CartWeightItem {
  productId: string;
  variantId?: string;
  quantity: number;
}

export async function computeCartMetricsFromDb(items: CartWeightItem[]): Promise<{
  totalWeightKg: number;
  subtotal: number;
  itemCount: number;
}> {
  const cfg = getUpayaConfig();
  let totalWeightKg = 0;
  let subtotal = 0;
  let itemCount = 0;

  for (const item of items) {
    const qty = Math.max(1, Math.floor(item.quantity || 1));
    itemCount += qty;

    const product = await db.query.products.findFirst({
      where: eq(schema.products.id, item.productId),
      with: { variants: true },
    });

    if (!product) {
      totalWeightKg += cfg.defaultWeightKg * qty;
      continue;
    }

    const variant =
      product.variants.find(
        (v) => v.variantCode === item.variantId || v.id === item.variantId
      ) ?? product.variants[0];

    const unitPrice = variant?.priceOverride ?? product.basePrice;
    const unitWeight =
      product.weightKg && product.weightKg > 0 ? product.weightKg : cfg.defaultWeightKg;

    subtotal += unitPrice * qty;
    totalWeightKg += unitWeight * qty;
  }

  return {
    totalWeightKg: Math.max(0.1, Math.round(totalWeightKg * 100) / 100),
    subtotal,
    itemCount,
  };
}

export interface CheckoutDeliveryQuote {
  available: boolean;
  configured: boolean;
  areaId: number | null;
  areaName: string | null;
  locationId: number | null;
  locationName: string | null;
  hubName: string | null;
  serviceTypeId: number;
  totalWeightKg: number;
  targetWeightKg: number | null;
  estimatedCourierCharge: number | null;
  returnCharge: number | null;
  shippingAmount: number; // Authoritative amount charged to customer (0 if waived or unavailable)
  freeShippingApplied: boolean;
  freeShippingThreshold: number;
  reason?: string;
}

/**
 * Authoritative server-side delivery rate quote for checkout.
 * Uses DB product weights and Upaya POST /order-rates.
 */
export async function getCheckoutDeliveryQuote(params: {
  areaId?: number;
  locationId?: number;
  serviceTypeId?: number;
  items: CartWeightItem[];
  subtotalOverride?: number;
}): Promise<CheckoutDeliveryQuote> {
  const cfg = getUpayaConfig();
  const serviceTypeId = params.serviceTypeId || cfg.defaultServiceTypeId;

  let totalWeightKg = cfg.defaultWeightKg;
  let subtotal = params.subtotalOverride ?? 0;

  try {
    if (params.items.length > 0) {
      const metrics = await computeCartMetricsFromDb(params.items);
      totalWeightKg = metrics.totalWeightKg;
      if (params.subtotalOverride === undefined) {
        subtotal = metrics.subtotal;
      }
    }
  } catch (err) {
    console.warn('Could not compute cart weight from DB, using default weight:', err);
  }

  const freeShippingApplied = subtotal >= FREE_SHIPPING && subtotal > 0;

  let locationId = params.locationId ?? null;
  let locationName: string | null = null;
  let areaName: string | null = null;
  let hubName: string | null = null;

  if (params.areaId) {
    const area = await getUpayaAreaById(params.areaId);
    if (area) {
      locationId = area.locationId;
      locationName = area.locationName;
      areaName = area.searchTitle;
      hubName = area.hubName ?? null;
    }
  }

  if (!cfg.configured) {
    return {
      available: false,
      configured: false,
      areaId: params.areaId ?? null,
      areaName,
      locationId,
      locationName,
      hubName,
      serviceTypeId,
      totalWeightKg,
      targetWeightKg: null,
      estimatedCourierCharge: null,
      returnCharge: null,
      shippingAmount: 0,
      freeShippingApplied,
      freeShippingThreshold: FREE_SHIPPING,
      reason: 'Live Upaya rates are not configured yet (set UPAYA_API_KEY).',
    };
  }

  if (!locationId) {
    return {
      available: false,
      configured: true,
      areaId: params.areaId ?? null,
      areaName,
      locationId: null,
      locationName: null,
      hubName: null,
      serviceTypeId,
      totalWeightKg,
      targetWeightKg: null,
      estimatedCourierCharge: null,
      returnCharge: null,
      shippingAmount: 0,
      freeShippingApplied,
      freeShippingThreshold: FREE_SHIPPING,
      reason: 'Select a valid Upaya delivery area to calculate shipping.',
    };
  }

  try {
    const quote = await calculateRate({
      location_id: locationId,
      service_type_id: serviceTypeId,
      order_type: 'delivery_order',
      initial_weight: totalWeightKg,
    });

    const courierCharge = Math.max(0, Math.round(quote.totalDeliveryCharge));
    const shippingAmount = freeShippingApplied ? 0 : courierCharge;

    return {
      available: true,
      configured: true,
      areaId: params.areaId ?? null,
      areaName,
      locationId: quote.toLocationId || locationId,
      locationName,
      hubName,
      serviceTypeId,
      totalWeightKg,
      targetWeightKg: quote.targetWeight ?? totalWeightKg,
      estimatedCourierCharge: courierCharge,
      returnCharge: Math.max(0, Math.round(quote.totalReturnCharge)),
      shippingAmount,
      freeShippingApplied,
      freeShippingThreshold: FREE_SHIPPING,
    };
  } catch (err) {
    const msg = err instanceof UpayaApiError ? err.message : 'Unable to fetch Upaya rate right now.';
    return {
      available: false,
      configured: true,
      areaId: params.areaId ?? null,
      areaName,
      locationId,
      locationName,
      hubName,
      serviceTypeId,
      totalWeightKg,
      targetWeightKg: null,
      estimatedCourierCharge: null,
      returnCharge: null,
      shippingAmount: 0,
      freeShippingApplied,
      freeShippingThreshold: FREE_SHIPPING,
      reason: msg,
    };
  }
}

export interface DispatchOrderInput {
  orderId: string;
  orderType?: UpayaOrderType;
  areaId?: number;
  serviceTypeId?: number;
  productCategoryId?: number;
  weightKg?: number;
  lengthCm?: number | null;
  breadthCm?: number | null;
  heightCm?: number | null;
  codAmountOverride?: number;
  alternatePhone?: string;
  clientNote?: string;
  // Required for exchange_order
  returnProductName?: string;
  returnProductWeight?: number;
  returnProductCategoryId?: number;
  returnItemValue?: number;
  returnProductDescription?: string;
  returnProductLength?: number | null;
  returnProductBreadth?: number | null;
  returnProductHeight?: number | null;
  allowMultiple?: boolean;
}

export interface DispatchBatchResult {
  success: boolean;
  recoveredFromTimeout: boolean;
  shipments: Array<{
    orderId: string;
    orderReference: string;
    shipmentId: string;
    orderReferenceId: string;
    trackingCode: string | null;
    status: string;
    error?: string;
  }>;
  error?: string;
}

/**
 * Dispatches one or more Deal Drip orders to Upaya via POST /add-order (max 100 per call).
 * Uses duplicate-safe createOrdersSafe() and validates every field strictly.
 */
export async function dispatchOrdersToUpaya(
  inputs: DispatchOrderInput[]
): Promise<DispatchBatchResult> {
  const cfg = getUpayaConfig();
  if (!cfg.configured) {
    return {
      success: false,
      recoveredFromTimeout: false,
      shipments: [],
      error: 'Upaya API is not configured. Set UPAYA_API_KEY in server environment.',
    };
  }

  if (!inputs.length) {
    return {
      success: false,
      recoveredFromTimeout: false,
      shipments: [],
      error: 'Select at least one order to dispatch.',
    };
  }

  if (inputs.length > 100) {
    return {
      success: false,
      recoveredFromTimeout: false,
      shipments: [],
      error: 'Upaya accepts at most 100 orders per batch request.',
    };
  }

  const orderIds = [...new Set(inputs.map((i) => i.orderId))];
  const orderRows = await db.query.orders.findMany({
    where: inArray(schema.orders.id, orderIds),
    with: {
      items: true,
      shipments: true,
    },
  });

  const orderMap = new Map(orderRows.map((o) => [o.id, o]));
  const prepared: Array<{
    input: DispatchOrderInput;
    order: (typeof orderRows)[number];
    areaId: number;
    locationId: number | null;
    areaName: string | null;
    orderType: UpayaOrderType;
    serviceTypeId: number;
    productCategoryId: number;
    orderReferenceId: string;
    weightKg: number;
    codAmount: number;
    declaredValue: number;
    payload: UpayaCreateOrderItem;
  }> = [];

  for (const input of inputs) {
    const order = orderMap.get(input.orderId);
    if (!order) {
      return {
        success: false,
        recoveredFromTimeout: false,
        shipments: [],
        error: `Order ${input.orderId} not found.`,
      };
    }

    const orderType: UpayaOrderType = input.orderType ?? 'delivery_order';
    if (orderType === 'delivery_order' && !input.allowMultiple) {
      const existingActive = order.shipments.find(
        (s) =>
          s.orderType === 'delivery_order' &&
          s.trackingCode &&
          s.status !== 'cancelled' &&
          s.status !== 'returned-to-vendor'
      );
      if (existingActive) {
        return {
          success: false,
          recoveredFromTimeout: false,
          shipments: [],
          error: `Order ${order.orderReference} already has an active Upaya shipment (${existingActive.trackingCode}).`,
        };
      }
    }

    const areaId = input.areaId ?? order.deliveryAddress.upayaAreaId;
    if (!areaId || !Number.isInteger(areaId)) {
      return {
        success: false,
        recoveredFromTimeout: false,
        shipments: [],
        error: `Order ${order.orderReference} is missing an Upaya area_id. Select a delivery area before dispatching.`,
      };
    }

    const phone = normalizeUpayaPhone(order.customerPhone);
    if (!phone) {
      return {
        success: false,
        recoveredFromTimeout: false,
        shipments: [],
        error: `Order ${order.orderReference} phone (${order.customerPhone}) must be a valid 10-digit Nepal mobile number.`,
      };
    }

    const areaRow = await getUpayaAreaById(areaId);
    const locationId = areaRow?.locationId ?? order.deliveryAddress.upayaLocationId ?? null;
    const areaName = areaRow?.searchTitle ?? order.deliveryAddress.upayaAreaName ?? null;

    const serviceTypeId = input.serviceTypeId ?? cfg.defaultServiceTypeId;
    const productCategoryId = input.productCategoryId ?? cfg.defaultProductCategoryId;

    // Weight: explicit override > sum of product weights > default
    let weightKg = input.weightKg && input.weightKg > 0 ? input.weightKg : 0;
    if (!weightKg) {
      const metrics = await computeCartMetricsFromDb(
        order.items.map((it) => ({
          productId: it.productId,
          variantId: it.variantId ?? undefined,
          quantity: it.quantity,
        }))
      );
      weightKg = metrics.totalWeightKg;
    }

    const declaredValue = Math.max(1, Math.round(order.total || order.subtotal || 1));

    // Upaya COD rules:
    // - return_order: MUST be 0
    // - prepaid (paid online): MUST be 0
    // - COD unpaid: default to order.total (0..500000)
    let codAmount = 0;
    if (orderType === 'return_order') {
      codAmount = 0;
    } else if (input.codAmountOverride !== undefined && Number.isFinite(input.codAmountOverride)) {
      codAmount = Math.max(0, Math.min(500000, Math.round(input.codAmountOverride)));
    } else if (order.paymentMethod === 'cod' && order.paymentStatus !== 'paid') {
      codAmount = Math.max(0, Math.min(500000, Math.round(order.total)));
    } else {
      codAmount = 0;
    }

    const baseRef = sanitizeOrderReferenceId(order.orderReference);
    const suffix =
      order.shipments.length > 0
        ? `_${orderType === 'exchange_order' ? 'EX' : orderType === 'return_order' ? 'RT' : 'S'}${order.shipments.length + 1}`
        : '';
    const orderReferenceId = sanitizeOrderReferenceId(`${baseRef}${suffix}`);

    const rawAddrParts = [
      order.deliveryAddress.areaTole,
      order.deliveryAddress.ward ? `Ward ${order.deliveryAddress.ward}` : '',
      order.deliveryAddress.municipality,
      order.deliveryAddress.district,
    ]
      .map((v) => (v || '').trim())
      .filter(Boolean);
    const seenAddr = new Set<string>();
    const addrParts = rawAddrParts.filter((part) => {
      const key = part.toLowerCase();
      if (seenAddr.has(key)) return false;
      seenAddr.add(key);
      return true;
    });
    const receiverAddress = truncateText(addrParts.join(', '), 100);
    const receiverLandmark = order.deliveryAddress.streetLandmark
      ? truncateText(order.deliveryAddress.streetLandmark, 250)
      : undefined;

    const descriptionSummary = truncateText(
      order.items
        .map((i) => `${i.quantity}x ${i.productNameSnapshot}${i.variantNameSnapshot ? ` (${i.variantNameSnapshot})` : ''}`)
        .join(', '),
      250
    );

    const payload: UpayaCreateOrderItem = {
      receiver_name: truncateText(order.customerName, 100),
      receiver_contact: phone,
      receiver_address: receiverAddress || truncateText(order.deliveryAddress.district, 100),
      area_id: areaId,
      service_type_id: serviceTypeId,
      product_category_id: productCategoryId,
      product_description: descriptionSummary || undefined,
      product_price: declaredValue,
      cod_amount: codAmount,
      weight: weightKg,
      order_type: orderType,
      order_reference_id: orderReferenceId,
    };

    if (receiverLandmark) payload.receiver_landmark = receiverLandmark;

    if (input.alternatePhone) {
      const altClean = input.alternatePhone.replace(/\D/g, '');
      if (altClean) payload.receiver_alternate_number = altClean;
    }

    const note = input.clientNote ?? order.deliveryAddress.deliveryInstructions ?? order.notes ?? undefined;
    if (note && note.trim()) {
      payload.client_note = truncateText(note, 250);
    }

    if (input.lengthCm && input.lengthCm >= 0.1) payload.length = input.lengthCm;
    if (input.breadthCm && input.breadthCm >= 0.1) payload.breadth = input.breadthCm;
    if (input.heightCm && input.heightCm >= 0.1) payload.height = input.heightCm;

    if (orderType === 'exchange_order') {
      if (
        !input.returnProductName?.trim() ||
        !input.returnProductWeight ||
        input.returnProductWeight <= 0 ||
        !input.returnProductCategoryId ||
        !input.returnItemValue ||
        input.returnItemValue <= 0
      ) {
        return {
          success: false,
          recoveredFromTimeout: false,
          shipments: [],
          error: `Exchange order ${order.orderReference} requires return product name, weight (>0), category, and value.`,
        };
      }
      payload.return_product_name = truncateText(input.returnProductName, 100);
      payload.return_product_weight = input.returnProductWeight;
      payload.return_product_category_id = input.returnProductCategoryId;
      payload.return_item_value = Math.round(input.returnItemValue);
      if (input.returnProductDescription?.trim()) {
        payload.return_product_description = truncateText(input.returnProductDescription, 250);
      }
      // Always include these three keys even as null to avoid HTTP 401 "Undefined array key"
      payload.return_product_length = input.returnProductLength ?? null;
      payload.return_product_breadth = input.returnProductBreadth ?? null;
      payload.return_product_height = input.returnProductHeight ?? null;
    }

    prepared.push({
      input,
      order,
      areaId,
      locationId,
      areaName,
      orderType,
      serviceTypeId,
      productCategoryId,
      orderReferenceId,
      weightKg,
      codAmount,
      declaredValue,
      payload,
    });
  }

  let createResult;
  try {
    createResult = await createOrdersSafe(prepared.map((p) => p.payload));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upaya /add-order failed.';
    return {
      success: false,
      recoveredFromTimeout: false,
      shipments: [],
      error: message,
    };
  }

  // Match responses by orderReferenceId (per Upaya docs & FAQ)
  const resultByRef = new Map<string, string>();
  for (const r of createResult.results) {
    if (r.orderReferenceId && r.trackingCode) {
      resultByRef.set(r.orderReferenceId, r.trackingCode);
    }
  }

  const now = new Date();
  const out: DispatchBatchResult['shipments'] = [];

  for (let i = 0; i < prepared.length; i++) {
    const item = prepared[i];
    const trackingCode =
      resultByRef.get(item.orderReferenceId) ??
      (createResult.results.length === prepared.length ? createResult.results[i]?.trackingCode : undefined) ??
      null;

    const shipmentId = makeId('shp');
    const status = trackingCode ? 'unassigned-pickup' : 'pending-dispatch';
    const statusDisplay = trackingCode ? 'Unassigned Pickup' : 'Missing Tracking Code';
    const missingErr = trackingCode
      ? null
      : `Upaya returned 200 without trackingCode for ${item.orderReferenceId}. Raise a support ticket with this reference ID.`;

    await db.insert(schema.shipments).values({
      id: shipmentId,
      orderId: item.order.id,
      provider: 'upaya',
      environment: cfg.environment,
      orderType: item.orderType,
      orderReferenceId: item.orderReferenceId,
      trackingCode,
      serviceTypeId: item.serviceTypeId,
      productCategoryId: item.productCategoryId,
      locationId: item.locationId,
      areaId: item.areaId,
      areaName: item.areaName,
      status,
      statusDisplay,
      isFinal: false,
      codAmount: item.codAmount,
      declaredValue: item.declaredValue,
      weightKg: item.weightKg,
      lengthCm: item.input.lengthCm ?? null,
      breadthCm: item.input.breadthCm ?? null,
      heightCm: item.input.heightCm ?? null,
      estimatedCharge: item.order.shippingAmount > 0 ? item.order.shippingAmount : null,
      lastError: missingErr,
      rawLastResponse: createResult.results[i] ?? null,
      createdAt: now,
      updatedAt: now,
    });

    if (
      trackingCode &&
      item.orderType === 'delivery_order' &&
      (item.order.status === 'confirmed' || item.order.status === 'pending_confirmation')
    ) {
      await db
        .update(schema.orders)
        .set({ status: 'processing', updatedAt: now })
        .where(eq(schema.orders.id, item.order.id));
    }

    out.push({
      orderId: item.order.id,
      orderReference: item.order.orderReference,
      shipmentId,
      orderReferenceId: item.orderReferenceId,
      trackingCode,
      status,
      error: missingErr ?? undefined,
    });
  }

  return {
    success: out.every((s) => Boolean(s.trackingCode)),
    recoveredFromTimeout: createResult.recoveredFromTimeout,
    shipments: out,
    error: out.some((s) => !s.trackingCode)
      ? 'Some orders did not receive a trackingCode from Upaya. Check shipment details.'
      : undefined,
  };
}

/**
 * Syncs a shipment from Upaya GET /track-order/{tracking_code}.
 */
export async function syncShipmentTracking(shipmentIdOrTrackingCode: string) {
  const shipment = await db.query.shipments.findFirst({
    where: or(
      eq(schema.shipments.id, shipmentIdOrTrackingCode),
      eq(schema.shipments.trackingCode, shipmentIdOrTrackingCode)
    ),
    with: { order: true },
  });

  if (!shipment) {
    throw new Error(`Shipment ${shipmentIdOrTrackingCode} not found.`);
  }
  if (!shipment.trackingCode) {
    throw new Error('Shipment does not have an Upaya tracking code yet.');
  }

  const data = await trackOrder(shipment.trackingCode);
  const meta = getUpayaStatusMeta(data.status);
  const now = new Date();

  const trackingHistory: UpayaTrackingEvent[] = Array.isArray(data.trackingHistory)
    ? data.trackingHistory.map((h) => ({
        createdAt: parseUpayaDate(h.createdAt) ?? h.createdAt,
        status: h.status,
        normalizedStatus: normalizeUpayaStatus(h.status),
        activityType: h.activityType || '',
        activityBy: h.activityBy || '',
        hubName: h.hubName || '',
      }))
    : shipment.trackingHistory;

  const comments: UpayaOrderComment[] = Array.isArray(data.comments)
    ? data.comments.map((c) => ({
        userName: c.userName,
        comment: c.comment,
        isClient: Boolean(c.isClient),
      }))
    : shipment.comments;

  const proof: UpayaProofSnapshot | null = data.proof
    ? {
        proofOfPickup: data.proof.proofOfPickup,
        proofOfDelivery: data.proof.proofOfDelivery,
        proofOfReturn: data.proof.proofOfReturn,
      }
    : shipment.proof;

  // Never regress a finalized shipment
  const nextStatus = shipment.isFinal
    ? shipment.status
    : meta.status;
  const nextStatusDisplay = shipment.isFinal
    ? shipment.statusDisplay
    : data.status || meta.label;
  const nextIsFinal = shipment.isFinal || meta.isFinal;

  await db
    .update(schema.shipments)
    .set({
      upayaOrderId: data.orderId || shipment.upayaOrderId,
      status: nextStatus,
      statusDisplay: nextStatusDisplay,
      isFinal: nextIsFinal,
      currentHub: data.currentHub || shipment.currentHub,
      areaName: data.areaName || shipment.areaName,
      codAmount:
        typeof data.codAmount === 'number' && Number.isFinite(data.codAmount)
          ? Math.round(data.codAmount)
          : shipment.codAmount,
      actualServiceCharge:
        typeof data.serviceCharge === 'number' && Number.isFinite(data.serviceCharge)
          ? Math.round(data.serviceCharge)
          : shipment.actualServiceCharge,
      serviceChargeStatus: data.serviceChargeStatus || shipment.serviceChargeStatus,
      codSettlementStatus: data.codSettlementStatus || shipment.codSettlementStatus,
      chargeableWeightLabel: data.chargeableWeight || shipment.chargeableWeightLabel,
      trackingHistory,
      comments,
      proof,
      rawLastResponse: data,
      lastError: null,
      lastSyncedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.shipments.id, shipment.id));

  // Sync Deal Drip order status forward safely
  if (shipment.order && shipment.orderType === 'delivery_order') {
    const mapped = mapUpayaStatusToDealDripOrderStatus(nextStatus, shipment.order.status);
    if (mapped && mapped !== shipment.order.status) {
      await db
        .update(schema.orders)
        .set({ status: mapped, updatedAt: now })
        .where(eq(schema.orders.id, shipment.order.id));
    }
  }

  return {
    shipmentId: shipment.id,
    trackingCode: shipment.trackingCode,
    status: nextStatus,
    statusDisplay: nextStatusDisplay,
    isFinal: nextIsFinal,
    currentHub: data.currentHub || shipment.currentHub,
    codSettlementStatus: data.codSettlementStatus || shipment.codSettlementStatus,
    serviceCharge: data.serviceCharge ?? shipment.actualServiceCharge,
    serviceChargeStatus: data.serviceChargeStatus || shipment.serviceChargeStatus,
    trackingHistory,
    comments,
    proof,
    syncedAt: now.toISOString(),
  };
}

/**
 * Updates COD amount via PUT /update-order/{tracking_code}.
 * Allowed only while status is 'unassigned-pickup'.
 */
export async function updateShipmentCod(shipmentId: string, codAmount: number) {
  const shipment = await db.query.shipments.findFirst({
    where: eq(schema.shipments.id, shipmentId),
  });
  if (!shipment || !shipment.trackingCode) {
    throw new Error('Shipment or tracking code not found.');
  }
  if (shipment.status !== 'unassigned-pickup') {
    throw new Error(
      `Cannot update COD amount while shipment status is "${shipment.statusDisplay}". Upaya only allows updates during unassigned-pickup.`
    );
  }
  if (shipment.orderType === 'return_order' && codAmount !== 0) {
    throw new Error('Return orders must have COD amount of 0.');
  }
  const cleanCod = Math.max(0, Math.min(500000, Math.round(codAmount)));
  await updateCodAmount(shipment.trackingCode, cleanCod);
  await db
    .update(schema.shipments)
    .set({ codAmount: cleanCod, updatedAt: new Date() })
    .where(eq(schema.shipments.id, shipment.id));

  return { success: true, codAmount: cleanCod };
}

/**
 * Posts a comment to Upaya operations team via POST /orders/{tracking_code}/comments.
 */
export async function postShipmentComment(shipmentId: string, commentText: string) {
  const trimmed = commentText.trim();
  if (!trimmed) {
    throw new Error('Comment cannot be empty.');
  }
  const shipment = await db.query.shipments.findFirst({
    where: eq(schema.shipments.id, shipmentId),
  });
  if (!shipment || !shipment.trackingCode) {
    throw new Error('Shipment or tracking code not found.');
  }

  const res = await addOrderComment(shipment.trackingCode, trimmed);
  const newComment: UpayaOrderComment = {
    userName: res.data?.resource?.commentedBy || 'Client',
    comment: res.data?.resource?.comment || trimmed,
    isClient: true,
    commentedAt: res.data?.resource?.commentedAt,
  };

  const nextComments = [...(shipment.comments || []), newComment];
  await db
    .update(schema.shipments)
    .set({ comments: nextComments, updatedAt: new Date() })
    .where(eq(schema.shipments.id, shipment.id));

  return { success: true, comment: newComment, comments: nextComments };
}

/**
 * Registers the webhook URL on Upaya account via PUT /update-webhook.
 */
export async function registerUpayaWebhookUrl(webhookUrl: string) {
  const parsed = new URL(webhookUrl);
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new Error('Webhook URL must use HTTPS (except localhost during local testing).');
  }
  return await setWebhookUrl(webhookUrl);
}

/**
 * Processes an incoming Upaya webhook event idempotently and quickly (<10s).
 */
export async function processUpayaWebhook(
  payload: UpayaWebhookPayload,
  isTestHeader: boolean
): Promise<{
  ok: boolean;
  test?: boolean;
  duplicate?: boolean;
  unknownShipment?: boolean;
  action?: string;
}> {
  // 1. Test events: reply 200 without touching real orders
  if (isTestHeader || Boolean(payload?.test)) {
    try {
      const testKey = `test:${crypto.randomUUID()}`;
      await db.insert(schema.upayaWebhookEvents).values({
        id: makeId('wh'),
        dedupeKey: testKey,
        updateType: 'test',
        trackingCode:
          typeof payload.tracking_code === 'string' ? payload.tracking_code : null,
        orderReferenceId:
          typeof payload.order_reference_id === 'string' ? payload.order_reference_id : null,
        status:
          'status' in payload && typeof payload.status === 'string' ? payload.status : null,
        payload,
        processed: true,
      });
    } catch {
      // Never fail test webhook ack
    }
    return { ok: true, test: true };
  }

  const updateType = typeof payload.update_type === 'string' ? payload.update_type : 'unknown';
  const trackingCode =
    typeof payload.tracking_code === 'string' ? payload.tracking_code.trim() : '';

  if (!trackingCode) {
    return { ok: true, action: 'ignored_missing_tracking_code' };
  }

  const orderReferenceId =
    typeof payload.order_reference_id === 'string' ? payload.order_reference_id : null;

  // Compute deterministic dedupe key so duplicate deliveries are harmless
  const rawDedupeInput =
    updateType === 'order_status'
      ? `${trackingCode}:order_status:${normalizeUpayaStatus(
          (payload as UpayaWebhookOrderStatusPayload).status
        )}`
      : updateType === 'comment'
        ? `${trackingCode}:comment:${(payload as UpayaWebhookCommentPayload).commented_by || ''}:${(payload as UpayaWebhookCommentPayload).commented_at || ''}:${(payload as UpayaWebhookCommentPayload).comment || ''}`
        : `${trackingCode}:${updateType}:${JSON.stringify(payload)}`;

  const dedupeKey = crypto.createHash('sha256').update(rawDedupeInput).digest('hex');

  const inserted = await db
    .insert(schema.upayaWebhookEvents)
    .values({
      id: makeId('wh'),
      dedupeKey,
      updateType,
      trackingCode,
      orderReferenceId,
      status:
        updateType === 'order_status'
          ? normalizeUpayaStatus((payload as UpayaWebhookOrderStatusPayload).status)
          : null,
      payload,
      processed: false,
    })
    .onConflictDoNothing()
    .returning({ id: schema.upayaWebhookEvents.id });

  if (inserted.length === 0) {
    return { ok: true, duplicate: true };
  }
  const eventId = inserted[0].id;

  const shipment = await db.query.shipments.findFirst({
    where: eq(schema.shipments.trackingCode, trackingCode),
    with: { order: true },
  });

  if (!shipment) {
    await db
      .update(schema.upayaWebhookEvents)
      .set({ processed: true, error: `No local shipment found for trackingCode ${trackingCode}` })
      .where(eq(schema.upayaWebhookEvents.id, eventId));
    return { ok: true, unknownShipment: true };
  }

  const now = new Date();

  try {
    if (updateType === 'order_status') {
      const statusPayload = payload as UpayaWebhookOrderStatusPayload;
      const incomingMeta = getUpayaStatusMeta(statusPayload.status);
      const cfg = getUpayaConfig();

      // Confirm via /track-order when final status arrives (spec: treat webhook as a hint!)
      if (incomingMeta.isFinal && cfg.configured) {
        try {
          await syncShipmentTracking(shipment.id);
          await db
            .update(schema.upayaWebhookEvents)
            .set({ processed: true })
            .where(eq(schema.upayaWebhookEvents.id, eventId));
          return { ok: true, action: 'verified_final_via_track_order' };
        } catch (verifyErr) {
          console.warn(
            `Webhook track-order confirmation failed for ${trackingCode}, applying hint safely:`,
            verifyErr
          );
        }
      }

      if (shouldApplyUpayaStatusTransition(shipment.status, incomingMeta.status)) {
        await db
          .update(schema.shipments)
          .set({
            status: incomingMeta.status,
            statusDisplay: incomingMeta.label,
            isFinal: shipment.isFinal || incomingMeta.isFinal,
            currentHub: statusPayload.current_hub || shipment.currentHub,
            trackingHistory: [
              ...(shipment.trackingHistory || []),
              {
                createdAt: now.toISOString(),
                status: incomingMeta.label,
                normalizedStatus: incomingMeta.status,
                activityType: 'webhook',
                activityBy: 'Upaya Webhook',
                hubName: statusPayload.current_hub || shipment.currentHub || '',
              },
            ],
            lastSyncedAt: now,
            updatedAt: now,
          })
          .where(eq(schema.shipments.id, shipment.id));

        if (shipment.order && shipment.orderType === 'delivery_order') {
          const mapped = mapUpayaStatusToDealDripOrderStatus(
            incomingMeta.status,
            shipment.order.status
          );
          if (mapped && mapped !== shipment.order.status) {
            await db
              .update(schema.orders)
              .set({ status: mapped, updatedAt: now })
              .where(eq(schema.orders.id, shipment.order.id));
          }
        }
      } else if (statusPayload.current_hub && statusPayload.current_hub !== shipment.currentHub) {
        await db
          .update(schema.shipments)
          .set({ currentHub: statusPayload.current_hub, updatedAt: now })
          .where(eq(schema.shipments.id, shipment.id));
      }

      await db
        .update(schema.upayaWebhookEvents)
        .set({ processed: true })
        .where(eq(schema.upayaWebhookEvents.id, eventId));
      return { ok: true, action: 'status_updated' };
    }

    if (updateType === 'comment') {
      const commentPayload = payload as UpayaWebhookCommentPayload;
      const incomingComment: UpayaOrderComment = {
        userName: commentPayload.commented_by || 'Upaya Team',
        comment: commentPayload.comment,
        isClient: false,
        commentedAt: commentPayload.commented_at,
      };
      const exists = (shipment.comments || []).some(
        (c) =>
          c.comment === incomingComment.comment &&
          c.userName === incomingComment.userName &&
          c.commentedAt === incomingComment.commentedAt
      );
      if (!exists && incomingComment.comment) {
        await db
          .update(schema.shipments)
          .set({
            comments: [...(shipment.comments || []), incomingComment],
            updatedAt: now,
          })
          .where(eq(schema.shipments.id, shipment.id));
      }
      await db
        .update(schema.upayaWebhookEvents)
        .set({ processed: true })
        .where(eq(schema.upayaWebhookEvents.id, eventId));
      return { ok: true, action: 'comment_recorded' };
    }

    await db
      .update(schema.upayaWebhookEvents)
      .set({ processed: true, error: `Ignored unknown update_type: ${updateType}` })
      .where(eq(schema.upayaWebhookEvents.id, eventId));
    return { ok: true, action: 'ignored_unknown_type' };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Webhook processing error';
    await db
      .update(schema.upayaWebhookEvents)
      .set({ error: message })
      .where(eq(schema.upayaWebhookEvents.id, eventId));
    throw err;
  }
}

/**
 * Reconciles open (non-final) shipments with no update in `staleHours` (default 48h).
 * Capped per run to stay comfortably under Upaya's 100 req/min rate limit.
 */
export async function reconcileStaleShipments(staleHours = 48, maxPerRun = 60) {
  const cutoff = new Date(Date.now() - Math.max(0, staleHours) * 60 * 60 * 1000);
  const stale = await db
    .select()
    .from(schema.shipments)
    .where(
      and(
        eq(schema.shipments.isFinal, false),
        isNotNull(schema.shipments.trackingCode),
        or(
          isNull(schema.shipments.lastSyncedAt),
          lt(schema.shipments.lastSyncedAt, cutoff)
        )
      )
    )
    .orderBy(asc(schema.shipments.lastSyncedAt))
    .limit(Math.max(1, Math.min(80, maxPerRun)));

  const results: Array<{ trackingCode: string; ok: boolean; status?: string; error?: string }> = [];

  for (const row of stale) {
    if (!row.trackingCode) continue;
    try {
      const synced = await syncShipmentTracking(row.id);
      results.push({ trackingCode: row.trackingCode, ok: true, status: synced.status });
    } catch (err) {
      results.push({
        trackingCode: row.trackingCode,
        ok: false,
        error: err instanceof Error ? err.message : 'Sync failed',
      });
    }
    // Keep comfortably below 100 req/min
    await new Promise((resolve) => setTimeout(resolve, 650));
  }

  return {
    checked: results.length,
    succeeded: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
}

export async function getShippingAdminStats() {
  try {
    const [locations, areas, shipmentRows, webhookRows] = await Promise.all([
      db.select({ id: schema.upayaLocations.id, syncedAt: schema.upayaLocations.syncedAt }).from(schema.upayaLocations),
      db.select({ id: schema.upayaAreas.id }).from(schema.upayaAreas),
      db.select({ id: schema.shipments.id, isFinal: schema.shipments.isFinal }).from(schema.shipments),
      db.select({ id: schema.upayaWebhookEvents.id }).from(schema.upayaWebhookEvents),
    ]);

    const lastSyncedAt = locations.reduce<Date | null>(
      (latest, row) => (!latest || row.syncedAt > latest ? row.syncedAt : latest),
      null
    );

    return {
      migrationReady: true,
      locationsCount: locations.length,
      areasCount: areas.length,
      totalShipments: shipmentRows.length,
      activeShipments: shipmentRows.filter((s) => !s.isFinal).length,
      webhookEventsCount: webhookRows.length,
      lastSyncedAt: lastSyncedAt ? lastSyncedAt.toISOString() : null,
    };
  } catch (err) {
    if (isMissingTableError(err)) {
      return {
        migrationReady: false,
        locationsCount: 0,
        areasCount: 0,
        totalShipments: 0,
        activeShipments: 0,
        webhookEventsCount: 0,
        lastSyncedAt: null,
      };
    }
    throw err;
  }
}

export async function getAllShipmentsAdmin(limit = 100) {
  try {
    return await db.query.shipments.findMany({
      orderBy: [desc(schema.shipments.createdAt)],
      limit,
      with: {
        order: true,
      },
    });
  } catch (err) {
    if (isMissingTableError(err)) return [];
    throw err;
  }
}

export async function getRecentWebhookEventsAdmin(limit = 40) {
  try {
    return await db
      .select()
      .from(schema.upayaWebhookEvents)
      .orderBy(desc(schema.upayaWebhookEvents.receivedAt))
      .limit(limit);
  } catch (err) {
    if (isMissingTableError(err)) return [];
    throw err;
  }
}
