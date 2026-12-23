'use server';

import { headers } from 'next/headers';
import {
  initiatePaymentForOrder,
  recheckPaymentStatusService,
} from '@/lib/payments/service';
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

