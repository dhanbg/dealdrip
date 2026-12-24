'use client';

import { useEffect, useMemo, useRef, useState, useCallback, type ReactNode } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { findProduct, FREE_SHIPPING } from '@/data/products';
import { NEPAL_PROVINCES } from '@/data/nepalLocations';
import {
  checkoutFormSchema,
  PAYMENT_METHODS,
  type CheckoutFormValues,
} from '@/types/checkout';
import { submitOrderAction } from '@/app/actions/checkout';
import { getUserAddressesAction } from '@/app/actions/addresses';
import { authClient } from '@/lib/auth-client';
import { useShop } from '@/store/shop';
import {
  selectCartSubtotal,
  selectCartTotalCount,
  useCartStore,
} from '@/store/useCartStore';
import { money } from '@/lib/format';
import { useEscape, useIsDesktop, useScrollLock } from '@/lib/hooks';
import {
  trackMetaInitiateCheckout,
  trackMetaPurchase,
} from '@/lib/meta-pixel';
import { scrollToId } from '@/lib/scroll';
import { EASE, Roll } from './ui';
import { NpsInstrumentPicker } from './NpsInstrumentPicker';
import { UpayaAreaPicker, type UpayaAreaOption } from './UpayaAreaPicker';

interface LiveShippingQuote {
  available: boolean;
  configured: boolean;
  estimatedCourierCharge: number | null;
  shippingAmount: number;
  freeShippingApplied: boolean;
  freeShippingThreshold: number;
  totalWeightKg: number;
  reason?: string;
}

interface SavedAddress {
  id: string;
  label?: string | null;
  fullName?: string;
  phone?: string;
  province?: string;
  district?: string;
  municipality?: string;
  ward?: string;
  areaTole?: string;
  streetLandmark?: string | null;
  deliveryInstructions?: string | null;
  upayaLocationId?: number | null;
  upayaAreaId?: number | null;
  upayaAreaName?: string | null;
}

export function CartDrawer() {
  const open = useCartStore((s) => s.isDrawerOpen);
  return <AnimatePresence>{open && <Drawer key="drawer" />}</AnimatePresence>;
}

function Drawer() {
  const step = useShop((s) => s.cartStep);
  const setStep = useShop((s) => s.setCartStep);
  const close = useShop((s) => s.closeCart);
  const isHydrated = useCartStore((s) => s.isHydrated);
  const rawCount = useCartStore(selectCartTotalCount);
  const count = isHydrated ? rawCount : 0;
  const desktop = useIsDesktop();
  const drag = useDragControls();
  useScrollLock(true);
  useEscape(true, close);

  const title =
    step === 'bag'
      ? 'Your bag'
      : step === 'checkout'
        ? 'Nepal checkout'
        : 'Order placed';

  return (
    <>
      <motion.div
        className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[3px]"
        onClick={close}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92svh] flex-col overflow-hidden rounded-t-[30px] bg-bone text-ink shadow-2xl lg:inset-y-3 lg:left-auto lg:right-3 lg:max-h-none lg:w-[480px] lg:rounded-[30px]"
        initial={desktop ? { x: '110%' } : { y: '100%' }}
        animate={{ x: 0, y: 0 }}
        exit={desktop ? { x: '110%' } : { y: '100%' }}
        transition={{ type: 'spring', stiffness: 260, damping: 32 }}
        drag={desktop ? false : 'y'}
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 110 || info.velocity.y > 600) close();
        }}
      >
        <div
          className="shrink-0 touch-none px-5 pt-3 lg:px-6 lg:pt-5"
          onPointerDown={(e) => drag.start(e)}
        >
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-ink/15 lg:hidden" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {step === 'checkout' && (
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="grid size-9 place-items-center rounded-full bg-ink/[0.06] transition hover:bg-ink/10"
                  aria-label="Back to bag"
                >
                  <ArrowLeft className="size-4" />
                </button>
              )}
              <h2 className="font-display text-[28px] lg:text-[30px]">
                {title}
              </h2>
              {step === 'bag' && (
                <span className="mt-1 font-mono text-[13px] text-ink/50">
                  ({count})
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={close}
              autoFocus
              className="grid size-10 place-items-center rounded-full bg-ink/[0.06] transition active:scale-90"
              aria-label="Close bag"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            className="flex min-h-0 flex-1 flex-col"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.28, ease: EASE }}
          >
            {step === 'bag' && <BagStep />}
            {step === 'checkout' && <CheckoutStep />}
            {step === 'success' && <SuccessStep />}
          </motion.div>
        </AnimatePresence>
      </motion.aside>
    </>
  );
}

