'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as RPointerEvent,
} from 'react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Plus } from 'lucide-react';
import { products as fallbackProducts } from '@/data/products';
import { useShop } from '@/store/shop';
import { pad } from '@/lib/format';
import { useIsDesktop } from '@/lib/hooks';
import { StageCanvas } from '@/three/StageCanvas';
import { HeroScene } from '@/three/HeroScene';
import type { SpinControl } from '@/three/Model';
import { EASE, Price, Roll, Stars } from './ui';

const CATEGORY_NAME = {
  sound: 'Sound',
  play: 'Play',
  everyday: 'Everyday',
};

export function Hero({
  onReady,
  revealed,
}: {
  onReady: () => void;
  revealed: boolean;
}) {
  const storeProducts = useShop((s) => s.products);
  const products = storeProducts.length > 0 ? storeProducts : fallbackProducts;
  const [index, setIndex] = useState(0);
  const [touched, setTouched] = useState(false);
  const n = products.length;
  const safeIndex = index % n;
  const p = products[safeIndex];
  const spin = useRef<SpinControl>({ pending: 0, active: false });
  const section = useRef<HTMLElement>(null);
  const inView = useInView(section, { amount: 0.4 });
  const add = useShop((s) => s.add);
  const openProduct = useShop((s) => s.openProduct);
  const addRef = useRef<HTMLButtonElement>(null);
  const desktop = useIsDesktop();

  const go = useCallback(
    (d: number) => {
      setTouched(true);
      setIndex((i) => (i + d + n) % n);
    },
    [n],
  );

  useEffect(() => {
    if (!inView) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        (e.target as HTMLElement)?.closest('input, textarea, [role="dialog"]')
      ) {
        return;
      }
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inView, go]);

  const drag = useRef({ id: -1, x: 0, moved: 0, t: 0 });
  const onDown = (e: RPointerEvent) => {
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      moved: 0,
      t: performance.now(),
    };
    spin.current.active = true;
  };
  const onMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    d.x = e.clientX;
    d.moved += dx;
    spin.current.pending += dx;
  };
  const onUp = (e: RPointerEvent, cancelled = false) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    d.id = -1;
    spin.current.active = false;
    if (cancelled) return;
    const dt = performance.now() - d.t;
    const v = d.moved / Math.max(dt, 1);
    if (
      Math.abs(d.moved) > 90 ||
      (Math.abs(d.moved) > 36 && Math.abs(v) > 0.55)
    ) {
      go(d.moved < 0 ? 1 : -1);
    } else if (Math.abs(d.moved) < 6 && dt < 350) {
      openProduct(p.slug);
    }
    if (Math.abs(d.moved) > 6) setTouched(true);
  };

  const fg = p.theme.fg;
  const origin = desktop ? '66% 48%' : '50% 44%';

  return (
    <section
      ref={section}
      id="top"
      aria-label="Featured drops"
      className="relative h-[100svh] min-h-[620px] overflow-hidden transition-colors duration-700 lg:min-h-[720px]"
      style={{ color: fg, backgroundColor: p.theme.bg }}
    >
      {/* Colour wash: each product floods in as a circle from the product. */}
      <AnimatePresence initial={false}>
        <motion.div
          key={p.slug}
          aria-hidden
          className="absolute inset-0"
          style={{ backgroundColor: p.theme.bg }}
          initial={{ clipPath: `circle(0% at ${origin})` }}
          animate={{ clipPath: `circle(150% at ${origin})` }}
          exit={{ opacity: 1, transition: { duration: 1 } }}
          transition={{ duration: 1, ease: EASE }}
        />
      </AnimatePresence>

      {/* Oversized name marquee behind the product. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-[44%] -translate-y-1/2 select-none overflow-hidden lg:top-[47%]"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={p.slug}
            initial={{ y: '70%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '-70%', opacity: 0 }}
            transition={{ duration: 0.9, ease: EASE }}
          >
            <div
              className="flex w-max animate-marquee whitespace-nowrap font-display text-[38vw] leading-[0.8] lg:text-[21vw]"
              style={{
                color: p.theme.deep,
                ['--marquee-duration' as string]: '46s',
              }}
            >
              {[0, 1].map((k) => (
                <span key={k} className="pr-[0.25em]">
                  {p.name}&nbsp;·&nbsp;{p.name}&nbsp;·&nbsp;
                </span>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <StageCanvas
        eager
        className="absolute inset-0"
        camera={{ position: [0, 0.55, 7.2], fov: 30 }}
        fallback={<HeroFallback image={p.image} onReady={onReady} />}
      >
        <HeroScene
          products={products}
          index={safeIndex}
          spinRef={spin}
          onFirstReady={onReady}
        />
      </StageCanvas>

      {/* Drag / swipe surface over the stage. */}
      <div
        className="absolute inset-x-0 top-[17%] bottom-[38%] cursor-grab touch-pan-y active:cursor-grabbing lg:top-[12%] lg:bottom-[16%] lg:left-[38%]"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={(e) => onUp(e)}
        onPointerCancel={(e) => onUp(e, true)}
        onPointerLeave={(e) => onUp(e, true)}
        role="presentation"
      />

      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-[1440px] flex-col px-5 pt-[68px] pb-5 lg:px-10 lg:pt-[96px] lg:pb-8">
        <div className="flex items-center justify-between">
          <span className="label inline-flex items-center gap-2">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping-soft rounded-full bg-current" />
              <span className="relative inline-flex size-2 rounded-full bg-current" />
            </span>
            Drop 07 — Nepal live
          </span>
          <span className="label tabular-nums">
            {pad(safeIndex + 1)} / {pad(n)}
          </span>
        </div>

        <motion.h1
          className="mt-4 max-w-[13ch] text-[34px] leading-[0.92] lg:mt-10 lg:text-[clamp(56px,5.6vw,92px)]"
          initial={{ opacity: 0, y: 24 }}
          animate={revealed ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: 1, ease: EASE, delay: 0.15 }}
        >
          <span className="font-display block">Gear with drip.</span>
          <span className="block font-serif text-[1.12em] italic leading-[0.95] tracking-[-0.01em]">
            Prices without.
          </span>
        </motion.h1>

        <div className="mt-auto lg:mb-auto lg:mt-10 lg:max-w-[440px]">
          <div className="label flex items-center justify-between gap-3 opacity-80">
            <span>
              {CATEGORY_NAME[p.category]} · {p.kind}
            </span>
            <Stars
              rating={p.rating}
              count={p.reviews}
              className="font-sans text-[12px] normal-case tracking-normal"
            />
          </div>

          <div className="mt-2 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={p.slug}
                initial={{ y: '105%' }}
                animate={{ y: 0 }}
                exit={{ y: '-105%' }}
                transition={{ duration: 0.45, ease: EASE }}
              >
                <h2 className="flex flex-wrap items-baseline gap-x-2 text-[30px] leading-[0.95] lg:text-[44px]">
                  <span className="font-display">{p.name}</span>
                  <span className="font-serif italic tracking-normal">
                    {p.variant}
                  </span>
                </h2>
              </motion.div>
            </AnimatePresence>
          </div>
          <p className="mt-2 hidden text-[15px] opacity-75 lg:block">
            {p.tagline}
          </p>

          <div className="pointer-events-auto mt-4 flex items-center justify-between gap-3">
            <Price product={p} size="md" invert={!p.theme.dark} />
            <div className="flex items-center gap-2">
              <button
                onClick={() => openProduct(p.slug)}
                className="grid size-12 place-items-center rounded-full ring-1 ring-current/30 transition hover:ring-current/70 active:scale-95"
                aria-label={`View ${p.name} ${p.variant}`}
              >
                <ArrowUpRight className="size-5" />
              </button>
              <button
                ref={addRef}
                onClick={() => add(p.slug, 1, addRef.current)}
                className="group inline-flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-full pl-5 pr-2 text-[14px] font-semibold transition active:scale-95"
                style={{ background: fg, color: p.theme.bg }}
              >
                <Roll>Add to bag</Roll>
                <span
                  className="grid size-8 place-items-center rounded-full"
                  style={{ background: p.theme.bg, color: fg }}
                >
                  <Plus className="size-4" />
                </span>
              </button>
            </div>
          </div>

          <div className="pointer-events-auto mt-5 flex items-center gap-3">
            <button
              onClick={() => go(-1)}
              className="grid size-9 shrink-0 place-items-center rounded-full ring-1 ring-current/25 transition hover:ring-current/60 active:scale-90"
              aria-label="Previous product"
            >
              <ArrowLeft className="size-4" />
            </button>
            <div className="flex h-9 flex-1 items-center gap-1">
              {products.map((x, i) => (
                <button
                  key={x.slug}
                  onClick={() => setIndex(i)}
                  className="group flex h-full flex-1 items-center"
                  aria-label={`Show ${x.name} ${x.variant}`}
                >
                  <span
                    className="h-[3px] w-full origin-left rounded-full bg-current transition-all duration-500"
                    style={{
                      opacity: i === safeIndex ? 1 : 0.22,
                      transform: `scaleY(${i === safeIndex ? 1.6 : 1})`,
                    }}
                  />
                </button>
              ))}
            </div>
            <button
              onClick={() => go(1)}
              className="grid size-9 shrink-0 place-items-center rounded-full ring-1 ring-current/25 transition hover:ring-current/60 active:scale-90"
              aria-label="Next product"
            >
              <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {!touched && revealed && (
          <motion.div
            className="label pointer-events-none absolute left-1/2 top-[62%] z-10 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-2 ring-1 ring-current/15 backdrop-blur-md lg:left-[66%] lg:top-[80%] [@media(max-height:700px)]:hidden"
            style={{
              background: `color-mix(in oklab, ${p.theme.bg} 70%, transparent)`,
            }}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 1.6 } }}
            exit={{ opacity: 0 }}
          >
            <span className="lg:hidden">Swipe to browse · tap to explore</span>
            <span className="hidden lg:inline">
              Drag to spin · ← → to browse
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function HeroFallback({
  image,
  onReady,
}: {
  image: string;
  onReady: () => void;
}) {
  useEffect(onReady, [onReady]);
  return (
    <div className="absolute inset-0 grid place-items-center pb-[30%] lg:pb-0 lg:pl-[30%]">
      <img
        src={image}
        alt=""
        className="w-[70%] max-w-[520px] drop-shadow-2xl"
      />
    </div>
  );
}

