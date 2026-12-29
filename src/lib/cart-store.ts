/**
 * Public cart store. Kept outside React so the cart survives page navigation
 * and reloads (localStorage) and can be read with useSyncExternalStore
 * without hydration mismatches.
 */

export interface CartAddon {
  id: string;
  name: string;
  price: number;
}

export interface CartLine {
  key: string;
  menu_item_id: string;
  name: string;
  image_url: string | null;
  is_veg: boolean;
  variant_id: string | null;
  variant_name: string | null;
  addons: CartAddon[];
  /** item price + variant delta + add-ons, per unit */
  unit_price: number;
  quantity: number;
}

export interface CartSnapshot {
  lines: CartLine[];
  count: number;
  subtotal: number;
}

export type CartLineInput = Omit<CartLine, 'key'>;

const STORAGE_KEY = 'tcb-cart-v1';
const MAX_QTY = 20;

const EMPTY: CartSnapshot = {lines: [], count: 0, subtotal: 0};

let lines: CartLine[] = [];
let snapshot: CartSnapshot = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function lineKey(line: Pick<CartLine, 'menu_item_id' | 'variant_id' | 'addons'>) {
  const addonKey = line.addons
    .map((a) => a.id)
    .sort()
    .join(',');
  return `${line.menu_item_id}|${line.variant_id ?? ''}|${addonKey}`;
}

function recompute() {
  const count = lines.reduce((sum, l) => sum + l.quantity, 0);
  const subtotal = Math.round(lines.reduce((sum, l) => sum + l.unit_price * l.quantity, 0) * 100) / 100;
  snapshot = {lines, count, subtotal};
}

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Storage may be full or blocked. The cart still works for this page.
  }
}

function emit() {
  for (const listener of listeners) listener();
}

function sanitise(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is CartLine => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      key: String(item.key ?? lineKey(item)),
      menu_item_id: String(item.menu_item_id ?? ''),
      name: String(item.name ?? ''),
      image_url: typeof item.image_url === 'string' ? item.image_url : null,
      is_veg: Boolean(item.is_veg),
      variant_id: typeof item.variant_id === 'string' ? item.variant_id : null,
      variant_name: typeof item.variant_name === 'string' ? item.variant_name : null,
      addons: Array.isArray(item.addons) ? item.addons : [],
      unit_price: Number(item.unit_price) || 0,
      quantity: Math.min(MAX_QTY, Math.max(1, Math.trunc(Number(item.quantity) || 1))),
    }))
    .filter((item) => item.menu_item_id && item.name && item.quantity > 0);
}

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]');
    lines = sanitise(parsed);
  } catch {
    lines = [];
  }
  recompute();
}

function commit() {
  recompute();
  persist();
  emit();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!loaded) {
    load();
    // The snapshot may have changed when storage was read. Notify React.
    listener();
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    loaded = false;
    load();
    emit();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function getSnapshot(): CartSnapshot {
  return snapshot;
}

export function getServerSnapshot(): CartSnapshot {
  return EMPTY;
}

export function addToCart(input: CartLineInput) {
  if (!loaded) load();
  const key = lineKey(input);
  const existing = lines.find((l) => l.key === key);
  const quantity = Math.min(MAX_QTY, Math.max(1, Math.trunc(input.quantity) || 1));
  if (existing) {
    lines = lines.map((l) => (l.key === key ? {...l, quantity: Math.min(MAX_QTY, l.quantity + quantity)} : l));
  } else {
    lines = [...lines, {...input, key, quantity}];
  }
  commit();
}

export function setLineQuantity(key: string, quantity: number) {
  if (!loaded) load();
  const next = Math.min(MAX_QTY, Math.trunc(quantity));
  if (next <= 0) {
    lines = lines.filter((l) => l.key !== key);
  } else {
    lines = lines.map((l) => (l.key === key ? {...l, quantity: next} : l));
  }
  commit();
}

export function removeLine(key: string) {
  if (!loaded) load();
  lines = lines.filter((l) => l.key !== key);
  commit();
}

export function clearCart() {
  lines = [];
  commit();
}

/** Re-syncs cart lines with the live menu. Unavailable dishes are dropped,
 *  missing variants fall back to the menu default, and prices are refreshed. */
export function syncCartWithMenu(
  menu: Array<{
    id: string;
    name: string;
    image_url: string | null;
    is_veg: boolean;
    is_available: boolean;
    price: number;
    variants: Array<{id: string; name: string; price_delta: number; is_default: boolean}>;
    addons: Array<{id: string; name: string; price: number}>;
  }>,
) {
  if (!loaded) load();
  if (!lines.length) return;
  let changed = false;
  const next: CartLine[] = [];
  for (const line of lines) {
    const item = menu.find((m) => m.id === line.menu_item_id);
    if (!item || !item.is_available) {
      changed = true;
      continue;
    }
    const variant =
      item.variants.find((v) => v.id === line.variant_id) ??
      item.variants.find((v) => v.is_default) ??
      item.variants[0] ??
      null;
    const addons = line.addons
      .map((a) => item.addons.find((m) => m.id === a.id))
      .filter((a): a is {id: string; name: string; price: number} => Boolean(a))
      .map((a) => ({id: a.id, name: a.name, price: Number(a.price)}));
    const unit_price = Math.round((Number(item.price) + (variant?.price_delta ?? 0) + addons.reduce((s, a) => s + a.price, 0)) * 100) / 100;
    const synced: CartLine = {
      ...line,
      name: item.name,
      image_url: item.image_url,
      is_veg: item.is_veg,
      variant_id: variant?.id ?? null,
      variant_name: variant?.name ?? null,
      addons,
      unit_price,
    };
    synced.key = lineKey(synced);
    if (
      synced.key !== line.key ||
      synced.name !== line.name ||
      synced.unit_price !== line.unit_price ||
      synced.variant_id !== line.variant_id
    ) {
      changed = true;
    }
    const duplicate = next.find((l) => l.key === synced.key);
    if (duplicate) {
      next[next.indexOf(duplicate)] = {...duplicate, quantity: Math.min(MAX_QTY, duplicate.quantity + synced.quantity)};
      changed = true;
    } else {
      next.push(synced);
    }
  }
  if (changed) {
    lines = next;
    commit();
  }
}
