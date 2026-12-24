import { getUpayaConfig } from './config';
import type {
  UpayaAddCommentResponse,
  UpayaApiEnvelope,
  UpayaApiErrorItem,
  UpayaCalculateRateInput,
  UpayaCreateOrderItem,
  UpayaCreateOrderResponse,
  UpayaCreateOrderResultItem,
  UpayaNormalizedLocation,
  UpayaOrderListItem,
  UpayaOrderListResult,
  UpayaOrderListStatus,
  UpayaProductCategoriesResponse,
  UpayaRateQuote,
  UpayaRawLocation,
  UpayaTrackOrderData,
} from './types';

export class UpayaApiError extends Error {
  status: number;
  errors: UpayaApiErrorItem[];
  retryAfterSeconds?: number;
  isTimeout: boolean;
  isNetworkError: boolean;
  rawBody?: unknown;

  constructor(params: {
    message: string;
    status: number;
    errors?: UpayaApiErrorItem[];
    retryAfterSeconds?: number;
    isTimeout?: boolean;
    isNetworkError?: boolean;
    rawBody?: unknown;
  }) {
    super(params.message);
    this.name = 'UpayaApiError';
    this.status = params.status;
    this.errors = params.errors ?? [];
    this.retryAfterSeconds = params.retryAfterSeconds;
    this.isTimeout = Boolean(params.isTimeout);
    this.isNetworkError = Boolean(params.isNetworkError);
    this.rawBody = params.rawBody;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractErrorDetails(body: unknown): {
  errors: UpayaApiErrorItem[];
  detailMessage: string | null;
} {
  if (!body || typeof body !== 'object') {
    return { errors: [], detailMessage: null };
  }
  const obj = body as { errors?: unknown; message?: unknown };
  if (Array.isArray(obj.errors) && obj.errors.length > 0) {
    const errors = obj.errors.filter(
      (e): e is UpayaApiErrorItem => Boolean(e && typeof e === 'object')
    );
    const details = errors
      .map((e) => e.detail || e.title)
      .filter((v): v is string => Boolean(v));
    if (details.length > 0) {
      return { errors, detailMessage: details.join(' | ') };
    }
  }
  if (typeof obj.message === 'string' && obj.message.trim()) {
    return { errors: [], detailMessage: obj.message.trim() };
  }
  return { errors: [], detailMessage: null };
}

function normalizeLocation(raw: UpayaRawLocation): UpayaNormalizedLocation {
  const hubName =
    typeof raw.hubName === 'string' && raw.hubName.trim()
      ? raw.hubName.trim()
      : typeof raw.hub === 'string' && raw.hub.trim()
        ? raw.hub.trim()
        : null;

  const areas = Array.isArray(raw.areas)
    ? raw.areas
        .filter((a) => typeof a?.id === 'number' && typeof a?.name === 'string')
        .map((a) => ({
          id: a.id,
          name: a.name.trim(),
          searchTitle:
            typeof a.searchTitle === 'string' && a.searchTitle.trim()
              ? a.searchTitle.trim()
              : `${a.name.trim()}, ${raw.name.trim()}`,
        }))
    : [];

  return {
    id: raw.id,
    name: raw.name.trim(),
    hubName,
    areas,
  };
}

interface RequestOptions {
  method: 'GET' | 'POST' | 'PUT';
  path: string;
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  timeoutMs?: number;
  retrySafe?: boolean; // Only true for idempotent GETs
}

async function upayaRequest<T>(opts: RequestOptions): Promise<T> {
  const cfg = getUpayaConfig();
  if (!cfg.enabled) {
    throw new UpayaApiError({
      message: 'Upaya integration is disabled (UPAYA_ENABLED=false).',
      status: 503,
    });
  }
  if (!cfg.apiKey) {
    throw new UpayaApiError({
      message: 'UPAYA_API_KEY is not configured on the server.',
      status: 503,
    });
  }

  const url = new URL(`${cfg.baseUrl}${opts.path.startsWith('/') ? opts.path : `/${opts.path}`}`);
  if (opts.query) {
    for (const [k, v] of Object.entries(opts.query)) {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v));
      }
    }
  }

  const timeoutMs = opts.timeoutMs ?? (opts.method === 'POST' && opts.path === '/add-order' ? 25000 : 15000);
  const backoffDelays = [2000, 4000, 8000];
  const maxAttempts = opts.retrySafe ? 4 : 1;

  let lastError: UpayaApiError | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url.toString(), {
        method: opts.method,
        headers: {
          'X-API-Key': cfg.apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: controller.signal,
        cache: 'no-store',
      });

      clearTimeout(timer);

      const contentType = response.headers.get('content-type') || '';
      const rawText = await response.text();
      let json: unknown = null;
      if (rawText) {
        if (contentType.includes('application/json') || rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
          try {
            json = JSON.parse(rawText);
          } catch {
            json = { message: rawText.slice(0, 500) };
          }
        } else {
          json = { message: rawText.slice(0, 500) };
        }
      }

      if (response.ok) {
        return json as T;
      }

      const retryAfterHeader = response.headers.get('retry-after');
      const retryAfterSeconds = retryAfterHeader ? parseInt(retryAfterHeader, 10) : undefined;
      const { errors, detailMessage } = extractErrorDetails(json);

      // Always log errors[].detail and HTTP status per Upaya go-live checklist
      console.error(
        `[Upaya API Error] ${opts.method} ${opts.path} -> HTTP ${response.status}: ${
          detailMessage || response.statusText
        }`
      );

      const err = new UpayaApiError({
        message: detailMessage || `Upaya API request failed with HTTP ${response.status}`,
        status: response.status,
        errors,
        retryAfterSeconds: Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
        rawBody: json,
      });

      // Retry only if caller marked request safe (GET) and status is 429 or 5xx
      if (opts.retrySafe && attempt < maxAttempts && (response.status === 429 || response.status >= 500)) {
        const delayMs =
          response.status === 429 && err.retryAfterSeconds
            ? Math.min(err.retryAfterSeconds * 1000, 15000)
            : backoffDelays[attempt - 1] ?? 8000;
        lastError = err;
        await sleep(delayMs);
        continue;
      }

      throw err;
    } catch (err: unknown) {
      clearTimeout(timer);

      if (err instanceof UpayaApiError) {
        throw err;
      }

      const isTimeout = err instanceof Error && err.name === 'AbortError';
      const wrapped = new UpayaApiError({
        message: isTimeout
          ? `Upaya API request timed out after ${timeoutMs}ms (${opts.method} ${opts.path})`
          : `Network error calling Upaya API: ${err instanceof Error ? err.message : 'Unknown error'}`,
        status: isTimeout ? 504 : 502,
        isTimeout,
        isNetworkError: !isTimeout,
      });

      console.error(`[Upaya API Network Error] ${opts.method} ${opts.path}: ${wrapped.message}`);

      if (opts.retrySafe && attempt < maxAttempts) {
        lastError = wrapped;
        await sleep(backoffDelays[attempt - 1] ?? 8000);
        continue;
      }

      throw wrapped;
    }
  }

  throw (
    lastError ||
    new UpayaApiError({
      message: 'Upaya API request failed after retries.',
      status: 500,
    })
  );
}

