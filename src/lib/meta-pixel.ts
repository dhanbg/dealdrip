declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
      push?: (...args: unknown[]) => void;
      disablePushState?: boolean;
    };
    _fbq?: unknown;
  }
}

const RAW_META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() ?? '';

/** Validated numeric Meta Pixel / Dataset ID, or null if not configured. */
export const META_PIXEL_ID: string | null = /^\d+$/.test(RAW_META_PIXEL_ID)
  ? RAW_META_PIXEL_ID
  : null;

export interface MetaPixelContentItem {
  id: string;
  quantity: number;
  itemPrice?: number;
}

function getFbq() {
  if (typeof window === 'undefined' || !META_PIXEL_ID) return null;
  if (typeof window.fbq !== 'function') return null;
  return window.fbq;
}

type FbqFn = NonNullable<Window['fbq']>;

const PIXEL_READY_EVENT = 'dd-meta-pixel-ready';
const MAX_WAIT_ATTEMPTS = 150; // ~15s at 100ms intervals
const POLL_INTERVAL_MS = 100;

let pendingCalls: Array<(fbq: FbqFn) => void> = [];
let flushTimer: ReturnType<typeof setInterval> | null = null;
let readyListenerAttached = false;
let waitAttempts = 0;

function stopWaiting() {
  if (flushTimer !== null) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  if (readyListenerAttached && typeof window !== 'undefined') {
    window.removeEventListener(PIXEL_READY_EVENT, flushPendingCalls);
    readyListenerAttached = false;
  }
  waitAttempts = 0;
}

function flushPendingCalls() {
  const fbq = getFbq();
  if (!fbq) return;
  const calls = pendingCalls;
  pendingCalls = [];
  stopWaiting();
  for (const call of calls) {
    call(fbq);
  }
}

/**
 * Runs an fbq call immediately if ready, or queues it until MetaPixel's
 * afterInteractive bootstrap script initializes window.fbq so cold page loads
 * (e.g. payment gateway redirects to /order-confirmation or /#p/ deep links)
 * never silently drop Purchase/ViewContent/InitiateCheckout events.
 */
function runWithFbq(call: (fbq: FbqFn) => void) {
  if (typeof window === 'undefined' || !META_PIXEL_ID) return;
  if (window.location.pathname.startsWith('/admin')) return;

  const fbq = getFbq();
  if (fbq) {
    call(fbq);
    return;
  }

  pendingCalls.push(call);

  if (!readyListenerAttached) {
    readyListenerAttached = true;
    window.addEventListener(PIXEL_READY_EVENT, flushPendingCalls);
  }

  if (flushTimer === null) {
    waitAttempts = 0;
    flushTimer = setInterval(() => {
      waitAttempts += 1;
      if (getFbq()) {
        flushPendingCalls();
      } else if (waitAttempts >= MAX_WAIT_ATTEMPTS) {
        pendingCalls = [];
        stopWaiting();
      }
    }, POLL_INTERVAL_MS);
  }
}

export function trackMetaPageView() {
  runWithFbq((fbq) => {
    fbq('track', 'PageView');
  });
}

export function trackMetaViewContent(params: {
  id: string;
  name: string;
  category?: string;
  price: number;
  currency?: string;
}) {
  const numericValue = Number(params.price);
  if (!Number.isFinite(numericValue) || numericValue < 0) return;
  runWithFbq((fbq) => {
    fbq('track', 'ViewContent', {
      content_ids: [params.id],
      content_name: params.name,
      ...(params.category ? { content_category: params.category } : {}),
      content_type: 'product',
      contents: [
        {
          id: params.id,
          quantity: 1,
          item_price: numericValue,
        },
      ],
      value: numericValue,
      currency: params.currency ?? 'NPR',
    });
  });
}

export function trackMetaAddToCart(params: {
  id: string;
  name: string;
  category?: string;
  variant?: string;
  price: number;
  quantity: number;
  currency?: string;
}) {
  const unitPrice = Number(params.price);
  const qty = Math.max(1, Number(params.quantity) || 1);
  if (!Number.isFinite(unitPrice) || unitPrice < 0) return;
  runWithFbq((fbq) => {
    fbq('track', 'AddToCart', {
      content_ids: [params.id],
      content_name: params.variant ? `${params.name} (${params.variant})` : params.name,
      ...(params.category ? { content_category: params.category } : {}),
      content_type: 'product',
      contents: [
        {
          id: params.id,
          quantity: qty,
          item_price: unitPrice,
        },
      ],
      value: unitPrice * qty,
      currency: params.currency ?? 'NPR',
    });
  });
}

export function trackMetaInitiateCheckout(params: {
  items: MetaPixelContentItem[];
  value: number;
  currency?: string;
}) {
  if (params.items.length === 0) return;
  const numericValue = Number(params.value);
  if (!Number.isFinite(numericValue) || numericValue < 0) return;
  runWithFbq((fbq) => {
    fbq('track', 'InitiateCheckout', {
      content_ids: params.items.map((item) => item.id),
      content_type: 'product',
      contents: params.items.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        ...(item.itemPrice !== undefined ? { item_price: Number(item.itemPrice) } : {}),
      })),
      num_items: params.items.reduce((sum, item) => sum + item.quantity, 0),
      value: numericValue,
      currency: params.currency ?? 'NPR',
    });
  });
}

const PURCHASE_STORAGE_PREFIX = 'dd_meta_purchase_';
const sentPurchaseRefs = new Set<string>();

function isPurchaseAlreadyTracked(orderReference: string): boolean {
  if (sentPurchaseRefs.has(orderReference)) return true;
  const storageKey = `${PURCHASE_STORAGE_PREFIX}${orderReference}`;
  try {
    if (window.localStorage.getItem(storageKey)) return true;
  } catch {
    // Ignore storage access errors in restricted browsing modes.
  }
  try {
    if (window.sessionStorage.getItem(storageKey)) return true;
  } catch {
    // Ignore storage access errors.
  }
  return false;
}

function markPurchaseTracked(orderReference: string) {
  sentPurchaseRefs.add(orderReference);
  const storageKey = `${PURCHASE_STORAGE_PREFIX}${orderReference}`;
  try {
    window.localStorage.setItem(storageKey, '1');
  } catch {
    // Ignore storage access errors.
  }
  try {
    window.sessionStorage.setItem(storageKey, '1');
  } catch {
    // Ignore storage access errors.
  }
}

export function trackMetaPurchase(params: {
  orderReference: string;
  items: MetaPixelContentItem[];
  value: number;
  currency?: string;
}) {
  if (typeof window === 'undefined' || !META_PIXEL_ID || !params.orderReference) return;
  const numericValue = Number(params.value);
  if (!Number.isFinite(numericValue) || numericValue < 0) return;

  if (isPurchaseAlreadyTracked(params.orderReference)) {
    return;
  }

  runWithFbq((fbq) => {
    if (isPurchaseAlreadyTracked(params.orderReference)) {
      return;
    }

    fbq(
      'track',
      'Purchase',
      {
        content_ids: params.items.map((item) => item.id),
        content_type: 'product',
        contents: params.items.map((item) => ({
          id: item.id,
          quantity: item.quantity,
          ...(item.itemPrice !== undefined ? { item_price: Number(item.itemPrice) } : {}),
        })),
        num_items: params.items.reduce((sum, item) => sum + item.quantity, 0),
        value: numericValue,
        currency: params.currency ?? 'NPR',
        order_id: params.orderReference,
      },
      { eventID: params.orderReference },
    );

    markPurchaseTracked(params.orderReference);
  });
}
