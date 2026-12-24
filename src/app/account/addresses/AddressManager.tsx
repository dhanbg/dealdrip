'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { saveAddressAction, deleteAddressAction } from '@/app/actions/addresses';
import { UpayaAreaPicker, type UpayaAreaOption } from '@/components/UpayaAreaPicker';
import { MapPin, Plus, Trash2, CheckCircle2 } from 'lucide-react';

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

export function AddressManager({ initialAddresses }: { initialAddresses: AddressRecord[] }) {
  const router = useRouter();
  const [showAddForm, setShowAddForm] = useState(false);
  const [loading, setLoading] = useState(false);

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
      toast.error('Please enter name, phone, Upaya delivery zone, and street/tole.');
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
        // Reset form
        setFullName('');
        setPhone('');
        setWard('');
        setAreaTole('');
        setStreetLandmark('');
        setDeliveryInstructions('');
        setUpayaArea(null);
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
    try {
      const res = await deleteAddressAction(id);
      if (res.success) {
        toast.info('Address removed.');
        router.refresh();
      }
    } catch {
      toast.error('Failed to remove address.');
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          className="button button-lime"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
        >
          <Plus size={16} />
          <span>{showAddForm ? 'Cancel New Address' : 'Add New Nepal Address'}</span>
        </button>
      </div>

      {showAddForm && (
        <div className="form-card" style={{ marginBottom: 32, padding: 28 }}>
          <h2 style={{ fontSize: 18, marginBottom: 18 }}>New Delivery Address</h2>
          <form onSubmit={handleCreate}>
            <div className="form-fields-grid">
              <div className="form-group">
                <label>Recipient Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Aarav Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Nepal Phone Number *</label>
                <input
                  type="tel"
                  required
                  placeholder="98XXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div className="form-group span-full">
                <UpayaAreaPicker
                  selectedAreaId={upayaArea?.id}
                  selectedAreaName={upayaArea?.searchTitle}
                  onSelect={(area) => {
                    setUpayaArea(area);
                    if (area && !areaTole) setAreaTole(area.name);
                  }}
                  theme="storefront"
                  label="Upaya Express Delivery Zone *"
                />
              </div>

              <div className="form-group">
                <label>Street / Tole / House # *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. House 12, New Baneshwor"
                  value={areaTole}
                  onChange={(e) => setAreaTole(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Ward Number (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. 3"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                />
              </div>

              <div className="form-group span-full">
                <label>Landmark (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Opposite Standard Chartered Bank"
                  value={streetLandmark}
                  onChange={(e) => setStreetLandmark(e.target.value)}
                />
              </div>

              <div className="form-group span-full">
                <label>Delivery Instructions (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Call before arrival"
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                />
              </div>

              <div className="form-group span-full" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <input
                  type="checkbox"
                  id="isDefault"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  style={{ width: 'auto' }}
                />
                <label htmlFor="isDefault" style={{ cursor: 'pointer', margin: 0 }}>
                  Set as default delivery address
                </label>
              </div>
            </div>

            <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button
                type="button"
                className="button"
                onClick={() => setShowAddForm(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="button button-lime"
              >
                {loading ? 'Saving...' : 'Save Address'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Address cards list */}
      {initialAddresses.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 18 }}>
          {initialAddresses.map((addr) => (
            <div
              key={addr.id}
              className="form-card"
              style={{
                padding: 22,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                border: addr.isDefault ? '1px solid var(--lime)' : '1px solid var(--line)',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                  <strong>{addr.fullName}</strong>
                  {addr.isDefault && (
                    <span
                      style={{
                        fontSize: 11,
                        padding: '2px 8px',
                        borderRadius: 9999,
                        background: 'rgba(0, 240, 255, 0.1)',
                        color: 'var(--lime)',
                        fontWeight: 600,
                      }}
                    >
                      Default
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  <div>Phone: {addr.phone}</div>
                  <div>
                    {[addr.areaTole, addr.ward ? `Ward ${addr.ward}` : '']
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                  <div>
                    {[addr.municipality, addr.district !== addr.municipality ? addr.district : '']
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                  {addr.streetLandmark && <div style={{ color: 'var(--text-dim)' }}>Landmark: {addr.streetLandmark}</div>}
                  {addr.upayaAreaName && (
                    <div style={{ color: 'var(--lime)', fontSize: 12, marginTop: 4 }}>
                      Upaya Zone: {addr.upayaAreaName}
                    </div>
                  )}
                </div>
              </div>

              <div style={{ marginTop: 18, borderTop: '1px solid var(--line)', paddingTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => handleDelete(addr.id)}
                  className="cart-item-delete-btn"
                  title="Delete address"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="cart-empty-container">
          <div className="empty-symbol">✳</div>
          <h2>No saved addresses</h2>
          <p>You have not saved any Nepal delivery addresses yet.</p>
        </div>
      )}
    </div>
  );
}
