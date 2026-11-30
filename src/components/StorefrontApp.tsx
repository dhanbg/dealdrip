'use client';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import type { Product } from '@/data/products';
import { bindHistory, useShop } from '@/store/shop';
import { destroySmoothScroll, initSmoothScroll } from '@/lib/scroll';
import { useScrollLock } from '@/lib/hooks';
import { Loader } from '@/components/Loader';
import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { VelocityMarquee } from '@/components/Marquee';
import { Vibes } from '@/components/Vibes';
import { Catalog } from '@/components/Catalog';
import { StudioStory } from '@/components/StudioStory';
import { NightShift } from '@/components/NightShift';
import { Deal } from '@/components/Deal';
import { Footer, Newsletter, Perks, Reviews } from '@/components/Outro';
import { ProductSheet } from '@/components/ProductSheet';
import { CartDrawer } from '@/components/CartDrawer';
import { MenuOverlay } from '@/components/Menu';
import { Flyers, Toasts } from '@/components/Feedback';
import { Sparkle } from '@/components/ui';

const PROMISES = [
  'Nepal-wide delivery',
  'eSewa · NPS · COD',
  '7-day defect replacement',
  'Up to 1-year warranty',
  'Dispatches in 24h',
];

export function StorefrontApp({
  initialProducts,
}: {
  initialProducts: Product[];
}) {
  const [ready, setReady] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const markReady = useCallback(() => setReady(true), []);

  useLayoutEffect(() => {
    if (initialProducts && initialProducts.length > 0) {
      useShop.getState().setProducts(initialProducts);
    }
  }, [initialProducts]);

  useEffect(() => {
    initSmoothScroll();
    const unbind = bindHistory();
    // Never hold the intro hostage to a slow network or missing WebGL.
    const t = setTimeout(() => setReady(true), 9000);
    return () => {
      clearTimeout(t);
      unbind();
      destroySmoothScroll();
    };
  }, []);

  useScrollLock(!revealed);

  return (
    <MotionConfig reducedMotion="user">
      <Loader ready={ready} onDone={() => setRevealed(true)} />
      <Header />
      <main>
        <Hero onReady={markReady} revealed={revealed} />
        <div className="bg-ink py-4 text-volt">
          <VelocityMarquee speed={2.2}>
            {PROMISES.map((t) => (
              <span
                key={t}
                className="flex items-center gap-6 pr-6 font-display text-[26px] lg:text-[34px]"
              >
                {t}
                <Sparkle className="size-4" />
              </span>
            ))}
          </VelocityMarquee>
        </div>
        <Vibes />
        <Catalog />
        <StudioStory />
        <NightShift />
        <Deal />
        <Reviews />
        <Perks />
        <Newsletter />
      </main>
      <Footer />
      <ProductSheet />
      <CartDrawer />
      <MenuOverlay />
      <Toasts />
      <Flyers />
      <div className="grain" aria-hidden />
    </MotionConfig>
  );
}

