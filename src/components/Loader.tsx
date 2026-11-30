'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useProgress } from '@react-three/drei';
import { useShop } from '@/store/shop';
import { EASE, Logo } from './ui';

/**
 * Intro screen: counts up while the first 3D product loads, then lifts away
 * as a dripping curtain.
 */
export function Loader({
  ready,
  onDone,
}: {
  ready: boolean;
  onDone: () => void;
}) {
  const { progress } = useProgress();
  const productCount = useShop((s) => s.products.length);
  const [shown, setShown] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const target = useRef(0);
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    target.current = ready
      ? 100
      : Math.min(92, Math.max(progress * 0.92, target.current));
  }, [ready, progress]);

  useEffect(() => {
    if (leaving) return;
    if (startedAt.current === null) startedAt.current = performance.now();
    let raf = 0;
    const tick = () => {
      setShown((v) => {
        const elapsed = performance.now() - (startedAt.current ?? performance.now());
        const creep = ready ? 0 : Math.min(88, elapsed / 60);
        const goal = Math.max(target.current, creep);
        const next = v + (goal - v) * 0.08 + (goal > v ? 0.15 : 0);
        return Math.min(goal, next);
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, leaving]);

  useEffect(() => {
    if (ready && shown >= 99.5 && !leaving) {
      const t = setTimeout(() => setLeaving(true), 250);
      return () => clearTimeout(t);
    }
  }, [ready, shown, leaving]);

  const value = Math.round(shown);

  return (
    <AnimatePresence onExitComplete={onDone}>
      {!leaving && (
        <motion.div
          key="loader"
          className="fixed inset-0 z-[100] text-bone"
          exit={{ y: '-130%' }}
          transition={{ duration: 1.15, ease: [0.76, 0, 0.24, 1] }}
          aria-busy="true"
          aria-label="Loading"
        >
          <div className="absolute inset-0 bg-ink" />
          {/* Drips hanging off the curtain's edge. */}
          <svg
            className="absolute left-0 top-full h-[22vh] w-full text-ink"
            viewBox="0 0 100 20"
            preserveAspectRatio="none"
            aria-hidden
          >
            <path
              fill="currentColor"
              d="M0 0H100V3C97 3 96.5 4 96 7 95.4 10.5 93 10.5 92.5 7 92 4 91 3 88 3 84 3 83.5 5 83 11 82.6 16.5 79.4 16.5 79 11 78.6 5 78 3 74 3 70 3 69.6 4 69 6 68.3 8.6 66.2 8.6 65.6 6 65 4 64 3 60 3 55 3 54.5 5.5 54 12 53.6 18 50.4 18 50 12 49.6 5.5 49 3 45 3 41 3 40.4 4 40 7.5 39.5 11 37.3 11 36.8 7.5 36.4 4 35.5 3 32 3 27 3 26.5 5 26 9 25.5 13.5 22.5 13.5 22 9 21.5 5 21 3 17 3 13 3 12.5 4 12 6 11.4 8.5 9.4 8.5 8.8 6 8.2 4 7.5 3 4 3 1 3 0.5 3.5 0 3Z"
            />
          </svg>
          <div className="relative flex h-full flex-col justify-between p-5 lg:p-10">
            <div className="flex items-center justify-between">
              <span className="text-[22px] [--logo-shine:#0f0f10]">
                <Logo />
              </span>
              <span className="label text-bone/50">Nepal · Drop 07</span>
            </div>
            <div>
              <div className="label mb-3 text-bone/50">
                Warming up the studio lights
              </div>
              <div className="flex items-end justify-between gap-6">
                <motion.div
                  className="font-display text-[34vw] leading-[0.78] tabular-nums text-volt lg:text-[22vw]"
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, ease: EASE }}
                >
                  {String(value).padStart(2, '0')}
                </motion.div>
                <div className="label mb-2 text-right text-bone/50">
                  {productCount} drops
                  <br />
                  in 3D
                </div>
              </div>
              <div className="mt-5 h-[3px] w-full overflow-hidden rounded-full bg-bone/10">
                <div
                  className="h-full origin-left rounded-full bg-volt"
                  style={{ transform: `scaleX(${shown / 100})` }}
                />
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

