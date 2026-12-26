'use server';

import { createOrder, revalidateCartServer, CartInputItem } from '@/db/queries/orders';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { initiatePaymentForOrder } from '@/lib/payments/service';
import { NPS_HOME_SENTINEL } from '@/data/npsInstruments';
import { sendCodOrderConfirmationEmail } from '@/lib/email';
import { PaymentInitiationResult } from '@/lib/payments/types';
import {
  extractMetaAttribution,
  sendMetaCapiPurchase,
} from '@/lib/meta-capi';
import { getCheckoutDeliveryQuote } from '@/lib/shipping/upaya/service';
import { db } from '@/db';
import * as schema from '@/db/schema';
import { eq } from 'drizzle-orm';

export interface SubmitOrderPayload {
  customer: {
    fullName: string;
    phone: string;
    email: string;
  };
  deliveryAddress: {
    country: 'Nepal';
    province?: string;
    district?: string;
    municipality?: string;
    ward?: string;
    areaTole: string;
    streetLandmark?: string;
    deliveryInstructions?: string;
    upayaLocationId?: number;
    upayaLocationName?: string;
    upayaAreaId?: number;
    upayaAreaName?: string;
  };
  paymentMethod: 'cod' | 'esewa' | 'nps';
  npsInstrumentCode?: string;
  items: CartInputItem[];
  notes?: string;
}

