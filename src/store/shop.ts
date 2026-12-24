'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  findProduct,
  products as defaultProducts,
  type Category,
  type Product,
} from '@/data/products';
import { useCartStore } from '@/store/useCartStore';

export type ToastItem = {
  id: number;
  slug: string;
  qty: number;
  variantName?: string;
  image: string;
};

export type Flight = {
  id: number;
  image: string;
  from: { x: number; y: number; w: number; h: number };
};

type Overlay = { pdp: string | null; bag: boolean };
export type CartStep = 'bag' | 'checkout' | 'success';
export type LastOrderInfo = {
  orderReference: string;
  total: number;
  count: number;
  email: string;
};

export type AuthMode = 'login' | 'register';

type ShopState = {
  products: Product[];
  wishlist: string[];
  pdp: string | null;
  pdpVariant: string | null;
  cartStep: CartStep;
  lastOrder: LastOrderInfo | null;
  menuOpen: boolean;
  accountMenuOpen: boolean;
  authOpen: boolean;
  authMode: AuthMode;
  authCallbackURL: string | null;
  toasts: ToastItem[];
  flights: Flight[];
  filter: Category | 'all';
  bump: number;

  setProducts: (list: Product[]) => void;
  add: (
    slugOrId: string,
    qty?: number,
    from?: Element | null,
    variantId?: string,
  ) => void;
  toggleWish: (slug: string) => void;
  openProduct: (slugOrId: string, variantId?: string) => void;
  setPdpVariant: (variantId: string | null) => void;
  closeProduct: () => void;
  openCart: (step?: CartStep) => void;
  closeCart: () => void;
  setCartStep: (step: CartStep) => void;
  setLastOrder: (order: LastOrderInfo | null) => void;
  setMenu: (open: boolean) => void;
  setAccountMenu: (open: boolean) => void;
  openAuth: (mode?: AuthMode, callbackURL?: string | null) => void;
  setAuthMode: (mode: AuthMode) => void;
  closeAuth: () => void;
  setFilter: (f: Category | 'all') => void;
  dismissToast: (id: number) => void;
  landFlight: (id: number) => void;
  applyOverlay: (o: Overlay | null) => void;
};

let uid = 1;

function writeHistory(o: Overlay, replace = false) {
  if (typeof window === 'undefined') return;
  const url = o.pdp
    ? `#p/${o.pdp}`
    : o.bag
      ? '#bag'
      : `${location.pathname}${location.search}`;
  const method = replace ? 'replaceState' : 'pushState';
  history[method]({ dd: o }, '', url);
}

