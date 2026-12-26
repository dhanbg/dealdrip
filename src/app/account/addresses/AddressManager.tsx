'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { saveAddressAction, deleteAddressAction } from '@/app/actions/addresses';
import { UpayaAreaPicker, type UpayaAreaOption } from '@/components/UpayaAreaPicker';
import { EASE } from '@/components/ui';
import { MapPin, Phone, Plus, Trash2, X } from 'lucide-react';

interface AddressRecord {
  id: string;
  fullName: string;
  phone: string;
  province: string;
  district: string;
  municipality: string;
  ward: string;
  areaTole: string;
  streetLandmark: string | null;
  deliveryInstructions: string | null;
  upayaLocationId: number | null;
  upayaAreaId: number | null;
  upayaAreaName: string | null;
  isDefault: boolean;
}

const INPUT_CLASS =
  'h-11 w-full rounded-xl bg-bone/65 px-3.5 text-[16px] text-ink ring-1 ring-ink/12 transition focus:bg-paper focus:outline-none focus:ring-2 focus:ring-ink disabled:opacity-60 sm:text-[14px]';

export function AddressManager({
  initialAddresses,
}: {
  initialAddresses: AddressRecord[];
}) {
  const router = useRouter();
  const [showAddForm, setShowAddForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [ward, setWard] = useState('');
  const [areaTole, setAreaTole] = useState('');
  const [streetLandmark, setStreetLandmark] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [upayaArea, setUpayaArea] = useState<UpayaAreaOption | null>(null);
  const [isDefault, setIsDefault] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !phone || !upayaArea || !areaTole) {
      toast.error('Please enter name, phone, delivery zone, and street/tole.');
      return;
    }

    const derivedCity = upayaArea.hubName
      ? upayaArea.hubName.replace(/\s*hub\s*$/i, '').trim()
      : upayaArea.locationName;

    setLoading(true);
    try {
      const res = await saveAddressAction({
        fullName,
        phone,
        province: derivedCity || 'Nepal',
        district: derivedCity || upayaArea.locationName,
        municipality: upayaArea.locationName,
        ward: ward.trim(),
        areaTole: areaTole.trim(),
        streetLandmark,
        deliveryInstructions,
        upayaLocationId: upayaArea.locationId,
        upayaAreaId: upayaArea.id,
        upayaAreaName: upayaArea.searchTitle,
        isDefault,
      });

      if (res.success) {
        toast.success('Address saved successfully!');
        setShowAddForm(false);
        setFullName('');
        setPhone('');
        setWard('');
        setAreaTole('');
        setStreetLandmark('');
        setDeliveryInstructions('');
        setUpayaArea(null);
        setIsDefault(false);
        router.refresh();
      } else {
        toast.error(res.error || 'Failed to save address.');
      }
    } catch {
      toast.error('Failed to save address.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await deleteAddressAction(id);
      if (res.success) {
        toast.info('Address removed.');
        router.refresh();
      } else {
        toast.error(res.error || 'Failed to remove address.');
      }
    } catch {
      toast.error('Failed to remove address.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className={`inline-flex h-12 items-center gap-2 rounded-full px-5 text-[14px] font-semibold transition active:scale-[0.98] ${
            showAddForm
              ? 'bg-paper text-ink ring-1 ring-ink/15 hover:bg-bone-2'
              : 'bg-ink text-volt shadow-[0_8px_24px_-12px_rgba(0,0,0,0.4)] hover:bg-ink-2'
          }`}
        >
          {showAddForm ? (
            <>
              <X className="size-4" />
              <span>Cancel</span>
            </>
          ) : (
            <>
              <Plus className="size-4" strokeWidth={2.5} />
              <span>Add new address</span>
            </>
          )}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {showAddForm && (
          <motion.section
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="mb-8 rounded-[28px] bg-paper p-6 ring-1 ring-ink/10 shadow-[0_16px_50px_-30px_rgba(0,0,0,0.3)] sm:p-8"
          >
            <div className="mb-6 flex items-center justify-between gap-3">
              <div>
                <div className="label text-mute">New destination</div>
                <h2 className="mt-1 text-[22px] font-bold tracking-tight text-ink">
                  Add Delivery Address
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="grid size-9 place-items-center rounded-full bg-ink/6 text-ink transition hover:bg-ink hover:text-bone"
                aria-label="Close address form"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-ink">
                  Recipient Name <span className="text-ember">*</span>
                </span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Aarav Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-ink">
                  Nepal Phone Number <span className="text-ember">*</span>
                </span>
                <input
                  type="tel"
                  required
                  placeholder="98XXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <div className="sm:col-span-2">
                <UpayaAreaPicker
                  selectedAreaId={upayaArea?.id}
                  selectedAreaName={upayaArea?.searchTitle}
                  onSelect={(area) => {
                    setUpayaArea(area);
                    if (area && !areaTole) setAreaTole(area.name);
                  }}
                  theme="storefront"
                  label="Delivery Zone *"
                />
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-ink">
                  Street / Tole / House # <span className="text-ember">*</span>
                </span>
                <input
                  type="text"
                  required
                  placeholder="e.g. House 12, New Baneshwor"
                  value={areaTole}
                  onChange={(e) => setAreaTole(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold text-ink">
                  Ward Number <span className="font-normal text-mute">(Optional)</span>
                </span>
                <input
                  type="text"
                  placeholder="e.g. 3"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="text-[13px] font-semibold text-ink">
                  Landmark <span className="font-normal text-mute">(Optional)</span>
                </span>
                <input
                  type="text"
                  placeholder="e.g. Opposite Standard Chartered Bank"
                  value={streetLandmark}
                  onChange={(e) => setStreetLandmark(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="text-[13px] font-semibold text-ink">
                  Delivery Instructions{' '}
                  <span className="font-normal text-mute">(Optional)</span>
                </span>
                <textarea
                  rows={2}
                  placeholder="e.g. Call before arrival"
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  className="w-full rounded-xl bg-bone/65 px-3.5 py-2.5 text-[16px] text-ink ring-1 ring-ink/12 transition focus:bg-paper focus:outline-none focus:ring-2 focus:ring-ink sm:text-[14px]"
                />
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 pt-1 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="size-4 accent-ink"
                />
                <span className="text-[13.5px] font-medium text-ink">
                  Set as default delivery address
                </span>
              </label>

              <div className="mt-2 flex items-center justify-end gap-2.5 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="inline-flex h-11 items-center rounded-full bg-bone px-5 text-[13.5px] font-semibold text-ink ring-1 ring-ink/12 transition hover:bg-bone-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-11 items-center rounded-full bg-ink px-6 text-[13.5px] font-semibold text-volt transition hover:bg-ink-2 disabled:opacity-60"
                >
                  {loading ? 'Saving...' : 'Save Address'}
                </button>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {initialAddresses.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {initialAddresses.map((addr) => (
            <article
              key={addr.id}
              className={`flex flex-col justify-between rounded-[28px] bg-paper p-6 transition ${
                addr.isDefault
                  ? 'ring-2 ring-ink shadow-[0_14px_38px_-24px_rgba(0,0,0,0.32)]'
                  : 'ring-1 ring-ink/8'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-bone text-ink ring-1 ring-ink/8">
                      <MapPin className="size-4" />
                    </span>
                    <h2 className="text-[16px] font-bold tracking-tight text-ink">
                      {addr.fullName}
                    </h2>
                  </div>

                  {addr.isDefault && (
                    <span className="label rounded-full bg-volt px-2.5 py-1 font-semibold text-ink">
                      Default
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-col gap-1.5 text-[13.5px] leading-relaxed text-ink/75">
                  <div className="inline-flex items-center gap-2 font-medium text-ink">
                    <Phone className="size-3.5 text-mute" />
                    <span className="tabular-nums">{addr.phone}</span>
                  </div>
                  <div>
                    {[addr.areaTole, addr.ward ? `Ward ${addr.ward}` : '']
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                  <div>
                    {[
                      addr.municipality,
                      addr.district !== addr.municipality ? addr.district : '',
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                  {addr.streetLandmark && (
                    <div className="text-mute">Landmark: {addr.streetLandmark}</div>
                  )}
                  {addr.deliveryInstructions && (
                    <div className="text-mute">
                      Note: {addr.deliveryInstructions}
                    </div>
                  )}
                  {addr.upayaAreaName && (
                    <div className="mt-2">
                      <span className="label inline-flex items-center rounded-full bg-bone px-2.5 py-1 text-ink/75 ring-1 ring-ink/8">
                        Zone: {addr.upayaAreaName}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-end border-t border-ink/8 pt-3.5">
                <button
                  type="button"
                  onClick={() => handleDelete(addr.id)}
                  disabled={deletingId === addr.id}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-mute transition hover:bg-ember/10 hover:text-ember disabled:opacity-50"
                  title="Delete address"
                >
                  <Trash2 className="size-3.5" />
                  <span>{deletingId === addr.id ? 'Removing...' : 'Remove'}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center rounded-[28px] bg-paper px-6 py-16 text-center ring-1 ring-ink/8">
          <span className="grid size-14 place-items-center rounded-full bg-volt text-ink">
            <MapPin className="size-6" strokeWidth={2.2} />
          </span>
          <h2 className="mt-5 font-display text-[30px] leading-none text-ink">
            No saved addresses
          </h2>
          <p className="mt-2.5 max-w-[380px] text-[14.5px] text-mute">
            Add your home or office delivery location for faster checkout across
            Nepal.
          </p>
          {!showAddForm && (
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[14px] font-semibold text-volt transition hover:bg-ink-2 active:scale-[0.98]"
            >
              <Plus className="size-4" strokeWidth={2.5} />
              <span>Add your first address</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
