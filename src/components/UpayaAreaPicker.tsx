'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';

export interface UpayaAreaOption {
  id: number;
  locationId: number;
  name: string;
  searchTitle: string;
  locationName: string;
  hubName: string | null;
}

interface UpayaAreaPickerProps {
  selectedAreaId?: number;
  selectedAreaName?: string;
  onSelect: (area: UpayaAreaOption | null) => void;
  theme?: 'storefront' | 'admin';
  placeholder?: string;
  label?: string;
}

export function UpayaAreaPicker({
  selectedAreaId,
  selectedAreaName,
  onSelect,
  theme = 'storefront',
  placeholder = 'Search delivery area (e.g. New Baneshwor, Lakeside, Patan)...',
  label = 'Delivery zone',
}: UpayaAreaPickerProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UpayaAreaOption[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ configured: boolean; synced: boolean } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setStatusNote(null);
      try {
        const res = await fetch(
          `/api/shipping/upaya/locations?q=${encodeURIComponent(query.trim())}&limit=20`
        );
        const json = await res.json();
        if (!active) return;
        setMeta({
          configured: Boolean(json.configured),
          synced: Boolean(json.synced),
        });
        if (json.success && Array.isArray(json.areas)) {
          setResults(json.areas);
          if (json.areas.length === 0) {
            if (json.error) {
              setStatusNote(json.error);
            } else if (!json.synced && !json.configured) {
              setStatusNote('Upaya locations are not synced yet (staging API key not set).');
            } else if (!json.synced) {
              setStatusNote('No locations cached yet. Sync locations in Admin → Shipping.');
            } else {
              setStatusNote('No matching Upaya delivery areas found.');
            }
          }
        } else {
          setResults([]);
          setStatusNote(json.error || 'Could not load Upaya areas.');
        }
      } catch {
        if (active) {
          setResults([]);
          setStatusNote('Network error searching Upaya delivery zones.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, open]);

  if (theme === 'admin') {
    return (
      <div ref={containerRef} style={{ position: 'relative' }}>
        {label && (
          <label
            style={{
              display: 'block',
              fontSize: '0.78rem',
              color: '#94a3b8',
              marginBottom: '0.35rem',
            }}
          >
            {label}
          </label>
        )}

        {selectedAreaId ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              padding: '0.55rem 0.75rem',
              borderRadius: '8px',
              background: 'rgba(223, 255, 79, 0.08)',
              border: '1px solid rgba(223, 255, 79, 0.35)',
              color: '#fff',
              fontSize: '0.82rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
              <MapPin size={14} style={{ color: '#dfff4f', flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {selectedAreaName || `Area #${selectedAreaId}`}
              </span>
              <span style={{ color: '#94a3b8', fontSize: '0.72rem', fontFamily: 'monospace' }}>
                (ID: {selectedAreaId})
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onSelect(null);
                setQuery('');
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: '2px',
              }}
              aria-label="Clear selected Upaya area"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <div style={{ position: 'relative' }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#64748b',
              }}
            />
            <input
              type="text"
              value={query}
              placeholder={placeholder}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              style={{
                width: '100%',
                padding: '0.55rem 2rem 0.55rem 2rem',
                borderRadius: '8px',
                background: '#14161c',
                border: '1px solid #282d38',
                color: '#fff',
                fontSize: '0.82rem',
              }}
            />
            {loading && (
              <Loader2
                size={14}
                className="animate-spin"
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#dfff4f',
                }}
              />
            )}
          </div>
        )}

        {open && !selectedAreaId && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '100%',
              marginTop: '4px',
              maxHeight: '220px',
              overflowY: 'auto',
              borderRadius: '8px',
              background: '#14161c',
              border: '1px solid #2e3440',
              boxShadow: '0 12px 28px rgba(0,0,0,0.45)',
              zIndex: 50,
            }}
          >
            {results.map((area) => (
              <button
                key={area.id}
                type="button"
                onClick={() => {
                  onSelect(area);
                  setOpen(false);
                }}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '0.55rem 0.75rem',
                  background: 'transparent',
                  border: 'none',
                  borderBottom: '1px solid #1e222b',
                  color: '#e2e8f0',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                }}
              >
                <div style={{ fontWeight: 600 }}>{area.searchTitle}</div>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                  Location: {area.locationName} (ID {area.locationId})
                  {area.hubName ? ` · Hub: ${area.hubName}` : ''} · Area ID {area.id}
                </div>
              </button>
            ))}
            {!loading && results.length === 0 && (
              <div style={{ padding: '0.75rem', fontSize: '0.78rem', color: '#94a3b8' }}>
                {statusNote || 'Type to search cached Upaya areas.'}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      {label && (
        <label className="label text-ink/70" htmlFor="upaya-area-search">
          {label}
        </label>
      )}

      {selectedAreaId ? (
        <div className="mt-1 flex items-center justify-between gap-2 rounded-xl bg-ink px-3.5 py-2.5 text-[13px] text-bone ring-1 ring-ink">
          <div className="flex min-w-0 items-center gap-2">
            <MapPin className="size-4 shrink-0 text-volt" />
            <span className="truncate font-semibold">
              {selectedAreaName || `Upaya Zone #${selectedAreaId}`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setQuery('');
              setOpen(true);
            }}
            className="grid size-6 shrink-0 place-items-center rounded-full bg-bone/15 text-bone transition hover:bg-bone/25"
            aria-label="Change Upaya delivery zone"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : (
        <div className="relative mt-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/45" />
          <input
            id="upaya-area-search"
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder={placeholder}
            className="h-11 w-full rounded-xl bg-paper pl-10 pr-9 text-[16px] text-ink ring-1 ring-ink/15 outline-none transition focus:ring-2 focus:ring-ink sm:text-[13px]"
            autoComplete="off"
          />
          {loading && (
            <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-ink/50" />
          )}
        </div>
      )}

      {open && !selectedAreaId && (
        <div
          data-lenis-prevent
          className="mt-1.5 max-h-48 overflow-y-auto overscroll-contain rounded-xl bg-paper shadow-lg ring-1 ring-ink/15"
        >
          {results.map((area) => (
            <button
              key={area.id}
              type="button"
              onClick={() => {
                (document.activeElement as HTMLElement | null)?.blur?.();
                onSelect(area);
                setOpen(false);
              }}
              className="flex w-full items-start justify-between gap-2 border-b border-ink/5 px-3.5 py-2.5 text-left transition last:border-b-0 hover:bg-ink/[0.05]"
            >
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold text-ink">
                  {area.searchTitle}
                </div>
                <div className="text-[11px] text-ink/55">
                  {area.locationName}
                  {area.hubName ? ` · Hub: ${area.hubName}` : ''}
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] text-ink/40">
                #{area.id}
              </span>
            </button>
          ))}
          {!loading && results.length === 0 && (
            <div className="px-3.5 py-3 text-[12px] text-ink/60">
              {statusNote || 'Start typing your area or city to see Upaya delivery rates.'}
              {meta && !meta.configured && (
                <div className="mt-1 text-[11px] text-ink/45">
                  You can still complete checkout using your Nepal address above.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