export const useShop = create<ShopState>()(
  persist(
    (set, get) => ({
      products: defaultProducts,
      wishlist: [],
      pdp: null,
      pdpVariant: null,
      cartStep: 'bag',
      lastOrder: null,
      menuOpen: false,
      accountMenuOpen: false,
      authOpen: false,
      authMode: 'login',
      authCallbackURL: null,
      toasts: [],
      flights: [],
      filter: 'all',
      bump: 0,

      setProducts: (list) => set({ products: list }),

      add: (slugOrId, qty = 1, from, variantId) => {
        const product = findProduct(get().products, slugOrId);
        if (!product) return;

        const resolvedVariantId =
          variantId ||
          (product.variants && product.variants.length > 0
            ? product.defaultVariant || product.variants[0].id
            : undefined);

        const variantObj = product.variants?.find(
          (v) => v.id === resolvedVariantId,
        );
        const unitPrice = variantObj?.price ?? product.price;
        const thumb = variantObj?.image || product.image;

        // Add into the shared persistent cart store used by /cart and /checkout
        useCartStore.getState().addItem(product.dbId, qty, resolvedVariantId, {
          silent: true,
          priceOverride: unitPrice,
          imageOverride: thumb,
        });

        const toast: ToastItem = {
          id: uid++,
          slug: product.slug,
          qty,
          variantName: variantObj?.name,
          image: thumb,
        };

        const flights = [...get().flights];
        if (from && typeof from.getBoundingClientRect === 'function') {
          const r = from.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            flights.push({
              id: uid++,
              image: thumb,
              from: { x: r.left, y: r.top, w: r.width, h: r.height },
            });
          }
        }

        set({
          toasts: [...get().toasts.slice(-1), toast],
          flights,
          bump: get().bump + 1,
        });
        setTimeout(() => get().dismissToast(toast.id), 3600);
      },

      toggleWish: (slug) => {
        const w = get().wishlist;
        set({
          wishlist: w.includes(slug) ? w.filter((s) => s !== slug) : [...w, slug],
        });
      },

      openProduct: (slugOrId, variantId) => {
        const product = findProduct(get().products, slugOrId);
        if (!product) return;
        const { pdp } = get();
        const nextVariant =
          variantId ||
          product.defaultVariant ||
          product.variants?.[0]?.id ||
          null;
        writeHistory({ pdp: product.slug, bag: false }, !!pdp);
        useCartStore.getState().closeDrawer();
        set({
          pdp: product.slug,
          pdpVariant: nextVariant,
          menuOpen: false,
          accountMenuOpen: false,
        });
      },

      setPdpVariant: (variantId) => set({ pdpVariant: variantId }),

      closeProduct: () => {
        if (typeof window !== 'undefined' && history.state?.dd) {
          history.back();
        } else {
          set({ pdp: null, pdpVariant: null });
        }
      },

      openCart: (step) => {
        writeHistory({ pdp: get().pdp, bag: true });
        useCartStore.getState().openDrawer();
        const nextStep =
          step ?? (get().cartStep === 'success' ? 'bag' : get().cartStep);
        set({ menuOpen: false, accountMenuOpen: false, cartStep: nextStep });
      },

      closeCart: () => {
        if (typeof window !== 'undefined' && history.state?.dd?.bag) {
          history.back();
        } else {
          useCartStore.getState().closeDrawer();
        }
        if (get().cartStep === 'success') {
          setTimeout(() => set({ cartStep: 'bag' }), 500);
        }
      },

      setCartStep: (cartStep) => set({ cartStep }),
      setLastOrder: (lastOrder) => set({ lastOrder }),

      setMenu: (open) => set({ menuOpen: open, ...(open ? { accountMenuOpen: false } : {}) }),
      setAccountMenu: (accountMenuOpen) => set({ accountMenuOpen }),
      openAuth: (mode = 'login', callbackURL = null) =>
        set({
          authOpen: true,
          authMode: mode,
          authCallbackURL: callbackURL,
          menuOpen: false,
          accountMenuOpen: false,
        }),
      setAuthMode: (authMode) => set({ authMode }),
      closeAuth: () => set({ authOpen: false, authCallbackURL: null }),
      setFilter: (filter) => set({ filter }),
      dismissToast: (id) =>
        set({ toasts: get().toasts.filter((t) => t.id !== id) }),
      landFlight: (id) =>
        set({ flights: get().flights.filter((f) => f.id !== id) }),

      applyOverlay: (o) => {
        const product = findProduct(get().products, o?.pdp);
        const pdp = product ? product.slug : null;
        if (o?.bag) {
          useCartStore.getState().openDrawer();
        } else {
          useCartStore.getState().closeDrawer();
        }
        set({
          pdp,
          pdpVariant: product
            ? product.defaultVariant || product.variants?.[0]?.id || null
            : null,
        });
      },
    }),
    {
      name: 'dealdrip-shop',
      partialize: (s) => ({ wishlist: s.wishlist }),
    },
  ),
);

/** Sync overlays with browser history (back button / deep links). */
export function bindHistory() {
  if (typeof window === 'undefined') return () => {};
  const syncFromHashOrState = (stateOverlay?: Overlay | null) => {
    if (stateOverlay) {
      useShop.getState().applyOverlay(stateOverlay);
      return;
    }
    const m = location.hash.match(/^#p\/(.+)$/);
    if (m) {
      const found = findProduct(useShop.getState().products, m[1]);
      if (found) {
        useShop.getState().applyOverlay({ pdp: found.slug, bag: false });
        return;
      }
    }
    if (location.hash === '#bag') {
      useShop.getState().applyOverlay({ pdp: null, bag: true });
      return;
    }
    if (location.hash === '#checkout') {
      useShop.getState().setCartStep('checkout');
      useShop.getState().applyOverlay({ pdp: null, bag: true });
      return;
    }
    useShop.getState().applyOverlay(null);
  };

  const onPop = (e: PopStateEvent) => syncFromHashOrState(e.state?.dd ?? null);
  const onHash = () => syncFromHashOrState(null);
  window.addEventListener('popstate', onPop);
  window.addEventListener('hashchange', onHash);

  const m = location.hash.match(/^#p\/(.+)$/);
  if (m) {
    const found = findProduct(useShop.getState().products, m[1]);
    if (found) {
      history.replaceState(null, '', `${location.pathname}${location.search}`);
      useShop.getState().openProduct(found.slug);
    }
  } else if (location.hash === '#bag') {
    history.replaceState(null, '', `${location.pathname}${location.search}`);
    useShop.getState().openCart('bag');
  } else if (location.hash === '#checkout') {
    history.replaceState(null, '', `${location.pathname}${location.search}`);
    useShop.getState().openCart('checkout');
  }
  return () => {
    window.removeEventListener('popstate', onPop);
    window.removeEventListener('hashchange', onHash);
  };
}

