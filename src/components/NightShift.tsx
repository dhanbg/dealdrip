'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useInView, useScroll } from 'motion/react';
import { ArrowUpRight, Plus } from 'lucide-react';
import { findProduct, productBySlug } from '@/data/products';
import { useShop } from '@/store/shop';
import { money } from '@/lib/format';
import { StageCanvas } from '@/three/StageCanvas';
import {
  KeyboardScene,
  type GlowMode,
  type KeyboardHandle,
} from '@/three/KeyboardScene';
import { EASE, Price, SectionLabel } from './ui';

const MODES: { id: GlowMode; label: string }[] = [
  { id: 'wave', label: 'Wave' },
  { id: 'spectrum', label: 'Spectrum' },
  { id: 'pulse', label: 'Pulse' },
];

const PUNCT: Record<string, string> = {
  Space: ' ',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backquote: '`',
  NumpadDivide: '/',
  NumpadMultiply: '*',
  NumpadSubtract: '-',
  NumpadAdd: '+',
  NumpadDecimal: '.',
};

function charFor(code: string) {
  if (code.startsWith('Key') && code.length === 4) return code.slice(3).toLowerCase();
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad') && code.length === 7) return code.slice(6);
  return PUNCT[code] ?? '';
}

export function NightShift() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start start', 'end end'],
  });
  const [mode, setMode] = useState<GlowMode>('wave');
  const modeRef = useRef<GlowMode>(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const handle = useRef<KeyboardHandle | null>(null);
  const [typed, setTyped] = useState('');
  const [count, setCount] = useState(0);
  const inView = useInView(ref, { amount: 0.3 });
  const products = useShop((s) => s.products);
  const keyboard =
    findProduct(products, 'tf200-rgb-keyboard') ??
    productBySlug['tf200-rgb-keyboard'];
  const add = useShop((s) => s.add);
  const open = useShop((s) => s.openProduct);
  const addRef = useRef<HTMLButtonElement>(null);

  const record = useCallback((code: string, key?: string) => {
    setCount((c) => c + 1);
    setTyped((t) => {
      if (code === 'Backspace') return t.slice(0, -1);
      if (code === 'Enter' || code === 'NumpadEnter' || code === 'Escape')
        return '';
      const ch = key && key.length === 1 ? key : charFor(code);
      return ch ? (t + ch).slice(-26) : t;
    });
  }, []);

  useEffect(() => {
    if (!inView) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.repeat) return;
      if (
        (e.target as HTMLElement)?.closest?.(
          'input, textarea, select, [role="dialog"]',
        )
      ) {
        return;
      }
      if (handle.current?.press(e.code)) {
        record(e.code, e.key);
        if (e.code === 'Space') e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inView, record]);

  return (
    <>
      <section
        ref={ref}
        id="night"
        className="relative h-[270vh] bg-[#08080b] text-bone"
        aria-label="TF200 keyboard, interactive"
      >
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(50%_40%_at_20%_60%,rgba(124,92,255,0.28),transparent_70%),radial-gradient(45%_35%_at_85%_45%,rgba(40,210,255,0.18),transparent_70%)]" />
          <StageCanvas
            className="absolute inset-0"
            camera={{ position: [0, 0.35, 6.4], fov: 30 }}
          >
            <KeyboardScene
              progress={scrollYProgress}
              modeRef={modeRef}
              handleRef={handle}
              onTap={(code) => record(code)}
            />
          </StageCanvas>

          <div className="pointer-events-none relative mx-auto flex h-full max-w-[1440px] flex-col px-5 pb-5 pt-[76px] lg:px-10 lg:pb-8 lg:pt-[104px]">
            <SectionLabel index="04" className="text-bone/70">
              Night shift
            </SectionLabel>
            <h2 className="mt-4 text-[14vw] leading-[0.86] lg:text-[clamp(72px,7vw,124px)]">
              <span className="font-display block">Play</span>
              <span className="block font-serif italic tracking-[-0.02em] text-[#b9a8ff]">
                after dark.
              </span>
            </h2>
            <div
              className="mt-4 flex items-center gap-2 font-mono text-[13px] text-volt lg:text-[15px]"
              aria-live="polite"
            >
              <span className="text-bone/40">&gt;</span>
              <span className="whitespace-pre">
                {typed || (
                  <span className="text-bone/40">
                    <span className="lg:hidden">tap the keys</span>
                    <span className="hidden lg:inline">
                      type on your keyboard
                    </span>
                  </span>
                )}
              </span>
              <motion.span
                className="inline-block h-[1.1em] w-[0.55em] bg-volt"
                animate={{ opacity: [1, 0, 1] }}
                transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              />
            </div>

            <div className="mt-auto flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="pointer-events-auto flex items-center gap-1 self-start rounded-full bg-bone/[0.07] p-1 ring-1 ring-bone/10 backdrop-blur-md">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    className="relative rounded-full px-4 py-2 text-[13px] font-semibold"
                    aria-pressed={mode === m.id}
                  >
                    {mode === m.id && (
                      <motion.span
                        layoutId="glow-mode"
                        className="absolute inset-0 rounded-full bg-bone"
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 32,
                        }}
                      />
                    )}
                    <span
                      className={`relative ${
                        mode === m.id ? 'text-ink' : 'text-bone/70'
                      }`}
                    >
                      {m.label}
                    </span>
                  </button>
                ))}
              </div>
              <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-[22px] bg-bone/[0.07] p-2 pl-4 ring-1 ring-bone/10 backdrop-blur-md lg:min-w-[420px]">
                <button
                  onClick={() => open(keyboard.slug)}
                  className="min-w-0 text-left"
                >
                  <div className="label text-bone/50">
                    Keystrokes{' '}
                    <span className="tabular-nums text-volt">
                      {String(count).padStart(4, '0')}
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="truncate text-[15px] font-bold [font-stretch:108%]">
                      {keyboard.name}
                    </span>
                    <span className="text-[15px] font-[800] tabular-nums">
                      {money(keyboard.price)}
                    </span>
                    {keyboard.compareAt > keyboard.price && (
                      <s className="text-[11px] text-bone/40">
                        {money(keyboard.compareAt)}
                      </s>
                    )}
                  </div>
                </button>
                <button
                  ref={addRef}
                  onClick={() => add(keyboard.slug, 1, addRef.current)}
                  className="grid size-11 shrink-0 place-items-center rounded-full bg-volt text-ink transition active:scale-90"
                  aria-label="Add TF200 Keyboard to bag"
                >
                  <Plus className="size-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      <Coolers />
    </>
  );
}

