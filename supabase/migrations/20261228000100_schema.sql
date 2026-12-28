-- THE COFFEE BEAN — schema
-- PostgreSQL / Supabase. Single-café deployment with branch-aware tables.

create extension if not exists pgcrypto;

-- ---------- enums ----------
create type public.app_role as enum ('owner', 'manager', 'cashier', 'waiter', 'kitchen');
create type public.table_status as enum ('available', 'occupied', 'reserved', 'inactive');
create type public.order_type as enum ('dine_in', 'takeaway', 'delivery');
create type public.order_status as enum ('new', 'accepted', 'preparing', 'ready', 'completed', 'cancelled');
create type public.payment_status as enum ('unpaid', 'paid', 'refunded');
create type public.payment_record_status as enum ('paid', 'refunded');
create type public.payment_method as enum ('cash', 'upi', 'card');
create type public.attendance_status as enum ('present', 'absent', 'leave', 'half_day');
create type public.leave_status as enum ('pending', 'approved', 'rejected');
create type public.reservation_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type public.movement_type as enum ('addition', 'deduction', 'waste', 'adjustment');
create type public.media_type as enum ('image', 'video');

-- ---------- branches ----------
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  address text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.branches (id, name, code, address, phone)
values (
  '00000000-0000-4000-8000-000000000010',
  'The Coffee Bean — IC Colony',
  'IC-COLONY',
  'Shop No. 6, Rishabh Raj Astral, Road No. 3, IC Colony, Borivali West, Mumbai, Maharashtra 400103',
  '+91 93092 17938'
);

create sequence public.order_number_seq start 1;
create sequence public.invoice_number_seq start 1;

-- ---------- identity ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  phone text,
  role public.app_role not null default 'waiter',
  active boolean not null default false,
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_email_lowercase check (email = lower(email))
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  employee_code text not null unique,
  designation text,
  joined_on date not null default current_date,
  status text not null default 'active' check (status in ('active', 'inactive')),
  emergency_contact text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- café settings ----------
create table public.cafe_settings (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null unique references public.branches(id) on delete cascade,
  business_name text not null,
  tagline text,
  address text not null,
  phone text not null,
  email text,
  instagram_url text,
  map_url text,
  directions_url text,
  latitude numeric(10, 7),
  longitude numeric(10, 7),
  opening_hours jsonb not null default '{}'::jsonb,
  tax_percent numeric(5, 2) not null default 5 check (tax_percent between 0 and 100),
  service_charge_percent numeric(5, 2) not null default 0 check (service_charge_percent between 0 and 100),
  currency text not null default 'INR' check (char_length(currency) = 3),
  invoice_prefix text not null default 'TCB' check (invoice_prefix ~ '^[A-Z0-9]{1,8}$'),
  gst_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- inventory ----------
create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  name text not null,
  category text not null default 'Supplies',
  unit text not null,
  current_stock numeric(12, 3) not null default 0 check (current_stock >= 0),
  low_stock_threshold numeric(12, 3) not null default 0 check (low_stock_threshold >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, name)
);

-- ---------- menu ----------
create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  name text not null,
  slug text not null,
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, slug)
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  category_id uuid not null references public.menu_categories(id) on delete restrict,
  name text not null,
  slug text not null,
  description text,
  price numeric(10, 2) not null check (price >= 0),
  image_url text,
  is_veg boolean not null default true,
  is_available boolean not null default true,
  is_featured boolean not null default false,
  is_placeholder boolean not null default false,
  sort_order integer not null default 0,
  inventory_item_id uuid references public.inventory_items(id) on delete set null,
  inventory_per_unit numeric(10, 3) not null default 0 check (inventory_per_unit >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, slug)
);

create table public.menu_variants (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  name text not null,
  price_delta numeric(10, 2) not null default 0,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (menu_item_id, name)
);

create table public.menu_addons (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  name text not null,
  price numeric(10, 2) not null default 0 check (price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (menu_item_id, name)
);

-- ---------- tables ----------
create table public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  label text not null,
  capacity integer not null default 2 check (capacity between 1 and 50),
  zone text not null default 'Indoor',
  status public.table_status not null default 'available',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, label)
);

