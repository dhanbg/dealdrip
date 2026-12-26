'use client';

import React, { useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import {
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  checkNpsTransactionStatusAction,
  createNpsHomeSessionAction,
} from '@/app/actions/payments';

const STORAGE_KEY = 'dealdrip_last_admin_nps_ref';

const emptySubscribe = () => () => {};

function useLastSavedRef() {
  return useSyncExternalStore(
    emptySubscribe,
    () => {
      try {
        return sessionStorage.getItem(STORAGE_KEY) || '';
      } catch {
        return '';
      }
    },
    () => '',
  );
}

function useCurrentOrigin() {
  return useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => 'https://dealdrip.store',
  );
}

export function NpsHomeLauncher() {
  const [amount, setAmount] = useState('10');
  const [launching, setLaunching] = useState(false);
  const lastSavedRef = useLastSavedRef();
  const origin = useCurrentOrigin();
  const [checkRef, setCheckRef] = useState('');
  const [checking, setChecking] = useState(false);
  const [statusResult, setStatusResult] = useState<{
    status: string;
    amount: number;
    providerTransactionId?: string;
    providerReference?: string;
    error?: string;
  } | null>(null);

  const privateLink = `${origin}/admin/payments`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(privateLink);
      toast.success('Copied private NPS Payment Home link.');
    } catch {
      toast.error('Could not copy link.');
    }
  };

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric < 10) {
      toast.error('Enter an amount of at least NPR 10.');
      return;
    }

    setLaunching(true);
    try {
      const res = await createNpsHomeSessionAction({ amount: numeric });
      if (!res.success || !res.formAction || !res.formData) {
        toast.error(res.error || 'Could not start NPS payment session.');
        setLaunching(false);
        return;
      }

      if (res.orderReference) {
        try {
          sessionStorage.setItem(STORAGE_KEY, res.orderReference);
        } catch {
          // ignore
        }
        setCheckRef(res.orderReference);
      }

      const form = document.createElement('form');
      form.method = 'POST';
      form.action = res.formAction;
      form.style.display = 'none';
      Object.entries(res.formData).forEach(([k, v]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = k;
        input.value = String(v);
        form.appendChild(input);
      });
      document.body.appendChild(form);
      form.submit();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to open NPS.');
      setLaunching(false);
    }
  };

  const handleCheckStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkRef.trim()) {
      toast.error('Enter a transaction reference.');
      return;
    }

    setChecking(true);
    setStatusResult(null);
    try {
      const res = await checkNpsTransactionStatusAction(checkRef.trim());
      if (!res.success || !res.result) {
        toast.error(res.error || 'Status check failed.');
        return;
      }
      setStatusResult(res.result);
    } catch {
      toast.error('Status check failed.');
    } finally {
      setChecking(false);
    }
  };

  const cardStyle: React.CSSProperties = {
    background: '#121318',
    border: '1px solid #23252E',
    borderRadius: '16px',
    padding: '1.5rem',
    marginBottom: '1.25rem',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    height: '44px',
    padding: '0 0.85rem',
    borderRadius: '10px',
    background: '#08090C',
    border: '1px solid #2e3240',
    color: '#fff',
    fontSize: '0.95rem',
    outline: 'none',
  };

  return (
    <div>
      {/* Private Link Card */}
      <div style={cardStyle}>
        <div
          style={{
            fontSize: '0.75rem',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: '#94a3b8',
            fontWeight: 600,
            marginBottom: '0.6rem',
          }}
        >
          Your Private Link
        </div>
        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <code
            style={{
              flex: 1,
              minWidth: 220,
              padding: '0.65rem 0.9rem',
              borderRadius: '10px',
              background: '#08090C',
              border: '1px solid #23252E',
              color: '#dfff4f',
              fontSize: '0.88rem',
            }}
          >
            {privateLink}
          </code>
          <button
            type="button"
            onClick={handleCopyLink}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              height: '42px',
              padding: '0 1rem',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid #2e3240',
              color: '#e2e8f0',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
            }}
          >
            <Copy size={15} />
            <span>Copy link</span>
          </button>
        </div>
      </div>

      {/* Launcher Card */}
      <form onSubmit={handleLaunch} style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
          <CreditCard size={18} style={{ color: '#dfff4f' }} />
          <h2 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>
            Open NPS OnePG Gateway Home
          </h2>
        </div>

        <label style={{ display: 'block', fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '0.4rem' }}>
          Amount (NPR)
        </label>
        <input
          type="number"
          min={10}
          max={500000}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          disabled={launching}
          style={{ ...inputStyle, maxWidth: 240 }}
        />

        <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.65rem', lineHeight: 1.5 }}>
          Does not create a store order or deduct stock. In checkout, you&apos;ll also see an{' '}
          <strong style={{ color: '#e2e8f0' }}>All methods (NPS Home)</strong> option under
          NPS (visible only to your admin account) if you want a full order receipt.
        </p>

        <button
          type="submit"
          disabled={launching}
          style={{
            marginTop: '1rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.55rem',
            height: '46px',
            padding: '0 1.4rem',
            borderRadius: '9999px',
            background: '#dfff4f',
            color: '#08090C',
            border: 'none',
            fontWeight: 700,
            fontSize: '0.92rem',
            cursor: launching ? 'not-allowed' : 'pointer',
            opacity: launching ? 0.7 : 1,
          }}
        >
          {launching ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              <span>Opening NPS Gateway...</span>
            </>
          ) : (
            <>
              <ExternalLink size={17} />
              <span>Open NPS Payment Home (All Methods)</span>
            </>
          )}
        </button>
      </form>

      {/* Status Checker Card */}
      <form onSubmit={handleCheckStatus} style={cardStyle}>
        <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 0.75rem' }}>
          Check NPS Transaction Status
        </h2>
        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <input
            type="text"
            value={checkRef}
            onChange={(e) => setCheckRef(e.target.value)}
            placeholder={lastSavedRef || 'e.g. DD-ADM-... or DD-...'}
            style={{ ...inputStyle, flex: 1, minWidth: 220 }}
          />
          <button
            type="submit"
            disabled={checking}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              height: '44px',
              padding: '0 1.15rem',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid #2e3240',
              color: '#fff',
              fontWeight: 600,
              fontSize: '0.88rem',
              cursor: checking ? 'not-allowed' : 'pointer',
            }}
          >
            <RefreshCw size={15} className={checking ? 'animate-spin' : ''} />
            <span>{checking ? 'Checking...' : 'Check'}</span>
          </button>
        </div>

        {lastSavedRef && checkRef !== lastSavedRef && (
          <button
            type="button"
            onClick={() => setCheckRef(lastSavedRef)}
            style={{
              marginTop: '0.55rem',
              background: 'transparent',
              border: 'none',
              padding: 0,
              color: '#dfff4f',
              fontSize: '0.78rem',
              cursor: 'pointer',
              textDecoration: 'underline',
            }}
          >
            Use last launched ref: {lastSavedRef}
          </button>
        )}

        {statusResult && (
          <div
            style={{
              marginTop: '1rem',
              padding: '0.9rem 1rem',
              borderRadius: '10px',
              background: '#08090C',
              border: '1px solid #23252E',
              fontSize: '0.85rem',
              color: '#cbd5e1',
              lineHeight: 1.6,
            }}
          >
            <div>
              <strong>Status:</strong>{' '}
              <span
                style={{
                  color:
                    statusResult.status === 'paid'
                      ? '#4ade80'
                      : statusResult.status === 'pending'
                        ? '#facc15'
                        : '#f87171',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                }}
              >
                {statusResult.status}
              </span>
            </div>
            <div><strong>Amount:</strong> NPR {statusResult.amount}</div>
            {statusResult.providerTransactionId && (
              <div><strong>Gateway Ref:</strong> {statusResult.providerTransactionId}</div>
            )}
            {statusResult.providerReference && (
              <div><strong>Process ID:</strong> {statusResult.providerReference}</div>
            )}
            {statusResult.error && (
              <div style={{ color: '#f87171' }}><strong>Message:</strong> {statusResult.error}</div>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
