import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { getUserOrders } from '@/db/queries/orders';
import { formatMoney } from '@/data/catalog';
import { ArrowRight, MapPin, Package, Truck } from 'lucide-react';
import { SubpageHeader } from '@/components/SubpageHeader';

function getStatusPillClass(status: string): string {
  switch (status) {
    case 'delivered':
      return 'bg-volt text-ink';
    case 'cancelled':
      return 'bg-ember/15 text-ember';
    case 'shipped':
    case 'processing':
    case 'confirmed':
      return 'bg-ink text-bone';
    default:
      return 'bg-bone-2 text-ink';
  }
}

export default async function AccountOrdersPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    redirect('/?auth=login&next=/account/orders');
  }

  const user = session.user as { id: string; email: string; name?: string | null };
  // Strictly scoped to the authenticated user ID
  const orders = await getUserOrders(user.id);

  return (
    <div className="min-h-screen bg-bone text-ink">
      <SubpageHeader active="orders" showAccountNav />

      <main className="mx-auto max-w-[1160px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pt-10">
        <div className="mb-8 flex flex-col gap-4 border-b border-ink/10 pb-8 lg:mb-10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="label flex items-center gap-3 text-mute">
              <span className="tabular-nums">01</span>
              <span className="h-px w-8 bg-ink/25" />
              <span>Order history</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <h1 className="font-display text-[44px] leading-[0.88] text-ink sm:text-[58px]">
                My Orders
              </h1>
              <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-full bg-ink px-3 font-mono text-[13px] font-semibold tabular-nums text-volt">
                {orders.length}
              </span>
            </div>
            <p className="mt-3 text-[15px] text-mute">
              Track past and active deliveries placed under{' '}
              <span className="font-medium text-ink">{user.email}</span>.
            </p>
          </div>

          <Link
            href="/#shop"
            className="inline-flex h-11 w-fit items-center gap-2 rounded-full bg-paper px-5 text-[13.5px] font-semibold text-ink ring-1 ring-ink/12 transition hover:bg-ink hover:text-bone"
          >
            <span>Browse gear</span>
            <ArrowRight className="size-4" />
          </Link>
        </div>

        {orders.length > 0 ? (
          <div className="flex flex-col gap-5">
            {orders.map((order) => {
              const deliveryLine = [
                order.deliveryAddress.areaTole,
                order.deliveryAddress.ward ? `Ward ${order.deliveryAddress.ward}` : '',
                order.deliveryAddress.municipality,
                order.deliveryAddress.district !== order.deliveryAddress.municipality
                  ? order.deliveryAddress.district
                  : '',
              ]
                .filter(Boolean)
                .join(', ');

              const needsRetry =
                order.paymentMethod !== 'cod' &&
                order.paymentStatus !== 'paid' &&
                order.status !== 'cancelled';

              return (
                <article
                  key={order.id}
                  className="overflow-hidden rounded-[28px] bg-paper p-5 ring-1 ring-ink/8 shadow-[0_12px_40px_-28px_rgba(0,0,0,0.28)] sm:p-7"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink/8 pb-5">
                    <div>
                      <div className="label text-mute">Order reference</div>
                      <h2 className="mt-1 font-mono text-[20px] font-bold tracking-tight text-ink sm:text-[22px]">
                        {order.orderReference}
                      </h2>
                      <p className="mt-1 text-[13px] text-mute">
                        Placed{' '}
                        {new Date(order.createdAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="label rounded-full bg-bone px-3 py-1.5 text-ink/75 ring-1 ring-ink/8">
                        {order.paymentMethod.toUpperCase()} · {order.paymentStatus}
                      </span>
                      <span
                        className={`label rounded-full px-3 py-1.5 font-semibold ${getStatusPillClass(
                          order.status,
                        )}`}
                      >
                        {order.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>

                  <ul className="mt-4 flex flex-col gap-2.5 rounded-[20px] bg-bone/65 p-3 ring-1 ring-ink/6 sm:p-4">
                    {order.items.map((it) => (
                      <li
                        key={it.id}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {it.thumbnail ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={it.thumbnail}
                              alt=""
                              width={48}
                              height={48}
                              className="size-12 shrink-0 rounded-xl bg-paper object-contain p-1 ring-1 ring-ink/8"
                            />
                          ) : (
                            <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-paper text-mute ring-1 ring-ink/8">
                              <Package className="size-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="truncate text-[14px] font-semibold text-ink sm:text-[15px]">
                              {it.productNameSnapshot}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-mute">
                              {it.variantNameSnapshot && (
                                <span className="rounded-full bg-paper px-2 py-0.5 ring-1 ring-ink/8">
                                  {it.variantNameSnapshot}
                                </span>
                              )}
                              <span className="tabular-nums">
                                {it.quantity} × {formatMoney(it.unitPrice)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <strong className="shrink-0 font-mono text-[14px] font-semibold tabular-nums text-ink">
                          {formatMoney(it.lineTotal)}
                        </strong>
                      </li>
                    ))}
                  </ul>

                  {order.shipments && order.shipments.length > 0 && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-bone px-4 py-3 ring-1 ring-ink/8">
                      <div className="flex items-center gap-2.5 text-[13px] text-ink/80">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-volt">
                          <Truck className="size-4" />
                        </span>
                        <span>
                          Tracking:{' '}
                          <strong className="font-mono text-ink">
                            {order.shipments[0].trackingCode || 'Pending'}
                          </strong>
                          {order.shipments[0].currentHub
                            ? ` · ${order.shipments[0].currentHub}`
                            : ''}
                        </span>
                      </div>
                      <span
                        className={`label rounded-full px-3 py-1 font-semibold ${
                          order.shipments[0].status === 'delivered'
                            ? 'bg-volt text-ink'
                            : 'bg-ink text-bone'
                        }`}
                      >
                        {order.shipments[0].statusDisplay}
                      </span>
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-ink/8 pt-4">
                    <div className="flex min-w-0 items-start gap-2 text-[13px] text-mute">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-ink/50" />
                      <span className="line-clamp-2">{deliveryLine}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                      <div className="text-right">
                        <div className="label text-mute">Total</div>
                        <div className="font-mono text-[18px] font-bold tabular-nums leading-tight text-ink">
                          {formatMoney(order.total)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/order-confirmation/${order.orderReference}`}
                          className="inline-flex h-10 items-center rounded-full bg-bone px-4 text-[13px] font-semibold text-ink ring-1 ring-ink/12 transition hover:bg-ink hover:text-bone"
                        >
                          View receipt
                        </Link>

                        {needsRetry && (
                          <Link
                            href={`/checkout/payment-failed?orderRef=${order.orderReference}&reason=retry_payment`}
                            className="inline-flex h-10 items-center rounded-full bg-ink px-4 text-[13px] font-semibold text-volt transition hover:bg-ink-2"
                          >
                            Pay / Retry
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center rounded-[28px] bg-paper px-6 py-16 text-center ring-1 ring-ink/8">
            <span className="grid size-14 place-items-center rounded-full bg-volt text-ink">
              <Package className="size-6" strokeWidth={2.2} />
            </span>
            <h2 className="mt-5 font-display text-[30px] leading-none text-ink">
              No orders yet
            </h2>
            <p className="mt-2.5 max-w-[380px] text-[14.5px] text-mute">
              Once you place your first order, receipts, status updates, and
              tracking details will show up right here.
            </p>
            <Link
              href="/#shop"
              className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[14px] font-semibold text-volt transition hover:bg-ink-2 active:scale-[0.98]"
            >
              <span>Explore collection</span>
              <ArrowRight className="size-4" />
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