-- ---------- orders ----------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  order_number text not null,
  invoice_number text,
  order_type public.order_type not null,
  table_id uuid references public.dining_tables(id) on delete set null,
  status public.order_status not null default 'new',
  payment_status public.payment_status not null default 'unpaid',
  waiter_id uuid references public.profiles(id) on delete set null,
  cashier_id uuid references public.profiles(id) on delete set null,
  customer_name text,
  customer_phone text,
  notes text,
  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  discount_type text check (discount_type in ('percent', 'fixed')),
  discount_value numeric(12, 2) not null default 0 check (discount_value >= 0),
  discount_amount numeric(12, 2) not null default 0 check (discount_amount >= 0),
  tax_percent numeric(5, 2) not null default 0 check (tax_percent between 0 and 100),
  tax_amount numeric(12, 2) not null default 0 check (tax_amount >= 0),
  service_charge numeric(12, 2) not null default 0 check (service_charge >= 0),
  total numeric(12, 2) not null default 0 check (total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint orders_dine_in_needs_table check (order_type <> 'dine_in' or table_id is not null),
  constraint orders_number_unique unique (branch_id, order_number),
  constraint orders_invoice_unique unique (invoice_number)
);

create index orders_branch_created_idx on public.orders (branch_id, created_at desc);
create index orders_status_idx on public.orders (status);
create index orders_payment_status_idx on public.orders (payment_status);
create index orders_waiter_idx on public.orders (waiter_id);
create index orders_table_idx on public.orders (table_id);
create index orders_cashier_idx on public.orders (cashier_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  item_name text not null,
  variant_id uuid references public.menu_variants(id) on delete set null,
  variant_name text,
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 100),
  addons jsonb not null default '[]'::jsonb check (jsonb_typeof(addons) = 'array'),
  special_instructions text,
  line_total numeric(12, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index order_items_order_idx on public.order_items (order_id);
create index order_items_menu_item_idx on public.order_items (menu_item_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  changed_by uuid references public.profiles(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index order_status_history_order_idx on public.order_status_history (order_id, created_at);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  amount numeric(12, 2) not null check (amount > 0),
  method public.payment_method not null,
  status public.payment_record_status not null default 'paid',
  transaction_ref text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index payments_order_idx on public.payments (order_id);
create index payments_branch_created_idx on public.payments (branch_id, created_at desc);

-- ---------- expenses ----------
create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  name text not null,
  slug text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (branch_id, slug)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  category_id uuid not null references public.expense_categories(id) on delete restrict,
  amount numeric(12, 2) not null check (amount > 0),
  description text not null,
  expense_date date not null default current_date,
  recorded_by uuid references public.profiles(id) on delete set null,
  receipt_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index expenses_branch_date_idx on public.expenses (branch_id, expense_date desc);

-- ---------- attendance & leave ----------
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  work_date date not null default current_date,
  check_in timestamptz,
  check_out timestamptz,
  status public.attendance_status not null default 'present',
  notes text,
  created_at timestamptz not null default now(),
  constraint attendance_unique_day unique (employee_id, work_date),
  constraint attendance_time_order check (check_out is null or check_in is null or check_out >= check_in)
);

create index attendance_date_idx on public.attendance (work_date desc);

create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  reason text not null,
  status public.leave_status not null default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint leave_dates_valid check (end_date >= start_date)
);

create index leave_requests_employee_idx on public.leave_requests (employee_id, created_at desc);

-- ---------- reservations ----------
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  name text not null,
  phone text not null,
  email text,
  reservation_date date not null,
  reservation_time time not null,
  guest_count integer not null check (guest_count between 1 and 30),
  special_request text,
  status public.reservation_status not null default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index reservations_date_idx on public.reservations (reservation_date, reservation_time);
create index reservations_status_idx on public.reservations (status);

-- ---------- inventory movements ----------
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  inventory_item_id uuid not null references public.inventory_items(id) on delete cascade,
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  movement_type public.movement_type not null,
  quantity numeric(12, 3) not null check (quantity > 0),
  note text,
  reference_order_id uuid references public.orders(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index inventory_movements_item_idx on public.inventory_movements (inventory_item_id, created_at desc);

-- ---------- website / CMS ----------
create table public.gallery_media (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  title text not null,
  caption text,
  media_type public.media_type not null default 'image',
  url text not null,
  thumbnail_url text,
  category text not null default 'Interior',
  sort_order integer not null default 0,
  is_featured boolean not null default false,
  is_published boolean not null default true,
  is_placeholder boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index gallery_media_order_idx on public.gallery_media (branch_id, sort_order);

create table public.website_content (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  key text not null,
  value jsonb not null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, key)
);

-- ---------- audit & notifications ----------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  type text not null default 'info',
  order_id uuid references public.orders(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, is_read, created_at desc);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null default '00000000-0000-4000-8000-000000000010' references public.branches(id),
  name text not null,
  email text not null,
  phone text,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index contact_messages_created_idx on public.contact_messages (created_at desc);
