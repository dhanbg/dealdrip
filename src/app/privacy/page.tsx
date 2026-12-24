import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy & Terms — Deal Drip',
  description:
    'Learn how Deal Drip collects, uses, and protects your personal information for orders, support, and account sign-in.',
};

export default function PrivacyPage() {
  return (
    <div className="cart-page-wrapper">
      <header className="checkout-minimal-header">
        <div className="checkout-header-inner">
          <Link href="/" className="wordmark" aria-label="Deal Drip home">
            <img src="/assets/logo.png" alt="" className="brand-logo" width="28" height="28" />
            <span>DEAL DRIP</span>
          </Link>
          <Link href="/" className="checkout-back-link">
            <ArrowLeft size={16} />
            <span>Return to Store</span>
          </Link>
        </div>
      </header>

      <main className="cart-page-container" style={{ maxWidth: 760, paddingTop: 48, paddingBottom: 72 }}>
        <div className="form-card" style={{ padding: '40px 36px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <ShieldCheck size={28} style={{ color: 'var(--lime)', flexShrink: 0 }} />
            <span className="eyebrow">LEGAL & PRIVACY</span>
          </div>
          <h1 style={{ fontSize: 32, letterSpacing: '-0.8px', marginBottom: 8 }}>
            Privacy Policy &amp; Terms
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 32 }}>
            Last updated: December 24, 2026
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 24, fontSize: 15, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
            <section>
              <h2 style={{ fontSize: 18, color: 'var(--text-primary)', marginBottom: 8 }}>
                1. Information Collection &amp; Use
              </h2>
              <p>
                Deal Drip collects only essential information required to fulfill orders, manage your
                account, and provide support — such as your full name, delivery address, phone
                number, and email address.
              </p>
            </section>

            <section>
              <h2 style={{ fontSize: 18, color: 'var(--text-primary)', marginBottom: 8 }}>
                2. Google Sign-In Data
              </h2>
              <p>
                If you choose &ldquo;Continue with Google,&rdquo; we receive your basic Google
                profile information (name, email address, email verification status, and profile
                image) solely to create and authenticate your Deal Drip customer account, maintain
                your session, and connect your orders and saved delivery addresses. We do not
                request access to your Gmail, Drive, Contacts, or other Google services.
              </p>
            </section>

            <section>
              <h2 style={{ fontSize: 18, color: 'var(--text-primary)', marginBottom: 8 }}>
                3. Data Protection &amp; Sharing
              </h2>
              <p>
                We do not sell, rent, or trade your personal information. Customer details are used
                strictly for account access, parcel dispatch, order status notifications, and
                customer service. Delivery details are shared only with courier partners as needed
                to deliver your order.
              </p>
            </section>

            <section>
              <h2 style={{ fontSize: 18, color: 'var(--text-primary)', marginBottom: 8 }}>
                4. Secure Transactions
              </h2>
              <p>
                Online transactions via eSewa and Nepal Payment Solutions are processed directly
                through certified, PCI-compliant payment gateways. Deal Drip never stores sensitive
                banking credentials or payment PINs.
              </p>
            </section>

            <section>
              <h2 style={{ fontSize: 18, color: 'var(--text-primary)', marginBottom: 8 }}>
                5. Account &amp; Data Deletion Requests
              </h2>
              <p>
                You can request access to, correction of, or deletion of your account and personal
                data at any time by emailing{' '}
                <a
                  href="mailto:dealdrip.store.np@gmail.com"
                  style={{ color: 'var(--lime)', textDecoration: 'underline' }}
                >
                  dealdrip.store.np@gmail.com
                </a>
                .
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
