'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { Menu, Shield, ShoppingBag, User } from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import { useShop } from '@/store/shop';
import { selectCartTotalCount, useCartStore } from '@/store/useCartStore';
import { scrollToId } from '@/lib/scroll';
import { Logo } from './ui';
import { UserAvatar } from './UserAvatar';

const NAV = [
  { id: 'shop', label: 'Shop all' },
  { id: 'studio', label: 'Studio' },
  { id: 'night', label: 'Night shift' },
  { id: 'deal', label: 'Deal of the day' },
];

export function Header() {
  const isHydrated = useCartStore((s) => s.isHydrated);
  const rawCount = useCartStore(selectCartTotalCount);
  const count = isHydrated ? rawCount : 0;
  const bump = useShop((s) => s.bump);
  const openCart = useShop((s) => s.openCart);
  const setMenu = useShop((s) => s.setMenu);
  const openAuth = useShop((s) => s.openAuth);

  const { data: session } = authClient.useSession();
  const isAdmin =
    (session?.user as { role?: string } | undefined)?.role === 'admin';
  const firstName = session?.user?.name?.split(' ')[0];

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-3 pt-3 lg:px-8 lg:pt-5">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            scrollToId('top', 0);
          }}
          className="pointer-events-auto inline-flex h-11 items-center rounded-full bg-paper/80 px-4 text-[21px] text-ink shadow-[0_8px_30px_-12px_rgba(0,0,0,0.25)] ring-1 ring-ink/5 backdrop-blur-xl"
          aria-label="DealDrip home"
        >
          <Logo />
        </a>

        <nav
          className="pointer-events-auto hidden h-11 items-center gap-1 rounded-full bg-paper/80 p-1 text-ink shadow-[0_8px_30px_-12px_rgba(0,0,0,0.25)] ring-1 ring-ink/5 backdrop-blur-xl lg:flex"
          aria-label="Primary"
        >
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => scrollToId(n.id)}
              className="label rounded-full px-4 py-[11px] transition hover:bg-ink hover:text-bone"
            >
              {n.label}
            </button>
          ))}
        </nav>

        <div className="pointer-events-auto flex items-center gap-2">
          {isAdmin && (
            <Link
              href="/admin"
              className="hidden h-11 items-center gap-1.5 rounded-full bg-paper/80 px-3.5 text-ink shadow-[0_8px_30px_-12px_rgba(0,0,0,0.25)] ring-1 ring-ink/5 backdrop-blur-xl transition hover:bg-ink hover:text-volt sm:inline-flex"
              aria-label="Admin Dashboard"
            >
              <Shield className="size-4" strokeWidth={2.2} />
              <span className="label">Admin</span>
            </Link>
          )}

          {session?.user ? (
            <Link
              href="/account"
              className="hidden h-11 items-center gap-2 rounded-full bg-paper/80 pl-1.5 pr-3.5 text-ink shadow-[0_8px_30px_-12px_rgba(0,0,0,0.25)] ring-1 ring-ink/5 backdrop-blur-xl transition hover:bg-ink hover:text-bone sm:inline-flex"
              aria-label="Customer account"
            >
              <UserAvatar
                src={session.user.image}
                name={session.user.name}
                email={session.user.email}
                size={30}
              />
              <span className="label max-w-[84px] truncate">
                {firstName || 'Account'}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="hidden h-11 items-center gap-1.5 rounded-full bg-paper/80 px-3.5 text-ink shadow-[0_8px_30px_-12px_rgba(0,0,0,0.25)] ring-1 ring-ink/5 backdrop-blur-xl transition hover:bg-ink hover:text-bone sm:inline-flex"
              aria-label="Sign in"
            >
              <User className="size-4" strokeWidth={2.2} />
              <span className="label">Sign in</span>
            </button>
          )}

          <button
            id="bag-button"
            onClick={() => openCart()}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink pl-4 pr-1.5 text-[14px] font-semibold text-bone shadow-[0_8px_30px_-12px_rgba(0,0,0,0.45)] transition active:scale-95"
            aria-label={`Open bag, ${count} item${count === 1 ? '' : 's'}`}
          >
            <ShoppingBag className="size-[17px]" strokeWidth={2.2} />
            <span className="hidden sm:inline">Bag</span>
            <motion.span
              key={bump}
              initial={{ scale: bump ? 1.6 : 1 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 14 }}
              className="grid h-8 min-w-8 place-items-center rounded-full bg-volt px-2 font-mono text-[12px] font-semibold text-ink"
            >
              {count}
            </motion.span>
          </button>

          <button
            onClick={() => setMenu(true)}
            className="grid size-11 place-items-center rounded-full bg-paper/80 text-ink shadow-[0_8px_30px_-12px_rgba(0,0,0,0.25)] ring-1 ring-ink/5 backdrop-blur-xl transition active:scale-95 lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
