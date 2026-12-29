import {z} from 'zod';
import {toLocalISODate} from './utils';

const phonePattern = /^[+]?[\d][\d\s-]{7,16}$/;

export const reservationSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(100, 'Name is too long'),
  phone: z.string().trim().regex(phonePattern, 'Enter a valid phone number'),
  email: z.union([z.literal(''), z.string().trim().email('Enter a valid email address')]).optional(),
  reservation_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date')
    .refine((v) => v >= toLocalISODate(), 'Choose today or a future date'),
  reservation_time: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Choose a time')
    .refine((v) => v >= '11:00' && v <= '23:30', 'Choose a time between 11:00 AM and 11:30 PM'),
  guest_count: z.coerce.number().int().min(1, 'At least one guest').max(20, 'For 20+ guests, please call the café'),
  special_request: z.string().trim().max(500, 'Please keep this under 500 characters').optional(),
});
export type ReservationInput = z.infer<typeof reservationSchema>;

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(100, 'Name is too long'),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z.union([z.literal(''), z.string().trim().regex(phonePattern, 'Enter a valid phone number')]).optional(),
  message: z.string().trim().min(10, 'Tell us a little more (at least 10 characters)').max(2000, 'Message is too long'),
});
export type ContactInput = z.infer<typeof contactSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email('Enter your work email'),
  password: z.string().min(10, 'Password must be at least 10 characters'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const orderItemInputSchema = z.object({
  menu_item_id: z.string().min(1),
  variant_id: z.string().nullable().optional(),
  addon_ids: z.array(z.string()).optional().default([]),
  quantity: z.number().int().min(1).max(50),
  special_instructions: z.string().max(300).optional(),
});

export const createOrderSchema = z.object({
  order_type: z.enum(['dine_in', 'takeaway', 'delivery']),
  table_id: z.string().nullable().optional(),
  customer_name: z.string().trim().max(100).optional(),
  customer_phone: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(500).optional(),
  discount_type: z.enum(['percent', 'fixed']).nullable().optional(),
  discount_value: z.coerce.number().min(0).max(100000).optional(),
  items: z.array(orderItemInputSchema).min(1, 'Add at least one item'),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const onlineOrderSchema = z.object({
  order_type: z.enum(['takeaway', 'delivery']),
  customer_name: z.string().trim().min(2, 'Enter your name').max(100, 'Name is too long'),
  customer_phone: z.string().trim().regex(/^[+]?[0-9][0-9 -]{7,18}$/, 'Enter a valid phone number'),
  customer_address: z.string().trim().max(400, 'Address is too long').optional(),
  notes: z.string().trim().max(400, 'Note is too long').optional(),
  items: z
    .array(
      orderItemInputSchema.extend({
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1, 'Add at least one item')
    .max(30, 'Too many items in one order'),
});
export type OnlineOrderInput = z.infer<typeof onlineOrderSchema>;

export const settleOrderSchema = z.object({
  order_id: z.string().uuid(),
  method: z.enum(['cash', 'upi', 'card']),
  transaction_ref: z.string().trim().max(120).optional(),
  discount_type: z.enum(['none', 'percent', 'fixed']).nullable().optional(),
  discount_value: z.coerce.number().min(0).max(100000).optional(),
});

export const menuItemSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Name is required').max(100),
  category_id: z.string().uuid('Choose a category'),
  description: z.string().trim().max(600).optional(),
  price: z.coerce.number().min(0, 'Price cannot be negative').max(100000),
  image_url: z.string().trim().max(500).optional(),
  is_veg: z.boolean(),
  is_available: z.boolean(),
  is_featured: z.boolean(),
  is_placeholder: z.boolean(),
  inventory_item_id: z.string().uuid().nullable().optional(),
  inventory_per_unit: z.coerce.number().min(0).max(1000).optional(),
  variants: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        price_delta: z.coerce.number().min(0).max(100000),
        is_default: z.boolean().optional(),
      }),
    )
    .max(12)
    .optional(),
  addons: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        price: z.coerce.number().min(0).max(100000),
      }),
    )
    .max(20)
    .optional(),
});

export const expenseSchema = z.object({
  category_id: z.string().uuid('Choose a category'),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  description: z.string().trim().min(3, 'Add a short description').max(500),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date'),
  receipt_url: z.string().trim().max(500).optional(),
});

export const inventoryItemSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(100),
  category: z.string().trim().min(2).max(60),
  unit: z.string().trim().min(1, 'Unit is required').max(20),
  low_stock_threshold: z.coerce.number().min(0),
});

export const tableSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().trim().min(1, 'Label is required').max(20),
  capacity: z.coerce.number().int().min(1).max(50),
  zone: z.string().trim().min(1).max(40),
  status: z.enum(['available', 'occupied', 'reserved', 'inactive']),
});

export const inviteStaffSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().email('Enter a valid email'),
  phone: z.string().trim().max(20).optional(),
  role: z.enum(['owner', 'manager', 'cashier', 'waiter', 'kitchen']),
  password: z.string().min(10, 'Use at least 10 characters').max(72),
});

export const settingsSchema = z.object({
  business_name: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(200).optional(),
  address: z.string().trim().min(5).max(400),
  phone: z.string().trim().min(6).max(30),
  email: z.union([z.literal(''), z.string().trim().email()]).optional(),
  instagram_url: z.string().trim().url().or(z.literal('')).optional(),
  map_url: z.string().trim().url().or(z.literal('')).optional(),
  directions_url: z.string().trim().url().or(z.literal('')).optional(),
  tax_percent: z.coerce.number().min(0).max(100),
  service_charge_percent: z.coerce.number().min(0).max(100),
  invoice_prefix: z.string().trim().regex(/^[A-Z0-9]{1,8}$/, 'Use 1–8 capital letters or numbers'),
  gst_number: z.string().trim().max(30).optional(),
});
