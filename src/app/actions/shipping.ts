'use server';

import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getUpayaPublicStatus } from '@/lib/shipping/upaya/config';
import { calculateRate, getProductCategories } from '@/lib/shipping/upaya/client';
import {
  dispatchOrdersToUpaya,
  getCheckoutDeliveryQuote,
  postShipmentComment,
  reconcileStaleShipments,
  registerUpayaWebhookUrl,
  searchUpayaAreas,
  syncShipmentTracking,
  syncUpayaLocations,
  updateShipmentCod,
  type DispatchOrderInput,
} from '@/lib/shipping/upaya/service';
import type { UpayaOrderType } from '@/lib/shipping/upaya/types';

async function assertAdmin() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user) {
    throw new Error('Authentication required.');
  }
  if ((session.user as { role?: string }).role !== 'admin') {
    throw new Error('Access denied. Administrator privileges required.');
  }
  return session.user;
}

export async function lookupUpayaAreasAction(query: string, limit = 25) {
  try {
    const result = await searchUpayaAreas(query, limit);
    return { success: true, ...result };
  } catch (err) {
    return {
      success: false,
      configured: false,
      synced: false,
      syncedAt: null,
      areas: [],
      error: err instanceof Error ? err.message : 'Failed to search Upaya areas.',
    };
  }
}

export async function calculateCheckoutShippingAction(params: {
  areaId?: number;
  locationId?: number;
  serviceTypeId?: number;
  items: Array<{ productId: string; variantId?: string; quantity: number }>;
}) {
  try {
    const quote = await getCheckoutDeliveryQuote(params);
    return { success: true, quote };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to calculate shipping rate.',
    };
  }
}

export async function getUpayaConfigStatusAction() {
  try {
    await assertAdmin();
    return { success: true, status: getUpayaPublicStatus() };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unauthorized',
    };
  }
}

export async function syncUpayaLocationsAction() {
  try {
    await assertAdmin();
    const result = await syncUpayaLocations();
    revalidatePath('/admin/shipping');
    revalidatePath('/admin/orders');
    revalidatePath('/admin');
    return { success: true, ...result };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to sync Upaya locations.',
    };
  }
}

export async function getUpayaCategoriesAction() {
  try {
    await assertAdmin();
    const categories = await getProductCategories();
    return { success: true, categories };
  } catch (err) {
    return {
      success: false,
      categories: {} as Record<string, string>,
      error: err instanceof Error ? err.message : 'Failed to load Upaya product categories.',
    };
  }
}

export async function calculateAdminRateAction(params: {
  locationId: number;
  serviceTypeId: number;
  orderType: UpayaOrderType;
  weightKg?: number;
  lengthCm?: number | null;
  breadthCm?: number | null;
  heightCm?: number | null;
}) {
  try {
    await assertAdmin();
    const quote = await calculateRate({
      location_id: params.locationId,
      service_type_id: params.serviceTypeId,
      order_type: params.orderType,
      initial_weight: params.weightKg,
      length: params.lengthCm,
      breadth: params.breadthCm,
      height: params.heightCm,
    });
    return { success: true, quote };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to calculate delivery rate.',
    };
  }
}

export async function dispatchOrdersToUpayaAction(inputs: DispatchOrderInput[]) {
  try {
    await assertAdmin();
    const result = await dispatchOrdersToUpaya(inputs);
    revalidatePath('/admin/orders');
    revalidatePath('/admin/shipping');
    revalidatePath('/admin');
    revalidatePath('/account/orders');
    return result;
  } catch (err) {
    return {
      success: false,
      recoveredFromTimeout: false,
      shipments: [],
      error: err instanceof Error ? err.message : 'Failed to dispatch orders to Upaya.',
    };
  }
}

export async function syncShipmentTrackingAction(shipmentIdOrTrackingCode: string) {
  try {
    await assertAdmin();
    const result = await syncShipmentTracking(shipmentIdOrTrackingCode);
    revalidatePath('/admin/orders');
    revalidatePath('/admin/shipping');
    revalidatePath('/account/orders');
    return { success: true, result };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to sync shipment tracking.',
    };
  }
}

export async function reconcileStaleShipmentsAction(staleHours = 48) {
  try {
    await assertAdmin();
    const result = await reconcileStaleShipments(staleHours);
    revalidatePath('/admin/orders');
    revalidatePath('/admin/shipping');
    revalidatePath('/admin');
    return { success: true, result };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to reconcile stale shipments.',
    };
  }
}

export async function updateShipmentCodAction(
  shipmentId: string,
  codAmount: number
): Promise<
  | { success: true; codAmount: number }
  | { success: false; error: string }
> {
  try {
    await assertAdmin();
    const result = await updateShipmentCod(shipmentId, codAmount);
    revalidatePath('/admin/orders');
    revalidatePath('/admin/shipping');
    return { success: true, codAmount: result.codAmount };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update COD amount.',
    };
  }
}

export async function addShipmentCommentAction(
  shipmentId: string,
  comment: string
): Promise<
  | {
      success: true;
      comment: Awaited<ReturnType<typeof postShipmentComment>>['comment'];
      comments: Awaited<ReturnType<typeof postShipmentComment>>['comments'];
    }
  | { success: false; error: string }
> {
  try {
    await assertAdmin();
    const result = await postShipmentComment(shipmentId, comment);
    revalidatePath('/admin/orders');
    revalidatePath('/admin/shipping');
    return { success: true, comment: result.comment, comments: result.comments };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to post comment to Upaya.',
    };
  }
}

export async function registerUpayaWebhookAction(webhookUrl: string) {
  try {
    await assertAdmin();
    const result = await registerUpayaWebhookUrl(webhookUrl);
    revalidatePath('/admin/shipping');
    return { success: true, message: result.message };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to register Upaya webhook URL.',
    };
  }
}
