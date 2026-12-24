import type { Metadata } from 'next';
import Link from 'next/link';
import {
  CreditCard,
  Database,
  Lock,
  Mail,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { SubpageHeader } from '@/components/SubpageHeader';

export const metadata: Metadata = {
  title: 'Privacy Policy & Terms — Deal Drip',
  description:
    'Learn how Deal Drip collects, uses, and protects your personal information for orders, support, and account sign-in.',
};

const SECTIONS = [
  {
    id: 'collection',
    index: '01',
    title: 'Information Collection & Use',
    shortLabel: 'Collection & use',
    icon: Database,
    body: 'Deal Drip collects only essential information required to fulfill orders, manage your account, and provide support — such as your full name, delivery address, phone number, and email address.',
  },
  {
    id: 'google',
    index: '02',
    title: 'Google Sign-In Data',
    shortLabel: 'Google Sign-In',
    icon: ShieldCheck,
    body: 'If you choose “Continue with Google,” we receive your basic Google profile information (name, email address, email verification status, and profile image) solely to create and authenticate your Deal Drip customer account, maintain your session, and connect your orders and saved delivery addresses. We do not request access to your Gmail, Drive, Contacts, or other Google services.',
  },
  {
    id: 'protection',
    index: '03',
    title: 'Data Protection & Sharing',
    shortLabel: 'Data protection',
    icon: Lock,
    body: 'We do not sell, rent, or trade your personal information. Customer details are used strictly for account access, parcel dispatch, order status notifications, and customer service. Delivery details are shared only with courier partners as needed to deliver your order.',
  },
  {
    id: 'payments',
    index: '04',
    title: 'Secure Transactions',
    shortLabel: 'Payments',
    icon: CreditCard,
    body: 'Online transactions via eSewa and Nepal Payment Solutions are processed directly through certified, PCI-compliant payment gateways. Deal Drip never stores sensitive banking credentials or payment PINs.',
  },
  {
    id: 'deletion',
    index: '05',
    title: 'Account & Data Deletion',
    shortLabel: 'Deletion requests',
    icon: Trash2,
    body: null,
  },
] as const;

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-bone text-ink">
      <SubpageHeader active="privacy" />

      <main className="mx-auto max-w-[1160px] px-4 pb-24 pt-8 sm:px-6 lg:px-8 lg:pt-12">
        <div className="mb-10 flex flex-col gap-4 border-b border-ink/10 pb-8 lg:mb-12 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="label flex items-center gap-3 text-mute">
              <span className="tabular-nums">01</span>
              <span className="h-px w-8 bg-ink/25" />
              <span>Legal &amp; privacy</span>
            </div>
            <h1 className="mt-3 font-display text-[44px] leading-[0.88] text-ink sm:text-[60px] lg:text-[72px]">
              Privacy &amp; Terms
            </h1>
            <p className="mt-4 max-w-[560px] text-[15px] leading-relaxed text-mute sm:text-[16px]">
              Plain-English breakdown of what we collect, why we need it, and how
              we keep your account and orders safe.
            </p>
          </div>

          <span className="label inline-flex w-fit items-center gap-2 rounded-full bg-paper px-3.5 py-2 text-ink/75 ring-1 ring-ink/10">
            <span className="size-2 rounded-full bg-volt ring-1 ring-ink/20" />
            Updated Dec 24, 2026
          </span>
        </div>

        <div className="grid gap-8 lg:grid-cols-[260px_1fr] lg:items-start">
          <aside className="rounded-[24px] bg-paper p-5 ring-1 ring-ink/8 lg:sticky lg:top-24">
            <div className="label mb-3 text-mute">Contents</div>
            <nav aria-label="Privacy policy sections" className="flex flex-col gap-1">
              {SECTIONS.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13.5px] font-medium text-ink/80 transition hover:bg-bone hover:text-ink"
                >
                  <span className="font-mono text-[11px] tabular-nums text-mute">
                    {s.index}
                  </span>
                  <span>{s.shortLabel}</span>
                </a>
              ))}
            </nav>

            <div className="mt-5 border-t border-ink/8 pt-4">
              <div className="label mb-2 text-mute">Questions?</div>
              <a
                href="mailto:dealdrip.store.np@gmail.com"
                className="inline-flex items-center gap-2 break-all text-[13px] font-semibold text-ink underline decoration-ink/30 underline-offset-4 transition hover:decoration-ink"
              >
                <Mail className="size-3.5 shrink-0" />
                <span>dealdrip.store.np@gmail.com</span>
              </a>
            </div>
          </aside>

          <div className="flex flex-col gap-4">
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              return (
                <section
                  key={s.id}
                  id={s.id}
                  className="scroll-mt-24 rounded-[28px] bg-paper p-6 ring-1 ring-ink/8 sm:p-8"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-ink text-volt">
                      <Icon className="size-[18px]" strokeWidth={2.2} />
                    </span>
                    <div>
                      <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.09em] text-mute">
                        Section {s.index}
                      </div>
                      <h2 className="mt-0.5 text-[19px] font-bold tracking-tight text-ink sm:text-[21px]">
                        {s.title}
                      </h2>
                    </div>
                  </div>

                  {s.body ? (
                    <p className="mt-4 text-[15px] leading-[1.7] text-ink/75">
                      {s.body}
                    </p>
                  ) : (
                    <p className="mt-4 text-[15px] leading-[1.7] text-ink/75">
                      You can request access to, correction of, or deletion of your
                      account and personal data at any time by emailing{' '}
                      <a
                        href="mailto:dealdrip.store.np@gmail.com"
                        className="font-semibold text-ink underline decoration-ink/35 underline-offset-4 transition hover:decoration-ink"
                      >
                        dealdrip.store.np@gmail.com
                      </a>
                      .
                    </p>
                  )}
                </section>
              );
            })}

            <div className="mt-2 flex flex-wrap items-center justify-between gap-4 rounded-[24px] bg-ink px-6 py-5 text-bone">
              <div>
                <div className="label text-bone/50">Need help with an order?</div>
                <p className="mt-1 text-[15px] font-semibold">
                  Reach our team directly in Nepal.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="mailto:dealdrip.store.np@gmail.com"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-volt px-4 text-[13px] font-semibold text-ink transition hover:brightness-95"
                >
                  <Mail className="size-4" />
                  <span>Email support</span>
                </a>
                <Link
                  href="/"
                  className="inline-flex h-10 items-center rounded-full bg-bone/12 px-4 text-[13px] font-semibold text-bone transition hover:bg-bone/20"
                >
                  Back to shop
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
