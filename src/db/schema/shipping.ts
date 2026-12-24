import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  doublePrecision,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { orders } from './orders';

export interface UpayaAreaRecord {
  id: number;
  name: string;
  searchTitle: string;
}

export interface UpayaTrackingEvent {
  createdAt: string;
  status: string;
  normalizedStatus?: string;
  activityType: string;
  activityBy: string;
  hubName: string;
}

export interface UpayaOrderComment {
  userName: string;
  comment: string;
  isClient: boolean;
  commentedAt?: string;
}

export interface UpayaProofGroup {
  signature: string;
  images: string[];
}

export interface UpayaProofSnapshot {
  proofOfPickup?: UpayaProofGroup;
  proofOfDelivery?: UpayaProofGroup;
  proofOfReturn?: UpayaProofGroup;
}

export const upayaLocations = pgTable(
  'upaya_locations',
  {
    id: integer('id').primaryKey(), // Upaya location_id (used for /order-rates)
    name: text('name').notNull(),
    hubName: text('hub_name'),
    areas: jsonb('areas').$type<UpayaAreaRecord[]>().notNull().default([]),
    syncedAt: timestamp('synced_at').notNull().defaultNow(),
  },
  (table) => [index('upaya_locations_name_idx').on(table.name)]
);

export const upayaAreas = pgTable(
  'upaya_areas',
  {
    id: integer('id').primaryKey(), // Upaya area_id (used for /add-order)
    locationId: integer('location_id')
      .notNull()
      .references(() => upayaLocations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    searchTitle: text('search_title').notNull(),
    locationName: text('location_name').notNull(),
    hubName: text('hub_name'),
    syncedAt: timestamp('synced_at').notNull().defaultNow(),
  },
  (table) => [
    index('upaya_areas_location_idx').on(table.locationId),
    index('upaya_areas_search_idx').on(table.searchTitle),
  ]
);

export const shipments = pgTable(
  'shipments',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull().default('upaya'),
    environment: text('environment').notNull().default('staging'), // 'staging' | 'production'
    orderType: text('order_type').notNull().default('delivery_order'), // 'delivery_order' | 'return_order' | 'exchange_order'
    orderReferenceId: text('order_reference_id').notNull(), // sanitized ref sent to Upaya (letters/numbers/underscore/space only)
    trackingCode: text('tracking_code').unique(), // nullable until confirmed or reconciled after timeout
    upayaOrderId: text('upaya_order_id'),
    serviceTypeId: integer('service_type_id').notNull().default(3),
    productCategoryId: integer('product_category_id').notNull().default(5),
    locationId: integer('location_id'),
    areaId: integer('area_id').notNull(),
    areaName: text('area_name'),
    currentHub: text('current_hub'),
    status: text('status').notNull().default('pending-dispatch'), // normalized lowercase-hyphen Upaya status
    statusDisplay: text('status_display').notNull().default('Pending Dispatch'),
    isFinal: boolean('is_final').notNull().default(false),
    codAmount: integer('cod_amount').notNull().default(0),
    declaredValue: integer('declared_value').notNull().default(0),
    weightKg: doublePrecision('weight_kg').notNull().default(0.5),
    lengthCm: doublePrecision('length_cm'),
    breadthCm: doublePrecision('breadth_cm'),
    heightCm: doublePrecision('height_cm'),
    estimatedCharge: integer('estimated_charge'),
    actualServiceCharge: integer('actual_service_charge'),
    serviceChargeStatus: text('service_charge_status'),
    codSettlementStatus: text('cod_settlement_status'),
    chargeableWeightLabel: text('chargeable_weight_label'),
    trackingHistory: jsonb('tracking_history')
      .$type<UpayaTrackingEvent[]>()
      .notNull()
      .default([]),
    comments: jsonb('comments')
      .$type<UpayaOrderComment[]>()
      .notNull()
      .default([]),
    proof: jsonb('proof').$type<UpayaProofSnapshot | null>(),
    rawLastResponse: jsonb('raw_last_response'),
    lastError: text('last_error'),
    lastSyncedAt: timestamp('last_synced_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('shipment_tracking_code_idx').on(table.trackingCode),
    index('shipment_order_idx').on(table.orderId),
    index('shipment_order_ref_idx').on(table.orderReferenceId),
    index('shipment_status_idx').on(table.status),
    index('shipment_is_final_idx').on(table.isFinal),
    index('shipment_last_synced_idx').on(table.lastSyncedAt),
  ]
);

export const upayaWebhookEvents = pgTable(
  'upaya_webhook_events',
  {
    id: text('id').primaryKey(),
    dedupeKey: text('dedupe_key').notNull().unique(),
    updateType: text('update_type').notNull(), // 'order_status' | 'comment' | 'test'
    trackingCode: text('tracking_code'),
    orderReferenceId: text('order_reference_id'),
    status: text('status'),
    payload: jsonb('payload').notNull(),
    processed: boolean('processed').notNull().default(false),
    error: text('error'),
    receivedAt: timestamp('received_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('upaya_webhook_dedupe_idx').on(table.dedupeKey),
    index('upaya_webhook_tracking_idx').on(table.trackingCode),
    index('upaya_webhook_received_idx').on(table.receivedAt),
  ]
);

// Relations
export const upayaLocationsRelations = relations(upayaLocations, ({ many }) => ({
  areaRows: many(upayaAreas),
}));

export const upayaAreasRelations = relations(upayaAreas, ({ one }) => ({
  location: one(upayaLocations, {
    fields: [upayaAreas.locationId],
    references: [upayaLocations.id],
  }),
}));

export const shipmentsRelations = relations(shipments, ({ one }) => ({
  order: one(orders, {
    fields: [shipments.orderId],
    references: [orders.id],
  }),
}));
