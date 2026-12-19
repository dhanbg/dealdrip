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

export function trackMetaPageView() {
  const fbq = getFbq();
  if (!fbq) return;
  fbq('track', 'PageView');
}

export function trackMetaViewContent(params: {
  id: string;
  name: string;
  category?: string;
  price: number;
  currency?: string;
}) {
  const fbq = getFbq();
  if (!fbq) return;
  fbq('track', 'ViewContent', {
    content_ids: [params.id],
    content_name: params.name,
    ...(params.category ? { content_category: params.category } : {}),
    content_type: 'product',
    contents: [
      {
        id: params.id,
        quantity: 1,
        item_price: params.price,
      },
    ],
    value: params.price,
    currency: params.currency ?? 'NPR',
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
  const fbq = getFbq();
  if (!fbq) return;
  fbq('track', 'AddToCart', {
    content_ids: [params.id],
    content_name: params.variant ? `${params.name} (${params.variant})` : params.name,
    ...(params.category ? { content_category: params.category } : {}),
    content_type: 'product',
    contents: [
      {
        id: params.id,
        quantity: params.quantity,
        item_price: params.price,
      },
    ],
    value: params.price * params.quantity,
    currency: params.currency ?? 'NPR',
  });
}

export function trackMetaInitiateCheckout(params: {
  items: MetaPixelContentItem[];
  value: number;
  currency?: string;
}) {
  const fbq = getFbq();
  if (!fbq || params.items.length === 0) return;
  fbq('track', 'InitiateCheckout', {
    content_ids: params.items.map((item) => item.id),
    content_type: 'product',
    contents: params.items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      ...(item.itemPrice !== undefined ? { item_price: item.itemPrice } : {}),
    })),
    num_items: params.items.reduce((sum, item) => sum + item.quantity, 0),
    value: params.value,
    currency: params.currency ?? 'NPR',
  });
}

const PURCHASE_STORAGE_PREFIX = 'dd_meta_purchase_';

export function trackMetaPurchase(params: {
  orderReference: string;
  items: MetaPixelContentItem[];
  value: number;
  currency?: string;
}) {
  const fbq = getFbq();
  if (!fbq || !params.orderReference) return;

  const storageKey = `${PURCHASE_STORAGE_PREFIX}${params.orderReference}`;
  try {
    if (window.sessionStorage.getItem(storageKey)) {
      return;
    }
  } catch {
    // Ignore storage access errors in restricted browsing modes.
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
        ...(item.itemPrice !== undefined ? { item_price: item.itemPrice } : {}),
      })),
      num_items: params.items.reduce((sum, item) => sum + item.quantity, 0),
      value: params.value,
      currency: params.currency ?? 'NPR',
    },
    { eventID: params.orderReference },
  );

  try {
    window.sessionStorage.setItem(storageKey, '1');
  } catch {
    // Ignore storage access errors.
  }
}
