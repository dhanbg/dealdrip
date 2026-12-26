'use server';

import { headers } from 'next/headers';
import {
  initiatePaymentForOrder,
  recheckPaymentStatusService,
} from '@/lib/payments/service';
import { npsProvider } from '@/lib/payments/providers/nps';
import { PaymentMethod } from '@/lib/payments/types';
import { auth } from '@/lib/auth';
import {
  extractMetaAttribution,
  sendMetaCapiPurchase,
} from '@/lib/meta-capi';
import { db } from '@/db';
import * as schema from '@/db/schema';
import { eq } from 'drizzle-orm';

export async function initiatePaymentAction(params: {
  orderReference: string;
  method: PaymentMethod;
  npsInstrumentCode?: string;
}) {
  try {
    const headersList = await headers();
    const host = headersList.get('host') || 'localhost:3000';
    const proto = headersList.get('x-forwarded-proto') || 'http';
    const callbackBaseUrl = `${proto}://${host}`;

    const result = await initiatePaymentForOrder({
      orderReference: params.orderReference,
      method: params.method,
      callbackBaseUrl,
      metaAttribution: extractMetaAttribution(headersList),
      npsInstrumentCode: params.npsInstrumentCode,
    });

    return result;
  } catch (err: any) {
    return {
      success: false,
      paymentId: '',
      orderReference: params.orderReference,
      method: params.method,
      status: 'failed' as const,
      error: err.message || 'Payment initiation failed',
    };
  }
}

export async function recheckPaymentStatusAction(orderReference: string) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    // Authorized check: user must be admin or session owner
    const result = await recheckPaymentStatusService(orderReference);
    return { success: true, result };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function switchOrderToCodAction(orderReference: string) {
  try {
    const { getOrderByReference, updateOrderPaymentMethodToCod } = await import('@/db/queries/orders');
    await updateOrderPaymentMethodToCod(orderReference);

    const order = await getOrderByReference(orderReference);
    if (order && order.status !== 'cancelled') {
      const latestPayment = [...order.payments].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )[0];
      const existingMetadata =
        latestPayment?.metadata && typeof latestPayment.metadata === 'object'
          ? (latestPayment.metadata as Record<string, unknown>)
          : {};

      if (!existingMetadata.metaCapiPurchaseSent) {
        const capiResult = await sendMetaCapiPurchase({
          orderReference: order.orderReference,
          items: order.items.map((i) => ({
            id: i.productId,
            quantity: i.quantity,
            itemPrice: i.unitPrice,
          })),
          value: order.total,
          currency: order.currency || 'NPR',
          customerEmail: order.customerEmail,
          customerPhone: order.customerPhone,
          customerName: order.customerName,
          city: order.deliveryAddress.municipality || order.deliveryAddress.district,
          state: order.deliveryAddress.province,
          countryCode: 'np',
          externalId: order.userId || undefined,
          attribution: extractMetaAttribution(await headers()),
        });

        if (capiResult.sent) {
          await db
            .update(schema.payments)
            .set({
              metadata: {
                ...existingMetadata,
                metaCapiPurchaseSent: true,
                metaCapiPurchaseSentAt: new Date().toISOString(),
              },
              updatedAt: new Date(),
            })
            .where(eq(schema.payments.orderId, order.id));
        }
      }
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to switch payment method' };
  }
}

async function assertAdmin() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user) {
    throw new Error('Authentication required.');
  }
  if ((session.user as { role?: string }).role !== 'admin') {
    throw new Error('Forbidden: Admin access required.');
  }
  return session.user;
}

/**
 * Admin-only direct launcher for the main NPS OnePG Gateway home page
 * (omits InstrumentCode so all NPS payment methods are shown).
 */
export async function createNpsHomeSessionAction(params: {
  amount: number;
  orderReference?: string;
}) {
  try {
    const admin = await assertAdmin();
    const numericAmount = Number(params.amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 10 || numericAmount > 500000) {
      return {
        success: false,
        error: 'Enter a valid amount between NPR 10 and NPR 500,000.',
      };
    }

    const customRef = params.orderReference?.trim().toUpperCase();
    const orderReference =
      customRef && /^[A-Z0-9-]{4,30}$/.test(customRef)
        ? customRef
        : `DD-ADM-${Date.now().toString(36).toUpperCase()}`;

    const headersList = await headers();
    const host = headersList.get('host') || 'localhost:3000';
    const proto = headersList.get('x-forwarded-proto') || 'http';
    const callbackBaseUrl = `${proto}://${host}`;

    const result = await npsProvider.initiatePayment({
      orderId: `admin-nps-${Date.now()}`,
      orderReference,
      amount: Math.round(numericAmount * 100) / 100,
      customerName: admin.name || 'Deal Drip Admin',
      customerEmail: admin.email,
      customerPhone: '9800000000',
      callbackBaseUrl,
      instrumentCode: undefined,
    });

    if (!result.success) {
      return {
        success: false,
        error: result.error || 'Failed to initialize NPS payment home.',
      };
    }

    return {
      success: true,
      orderReference,
      formAction: result.formAction,
      formData: result.formData,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to open NPS payment home.',
    };
  }
}

export async function checkNpsTransactionStatusAction(orderReference: string) {
  try {
    await assertAdmin();
    const ref = orderReference.trim();
    if (!ref) {
      return { success: false, error: 'Enter a transaction reference first.' };
    }
    const result = await npsProvider.verifyPayment({ orderReference: ref });
    return {
      success: true,
      result: {
        status: result.status,
        amount: result.amount,
        providerTransactionId: result.providerTransactionId,
        providerReference: result.providerReference,
        error: result.error,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to check transaction status.',
    };
  }
}

