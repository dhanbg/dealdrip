'use client';

import {
  useMemo,
  useRef,
  useState,
  type PointerEvent as RPointerEvent,
} from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import { Heart, Plus } from 'lucide-react';
import {
  categories,
  discount,
  type Category,
  type Product,
} from '@/data/products';
import { useShop } from '@/store/shop';
import { money } from '@/lib/format';
import { EASE, SectionLabel } from './ui';

type Sort = 'featured' | 'low' | 'high';

export function Catalog() {
  const products = useShop((s) => s.products);
  const filter = useShop((s) => s.filter);
  const setFilter = useShop((s) => s.setFilter);
  const [sort, setSort] = useState<Sort>('featured');

  const list = useMemo(() => {
    const l = products.filter(
      (p) => filter === 'all' || p.category === filter,
    );
    if (sort === 'low') return [...l].sort((a, b) => a.price - b.price);
    if (sort === 'high') return [...l].sort((a, b) => b.price - a.price);
    return l;
  }, [products, filter, sort]);

  const chips: { id: Category | 'all'; name: string; count: number }[] = [
    { id: 'all', name: 'All', count: products.length },
    ...categories.map((c) => ({
      id: c.id,
      name: c.name,
      count: products.filter((p) => p.category === c.id).length,
    })),
  ];

  return (
    <section
      id="shop"
      className="bg-bone px-3 pb-20 pt-6 lg:px-8 lg:pb-32 lg:pt-10"
      aria-label="All products"
    >
      <div id="collection" className="mx-auto max-w-[1440px]">
        <div className="px-2">
          <SectionLabel index="02">The drop</SectionLabel>
          <div className="mt-5 flex items-end justify-between gap-4">
            <h2 className="text-[13.5vw] leading-[0.86] lg:text-[clamp(72px,7.4vw,128px)]">
              <span className="font-display">All drops</span>
              <sup className="ml-1 align-top font-mono text-[0.22em] font-medium tracking-normal tabular-nums">
                ({String(list.length).padStart(2, '0')})
              </sup>
            </h2>
          </div>
        </div>

        <div className="sticky top-[58px] z-20 -mx-3 mt-5 flex items-center gap-2 overflow-x-auto bg-bone/85 px-5 py-2 backdrop-blur-xl no-scrollbar lg:static lg:mx-0 lg:mt-10 lg:bg-transparent lg:px-2 lg:backdrop-blur-none">
          {chips.map((c) => {
            const active = filter === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setFilter(c.id)}
                className={`relative shrink-0 rounded-full px-4 py-2.5 text-[13px] font-semibold transition-colors ${
                  active
                    ? 'text-bone'
                    : 'bg-paper/80 text-ink ring-1 ring-ink/10 backdrop-blur-md hover:ring-ink/30'
                }`}
                aria-pressed={active}
              >
                {active && (
                  <motion.span
                    layoutId="chip"
                    className="absolute inset-0 rounded-full bg-ink"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative">
                  {c.name}{' '}
                  <span className="font-mono text-[11px] opacity-60">
                    {c.count}
                  </span>
                </span>
              </button>
            );
          })}
          <label className="ml-auto flex shrink-0 items-center gap-2 rounded-full bg-paper/80 py-1 pl-4 pr-1 text-[13px] font-semibold ring-1 ring-ink/10 backdrop-blur-md">
            <span className="label text-ink/50">Sort</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="h-8 cursor-pointer rounded-full bg-transparent pr-2 font-semibold outline-none"
              aria-label="Sort products"
            >
              <option value="featured">Featured</option>
              <option value="low">Price: low to high</option>
              <option value="high">Price: high to low</option>
            </select>
          </label>
        </div>

        <motion.div
          layout
          className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3 lg:mt-6 lg:grid-cols-4 lg:gap-3"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {list.map((p, i) => (
              <ProductCard key={p.slug} product={p} index={i} />
            ))}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}

