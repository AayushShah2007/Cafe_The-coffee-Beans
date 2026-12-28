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
} from './types';

export type {Profile, Reservation} from './types';

export interface WorkspaceData {
  settings: CafeSettings | null;
  categories: MenuCategory[];
  items: MenuItem[];
  variants: MenuVariant[];
  addons: MenuAddon[];
  tables: DiningTable[];
  orders: Order[];
  payments: Payment[];
  inventory: InventoryItem[];
  movements: InventoryMovement[];
  expenseCategories: ExpenseCategory[];
  expenses: Expense[];
  profiles: Profile[];
  employees: Employee[];
  attendance: Attendance[];
  leaves: LeaveRequest[];
  reservations: Reservation[];
  messages: ContactMessage[];
  gallery: GalleryMedia[];
  contentRows: Array<{key: string; value: unknown}>;
  auditLogs: AuditLog[];
  notifications: NotificationRow[];
}
