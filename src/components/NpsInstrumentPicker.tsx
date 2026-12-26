'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, CreditCard, ExternalLink, Landmark, Wallet } from 'lucide-react';
import {
  categorizeNpsInstruments,
  FALLBACK_NPS_INSTRUMENTS,
  getNpsInstrumentLabel,
  NPS_HOME_SENTINEL,
  UNAVAILABLE_NPS_INSTRUMENT_CODES,
  type NPSInstrument,
  type NPSInstrumentCategory,
} from '@/data/npsInstruments';

interface NpsInstrumentPickerProps {
  selectedCode?: string;
  onSelect: (code: string, label: string) => void;
  isAdmin?: boolean;
}

function InstrumentLogo({
  src,
  alt,
  fallback,
  className = 'size-6',
}: {
  src?: string;
  alt: string;
  fallback: 'wallet' | 'bank' | 'card';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const Icon =
      fallback === 'bank'
        ? Landmark
        : fallback === 'card'
          ? CreditCard
          : Wallet;
    return (
      <span
        className={`grid ${className} shrink-0 place-items-center rounded-md bg-ink/5 text-ink/70`}
      >
        <Icon className="size-3.5" />
      </span>
    );
  }

  return (
    <span
      className={`grid ${className} shrink-0 place-items-center overflow-hidden rounded-md bg-white p-0.5 ring-1 ring-ink/10`}
    >
      <img
        src={src}
        alt={alt}
        className="h-full w-full object-contain"
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </span>
  );
}

