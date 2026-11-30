'use client';

import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { findProduct } from '@/data/products';
import { useShop, type Flight } from '@/store/shop';

export function Toasts() {
  const products = useShop((s) => s.products);
  const toasts = useShop((s) => s.toasts);
  const dismiss = useShop((s) => s.dismissToast);
  const openCart = useShop((s) => s.openCart);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-[64px] z-[60] flex flex-col items-center gap-2 px-3 lg:bottom-6 lg:left-auto lg:right-6 lg:top-auto lg:items-end lg:px-0"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const p = findProduct(products, t.slug);
          if (!p) return null;
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: -16,
                scale: 0.96,
                transition: { duration: 0.2 },
              }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className="pointer-events-auto flex w-full max-w-[400px] items-center gap-3 rounded-[22px] bg-ink p-2 pr-2 text-bone shadow-[0_20px_50px_-15px_rgba(0,0,0,0.5)]"
            >
              <span
                className="size-12 shrink-0 rounded-[14px]"
                style={{ background: p.theme.bg }}
              >
                <img
                  src={t.image || p.image}
                  alt=""
                  className="h-full w-full object-contain p-1"
                />
              </span>
              <div className="min-w-0 flex-1">
                <div className="label text-volt">
                  Added to bag{t.qty > 1 ? ` · ×${t.qty}` : ''}
                </div>
                <div className="truncate text-[14px] font-semibold">
                  {p.name}{' '}
                  <span className="text-bone/50">
                    {t.variantName || p.variant}
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  dismiss(t.id);
                  openCart();
                }}
                className="h-10 shrink-0 rounded-full bg-bone px-4 text-[13px] font-semibold text-ink"
              >
                View bag
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

/** Product thumbnails that arc from the "add" button into the bag. */
export function Flyers() {
  const flights = useShop((s) => s.flights);
  const land = useShop((s) => s.landFlight);
  return (
    <>
      {flights.map((f) => (
        <FlightImage key={f.id} flight={f} onDone={() => land(f.id)} />
      ))}
    </>
  );
}

function FlightImage({
  flight,
  onDone,
}: {
  flight: Flight;
  onDone: () => void;
}) {
  const path = useMemo(() => {
    const size = Math.max(56, Math.min(flight.from.w, flight.from.h, 150));
    const target = document
      .getElementById('bag-button')
      ?.getBoundingClientRect();
    const tx = target
      ? target.left + target.width - 22
      : window.innerWidth - 40;
    const ty = target ? target.top + target.height / 2 : 30;
    const x0 = flight.from.x + flight.from.w / 2 - size / 2;
    const y0 = flight.from.y + flight.from.h / 2 - size / 2;
    const x1 = tx - size / 2;
    const y1 = ty - size / 2;
    return {
      size,
      xs: [x0, (x0 + x1) / 2, x1],
      ys: [y0, Math.min(y0, y1) - 140, y1],
    };
  }, [flight]);

  return (
    <motion.img
      src={flight.image}
      alt=""
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[70] object-contain drop-shadow-xl"
      style={{ width: path.size, height: path.size }}
      initial={{
        x: path.xs[0],
        y: path.ys[0],
        scale: 1,
        rotate: 0,
        opacity: 1,
      }}
      animate={{
        x: path.xs,
        y: path.ys,
        scale: [1, 0.7, 0.12],
        rotate: [0, -16, -40],
        opacity: [1, 1, 0.4],
      }}
      transition={{
        duration: 0.8,
        ease: [0.45, 0, 0.6, 1],
        times: [0, 0.45, 1],
      }}
      onAnimationComplete={onDone}
    />
  );
}

