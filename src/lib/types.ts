export type AppRole = 'owner' | 'manager' | 'cashier' | 'waiter' | 'kitchen';
export type OrderStatus = 'new' | 'accepted' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type OrderType = 'dine_in' | 'takeaway' | 'delivery';
export type PaymentMethod = 'cash' | 'upi' | 'card' | 'online';
export type OrderChannel = 'pos' | 'waiter' | 'online';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export type TableStatus = 'available' | 'occupied' | 'reserved' | 'inactive';
export type ReservationStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type MovementType = 'addition' | 'deduction' | 'waste' | 'adjustment';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: AppRole;
  active: boolean;
  branch_id: string;
  created_at: string;
}

export interface CafeSettings {
  id: string;
  branch_id: string;
  business_name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string | null;
  instagram_url: string;
  map_url: string;
  directions_url: string;
  latitude: number | null;
  longitude: number | null;
  opening_hours: Record<string, string>;
  tax_percent: number;
  service_charge_percent: number;
  currency: string;
  invoice_prefix: string;
  gst_number: string | null;
  updated_at?: string;
}

export interface MenuVariant {
  id: string;
  menu_item_id?: string;
  name: string;
  price_delta: number;
  is_default: boolean;
}

export interface MenuAddon {
  id: string;
  menu_item_id?: string;
  name: string;
  price: number;
  is_active: boolean;
}

export interface MenuCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  image_url: string | null;
  is_veg: boolean;
  is_available: boolean;
  is_featured: boolean;
  is_placeholder: boolean;
  sort_order: number;
  inventory_item_id?: string | null;
  inventory_per_unit?: number;
  category?: MenuCategory;
  variants: MenuVariant[];
  addons: MenuAddon[];
}

export interface DiningTable {
  id: string;
  label: string;
  capacity: number;
  zone: string;
  status: TableStatus;
  sort_order: number;
}

export interface OrderAddon {
  id?: string;
  name: string;
  price: number;
}

export interface OrderItem {
  id: string;
  order_id?: string;
  menu_item_id: string | null;
  item_name: string;
  variant_id?: string | null;
  variant_name: string | null;
  unit_price: number;
  quantity: number;
  addons: OrderAddon[];
  special_instructions: string | null;
  line_total: number;
}

export interface Payment {
  id: string;
  order_id: string;
  amount: number;
  method: PaymentMethod;
  status: 'paid' | 'refunded';
  transaction_ref: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  invoice_number: string | null;
  order_type: OrderType;
  table_id: string | null;
  status: OrderStatus;
  payment_status: PaymentStatus;
  waiter_id: string | null;
  cashier_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  customer_address?: string | null;
  channel?: OrderChannel;
  gateway?: string | null;
  gateway_order_id?: string | null;
  gateway_payment_id?: string | null;
  notes: string | null;
  subtotal: number;
  discount_type: 'percent' | 'fixed' | null;
  discount_value: number;
  discount_amount: number;
  tax_percent: number;
  tax_amount: number;
  service_charge: number;
  total: number;
  created_at: string;
  updated_at?: string;
  completed_at: string | null;
  order_items?: OrderItem[];
  payments?: Payment[];
  dining_tables?: {label: string} | null;
  table_label?: string | null;
}

export interface OrderStatusHistory {
  id: string;
  order_id: string;
  status: OrderStatus;
  changed_by: string | null;
  note: string | null;
  created_at: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
}

export interface Expense {
  id: string;
  category_id: string;
  amount: number;
  description: string;
  expense_date: string;
  recorded_by: string | null;
  receipt_url: string | null;
  receipt_signed_url?: string | null;
  created_at: string;
  expense_categories?: {name: string} | null;
  profiles?: {full_name: string} | null;
}

export interface Employee {
  id: string;
  profile_id: string;
  employee_code: string;
  designation: string | null;
  joined_on: string;
  status: 'active' | 'inactive';
  emergency_contact: string | null;
  profiles?: {full_name?: string; role?: AppRole; email?: string} | null;
}

export interface Attendance {
  id: string;
  employee_id: string;
  work_date: string;
  check_in: string | null;
  check_out: string | null;
  status: 'present' | 'absent' | 'leave' | 'half_day';
  notes: string | null;
  employees?: {profile_id?: string; employee_code?: string; profiles?: {full_name: string} | null} | null;
}

export interface LeaveRequest {
  id: string;
  employee_id: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  employees?: {employee_code?: string; profiles?: {full_name: string} | null} | null;
}

export interface Reservation {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  reservation_date: string;
  reservation_time: string;
  guest_count: number;
  special_request: string | null;
  status: ReservationStatus;
  created_at: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  current_stock: number;
  low_stock_threshold: number;
  is_active: boolean;
}

export interface InventoryMovement {
  id: string;
  inventory_item_id: string;
  movement_type: MovementType;
  quantity: number;
  note: string | null;
  reference_order_id: string | null;
  created_by: string | null;
  created_at: string;
  inventory_items?: {name: string; unit: string} | null;
  profiles?: {full_name: string} | null;
}

export interface GalleryMedia {
  id: string;
  title: string;
  caption: string | null;
  media_type: 'image' | 'video';
  url: string;
  thumbnail_url: string | null;
  category: string;
  sort_order: number;
  is_featured: boolean;
  is_published: boolean;
  is_placeholder: boolean;
  created_at?: string;
}

export interface WebsiteContent {
  [key: string]: unknown;
  hero?: {
    kicker?: string;
    headline?: string;
    subheadline?: string;
    description?: string;
    image_url?: string;
  };
  about?: {
    heading?: string;
    story?: string;
    philosophy?: string;
    coffee?: string;
  };
  social?: {
    instagram_url?: string;
    handle?: string;
    posts?: string[];
  };
  testimonials?: Array<{quote: string; author: string; source?: string}>;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
  profiles?: {full_name: string; role: AppRole} | null;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  order_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  data?: unknown;
}
