'use client';

import Lenis from 'lenis';

let lenis: Lenis | null = null;
let locks = 0;

export function initSmoothScroll() {
  if (lenis || typeof window === 'undefined') return lenis;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  lenis = new Lenis({ autoRaf: true, lerp: 0.11 });
  return lenis;
}

export function destroySmoothScroll() {
  lenis?.destroy();
  lenis = null;
  locks = 0;
  if (typeof document !== 'undefined') {
    document.documentElement.style.overflow = '';
  }
}

export function scrollToId(id: string, offset = -56) {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset, duration: 1.4 });
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: 'smooth' });
}

/** Reference-counted page scroll lock for overlays. */
export function lockScroll() {
  locks++;
  if (locks > 1) return;
  lenis?.stop();
  document.documentElement.style.overflow = 'hidden';
}

export function unlockScroll() {
  locks = Math.max(0, locks - 1);
  if (locks > 0) return;
  lenis?.start();
  document.documentElement.style.overflow = '';
}