const COOLERS = [
  { slug: 'f26-magnetic-cooler', temp: '-3', note: 'Magnetic snap-on' },
  { slug: 'f25-clamp-cooler', temp: '-8', note: 'Spring clamp, RGB' },
  { slug: 'f18-clamp-cooler', temp: '-2', note: 'Compact + quiet' },
];

function Coolers() {
  const products = useShop((s) => s.products);
  const add = useShop((s) => s.add);
  const open = useShop((s) => s.openProduct);

  return (
    <section
      className="bg-[#08080b] pb-20 pt-6 text-bone lg:pb-32"
      aria-label="Phone coolers"
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="flex items-end justify-between gap-4 px-5 lg:px-10">
          <h2 className="text-[12vw] leading-[0.88] lg:text-[clamp(64px,6vw,104px)]">
            <span className="font-display block">Stay</span>
            <span className="block font-serif italic tracking-[-0.02em] text-[#8fe8ff]">
              frosty.
            </span>
          </h2>
          <p className="mb-2 hidden max-w-[30ch] text-[15px] text-bone/60 md:block">
            Semiconductor phone coolers that keep frame rates steady through
            long ranked sessions.
          </p>
        </div>
        <div className="mt-8 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 no-scrollbar lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-10">
          {COOLERS.map((c, i) => {
            const p =
              findProduct(products, c.slug) ?? productBySlug[c.slug];
            return (
              <motion.article
                key={c.slug}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.9, ease: EASE, delay: i * 0.08 }}
                className="group relative w-[80vw] max-w-[380px] shrink-0 snap-center overflow-hidden rounded-[28px] bg-[#131318] ring-1 ring-bone/10 lg:w-auto lg:max-w-none"
              >
                <button
                  onClick={() => open(p.slug)}
                  className="relative block aspect-square w-full"
                  aria-label={`View ${p.name}`}
                >
                  <span
                    className="absolute left-1/2 top-1/2 size-[62%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60 blur-[60px] transition duration-700 group-hover:opacity-90"
                    style={{ background: p.theme.bg }}
                  />
                  <img
                    src={p.image}
                    alt=""
                    loading="lazy"
                    className="relative mx-auto h-full w-[74%] object-contain drop-shadow-[0_30px_40px_rgba(0,0,0,0.6)] transition duration-700 ease-drip group-hover:-translate-y-2 group-hover:rotate-[-3deg]"
                  />
                  <span className="absolute left-4 top-4 text-left">
                    <span className="label block text-bone/50">Plate temp</span>
                    <span className="font-display text-[44px] leading-none tabular-nums text-[#8fe8ff]">
                      {c.temp}
                      <span className="align-top text-[0.5em]">°C</span>
                    </span>
                  </span>
                  <ArrowUpRight className="absolute right-4 top-4 size-5 text-bone/50 transition group-hover:rotate-45 group-hover:text-bone" />
                </button>
                <div className="flex items-end justify-between gap-3 p-4 pt-0">
                  <div>
                    <div className="label text-bone/50">{c.note}</div>
                    <h3 className="mt-1 text-[18px] font-bold [font-stretch:108%]">
                      {p.name}
                    </h3>
                    <div className="mt-2">
                      <Price product={p} size="sm" />
                    </div>
                  </div>
                  <button
                    onClick={(e) => add(p.slug, 1, e.currentTarget)}
                    className="grid size-11 shrink-0 place-items-center rounded-full bg-bone text-ink transition hover:bg-volt active:scale-90"
                    aria-label={`Add ${p.name} to bag`}
                  >
                    <Plus className="size-5" />
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