export function ProductCard({
  product: p,
  index,
}: {
  product: Product;
  index: number;
}) {
  const open = useShop((s) => s.openProduct);
  const add = useShop((s) => s.add);
  const toggleWish = useShop((s) => s.toggleWish);
  const wished = useShop((s) => s.wishlist.includes(p.slug));
  const img = useRef<HTMLImageElement>(null);

  // Pointer-driven 3D tilt on hover-capable devices.
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [10, -10]), {
    stiffness: 220,
    damping: 20,
  });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-14, 14]), {
    stiffness: 220,
    damping: 20,
  });
  const onMove = (e: RPointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const pct = discount(p);
  const outOfStock = p.stock <= 0;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.25 } }}
      transition={{ duration: 0.8, ease: EASE, delay: (index % 4) * 0.06 }}
      className="group relative flex flex-col overflow-hidden rounded-[22px] lg:rounded-[28px]"
      style={{ background: p.theme.bg, color: p.theme.fg }}
    >
      <div className="relative">
        <button
          onClick={() => open(p.slug)}
          onPointerMove={onMove}
          onPointerLeave={onLeave}
          className="relative block aspect-[4/5] w-full [perspective:900px]"
          aria-label={`${p.name} ${p.variant}, ${money(p.price)}. View details`}
        >
          <span className="absolute left-3 top-3 z-10 flex flex-col items-start gap-1">
            {pct > 0 && (
              <span className="rounded-full bg-ink px-2 py-1 font-mono text-[10px] font-semibold leading-none text-volt">
                -{pct}%
              </span>
            )}
            {p.badge && !p.badge.startsWith('-') && (
              <span
                className="label rounded-full px-2 py-1 leading-none"
                style={{ background: p.theme.fg, color: p.theme.bg }}
              >
                {p.badge}
              </span>
            )}
          </span>
          <motion.img
            ref={img}
            src={p.image}
            alt=""
            loading="lazy"
            draggable={false}
            className="absolute inset-[9%] h-[82%] w-[82%] object-contain drop-shadow-[0_20px_24px_rgba(0,0,0,0.22)] transition-transform duration-700 ease-drip group-hover:scale-[1.06]"
            style={{ rotateX: rx, rotateY: ry }}
          />
          <span className="label absolute bottom-4 left-3 opacity-0 transition duration-500 group-hover:opacity-70 lg:left-5">
            View in 3D
          </span>
        </button>
        <button
          onClick={() => toggleWish(p.slug)}
          className="absolute right-3 top-3 z-10 grid size-9 place-items-center rounded-full bg-current/10 backdrop-blur-sm transition active:scale-90"
          aria-label={
            wished
              ? `Remove ${p.name} from wishlist`
              : `Save ${p.name} to wishlist`
          }
          aria-pressed={wished}
        >
          <motion.span
            key={String(wished)}
            initial={{ scale: wished ? 0.4 : 1 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 12 }}
          >
            <Heart className={`size-4 ${wished ? 'fill-current' : ''}`} />
          </motion.span>
        </button>
        <button
          disabled={outOfStock}
          onClick={(e) => add(p.slug, 1, img.current ?? e.currentTarget)}
          className="absolute bottom-1 right-3 z-10 grid size-10 place-items-center rounded-full shadow-[0_10px_24px_-10px_rgba(0,0,0,0.5)] transition duration-300 ease-drip hover:rotate-90 active:scale-90 disabled:opacity-40 lg:bottom-2 lg:right-5 lg:size-12"
          style={{ background: p.theme.fg, color: p.theme.bg }}
          aria-label={`Add ${p.name} ${p.variant} to bag`}
        >
          <Plus className="size-5" />
        </button>
      </div>
      <div className="min-w-0 px-3 pb-3.5 lg:px-5 lg:pb-5">
        <div className="flex items-center justify-between gap-2">
          <div className="label truncate opacity-60">{p.variant}</div>
          {p.variants && p.variants.length > 1 && (
            <div className="flex shrink-0 items-center gap-1" aria-hidden>
              {p.variants.slice(0, 4).map((v) => (
                <span
                  key={v.id}
                  className="size-2.5 rounded-full ring-1 ring-current/30"
                  style={{ backgroundColor: v.color }}
                />
              ))}
              {p.variants.length > 4 && (
                <span className="font-mono text-[9px] opacity-60">
                  +{p.variants.length - 4}
                </span>
              )}
            </div>
          )}
        </div>
        <h3 className="mt-1 truncate text-[15px] font-[750] leading-tight tracking-tight [font-stretch:104%] lg:text-[18px]">
          {p.name}
        </h3>
        <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
          <span className="text-[15px] font-[800] tabular-nums lg:text-[17px]">
            {money(p.price)}
          </span>
          {p.compareAt > p.price && (
            <s className="text-[11px] tabular-nums opacity-50">
              {money(p.compareAt)}
            </s>
          )}
        </div>
      </div>
    </motion.article>
  );
}
