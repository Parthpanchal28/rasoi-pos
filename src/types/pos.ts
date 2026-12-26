export type UserRole = 'admin' | 'waiter' | 'kitchen';

export type TableStatus = 'available' | 'occupied' | 'billing';

export type OrderType = 'dine_in' | 'takeaway';

export type OrderStatus = 'open' | 'paid' | 'cancelled';

export type KotStatus = 'pending' | 'preparing' | 'ready' | 'cancelled';

export type PaymentMode = 'upi' | 'cash' | 'card' | 'split';

export type DiscountType = 'flat' | 'percent';

export type AppScreen =
  | 'tables'
  | 'pos'
  | 'kds'
  | 'billing'
  | 'admin';

export interface Profile {
  id: string;
  full_name: string;
  role: UserRole;
  pin: string;
  phone?: string;
}

export interface RestaurantTable {
  id: string;
  label: string;
  seats: number;
  status: TableStatus;
  active_order_id: string | null;
  sort_order: number;
}

export interface MenuCategory {
  id: string;
  name: string;
  sort_order: number;
}

export interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  price: number;
  is_veg: boolean;
  is_available: boolean;
  description?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  total_visits: number;
  total_spent: number;
  last_visit_at: string | null;
}

export interface SplitPaymentDetails {
  cash: number;
  upi: number;
  card: number;
}

export interface Order {
  id: string;
  order_number: number;
  table_id: string | null;
  table_label: string;
  order_type: OrderType;
  customer_id: string | null;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  discount_type: DiscountType;
  gst_percent: number;
  total: number;
  payment_mode: PaymentMode | null;
  split_details?: SplitPaymentDetails | null;
  created_by?: string;
  created_at: string;
  paid_at: string | null;
}

export interface KotItem {
  id: string;
  kot_id: string;
  menu_item_id: string;
  item_name: string;
  price: number;
  quantity: number;
  notes: string;
  is_done: boolean;
  is_veg: boolean;
}

export interface Kot {
  id: string;
  order_id: string;
  kot_number: number;
  status: KotStatus;
  cancel_reason?: string | null;
  created_at: string;
  updated_at: string;
  items: KotItem[];
}

export interface RestaurantSettings {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  gstin: string;
  defaultGstPercent: 0 | 5;
  soundAlertsEnabled: boolean;
}

export interface CartItem {
  menu_item_id: string;
  item_name: string;
  price: number;
  quantity: number;
  notes: string;
  is_veg: boolean;
}

export interface PosState {
  isInitialized: boolean;
  profiles: Profile[];
  tables: RestaurantTable[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  customers: Customer[];
  orders: Order[];
  kots: Kot[];
  nextKotNumber: number;
  nextOrderNumber: number;
  settings: RestaurantSettings;
}
