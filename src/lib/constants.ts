import type {AppRole, OrderStatus, ReservationStatus} from './types';

/** Verified from the supplied Google Maps listing on 2026-12-28. */
export const VERIFIED_BUSINESS = {
  name: 'The Coffee Bean',
  address: 'Shop No. 6, Rishabh Raj Astral, Road No. 3, IC Colony, Borivali West, Mumbai, Maharashtra 400103',
  shortAddress: 'Rishabh Raj Astral, IC Colony Rd, Borivali West',
  phone: '+91 93092 17938',
  phoneHref: 'tel:+919309217938',
  hours: '11:00 AM – 12:00 AM, every day',
  instagramHandle: '@thecoffeebean_borivali',
  instagramUrl: 'https://www.instagram.com/thecoffeebean_borivali',
  mapsUrl: 'https://www.google.com/maps/place/The+Coffee+Bean/data=!4m2!3m1!1s0x0:0x5dd58c4fafd9123b',
  directionsUrl:
    'https://www.google.com/maps/dir/?api=1&destination=The+Coffee+Bean%2C+Shop+No+6%2C+Rishabh+Raj+Astral%2C+IC+Colony+Rd%2C+Borivali+West%2C+Mumbai%2C+Maharashtra+400103',
  mapEmbedUrl:
    'https://www.google.com/maps?q=The%20Coffee%20Bean%2C%20Rishabh%20Raj%20Astral%2C%20IC%20Colony%20Rd%2C%20Borivali%20West%2C%20Mumbai%20400103&z=17&output=embed',
  latitude: 19.2470706,
  longitude: 72.84862284,
  googleCid: '6761464689447211579',
  googleFeatureId: '0x3be7b160cfa611cf:0x5dd58c4fafd9123b',
  googleRating: 4.8,
  googleReviewCount: 6,
  sourceUrl: 'https://share.google/71HuPgdycNAKogHxd',
} as const;

export const BRAND = {
  displayName: 'THE COFFEE BEAN',
  projectName: 'The Coffee Beans',
  tagline: 'Your Everyday Coffee Destination',
  city: 'Borivali West, Mumbai',
} as const;

export const ROLES: AppRole[] = ['owner', 'manager', 'cashier', 'waiter', 'kitchen'];

export const ROLE_LABEL: Record<AppRole, string> = {
  owner: 'Owner',
  manager: 'Manager',
  cashier: 'Cashier',
  waiter: 'Waiter',
  kitchen: 'Kitchen',
};

export const ROLE_HOME: Record<AppRole, string> = {
  owner: '/owner/dashboard',
  manager: '/manager/dashboard',
  cashier: '/cashier/pos',
  waiter: '/waiter/orders',
  kitchen: '/kitchen/display',
};

export interface NavItem {
  section: string;
  label: string;
  icon: string;
}

/** The allow-list. A role can only open a section listed here. */
export const ROLE_NAV: Record<AppRole, NavItem[]> = {
  owner: [
    {section: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard'},
    {section: 'orders', label: 'Orders', icon: 'ReceiptText'},
    {section: 'pos', label: 'POS', icon: 'ScanLine'},
    {section: 'kitchen', label: 'Kitchen', icon: 'ChefHat'},
    {section: 'tables', label: 'Tables', icon: 'Armchair'},
    {section: 'menu', label: 'Menu', icon: 'Coffee'},
    {section: 'inventory', label: 'Inventory', icon: 'Boxes'},
    {section: 'expenses', label: 'Expenses', icon: 'Wallet'},
    {section: 'staff', label: 'Staff', icon: 'Users'},
    {section: 'attendance', label: 'Attendance', icon: 'CalendarCheck'},
    {section: 'reservations', label: 'Reservations', icon: 'CalendarClock'},
    {section: 'messages', label: 'Messages', icon: 'Mail'},
    {section: 'reports', label: 'Reports', icon: 'ChartNoAxesCombined'},
    {section: 'gallery', label: 'Gallery', icon: 'Images'},
    {section: 'website', label: 'Website content', icon: 'Globe2'},
    {section: 'settings', label: 'Settings', icon: 'Settings'},
    {section: 'audit', label: 'Audit logs', icon: 'ScrollText'},
  ],
  manager: [
    {section: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard'},
    {section: 'orders', label: 'Orders', icon: 'ReceiptText'},
    {section: 'tables', label: 'Tables', icon: 'Armchair'},
    {section: 'menu', label: 'Menu', icon: 'Coffee'},
    {section: 'inventory', label: 'Inventory', icon: 'Boxes'},
    {section: 'expenses', label: 'Expenses', icon: 'Wallet'},
    {section: 'attendance', label: 'Attendance', icon: 'CalendarCheck'},
    {section: 'reservations', label: 'Reservations', icon: 'CalendarClock'},
    {section: 'messages', label: 'Messages', icon: 'Mail'},
    {section: 'reports', label: 'Reports', icon: 'ChartNoAxesCombined'},
  ],
  cashier: [
    {section: 'pos', label: 'New order / POS', icon: 'ScanLine'},
    {section: 'orders', label: 'Bills & history', icon: 'ReceiptText'},
    {section: 'attendance', label: 'My attendance', icon: 'CalendarCheck'},
  ],
  waiter: [
    {section: 'orders', label: 'Tables & orders', icon: 'ConciergeBell'},
    {section: 'attendance', label: 'My attendance', icon: 'CalendarCheck'},
  ],
  kitchen: [{section: 'display', label: 'Kitchen display', icon: 'ChefHat'}],
};

export const ORDER_STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  new: ['accepted', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  new: 'New',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const ORDER_TYPE_LABEL: Record<string, string> = {
  dine_in: 'Dine-in',
  takeaway: 'Takeaway',
  delivery: 'Delivery',
};

export const PAYMENT_LABEL: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  online: 'Online',
};

export const RESERVATION_STATUS_LABEL: Record<ReservationStatus, string> = {
  pending: 'Pending review',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
};

export const EXPENSE_CATEGORY_SEED = [
  {name: 'Rent', slug: 'rent'},
  {name: 'Electricity', slug: 'electricity'},
  {name: 'Gas', slug: 'gas'},
  {name: 'Ingredients', slug: 'ingredients'},
  {name: 'Supplies', slug: 'supplies'},
  {name: 'Maintenance', slug: 'maintenance'},
  {name: 'Staff', slug: 'staff'},
  {name: 'Miscellaneous', slug: 'miscellaneous'},
];

export const GALLERY_CATEGORIES = ['Interior', 'Coffee', 'Food', 'Atmosphere', 'Exterior'];