export function NpsInstrumentPicker({
  selectedCode,
  onSelect,
  isAdmin = false,
}: NpsInstrumentPickerProps) {
  const [instruments, setInstruments] = useState<NPSInstrument[]>(
    FALLBACK_NPS_INSTRUMENTS
  );
  const [category, setCategory] = useState<NPSInstrumentCategory>('CARDS');
  const isNpsHomeSelected = isAdmin && selectedCode === NPS_HOME_SENTINEL;

  useEffect(() => {
    let active = true;
    fetch('/api/payments/nps/instruments')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (
          active &&
          json?.success &&
          Array.isArray(json.instruments) &&
          json.instruments.length > 0
        ) {
          setInstruments(json.instruments);
        }
      })
      .catch(() => {
        // Keep initial snapshot if live fetch fails
      });

    return () => {
      active = false;
    };
  }, []);

  const { khalti, cards, banks, other } = useMemo(
    () => categorizeNpsInstruments(instruments),
    [instruments]
  );

  const tabs = useMemo(() => {
    const list: {
      id: NPSInstrumentCategory;
      label: string;
      count?: number;
      unavailable?: boolean;
    }[] = [];
    if (cards) list.push({ id: 'CARDS', label: 'Cards' });
    if (banks.length > 0)
      list.push({ id: 'BANKS', label: 'Banks', count: banks.length });
    if (other.length > 0)
      list.push({ id: 'OTHER', label: 'Other', count: other.length });
    if (khalti)
      list.push({
        id: 'KHALTI',
        label: 'Khalti',
        unavailable: UNAVAILABLE_NPS_INSTRUMENT_CODES.has(khalti.InstrumentCode),
      });
    return list;
  }, [khalti, banks.length, cards, other.length]);

  const activeCategory: NPSInstrumentCategory = tabs.some(
    (t) => t.id === category
  )
    ? category
    : (tabs[0]?.id ?? 'CARDS');

  // Ensure a valid instrument code is always selected for the active category
  useEffect(() => {
    if (isNpsHomeSelected) return;
    if (activeCategory === 'KHALTI' && khalti) {
      if (selectedCode !== khalti.InstrumentCode) {
        onSelect(khalti.InstrumentCode, 'Khalti');
      }
    } else if (activeCategory === 'CARDS' && cards) {
      if (selectedCode !== cards.InstrumentCode) {
        onSelect(cards.InstrumentCode, 'Cards');
      }
    } else if (activeCategory === 'BANKS' && banks.length > 0) {
      const match = banks.find((b) => b.InstrumentCode === selectedCode);
      if (!match) {
        const first = banks[0];
        onSelect(first.InstrumentCode, getNpsInstrumentLabel(first));
      }
    } else if (activeCategory === 'OTHER' && other.length > 0) {
      const match = other.find((w) => w.InstrumentCode === selectedCode);
      if (!match) {
        const first = other[0];
        onSelect(first.InstrumentCode, getNpsInstrumentLabel(first));
      }
    }
  }, [activeCategory, khalti, cards, banks, other, selectedCode, onSelect, isNpsHomeSelected]);

  const handleCategoryChange = (next: NPSInstrumentCategory) => {
    setCategory(next);
    if (next === 'KHALTI' && khalti) {
      onSelect(khalti.InstrumentCode, 'Khalti');
    } else if (next === 'CARDS' && cards) {
      onSelect(cards.InstrumentCode, 'Cards');
    } else if (next === 'BANKS' && banks.length > 0) {
      const existing = banks.find((b) => b.InstrumentCode === selectedCode);
      const target = existing ?? banks[0];
      onSelect(target.InstrumentCode, getNpsInstrumentLabel(target));
    } else if (next === 'OTHER' && other.length > 0) {
      const existing = other.find((w) => w.InstrumentCode === selectedCode);
      const target = existing ?? other[0];
      onSelect(target.InstrumentCode, getNpsInstrumentLabel(target));
    }
  };

  return (
    <div className="mt-2 rounded-2xl bg-paper p-3 ring-1 ring-ink/10">
      <div className="label mb-2 text-ink/50">Choose payment mode</div>

      {isAdmin && (
        <button
          type="button"
          onClick={() => onSelect(NPS_HOME_SENTINEL, 'NPS Payment Home')}
          className={`mb-2.5 flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition ${
            isNpsHomeSelected
              ? 'bg-ink text-bone ring-2 ring-ink'
              : 'bg-bone/70 text-ink ring-1 ring-ink/15 hover:ring-ink/40'
          }`}
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-lg ${
                isNpsHomeSelected ? 'bg-volt text-ink' : 'bg-ink text-volt'
              }`}
            >
              <ExternalLink className="size-3.5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[12px] font-bold">
                All methods (NPS Home)
              </span>
              <span
                className={`block truncate text-[10.5px] ${
                  isNpsHomeSelected ? 'text-bone/70' : 'text-ink/55'
                }`}
              >
                Opens NPS OnePG main page with every option
              </span>
            </span>
          </span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
              isNpsHomeSelected ? 'bg-volt text-ink' : 'bg-ink/10 text-ink/70'
            }`}
          >
            Admin
          </span>
        </button>
      )}

      {/* 4-mode category selector (matches Traditional Alley) */}
      <div
        className="grid gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${Math.max(tabs.length, 1)}, minmax(0, 1fr))`,
        }}
      >
        {tabs.map((tab) => {
          const isSelected = !isNpsHomeSelected && activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleCategoryChange(tab.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-center transition ${
                isSelected
                  ? 'bg-ink text-bone ring-2 ring-ink'
                  : 'bg-bone/70 text-ink ring-1 ring-ink/10 hover:ring-ink/30'
              }`}
            >
              {tab.id === 'KHALTI' && (
                <InstrumentLogo
                  src={khalti?.LogoUrl}
                  alt="Khalti"
                  fallback="wallet"
                  className="h-6 w-10"
                />
              )}
              {tab.id === 'BANKS' && (
                <span
                  className={`grid h-6 w-6 place-items-center rounded-md ${
                    isSelected ? 'bg-volt text-ink' : 'bg-ink/10 text-ink'
                  }`}
                >
                  <Landmark className="size-3.5" />
                </span>
              )}
              {tab.id === 'CARDS' && (
                <InstrumentLogo
                  src={cards?.LogoUrl}
                  alt="Cards"
                  fallback="card"
                  className="h-6 w-10"
                />
              )}
              {tab.id === 'OTHER' && (
                <span
                  className={`grid h-6 w-6 place-items-center rounded-md ${
                    isSelected ? 'bg-volt text-ink' : 'bg-ink/10 text-ink'
                  }`}
                >
                  <Wallet className="size-3.5" />
                </span>
              )}
              <span className="flex items-center gap-1 text-[11px] font-bold leading-none">
                <span>{tab.label}</span>
                {tab.unavailable && (
                  <span className="rounded bg-ember/20 px-1 py-[1px] text-[8px] font-bold uppercase text-ember">
                    Off
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Category detail panel */}
      {isNpsHomeSelected ? (
        <div className="mt-2.5 rounded-xl bg-bone/55 px-3 py-2.5 text-[11.5px] leading-snug text-ink/75 ring-1 ring-ink/10">
          Redirects to the main NPS OnePG gateway page without a pre-selected
          instrument so you can test every available method (including Khalti).
        </div>
      ) : (
      <div className="mt-2.5 rounded-xl bg-bone/55 p-2.5 ring-1 ring-ink/10">
        {activeCategory === 'KHALTI' && khalti && (
          <div className="space-y-2">
            <div className="flex items-center gap-3 opacity-70">
              <InstrumentLogo
                src={khalti.LogoUrl}
                alt="Khalti"
                fallback="wallet"
                className="size-10 p-1"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[13px] font-bold text-ink">
                  <span>Khalti Digital Wallet</span>
                  {UNAVAILABLE_NPS_INSTRUMENT_CODES.has(khalti.InstrumentCode) && (
                    <span className="rounded-full bg-ember/15 px-2 py-0.5 text-[10px] font-bold uppercase text-ember">
                      Unavailable
                    </span>
                  )}
                </div>
                <div className="text-[11px] leading-snug text-ink/60">
                  Pay directly with your Khalti account or wallet MPIN.
                </div>
              </div>
            </div>
            {UNAVAILABLE_NPS_INSTRUMENT_CODES.has(khalti.InstrumentCode) && (
              <p className="rounded-lg bg-amber-500/15 px-2.5 py-2 text-[11.5px] leading-snug text-amber-950 ring-1 ring-amber-600/30">
                Khalti is currently timing out on the NPS gateway. Please pick{' '}
                <strong>Cards</strong>, <strong>Banks</strong>,{' '}
                <strong>Other (Hamro Pay)</strong>, <strong>eSewa</strong>, or{' '}
                <strong>Cash on Delivery</strong>.
              </p>
            )}
          </div>
        )}

        {activeCategory === 'CARDS' && cards && (
          <div className="flex items-center gap-3">
            <InstrumentLogo
              src={cards.LogoUrl}
              alt="Debit & Credit Cards"
              fallback="card"
              className="h-9 w-14 p-1"
            />
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-ink">
                Debit &amp; Credit Cards
              </div>
              <div className="text-[11px] leading-snug text-ink/60">
                Visa, Mastercard, SCT &amp; UnionPay via secure gateway.
              </div>
            </div>
          </div>
        )}

        {activeCategory === 'BANKS' && banks.length > 0 && (
          <div>
            <div className="mb-2 flex items-center justify-between text-[11px] text-ink/60">
              <span className="font-semibold text-ink/80">
                Select mobile banking app
              </span>
              <span className="font-mono">{banks.length} banks</span>
            </div>
            <div
              data-lenis-prevent
              className="grid max-h-[210px] grid-cols-2 gap-1.5 overflow-y-auto overscroll-contain pr-0.5"
            >
              {banks.map((bank) => {
                const isSelected = selectedCode === bank.InstrumentCode;
                const label = getNpsInstrumentLabel(bank);
                return (
                  <button
                    key={bank.InstrumentCode}
                    type="button"
                    onClick={() => onSelect(bank.InstrumentCode, label)}
                    className={`flex items-center gap-2 rounded-lg p-2 text-left transition ${
                      isSelected
                        ? 'bg-ink text-bone ring-2 ring-ink'
                        : 'bg-paper text-ink ring-1 ring-ink/10 hover:ring-ink/30'
                    }`}
                  >
                    <InstrumentLogo
                      src={bank.LogoUrl}
                      alt={label}
                      fallback="bank"
                      className="size-6"
                    />
                    <span className="min-w-0 flex-1 truncate text-[11px] font-semibold">
                      {label}
                    </span>
                    {isSelected && (
                      <Check className="size-3.5 shrink-0 text-volt" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeCategory === 'OTHER' && other.length > 0 && (
          <div>
            <div className="mb-2 flex items-center justify-between text-[11px] text-ink/60">
              <span className="font-semibold text-ink/80">
                Select digital wallet
              </span>
              <span className="font-mono">
                {other.length} wallet{other.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {other.map((wallet) => {
                const isSelected = selectedCode === wallet.InstrumentCode;
                const label = getNpsInstrumentLabel(wallet);
                return (
                  <button
                    key={wallet.InstrumentCode}
                    type="button"
                    onClick={() => onSelect(wallet.InstrumentCode, label)}
                    className={`flex items-center gap-2 rounded-lg p-2 text-left transition ${
                      isSelected
                        ? 'bg-ink text-bone ring-2 ring-ink'
                        : 'bg-paper text-ink ring-1 ring-ink/10 hover:ring-ink/30'
                    }`}
                  >
                    <InstrumentLogo
                      src={wallet.LogoUrl}
                      alt={label}
                      fallback="wallet"
                      className="size-6"
                    />
                    <span className="min-w-0 flex-1 truncate text-[11px] font-semibold">
                      {label}
                    </span>
                    {isSelected && (
                      <Check className="size-3.5 shrink-0 text-volt" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