export async function submitOrderAction(payload: SubmitOrderPayload) {
  try {
    if (!payload.items || payload.items.length === 0) {
      return { success: false, error: 'Your cart is empty.' };
    }

    // Optional session detection for logged-in users
    let userId: string | undefined = undefined;
    let isAdmin = false;
    try {
      const session = await auth.api.getSession({
        headers: await headers(),
      });
      if (session?.user?.id) {
        userId = session.user.id;
        isAdmin = (session.user as { role?: string }).role === 'admin';
      }
    } catch {
      // Guest checkout proceeds safely without session
    }

    // Server-side enforcement: only admins can omit InstrumentCode to open the full NPS home page
    let resolvedNpsInstrumentCode: string | undefined = undefined;
    if (payload.paymentMethod === 'nps') {
      const requestedCode = payload.npsInstrumentCode?.trim();
      const wantsNpsHome = !requestedCode || requestedCode === NPS_HOME_SENTINEL;
      if (wantsNpsHome) {
        if (!isAdmin) {
          return {
            success: false,
            error: 'Please select a payment instrument.',
          };
        }
        resolvedNpsInstrumentCode = undefined;
      } else {
        resolvedNpsInstrumentCode = requestedCode;
      }
    }

    // 1. Require valid Upaya delivery zone & compute authoritative server-side shipping quote
    const areaId = payload.deliveryAddress.upayaAreaId;
    if (!areaId || !Number.isInteger(areaId) || areaId <= 0) {
      return {
        success: false,
        error: 'Please select your delivery zone.',
      };
    }

    const quote = await getCheckoutDeliveryQuote({
      areaId,
      locationId: payload.deliveryAddress.upayaLocationId,
      items: payload.items,
    });

    if (!quote.locationId) {
      return {
        success: false,
        error: 'Selected delivery zone was not found. Please pick a zone from the list.',
      };
    }

    const shippingAmount = quote.available ? quote.shippingAmount : 0;
    const derivedHubCity = quote.hubName
      ? quote.hubName.replace(/\s*hub\s*$/i, '').trim()
      : null;
    const derivedMunicipality =
      payload.deliveryAddress.municipality?.trim() ||
      quote.locationName ||
      quote.areaName ||
      payload.deliveryAddress.areaTole.trim();
    const derivedDistrict =
      payload.deliveryAddress.district?.trim() ||
      derivedHubCity ||
      quote.locationName ||
      derivedMunicipality;
    const derivedProvince =
      payload.deliveryAddress.province?.trim() || derivedHubCity || 'Nepal';

    const resolvedAddress = {
      country: 'Nepal' as const,
      province: derivedProvince,
      district: derivedDistrict,
      municipality: derivedMunicipality,
      ward: payload.deliveryAddress.ward?.trim() || '',
      areaTole: payload.deliveryAddress.areaTole.trim(),
      streetLandmark: payload.deliveryAddress.streetLandmark?.trim() || undefined,
      deliveryInstructions: payload.deliveryAddress.deliveryInstructions?.trim() || undefined,
      upayaAreaId: areaId,
      upayaLocationId: quote.locationId,
      upayaLocationName: quote.locationName ?? payload.deliveryAddress.upayaLocationName,
      upayaAreaName: quote.areaName ?? payload.deliveryAddress.upayaAreaName,
    };

    // 2. Execute transactional order creation with authoritative revalidation
    const result = await createOrder({
      userId,
      customerName: payload.customer.fullName,
      customerEmail: payload.customer.email,
      customerPhone: payload.customer.phone,
      paymentMethod: payload.paymentMethod,
      deliveryAddress: resolvedAddress,
      items: payload.items,
      shippingAmount,
      notes: payload.notes,
    });

    let paymentInit: PaymentInitiationResult | undefined = undefined;
    const headersList = await headers();
    const metaAttribution = extractMetaAttribution(headersList);

    // 2. Handle Payment Flow
    if (payload.paymentMethod === 'cod') {
      // Send COD order confirmation email asynchronously
      sendCodOrderConfirmationEmail({
        orderReference: result.orderReference,
        customerName: payload.customer.fullName,
        customerEmail: payload.customer.email,
        customerPhone: payload.customer.phone,
        paymentMethod: 'cod',
        paymentStatus: 'unpaid',
        orderStatus: 'pending_confirmation',
        subtotal: result.subtotal,
        total: result.total,
        deliveryAddress: resolvedAddress,
        items: result.items.map((i) => ({
          productName: i.productName,
          variantName: i.variantName,
          sku: i.sku,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          lineTotal: i.lineTotal,
        })),
      }).catch((err) => console.warn('COD email dispatch error:', err));

      // Server-side Meta Conversions API Purchase (deduplicated with browser pixel via orderReference)
      const capiResult = await sendMetaCapiPurchase({
        orderReference: result.orderReference,
        items: result.items.map((i) => ({
          id: i.productId,
          quantity: i.quantity,
          itemPrice: i.unitPrice,
        })),
        value: result.total,
        currency: result.currency,
        customerEmail: payload.customer.email,
        customerPhone: payload.customer.phone,
        customerName: payload.customer.fullName,
        city: resolvedAddress.municipality || resolvedAddress.district,
        state: resolvedAddress.province,
        countryCode: 'np',
        externalId: userId,
        attribution: metaAttribution,
      });

      if (capiResult.sent) {
        await db
          .update(schema.payments)
          .set({
            metadata: {
              orderReference: result.orderReference,
              createdVia: 'storefront_checkout',
              metaCapiPurchaseSent: true,
              metaCapiPurchaseSentAt: new Date().toISOString(),
            },
            updatedAt: new Date(),
          })
          .where(eq(schema.payments.orderId, result.orderId));
      }
    } else {
      // Online payment (eSewa / NPS)
      const host = headersList.get('host') || 'localhost:3000';
      const proto = headersList.get('x-forwarded-proto') || 'http';
      const callbackBaseUrl = `${proto}://${host}`;

      paymentInit = await initiatePaymentForOrder({
        orderReference: result.orderReference,
        method: payload.paymentMethod,
        callbackBaseUrl,
        metaAttribution,
        npsInstrumentCode: resolvedNpsInstrumentCode,
      });

      if (!paymentInit.success) {
        return {
          success: false,
          error: paymentInit.error || `Failed to initialize ${payload.paymentMethod.toUpperCase()} payment gateway.`,
        };
      }
    }

    // Revalidate paths for inventory & orders
    revalidatePath('/admin/orders');
    revalidatePath('/admin/inventory');
    revalidatePath('/account/orders');

    return {
      success: true,
      orderReference: result.orderReference,
      status: result.status,
      paymentStatus: result.paymentStatus,
      paymentMethod: result.paymentMethod,
      subtotal: result.subtotal,
      shippingAmount: result.shippingAmount,
      total: result.total,
      currency: result.currency,
      paymentInit,
    };
  } catch (err: any) {
    console.error('Order creation failed:', err);
    return {
      success: false,
      error: err.message || 'An error occurred while creating your order. Please try again.',
    };
  }
}

export async function validateCartServerAction(items: CartInputItem[]) {
  try {
    const reval = await revalidateCartServer(items);
    return { success: true, revalidation: reval };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
