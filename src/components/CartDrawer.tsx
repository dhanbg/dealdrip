'use client';

import { useMemo, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import {
  ArrowRight,
  Check,
  Lock,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { findProduct, FREE_SHIPPING } from '@/data/products';
import { useShop } from '@/store/shop';
import {
  selectCartSubtotal,
  selectCartTotalCount,
  useCartStore,
} from '@/store/useCartStore';
import { money } from '@/lib/format';
import { useEscape, useIsDesktop, useScrollLock } from '@/lib/hooks';
import { scrollToId } from '@/lib/scroll';
import { EASE, Roll } from './ui';

export function CartDrawer() {
  const open = useCartStore((s) => s.isDrawerOpen);
  return <AnimatePresence>{open && <Drawer key="drawer" />}</AnimatePresence>;
}

function Drawer() {
  const close = useShop((s) => s.closeCart);
  const isHydrated = useCartStore((s) => s.isHydrated);
  const rawCount = useCartStore(selectCartTotalCount);
  const count = isHydrated ? rawCount : 0;
  const desktop = useIsDesktop();
  const drag = useDragControls();
  useScrollLock(true);
  useEscape(true, close);

  return (
    <>
      <motion.div
        className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[3px]"
        onClick={close}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label="Your bag"
        className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92svh] flex-col overflow-hidden rounded-t-[30px] bg-bone text-ink shadow-2xl lg:inset-y-3 lg:left-auto lg:right-3 lg:max-h-none lg:w-[460px] lg:rounded-[30px]"
        initial={desktop ? { x: '110%' } : { y: '100%' }}
        animate={{ x: 0, y: 0 }}
        exit={desktop ? { x: '110%' } : { y: '100%' }}
        transition={{ type: 'spring', stiffness: 260, damping: 32 }}
        drag={desktop ? false : 'y'}
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 110 || info.velocity.y > 600) close();
        }}
      >
        <div
          className="shrink-0 touch-none px-5 pt-3 lg:px-6 lg:pt-5"
          onPointerDown={(e) => drag.start(e)}
        >
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-ink/15 lg:hidden" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-[30px]">Your bag</h2>
              <span className="mt-1 font-mono text-[13px] text-ink/50">
                ({count})
              </span>
            </div>
            <button
              onClick={close}
              autoFocus
              className="grid size-10 place-items-center rounded-full bg-ink/[0.06] transition active:scale-90"
              aria-label="Close bag"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <BagStep />
        </div>
      </motion.aside>
    </>
  );
}

function Scroll({ children }: { children: ReactNode }) {
  return (
    <div
      data-lenis-prevent
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 lg:px-6"
    >
      {children}
    </div>
  );
}

