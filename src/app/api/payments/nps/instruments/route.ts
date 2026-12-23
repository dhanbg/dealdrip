import { NextResponse } from 'next/server';
import { npsProvider } from '@/lib/payments/providers/nps';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { instruments, source } = await npsProvider.getPaymentInstruments();
  return NextResponse.json(
    {
      success: true,
      source,
      instruments,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    }
  );
}
