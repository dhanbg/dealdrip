'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { signIn, signUp } from '@/lib/auth-client';
import { useShop } from '@/store/shop';
import { useEscape, useScrollLock } from '@/lib/hooks';
import { GoogleSignInButton } from './GoogleSignInButton';
import { EASE, Logo } from './ui';
import { toast } from 'sonner';

function getSafeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  if (!raw.startsWith('/') || raw.startsWith('//')) return null;
  return raw;
}

export function AuthModal() {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const open = useShop((s) => s.authOpen);
  const mode = useShop((s) => s.authMode);
  const callbackURL = useShop((s) => s.authCallbackURL);
  const setAuthMode = useShop((s) => s.setAuthMode);
  const openAuth = useShop((s) => s.openAuth);
  const closeAuth = useShop((s) => s.closeAuth);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useScrollLock(open);
  useEscape(open, closeAuth);

  // Support server redirects like /?auth=login&next=/account and OAuth error callbacks
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const authParam = params.get('auth');
    const errorParam = params.get('error');
    const nextPath = getSafeNextPath(params.get('next'));

    if (errorParam) {
      toast.error(
        errorParam === 'access_denied'
          ? 'Google sign-in was cancelled.'
          : 'Sign-in could not be completed. Please try again.',
      );
    }

    if (authParam === 'login' || authParam === 'register') {
      openAuth(authParam, nextPath);
    }

    if (authParam || errorParam || params.has('next')) {
      params.delete('auth');
      params.delete('next');
      params.delete('error');
      const qs = params.toString();
      const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
      window.history.replaceState(window.history.state, '', nextUrl);
    }
  }, [pathname, openAuth]);

  const handleClose = () => {
    if (loading) return;
    closeAuth();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === 'register') {
      if (!name.trim() || !email.trim() || !password) {
        toast.error('Please fill in all required fields.');
        return;
      }
      if (password.length < 8) {
        toast.error('Password must be at least 8 characters long.');
        return;
      }

      setLoading(true);
      try {
        const res = await signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
        });

        if (res.error) {
          toast.error(
            res.error.message || 'Registration failed. Email may already be in use.',
          );
          return;
        }

        toast.success('Account created! Welcome to Deal Drip.');
        const dest = callbackURL;
        setName('');
        setEmail('');
        setPassword('');
        closeAuth();
        if (dest) {
          router.push(dest);
        }
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Registration failed.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      toast.error('Please enter your email and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await signIn.email({
        email: email.trim(),
        password,
      });

      if (res.error) {
        toast.error(res.error.message || 'Invalid email or password.');
        return;
      }

      toast.success('Welcome back to Deal Drip!');
      const dest = callbackURL;
      setPassword('');
      closeAuth();
      if (dest) {
        router.push(dest);
      }
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Sign in failed. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const resolvedCallbackURL = callbackURL || pathname || '/';
  const errorCallbackURL = `${pathname || '/'}?auth=${mode}${
    callbackURL ? `&next=${encodeURIComponent(callbackURL)}` : ''
  }`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="auth-backdrop"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/60 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={handleClose}
        >
          <motion.div
            key="auth-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            className="relative w-full max-w-[440px] max-h-[92svh] overflow-y-auto rounded-[28px] bg-bone p-6 text-ink shadow-[0_30px_90px_-20px_rgba(0,0,0,0.55)] ring-1 ring-ink/10 sm:p-8"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.28, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between gap-3">
              <span className="text-[19px]">
                <Logo />
              </span>
              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                className="grid size-9 place-items-center rounded-full bg-ink/5 text-ink transition hover:bg-ink hover:text-bone disabled:opacity-50"
                aria-label="Close sign in popup"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mb-5">
              <span className="label text-mute">
                {mode === 'login' ? 'Customer Portal' : 'New Customer'}
              </span>
              <h2
                id="auth-modal-title"
                className="mt-1 font-display text-[30px] leading-[0.95] text-ink"
              >
                {mode === 'login' ? 'Sign in' : 'Join DealDrip'}
              </h2>
              <p className="mt-2 text-[14px] leading-snug text-mute">
                {mode === 'login'
                  ? 'Access your orders and saved delivery addresses.'
                  : 'Create an account for faster checkout and order tracking.'}
              </p>
            </div>

            <div
              className="mb-5 grid grid-cols-2 rounded-full bg-ink/5 p-1"
              role="tablist"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                disabled={loading}
                onClick={() => setAuthMode('login')}
                className={`h-9 rounded-full text-[13px] font-semibold transition ${
                  mode === 'login'
                    ? 'bg-ink text-bone shadow-sm'
                    : 'text-ink/70 hover:text-ink'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                disabled={loading}
                onClick={() => setAuthMode('register')}
                className={`h-9 rounded-full text-[13px] font-semibold transition ${
                  mode === 'register'
                    ? 'bg-ink text-bone shadow-sm'
                    : 'text-ink/70 hover:text-ink'
                }`}
              >
                Create account
              </button>
            </div>

            <GoogleSignInButton
              callbackURL={resolvedCallbackURL}
              errorCallbackURL={errorCallbackURL}
              disabled={loading}
            />

            <div className="my-5 flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.09em] text-mute">
              <span className="h-px flex-1 bg-ink/12" />
              <span>or</span>
              <span className="h-px flex-1 bg-ink/12" />
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              {mode === 'register' && (
                <label className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-semibold text-ink">
                    Full Name
                  </span>
                  <input
                    type="text"
                    autoComplete="name"
                    required
                    placeholder="Aarav Sharma"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={loading}
                    className="h-11 w-full rounded-xl bg-paper px-3.5 text-[16px] text-ink ring-1 ring-ink/12 transition focus:outline-none focus:ring-2 focus:ring-ink disabled:opacity-60 sm:text-[14px]"
                  />
                </label>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-ink">
                  Email Address
                </span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  className="h-11 w-full rounded-xl bg-paper px-3.5 text-[16px] text-ink ring-1 ring-ink/12 transition focus:outline-none focus:ring-2 focus:ring-ink disabled:opacity-60 sm:text-[14px]"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-ink">
                  {mode === 'register'
                    ? 'Password (min 8 characters)'
                    : 'Password'}
                </span>
                <input
                  type="password"
                  autoComplete={
                    mode === 'register' ? 'new-password' : 'current-password'
                  }
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="h-11 w-full rounded-xl bg-paper px-3.5 text-[16px] text-ink ring-1 ring-ink/12 transition focus:outline-none focus:ring-2 focus:ring-ink disabled:opacity-60 sm:text-[14px]"
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 inline-flex h-12 w-full items-center justify-center rounded-full bg-ink px-5 text-[14px] font-semibold tracking-tight text-volt transition duration-200 hover:bg-ink-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? mode === 'register'
                    ? 'Creating account...'
                    : 'Signing in...'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Sign In'}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