function BagStep() {
  const router = useRouter();
  const products = useShop((s) => s.products);
  const add = useShop((s) => s.add);
  const close = useShop((s) => s.closeCart);
  const open = useShop((s) => s.openProduct);

  const itemsMap = useCartStore((s) => s.items);
  const isHydrated = useCartStore((s) => s.isHydrated);
  const rawSubtotal = useCartStore(selectCartSubtotal);
  const increment = useCartStore((s) => s.incrementQuantity);
  const decrement = useCartStore((s) => s.decrementQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const closeDrawer = useCartStore((s) => s.closeDrawer);

  const cartItems = useMemo(
    () => (isHydrated ? Object.values(itemsMap) : []),
    [isHydrated, itemsMap],
  );
  const subtotal = isHydrated ? rawSubtotal : 0;

  const left = Math.max(0, FREE_SHIPPING - subtotal);
  const upsell = useMemo(
    () =>
      products
        .filter(
          (p) =>
            p.price <= 1200 &&
            !cartItems.some((l) => l.productId === p.dbId),
        )
        .slice(0, 2),
    [products, cartItems],
  );

  const handleCheckout = () => {
    closeDrawer();
    router.push('/checkout');
  };

  if (cartItems.length === 0) {
    return (
      <Scroll>
        <div className="py-8 text-center">
          <div className="font-display text-[44px] leading-[0.9]">
            Empty bag.
          </div>
          <div className="font-serif text-[34px] italic leading-none">
            Let’s fix that.
          </div>
          <button
            onClick={() => {
              close();
              setTimeout(() => scrollToId('shop'), 420);
            }}
            className="group mx-auto mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[14px] font-semibold text-bone"
          >
            <Roll>Shop the drop</Roll> <ArrowRight className="size-4" />
          </button>
        </div>
        <div className="label mt-4 text-ink/50">Trending right now</div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {products.slice(0, 3).map((p) => (
            <button
              key={p.slug}
              onClick={() => open(p.slug)}
              className="text-left"
            >
              <span
                className="block aspect-square rounded-[16px]"
                style={{ background: p.theme.bg }}
              >
                <img
                  src={p.image}
                  alt=""
                  className="h-full w-full object-contain p-2"
                />
              </span>
              <span className="mt-1.5 block truncate text-[12px] font-semibold">
                {p.name}
              </span>
              <span className="block font-mono text-[11px] text-ink/60">
                {money(p.price)}
              </span>
            </button>
          ))}
        </div>
      </Scroll>
    );
  }

  return (
    <>
      <Scroll>
        <div className="rounded-[18px] bg-paper p-3.5 ring-1 ring-ink/5">
          <div className="text-[13px] font-medium">
            {left > 0 ? (
              <>
                Add <b>{money(left)}</b> more for priority free delivery
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Check className="size-4" /> Priority Nepal delivery unlocked
              </span>
            )}
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-ink/10">
            <motion.div
              className="h-full origin-left rounded-full bg-ink"
              animate={{ scaleX: Math.min(1, subtotal / FREE_SHIPPING) }}
              transition={{ duration: 0.6, ease: EASE }}
            />
          </div>
        </div>

        <ul className="mt-4 divide-y divide-ink/10">
          <AnimatePresence initial={false}>
            {cartItems.map((line) => {
              const p = findProduct(products, line.productId);
              const bg = p?.theme.bg ?? '#e2ddd4';
              const compareAt = p?.compareAt ?? 0;
              return (
                <motion.li
                  key={line.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  className="overflow-hidden"
                >
                  <div className="flex gap-3 py-3">
                    <button
                      onClick={() => p && open(p.slug, line.variantId)}
                      className="size-[84px] shrink-0 rounded-[16px]"
                      style={{ background: bg }}
                      aria-label={`View ${line.name}`}
                    >
                      <img
                        src={p?.image || line.thumbnail}
                        alt=""
                        className="h-full w-full object-contain p-1.5"
                      />
                    </button>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-[15px] font-bold [font-stretch:106%]">
                            {p?.name || line.name}
                          </div>
                          <div className="label flex items-center gap-1.5 text-ink/50">
                            {line.color && (
                              <span
                                className="inline-block size-2 rounded-full ring-1 ring-ink/20"
                                style={{ backgroundColor: line.color }}
                              />
                            )}
                            <span>
                              {line.variantName || p?.variant || 'Standard'}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[15px] font-[800] tabular-nums">
                            {money(line.price * line.quantity)}
                          </div>
                          {compareAt > line.price && (
                            <s className="text-[11px] tabular-nums text-ink/40">
                              {money(compareAt * line.quantity)}
                            </s>
                          )}
                        </div>
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="flex h-9 items-center rounded-full bg-ink/[0.06]">
                          <button
                            onClick={() =>
                              line.quantity <= 1
                                ? removeItem(line.id)
                                : decrement(line.id)
                            }
                            className="grid h-full w-9 place-items-center"
                            aria-label={`Decrease ${line.name} quantity`}
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <span className="w-5 text-center font-mono text-[13px] tabular-nums">
                            {line.quantity}
                          </span>
                          <button
                            onClick={() => increment(line.id)}
                            className="grid h-full w-9 place-items-center"
                            aria-label={`Increase ${line.name} quantity`}
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                        <button
                          onClick={() => removeItem(line.id)}
                          className="grid size-9 place-items-center rounded-full text-ink/50 transition hover:bg-ink/5 hover:text-ink"
                          aria-label={`Remove ${line.name}`}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>

        {upsell.length > 0 && (
          <div className="mt-3">
            <div className="label text-ink/50">Complete the setup</div>
            <div className="mt-2 space-y-2">
              {upsell.map((p) => (
                <div
                  key={p.slug}
                  className="flex items-center gap-3 rounded-[18px] bg-paper p-2 pr-3 ring-1 ring-ink/5"
                >
                  <span
                    className="size-12 shrink-0 rounded-[12px]"
                    style={{ background: p.theme.bg }}
                  >
                    <img
                      src={p.image}
                      alt=""
                      className="h-full w-full object-contain p-1"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold">
                      {p.name}{' '}
                      <span className="text-ink/50">{p.variant}</span>
                    </div>
                    <div className="font-mono text-[12px] text-ink/60">
                      {money(p.price)}
                    </div>
                  </div>
                  <button
                    onClick={() => add(p.slug)}
                    className="inline-flex h-9 items-center gap-1 rounded-full bg-ink px-3 text-[12px] font-semibold text-bone"
                  >
                    <Plus className="size-3.5" /> Add
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </Scroll>
      <div className="shrink-0 border-t border-ink/10 bg-bone px-5 pb-safe pt-4 lg:px-6 lg:pb-6">
        <dl className="space-y-1.5 text-[14px]">
          <div className="flex justify-between">
            <dt className="text-ink/60">Subtotal</dt>
            <dd className="tabular-nums">{money(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink/60">Nepal Shipping</dt>
            <dd className="text-[13px] text-ink/70">Calculated at checkout</dd>
          </div>
          <div className="flex justify-between border-t border-ink/10 pt-2 text-[16px] font-bold">
            <dt>Estimated Total</dt>
            <dd className="tabular-nums">{money(subtotal)}</dd>
          </div>
        </dl>
        <button
          onClick={handleCheckout}
          className="group mt-4 inline-flex h-14 w-full items-center justify-between rounded-full bg-ink pl-6 pr-2 text-[15px] font-semibold text-bone active:scale-[0.99]"
        >
          <Roll>Proceed to Checkout</Roll>
          <span className="flex items-center gap-3">
            <span className="font-mono tabular-nums">{money(subtotal)}</span>
            <span className="grid size-10 place-items-center rounded-full bg-volt text-ink">
              <ArrowRight className="size-5" />
            </span>
          </span>
        </button>
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="label flex items-center gap-1.5 text-ink/45">
            <Lock className="size-3" /> eSewa · NPS · COD
          </p>
          <Link
            href="/cart"
            onClick={closeDrawer}
            className="label underline decoration-ink/30 underline-offset-4 hover:text-ink"
          >
            View full cart
          </Link>
        </div>
      </div>
    </>
  );
}