/**
 * GET /locations
 * Lists all delivery locations with their areas.
 */
export async function listLocations(opts?: {
  pagination?: boolean;
  perPage?: number;
  page?: number;
}): Promise<{ locations: UpayaNormalizedLocation[]; pagination?: UpayaApiEnvelope<unknown>['meta'] }> {
  const res = await upayaRequest<UpayaApiEnvelope<UpayaRawLocation[]>>({
    method: 'GET',
    path: '/locations',
    query: opts?.pagination
      ? {
          pagination: true,
          per_page: opts.perPage ?? 50,
          page: opts.page ?? 1,
        }
      : undefined,
    timeoutMs: 25000,
    retrySafe: true,
  });

  const rawList = Array.isArray(res.data) ? res.data : [];
  return {
    locations: rawList.map(normalizeLocation),
    pagination: res.meta,
  };
}

/**
 * GET /locations/{location_id}
 */
export async function getLocation(locationId: number): Promise<UpayaNormalizedLocation> {
  const res = await upayaRequest<UpayaApiEnvelope<UpayaRawLocation>>({
    method: 'GET',
    path: `/locations/${encodeURIComponent(String(locationId))}`,
    retrySafe: true,
  });
  if (!res.data) {
    throw new UpayaApiError({
      message: `Location ${locationId} not returned by Upaya API.`,
      status: 404,
    });
  }
  return normalizeLocation(res.data);
}

