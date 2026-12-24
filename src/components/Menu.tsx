'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  LogOut,
  MapPin,
  Package,
  Shield,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { authClient, signOut } from '@/lib/auth-client';
import { toast } from 'sonner';
import { type Category } from '@/data/products';
import { useShop } from '@/store/shop';
import { scrollToId } from '@/lib/scroll';
import { useEscape, useScrollLock } from '@/lib/hooks';
import { EASE, Logo } from './ui';
import { UserAvatar } from './UserAvatar';

export function MenuOverlay() {
  const open = useShop((s) => s.menuOpen);
  const products = useShop((s) => s.products);
  const setMenu = useShop((s) => s.setMenu);
  const setFilter = useShop((s) => s.setFilter);
  const openAuth = useShop((s) => s.openAuth);
  const openCart = useShop((s) => s.openCart);
  const close = useCallback(() => setMenu(false), [setMenu]);
  useScrollLock(open);
  useEscape(open, close);

  const router = useRouter();
  const pathname = usePathname() || '/';
  const [accountExpanded, setAccountExpanded] = useState(false);
  const { data: session } = authClient.useSession();
  const isAdmin =
    (session?.user as { role?: string } | undefined)?.role === 'admin';

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.info('Signed out of Deal Drip.');
      setAccountExpanded(false);
      close();
      if (pathname.startsWith('/account') || pathname.startsWith('/admin')) {
        router.push('/');
      }
      router.refresh();
    } catch {
      toast.error('Failed to sign out.');
    }
  };

  const links: {
    label: string;
    target: string;
    filter?: Category | 'all';
    count?: number;
  }[] = [
    { label: 'Shop all', target: 'shop', filter: 'all', count: products.length },
    {
      label: 'Sound',
      target: 'shop',
      filter: 'sound',
      count: products.filter((p) => p.category === 'sound').length,
    },
    {
      label: 'Play',
      target: 'shop',
      filter: 'play',
      count: products.filter((p) => p.category === 'play').length,
    },
    {
      label: 'Everyday',
      target: 'shop',
      filter: 'everyday',
      count: products.filter((p) => p.category === 'everyday').length,
    },
    { label: 'Night shift', target: 'night' },
    { label: 'Today’s deal', target: 'deal' },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-ink text-bone"
          initial={{ clipPath: 'inset(0 0 100% 0 round 0 0 40px 40px)' }}
          animate={{ clipPath: 'inset(0 0 0% 0 round 0 0 0px 0px)' }}
          exit={{ clipPath: 'inset(0 0 100% 0 round 0 0 40px 40px)' }}
          transition={{ duration: 0.7, ease: EASE }}
        >
          <div className="flex items-center justify-between px-5 pt-5">
            <span className="text-[22px] [--logo-shine:#0f0f10]">
              <Logo />
            </span>
            <button
              onClick={close}
              className="grid size-11 place-items-center rounded-full bg-bone/10"
              aria-label="Close menu"
              autoFocus
            >
              <X className="size-5" />
            </button>
          </div>
          <nav className="mt-8 flex flex-1 flex-col px-5" aria-label="Menu">
            {links.map((l, i) => (
              <motion.button
                key={l.label}
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.18 + i * 0.05, duration: 0.6, ease: EASE }}
                onClick={() => {
                  if (l.filter) setFilter(l.filter);
                  close();
                  setTimeout(() => scrollToId(l.target), 380);
                }}
                className="group flex items-baseline justify-between border-b border-bone/10 py-3 text-left"
              >
                <span className="font-display text-[11vw] leading-[0.95] transition group-hover:text-volt sm:text-[56px]">
                  {l.label}
                </span>
                {l.count ? (
                  <span className="label tabular-nums text-bone/50">
                    {String(l.count).padStart(2, '0')}
                  </span>
                ) : (
                  <ArrowUpRight className="size-5 text-bone/50" />
                )}
              </motion.button>
            ))}

            <div className="mt-6 flex flex-col gap-3">
              {session?.user && accountExpanded && (
                <div className="flex flex-col gap-1 rounded-[22px] bg-bone/8 p-3 ring-1 ring-bone/12">
                  <div className="flex items-center gap-3 pb-2.5 border-b border-bone/10">
                    <UserAvatar
                      src={session.user.image}
                      name={session.user.name}
                      email={session.user.email}
                      size={40}
                      className="ring-bone/20"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-bold text-bone">
                        {session.user.name || 'Customer'}
                      </div>
                      <div className="truncate text-[12px] text-bone/60">
                        {session.user.email}
                      </div>
                    </div>
                  </div>
                  <Link
                    href="/account/orders"
                    onClick={() => {
                      setAccountExpanded(false);
                      close();
                    }}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[14px] font-medium text-bone transition hover:bg-bone/10"
                  >
                    <Package className="size-4 opacity-75" />
                    <span>My Orders</span>
                  </Link>
                  <Link
                    href="/account/addresses"
                    onClick={() => {
                      setAccountExpanded(false);
                      close();
                    }}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[14px] font-medium text-bone transition hover:bg-bone/10"
                  >
                    <MapPin className="size-4 opacity-75" />
                    <span>Saved Addresses</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[14px] font-semibold text-ember transition hover:bg-bone/10"
                  >
                    <LogOut className="size-4" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {session?.user ? (
                  <button
                    type="button"
                    onClick={() => setAccountExpanded((v) => !v)}
                    aria-expanded={accountExpanded}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-bone/10 pl-1.5 pr-4 text-[13px] font-semibold text-bone transition hover:bg-volt hover:text-ink"
                  >
                    <UserAvatar
                      src={session.user.image}
                      name={session.user.name}
                      email={session.user.email}
                      size={30}
                      className="ring-bone/20"
                    />
                    <span>
                      {session.user.name?.split(' ')[0] || 'Account'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openAuth('login')}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-bone/10 px-4 text-[13px] font-semibold text-bone transition hover:bg-volt hover:text-ink"
                  >
                    <User className="size-4" />
                    <span>Sign in / Register</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openCart('bag')}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-bone/10 px-4 text-[13px] font-semibold text-bone transition hover:bg-volt hover:text-ink"
                >
                  <ShoppingBag className="size-4" />
                  <span>Open Bag</span>
                </button>

                {isAdmin && (
                  <Link
                    href="/admin"
                    onClick={close}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-volt px-4 text-[13px] font-semibold text-ink"
                  >
                    <Shield className="size-4" />
                    <span>Admin Panel</span>
                  </Link>
                )}
              </div>
            </div>
          </nav>
          <div className="label flex flex-wrap gap-x-6 gap-y-2 px-5 pb-safe pt-6 text-bone/50">
            <span>Nepal-wide delivery</span>
            <span>eSewa · NPS · COD</span>
            <span>7-day defect replacement</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

