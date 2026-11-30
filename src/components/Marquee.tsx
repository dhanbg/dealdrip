'use client';

import { useRef, type ReactNode } from 'react';
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react';

const wrap = (min: number, max: number, v: number) => {
  const r = max - min;
  return ((((v - min) % r) + r) % r) + min;
};

/** Infinite ticker whose speed and skew react to scroll velocity. */
export function VelocityMarquee({
  children,
  speed = 2.5,
  className = '',
}: {
  children: ReactNode;
  speed?: number;
  className?: string;
}) {
  const base = useMotionValue(0);
  const { scrollY } = useScroll();
  const velocity = useSpring(useVelocity(scrollY), {
    damping: 50,
    stiffness: 380,
  });
  const factor = useTransform(velocity, [0, 1200], [0, 4], { clamp: false });
  const skew = useTransform(velocity, [-2400, 2400], [10, -10]);
  const x = useTransform(base, (v) => `${wrap(-50, 0, v)}%`);
  const dir = useRef(-1);

  useAnimationFrame((_, delta) => {
    const f = factor.get();
    if (f < 0) dir.current = 1;
    else if (f > 0) dir.current = -1;
    const move = dir.current * speed * (delta / 1000);
    base.set(base.get() + move + move * Math.abs(f));
  });

  return (
    <div className={`flex overflow-hidden whitespace-nowrap ${className}`}>
      <motion.div
        className="flex shrink-0 will-change-transform"
        style={{ x, skewX: skew }}
      >
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden>
          {children}
        </div>
      </motion.div>
    </div>
  );
}

