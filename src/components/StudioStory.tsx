'use client';

import { useRef } from 'react';
import {
  motion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { ArrowRight, Plus } from 'lucide-react';
import { findProduct, productBySlug } from '@/data/products';
import { useShop } from '@/store/shop';
import { StageCanvas } from '@/three/StageCanvas';
import { StudioScene } from '@/three/StudioScene';
import { Price, Roll, SectionLabel } from './ui';

const STEPS = [
  {
    from: 0.19,
    to: 0.36,
    n: '01',
    title: 'Halos that have your back.',
    text: 'Twist the gain and the ring shifts from green to amber, so you nail your levels without staring at a meter.',
  },
  {
    from: 0.44,
    to: 0.59,
    n: '02',
    title: 'Air, on demand.',
    text: 'Flip on Air for presence and Harmonic Drive. Instant studio sheen on vocals and acoustic guitar.',
  },
  {
    from: 0.67,
    to: 0.81,
    n: '03',
    title: 'Turn it up.',
    text: 'A big monitor dial, an independent headphone level and 24-bit / 192kHz converters behind them.',
  },
];

function useWindow(
  progress: MotionValue<number>,
  from: number,
  to: number,
  fade = 0.035,
) {
  const pts: [number, number, number][] = [];
  if (from - fade > 0) pts.push([0, 0, 40], [from - fade, 0, 40]);
  pts.push([Math.max(0, from), 1, 0], [Math.min(1, to), 1, 0]);
  if (to + fade < 1) pts.push([to + fade, 0, -40], [1, 0, -40]);
  const input = pts.map((p) => p[0]);
  const opacity = useTransform(
    progress,
    input,
    pts.map((p) => p[1]),
  );
  const y = useTransform(
    progress,
    input,
    pts.map((p) => p[2]),
  );
  const pointerEvents = useTransform(opacity, (v) =>
    v > 0.6 ? 'auto' : 'none',
  );
  return { opacity, y, pointerEvents };
}

function Step({
  progress,
  step,
}: {
  progress: MotionValue<number>;
  step: (typeof STEPS)[number];
}) {
  const style = useWindow(progress, step.from, step.to);
  return (
    <motion.div
      style={style}
      className="absolute inset-x-0 bottom-0 px-5 pb-10 lg:inset-y-0 lg:left-0 lg:right-auto lg:flex lg:w-[44%] lg:flex-col lg:justify-center lg:px-10 lg:pb-0"
    >
      <div className="label mb-3 flex items-center gap-3 text-ink/60">
        <span className="grid size-7 place-items-center rounded-full bg-ink font-mono text-[10px] text-bone">
          {step.n}
        </span>
        Scarlett Solo · 4th Gen
      </div>
      <h3 className="font-display text-[11vw] leading-[0.9] lg:text-[clamp(52px,4.6vw,80px)]">
        {step.title}
      </h3>
      <p className="mt-4 max-w-[36ch] text-[15px] leading-relaxed text-ink/70 lg:text-[17px]">
        {step.text}
      </p>
    </motion.div>
  );
}

export function StudioStory() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start start', 'end end'],
  });
  const products = useShop((s) => s.products);
  const product =
    findProduct(products, 'scarlett-solo-4th-gen') ??
    productBySlug['scarlett-solo-4th-gen'];
  const add = useShop((s) => s.add);
  const open = useShop((s) => s.openProduct);
  const addRef = useRef<HTMLButtonElement>(null);

  const intro = useWindow(scrollYProgress, -0.2, 0.11, 0.035);
  const outro = useWindow(scrollYProgress, 0.89, 1.2, 0.035);
  const rail = useTransform(scrollYProgress, [0, 0.15, 0.88, 1], [0, 0, 1, 1]);

  return (
    <section
      ref={ref}
      id="studio"
      className="relative h-[460vh] bg-[#e8e3da]"
      aria-label="Scarlett Solo 4th Gen feature story"
    >
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_38%,#fbf8f2_0%,rgba(232,227,218,0)_100%)] lg:bg-[radial-gradient(40%_55%_at_67%_50%,#fbf8f2_0%,rgba(232,227,218,0)_100%)]" />
        <StageCanvas
          className="absolute inset-0"
          camera={{ position: [0, 0, 7.5], fov: 28 }}
        >
          <StudioScene product={product} progress={scrollYProgress} />
        </StageCanvas>

        <div className="pointer-events-none absolute inset-0 mx-auto max-w-[1440px]">
          <div className="absolute left-5 right-5 top-[76px] flex items-center justify-between lg:left-10 lg:right-10 lg:top-[104px]">
            <SectionLabel index="03">Featured drop</SectionLabel>
            <span className="label hidden text-ink/50 sm:inline">
              Scroll to explore
            </span>
          </div>

          <motion.div
            style={intro}
            className="absolute inset-x-0 bottom-0 px-5 pb-10 lg:inset-y-0 lg:left-0 lg:right-auto lg:flex lg:w-[46%] lg:flex-col lg:justify-center lg:px-10 lg:pb-0"
          >
            <h2 className="text-[16vw] leading-[0.84] lg:text-[clamp(72px,7vw,124px)]">
              <span className="font-display block">Studio</span>
              <span className="block font-serif italic tracking-[-0.02em]">
                in a box.
              </span>
            </h2>
            <p className="mt-4 max-w-[34ch] text-[15px] leading-relaxed text-ink/70 lg:text-[17px]">
              The Scarlett Solo 4th Gen. One cable, one mic, one guitar, zero
              excuses.
            </p>
          </motion.div>

          {STEPS.map((s) => (
            <Step key={s.n} progress={scrollYProgress} step={s} />
          ))}

          <motion.div
            style={outro}
            className="absolute inset-x-0 bottom-0 px-5 pb-10 lg:inset-y-0 lg:left-0 lg:right-auto lg:flex lg:w-[44%] lg:flex-col lg:justify-center lg:px-10 lg:pb-0"
          >
            <div className="rounded-[26px] bg-paper/85 p-5 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.35)] ring-1 ring-ink/5 backdrop-blur-xl lg:p-7">
              <div className="label text-ink/60">Scarlett Solo · 4th Gen</div>
              <div className="mt-3">
                <Price product={product} size="lg" invert />
              </div>
              <div className="mt-5 flex gap-2">
                <button
                  ref={addRef}
                  onClick={() => add(product.slug, 1, addRef.current)}
                  className="group inline-flex h-12 flex-1 items-center justify-between rounded-full bg-ink pl-5 pr-1.5 text-[14px] font-semibold text-bone active:scale-[0.98]"
                >
                  <Roll>Add to bag</Roll>
                  <span className="grid size-9 place-items-center rounded-full bg-volt text-ink">
                    <Plus className="size-4" />
                  </span>
                </button>
                <button
                  onClick={() => open('scarlett-solo-3rd-gen')}
                  className="group inline-flex h-12 items-center gap-2 rounded-full px-4 text-[14px] font-semibold ring-1 ring-ink/20 hover:ring-ink/50"
                >
                  <Roll>3rd Gen</Roll>
                  <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          </motion.div>

          <div className="absolute right-5 top-1/2 hidden h-40 w-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-ink/10 lg:right-10 lg:block">
            <motion.div
              className="h-full w-full origin-top rounded-full bg-ink"
              style={{ scaleY: rail }}
            />
          </div>
          <div className="absolute inset-x-5 top-[108px] h-[3px] overflow-hidden rounded-full bg-ink/10 lg:hidden">
            <motion.div
              className="h-full w-full origin-left rounded-full bg-ink"
              style={{ scaleX: rail }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

