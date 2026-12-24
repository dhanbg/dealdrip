export type UpayaEnvironment = 'staging' | 'production';

export type UpayaOrderType = 'delivery_order' | 'return_order' | 'exchange_order';

export type UpayaOrderListStatus =
  | 'unassigned'
  | 'ready-to-pick'
  | 'in-progress'
  | 'dispatched'
  | 'delivered'
  | 'failed-deliveries'
  | 'rto'
  | 'cancelled';

export interface UpayaApiMeta {
  api?: {
    version?: number;
  };
  pagination?: {
    total: number;
    count: number;
    perPage: number;
    currentPage: number;
    totalPages: number;
    links?: Record<string, unknown>;
  };
}

export interface UpayaApiErrorItem {
  code?: number | string;
  title?: string;
  detail?: string;
}

export interface UpayaApiEnvelope<T> {
  meta?: UpayaApiMeta;
  data?: T;
  errors?: UpayaApiErrorItem[];
  success?: boolean;
  message?: string;
}

export interface UpayaRawArea {
  id: number;
  name: string;
  searchTitle?: string;
  [key: string]: unknown;
}

export interface UpayaRawLocation {
  id: number;
  name: string;
  hubName?: string;
  hub?: string;
  areas: UpayaRawArea[];
  [key: string]: unknown;
}

export interface UpayaNormalizedArea {
  id: number;
  name: string;
  searchTitle: string;
}

export interface UpayaNormalizedLocation {
  id: number;
  name: string;
  hubName: string | null;
  areas: UpayaNormalizedArea[];
}

export interface UpayaProductCategoriesResponse {
  productCategories: Record<string, string>;
}

export interface UpayaCalculateRateInput {
  initial_weight?: number;
  location_id: number;
  service_type_id: number;
  order_type: UpayaOrderType;
  length?: number | null;
  breadth?: number | null;
  height?: number | null;
}

export interface UpayaRateQuote {
  fromLocationId: number;
  toLocationId: number;
  totalDeliveryCharge: number;
  totalReturnCharge: number;
  targetWeight: number;
}

export interface UpayaCreateOrderItem {
  receiver_name: string;
  receiver_contact: string; // 10-digit Nepal mobile digits only
  receiver_alternate_number?: string;
  receiver_address: string; // max 100
  receiver_landmark?: string; // max 250
  area_id: number;
  service_type_id: number;
  product_category_id: number;
  product_description?: string; // max 250
  product_price: number; // min 1 NPR
  cod_amount: number; // 0..500000 (0 for prepaid or return_order)
  weight: number; // >0 kg
  length?: number; // cm, min 0.1
  breadth?: number; // cm, min 0.1
  height?: number; // cm, min 0.1
  order_type: UpayaOrderType;
  order_reference_id?: string; // letters, numbers, underscore, space only; max 250
  client_note?: string; // max 250
  // Required for exchange_order (length/breadth/height MUST be sent even as null!)
  return_product_name?: string;
  return_product_weight?: number;
  return_product_category_id?: number;
  return_item_value?: number;
  return_product_description?: string;
  return_product_length?: number | null;
  return_product_breadth?: number | null;
  return_product_height?: number | null;
}

export interface UpayaCreateOrderResultItem {
  trackingCode: string;
  orderReferenceId?: string;
}

export interface UpayaCreateOrderResponse {
  message: string;
  data: UpayaCreateOrderResultItem[];
}

export interface UpayaTrackHistoryItem {
  createdAt: string;
  status: string;
  activityType: string;
  activityBy: string;
  hubName: string;
}

export interface UpayaTrackCommentItem {
  userName: string;
  comment: string;
  isClient: boolean;
}

export interface UpayaProofDetail {
  signature: string;
  images: string[];
}

export interface UpayaTrackOrderData {
  orderCreatedDate: string;
  deliveryOrReturnDate?: string | null;
  latestUpdateDate?: string | null;
  orderId: string;
  refId?: string | null;
  status: string; // Title Case in /track-order
  receiverName: string;
  receiverContact: string;
  receiverAddress: string;
  receiverLandmark?: string | null;
  areaName?: string | null;
  currentHub?: string | null;
  productCategory?: string | null;
  itemValue?: string | null; // Display string e.g. "Rs. 2450" — do not parse for accounting
  chargeableWeight?: string | null; // Display string e.g. "1 kg"
  codAmount: number;
  codSettlementStatus?: string | null;
  serviceCharge?: number | null;
  serviceChargeStatus?: string | null;
  trackingHistory?: UpayaTrackHistoryItem[];
  comments?: UpayaTrackCommentItem[];
  proof?: {
    proofOfPickup?: UpayaProofDetail;
    proofOfDelivery?: UpayaProofDetail;
    proofOfReturn?: UpayaProofDetail;
  };
}

export interface UpayaOrderListItem {
  id: number;
  trackingCode: string;
  receiverName: string;
  receiverAddress: string;
  receiverContact: string;
  currentStatus: string;
  currentStatusDisplay: string;
  codAmount: string | number; // String in API response — parse explicitly!
  deliveryDate?: string | null;
  service?: {
    id: number;
    title: string;
    slug: string;
  };
  orderType: UpayaOrderType | string;
}

export interface UpayaOrderListResult {
  orders: UpayaOrderListItem[];
  pagination?: UpayaApiMeta['pagination'];
}

export interface UpayaAddCommentResponse {
  success: boolean;
  message: string;
  data?: {
    resource?: {
      trackingCode: string;
      comment: string;
      commentedAt: string;
      commentedBy: string;
    };
  };
}

export interface UpayaWebhookOrderStatusPayload {
  update_type: 'order_status';
  order_id?: number;
  status: string;
  tracking_code: string;
  order_reference_id?: string | null;
  webhook_url?: string | null;
  client_id?: number;
  service_type_id?: number | null;
  service_type_name?: string | null;
  cod_amount?: number | null;
  current_hub?: string | null;
  test?: boolean;
}

export interface UpayaWebhookCommentPayload {
  update_type: 'comment';
  order_id?: number;
  tracking_code: string;
  order_reference_id?: string | null;
  webhook_url?: string | null;
  client_id?: number;
  comment: string;
  commented_at?: string;
  commented_by?: string;
  test?: boolean;
}

export type UpayaWebhookPayload =
  | UpayaWebhookOrderStatusPayload
  | UpayaWebhookCommentPayload
  | { update_type?: string; test?: boolean; [key: string]: unknown };
