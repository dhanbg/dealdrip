'use client';

import {
  forwardRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { Star } from 'lucide-react';
import { discount, type Product } from '@/data/products';
import { money } from '@/lib/format';

export const EASE = [0.22, 1, 0.36, 1] as const;

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <svg
        viewBox="0 0 24 24"
        className="size-[1.05em] -translate-y-[0.04em]"
        aria-hidden
      >
        <path
          d="M12 1.8c0 0-7.2 8.6-7.2 13.3a7.2 7.2 0 0 0 14.4 0C19.2 10.4 12 1.8 12 1.8Z"
          fill="currentColor"
        />
        <path
          d="M9.2 15.4a3 3 0 0 0 2.6 2.9"
          stroke="var(--logo-shine, #d6f65a)"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
      <span className="font-sans text-[1em] font-[900] lowercase leading-none tracking-[-0.055em] [font-stretch:125%]">
        dealdrip
      </span>
    </span>
  );
}

/** Text that rolls up to a duplicate on hover. */
export function Roll({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-flex overflow-hidden">
      <span className="transition-transform duration-500 ease-drip group-hover:-translate-y-full">
        {children}
      </span>
      <span
        aria-hidden
        className="absolute inset-0 translate-y-full transition-transform duration-500 ease-drip group-hover:translate-y-0"
      >
        {children}
      </span>
    </span>
  );
}

export function Stars({
  rating,
  count,
  className = '',
}: {
  rating: number;
  count?: number;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <Star className="size-3.5 fill-current" strokeWidth={0} aria-hidden />
      <span className="font-semibold tabular-nums">{rating.toFixed(1)}</span>
      {count !== undefined && (
        <span className="opacity-60 tabular-nums">
          ({count.toLocaleString('en-US')})
        </span>
      )}
      <span className="sr-only">out of 5 stars</span>
    </span>
  );
}

export function Price({
  product,
  priceOverride,
  size = 'md',
  invert = false,
}: {
  product: Product;
  priceOverride?: number;
  size?: 'sm' | 'md' | 'lg';
  invert?: boolean;
}) {
  const activePrice = priceOverride ?? product.price;
  const pct =
    product.compareAt > activePrice
      ? Math.round((1 - activePrice / product.compareAt) * 100)
      : discount(product);
  const big =
    size === 'lg'
      ? 'text-[32px] lg:text-[42px]'
      : size === 'md'
        ? 'text-[22px]'
        : 'text-[15px]';
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <span
        className={`${big} font-[800] tabular-nums leading-none tracking-tight [font-stretch:110%]`}
      >
        {money(activePrice)}
      </span>
      {product.compareAt > activePrice && (
        <s
          className={`${size === 'sm' ? 'text-[12px]' : 'text-[13px]'} tabular-nums opacity-55`}
        >
          {money(product.compareAt)}
        </s>
      )}
      {pct > 0 && (
        <span
          className={`rounded-full px-1.5 py-[3px] font-mono text-[10px] font-semibold leading-none ${
            invert ? 'bg-ink text-volt' : 'bg-volt text-ink'
          }`}
        >
          -{pct}%
        </span>
      )}
    </span>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'ink' | 'volt' | 'light' | 'ghost';
  size?: 'md' | 'lg';
};

export const PillButton = forwardRef<HTMLButtonElement, BtnProps>(
  function PillButton(
    { tone = 'ink', size = 'md', className = '', children, ...rest },
    ref,
  ) {
    const tones = {
      ink: 'bg-ink text-bone',
      volt: 'bg-volt text-ink',
      light: 'bg-paper text-ink',
      ghost:
        'bg-transparent text-current ring-1 ring-current/25 hover:ring-current/60',
    };
    const sizes = {
      md: 'h-12 px-5 text-[14px]',
      lg: 'h-14 px-6 text-[15px]',
    };
    return (
      <button
        ref={ref}
        className={`group relative inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold tracking-tight transition-[transform,background-color,box-shadow] duration-300 ease-drip active:scale-[0.97] disabled:opacity-50 ${tones[tone]} ${sizes[size]} ${className}`}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

export function Sparkle({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function SectionLabel({
  index,
  children,
  className = '',
}: {
  index: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`label flex items-center gap-3 ${className}`}>
      <span className="tabular-nums opacity-60">{index}</span>
      <span className="h-px w-8 bg-current opacity-30" />
      <span>{children}</span>
    </div>
  );
}

