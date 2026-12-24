import type { SupportedLanguage } from '@/lib/i18n';

export type TemplateId =
  | 'kerala-heritage'
  | 'boutique-elegance'
  | 'bakery-fresh'
  | 'modern-minimal'
  | 'artisan-gallery'
  | 'jewel-luxe';

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  unit: string; // e.g. "500g", "1kg", "Piece", "Free Size"
  imageUrl: string;
  inStock: boolean;
  category?: string;
}

export interface StoreDeliverySettings {
  flatFee: number;
  freeAboveThreshold: number;
  deliveryNotes?: string;
  method?: 'pickup' | 'delivery' | 'both';
  feeMode?: 'flat' | 'free' | 'chat';
  paymentMethods?: ('upi' | 'cod' | 'chat')[];
}

export interface Store {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  whatsappNumber: string; // e.g. "919876543210"
  upiId?: string; // Optional UPI ID (for merchant records)
  upiName?: string; // Merchant display name
  ownerEmail: string;
  ownerName: string;
  ownerAvatar?: string;
  templateId: TemplateId;
  logoUrl?: string;
  bannerUrl?: string;
  currency?: string; // ISO currency code or a legacy symbol
  locale?: SupportedLanguage;
  country?: string;
  closed?: boolean;
  deliverySettings: StoreDeliverySettings;
  products: Product[];
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface CustomerOrderDetails {
  customerName: string;
  customerPhone: string;
  address: string;
  pincode: string;
  district: string;
  paymentMethod: 'upi' | 'cod';
  notes?: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  businessWhatsapp?: string;
  locale?: SupportedLanguage;
  onboardingDraft?: OnboardingDraft;
  password?: string;
  avatar: string;
  role?: 'admin' | 'seller';
  createdAt?: string;
}

export type GoogleUser = User;
export type AuthUser = User;

export type OnboardingStep = 'language' | 'account' | 'email' | 'password' | 'phone' | 'name' | 'country' | 'currency' | 'fulfillment' | 'fee' | 'feeAmount' | 'products' | 'productName' | 'productPrice' | 'productPhoto' | 'review';

export interface OnboardingDraft {
  id: string;
  step: OnboardingStep;
  locale: SupportedLanguage;
  whatsappNumber: string;
  name: string;
  tagline?: string;
  description?: string;
  country: string;
  currency: string;
  method: 'pickup' | 'delivery' | 'both';
  feeMode: 'flat' | 'free' | 'chat';
  fee: string;
  products: Product[];
  productName: string;
  productPrice: string;
  productPhoto: string;
}

export type OrderStatus = 'pending' | 'delivered' | 'cancelled';

export type OrderPaymentChannel = 'whatsapp_checkout' | 'razorpay';

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  unit?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  storeId: string;
  storeSlug: string;
  storeName: string;
  ownerEmail: string;
  currency: string;
  customerName: string;
  customerPhone: string;
  fulfillment: 'delivery' | 'pickup';
  address?: string;
  notes?: string;
  sellerNote?: string;
  paymentMethod: 'chat' | 'upi' | 'cod';
  paymentChannel: OrderPaymentChannel;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  deliveryFeeMode: 'flat' | 'free' | 'chat';
  total: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}
