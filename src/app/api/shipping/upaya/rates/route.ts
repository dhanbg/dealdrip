import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCheckoutDeliveryQuote } from '@/lib/shipping/upaya/service';

export const dynamic = 'force-dynamic';

const rateRequestSchema = z.object({
  areaId: z.number().int().positive().optional(),
  locationId: z.number().int().positive().optional(),
  serviceTypeId: z.number().int().positive().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().optional(),
        quantity: z.number().int().min(1).max(99),
      })
    )
    .default([]),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = rateRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid rate request payload.',
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const quote = await getCheckoutDeliveryQuote({
      areaId: parsed.data.areaId,
      locationId: parsed.data.locationId,
      serviceTypeId: parsed.data.serviceTypeId,
      items: parsed.data.items,
    });

    return NextResponse.json(
      {
        success: true,
        quote,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('Upaya rate quote error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Unable to calculate delivery rate.',
      },
      { status: 500 }
    );
  }
}
