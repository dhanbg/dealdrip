'use client';

import { useRef } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Plus } from 'lucide-react';
import { discount, findProduct, productBySlug } from '@/data/products';
import { useShop } from '@/store/shop';
import { useCountdown } from '@/lib/hooks';
import { pad } from '@/lib/format';
import { Price, Roll, SectionLabel } from './ui';

function Badge() {
  return (
    <svg viewBox="0 0 200 200" className="size-full animate-spin-slow" aria-hidden>
      <defs>
        <path
          id="deal-circle"
          d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0"
        />
      </defs>
      <circle cx="100" cy="100" r="99" fill="#0f0f10" />
      <text
        fill="#d6f65a"
        fontFamily="JetBrains Mono, monospace"
        fontSize="15"
        fontWeight="600"
        letterSpacing="3.2"
      >
        <textPath href="#deal-circle">
          DEAL OF THE DAY · ENDS AT MIDNIGHT ·{' '}
        </textPath>
      </text>
    </svg>
  );
}

export function Deal() {
  const products = useShop((s) => s.products);
  const p =
    findProduct(products, 'dawn-clock-speaker') ??
    productBySlug['dawn-clock-speaker'];
  const { h, m, s } = useCountdown();
  const add = useShop((st) => st.add);
  const open = useShop((st) => st.openProduct);
  const addRef = useRef<HTMLButtonElement>(null);
  const claimed = 0.68;

  return (
    <section
      id="deal"
      className="relative overflow-hidden bg-ember text-ink"
      aria-label="Deal of the day"
    >
      <div className="mx-auto grid max-w-[1440px] gap-8 px-5 pb-16 pt-20 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:px-10 lg:py-32">
        <div>
          <SectionLabel index="05">Deal of the day</SectionLabel>
          <h2 className="mt-5 text-[15vw] leading-[0.84] lg:text-[clamp(80px,8vw,140px)]">
            <span className="font-display block">Dawn</span>
            <span className="block font-serif italic tracking-[-0.02em]">
              {discount(p)}% off. Tick tock.
            </span>
          </h2>
          <p className="mt-4 max-w-[38ch] text-[15px] leading-relaxed text-ink/75 lg:text-[17px]">
            Speaker, wireless charger and LED clock in one. Today only, and yes,
            the clock on the front is counting down with you.
          </p>

          <div
            className="mt-8 flex items-stretch gap-2"
            role="timer"
            aria-label={`Deal ends in ${h} hours ${m} minutes`}
          >
            {[
              [h, 'Hours'],
              [m, 'Mins'],
              [s, 'Secs'],
            ].map(([v, l]) => (
              <div
                key={l as string}
                className="flex-1 rounded-[20px] bg-ink px-3 pb-3 pt-4 text-bone lg:max-w-[150px]"
              >
                <div className="font-display text-[15vw] leading-[0.8] tabular-nums lg:text-[76px]">
                  {pad(v as number)}
                </div>
                <div className="label mt-2 text-bone/50">{l}</div>
              </div>
            ))}
          </div>

          <div className="mt-6 lg:max-w-[470px]">
            <div className="label flex justify-between text-ink/70">
              <span>{Math.round(claimed * 100)}% claimed</span>
              <span>{p.stock} left at this price</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/15">
              <motion.div
                className="h-full origin-left rounded-full bg-ink"
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: claimed }}
                viewport={{ once: true }}
                transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Price product={p} size="lg" invert />
          </div>
          <div className="mt-5 flex gap-2 lg:max-w-[470px]">
            <button
              ref={addRef}
              onClick={() => add(p.slug, 1, addRef.current)}
              className="group inline-flex h-14 flex-1 items-center justify-between rounded-full bg-ink pl-6 pr-2 text-[15px] font-semibold text-bone active:scale-[0.98]"
            >
              <Roll>Claim the deal</Roll>
              <span className="grid size-10 place-items-center rounded-full bg-volt text-ink">
                <Plus className="size-5" />
              </span>
            </button>
            <button
              onClick={() => open(p.slug)}
              className="grid size-14 place-items-center rounded-full ring-1 ring-ink/30 transition hover:ring-ink active:scale-95"
              aria-label="View Dawn Speaker details"
            >
              <ArrowUpRight className="size-5" />
            </button>
          </div>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[640px]">
          <div className="absolute inset-[8%] rounded-full bg-[#ff7a50]" />
          <motion.button
            onClick={() => open(p.slug)}
            className="absolute inset-0 grid place-items-center"
            aria-label="View Dawn Speaker"
            animate={{ y: [0, -14, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <img
              src={p.image}
              alt="Dawn clock speaker with wireless charging pad"
              loading="lazy"
              className="w-[86%] drop-shadow-[0_40px_40px_rgba(80,20,0,0.35)]"
            />
          </motion.button>
          <div className="absolute -top-2 right-0 size-[30%] max-w-[170px] lg:right-4 lg:top-4">
            <Badge />
          </div>
        </div>
      </div>
    </section>
  );
}

