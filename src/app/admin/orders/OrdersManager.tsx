'use client';

import React, { useState } from 'react';
import { updateOrderStatusAction } from '@/app/actions/admin';
import { recheckPaymentStatusAction } from '@/app/actions/payments';
import {
  addShipmentCommentAction,
  dispatchOrdersToUpayaAction,
  getUpayaCategoriesAction,
  syncShipmentTrackingAction,
  updateShipmentCodAction,
} from '@/app/actions/shipping';
import {
  UPAYA_ORDER_TYPES,
  UPAYA_SERVICE_TYPES,
} from '@/lib/shipping/upaya/config';
import { UpayaAreaPicker, type UpayaAreaOption } from '@/components/UpayaAreaPicker';
import { formatMoney } from '@/data/catalog';
import { toast } from 'sonner';
import type { UpayaOrderType } from '@/lib/shipping/upaya/types';

import {
  Search,
  Eye,
  CheckCircle,
  Truck,
  AlertCircle,
  X,
  MapPin,
  CreditCard,
  Package,
  RotateCw,
  ShieldCheck,
  Send,
  MessageSquare,
} from 'lucide-react';

interface OrderItemSnapshot {
  id: string;
  productNameSnapshot: string;
  variantNameSnapshot: string | null;
  skuSnapshot: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  thumbnail: string | null;
}

interface ShipmentSnapshot {
  id: string;
  orderId: string;
  orderType: string;
  orderReferenceId: string;
  trackingCode: string | null;
  status: string;
  statusDisplay: string;
  isFinal: boolean;
  environment: string;
  serviceTypeId: number;
  productCategoryId: number;
  areaId: number;
  areaName: string | null;
  currentHub: string | null;
  codAmount: number;
  declaredValue: number;
  weightKg: number;
  estimatedCharge: number | null;
  actualServiceCharge: number | null;
  serviceChargeStatus: string | null;
  codSettlementStatus: string | null;
  chargeableWeightLabel: string | null;
  trackingHistory: Array<{
    createdAt: string;
    status: string;
    activityType: string;
    activityBy: string;
    hubName: string;
  }>;
  comments: Array<{
    userName: string;
    comment: string;
    isClient: boolean;
    commentedAt?: string;
  }>;
  proof?: {
    proofOfPickup?: { signature: string; images: string[] };
    proofOfDelivery?: { signature: string; images: string[] };
    proofOfReturn?: { signature: string; images: string[] };
  } | null;
  lastError: string | null;
  lastSyncedAt: string | null;
  createdAt: string;
}

interface PaymentSnapshot {
  id: string;
  provider: string;
  status: string;
  amount: number;
  providerReference?: string | null;
  providerTransactionId?: string | null;
}

interface OrderRecord {
  id: string;
  orderReference: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  subtotal: number;
  shippingAmount: number;
  total: number;
  deliveryAddress: {
    country: string;
    province: string;
    district: string;
    municipality: string;
    ward: string;
    areaTole: string;
    streetLandmark?: string;
    deliveryInstructions?: string;
    upayaLocationId?: number;
    upayaLocationName?: string;
    upayaAreaId?: number;
    upayaAreaName?: string;
  };
  notes: string | null;
  createdAt: string;
  items: OrderItemSnapshot[];
  payments: PaymentSnapshot[];
  shipments?: ShipmentSnapshot[];
}

