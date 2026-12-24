'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  LogOut,
  MapPin,
  Package,
  ShieldCheck,
} from 'lucide-react';
import { signOut } from '@/lib/auth-client';
import { getAccountSummaryAction } from '@/app/actions/account';
import { useShop } from '@/store/shop';
import { useEscape } from '@/lib/hooks';
import { UserAvatar } from './UserAvatar';
import { EASE } from './ui';
import { toast } from 'sonner';

interface AccountMenuProps {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string | null;
  };
}

export function AccountMenu({ user }: AccountMenuProps) {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const open = useShop((s) => s.accountMenuOpen);
  const setAccountMenu = useShop((s) => s.setAccountMenu);
  const containerRef = useRef<HTMLDivElement>(null);

  const [signingOut, setSigningOut] = useState(false);
  const [counts, setCounts] = useState<{
    orderCount: number;
    addressCount: number;
  } | null>(null);

  const isAdmin = user.role === 'admin';
  const firstName = user.name?.split(' ')[0];

  const close = () => setAccountMenu(false);
  useEscape(open, close);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    getAccountSummaryAction().then((res) => {
      if (!cancelled) setCounts(res);
    });

    const onPointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setAccountMenu(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      cancelled = true;
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, setAccountMenu]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      toast.info('Signed out of Deal Drip.');
      close();
      if (pathname.startsWith('/account') || pathname.startsWith('/admin')) {
        router.push('/');
      }
      router.refresh();
    } catch {
      toast.error('Failed to sign out.');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div ref={containerRef} className="relative hidden sm:block">
      <button
        type="button"
        onClick={() => setAccountMenu(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className={`inline-flex h-11 items-center gap-2 rounded-full bg-paper/80 pl-1.5 pr-3 text-ink shadow-[0_8px_30px_-12px_rgba(0,0,0,0.25)] ring-1 ring-ink/5 backdrop-blur-xl transition hover:bg-ink hover:text-bone ${
          open ? 'bg-ink text-bone' : ''
        }`}
      >
        <UserAvatar
          src={user.image}
          name={user.name}
          email={user.email}
          size={30}
        />
        <span className="label max-w-[84px] truncate">
          {firstName || 'Account'}
        </span>
        <ChevronDown
          className={`size-3.5 opacity-70 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          strokeWidth={2.2}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Account options"
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="absolute right-0 top-[calc(100%+10px)] z-50 w-[280px] overflow-hidden rounded-[24px] bg-bone p-3 text-ink shadow-[0_24px_60px_-16px_rgba(0,0,0,0.4)] ring-1 ring-ink/10 backdrop-blur-xl"
          >
            <div className="flex items-center gap-3 rounded-[18px] bg-paper p-3 ring-1 ring-ink/5">
              <UserAvatar
                src={user.image}
                name={user.name}
                email={user.email}
                size={44}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-bold leading-tight text-ink">
                  {user.name || 'Customer'}
                </div>
                <div className="mt-0.5 truncate text-[12px] text-mute">
                  {user.email}
                </div>
                {isAdmin && (
                  <span className="mt-1.5 inline-flex items-center rounded-full bg-volt px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-ink">
                    Admin
                  </span>
                )}
              </div>
            </div>

            <div className="mt-2 flex flex-col gap-0.5">
              <Link
                href="/account/orders"
                role="menuitem"
                onClick={close}
                className="flex items-center justify-between rounded-2xl px-3 py-2.5 text-[14px] font-medium text-ink transition hover:bg-ink/6"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Package className="size-4 opacity-70" />
                  My Orders
                </span>
                {counts !== null && (
                  <span className="rounded-full bg-ink/8 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-ink/75">
                    {counts.orderCount}
                  </span>
                )}
              </Link>

              <Link
                href="/account/addresses"
                role="menuitem"
                onClick={close}
                className="flex items-center justify-between rounded-2xl px-3 py-2.5 text-[14px] font-medium text-ink transition hover:bg-ink/6"
              >
                <span className="inline-flex items-center gap-2.5">
                  <MapPin className="size-4 opacity-70" />
                  Saved Addresses
                </span>
                {counts !== null && (
                  <span className="rounded-full bg-ink/8 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-ink/75">
                    {counts.addressCount}
                  </span>
                )}
              </Link>

              {isAdmin && (
                <Link
                  href="/admin"
                  role="menuitem"
                  onClick={close}
                  className="flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[14px] font-medium text-ink transition hover:bg-ink/6"
                >
                  <ShieldCheck className="size-4 opacity-70" />
                  Admin Dashboard
                </Link>
              )}
            </div>

            <div className="my-2 h-px bg-ink/10" />

            <button
              type="button"
              role="menuitem"
              onClick={handleSignOut}
              disabled={signingOut}
              className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[14px] font-semibold text-ink/80 transition hover:bg-ember/10 hover:text-ember disabled:opacity-50"
            >
              <LogOut className="size-4" />
              <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
