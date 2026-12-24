'use client';

import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Lock,
  RotateCcw,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import { categories } from '@/data/products';
import { authClient } from '@/lib/auth-client';
import { useShop } from '@/store/shop';
import { scrollToId } from '@/lib/scroll';
import { EASE, Logo, SectionLabel, Sparkle } from './ui';
import { VelocityMarquee } from './Marquee';

const REVIEWS = [
  {
    name: 'Aarav S.',
    where: 'Kathmandu',
    product: 'Scarlett Solo 4th Gen',
    rating: 5,
    text: 'Delivered to Patan next afternoon. Recorded clean acoustic guitar & vocals the same night—the gain halos make setting levels effortless.',
  },
  {
    name: 'Rohan K.',
    where: 'Pokhara',
    product: 'TF200 Keyboard',
    rating: 5,
    text: 'For Rs. 1,000 including the matching mouse, this combo punches way above its price. Keys feel crisp and the RGB underglow looks awesome.',
  },
  {
    name: 'Priya T.',
    where: 'Lalitpur',
    product: 'F26 Magnetic Cooler',
    rating: 5,
    text: 'Snaps right onto my phone and completely stops frame drops during ranked PUBG sessions. Cold plate chills in seconds.',
  },
  {
    name: 'Bikash M.',
    where: 'Biratnagar',
    product: '3-in-1 Cable · Premium',
    rating: 5,
    text: 'Paid via eSewa and got it in 3 days. One retractable reel for USB-C, Lightning and Micro-USB ended all my desk clutter.',
  },
  {
    name: 'Nisha G.',
    where: 'Butwal',
    product: 'Dawn Speaker',
    rating: 5,
    text: 'Wireless charging pad on top plus a dimmable LED clock on the bedside table—easily the cleanest Rs. 3,000 upgrade in my room.',
  },
  {
    name: 'Sujan R.',
    where: 'Chitwan',
    product: 'Fold Bottle 600 ml',
    rating: 5,
    text: 'Zero leaks in my backpack on hikes and treks, then squishes flat when empty. Cash on Delivery made ordering super easy.',
  },
];

const PERKS = [
  {
    icon: Truck,
    title: 'Nepal-wide delivery',
    body: '1–2 days inside Kathmandu Valley, 2–5 days across all 7 provinces.',
  },
  {
    icon: RotateCcw,
    title: '7-day defect replacement',
    body: 'Inspect on arrival or notify us within 7 days for an instant swap.',
  },
  {
    icon: ShieldCheck,
    title: 'Up to 1-year warranty',
    body: 'Authentic hardware warranty on audio interfaces, keyboards & coolers.',
  },
  {
    icon: Lock,
    title: 'eSewa, NPS & COD',
    body: 'Pay securely online with eSewa / OnePG or Cash on Delivery at your door.',
  },
];

