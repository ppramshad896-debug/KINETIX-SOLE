export type Language = 'en' | 'ml';

export type ShoeStyle =
  | 'Sneakers'
  | 'Running'
  | 'Gym & Training'
  | 'Lifestyle'
  | 'Court & Athletic';

export type ShoeGender = 'Boys' | 'Girls' | 'Unisex';

export type PaymentMethod = 'UPI' | 'Card' | 'NetBanking' | 'Wallet' | 'COD';

export type FulfillmentStatus =
  | 'placed'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface ShoeSizeStock {
  size: string;
  stock: number;
}

export interface ShoeSpecs {
  upper: string;
  midsole: string;
  outsole: string;
  drop: string;
  weight: string;
}

export type BuyerPlan =
  | 'Standard Retail'
  | 'VIP Early Drop'
  | 'Bulk & Catering Ready'
  | 'All Plans';

export interface Shoe {
  id: string;
  name: string;
  brandLine: string;
  style: ShoeStyle;
  gender: ShoeGender;
  description: string;
  colorway: string;
  price: number;
  regularPrice: number;
  imageUrl: string;
  visualTheme: string;
  isTrending: boolean;
  isHero: boolean;
  offerLabel?: string;
  offerEndsAt?: string | null;
  totalStock: number;
  sizes: ShoeSizeStock[];
  specs?: ShoeSpecs;
  bundleIds?: string[];
  ratingAvg?: number;
  reviewCount?: number;
  status: 'active' | 'draft' | 'archived';
  source: 'curated' | 'manual' | 'imported' | 'connector';
  buyerPlan?: BuyerPlan;
  colorSwatches?: string[];
  connectorId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShoeEconomics {
  shoeId: string;
  costPrice: number;
  shippingCost: number;
  platformFeePercent: number;
  targetMarginPercent: number;
  supplierName: string;
  supplierUrl: string;
  commissionPercent: number;
  updatedAt?: unknown;
}

export type LaunchMode = 'live' | 'pre-launch';

export type SyncConnectionState = 'live' | 'syncing' | 'cached' | 'offline';

export interface LiveSyncStatus {
  state: SyncConnectionState;
  source: 'cloud-firestore' | 'server-mirror' | 'local-cache';
  lastSyncedAt: string | null;
  shoeCount: number;
  configVersion: number;
  message?: string;
}

export interface StoreConfig {
  brandName: string;
  tagline: string;
  originStory: string;
  usp: string;
  currency: 'INR' | 'USD';
  freeShippingThreshold: number;
  standardShippingFee: number;
  layoutMode: 'editorial' | 'grid-first';
  bannerEnabled: boolean;
  bannerTitle: string;
  bannerEndsAt: string | null;
  paymentMethods: PaymentMethod[];
  shippingPolicyEn: string;
  shippingPolicyMl: string;
  returnsPolicyEn: string;
  returnsPolicyMl: string;
  privacyPolicyEn: string;
  privacyPolicyMl: string;
  launchMode?: LaunchMode;
  launchAt?: string | null;
  launchTitle?: string;
  launchSubtitle?: string;
  syncVersion?: number;
  updatedAt?: unknown;
}

export interface AdminSecurityConfig {
  pinHash: string;
  pinSalt: string;
  autoApproveImports: boolean;
  abandonedCartReminderMinutes: number;
  lowStockThreshold: number;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  defaultAddress?: string;
  preferredSize?: string;
  language?: Language;
  favorites?: string[];
  role: 'customer';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  shoeId: string;
  name: string;
  style: ShoeStyle;
  gender: ShoeGender;
  colorway: string;
  size: string;
  quantity: number;
  unitPrice: number;
  regularPrice: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  userId: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  postalCode: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'pending' | 'paid' | 'refunded';
  fulfillmentStatus: FulfillmentStatus;
  trackingCode: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  shoeId: string;
  userId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  fitFeedback: 'Runs Small' | 'True to Size' | 'Runs Large';
  createdAt?: unknown;
}

export interface AbandonedCart {
  userId: string;
  customerEmail: string;
  customerName?: string;
  items: CartItem[];
  subtotal: number;
  reminderSent?: boolean;
  updatedAt?: unknown;
}

export interface VipSubscriber {
  userId: string;
  email: string;
  name?: string;
  preferredGender?: ShoeGender;
  createdAt?: unknown;
}

export type InquiryTopic =
  | 'Size & Fit'
  | 'Stock & Availability'
  | 'Order & Partner Query'
  | 'Custom Shoe Request';

export type InquiryStatus = 'new' | 'replied' | 'resolved';

export interface Inquiry {
  id: string;
  userId: string;
  customerName: string;
  contact: string;
  topic: InquiryTopic;
  shoeId?: string;
  shoeName?: string;
  message: string;
  status: InquiryStatus;
  adminReply?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CateringEventType =
  | 'Sports Team'
  | 'School & Institutional'
  | 'Corporate Event'
  | 'Tournament & Marathon'
  | 'Group & Celebration';

export type CateringStatus = 'new' | 'quoted' | 'confirmed' | 'fulfilled' | 'cancelled';

export interface CateringRequest {
  id: string;
  userId: string;
  organizationName: string;
  contactName: string;
  contactInfo: string;
  eventType: CateringEventType;
  quantity: number;
  preferredGender: 'Boys' | 'Girls' | 'Unisex' | 'Mixed Boys & Girls';
  preferredStyle: ShoeStyle | 'Mixed Performance';
  sizeBreakdown: string;
  eventDate: string;
  deliveryLocation: string;
  budgetNotes?: string;
  estimatedPerPair: number;
  estimatedTotal: number;
  discountPercent: number;
  status: CateringStatus;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminNotification {
  id: string;
  type: 'order' | 'stock' | 'review' | 'import' | 'visitor' | 'inquiry' | 'catering' | 'finance' | 'error';
  title: string;
  message: string;
  read: boolean;
  createdAt?: unknown;
}

export interface SupplierImport {
  id: string;
  name: string;
  brandLine?: string;
  style: ShoeStyle;
  gender: ShoeGender;
  colorway?: string;
  costPrice: number;
  suggestedPrice: number;
  supplierName?: string;
  supplierUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: unknown;
}

export type ConnectorType = 'feed_url' | 'rest_api' | 'webhook' | 'csv_json';

export interface AutomationConnector {
  id: string;
  companyName: string;
  connectorType: ConnectorType;
  endpointUrl?: string;
  autoPublishMode: 'auto_publish' | 'admin_approval';
  buyerPlanAlignment: BuyerPlan;
  autoCreateSlide: boolean;
  shippingCost?: number;
  platformFeePercent?: number;
  targetMarginPercent?: number;
  commissionPercent?: number;
  enabled: boolean;
  syncedCount?: number;
  lastStatus?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LiveStreamPayload {
  activeVisitorCount: number;
  visitors: Array<{
    sessionId: string;
    device: string;
    page: string;
    language: string;
    lastSeen: number;
  }>;
  event: {
    id: string;
    type: 'visitor' | 'order' | 'stock' | 'review' | 'import' | 'inquiry' | 'catering' | 'finance' | 'error';
    title: string;
    message: string;
    createdAt: string;
  } | null;
  recentEvents: Array<{
    id: string;
    type: 'visitor' | 'order' | 'stock' | 'review' | 'import' | 'inquiry' | 'catering' | 'finance' | 'error';
    title: string;
    message: string;
    createdAt: string;
  }>;
}
