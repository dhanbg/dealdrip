import { NextRequest, NextResponse } from 'next/server';
import { processPaymentVerification } from '@/lib/payments/service';

function getCaseInsensitive(
  params: URLSearchParams | FormData,
  targetKey: string,
): string | null {
  const lower = targetKey.toLowerCase();
  for (const [k, v] of params.entries()) {
    if (k.toLowerCase() === lower && typeof v === 'string' && v.trim()) {
      return v.trim();
    }
  }
  return null;
}

async function handleNpsResponse(
  req: NextRequest,
  params: URLSearchParams | FormData,
) {
  try {
    const merchantTxnId = getCaseInsensitive(params, 'MerchantTxnId');
    const gatewayTxnId = getCaseInsensitive(params, 'GatewayTxnId');

    if (!merchantTxnId) {
      return NextResponse.redirect(
        new URL(
          '/checkout/payment-failed?reason=missing_transaction_reference',
          req.url,
        ),
      );
    }

    const verification = await processPaymentVerification({
      provider: 'nps',
      orderReference: merchantTxnId,
      providerTransactionId: gatewayTxnId || undefined,
    });

    if (verification.success && verification.status === 'paid') {
      return NextResponse.redirect(
        new URL(`/order-confirmation/${merchantTxnId}?verified=true`, req.url),
      );
    }

    const reason = encodeURIComponent(
      verification.error || 'Transaction verification unsuccessful or cancelled',
    );
    return NextResponse.redirect(
      new URL(
        `/checkout/payment-failed?orderRef=${merchantTxnId}&reason=${reason}`,
        req.url,
      ),
    );
  } catch (err: unknown) {
    console.error('NPS response handler error:', err);
    const message = err instanceof Error ? err.message : 'Server error';
    return NextResponse.redirect(
      new URL(
        `/checkout/payment-failed?reason=${encodeURIComponent(message)}`,
        req.url,
      ),
    );
  }
}

/**
 * NPS OnePG Response URL (Customer Redirection)
 * Handles GET/POST returns from OnePG Gateway: ?MerchantTxnId=...&GatewayTxnId=...
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  return handleNpsResponse(req, searchParams);
}

export async function POST(req: NextRequest) {
  const contentType = req.headers.get('content-type') || '';
  if (contentType.includes('form')) {
    const formData = await req.formData();
    return handleNpsResponse(req, formData);
  }
  const { searchParams } = new URL(req.url);
  return handleNpsResponse(req, searchParams);
}