const ORDER_STATUS_TRANSITIONS: Record<string, string[]> = {
  pending_confirmation: ['confirmed', 'cancelled'],
  pending_payment: ['cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

const DEFAULT_UPAYA_CATEGORIES: Record<string, string> = {
  '5': 'Electronic and Gadgets',
  '1': 'Clothing and Apparels',
  '2': 'Bags and Accessories',
  '15': 'Documents',
};

export function OrdersManager({ initialOrders }: { initialOrders: OrderRecord[] }) {
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isBatchDispatching, setIsBatchDispatching] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [isRecheckingPayment, setIsRecheckingPayment] = useState(false);

  // Upaya single-order dispatch modal state
  const [upayaCategories, setUpayaCategories] = useState<Record<string, string>>(DEFAULT_UPAYA_CATEGORIES);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [dispatchArea, setDispatchArea] = useState<UpayaAreaOption | null>(null);
  const [dispatchServiceTypeId, setDispatchServiceTypeId] = useState(3);
  const [dispatchCategoryId, setDispatchCategoryId] = useState(5);
  const [dispatchOrderType, setDispatchOrderType] = useState<UpayaOrderType>('delivery_order');
  const [dispatchWeight, setDispatchWeight] = useState('0.5');
  const [dispatchCodOverride, setDispatchCodOverride] = useState('');
  const [dispatchNote, setDispatchNote] = useState('');
  // Exchange fields
  const [retName, setRetName] = useState('');
  const [retWeight, setRetWeight] = useState('0.5');
  const [retCategoryId, setRetCategoryId] = useState(5);
  const [retValue, setRetValue] = useState('');
  const [retDesc, setRetDesc] = useState('');
  const [isDispatching, setIsDispatching] = useState(false);

  // Shipment management state
  const [syncingShipmentId, setSyncingShipmentId] = useState<string | null>(null);
  const [codEditMap, setCodEditMap] = useState<Record<string, string>>({});
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});

  const openOrderModal = (ord: OrderRecord) => {
    setSelectedOrder(ord);
    setActionError(null);
    setActionSuccess(null);
    if (ord.deliveryAddress.upayaAreaId) {
      setDispatchArea({
        id: ord.deliveryAddress.upayaAreaId,
        locationId: ord.deliveryAddress.upayaLocationId || 0,
        name: ord.deliveryAddress.upayaAreaName || ord.deliveryAddress.areaTole,
        searchTitle: ord.deliveryAddress.upayaAreaName || ord.deliveryAddress.areaTole,
        locationName: ord.deliveryAddress.upayaLocationName || ord.deliveryAddress.district,
        hubName: null,
      });
    } else {
      setDispatchArea(null);
    }
    setDispatchOrderType('delivery_order');
    setDispatchServiceTypeId(3);
    setDispatchCategoryId(5);
    setDispatchWeight('0.5');
    setDispatchCodOverride(
      ord.paymentMethod === 'cod' && ord.paymentStatus !== 'paid' ? String(ord.total) : '0'
    );
    setDispatchNote(ord.deliveryAddress.deliveryInstructions || '');
    setRetName('');
    setRetWeight('0.5');
    setRetCategoryId(5);
    setRetValue(String(ord.total));
    setRetDesc('');

    if (!categoriesLoaded) {
      setCategoriesLoaded(true);
      getUpayaCategoriesAction()
        .then((res) => {
          if (res.success && res.categories && Object.keys(res.categories).length > 0) {
            setUpayaCategories(res.categories);
          }
        })
        .catch(() => {});
    }
  };

  const handleUpdateStatus = async (orderId: string, nextStatus: string) => {
    setIsUpdatingStatus(true);
    setActionError(null);
    setActionSuccess(null);

    const res = await updateOrderStatusAction(orderId, nextStatus);
    setIsUpdatingStatus(false);

    if (!res.success) {
      setActionError(res.error || 'Failed to update order status');
      return;
    }

    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );
    if (selectedOrder && selectedOrder.id === orderId) {
      setSelectedOrder((prev) => (prev ? { ...prev, status: nextStatus } : null));
    }
    setActionSuccess(`Order status updated to ${nextStatus.replace('_', ' ')}`);
  };

  const handleRecheckPayment = async (orderRef: string) => {
    setIsRecheckingPayment(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const res = await recheckPaymentStatusAction(orderRef);
      if (!res.success) {
        setActionError(res.error || 'Failed to query gateway status');
        toast.error(res.error || 'Failed to query gateway');
        return;
      }

      const result = res.result as { success?: boolean; status?: string; error?: string } | undefined;
      if (result?.success && result?.status === 'paid') {
        setOrders((prev) =>
          prev.map((o) =>
            o.orderReference === orderRef
              ? { ...o, paymentStatus: 'paid', status: 'confirmed' }
              : o
          )
        );
        if (selectedOrder && selectedOrder.orderReference === orderRef) {
          setSelectedOrder((prev) =>
            prev ? { ...prev, paymentStatus: 'paid', status: 'confirmed' } : null
          );
        }
        setActionSuccess('Payment verified successfully via provider inquiry! Order confirmed.');
        toast.success('Payment authoritatively verified as PAID!');
      } else {
        toast.info(result?.error || `Payment inquiry complete: Status is ${result?.status || 'unpaid'}`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error executing gateway status inquiry';
      setActionError(msg);
      toast.error(msg);
    } finally {
      setIsRecheckingPayment(false);
    }
  };

  const handleDispatchSingle = async () => {
    if (!selectedOrder) return;
    if (!dispatchArea?.id) {
      toast.error('Select an Upaya delivery area before dispatching.');
      return;
    }

    const weight = parseFloat(dispatchWeight);
    const codNum = dispatchCodOverride.trim() === '' ? undefined : parseFloat(dispatchCodOverride);

    setIsDispatching(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const res = await dispatchOrdersToUpayaAction([
        {
          orderId: selectedOrder.id,
          orderType: dispatchOrderType,
          areaId: dispatchArea.id,
          serviceTypeId: dispatchServiceTypeId,
          productCategoryId: dispatchCategoryId,
          weightKg: Number.isFinite(weight) && weight > 0 ? weight : undefined,
          codAmountOverride:
            dispatchOrderType === 'return_order'
              ? 0
              : codNum !== undefined && Number.isFinite(codNum)
                ? codNum
                : undefined,
          clientNote: dispatchNote || undefined,
          returnProductName: dispatchOrderType === 'exchange_order' ? retName : undefined,
          returnProductWeight:
            dispatchOrderType === 'exchange_order' ? parseFloat(retWeight) : undefined,
          returnProductCategoryId:
            dispatchOrderType === 'exchange_order' ? retCategoryId : undefined,
          returnItemValue:
            dispatchOrderType === 'exchange_order' ? parseFloat(retValue) : undefined,
          returnProductDescription:
            dispatchOrderType === 'exchange_order' ? retDesc : undefined,
          returnProductLength: null,
          returnProductBreadth: null,
          returnProductHeight: null,
          allowMultiple: dispatchOrderType !== 'delivery_order',
        },
      ]);

      if (!res.success) {
        setActionError(res.error || 'Upaya dispatch failed.');
        toast.error(res.error || 'Upaya dispatch failed.');
        return;
      }

      const created = res.shipments[0];
      const newShipment: ShipmentSnapshot = {
        id: created.shipmentId,
        orderId: selectedOrder.id,
        orderType: dispatchOrderType,
        orderReferenceId: created.orderReferenceId,
        trackingCode: created.trackingCode,
        status: created.status,
        statusDisplay: created.trackingCode ? 'Unassigned Pickup' : 'Missing Tracking Code',
        isFinal: false,
        environment: 'staging',
        serviceTypeId: dispatchServiceTypeId,
        productCategoryId: dispatchCategoryId,
        areaId: dispatchArea.id,
        areaName: dispatchArea.searchTitle,
        currentHub: null,
        codAmount:
          dispatchOrderType === 'return_order'
            ? 0
            : codNum !== undefined && Number.isFinite(codNum)
              ? Math.round(codNum)
              : selectedOrder.paymentMethod === 'cod' && selectedOrder.paymentStatus !== 'paid'
                ? selectedOrder.total
                : 0,
        declaredValue: selectedOrder.total,
        weightKg: Number.isFinite(weight) && weight > 0 ? weight : 0.5,
        estimatedCharge: selectedOrder.shippingAmount > 0 ? selectedOrder.shippingAmount : null,
        actualServiceCharge: null,
        serviceChargeStatus: null,
        codSettlementStatus: null,
        chargeableWeightLabel: null,
        trackingHistory: [],
        comments: [],
        proof: null,
        lastError: created.error || null,
        lastSyncedAt: null,
        createdAt: new Date().toISOString(),
      };

      const nextStatus =
        dispatchOrderType === 'delivery_order' &&
        (selectedOrder.status === 'confirmed' || selectedOrder.status === 'pending_confirmation')
          ? 'processing'
          : selectedOrder.status;

      setOrders((prev) =>
        prev.map((o) =>
          o.id === selectedOrder.id
            ? { ...o, status: nextStatus, shipments: [newShipment, ...(o.shipments || [])] }
            : o
        )
      );
      setSelectedOrder((prev) =>
        prev
          ? { ...prev, status: nextStatus, shipments: [newShipment, ...(prev.shipments || [])] }
          : null
      );

      const msg = created.trackingCode
        ? `Dispatched to Upaya! Tracking Code: ${created.trackingCode}${res.recoveredFromTimeout ? ' (recovered after timeout check)' : ''}`
        : created.error || 'Shipment created without tracking code.';
      setActionSuccess(msg);
      toast.success(msg);
    } finally {
      setIsDispatching(false);
    }
  };

  const handleBatchDispatch = async () => {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    setIsBatchDispatching(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await dispatchOrdersToUpayaAction(
        ids.map((orderId) => ({ orderId, orderType: 'delivery_order' }))
      );
      if (!res.success) {
        setActionError(res.error || 'Batch dispatch failed.');
        toast.error(res.error || 'Batch dispatch failed.');
        return;
      }

      const byOrder = new Map(res.shipments.map((s) => [s.orderId, s]));
      setOrders((prev) =>
        prev.map((o) => {
          const hit = byOrder.get(o.id);
          if (!hit) return o;
          const snap: ShipmentSnapshot = {
            id: hit.shipmentId,
            orderId: o.id,
            orderType: 'delivery_order',
            orderReferenceId: hit.orderReferenceId,
            trackingCode: hit.trackingCode,
            status: hit.status,
            statusDisplay: hit.trackingCode ? 'Unassigned Pickup' : 'Missing Tracking Code',
            isFinal: false,
            environment: 'staging',
            serviceTypeId: 3,
            productCategoryId: 5,
            areaId: o.deliveryAddress.upayaAreaId || 0,
            areaName: o.deliveryAddress.upayaAreaName || null,
            currentHub: null,
            codAmount: o.paymentMethod === 'cod' && o.paymentStatus !== 'paid' ? o.total : 0,
            declaredValue: o.total,
            weightKg: 0.5,
            estimatedCharge: o.shippingAmount > 0 ? o.shippingAmount : null,
            actualServiceCharge: null,
            serviceChargeStatus: null,
            codSettlementStatus: null,
            chargeableWeightLabel: null,
            trackingHistory: [],
            comments: [],
            proof: null,
            lastError: hit.error || null,
            lastSyncedAt: null,
            createdAt: new Date().toISOString(),
          };
          return {
            ...o,
            status:
              o.status === 'confirmed' || o.status === 'pending_confirmation'
                ? 'processing'
                : o.status,
            shipments: [snap, ...(o.shipments || [])],
          };
        })
      );
      setSelectedIds(new Set());
      const msg = `Batch dispatched ${res.shipments.length} order(s) to Upaya.`;
      setActionSuccess(msg);
      toast.success(msg);
    } finally {
      setIsBatchDispatching(false);
    }
  };

  const handleSyncShipment = async (shipmentId: string) => {
    setSyncingShipmentId(shipmentId);
    try {
      const res = await syncShipmentTrackingAction(shipmentId);
      if (!res.success || !('result' in res) || !res.result) {
        toast.error(res.error || 'Failed to sync tracking.');
        return;
      }
      const r = res.result;
      const updateList = (list: ShipmentSnapshot[] = []) =>
        list.map((s) =>
          s.id === shipmentId
            ? {
                ...s,
                status: r.status,
                statusDisplay: r.statusDisplay,
                isFinal: r.isFinal,
                currentHub: r.currentHub,
                codSettlementStatus: r.codSettlementStatus,
                actualServiceCharge: r.serviceCharge,
                serviceChargeStatus: r.serviceChargeStatus,
                trackingHistory: r.trackingHistory,
                comments: r.comments,
                proof: r.proof,
                lastSyncedAt: r.syncedAt,
                lastError: null,
              }
            : s
        );

      setOrders((prev) =>
        prev.map((o) =>
          o.shipments?.some((s) => s.id === shipmentId)
            ? { ...o, shipments: updateList(o.shipments) }
            : o
        )
      );
      setSelectedOrder((prev) =>
        prev ? { ...prev, shipments: updateList(prev.shipments) } : null
      );
      toast.success(`Synced tracking: ${r.statusDisplay}`);
    } finally {
      setSyncingShipmentId(null);
    }
  };

  const handleUpdateCod = async (shipmentId: string) => {
    const val = parseFloat(codEditMap[shipmentId] ?? '');
    if (!Number.isFinite(val) || val < 0) {
      toast.error('Enter a valid non-negative COD amount.');
      return;
    }
    const res = await updateShipmentCodAction(shipmentId, val);
    if (!res.success) {
      toast.error(res.error || 'Failed to update COD.');
      return;
    }
    const updateList = (list: ShipmentSnapshot[] = []) =>
      list.map((s) => (s.id === shipmentId ? { ...s, codAmount: Math.round(val) } : s));
    setOrders((prev) =>
      prev.map((o) =>
        o.shipments?.some((s) => s.id === shipmentId)
          ? { ...o, shipments: updateList(o.shipments) }
          : o
      )
    );
    setSelectedOrder((prev) =>
      prev ? { ...prev, shipments: updateList(prev.shipments) } : null
    );
    toast.success(`COD updated to ${formatMoney(Math.round(val))}.`);
  };

  const handleAddComment = async (shipmentId: string) => {
    const text = (commentMap[shipmentId] || '').trim();
    if (!text) return;
    const res = await addShipmentCommentAction(shipmentId, text);
    if (!res.success) {
      toast.error(res.error || 'Failed to post comment.');
      return;
    }
    const updateList = (list: ShipmentSnapshot[] = []) =>
      list.map((s) => (s.id === shipmentId ? { ...s, comments: res.comments } : s));
    setOrders((prev) =>
      prev.map((o) =>
        o.shipments?.some((s) => s.id === shipmentId)
          ? { ...o, shipments: updateList(o.shipments) }
          : o
      )
    );
    setSelectedOrder((prev) =>
      prev ? { ...prev, shipments: updateList(prev.shipments) } : null
    );
    setCommentMap((prev) => ({ ...prev, [shipmentId]: '' }));
    toast.success('Comment sent to Upaya operations team.');
  };

  const toggleSelect = (orderId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  };

  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.orderReference.toLowerCase().includes(search.toLowerCase()) ||
      o.customerName.toLowerCase().includes(search.toLowerCase()) ||
      o.customerPhone.toLowerCase().includes(search.toLowerCase()) ||
      o.customerEmail.toLowerCase().includes(search.toLowerCase()) ||
      (o.shipments || []).some((s) =>
        (s.trackingCode || '').toLowerCase().includes(search.toLowerCase())
      );

    if (!matchesSearch) return false;
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    return true;
  });

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '0.5rem 0.7rem',
    borderRadius: '6px',
    background: '#14161c',
    border: '1px solid #282d38',
    color: '#fff',
    fontSize: '0.8rem',
  };

  return (
    <div>
      {/* Search & Filter Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', width: '340px', maxWidth: '100%' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input
            type="text"
            placeholder="Search order ref, customer, phone, tracking..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: '100%',
              padding: '0.65rem 1rem 0.65rem 2.25rem',
              borderRadius: '8px',
              background: '#12141a',
              border: '1px solid #1e222b',
              color: '#fff',
              fontSize: '0.85rem',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {selectedIds.size > 0 && (
            <button
              type="button"
              disabled={isBatchDispatching}
              onClick={handleBatchDispatch}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 0.85rem',
                borderRadius: '6px',
                border: 'none',
                background: '#dfff4f',
                color: '#000',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: isBatchDispatching ? 'not-allowed' : 'pointer',
              }}
            >
              <Truck size={14} />
              <span>
                {isBatchDispatching
                  ? 'Dispatching...'
                  : `Dispatch ${selectedIds.size} to Upaya`}
              </span>
            </button>
          )}
          {['all', 'pending_confirmation', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              style={{
                padding: '0.45rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid #282d38',
                background: statusFilter === st ? 'rgba(223, 255, 79, 0.15)' : '#12141a',
                color: statusFilter === st ? '#dfff4f' : '#94a3b8',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                textTransform: 'capitalize',
              }}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {actionSuccess && (
        <div style={{
          marginBottom: '1.25rem',
          padding: '0.75rem 1rem',
          borderRadius: '8px',
          background: 'rgba(74, 222, 128, 0.1)',
          border: '1px solid #4ade80',
          color: '#86efac',
          fontSize: '0.85rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}>
          <CheckCircle size={16} />
          <span>{actionSuccess}</span>
        </div>
      )}

      {actionError && (
        <div style={{
          marginBottom: '1.25rem',
          padding: '0.75rem 1rem',
          borderRadius: '8px',
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid #ef4444',
          color: '#fca5a5',
          fontSize: '0.85rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}>
          <AlertCircle size={16} />
          <span>{actionError}</span>
        </div>
      )}

      {/* Orders Table */}
      <div style={{
        background: '#12141a',
        border: '1px solid #1e222b',
        borderRadius: '12px',
        overflow: 'hidden',
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #1e222b', color: '#64748b', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em', background: '#0e1014' }}>
                <th style={{ padding: '0.85rem 0.75rem', width: '36px' }} />
                <th style={{ padding: '0.85rem 0.9rem' }}>Order Ref</th>
                <th style={{ padding: '0.85rem 0.9rem' }}>Customer Details</th>
                <th style={{ padding: '0.85rem 0.9rem' }}>Method &amp; Payment</th>
                <th style={{ padding: '0.85rem 0.9rem' }}>Fulfillment</th>
                <th style={{ padding: '0.85rem 0.9rem' }}>Upaya Courier</th>
                <th style={{ padding: '0.85rem 0.9rem' }}>Total (NPR)</th>
                <th style={{ padding: '0.85rem 0.9rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: '3rem 1rem', textAlign: 'center', color: '#64748b' }}>
                    No matching orders found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((ord) => {
                  const primaryShipment = ord.shipments?.[0];
                  const canBatchSelect =
                    Boolean(ord.deliveryAddress.upayaAreaId) &&
                    !primaryShipment?.trackingCode &&
                    ord.status !== 'cancelled';
                  return (
                    <tr key={ord.id} style={{ borderBottom: '1px solid #161820' }}>
                      <td style={{ padding: '0.9rem 0.75rem' }}>
                        <input
                          type="checkbox"
                          disabled={!canBatchSelect}
                          checked={selectedIds.has(ord.id)}
                          onChange={() => toggleSelect(ord.id)}
                          title={
                            canBatchSelect
                              ? 'Select for batch Upaya dispatch'
                              : primaryShipment?.trackingCode
                                ? 'Already dispatched'
                                : 'Select an Upaya area in Details first'
                          }
                        />
                      </td>
                      <td style={{ padding: '0.9rem', fontFamily: 'monospace', fontWeight: 700, color: '#dfff4f' }}>
                        <div>{ord.orderReference}</div>
                        <div style={{ fontFamily: 'sans-serif', fontWeight: 400, color: '#64748b', fontSize: '0.72rem' }}>
                          {new Date(ord.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </div>
                      </td>
                      <td style={{ padding: '0.9rem' }}>
                        <div style={{ fontWeight: 600, color: '#fff' }}>{ord.customerName}</div>
                        <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{ord.customerPhone}</div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{ord.customerEmail}</div>
                      </td>
                      <td style={{ padding: '0.9rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#cbd5e1' }}>
                            {ord.paymentMethod}
                          </span>
                          <span style={{
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            color: ord.paymentStatus === 'paid' ? '#4ade80' : ord.paymentStatus === 'pending' ? '#eab308' : '#94a3b8',
                          }}>
                            {ord.paymentStatus}
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: '0.9rem' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.25rem 0.65rem',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          background: ord.status === 'confirmed' || ord.status === 'delivered' ? 'rgba(74, 222, 128, 0.12)' : ord.status === 'cancelled' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(234, 179, 8, 0.12)',
                          color: ord.status === 'confirmed' || ord.status === 'delivered' ? '#4ade80' : ord.status === 'cancelled' ? '#ef4444' : '#eab308',
                          textTransform: 'capitalize',
                        }}>
                          {ord.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td style={{ padding: '0.9rem', fontSize: '0.75rem' }}>
                        {primaryShipment?.trackingCode ? (
                          <div>
                            <div style={{ fontFamily: 'monospace', color: '#38bdf8', fontWeight: 700 }}>
                              {primaryShipment.trackingCode}
                            </div>
                            <div style={{ color: '#94a3b8' }}>{primaryShipment.statusDisplay}</div>
                          </div>
                        ) : ord.deliveryAddress.upayaAreaId ? (
                          <span style={{ color: '#facc15' }}>Ready to dispatch</span>
                        ) : (
                          <span style={{ color: '#64748b' }}>Area not set</span>
                        )}
                      </td>
                      <td style={{ padding: '0.9rem', fontWeight: 700, color: '#fff' }}>
                        {formatMoney(ord.total)}
                      </td>
                      <td style={{ padding: '0.9rem', textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => openOrderModal(ord)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.4rem 0.75rem',
                            borderRadius: '6px',
                            background: '#1a1d24',
                            border: '1px solid #282d38',
                            color: '#fff',
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Eye size={13} />
                          <span>Details</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          padding: '1.5rem',
        }}>
          <div style={{
            background: '#14161c',
            border: '1px solid #282c35',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '760px',
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: '2rem',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #282c35', paddingBottom: '1rem' }}>
              <div>
                <div style={{ fontSize: '0.8rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Order Details
                </div>
                <h3 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0.2rem 0', color: '#dfff4f', fontFamily: 'monospace' }}>
                  {selectedOrder.orderReference}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={22} />
              </button>
            </div>

            {/* Status Transition Control */}
            <div style={{ background: '#0e1014', padding: '1rem', borderRadius: '10px', border: '1px solid #1e222b', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Current Fulfillment Status:</div>
                  <strong style={{ fontSize: '1rem', textTransform: 'capitalize', color: '#fff' }}>
                    {selectedOrder.status.replace('_', ' ')}
                  </strong>
                </div>

                {ORDER_STATUS_TRANSITIONS[selectedOrder.status]?.length > 0 && (
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Transition to:</span>
                    {ORDER_STATUS_TRANSITIONS[selectedOrder.status].map((nextSt) => (
                      <button
                        key={nextSt}
                        type="button"
                        disabled={isUpdatingStatus}
                        onClick={() => handleUpdateStatus(selectedOrder.id, nextSt)}
                        style={{
                          padding: '0.35rem 0.75rem',
                          borderRadius: '6px',
                          border: 'none',
                          background: nextSt === 'cancelled' ? 'rgba(239, 68, 68, 0.2)' : '#dfff4f',
                          color: nextSt === 'cancelled' ? '#ef4444' : '#000',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          textTransform: 'capitalize',
                        }}
                      >
                        {nextSt.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Upaya Courier Fulfillment Panel */}
            <div style={{ background: '#0e1014', padding: '1.25rem', borderRadius: '10px', border: '1px solid #1e222b', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <Truck size={18} style={{ color: '#dfff4f' }} />
                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>
                  Upaya Express Courier Fulfillment ({selectedOrder.shipments?.length || 0})
                </h4>
              </div>

              {/* Existing Shipments */}
              {selectedOrder.shipments && selectedOrder.shipments.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1rem' }}>
                  {selectedOrder.shipments.map((s) => (
                    <div key={s.id} style={{ padding: '0.9rem', background: '#14161c', borderRadius: '8px', border: '1px solid #232731', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <div>
                          <span style={{ fontFamily: 'monospace', color: '#dfff4f', fontWeight: 800, fontSize: '0.9rem' }}>
                            {s.trackingCode || 'Pending / Missing'}
                          </span>
                          <span style={{ marginLeft: '0.5rem', fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase' }}>
                            {s.orderType} · {s.environment}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <span style={{
                            padding: '0.18rem 0.55rem',
                            borderRadius: '999px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            background: s.status === 'delivered' ? 'rgba(74, 222, 128, 0.16)' : 'rgba(56, 189, 248, 0.16)',
                            color: s.status === 'delivered' ? '#4ade80' : '#38bdf8',
                          }}>
                            {s.statusDisplay}
                          </span>
                          <button
                            type="button"
                            disabled={!s.trackingCode || syncingShipmentId === s.id}
                            onClick={() => handleSyncShipment(s.id)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              padding: '0.25rem 0.6rem',
                              borderRadius: '5px',
                              border: '1px solid #2e3440',
                              background: '#1a1d24',
                              color: '#fff',
                              fontSize: '0.72rem',
                              cursor: 'pointer',
                            }}
                          >
                            <RotateCw size={11} className={syncingShipmentId === s.id ? 'animate-spin' : ''} />
                            <span>Sync</span>
                          </button>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.35rem', color: '#94a3b8', fontSize: '0.74rem', marginBottom: '0.6rem' }}>
                        <div>Ref ID: <code style={{ color: '#cbd5e1' }}>{s.orderReferenceId}</code></div>
                        <div>Hub: <span style={{ color: '#fff' }}>{s.currentHub || '—'}</span></div>
                        <div>COD: <span style={{ color: '#fff' }}>{formatMoney(s.codAmount)}</span></div>
                        <div>Settlement: <span style={{ color: '#fff' }}>{s.codSettlementStatus || '—'}</span></div>
                        <div>
                          Charge:{' '}
                          <span style={{ color: '#fff' }}>
                            {s.actualServiceCharge !== null ? formatMoney(s.actualServiceCharge) : s.estimatedCharge !== null ? `~${formatMoney(s.estimatedCharge)}` : '—'}
                          </span>
                        </div>
                        <div>Weight: <span style={{ color: '#fff' }}>{s.chargeableWeightLabel || `${s.weightKg} kg`}</span></div>
                      </div>

                      {s.lastError && (
                        <div style={{ color: '#fca5a5', fontSize: '0.74rem', marginBottom: '0.5rem' }}>{s.lastError}</div>
                      )}

                      {/* Update COD (only unassigned-pickup) */}
                      {s.status === 'unassigned-pickup' && s.trackingCode && s.orderType !== 'return_order' && (
                        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Update COD (NPR):</span>
                          <input
                            type="number"
                            min="0"
                            max="500000"
                            value={codEditMap[s.id] ?? String(s.codAmount)}
                            onChange={(e) => setCodEditMap((prev) => ({ ...prev, [s.id]: e.target.value }))}
                            style={{ ...inputStyle, width: '110px', padding: '0.3rem 0.5rem' }}
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateCod(s.id)}
                            style={{
                              padding: '0.3rem 0.65rem',
                              borderRadius: '5px',
                              border: 'none',
                              background: '#38bdf8',
                              color: '#000',
                              fontWeight: 700,
                              fontSize: '0.72rem',
                              cursor: 'pointer',
                            }}
                          >
                            Save COD
                          </button>
                        </div>
                      )}

                      {/* Tracking History */}
                      {s.trackingHistory && s.trackingHistory.length > 0 && (
                        <div style={{ borderTop: '1px solid #232731', paddingTop: '0.5rem', marginTop: '0.5rem' }}>
                          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.3rem' }}>
                            Tracking Timeline
                          </div>
                          {[...s.trackingHistory].reverse().slice(0, 6).map((h, i) => (
                            <div key={`${h.createdAt}-${i}`} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: '#94a3b8', padding: '0.12rem 0' }}>
                              <span>
                                <strong style={{ color: i === 0 ? '#fff' : '#cbd5e1' }}>{h.status}</strong>
                                {h.hubName ? ` · ${h.hubName}` : ''}
                                {h.activityBy ? ` (${h.activityBy})` : ''}
                              </span>
                              <span style={{ fontFamily: 'monospace' }}>{h.createdAt}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Comments Thread */}
                      {s.trackingCode && (
                        <div style={{ borderTop: '1px solid #232731', paddingTop: '0.5rem', marginTop: '0.5rem' }}>
                          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.3rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <MessageSquare size={12} /> Ops Comments ({s.comments?.length || 0})
                          </div>
                          {s.comments?.map((c, idx) => (
                            <div key={idx} style={{ fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.2rem' }}>
                              <strong style={{ color: c.isClient ? '#dfff4f' : '#38bdf8' }}>{c.userName}:</strong> {c.comment}
                            </div>
                          ))}
                          <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.35rem' }}>
                            <input
                              type="text"
                              placeholder="Message Upaya ops (e.g. Deliver after 4 PM)"
                              value={commentMap[s.id] || ''}
                              onChange={(e) => setCommentMap((prev) => ({ ...prev, [s.id]: e.target.value }))}
                              style={{ ...inputStyle, flex: 1, padding: '0.35rem 0.6rem' }}
                            />
                            <button
                              type="button"
                              onClick={() => handleAddComment(s.id)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                padding: '0.35rem 0.7rem',
                                borderRadius: '6px',
                                border: '1px solid #282d38',
                                background: '#1a1d24',
                                color: '#fff',
                                fontSize: '0.72rem',
                                cursor: 'pointer',
                              }}
                            >
                              <Send size={11} /> Send
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Create Shipment Form */}
              <div style={{ borderTop: selectedOrder.shipments?.length ? '1px solid #232731' : 'none', paddingTop: selectedOrder.shipments?.length ? '0.9rem' : 0 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.6rem' }}>
                  {selectedOrder.shipments?.length ? 'Create Additional / Exchange / Return Shipment' : 'Dispatch Order to Upaya'}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.65rem' }}>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <UpayaAreaPicker
                      theme="admin"
                      selectedAreaId={dispatchArea?.id}
                      selectedAreaName={dispatchArea?.searchTitle}
                      onSelect={setDispatchArea}
                      label="Destination Upaya Area (required)"
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.25rem' }}>Order Type</label>
                    <select value={dispatchOrderType} onChange={(e) => setDispatchOrderType(e.target.value as UpayaOrderType)} style={inputStyle}>
                      {UPAYA_ORDER_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.25rem' }}>Service Type</label>
                    <select value={dispatchServiceTypeId} onChange={(e) => setDispatchServiceTypeId(Number(e.target.value))} style={inputStyle}>
                      {UPAYA_SERVICE_TYPES.map((st) => (
                        <option key={st.id} value={st.id}>{st.id} · {st.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.25rem' }}>Category</label>
                    <select value={dispatchCategoryId} onChange={(e) => setDispatchCategoryId(Number(e.target.value))} style={inputStyle}>
                      {Object.entries(upayaCategories).map(([id, name]) => (
                        <option key={id} value={Number(id)}>{id} · {name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.25rem' }}>Weight (kg)</label>
                    <input type="number" step="0.1" min="0.1" value={dispatchWeight} onChange={(e) => setDispatchWeight(e.target.value)} style={inputStyle} />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.25rem' }}>COD Amount (NPR)</label>
                    <input
                      type="number"
                      min="0"
                      max="500000"
                      disabled={dispatchOrderType === 'return_order'}
                      value={dispatchOrderType === 'return_order' ? '0' : dispatchCodOverride}
                      onChange={(e) => setDispatchCodOverride(e.target.value)}
                      style={inputStyle}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.25rem' }}>Rider Note (optional)</label>
                    <input type="text" value={dispatchNote} onChange={(e) => setDispatchNote(e.target.value)} placeholder="Call before arrival" style={inputStyle} />
                  </div>

                  {dispatchOrderType === 'exchange_order' && (
                    <>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.72rem', color: '#facc15', marginBottom: '0.25rem' }}>Return Item Name *</label>
                        <input type="text" value={retName} onChange={(e) => setRetName(e.target.value)} style={inputStyle} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.72rem', color: '#facc15', marginBottom: '0.25rem' }}>Return Weight (kg) *</label>
                        <input type="number" step="0.1" min="0.1" value={retWeight} onChange={(e) => setRetWeight(e.target.value)} style={inputStyle} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.72rem', color: '#facc15', marginBottom: '0.25rem' }}>Return Value (NPR) *</label>
                        <input type="number" min="1" value={retValue} onChange={(e) => setRetValue(e.target.value)} style={inputStyle} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.72rem', color: '#facc15', marginBottom: '0.25rem' }}>Return Category *</label>
                        <select value={retCategoryId} onChange={(e) => setRetCategoryId(Number(e.target.value))} style={inputStyle}>
                          {Object.entries(upayaCategories).map(([id, name]) => (
                            <option key={id} value={Number(id)}>{id} · {name}</option>
                          ))}
                        </select>
                      </div>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <label style={{ display: 'block', fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.25rem' }}>Return Description</label>
                        <input type="text" value={retDesc} onChange={(e) => setRetDesc(e.target.value)} placeholder="Defect / color exchange reason" style={inputStyle} />
                      </div>
                    </>
                  )}
                </div>

                <div style={{ marginTop: '0.85rem', display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    disabled={isDispatching}
                    onClick={handleDispatchSingle}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      padding: '0.5rem 1rem',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#dfff4f',
                      color: '#000',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: isDispatching ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <Truck size={14} />
                    <span>{isDispatching ? 'Booking Upaya Pickup...' : 'Create Upaya Shipment'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Items List */}
            <div style={{ marginBottom: '1.25rem' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, margin: '0 0 0.75rem 0' }}>
                Ordered Hardware Items ({selectedOrder.items.length})
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {selectedOrder.items.map((item) => (
                  <div key={item.id} style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.75rem',
                    background: '#0e1014',
                    border: '1px solid #1e222b',
                    borderRadius: '8px',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt=""
                          style={{ width: '40px', height: '40px', objectFit: 'contain', borderRadius: '4px', background: '#000' }}
                        />
                      ) : (
                        <Package size={20} style={{ color: '#64748b' }} />
                      )}
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#fff' }}>{item.productNameSnapshot}</div>
                        {item.variantNameSnapshot && (
                          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Finish: {item.variantNameSnapshot}</div>
                        )}
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          Qty: {item.quantity} × {formatMoney(item.unitPrice)}
                        </div>
                      </div>
                    </div>
                    <strong style={{ fontSize: '0.95rem', color: '#fff' }}>{formatMoney(item.lineTotal)}</strong>
                  </div>
                ))}
              </div>
            </div>

            {/* Address & Payment Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
              <div style={{ background: '#0e1014', padding: '1rem', borderRadius: '8px', border: '1px solid #1e222b' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem', color: '#dfff4f' }}>
                  <MapPin size={16} />
                  <strong style={{ fontSize: '0.85rem' }}>Nepal Shipping Address</strong>
                </div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.5 }}>
                  <div><strong style={{ color: '#fff' }}>Recipient:</strong> {selectedOrder.customerName}</div>
                  <div><strong style={{ color: '#fff' }}>Phone:</strong> {selectedOrder.customerPhone}</div>
                  <div><strong style={{ color: '#fff' }}>Email:</strong> {selectedOrder.customerEmail}</div>
                  <div style={{ marginTop: '0.35rem' }}>
                    {[
                      selectedOrder.deliveryAddress.areaTole,
                      selectedOrder.deliveryAddress.ward
                        ? `Ward ${selectedOrder.deliveryAddress.ward}`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(', ')}
                    <br />
                    {[
                      selectedOrder.deliveryAddress.municipality,
                      selectedOrder.deliveryAddress.district !==
                      selectedOrder.deliveryAddress.municipality
                        ? selectedOrder.deliveryAddress.district
                        : '',
                    ]
                      .filter(Boolean)
                      .join(', ')}
                    {selectedOrder.deliveryAddress.province &&
                    selectedOrder.deliveryAddress.province !==
                      selectedOrder.deliveryAddress.district
                      ? `, ${selectedOrder.deliveryAddress.province}`
                      : ''}
                    , Nepal
                  </div>
                  {selectedOrder.deliveryAddress.streetLandmark && (
                    <div>Landmark: {selectedOrder.deliveryAddress.streetLandmark}</div>
                  )}
                  {selectedOrder.deliveryAddress.upayaAreaName && (
                    <div style={{ color: '#dfff4f', marginTop: '0.25rem' }}>
                      Upaya Zone: {selectedOrder.deliveryAddress.upayaAreaName} (ID {selectedOrder.deliveryAddress.upayaAreaId})
                    </div>
                  )}
                </div>
              </div>

              <div style={{ background: '#0e1014', padding: '1rem', borderRadius: '8px', border: '1px solid #1e222b', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem', color: '#38bdf8' }}>
                    <CreditCard size={16} />
                    <strong style={{ fontSize: '0.85rem' }}>Payment &amp; Totals</strong>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.5 }}>
                    <div><strong style={{ color: '#fff' }}>Method:</strong> {selectedOrder.paymentMethod.toUpperCase()}</div>
                    <div><strong style={{ color: '#fff' }}>Payment Status:</strong> {selectedOrder.paymentStatus.toUpperCase()}</div>
                    <div><strong style={{ color: '#fff' }}>Subtotal:</strong> {formatMoney(selectedOrder.subtotal)}</div>
                    <div>
                      <strong style={{ color: '#fff' }}>Delivery:</strong>{' '}
                      {selectedOrder.shippingAmount > 0 ? formatMoney(selectedOrder.shippingAmount) : 'FREE'}
                    </div>
                  </div>
                </div>
                <div style={{ borderTop: '1px solid #1e222b', paddingTop: '0.5rem', marginTop: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Total:</span>
                  <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#dfff4f' }}>{formatMoney(selectedOrder.total)}</span>
                </div>
              </div>
            </div>

            {/* Payment Audit & Gateway Reconciliation */}
            <div style={{ background: '#0e1014', padding: '1.25rem', borderRadius: '10px', border: '1px solid #1e222b', marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ShieldCheck size={18} style={{ color: '#dfff4f' }} />
                  <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>
                    Payment Records &amp; Reconciliation ({selectedOrder.payments?.length || 0})
                  </h4>
                </div>

                {selectedOrder.paymentMethod !== 'cod' && (
                  <button
                    type="button"
                    disabled={isRecheckingPayment}
                    onClick={() => handleRecheckPayment(selectedOrder.orderReference)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      padding: '0.4rem 0.85rem',
                      borderRadius: '6px',
                      background: '#dfff4f',
                      color: '#000',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      border: 'none',
                      cursor: isRecheckingPayment ? 'not-allowed' : 'pointer',
                      opacity: isRecheckingPayment ? 0.7 : 1,
                    }}
                  >
                    <RotateCw size={13} className={isRecheckingPayment ? 'spin' : ''} />
                    <span>{isRecheckingPayment ? 'Querying Gateway...' : 'Recheck Payment Status'}</span>
                  </button>
                )}
              </div>

              {selectedOrder.payments && selectedOrder.payments.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {selectedOrder.payments.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        padding: '0.75rem',
                        background: '#14161c',
                        borderRadius: '6px',
                        border: '1px solid #232731',
                        fontSize: '0.8rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontWeight: 700, textTransform: 'uppercase', color: '#fff' }}>{p.provider}</span>
                          <span style={{
                            padding: '0.15rem 0.45rem',
                            borderRadius: '4px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            background: p.status === 'paid' ? 'rgba(74, 222, 128, 0.2)' : p.status === 'failed' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(234, 179, 8, 0.2)',
                            color: p.status === 'paid' ? '#4ade80' : p.status === 'failed' ? '#ef4444' : '#eab308',
                          }}>
                            {p.status}
                          </span>
                        </div>
                        <span style={{ fontWeight: 700, color: '#dfff4f' }}>
                          {formatMoney(p.amount)}
                        </span>
                      </div>
                      <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>
                        Ref: <span style={{ fontFamily: 'monospace', color: '#fff' }}>{p.providerReference || p.providerTransactionId || 'Pending'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '0.8rem', color: '#64748b', fontStyle: 'italic' }}>
                  No payment attempts logged yet.
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                style={{
                  padding: '0.6rem 1.25rem',
                  borderRadius: '8px',
                  background: '#1a1d24',
                  border: '1px solid #282d38',
                  color: '#fff',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
