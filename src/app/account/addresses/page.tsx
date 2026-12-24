import React from 'react';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { getUserAddresses } from '@/db/queries/addresses';
import { SubpageHeader } from '@/components/SubpageHeader';
import { AddressManager } from './AddressManager';

export default async function AccountAddressesPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    redirect('/?auth=login&next=/account/addresses');
  }

  const user = session.user as { id: string };
  const addresses = await getUserAddresses(user.id);

  return (
    <div className="min-h-screen bg-bone text-ink">
      <SubpageHeader active="addresses" showAccountNav />

      <main className="mx-auto max-w-[1160px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pt-10">
        <div className="mb-8 border-b border-ink/10 pb-8 lg:mb-10">
          <div className="label flex items-center gap-3 text-mute">
            <span className="tabular-nums">02</span>
            <span className="h-px w-8 bg-ink/25" />
            <span>Saved destinations</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[44px] leading-[0.88] text-ink sm:text-[58px]">
              Addresses
            </h1>
            <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-full bg-ink px-3 font-mono text-[13px] font-semibold tabular-nums text-volt">
              {addresses.length}
            </span>
          </div>
          <p className="mt-3 text-[15px] text-mute">
            Save doorstep delivery destinations across all 7 provinces for faster
            checkout.
          </p>
        </div>

        <AddressManager initialAddresses={addresses} />
      </main>
    </div>
  );
}