export function Reviews() {
  return (
    <section
      className="bg-bone px-3 pb-16 pt-20 lg:px-8 lg:pb-24 lg:pt-32"
      aria-label="Customer reviews"
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="px-2 lg:flex lg:items-end lg:justify-between">
          <div>
            <SectionLabel index="06">Word of mouth</SectionLabel>
            <h2 className="mt-5 text-[13vw] leading-[0.86] lg:text-[clamp(72px,7vw,124px)]">
              <span className="font-display block">4.8 stars,</span>
              <span className="block font-serif italic tracking-[-0.02em]">
                zero hype.
              </span>
            </h2>
          </div>
          <div className="mt-4 flex items-center gap-2 lg:mb-3">
            <div className="flex text-ink">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} className="size-4 fill-current" strokeWidth={0} />
              ))}
            </div>
            <span className="label text-mute">Across Nepal · verified drops</span>
          </div>
        </div>

        <div className="mt-10 flex snap-x snap-mandatory gap-2 overflow-x-auto pb-2 no-scrollbar lg:mt-14 lg:grid lg:grid-cols-3 lg:gap-3 lg:overflow-visible">
          {REVIEWS.map((r, i) => (
            <motion.figure
              key={r.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.8, ease: EASE, delay: (i % 3) * 0.08 }}
              className="flex w-[80vw] max-w-[360px] shrink-0 snap-center flex-col justify-between rounded-[26px] bg-paper p-6 ring-1 ring-ink/5 lg:w-auto lg:max-w-none"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="label text-mute">{r.product}</span>
                  <span className="inline-flex text-ink">
                    {Array.from({ length: r.rating }).map((_, j) => (
                      <Star
                        key={j}
                        className="size-3.5 fill-current"
                        strokeWidth={0}
                      />
                    ))}
                  </span>
                </div>
                <blockquote className="mt-4 text-[16px] leading-relaxed">
                  “{r.text}”
                </blockquote>
              </div>
              <figcaption className="label mt-6 text-mute">
                {r.name} — {r.where}
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Perks() {
  return (
    <section
      className="bg-bone px-3 pb-20 lg:px-8 lg:pb-28"
      aria-label="Store promises"
    >
      <div className="mx-auto grid max-w-[1440px] gap-2 sm:grid-cols-2 lg:grid-cols-4 lg:gap-3">
        {PERKS.map((p, i) => (
          <motion.div
            key={p.title}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.8, ease: EASE, delay: i * 0.07 }}
            className="rounded-[24px] bg-bone-2 p-6"
          >
            <span className="grid size-11 place-items-center rounded-full bg-ink text-volt">
              <p.icon className="size-5" />
            </span>
            <h3 className="mt-5 text-[18px] font-bold [font-stretch:108%]">
              {p.title}
            </h3>
            <p className="mt-1.5 text-[14px] leading-relaxed text-mute">
              {p.body}
            </p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

export function Newsletter() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setDone(true);
  };

  return (
    <section
      className="overflow-hidden bg-volt text-ink"
      aria-label="Drop notifications"
    >
      <VelocityMarquee
        speed={2.4}
        className="border-b border-ink/15 py-3.5"
      >
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="flex items-center gap-6 pr-6 font-display text-[22px] lg:text-[28px]"
          >
            New drops across Nepal{' '}
            <Sparkle className="size-4" /> Free delivery over Rs. 2,000{' '}
            <Sparkle className="size-4" />
          </span>
        ))}
      </VelocityMarquee>
      <div className="mx-auto max-w-[1440px] px-5 py-16 lg:grid lg:grid-cols-2 lg:items-end lg:gap-10 lg:px-10 lg:py-24">
        <h2 className="text-[14vw] leading-[0.86] lg:text-[clamp(72px,7vw,124px)]">
          <span className="font-display block">First dibs</span>
          <span className="block font-serif italic tracking-[-0.02em]">
            on every drop.
          </span>
        </h2>
        <div className="mt-8 lg:mt-0">
          <AnimatePresence mode="wait" initial={false}>
            {done ? (
              <motion.div
                key="done"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3 rounded-full bg-ink p-2 pr-6 text-bone"
                role="status"
              >
                <span className="grid size-10 place-items-center rounded-full bg-volt text-ink">
                  <Check className="size-5" />
                </span>
                <span className="text-[15px] font-semibold">
                  You’re on the list. Watch your inbox for our next drop.
                </span>
              </motion.div>
            ) : (
              <motion.form
                key="form"
                onSubmit={submit}
                exit={{ opacity: 0, y: -12 }}
                className="flex items-center gap-2 rounded-full bg-paper p-1.5 pl-5 ring-1 ring-ink/10"
              >
                <label htmlFor="nl-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="nl-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@email.com"
                  className="h-11 min-w-0 flex-1 bg-transparent text-[16px] outline-none"
                />
                <button className="group inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-semibold text-bone">
                  Notify me{' '}
                  <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                </button>
              </motion.form>
            )}
          </AnimatePresence>
          <p className="label mt-3 text-ink/60">
            One email per drop. No spam, unsubscribe anytime.
          </p>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  const setFilter = useShop((s) => s.setFilter);
  const openAuth = useShop((s) => s.openAuth);
  const openCart = useShop((s) => s.openCart);
  const setAccountMenu = useShop((s) => s.setAccountMenu);
  const setMenu = useShop((s) => s.setMenu);
  const { data: session } = authClient.useSession();
  return (
    <footer className="overflow-hidden bg-ink text-bone">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-5 pb-8 pt-16 lg:grid-cols-4 lg:px-10 lg:pt-24">
        <div className="lg:col-span-2">
          <span className="text-[26px] [--logo-shine:#0f0f10]">
            <Logo />
          </span>
          <p className="mt-4 max-w-[38ch] text-[15px] leading-relaxed text-bone/60">
            Curated audio, gaming, and everyday tech drops in Nepal. Explore
            every object in interactive 3D with Cash on Delivery, eSewa, and NPS
            OnePG across all 7 provinces.
          </p>
        </div>
        <div>
          <div className="label text-bone/40">Shop</div>
          <ul className="mt-4 space-y-2.5 text-[15px]">
            {categories.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => {
                    setFilter(c.id);
                    scrollToId('shop');
                  }}
                  className="hover:text-volt"
                >
                  {c.name}
                </button>
              </li>
            ))}
            <li>
              <button
                onClick={() => scrollToId('deal')}
                className="hover:text-volt"
              >
                Deal of the day
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => openCart('bag')}
                className="hover:text-volt"
              >
                Shopping bag
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  if (!session?.user) {
                    openAuth('login');
                  } else if (typeof window !== 'undefined' && window.innerWidth < 640) {
                    setMenu(true);
                  } else {
                    setAccountMenu(true);
                  }
                }}
                className="hover:text-volt"
              >
                My account
              </button>
            </li>
          </ul>
        </div>
        <div>
          <div className="label text-bone/40">Nepal Support</div>
          <ul className="mt-4 space-y-2.5 text-[15px] text-bone/80">
            <li>Kathmandu Valley: 1–2 days</li>
            <li>Outside Valley: 2–5 days</li>
            <li>7-day defect replacement</li>
            <li>
              <a
                href="mailto:dealdrip.store.np@gmail.com"
                className="underline decoration-bone/30 underline-offset-4 hover:text-volt"
              >
                dealdrip.store.np@gmail.com
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="mx-auto flex max-w-[1440px] flex-wrap gap-2 px-5 lg:px-10">
        {['eSewa', 'NPS / OnePG', 'Cash on Delivery', 'ConnectIPS'].map((m) => (
          <span
            key={m}
            className="label rounded-full px-3 py-2 ring-1 ring-bone/15"
          >
            {m}
          </span>
        ))}
      </div>
      <div
        aria-hidden
        className="mt-10 select-none whitespace-nowrap px-2 pb-[0.12em] text-center font-sans text-[20vw] font-[900] lowercase leading-[0.86] tracking-[-0.06em] text-bone [font-stretch:125%] lg:mt-16"
      >
        dealdrip
      </div>
      <div className="label mx-auto flex max-w-[1440px] flex-wrap justify-between gap-2 px-5 pb-safe pt-4 text-bone/40 lg:px-10">
        <span>
          © {new Date().getFullYear()} Deal Drip Nepal. All prices in NPR (Rs.).
        </span>
        <span>Serving all 7 provinces · Bagmati to Sudurpashchim</span>
      </div>
    </footer>
  );
}

