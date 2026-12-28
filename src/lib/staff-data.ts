import {createClient} from '@/lib/supabase/server';
import {toLocalISODate} from '@/lib/utils';
import type {StaffSession} from '@/lib/auth';
import type {WorkspaceData} from '@/lib/staff-types';
import type {
  Attendance,
  AuditLog,
  CafeSettings,
  ContactMessage,
  DiningTable,
  Employee,
  Expense,
  ExpenseCategory,
  GalleryMedia,
  InventoryItem,
  InventoryMovement,
  LeaveRequest,
  MenuAddon,
  MenuCategory,
  MenuItem,
  MenuVariant,
  NotificationRow,
  Order,
  Payment,
  Profile,
  Reservation,
} from '@/lib/types';

const EMPTY: WorkspaceData = {
  settings: null,
  categories: [],
  items: [],
  variants: [],
  addons: [],
  tables: [],
  orders: [],
  payments: [],
  inventory: [],
  movements: [],
  expenseCategories: [],
  expenses: [],
  profiles: [],
  employees: [],
  attendance: [],
  leaves: [],
  reservations: [],
  messages: [],
  gallery: [],
  contentRows: [],
  auditLogs: [],
  notifications: [],
};

type QueryResult = {data: unknown; error: {message: string} | null};

async function rows<T>(query: PromiseLike<QueryResult>, label: string): Promise<T[]> {
  const {data, error} = await query;
  if (error) {
    console.error(`[staff-data] ${label}:`, error.message);
    return [];
  }
  return (data ?? []) as T[];
}

function isoDaysAgo(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function isoMonthStart() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
}

function attachItemDetails(
  itemsRaw: Array<Record<string, unknown>>,
  categories: MenuCategory[],
  variants: MenuVariant[],
  addons: MenuAddon[],
): MenuItem[] {
  return itemsRaw.map((raw) => {
    const item = raw as unknown as MenuItem;
    return {
      ...item,
      price: Number(item.price),
      sort_order: Number(item.sort_order ?? 0),
      is_veg: Boolean(item.is_veg),
      is_available: Boolean(item.is_available),
      is_featured: Boolean(item.is_featured),
      is_placeholder: Boolean(item.is_placeholder),
      inventory_per_unit: Number(item.inventory_per_unit ?? 0),
      category: categories.find((c) => c.id === item.category_id),
      variants: variants.filter((v) => v.menu_item_id === item.id).sort((a, b) => a.price_delta - b.price_delta),
      addons: addons.filter((a) => a.menu_item_id === item.id),
    };
  });
}

/**
 * Loads only the data a section needs, using the signed-in user's Supabase
 * client so Row Level Security is applied to every read.
 */
