import { NextRequest, NextResponse } from 'next/server';
import { searchUpayaAreas } from '@/lib/shipping/upaya/service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get('q') || '';
    const limitParam = parseInt(searchParams.get('limit') || '25', 10);
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 25;

    const result = await searchUpayaAreas(query, limit);
    return NextResponse.json(
      {
        success: true,
        ...result,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': query ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=3600',
        },
      }
    );
  } catch (err) {
    console.error('Upaya locations lookup error:', err);
    return NextResponse.json(
      {
        success: false,
        configured: false,
        synced: false,
        syncedAt: null,
        areas: [],
        error: err instanceof Error ? err.message : 'Failed to load delivery areas.',
      },
      { status: 500 }
    );
  }
}
