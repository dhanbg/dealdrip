'use client';

import Link from 'next/link';
import { ArrowLeft, MapPin, Package, User } from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import { useShop } from '@/store/shop';
import { Logo } from './ui';
import { AccountMenu } from './AccountMenu';

interface SubpageHeaderProps {
  active?: 'orders' | 'addresses' | 'privacy';
  showAccountNav?: boolean;
}

export function SubpageHeader({
  active,
  showAccountNav = false,
}: SubpageHeaderProps) {
  const openAuth = useShop((s) => s.openAuth);
  const { data: session } = authClient.useSession();
  const userRole = (session?.user as { role?: string } | undefined)?.role;

  return (
    <header className="sticky top-0 z-40">
      <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-full bg-paper/90 px-4 text-[20px] text-ink shadow-[0_8px_30px_-12px_rgba(0,0,0,0.18)] ring-1 ring-ink/8 backdrop-blur-xl transition hover:bg-paper"
          aria-label="DealDrip home"
        >
          <Logo />
        </Link>

        {showAccountNav && (
          <nav
            aria-label="Account navigation"
            className="hidden h-11 items-center gap-1 rounded-full bg-paper/90 p-1 text-ink shadow-[0_8px_30px_-12px_rgba(0,0,0,0.18)] ring-1 ring-ink/8 backdrop-blur-xl md:flex"
          >
            <Link
              href="/account/orders"
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition ${
                active === 'orders'
                  ? 'bg-ink text-volt'
                  : 'text-ink/70 hover:bg-ink/6 hover:text-ink'
              }`}
            >
              <Package className="size-3.5" />
              <span>Orders</span>
            </Link>
            <Link
              href="/account/addresses"
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition ${
                active === 'addresses'
                  ? 'bg-ink text-volt'
                  : 'text-ink/70 hover:bg-ink/6 hover:text-ink'
              }`}
            >
              <MapPin className="size-3.5" />
              <span>Addresses</span>
            </Link>
          </nav>
        )}

        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-paper/90 px-3.5 text-ink shadow-[0_8px_30px_-12px_rgba(0,0,0,0.18)] ring-1 ring-ink/8 backdrop-blur-xl transition hover:bg-ink hover:text-bone"
          >
            <ArrowLeft className="size-4" strokeWidth={2.2} />
            <span className="label hidden sm:inline">Store</span>
          </Link>

          {session?.user ? (
            <AccountMenu
              user={{
                name: session.user.name,
                email: session.user.email,
                image: session.user.image,
                role: userRole,
              }}
            />
          ) : (
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="inline-flex h-11 items-center gap-1.5 rounded-full bg-ink px-4 text-bone shadow-[0_8px_30px_-12px_rgba(0,0,0,0.28)] transition hover:bg-ink-2 active:scale-95"
            >
              <User className="size-4" strokeWidth={2.2} />
              <span className="label">Sign in</span>
            </button>
          )}
        </div>
      </div>

      {showAccountNav && (
        <div className="mx-auto flex max-w-[1160px] px-4 pb-2 md:hidden">
          <div className="inline-flex rounded-full bg-paper/90 p-1 ring-1 ring-ink/8 backdrop-blur-xl">
            <Link
              href="/account/orders"
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold transition ${
                active === 'orders'
                  ? 'bg-ink text-volt'
                  : 'text-ink/70 hover:text-ink'
              }`}
            >
              <Package className="size-3.5" />
              <span>Orders</span>
            </Link>
            <Link
              href="/account/addresses"
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold transition ${
                active === 'addresses'
                  ? 'bg-ink text-volt'
                  : 'text-ink/70 hover:text-ink'
              }`}
            >
              <MapPin className="size-3.5" />
              <span>Addresses</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
