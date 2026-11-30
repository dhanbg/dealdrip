'use client';

import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { categories } from '@/data/products';
import { useShop } from '@/store/shop';
import { scrollToId } from '@/lib/scroll';
import { EASE, SectionLabel } from './ui';

const FAN = [
  { left: '30%', r: -14, s: 0.8, z: 1 },
  { left: '70%', r: 12, s: 0.8, z: 1 },
  { left: '50%', r: 0, s: 1, z: 2 },
];

export function Vibes() {
  const products = useShop((s) => s.products);
  const setFilter = useShop((s) => s.setFilter);

  return (
    <section
      id="vibes"
      className="bg-bone px-3 pb-16 pt-20 lg:px-8 lg:pb-28 lg:pt-32"
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="px-2 lg:flex lg:items-end lg:justify-between">
          <div>
            <SectionLabel index="01">Shop by vibe</SectionLabel>
            <h2 className="mt-5 text-[13.5vw] leading-[0.88] lg:text-[clamp(72px,7.4vw,128px)]">
              <span className="font-display block">Pick your</span>
              <span className="block font-serif italic tracking-[-0.02em]">
                flavour.
              </span>
            </h2>
          </div>
          <p className="mt-5 max-w-[34ch] text-[15px] text-mute lg:mb-3">
            {products.length} curated drops across three worlds. Every one of
            them in 3D, delivered across Nepal.
          </p>
        </div>

        <div className="mt-10 grid gap-2 lg:mt-14 lg:grid-cols-3 lg:gap-3">
          {categories.map((c, ci) => {
            const items = products.filter((p) => p.category === c.id);
            const cover = items.slice(0, 3);
            const dark = c.id === 'everyday';
            return (
              <motion.button
                key={c.id}
                onClick={() => {
                  setFilter(c.id);
                  scrollToId('shop');
                }}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.9, ease: EASE, delay: ci * 0.08 }}
                className="group relative flex h-[440px] flex-col overflow-hidden rounded-[28px] p-5 text-left lg:h-[560px] lg:p-7"
                style={{
                  background: c.color,
                  color: dark ? '#f4f1ea' : '#0f0f10',
                }}
              >
                <div className="flex items-start justify-between">
                  <span className="label opacity-70">
                    {String(ci + 1).padStart(2, '0')} / {c.blurb}
                    <br />
                    {String(items.length).padStart(2, '0')} items
                  </span>
                  <span className="grid size-11 place-items-center rounded-full bg-current/10 transition duration-500 ease-drip group-hover:rotate-45">
                    <ArrowUpRight className="size-5" />
                  </span>
                </div>
                <div className="relative mt-auto h-[62%]">
                  {cover.map((p, i) => {
                    const f = cover.length === 3 ? FAN[i] : FAN[[0, 2, 1][i]];
                    return (
                      <motion.img
                        key={p.slug}
                        src={p.image}
                        alt=""
                        loading="lazy"
                        className="absolute bottom-0 w-[62%] max-w-[300px] drop-shadow-[0_24px_30px_rgba(0,0,0,0.25)]"
                        style={{ zIndex: f.z, left: f.left, x: '-50%' }}
                        initial={{ rotate: 0, scale: f.s * 0.8, y: 30 }}
                        whileInView={{ rotate: f.r, scale: f.s, y: 0 }}
                        viewport={{ once: true, margin: '-80px' }}
                        transition={{
                          duration: 1.1,
                          ease: EASE,
                          delay: 0.15 + i * 0.07,
                        }}
                      />
                    );
                  })}
                </div>
                <span className="relative z-10 mt-4 block whitespace-nowrap font-display text-[12.5vw] leading-[0.8] lg:text-[clamp(48px,4.2vw,76px)]">
                  {c.name}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

