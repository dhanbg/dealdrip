import { createHash } from 'node:crypto';

export interface MetaCapiAttribution {
  fbp?: string;
  fbc?: string;
  clientIp?: string;
  userAgent?: string;
  eventSourceUrl?: string;
}

export interface MetaCapiPurchaseItem {
  id: string;
  quantity: number;
  itemPrice?: number;
}

export interface SendMetaCapiPurchaseParams {
  orderReference: string;
  items: MetaCapiPurchaseItem[];
  value: number;
  currency?: string;
  eventTime?: number;
  customerEmail?: string;
  customerPhone?: string;
  customerName?: string;
  city?: string;
  state?: string;
  countryCode?: string;
  externalId?: string;
  attribution?: MetaCapiAttribution;
}

export interface MetaCapiResult {
  sent: boolean;
  skipped?: boolean;
  status?: number;
  error?: string;
}

const META_GRAPH_API_VERSION = 'v21.0';

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function normalizePhone(rawPhone?: string): string | undefined {
  if (!rawPhone) return undefined;
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return undefined;
  // Standard Nepal mobile numbers are 10 digits starting with 9 (e.g., 98XXXXXXXX / 97XXXXXXXX).
  if (digits.length === 10 && digits.startsWith('9')) {
    return `977${digits}`;
  }
  return digits;
}

function normalizeText(value?: string): string | undefined {
  if (!value) return undefined;
  const cleaned = value.trim().toLowerCase();
  return cleaned.length > 0 ? cleaned : undefined;
}

function readCookie(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key !== name) continue;
    const rawVal = pair.slice(idx + 1).trim();
    if (!rawVal) return undefined;
    try {
      return decodeURIComponent(rawVal);
    } catch {
      return rawVal;
    }
  }
  return undefined;
}

function buildFbcFromUrl(urlString?: string): string | undefined {
  if (!urlString) return undefined;
  try {
    const parsed = new URL(urlString);
    const fbclid = parsed.searchParams.get('fbclid')?.trim();
    if (!fbclid) return undefined;
    return `fb.1.${Math.floor(Date.now() / 1000)}.${fbclid}`;
  } catch {
    return undefined;
  }
}

export function extractMetaAttribution(
  headersList: Pick<Headers, 'get'>,
  fallbackUrl?: string,
): MetaCapiAttribution {
  const cookieHeader = headersList.get('cookie');
  const referer = headersList.get('referer') || undefined;
  const forwardedFor = headersList.get('x-forwarded-for');
  const clientIp =
    forwardedFor?.split(',')[0]?.trim() ||
    headersList.get('x-real-ip')?.trim() ||
    undefined;
  const userAgent = headersList.get('user-agent')?.trim() || undefined;
  const fbp = readCookie(cookieHeader, '_fbp');
  const fbc = readCookie(cookieHeader, '_fbc') || buildFbcFromUrl(referer);
  const eventSourceUrl = referer || fallbackUrl;

  return {
    ...(fbp ? { fbp } : {}),
    ...(fbc ? { fbc } : {}),
    ...(clientIp ? { clientIp } : {}),
    ...(userAgent ? { userAgent } : {}),
    ...(eventSourceUrl ? { eventSourceUrl } : {}),
  };
}

/**
 * Sends a server-side Purchase event to Meta Conversions API (CAPI) using the
 * exact same event_id (orderReference) as the browser pixel for automatic
 * deduplication. Safely no-ops when META_CAPI_ACCESS_TOKEN is not configured.
 */
export async function sendMetaCapiPurchase(
  params: SendMetaCapiPurchaseParams,
): Promise<MetaCapiResult> {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() ?? '';
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN?.trim() ?? '';
  const testEventCode = process.env.META_CAPI_TEST_EVENT_CODE?.trim() ?? '';

  if (!/^\d+$/.test(pixelId) || !accessToken) {
    return { sent: false, skipped: true };
  }

  const numericValue = Number(params.value);
  if (!params.orderReference || !Number.isFinite(numericValue) || numericValue < 0) {
    return { sent: false, skipped: true, error: 'Invalid purchase payload' };
  }

  const userData: Record<string, unknown> = {};
  const email = normalizeText(params.customerEmail);
  if (email) userData.em = [sha256(email)];

  const phone = normalizePhone(params.customerPhone);
  if (phone) userData.ph = [sha256(phone)];

  const nameTokens = normalizeText(params.customerName)?.split(/\s+/).filter(Boolean) ?? [];
  if (nameTokens.length > 0) {
    userData.fn = [sha256(nameTokens[0])];
    if (nameTokens.length > 1) {
      userData.ln = [sha256(nameTokens.slice(1).join(' '))];
    }
  }

  const city = normalizeText(params.city);
  if (city) userData.ct = [sha256(city)];

  const state = normalizeText(params.state);
  if (state) userData.st = [sha256(state)];

  const country = normalizeText(params.countryCode || 'np');
  if (country) userData.country = [sha256(country)];

  const externalId = normalizeText(params.externalId);
  if (externalId) userData.external_id = [sha256(externalId)];

  if (params.attribution?.clientIp) {
    userData.client_ip_address = params.attribution.clientIp;
  }
  if (params.attribution?.userAgent) {
    userData.client_user_agent = params.attribution.userAgent;
  }
  if (params.attribution?.fbp) {
    userData.fbp = params.attribution.fbp;
  }
  if (params.attribution?.fbc) {
    userData.fbc = params.attribution.fbc;
  }

  const eventSourceUrl =
    params.attribution?.eventSourceUrl ||
    `${(process.env.NEXT_PUBLIC_APP_URL || 'https://dealdrip.store').replace(/\/$/, '')}/order-confirmation/${params.orderReference}`;

  const payload: Record<string, unknown> = {
    data: [
      {
        event_name: 'Purchase',
        event_time: params.eventTime ?? Math.floor(Date.now() / 1000),
        event_id: params.orderReference,
        action_source: 'website',
        event_source_url: eventSourceUrl,
        user_data: userData,
        custom_data: {
          currency: params.currency ?? 'NPR',
          value: numericValue,
          order_id: params.orderReference,
          content_type: 'product',
          content_ids: params.items.map((item) => item.id),
          contents: params.items.map((item) => ({
            id: item.id,
            quantity: item.quantity,
            ...(item.itemPrice !== undefined ? { item_price: Number(item.itemPrice) } : {}),
          })),
          num_items: params.items.reduce((sum, item) => sum + item.quantity, 0),
        },
      },
    ],
    ...(testEventCode ? { test_event_code: testEventCode } : {}),
  };

  try {
    const endpoint = `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(accessToken)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      let message = `HTTP ${response.status}`;
      try {
        const body = (await response.json()) as { error?: { message?: string } };
        if (body?.error?.message) {
          message = body.error.message;
        }
      } catch {
        // Ignore JSON parse errors.
      }
      console.warn('Meta CAPI Purchase dispatch failed:', response.status, message);
      return { sent: false, status: response.status, error: message };
    }

    return { sent: true, status: response.status };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.warn('Meta CAPI Purchase dispatch error:', message);
    return { sent: false, error: message };
  }
}