export async function loadWorkspaceData(session: StaffSession, section: string): Promise<WorkspaceData> {
  const supabase = await createClient();
  const role = session.profile.role;
  const data: WorkspaceData = {...EMPTY};

  if (section === 'dashboard') {
    const [settings, orders, payments, expenses, tables, inventory, reservations, attendance, employees, expenseCategories, categories, itemsRes] =
      await Promise.all([
        supabase.from('cafe_settings').select('*').limit(1).maybeSingle(),
        rows<Order>(
          supabase
            .from('orders')
            .select('*, order_items(*)')
            .gte('created_at', isoDaysAgo(30))
            .order('created_at', {ascending: false})
            .limit(1000),
          'dashboard orders',
        ),
        rows<Payment>(
          supabase.from('payments').select('*').gte('created_at', isoDaysAgo(30)).limit(1000),
          'dashboard payments',
        ),
        rows<Expense>(
          supabase
            .from('expenses')
            .select('*, expense_categories(name)')
            .gte('expense_date', isoMonthStart().slice(0, 10))
            .order('expense_date', {ascending: false})
            .limit(500),
          'dashboard expenses',
        ),
        rows<DiningTable>(supabase.from('dining_tables').select('*').order('sort_order'), 'dashboard tables'),
        rows<InventoryItem>(supabase.from('inventory_items').select('*').order('name'), 'dashboard inventory'),
        rows<Reservation>(
          supabase.from('reservations').select('*').eq('status', 'pending').order('created_at', {ascending: false}).limit(12),
          'dashboard reservations',
        ),
        rows<Attendance>(
          supabase
            .from('attendance')
            .select('*, employees(employee_code, profile_id, profiles(full_name))')
            .eq('work_date', toLocalISODate())
            .limit(100),
          'dashboard attendance',
        ),
        rows<Employee>(supabase.from('employees').select('*'), 'dashboard employees'),
        rows<ExpenseCategory>(supabase.from('expense_categories').select('*').order('name'), 'dashboard expense categories'),
        rows<MenuCategory>(supabase.from('menu_categories').select('*').order('sort_order'), 'dashboard categories'),
        rows<Record<string, unknown>>(supabase.from('menu_items').select('*').order('sort_order'), 'dashboard items'),
      ]);
    data.settings = (settings.data as CafeSettings | null) ?? null;
    data.orders = orders;
    data.payments = payments;
    data.expenses = expenses;
    data.tables = tables;
    data.inventory = inventory;
    data.reservations = reservations;
    data.attendance = attendance;
    data.employees = employees;
    data.expenseCategories = expenseCategories;
    data.categories = categories;
    data.items = attachItemDetails(itemsRes, categories, [], []);
    return data;
  }

  if (section === 'reports') {
    const [settings, orders, payments, expenses, categories, itemsRes, variants, addons] = await Promise.all([
      supabase.from('cafe_settings').select('*').limit(1).maybeSingle(),
      rows<Order>(
        supabase
          .from('orders')
          .select('*, order_items(*), dining_tables(label)')
          .gte('created_at', isoDaysAgo(365))
          .order('created_at', {ascending: true})
          .limit(1000),
        'report orders',
      ),
      rows<Payment>(supabase.from('payments').select('*').gte('created_at', isoDaysAgo(365)).order('created_at').limit(1000), 'report payments'),
      rows<Expense>(
        supabase
          .from('expenses')
          .select('*, expense_categories(name)')
          .gte('expense_date', isoDaysAgo(365).slice(0, 10))
          .order('expense_date', {ascending: true})
          .limit(1000),
        'report expenses',
      ),
      rows<MenuCategory>(supabase.from('menu_categories').select('*').order('sort_order'), 'report categories'),
      rows<Record<string, unknown>>(supabase.from('menu_items').select('*').order('sort_order'), 'report items'),
      rows<MenuVariant>(supabase.from('menu_variants').select('*'), 'report variants'),
      rows<MenuAddon>(supabase.from('menu_addons').select('*'), 'report addons'),
    ]);
    data.settings = (settings.data as CafeSettings | null) ?? null;
    data.orders = orders;
    data.payments = payments;
    data.expenses = expenses;
    data.categories = categories;
    data.items = attachItemDetails(itemsRes, categories, variants, addons);
    return data;
  }

  if (section === 'pos') {
    const [settings, categories, itemsRes, variants, addons, tables, orders] = await Promise.all([
      supabase.from('cafe_settings').select('*').limit(1).maybeSingle(),
      rows<MenuCategory>(supabase.from('menu_categories').select('*').eq('is_active', true).order('sort_order'), 'pos categories'),
      rows<Record<string, unknown>>(supabase.from('menu_items').select('*').order('sort_order'), 'pos items'),
      rows<MenuVariant>(supabase.from('menu_variants').select('*').order('price_delta'), 'pos variants'),
      rows<MenuAddon>(supabase.from('menu_addons').select('*').eq('is_active', true).order('price'), 'pos addons'),
      rows<DiningTable>(supabase.from('dining_tables').select('*').order('sort_order'), 'pos tables'),
      rows<Order>(
        supabase
          .from('orders')
          .select('*, order_items(*), payments(*), dining_tables(label)')
          .order('created_at', {ascending: false})
          .limit(150),
        'pos orders',
      ),
    ]);
    data.settings = (settings.data as CafeSettings | null) ?? null;
    data.categories = categories;
    data.variants = variants;
    data.addons = addons;
    data.items = attachItemDetails(itemsRes, categories, variants, addons).filter((i) => i.is_available);
    data.tables = tables;
    data.orders = orders;
    return data;
  }

  if (section === 'kitchen') {
    data.orders = await rows<Order>(
      supabase
        .from('orders')
        .select('*, order_items(*), dining_tables(label)')
        .in('status', ['new', 'accepted', 'preparing', 'ready'])
        .order('created_at', {ascending: true})
        .limit(120),
      'kitchen orders',
    );
    return data;
  }

  if (section === 'orders' && role === 'waiter') {
    const [settings, categories, itemsRes, variants, addons, tables, orders, notifications] = await Promise.all([
      supabase.from('cafe_settings').select('*').limit(1).maybeSingle(),
      rows<MenuCategory>(supabase.from('menu_categories').select('*').eq('is_active', true).order('sort_order'), 'waiter categories'),
      rows<Record<string, unknown>>(supabase.from('menu_items').select('*').order('sort_order'), 'waiter items'),
      rows<MenuVariant>(supabase.from('menu_variants').select('*').order('price_delta'), 'waiter variants'),
      rows<MenuAddon>(supabase.from('menu_addons').select('*').eq('is_active', true).order('price'), 'waiter addons'),
      rows<DiningTable>(supabase.from('dining_tables').select('*').order('sort_order'), 'waiter tables'),
      rows<Order>(
        supabase
          .from('orders')
          .select('*, order_items(*), payments(*), dining_tables(label)')
          .in('status', ['new', 'accepted', 'preparing', 'ready'])
          .eq('payment_status', 'unpaid')
          .order('created_at', {ascending: false})
          .limit(120),
        'waiter orders',
      ),
      rows<NotificationRow>(
        supabase.from('notifications').select('*').eq('user_id', session.userId).order('created_at', {ascending: false}).limit(25),
        'waiter notifications',
      ),
    ]);
    data.settings = (settings.data as CafeSettings | null) ?? null;
    data.categories = categories;
    data.variants = variants;
    data.addons = addons;
    data.items = attachItemDetails(itemsRes, categories, variants, addons).filter((i) => i.is_available);
    data.tables = tables;
    data.orders = orders;
    data.notifications = notifications;
    return data;
  }

  if (section === 'orders') {
    const [settings, orders] = await Promise.all([
      supabase.from('cafe_settings').select('*').limit(1).maybeSingle(),
      rows<Order>(
        supabase
          .from('orders')
          .select('*, order_items(*), payments(*), dining_tables(label)')
          .order('created_at', {ascending: false})
          .limit(300),
        'orders list',
      ),
    ]);
    data.settings = (settings.data as CafeSettings | null) ?? null;
    data.orders = orders;
    return data;
  }

  if (section === 'tables') {
    const [tables, orders] = await Promise.all([
      rows<DiningTable>(supabase.from('dining_tables').select('*').order('sort_order'), 'tables'),
      rows<Order>(
        supabase
          .from('orders')
          .select('*, order_items(*)')
          .eq('payment_status', 'unpaid')
          .in('status', ['new', 'accepted', 'preparing', 'ready'])
          .order('created_at', {ascending: false})
          .limit(120),
        'table orders',
      ),
    ]);
    data.tables = tables;
    data.orders = orders;
    return data;
  }

  if (section === 'menu') {
    const [categories, itemsRes, variants, addons, inventory] = await Promise.all([
      rows<MenuCategory>(supabase.from('menu_categories').select('*').order('sort_order'), 'menu categories'),
      rows<Record<string, unknown>>(supabase.from('menu_items').select('*').order('sort_order'), 'menu items'),
      rows<MenuVariant>(supabase.from('menu_variants').select('*').order('price_delta'), 'menu variants'),
      rows<MenuAddon>(supabase.from('menu_addons').select('*').order('price'), 'menu addons'),
      rows<InventoryItem>(supabase.from('inventory_items').select('*').eq('is_active', true).order('name'), 'menu inventory'),
    ]);
    data.categories = categories;
    data.variants = variants;
    data.addons = addons;
    data.items = attachItemDetails(itemsRes, categories, variants, addons);
    data.inventory = inventory;
    return data;
  }

  if (section === 'inventory') {
    const [inventory, movements] = await Promise.all([
      rows<InventoryItem>(supabase.from('inventory_items').select('*').order('name'), 'inventory items'),
      rows<InventoryMovement>(
        supabase
          .from('inventory_movements')
          .select('*, inventory_items(name, unit), profiles(full_name)')
          .order('created_at', {ascending: false})
          .limit(200),
        'inventory movements',
      ),
    ]);
    data.inventory = inventory;
    data.movements = movements;
    return data;
  }

  if (section === 'expenses') {
    const [categories, expenses] = await Promise.all([
      rows<ExpenseCategory>(supabase.from('expense_categories').select('*').eq('is_active', true).order('name'), 'expense categories'),
      rows<Expense>(
        supabase
          .from('expenses')
          .select('*, expense_categories(name), profiles(full_name)')
          .order('expense_date', {ascending: false})
          .limit(500),
        'expenses',
      ),
    ]);
    const paths = Array.from(
      new Set(
        expenses
          .map((e) => e.receipt_url)
          .filter((u): u is string => Boolean(u && !/^https?:\/\//i.test(u))),
      ),
    );
    if (paths.length) {
      const {data: signed} = await supabase.storage.from('receipts').createSignedUrls(paths, 3600);
      for (const expense of expenses) {
        if (expense.receipt_url && !/^https?:\/\//i.test(expense.receipt_url)) {
          const match = signed?.find((s) => s.path === expense.receipt_url);
          expense.receipt_signed_url = match?.signedUrl ?? null;
        } else {
          expense.receipt_signed_url = expense.receipt_url;
        }
      }
    }
    data.expenseCategories = categories;
    data.expenses = expenses;
    return data;
  }

  if (section === 'staff') {
    const [profiles, employees] = await Promise.all([
      rows<Profile>(supabase.from('profiles').select('*').order('created_at'), 'staff profiles'),
      rows<Employee>(supabase.from('employees').select('*').order('joined_on'), 'staff employees'),
    ]);
    data.profiles = profiles;
    data.employees = employees;
    return data;
  }

  if (section === 'attendance') {
    const [employees, attendance, leaves] = await Promise.all([
      rows<Employee>(
        supabase.from('employees').select('*, profiles(full_name, role, email)').order('employee_code'),
        'attendance employees',
      ),
      rows<Attendance>(
        supabase
          .from('attendance')
          .select('*, employees(employee_code, profile_id, profiles(full_name))')
          .gte('work_date', isoDaysAgo(30).slice(0, 10))
          .order('work_date', {ascending: false})
          .limit(600),
        'attendance rows',
      ),
      rows<LeaveRequest>(
        supabase
          .from('leave_requests')
          .select('*, employees(employee_code, profiles(full_name))')
          .order('created_at', {ascending: false})
          .limit(100),
        'leave requests',
      ),
    ]);
    data.employees = employees;
    data.attendance = attendance;
    data.leaves = leaves;
    return data;
  }

  if (section === 'reservations') {
    data.reservations = await rows<Reservation>(
      supabase.from('reservations').select('*').order('created_at', {ascending: false}).limit(400),
      'reservations',
    );
    return data;
  }

  if (section === 'messages') {
    data.messages = await rows<ContactMessage>(
      supabase.from('contact_messages').select('*').order('created_at', {ascending: false}).limit(300),
      'contact messages',
    );
    return data;
  }

  if (section === 'gallery') {
    data.gallery = await rows<GalleryMedia>(
      supabase.from('gallery_media').select('*').order('sort_order').limit(300),
      'gallery admin',
    );
    return data;
  }

  if (section === 'website' || section === 'settings') {
    const [settings, content] = await Promise.all([
      supabase.from('cafe_settings').select('*').limit(1).maybeSingle(),
      rows<{key: string; value: unknown}>(supabase.from('website_content').select('key, value'), 'website content'),
    ]);
    data.settings = (settings.data as CafeSettings | null) ?? null;
    data.contentRows = content;
    return data;
  }

  if (section === 'audit') {
    data.auditLogs = await rows<AuditLog>(
      supabase
        .from('audit_logs')
        .select('*, profiles(full_name, role)')
        .order('created_at', {ascending: false})
        .limit(300),
      'audit logs',
    );
    return data;
  }

  return data;
}

export {isoDaysAgo, isoMonthStart};
