'use client';

import React, { useState } from 'react';
import { signIn } from '@/lib/auth-client';
import { toast } from 'sonner';

interface GoogleSignInButtonProps {
  callbackURL?: string;
  errorCallbackURL?: string;
  disabled?: boolean;
}

export function GoogleSignInButton({
  callbackURL = '/',
  errorCallbackURL = '/?auth=login',
  disabled = false,
}: GoogleSignInButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const res = await signIn.social({
        provider: 'google',
        callbackURL,
        errorCallbackURL,
      });

      if (res?.error) {
        const message =
          res.error.code === 'PROVIDER_NOT_FOUND'
            ? 'Google sign-in is not configured yet.'
            : res.error.message || 'Could not continue with Google.';
        toast.error(message);
        setLoading(false);
        return;
      }

      if (!res?.data?.url) {
        setLoading(false);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Google sign-in failed. Please try again.';
      toast.error(message);
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleGoogleSignIn}
      disabled={disabled || loading}
      className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-full bg-paper px-5 text-[14px] font-semibold tracking-tight text-ink ring-1 ring-ink/15 transition duration-200 hover:bg-white hover:ring-ink/35 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
    >
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path
          fill="#FFC107"
          d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
        />
        <path
          fill="#FF3D00"
          d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
        />
        <path
          fill="#4CAF50"
          d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
        />
        <path
          fill="#1976D2"
          d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
        />
      </svg>
      <span>{loading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
    </button>
  );
}