function Scroll({ children }: { children: ReactNode }) {
  return (
    <div
      data-lenis-prevent
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 lg:px-6"
    >
      {children}
    </div>
  );
}

function BagStep() {
  const products = useShop((s) => s.products);
  const add = useShop((s) => s.add);
  const close = useShop((s) => s.closeCart);
  const open = useShop((s) => s.openProduct);
  const setStep = useShop((s) => s.setCartStep);

  const itemsMap = useCartStore((s) => s.items);
  const isHydrated = useCartStore((s) => s.isHydrated);
  const rawSubtotal = useCartStore(selectCartSubtotal);
  const increment = useCartStore((s) => s.incrementQuantity);
  const decrement = useCartStore((s) => s.decrementQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const closeDrawer = useCartStore((s) => s.closeDrawer);

  const cartItems = useMemo(
    () => (isHydrated ? Object.values(itemsMap) : []),
    [isHydrated, itemsMap],
  );
  const subtotal = isHydrated ? rawSubtotal : 0;

  const left = Math.max(0, FREE_SHIPPING - subtotal);
  const upsell = useMemo(
    () =>
      products
        .filter(
          (p) =>
            p.price <= 1200 &&
            !cartItems.some((l) => l.productId === p.dbId),
        )
        .slice(0, 2),
    [products, cartItems],
  );

  if (cartItems.length === 0) {
    return (
      <Scroll>
        <div className="py-8 text-center">
          <div className="font-display text-[44px] leading-[0.9]">
            Empty bag.
          </div>
          <div className="font-serif text-[34px] italic leading-none">
            Let’s fix that.
          </div>
          <button
            onClick={() => {
              close();
              setTimeout(() => scrollToId('shop'), 420);
            }}
            className="group mx-auto mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[14px] font-semibold text-bone"
          >
            <Roll>Shop the drop</Roll> <ArrowRight className="size-4" />
          </button>
        </div>
        <div className="label mt-4 text-ink/50">Trending right now</div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {products.slice(0, 3).map((p) => (
            <button
              key={p.slug}
              onClick={() => open(p.slug)}
              className="text-left"
            >
              <span
                className="block aspect-square rounded-[16px]"
                style={{ background: p.theme.bg }}
              >
                <img
                  src={p.image}
                  alt=""
                  className="h-full w-full object-contain p-2"
                />
              </span>
              <span className="mt-1.5 block truncate text-[12px] font-semibold">
                {p.name}
              </span>
              <span className="block font-mono text-[11px] text-ink/60">
                {money(p.price)}
              </span>
            </button>
          ))}
        </div>
      </Scroll>
    );
  }

  return (
    <>
      <Scroll>
        <div className="rounded-[18px] bg-paper p-3.5 ring-1 ring-ink/5">
          <div className="text-[13px] font-medium">
            {left > 0 ? (
              <>
                Add <b>{money(left)}</b> more for priority free delivery
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Check className="size-4" /> Priority Nepal delivery unlocked
              </span>
            )}
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-ink/10">
            <motion.div
              className="h-full origin-left rounded-full bg-ink"
              animate={{ scaleX: Math.min(1, subtotal / FREE_SHIPPING) }}
              transition={{ duration: 0.6, ease: EASE }}
            />
          </div>
        </div>

        <ul className="mt-4 divide-y divide-ink/10">
          <AnimatePresence initial={false}>
            {cartItems.map((line) => {
              const p = findProduct(products, line.productId);
              const bg = p?.theme.bg ?? '#e2ddd4';
              const compareAt = p?.compareAt ?? 0;
              return (
                <motion.li
                  key={line.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  className="overflow-hidden"
                >
                  <div className="flex gap-3 py-3">
                    <button
                      onClick={() => p && open(p.slug, line.variantId)}
                      className="size-[84px] shrink-0 rounded-[16px]"
                      style={{ background: bg }}
                      aria-label={`View ${line.name}`}
                    >
                      <img
                        src={p?.image || line.thumbnail}
                        alt=""
                        className="h-full w-full object-contain p-1.5"
                      />
                    </button>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-[15px] font-bold [font-stretch:106%]">
                            {p?.name || line.name}
                          </div>
                          <div className="label flex items-center gap-1.5 text-ink/50">
                            {line.color && (
                              <span
                                className="inline-block size-2 rounded-full ring-1 ring-ink/20"
                                style={{ backgroundColor: line.color }}
                              />
                            )}
                            <span>
                              {line.variantName || p?.variant || 'Standard'}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[15px] font-[800] tabular-nums">
                            {money(line.price * line.quantity)}
                          </div>
                          {compareAt > line.price && (
                            <s className="text-[11px] tabular-nums text-ink/40">
                              {money(compareAt * line.quantity)}
                            </s>
                          )}
                        </div>
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="flex h-9 items-center rounded-full bg-ink/[0.06]">
                          <button
                            onClick={() =>
                              line.quantity <= 1
                                ? removeItem(line.id)
                                : decrement(line.id)
                            }
                            className="grid h-full w-9 place-items-center"
                            aria-label={`Decrease ${line.name} quantity`}
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <span className="w-5 text-center font-mono text-[13px] tabular-nums">
                            {line.quantity}
                          </span>
                          <button
                            onClick={() => increment(line.id)}
                            className="grid h-full w-9 place-items-center"
                            aria-label={`Increase ${line.name} quantity`}
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                        <button
                          onClick={() => removeItem(line.id)}
                          className="grid size-9 place-items-center rounded-full text-ink/50 transition hover:bg-ink/5 hover:text-ink"
                          aria-label={`Remove ${line.name}`}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>

        {upsell.length > 0 && (
          <div className="mt-3">
            <div className="label text-ink/50">Complete the setup</div>
            <div className="mt-2 space-y-2">
              {upsell.map((p) => (
                <div
                  key={p.slug}
                  className="flex items-center gap-3 rounded-[18px] bg-paper p-2 pr-3 ring-1 ring-ink/5"
                >
                  <span
                    className="size-12 shrink-0 rounded-[12px]"
                    style={{ background: p.theme.bg }}
                  >
                    <img
                      src={p.image}
                      alt=""
                      className="h-full w-full object-contain p-1"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold">
                      {p.name}{' '}
                      <span className="text-ink/50">{p.variant}</span>
                    </div>
                    <div className="font-mono text-[12px] text-ink/60">
                      {money(p.price)}
                    </div>
                  </div>
                  <button
                    onClick={() => add(p.slug)}
                    className="inline-flex h-9 items-center gap-1 rounded-full bg-ink px-3 text-[12px] font-semibold text-bone"
                  >
                    <Plus className="size-3.5" /> Add
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </Scroll>
      <div className="shrink-0 border-t border-ink/10 bg-bone px-5 pb-safe pt-4 lg:px-6 lg:pb-6">
        <dl className="space-y-1.5 text-[14px]">
          <div className="flex justify-between">
            <dt className="text-ink/60">Subtotal</dt>
            <dd className="tabular-nums">{money(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink/60">Nepal Shipping</dt>
            <dd className="text-[13px] text-ink/70">Free across Nepal</dd>
          </div>
          <div className="flex justify-between border-t border-ink/10 pt-2 text-[16px] font-bold">
            <dt>Total</dt>
            <dd className="tabular-nums">{money(subtotal)}</dd>
          </div>
        </dl>
        <button
          onClick={() => setStep('checkout')}
          className="group mt-4 inline-flex h-14 w-full items-center justify-between rounded-full bg-ink pl-6 pr-2 text-[15px] font-semibold text-bone active:scale-[0.99]"
        >
          <Roll>Checkout</Roll>
          <span className="flex items-center gap-3">
            <span className="font-mono tabular-nums">{money(subtotal)}</span>
            <span className="grid size-10 place-items-center rounded-full bg-volt text-ink">
              <ArrowRight className="size-5" />
            </span>
          </span>
        </button>
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="label flex items-center gap-1.5 text-ink/45">
            <Lock className="size-3" /> eSewa · NPS · COD
          </p>
          <Link
            href="/cart"
            onClick={closeDrawer}
            className="label underline decoration-ink/30 underline-offset-4 hover:text-ink"
          >
            View full cart
          </Link>
        </div>
      </div>
    </>
  );
}

function CheckoutStep() {
  const setStep = useShop((s) => s.setCartStep);
  const setLastOrder = useShop((s) => s.setLastOrder);

  const itemsMap = useCartStore((s) => s.items);
  const isHydrated = useCartStore((s) => s.isHydrated);
  const rawSubtotal = useCartStore(selectCartSubtotal);
  const clearCart = useCartStore((s) => s.clearCart);

  const cartItems = useMemo(
    () => (isHydrated ? Object.values(itemsMap) : []),
    [isHydrated, itemsMap],
  );
  const subtotal = isHydrated ? rawSubtotal : 0;
  const totalCount = cartItems.reduce((sum, it) => sum + it.quantity, 0);

  const { data: session } = authClient.useSession();
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [npsLabel, setNpsLabel] = useState<string>('Khalti');
  const [shippingQuote, setShippingQuote] = useState<LiveShippingQuote | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const trackedCheckoutRef = useRef(false);

  useEffect(() => {
    if (!isHydrated || cartItems.length === 0 || trackedCheckoutRef.current) {
      return;
    }
    trackedCheckoutRef.current = true;
    trackMetaInitiateCheckout({
      items: cartItems.map((item) => ({
        id: item.productId,
        quantity: item.quantity,
        itemPrice: item.price,
      })),
      value: subtotal,
      currency: 'NPR',
    });
  }, [isHydrated, cartItems, subtotal]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    mode: 'onBlur',
    defaultValues: {
      fullName: '',
      phone: '',
      email: '',
      province: 'bagmati',
      district: 'Kathmandu',
      municipality: '',
      ward: '',
      areaTole: '',
      streetLandmark: '',
      deliveryInstructions: '',
      paymentMethod: 'cod',
      npsInstrumentCode: 'KHALTIG',
    },
  });

  const handleSelectNpsInstrument = useCallback(
    (code: string, label: string) => {
      setValue('npsInstrumentCode', code);
      setNpsLabel(label);
    },
    [setValue]
  );

  useEffect(() => {
    if (!session?.user) return;
    if (session.user.name && !watch('fullName')) {
      setValue('fullName', session.user.name);
    }
    if (session.user.email && !watch('email')) {
      setValue('email', session.user.email);
    }
    getUserAddressesAction().then((res) => {
      if (res.success && res.addresses && res.addresses.length > 0) {
        setSavedAddresses(res.addresses);
      }
    });
  }, [session, setValue, watch]);

  const selectedProvinceId = watch('province');
  const selectedPaymentMethod = watch('paymentMethod');
  const selectedNpsInstrumentCode = watch('npsInstrumentCode');
  const selectedUpayaAreaId = watch('upayaAreaId');
  const selectedUpayaAreaName = watch('upayaAreaName');
  const selectedUpayaLocationId = watch('upayaLocationId');
  const selectedUpayaLocationName = watch('upayaLocationName');
  const currentProvince =
    NEPAL_PROVINCES.find((p) => p.id === selectedProvinceId) ||
    NEPAL_PROVINCES[2];

  useEffect(() => {
    if (!selectedUpayaAreaId && !selectedUpayaLocationId) {
      setShippingQuote(null);
      return;
    }
    let active = true;
    setLoadingQuote(true);
    fetch('/api/shipping/upaya/rates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        areaId: selectedUpayaAreaId,
        locationId: selectedUpayaLocationId,
        items: cartItems.map((it) => ({
          productId: it.productId,
          variantId: it.variantId,
          quantity: it.quantity,
        })),
      }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json?.success && json.quote) {
          setShippingQuote(json.quote);
        } else {
          setShippingQuote(null);
        }
      })
      .catch(() => {
        if (active) setShippingQuote(null);
      })
      .finally(() => {
        if (active) setLoadingQuote(false);
      });

    return () => {
      active = false;
    };
  }, [selectedUpayaAreaId, selectedUpayaLocationId, cartItems]);

  const handleSelectUpayaArea = (area: UpayaAreaOption | null) => {
    if (!area) {
      setValue('upayaAreaId', undefined as unknown as number, { shouldValidate: true });
      setValue('upayaAreaName', undefined);
      setValue('upayaLocationId', undefined);
      setValue('upayaLocationName', undefined);
      setShippingQuote(null);
      return;
    }
    setValue('upayaAreaId', area.id, { shouldValidate: true });
    setValue('upayaAreaName', area.searchTitle);
    setValue('upayaLocationId', area.locationId);
    setValue('upayaLocationName', area.locationName);
    if (!watch('areaTole')) {
      setValue('areaTole', area.name, { shouldValidate: true });
    }
  };

  const shippingAmount = shippingQuote?.available ? shippingQuote.shippingAmount : 0;
  const displayTotal = subtotal + shippingAmount;

  const applySavedAddress = (addr: SavedAddress) => {
    if (addr.fullName) setValue('fullName', addr.fullName);
    if (addr.phone) setValue('phone', addr.phone);
    if (addr.province) {
      const matched = NEPAL_PROVINCES.find(
        (p) => p.id === addr.province || p.name === addr.province
      );
      setValue('province', matched ? matched.id : addr.province);
    }
    if (addr.district) setValue('district', addr.district);
    if (addr.municipality) setValue('municipality', addr.municipality);
    if (addr.ward) setValue('ward', addr.ward);
    if (addr.areaTole) setValue('areaTole', addr.areaTole);
    if (addr.streetLandmark) setValue('streetLandmark', addr.streetLandmark);
    if (addr.deliveryInstructions) {
      setValue('deliveryInstructions', addr.deliveryInstructions);
    }
    if (addr.upayaAreaId) setValue('upayaAreaId', addr.upayaAreaId, { shouldValidate: true });
    if (addr.upayaLocationId) setValue('upayaLocationId', addr.upayaLocationId);
    if (addr.upayaAreaName) setValue('upayaAreaName', addr.upayaAreaName);
  };

  const onSubmit = async (data: CheckoutFormValues) => {
    if (cartItems.length === 0) {
      setStep('bag');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await submitOrderAction({
        customer: {
          fullName: data.fullName,
          phone: data.phone,
          email: data.email,
        },
        deliveryAddress: {
          country: 'Nepal',
          province: currentProvince.name,
          district: data.district,
          municipality: data.municipality,
          ward: data.ward,
          areaTole: data.areaTole,
          streetLandmark: data.streetLandmark || undefined,
          deliveryInstructions: data.deliveryInstructions || undefined,
          upayaLocationId: selectedUpayaLocationId,
          upayaLocationName: selectedUpayaLocationName,
          upayaAreaId: selectedUpayaAreaId,
          upayaAreaName: selectedUpayaAreaName,
        },
        paymentMethod: data.paymentMethod,
        npsInstrumentCode:
          data.paymentMethod === 'nps' ? data.npsInstrumentCode : undefined,
        items: cartItems.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
        })),
        notes: data.deliveryInstructions || undefined,
      });

      if (!res.success) {
        setErrorMsg(res.error || 'Failed to place order.');
        setSubmitting(false);
        return;
      }

      if (res.paymentInit?.formAction && res.paymentInit?.formData) {
        clearCart();
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = res.paymentInit.formAction;
        Object.entries(res.paymentInit.formData).forEach(([k, v]) => {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = k;
          input.value = String(v);
          form.appendChild(input);
        });
        document.body.appendChild(form);
        form.submit();
        return;
      }

      if (res.paymentInit?.redirectUrl) {
        clearCart();
        window.location.href = res.paymentInit.redirectUrl;
        return;
      }

      const orderRef = res.orderReference || 'DD-ORDER';
      const orderTotal = res.total ?? subtotal;
      const orderCurrency = res.currency ?? 'NPR';
      if (res.orderReference) {
        trackMetaPurchase({
          orderReference: res.orderReference,
          items: cartItems.map((item) => ({
            id: item.productId,
            quantity: item.quantity,
            itemPrice: item.price,
          })),
          value: orderTotal,
          currency: orderCurrency,
        });
      }
      clearCart();
      setLastOrder({
        orderReference: orderRef,
        total: orderTotal,
        count: totalCount,
        email: data.email,
      });
      setStep('success');
      setSubmitting(false);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'A network error occurred while placing your order.';
      setErrorMsg(message);
      setSubmitting(false);
    }
  };

  const inputCls =
    'mt-1 h-11 w-full rounded-xl bg-paper px-3.5 text-[14px] text-ink ring-1 ring-ink/15 outline-none transition focus:ring-2 focus:ring-ink';

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex min-h-0 flex-1 flex-col"
    >
      <Scroll>
        {savedAddresses.length > 0 && (
          <div className="mb-4 rounded-[18px] bg-paper p-3 ring-1 ring-ink/5">
            <div className="label mb-2 flex items-center gap-1.5 text-ink/60">
              <MapPin className="size-3.5" /> Saved Nepal addresses
            </div>
            <div className="flex flex-wrap gap-1.5">
              {savedAddresses.map((addr) => (
                <button
                  key={addr.id}
                  type="button"
                  onClick={() => applySavedAddress(addr)}
                  className="rounded-full bg-bone px-3 py-1.5 text-[12px] font-semibold ring-1 ring-ink/15 transition hover:bg-ink hover:text-bone"
                >
                  {addr.label || addr.district} · {addr.areaTole}
                </button>
              ))}
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-2xl bg-ember/15 p-3 text-[13px] text-ink ring-1 ring-ember/40"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-ember" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <div className="label mb-2 text-ink/50">1 · Contact details</div>
            <div className="space-y-2.5">
              <div>
                <label className="label text-ink/70" htmlFor="cd-name">
                  Full name
                </label>
                <input
                  id="cd-name"
                  {...register('fullName')}
                  placeholder="Aarav Shrestha"
                  className={inputCls}
                />
                {errors.fullName && (
                  <p className="mt-1 text-[12px] text-ember">
                    {errors.fullName.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="label text-ink/70" htmlFor="cd-phone">
                    Nepal phone
                  </label>
                  <input
                    id="cd-phone"
                    type="tel"
                    inputMode="numeric"
                    {...register('phone')}
                    placeholder="98XXXXXXXX"
                    className={inputCls}
                  />
                  {errors.phone && (
                    <p className="mt-1 text-[12px] text-ember">
                      {errors.phone.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="label text-ink/70" htmlFor="cd-email">
                    Email
                  </label>
                  <input
                    id="cd-email"
                    type="email"
                    {...register('email')}
                    placeholder="you@email.com"
                    className={inputCls}
                  />
                  {errors.email && (
                    <p className="mt-1 text-[12px] text-ember">
                      {errors.email.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="label mb-2 text-ink/50">
              2 · Nepal delivery address
            </div>
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="label text-ink/70" htmlFor="cd-province">
                    Province
                  </label>
                  <select
                    id="cd-province"
                    {...register('province', {
                      onChange: (e) => {
                        const prov = NEPAL_PROVINCES.find(
                          (p) => p.id === e.target.value,
                        );
                        if (prov && prov.districts.length > 0) {
                          setValue('district', prov.districts[0]);
                        }
                      },
                    })}
                    className={inputCls}
                  >
                    {NEPAL_PROVINCES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label text-ink/70" htmlFor="cd-district">
                    District
                  </label>
                  <select
                    id="cd-district"
                    {...register('district')}
                    className={inputCls}
                  >
                    {currentProvince.districts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-[1.6fr_0.8fr] gap-2.5">
                <div>
                  <label
                    className="label text-ink/70"
                    htmlFor="cd-municipality"
                  >
                    Municipality / Metro
                  </label>
                  <input
                    id="cd-municipality"
                    {...register('municipality')}
                    placeholder="Kathmandu Metro"
                    className={inputCls}
                  />
                  {errors.municipality && (
                    <p className="mt-1 text-[12px] text-ember">
                      {errors.municipality.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="label text-ink/70" htmlFor="cd-ward">
                    Ward
                  </label>
                  <input
                    id="cd-ward"
                    {...register('ward')}
                    placeholder="3"
                    className={inputCls}
                  />
                  {errors.ward && (
                    <p className="mt-1 text-[12px] text-ember">
                      {errors.ward.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="label text-ink/70" htmlFor="cd-tole">
                  Area / Tole / Chowk
                </label>
                <input
                  id="cd-tole"
                  {...register('areaTole')}
                  placeholder="Jhamsikhel, near Big Mart"
                  className={inputCls}
                />
                {errors.areaTole && (
                  <p className="mt-1 text-[12px] text-ember">
                    {errors.areaTole.message}
                  </p>
                )}
              </div>

              <div>
                <label className="label text-ink/70" htmlFor="cd-landmark">
                  Landmark / notes (optional)
                </label>
                <input
                  id="cd-landmark"
                  {...register('streetLandmark')}
                  placeholder="House color, gate, or delivery time"
                  className={inputCls}
                />
              </div>

              <div>
                <UpayaAreaPicker
                  selectedAreaId={selectedUpayaAreaId}
                  selectedAreaName={selectedUpayaAreaName}
                  onSelect={handleSelectUpayaArea}
                  theme="storefront"
                  label="Upaya Express delivery zone *"
                />
                {errors.upayaAreaId && (
                  <p className="mt-1 text-[12px] text-ember">
                    {errors.upayaAreaId.message}
                  </p>
                )}
                {loadingQuote && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink/60">
                    <Loader2 className="size-3 animate-spin" /> Checking live Upaya rate...
                  </p>
                )}
                {!loadingQuote && shippingQuote?.available && (
                  <p className="mt-1.5 text-[11px] text-ink/70">
                    {shippingQuote.freeShippingApplied ? (
                      <>
                        Live Upaya rate{' '}
                        <s className="text-ink/40">
                          {money(shippingQuote.estimatedCourierCharge ?? 0)}
                        </s>{' '}
                        · <strong className="text-ink">FREE</strong> (over{' '}
                        {money(shippingQuote.freeShippingThreshold)})
                      </>
                    ) : (
                      <>
                        Live Upaya estimate: <strong>{money(shippingQuote.shippingAmount)}</strong>{' '}
                        ({shippingQuote.totalWeightKg} kg est.)
                      </>
                    )}
                  </p>
                )}
                {!loadingQuote && shippingQuote && !shippingQuote.available && shippingQuote.reason && (
                  <p className="mt-1.5 text-[11px] text-ink/55">{shippingQuote.reason}</p>
                )}
              </div>
            </div>
          </div>

          <div>
            <div className="label mb-2 text-ink/50">3 · Payment method</div>
            <div className="space-y-2">
              {PAYMENT_METHODS.filter((m) => m.enabled).map((m) => {
                const active = selectedPaymentMethod === m.id;
                const Icon =
                  m.id === 'cod'
                    ? Banknote
                    : m.id === 'esewa'
                      ? Wallet
                      : CreditCard;
                return (
                  <div key={m.id}>
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl p-3 transition ${
                        active
                          ? 'bg-ink text-bone ring-2 ring-ink'
                          : 'bg-paper text-ink ring-1 ring-ink/10 hover:ring-ink/30'
                      }`}
                    >
                      <input
                        type="radio"
                        value={m.id}
                        {...register('paymentMethod')}
                        className="sr-only"
                      />
                      <span
                        className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${
                          active ? 'bg-volt text-ink' : 'bg-ink/10 text-ink'
                        }`}
                      >
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-bold">{m.title}</span>
                          {m.badge && (
                            <span
                              className={`label rounded-full px-2 py-0.5 text-[9px] ${
                                active
                                  ? 'bg-bone/15 text-volt'
                                  : 'bg-ink/5 text-ink/60'
                              }`}
                            >
                              {m.badge}
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-0.5 text-[12px] leading-snug ${
                            active ? 'text-bone/70' : 'text-ink/60'
                          }`}
                        >
                          {m.description}
                        </p>
                      </div>
                    </label>
                    {m.id === 'nps' && active && (
                      <NpsInstrumentPicker
                        selectedCode={selectedNpsInstrumentCode}
                        onSelect={handleSelectNpsInstrument}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Scroll>

      <div className="shrink-0 border-t border-ink/10 bg-bone px-5 pb-safe pt-4 lg:px-6 lg:pb-6">
        <div className="space-y-1 text-[13px]">
          <div className="flex items-center justify-between text-ink/60">
            <span>Subtotal ({totalCount} item{totalCount === 1 ? '' : 's'})</span>
            <span className="tabular-nums">{money(subtotal)}</span>
          </div>
          <div className="flex items-center justify-between text-ink/60">
            <span>Upaya delivery</span>
            <span className="tabular-nums">
              {loadingQuote ? (
                'Calculating...'
              ) : shippingQuote?.available ? (
                shippingQuote.freeShippingApplied ? (
                  <span className="font-semibold text-ink">FREE</span>
                ) : (
                  money(shippingQuote.shippingAmount)
                )
              ) : subtotal >= FREE_SHIPPING ? (
                <span className="font-semibold text-ink">FREE</span>
              ) : (
                'Select delivery zone'
              )}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-ink/10 pt-1.5 text-[14px] font-semibold text-ink">
            <span>Total</span>
            <span className="text-[18px] font-[800] tabular-nums">
              {money(displayTotal)}
            </span>
          </div>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="mt-3 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink text-[15px] font-semibold text-bone transition active:scale-[0.99] disabled:opacity-50"
        >
          {submitting ? (
            <>
              <Loader2 className="size-5 animate-spin" /> Processing order
            </>
          ) : selectedPaymentMethod === 'cod' ? (
            <>
              <Check className="size-4" /> Place COD order · {money(displayTotal)}
            </>
          ) : (
            <>
              <Lock className="size-4" /> Pay {money(displayTotal)} via{' '}
              {selectedPaymentMethod === 'esewa' ? 'eSewa' : npsLabel}
            </>
          )}
        </button>
      </div>
    </form>
  );
}

function SuccessStep() {
  const order = useShop((s) => s.lastOrder);
  const close = useShop((s) => s.closeCart);

  return (
    <Scroll>
      <div className="flex flex-col items-center py-6 text-center">
        <motion.div
          className="grid size-28 place-items-center rounded-full bg-volt"
          initial={{ scale: 0.4, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 14 }}
        >
          <svg viewBox="0 0 52 52" className="size-14" aria-hidden>
            <motion.path
              d="M14 27 l8 8 l16 -18"
              fill="none"
              stroke="#0f0f10"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.25, duration: 0.5, ease: EASE }}
            />
          </svg>
        </motion.div>
        <h3 className="mt-6 font-display text-[40px] leading-[0.9]">
          It’s dripping
        </h3>
        <p className="font-serif text-[30px] italic leading-none">
          your way.
        </p>
        {order && (
          <div className="mt-6 w-full rounded-[20px] bg-paper p-4 text-left ring-1 ring-ink/5">
            <div className="flex justify-between text-[14px]">
              <span className="text-ink/60">Order</span>
              <span className="font-mono font-semibold">
                {order.orderReference}
              </span>
            </div>
            <div className="mt-1.5 flex justify-between text-[14px]">
              <span className="text-ink/60">Items</span>
              <span className="tabular-nums">{order.count}</span>
            </div>
            <div className="mt-1.5 flex justify-between text-[14px]">
              <span className="text-ink/60">Total (COD)</span>
              <span className="font-semibold tabular-nums">
                {money(order.total)}
              </span>
            </div>
            <p className="mt-3 border-t border-ink/10 pt-3 text-[13px] text-ink/60">
              Confirmation sent to {order.email}. Dispatches across Nepal within
              24 hours.
            </p>
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {order && (
            <Link
              href={`/order-confirmation/${order.orderReference}`}
              onClick={close}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-paper px-5 text-[14px] font-semibold text-ink ring-1 ring-ink/15 transition hover:ring-ink"
            >
              View order details
            </Link>
          )}
          <button
            onClick={close}
            className="group inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[14px] font-semibold text-bone"
          >
            <Roll>Keep shopping</Roll> <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
    </Scroll>
  );
}
