'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  Heart,
  Minus,
  Plus,
  Rotate3d,
  Share2,
  Truck,
  X,
} from 'lucide-react';
import {
  familyLabel,
  familyOf,
  findProduct,
  FREE_SHIPPING,
  type Product,
} from '@/data/products';
import { getProduct } from '@/data/catalog';
import { useShop } from '@/store/shop';
import { money } from '@/lib/format';
import { useEscape, useScrollLock } from '@/lib/hooks';
import { trackMetaViewContent } from '@/lib/meta-pixel';
import { StageCanvas } from '@/three/StageCanvas';
import { ViewerScene } from '@/three/ViewerScene';
import { EASE, Price, Roll, Stars } from './ui';

const CATEGORY_NAME = {
  sound: 'Sound',
  play: 'Play',
  everyday: 'Everyday',
};

function deliveryDate(days = 2) {
  const d = new Date();
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 6) added++;
  }
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function ProductSheet() {
  const products = useShop((s) => s.products);
  const slug = useShop((s) => s.pdp);
  const product = findProduct(products, slug);
  return (
    <AnimatePresence>
      {product && <Sheet key="pdp" product={product} />}
    </AnimatePresence>
  );
}

function Qty({
  value,
  max = 99,
  onChange,
  dark = false,
}: {
  value: number;
  max?: number;
  onChange: (n: number) => void;
  dark?: boolean;
}) {
  return (
    <div
      className={`flex h-14 items-center rounded-full ${
        dark ? 'bg-bone/10 text-bone' : 'bg-ink/[0.06]'
      }`}
    >
      <button
        onClick={() => onChange(Math.max(1, value - 1))}
        className="grid h-full w-11 place-items-center"
        aria-label="Decrease quantity"
      >
        <Minus className="size-4" />
      </button>
      <span
        className="w-6 text-center font-mono text-[15px] tabular-nums"
        aria-live="polite"
      >
        {value}
      </span>
      <button
        onClick={() => onChange(Math.min(max, value + 1))}
        className="grid h-full w-11 place-items-center"
        aria-label="Increase quantity"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

function AddButton({
  product,
  qty,
  variantId,
  price,
  disabled,
}: {
  product: Product;
  qty: number;
  variantId?: string | null;
  price: number;
  disabled?: boolean;
}) {
  const add = useShop((s) => s.add);
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(false), 1600);
    return () => clearTimeout(t);
  }, [added]);

  return (
    <button
      disabled={disabled}
      onClick={() => {
        add(product.slug, qty, null, variantId ?? undefined);
        setAdded(true);
      }}
      className="group relative inline-flex h-14 flex-1 items-center justify-between overflow-hidden rounded-full bg-ink pl-6 pr-2 text-[15px] font-semibold text-bone transition active:scale-[0.98] disabled:opacity-50"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={String(added)}
          initial={{ y: 18, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -18, opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          {disabled ? (
            'Out of stock'
          ) : added ? (
            'Added to bag'
          ) : (
            <Roll>Add to bag · {money(price * qty)}</Roll>
          )}
        </motion.span>
      </AnimatePresence>
      <span className="grid size-10 place-items-center rounded-full bg-volt text-ink">
        {added ? <Check className="size-5" /> : <Plus className="size-5" />}
      </span>
    </button>
  );
}

function Sheet({ product: p }: { product: Product }) {
  const products = useShop((s) => s.products);
  const pdpVariant = useShop((s) => s.pdpVariant);
  const setPdpVariant = useShop((s) => s.setPdpVariant);
  const close = useShop((s) => s.closeProduct);
  const open = useShop((s) => s.openProduct);
  const toggleWish = useShop((s) => s.toggleWish);
  const wished = useShop((s) => s.wishlist.includes(p.slug));
  const [qtyState, setQtyState] = useState({ slug: p.slug, qty: 1 });
  const [activeState, setActiveState] = useState<{
    slug: string;
    id: string | null;
  }>({ slug: p.slug, id: null });
  const [pins, setPins] = useState(true);
  const [copied, setCopied] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const pinEls = useRef(new Map<string, HTMLElement | null>());
  const family = familyOf(p, products);
  useScrollLock(true);
  useEscape(true, close);

  useEffect(() => {
    const canonical = getProduct(p.dbId);
    trackMetaViewContent({
      id: p.dbId,
      name: canonical?.name ?? p.name,
      category: canonical?.category ?? CATEGORY_NAME[p.category],
      price: p.price,
      currency: 'NPR',
    });
  }, [p.dbId, p.name, p.category, p.price]);

  const qty = qtyState.slug === p.slug ? qtyState.qty : 1;
  const setQty = (next: number) => setQtyState({ slug: p.slug, qty: next });
  const active = activeState.slug === p.slug ? activeState.id : null;
  const setActive = (id: string | null) => setActiveState({ slug: p.slug, id });

  const activeVariantObj = useMemo(() => {
    if (!p.variants || p.variants.length === 0) return null;
    return (
      p.variants.find((v) => v.id === pdpVariant) ||
      p.variants.find((v) => v.id === p.defaultVariant) ||
      p.variants[0]
    );
  }, [p.variants, p.defaultVariant, pdpVariant]);

  const activeVariantId = activeVariantObj?.id ?? null;
  const activePrice = activeVariantObj?.price ?? p.price;
  const activeStock = activeVariantObj ? activeVariantObj.stock : p.stock;
  const activeImage = activeVariantObj?.image || p.image;

  const pairs = useMemo(() => {
    const i = products.indexOf(p);
    return [...products.slice(i + 1), ...products.slice(0, i)]
      .filter((x) => !p.family || x.family !== p.family)
      .slice(0, 3);
  }, [p, products]);

  const share = async () => {
    const url = `${location.origin}${location.pathname}#p/${p.slug}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${p.name} ${p.variant} on DealDrip`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      /* share sheet dismissed */
    }
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${p.name} ${p.variant}`}
      className="fixed inset-0 z-50 overflow-hidden"
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', stiffness: 240, damping: 34, mass: 0.9 }}
    >
      <div
        ref={scroller}
        data-lenis-prevent
        className="h-full overflow-y-auto overscroll-contain transition-colors duration-700"
        style={{ background: p.theme.bg, color: p.theme.fg }}
      >
        <div className="lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(440px,1fr)]">
          <div
            className="sticky top-0 h-[60svh] lg:h-[100svh]"
            data-cursor="drag"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-[44%] -translate-y-1/2 select-none overflow-hidden whitespace-nowrap text-center font-display text-[30vw] leading-none lg:text-[15vw]"
              style={{ color: p.theme.deep }}
            >
              {p.name.split(' ')[0]}
            </div>
            <StageCanvas
              eager
              overlay
              className="absolute inset-0"
              camera={{ position: [0, 0.9, 7.6], fov: 30 }}
              fallback={
                <img
                  src={activeImage}
                  alt=""
                  className="absolute inset-[12%] h-[76%] w-[76%] object-contain"
                />
              }
            >
              <ViewerScene
                product={p}
                variantId={activeVariantId}
                showPins={pins}
                pins={pinEls}
              />
            </StageCanvas>
            {pins && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {p.hotspots.map((h, i) => {
                  const on = active === h.id;
                  return (
                    <div
                      key={`${p.slug}-${h.id}`}
                      ref={(el) => {
                        pinEls.current.set(h.id, el);
                      }}
                      className="absolute left-0 top-0 opacity-0 transition-opacity duration-300 will-change-transform"
                      style={{ zIndex: on ? 2 : 1 }}
                    >
                      <div className="relative -translate-x-1/2 -translate-y-1/2">
                        <button
                          onClick={() => setActive(on ? null : h.id)}
                          className="relative grid size-7 place-items-center rounded-full bg-ink font-mono text-[11px] font-semibold text-volt shadow-lg ring-2 ring-paper/80"
                          aria-label={`${h.label}: ${h.text}`}
                          aria-expanded={on}
                        >
                          {!on && (
                            <span className="absolute inset-0 animate-ping-soft rounded-full bg-ink/50" />
                          )}
                          <span className="relative">{i + 1}</span>
                        </button>
                        <AnimatePresence>
                          {on && (
                            <motion.div
                              initial={{ opacity: 0, y: -6, scale: 0.96 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: -6, scale: 0.96 }}
                              transition={{ duration: 0.2 }}
                              className="absolute left-1/2 top-9 w-[210px] -translate-x-1/2 rounded-2xl bg-ink p-3 text-left text-bone shadow-2xl"
                            >
                              <div className="label text-volt">{h.label}</div>
                              <p className="mt-1 text-[13px] leading-snug text-bone/80">
                                {h.text}
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-10 flex items-center justify-center gap-2 lg:bottom-8">
              <span
                className="label inline-flex items-center gap-2 rounded-full px-3 py-2 backdrop-blur-md"
                style={{
                  background: `color-mix(in oklab, ${p.theme.bg} 70%, transparent)`,
                }}
              >
                <Rotate3d className="size-4" /> Drag to rotate
              </span>
              {p.hotspots.length > 0 && (
                <button
                  onClick={() => setPins((v) => !v)}
                  className="label pointer-events-auto rounded-full px-3 py-2 ring-1 ring-current/25 backdrop-blur-md"
                  aria-pressed={pins}
                >
                  {pins ? 'Hide' : 'Show'} features
                </button>
              )}
            </div>
          </div>

          <div className="relative z-10 -mt-7 rounded-t-[30px] bg-bone text-ink lg:mt-0 lg:rounded-none">
            <div className="mx-auto max-w-[620px] px-5 pb-36 pt-6 lg:px-10 lg:pb-16 lg:pt-28">
              <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-ink/15 lg:hidden" />
              <div className="label flex items-center justify-between gap-3 text-ink/60">
                <span>
                  {CATEGORY_NAME[p.category]} · {p.kind}
                </span>
                <Stars
                  rating={p.rating}
                  count={p.reviews}
                  className="font-sans text-[12px] normal-case tracking-normal text-ink"
                />
              </div>
              <h1 className="mt-3 text-[11.5vw] leading-[0.9] sm:text-[52px] lg:text-[58px]">
                <span className="font-display">{p.name}</span>{' '}
                <span className="font-serif italic tracking-normal">
                  {p.variant}
                </span>
              </h1>
              <p className="mt-2 font-serif text-[22px] italic text-ink/70">
                {p.tagline}
              </p>
              <div className="mt-5">
                <Price
                  product={p}
                  priceOverride={activePrice}
                  size="lg"
                  invert
                />
                <p className="label mt-2 text-ink/50">
                  Inclusive of all taxes · COD, eSewa & NPS OnePG
                </p>
              </div>

              {p.variants && p.variants.length > 1 && (
                <div className="mt-7">
                  <div className="label text-ink/60">
                    Finish:{' '}
                    <span className="text-ink">
                      {activeVariantObj?.name}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {p.variants.map((v) => {
                      const on = v.id === activeVariantId;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setPdpVariant(v.id)}
                          aria-pressed={on}
                          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-semibold transition ${
                            on
                              ? 'bg-ink text-bone ring-2 ring-ink'
                              : 'bg-paper text-ink ring-1 ring-ink/15 hover:ring-ink/45'
                          }`}
                        >
                          <span
                            className="size-3.5 rounded-full ring-1 ring-ink/20"
                            style={{ backgroundColor: v.color }}
                          />
                          <span>{v.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {family.length > 1 && p.family && (
                <div className="mt-7">
                  <div className="label text-ink/60">
                    {familyLabel[p.family]}:{' '}
                    <span className="text-ink">{p.variant}</span>
                  </div>
                  <div
                    className="mt-3 grid gap-2"
                    style={{
                      gridTemplateColumns: `repeat(${family.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {family.map((f) => {
                      const on = f.slug === p.slug;
                      return (
                        <button
                          key={f.slug}
                          onClick={() => !on && open(f.slug)}
                          className={`relative overflow-hidden rounded-[18px] p-2 text-left transition ${
                            on
                              ? 'ring-2 ring-ink'
                              : 'ring-1 ring-ink/10 hover:ring-ink/40'
                          }`}
                          aria-pressed={on}
                        >
                          <span
                            className="block aspect-[4/3] rounded-[12px]"
                            style={{ background: f.theme.bg }}
                          >
                            <img
                              src={f.image}
                              alt=""
                              className="h-full w-full object-contain p-1.5"
                            />
                          </span>
                          <span className="mt-2 block truncate px-1 text-[13px] font-semibold">
                            {f.variant}
                          </span>
                          <span className="block px-1 font-mono text-[12px] text-ink/60">
                            {money(f.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="mt-7">
                <div className="label flex justify-between text-ink/60">
                  <span className={activeStock <= 6 ? 'text-ember' : ''}>
                    {activeStock <= 0
                      ? 'Out of stock'
                      : activeStock <= 6
                        ? `Only ${activeStock} left · dispatches in 24h`
                        : 'In stock · dispatches in 24h'}
                  </span>
                  <span>{activeStock} units</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10">
                  <motion.div
                    className={`h-full origin-left rounded-full ${
                      activeStock <= 6 ? 'bg-ember' : 'bg-ink'
                    }`}
                    initial={{ scaleX: 0 }}
                    animate={{
                      scaleX: Math.min(1, Math.max(0.04, activeStock / 50)),
                    }}
                    transition={{ duration: 1.2, ease: EASE }}
                  />
                </div>
              </div>

              <div className="mt-6 hidden gap-2 lg:flex">
                <Qty
                  value={qty}
                  max={Math.max(1, Math.min(99, activeStock || 99))}
                  onChange={setQty}
                />
                <AddButton
                  product={p}
                  qty={qty}
                  variantId={activeVariantId}
                  price={activePrice}
                  disabled={activeStock <= 0}
                />
              </div>

              <div className="mt-6 flex items-center gap-3 rounded-[20px] bg-paper p-4 ring-1 ring-ink/5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-volt">
                  <Truck className="size-[18px]" />
                </span>
                <div className="text-[14px] leading-snug">
                  <div className="font-semibold">
                    Kathmandu Valley by {deliveryDate(2)}
                  </div>
                  <div className="text-ink/60">
                    {activePrice >= FREE_SHIPPING
                      ? 'Qualifies for free delivery · 2–5 days outside valley'
                      : `Free delivery over ${money(FREE_SHIPPING)} · 7-day replacement`}
                  </div>
                </div>
              </div>

              <p className="mt-8 text-[16px] leading-relaxed text-ink/80">
                {p.description}
              </p>
              <ul className="mt-6 space-y-3">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-[15px]">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-ink text-volt">
                      <Check className="size-3" strokeWidth={3} />
                    </span>
                    {f}
                  </li>
                ))}
              </ul>

              <div className="mt-8 divide-y divide-ink/10 border-y border-ink/10">
                <Accordion title="Specs" defaultOpen>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[14px]">
                    {p.specs.map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt className="label pt-0.5 text-ink/50">{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                </Accordion>
                <Accordion title="In the box">
                  <ul className="space-y-1 text-[14px] text-ink/80">
                    {p.inBox.map((x) => (
                      <li key={x}>— {x}</li>
                    ))}
                  </ul>
                </Accordion>
                <Accordion title="Nepal delivery & warranty">
                  <p className="text-[14px] leading-relaxed text-ink/80">
                    We ship across all 7 provinces in Nepal (1–2 business days
                    inside Kathmandu Valley, 2–5 business days outside valley).
                    Pay via Cash on Delivery, eSewa, or NPS OnePG. All items
                    include our 7-day defect replacement guarantee.
                  </p>
                </Accordion>
              </div>

              <div className="mt-10">
                <div className="label text-ink/60">Pairs well with</div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {pairs.map((x) => (
                    <button
                      key={x.slug}
                      onClick={() => open(x.slug)}
                      className="group text-left"
                    >
                      <span
                        className="block aspect-square overflow-hidden rounded-[16px]"
                        style={{ background: x.theme.bg }}
                      >
                        <img
                          src={x.image}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-contain p-2 transition duration-500 group-hover:scale-105"
                        />
                      </span>
                      <span className="mt-2 block truncate text-[13px] font-semibold">
                        {x.name}
                      </span>
                      <span className="block font-mono text-[12px] text-ink/60">
                        {money(x.price)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between p-3 lg:p-5">
        <button
          onClick={close}
          autoFocus
          className="pointer-events-auto grid size-11 place-items-center rounded-full bg-paper/85 text-ink shadow-lg ring-1 ring-ink/5 backdrop-blur-xl transition active:scale-90"
          aria-label="Close product"
        >
          <X className="size-5" />
        </button>
        <div className="pointer-events-auto flex gap-2">
          <button
            onClick={share}
            className="relative grid size-11 place-items-center rounded-full bg-paper/85 text-ink shadow-lg ring-1 ring-ink/5 backdrop-blur-xl transition active:scale-90"
            aria-label="Share product"
          >
            {copied ? (
              <Check className="size-5" />
            ) : (
              <Share2 className="size-[18px]" />
            )}
          </button>
          <button
            onClick={() => toggleWish(p.slug)}
            className="grid size-11 place-items-center rounded-full bg-paper/85 text-ink shadow-lg ring-1 ring-ink/5 backdrop-blur-xl transition active:scale-90"
            aria-label={
              wished ? 'Remove from wishlist' : 'Save to wishlist'
            }
            aria-pressed={wished}
          >
            <Heart
              className={`size-[18px] ${
                wished ? 'fill-ember text-ember' : ''
              }`}
            />
          </button>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bone via-bone/90 to-transparent px-3 pb-safe pt-6 lg:hidden">
        <div className="flex gap-2">
          <Qty
            value={qty}
            max={Math.max(1, Math.min(99, activeStock || 99))}
            onChange={setQty}
          />
          <AddButton
            product={p}
            qty={qty}
            variantId={activeVariantId}
            price={activePrice}
            disabled={activeStock <= 0}
          />
        </div>
      </div>
    </motion.div>
  );
}

function Accordion({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details className="group py-1" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 transition duration-300 group-open:rotate-180" />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}