/**
 * GET /productCategories
 * Returns an object keyed by category ID (not an array).
 */
export async function getProductCategories(): Promise<Record<string, string>> {
  const res = await upayaRequest<UpayaApiEnvelope<UpayaProductCategoriesResponse>>({
    method: 'GET',
    path: '/productCategories',
    retrySafe: true,
  });
  const map = res.data?.productCategories;
  if (map && typeof map === 'object' && !Array.isArray(map)) {
    return map;
  }
  return {};
}

/**
 * POST /order-rates
 * Calculates estimated delivery & return rate in NPR.
 */
export async function calculateRate(input: UpayaCalculateRateInput): Promise<UpayaRateQuote> {
  // Always send length/breadth/height keys (null when unknown) — Upaya's backend throws
  // HTTP 401 `Undefined array key "length"` if those keys are omitted.
  const payload: Record<string, unknown> = {
    location_id: input.location_id,
    service_type_id: input.service_type_id,
    order_type: input.order_type,
    length:
      input.length !== undefined && input.length !== null && input.length >= 0.1
        ? input.length
        : null,
    breadth:
      input.breadth !== undefined && input.breadth !== null && input.breadth >= 0.1
        ? input.breadth
        : null,
    height:
      input.height !== undefined && input.height !== null && input.height >= 0.1
        ? input.height
        : null,
  };

  if (input.initial_weight && input.initial_weight > 0) {
    payload.initial_weight = input.initial_weight;
  }

  const res = await upayaRequest<UpayaApiEnvelope<UpayaRateQuote>>({
    method: 'POST',
    path: '/order-rates',
    body: payload,
    timeoutMs: 12000,
    retrySafe: false,
  });

  if (!res.data || typeof res.data.totalDeliveryCharge !== 'number') {
    throw new UpayaApiError({
      message: 'Upaya API did not return a valid rate quote.',
      status: 502,
      rawBody: res,
    });
  }

  return res.data;
}

/**
 * Ensures exchange orders always send return_product_length/breadth/height keys
 * (missing them returns HTTP 401 "Undefined array key").
 */
function prepareCreateOrderPayload(item: UpayaCreateOrderItem): UpayaCreateOrderItem {
  if (item.order_type !== 'exchange_order') {
    return item;
  }
  return {
    ...item,
    return_product_length: item.return_product_length ?? null,
    return_product_breadth: item.return_product_breadth ?? null,
    return_product_height: item.return_product_height ?? null,
  };
}

/**
 * POST /add-order (raw single call — max 100 orders, all-or-nothing validation).
 * Prefer createOrdersSafe() for duplicate protection on timeout.
 */
export async function createOrders(orders: UpayaCreateOrderItem[]): Promise<UpayaCreateOrderResponse> {
  if (orders.length === 0) {
    throw new UpayaApiError({ message: 'At least one order is required.', status: 400 });
  }
  if (orders.length > 100) {
    throw new UpayaApiError({
      message: 'Upaya accepts at most 100 orders per /add-order request.',
      status: 400,
    });
  }

  const prepared = orders.map(prepareCreateOrderPayload);
  const res = await upayaRequest<UpayaApiEnvelope<UpayaCreateOrderResponse>>({
    method: 'POST',
    path: '/add-order',
    body: { orders: prepared },
    timeoutMs: 25000,
    retrySafe: false,
  });

  if (!res.data || !Array.isArray(res.data.data)) {
    throw new UpayaApiError({
      message: 'Unexpected response format from Upaya /add-order.',
      status: 502,
      rawBody: res,
    });
  }

  return res.data;
}

/**
 * Duplicate-safe order creation per Upaya spec:
 * Before retrying a create-order call that timed out or hit a 5xx error,
 * checks GET /order-lists?keyword=<order_reference_id> so we don't create duplicate pickups.
 */
