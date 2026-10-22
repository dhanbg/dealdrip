'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useStore, CategoryFilter } from '@/context/StoreContext';
import { authClient } from '@/lib/auth-client';
import { User, Shield } from 'lucide-react';

export function Header() {
  const { bagCount, openBag, setFilter } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = authClient.useSession();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleNavClick = (category: CategoryFilter) => {
    setFilter(category);
    setMobileMenuOpen(false);

    if (pathname !== '/') {
      router.push('/#collection');
      return;
    }

    const collectionEl = document.getElementById('collection');
    if (collectionEl) {
      collectionEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Close mobile nav on escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const isAdmin = (session?.user as any)?.role === 'admin';

  return (
    <>
      <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
        <Link className="wordmark" href="/" aria-label="Deal Drip home">
          <img src="/assets/logo.png" alt="" className="brand-logo" width="28" height="28" />
          <span>DEAL DRIP</span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <button onClick={() => handleNavClick('All')}>Shop all</button>
          <button onClick={() => handleNavClick('Audio')}>Audio</button>
          <button onClick={() => handleNavClick('Gaming')}>Gaming</button>
          <button onClick={() => handleNavClick('Everyday')}>Everyday</button>
        </nav>
        <div className="header-actions">
          <span className="edition">OBJECTS FOR WHAT’S NEXT</span>

          {isAdmin && (
            <Link
              href="/admin"
              className="account-toggle account-admin"
              aria-label="Admin Dashboard"
            >
              <Shield size={16} />
              <span className="account-text">Admin</span>
            </Link>
          )}

          {session?.user ? (
            <Link
              href="/account"
              className="account-toggle"
              aria-label="My Account"
            >
              <User size={16} />
              <span className="account-text">Account</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="account-toggle"
              aria-label="Sign in"
            >
              <User size={16} />
              <span className="account-text">Sign in</span>
            </Link>
          )}

          <button
            className="bag-toggle"
            onClick={openBag}
            aria-label={`Open shopping bag, ${bagCount} items`}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 7.5h14l1 13H4l1-13Z" />
              <path d="M8 8V6a4 4 0 0 1 8 0v2" />
            </svg>
            <span className="bag-label">Bag</span>
            <span className="bag-count">{bagCount}</span>
          </button>
          <button
            className={`menu-toggle icon-button ${mobileMenuOpen ? 'is-open' : ''}`}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <span className="bar bar-1"></span>
            <span className="bar bar-2"></span>
            <span className="bar bar-3"></span>
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <>
          <div
            className="mobile-nav-backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <nav className="mobile-nav" aria-label="Mobile navigation">
            <button onClick={() => handleNavClick('All')}>Shop all</button>
            <button onClick={() => handleNavClick('Audio')}>Audio</button>
            <button onClick={() => handleNavClick('Gaming')}>Gaming</button>
            <button onClick={() => handleNavClick('Everyday')}>Everyday</button>
            <div className="mobile-nav-divider"></div>
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="mobile-nav-link admin-link"
              >
                <Shield size={18} />
                <span>Admin Dashboard</span>
              </Link>
            )}
            {session?.user ? (
              <Link
                href="/account"
                onClick={() => setMobileMenuOpen(false)}
                className="mobile-nav-link"
              >
                <User size={18} />
                <span>My Account</span>
              </Link>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="mobile-nav-link"
              >
                <User size={18} />
                <span>Sign in / Register</span>
              </Link>
            )}
          </nav>
        </>
      )}
    </>
  );
}