export async function createOrdersSafe(
  orders: UpayaCreateOrderItem[]
): Promise<{
  results: UpayaCreateOrderResultItem[];
  recoveredFromTimeout: boolean;
}> {
  try {
    const res = await createOrders(orders);
    return { results: res.data, recoveredFromTimeout: false };
  } catch (err) {
    if (
      err instanceof UpayaApiError &&
      (err.isTimeout || err.isNetworkError || err.status >= 500)
    ) {
      // Check if orders with order_reference_id already exist on Upaya before retrying once
      const refs = orders
        .map((o) => o.order_reference_id)
        .filter((v): v is string => Boolean(v));

      if (refs.length === 0) {
        throw err;
      }

      const found: UpayaCreateOrderResultItem[] = [];
      const missing: UpayaCreateOrderItem[] = [];

      for (const order of orders) {
        const ref = order.order_reference_id;
        if (!ref) {
          missing.push(order);
          continue;
        }
        try {
          const search = await listOrders({ keyword: ref });
          const match = search.orders.find(
            (row) => row.receiverContact === order.receiver_contact
          );
          if (match) {
            found.push({
              trackingCode: match.trackingCode,
              orderReferenceId: ref,
            });
          } else {
            missing.push(order);
          }
        } catch {
          // If duplicate check itself fails, do NOT blindly resend!
          throw new UpayaApiError({
            message: `Order creation timed out and duplicate check failed for ${ref}. Verify in Upaya portal before retrying.`,
            status: 504,
            isTimeout: true,
          });
        }
      }

      if (missing.length === 0) {
        return { results: found, recoveredFromTimeout: true };
      }

      // Spec: if not found, resend once after 2s wait
      await sleep(2000);
      const retryRes = await createOrders(missing);
      return {
        results: [...found, ...retryRes.data],
        recoveredFromTimeout: true,
      };
    }

    throw err;
  }
}

/**
 * PUT /update-order/{tracking_code}
 * Only works while order status is 'unassigned-pickup'.
 */
export async function updateCodAmount(trackingCode: string, codAmount: number): Promise<unknown> {
  return await upayaRequest<unknown>({
    method: 'PUT',
    path: `/update-order/${encodeURIComponent(trackingCode)}`,
    body: { cod_amount: Math.round(codAmount) },
    retrySafe: false,
  });
}

/**
 * GET /track-order/{tracking_code}
 */
export async function trackOrder(trackingCode: string): Promise<UpayaTrackOrderData> {
  const res = await upayaRequest<UpayaApiEnvelope<UpayaTrackOrderData>>({
    method: 'GET',
    path: `/track-order/${encodeURIComponent(trackingCode)}`,
    retrySafe: true,
  });
  if (!res.data) {
    throw new UpayaApiError({
      message: `No tracking data returned for ${trackingCode}`,
      status: 404,
    });
  }
  return res.data;
}

/**
 * GET /order-lists
 */
export async function listOrders(params?: {
  keyword?: string;
  status?: UpayaOrderListStatus;
  page?: number;
}): Promise<UpayaOrderListResult> {
  const res = await upayaRequest<UpayaApiEnvelope<UpayaOrderListItem[]>>({
    method: 'GET',
    path: '/order-lists',
    query: {
      keyword: params?.keyword,
      status: params?.status,
      page: params?.page,
    },
    retrySafe: true,
  });

  return {
    orders: Array.isArray(res.data) ? res.data : [],
    pagination: res.meta?.pagination,
  };
}

/**
 * POST /orders/{tracking_code}/comments
 */
export async function addOrderComment(
  trackingCode: string,
  comment: string
): Promise<UpayaAddCommentResponse> {
  return await upayaRequest<UpayaAddCommentResponse>({
    method: 'POST',
    path: `/orders/${encodeURIComponent(trackingCode)}/comments`,
    body: { comment },
    retrySafe: false,
  });
}

/**
 * PUT /update-webhook
 * Replaces the account's webhook URL.
 */
export async function setWebhookUrl(webhookUrl: string): Promise<{ message: string }> {
  const res = await upayaRequest<UpayaApiEnvelope<{ message?: string }>>({
    method: 'PUT',
    path: '/update-webhook',
    body: { webhook_url: webhookUrl },
    retrySafe: false,
  });
  return {
    message: res.data?.message || 'Webhook URL updated successfully.',
  };
}
