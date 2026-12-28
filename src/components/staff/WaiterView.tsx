'use client';

import {useMemo, useState, type ComponentProps} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {
  Bell,
  CalendarCheck,
  Check,
  ChevronLeft,
  ConciergeBell,
  LogOut,
  Minus,
  Plus,
  Search,
  Send,
  Utensils,
} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {DateInput} from '@astryxdesign/core/DateInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {WorkspaceData} from '@/lib/staff-types';
import type {MenuAddon, MenuItem, MenuVariant, Order, Profile} from '@/lib/types';
import {formatDate, formatTime, inr, inrExact, round2, toLocalISODate} from '@/lib/utils';
import {advanceOrderStatusAction, createOrderAction, markNotificationsReadAction, requestBillingAction} from '@/app/actions/orders';
import {checkInAction, checkOutAction, requestLeaveAction} from '@/app/actions/attendance';
import {logoutAction} from '@/app/actions/auth';
import {EmptyState, OrderStatusPill, TableStatusPill, useRealtimeRefresh} from './ui';

interface WaiterLine {
  key: string;
  item: MenuItem;
  variant: MenuVariant | null;
  addons: MenuAddon[];
  qty: number;
  instructions: string;
}

interface WaiterCustomizing {
  item: MenuItem;
  variantId: string;
  addonIds: string[];
  qty: number;
  instructions: string;
  editingKey?: string;
}

function unitPrice(line: Pick<WaiterLine, 'item' | 'variant' | 'addons'>) {
  return Number(line.item.price) + Number(line.variant?.price_delta ?? 0) + line.addons.reduce((s, a) => s + Number(a.price), 0);
}

export function WaiterView({profile, section, data}: {profile: Profile; section: string; data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  const isAttendance = section === 'attendance';

  // Order flow state
  const [view, setView] = useState<'tables' | 'orders'>('tables');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState('all');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<WaiterLine[]>([]);
  const [customizing, setCustomizing] = useState<WaiterCustomizing | null>(null);
  const [busy, setBusy] = useState(false);
  const [requested, setRequested] = useState<Record<string, boolean>>({});

  // Attendance state
  const [leaveStart, setLeaveStart] = useState<string | undefined>(undefined);
  const [leaveEnd, setLeaveEnd] = useState<string | undefined>(undefined);
  const [leaveReason, setLeaveReason] = useState('');
  const [attBusy, setAttBusy] = useState(false);

  useRealtimeRefresh(isAttendance ? ['attendance'] : ['orders', 'order_items', 'notifications', 'dining_tables', 'payments'], (payload) => {
    if (payload.table === 'notifications' && payload.eventType === 'INSERT') {
      const body = typeof payload.new.body === 'string' ? payload.new.body : 'You have a new notification.';
      toast({body, type: 'info'});
    }
  });

  const selectedTable = useMemo(() => data.tables.find((t) => t.id === selectedTableId) ?? null, [data.tables, selectedTableId]);
  const unread = useMemo(() => data.notifications.filter((n) => !n.is_read), [data.notifications]);
  const products = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.items
      .filter((i) => i.is_available)
      .filter((i) => (categoryId === 'all' ? true : i.category_id === categoryId))
      .filter((i) => (q ? i.name.toLowerCase().includes(q) : true));
  }, [data.items, categoryId, search]);

  const subtotal = round2(cart.reduce((s, l) => s + unitPrice(l) * l.qty, 0));
  const taxPct = Number(data.settings?.tax_percent ?? 0);
  const servicePct = Number(data.settings?.service_charge_percent ?? 0);
  const service = round2((subtotal * servicePct) / 100);
  const tax = round2(((subtotal + service) * taxPct) / 100);
  const total = round2(subtotal + service + tax);
  const itemCount = cart.reduce((s, l) => s + l.qty, 0);

  const availableTables = data.tables.filter((t) => t.status === 'available').length;

  function addItem(item: MenuItem) {
    const defaultVariant = item.variants.find((v) => v.is_default) ?? item.variants[0] ?? null;
    if (item.variants.length > 0 || item.addons.length > 0) {
      setCustomizing({
        item,
        variantId: defaultVariant?.id ?? '',
        addonIds: [],
        qty: 1,
        instructions: '',
      });
      return;
    }
    setCart((prev) => {
      const key = `${item.id}|none|`;
      const existing = prev.find((l) => l.key === key && !l.instructions);
      if (existing) return prev.map((l) => (l.key === key ? {...l, qty: Math.min(50, l.qty + 1)} : l));
      return [...prev, {key, item, variant: null, addons: [], qty: 1, instructions: ''}];
    });
    toast({body: `${item.name} added`, type: 'info', isAutoHide: true, autoHideDuration: 1400});
  }

  function addCustomized() {
    if (!customizing) return;
    const {item} = customizing;
    const variant = item.variants.find((v) => v.id === customizing.variantId) ?? null;
    if (item.variants.length > 0 && !variant) {
      toast({body: 'Choose a variant.', type: 'error'});
      return;
    }
    const addons = item.addons.filter((a) => customizing.addonIds.includes(a.id));
    const instructions = customizing.instructions.trim();
    const key = `${item.id}|${variant?.id ?? 'none'}|${addons.map((a) => a.id).sort().join(',')}|${instructions}`;
    setCart((prev) => {
      if (customizing.editingKey) {
        return prev.map((l) => (l.key === customizing.editingKey ? {...l, variant, addons, qty: customizing.qty, instructions} : l));
      }
      const existing = prev.find((l) => l.key === key);
      if (existing) return prev.map((l) => (l.key === key ? {...l, qty: Math.min(50, l.qty + customizing.qty)} : l));
      return [...prev, {key, item, variant, addons, qty: customizing.qty, instructions}];
    });
    setCustomizing(null);
  }

  async function submitOrder() {
    if (!selectedTable) {
      toast({body: 'Choose a table first.', type: 'error'});
      return;
    }
    if (!cart.length) {
      toast({body: 'Add at least one item.', type: 'error'});
      return;
    }
    setBusy(true);
    const result = await createOrderAction({
      order_type: 'dine_in',
      table_id: selectedTable.id,
      items: cart.map((line) => ({
        menu_item_id: line.item.id,
        variant_id: line.variant?.id ?? null,
        addon_ids: line.addons.map((a) => a.id),
        quantity: line.qty,
        special_instructions: line.instructions || undefined,
      })),
    });
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not send the order.', type: 'error'});
      return;
    }
    const created = result.data as {order_number: string};
    toast({body: `Order ${created.order_number} sent to the kitchen.`, type: 'info'});
    setCart([]);
    setSelectedTableId(null);
    setSearch('');
    setCategoryId('all');
    setView('orders');
    router.refresh();
  }

  async function requestBill(order: Order) {
    setBusy(true);
    const result = await requestBillingAction(order.id);
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not request billing.', type: 'error'});
      return;
    }
    setRequested((prev) => ({...prev, [order.id]: true}));
    toast({body: `Billing requested for ${order.order_number}.`, type: 'info'});
  }

  async function cancelOwnNewOrder(order: Order) {
    if (!window.confirm(`Cancel ${order.order_number}? This cannot be undone.`)) return;
    setBusy(true);
    const result = await advanceOrderStatusAction(order.id, 'cancelled');
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not cancel the order.', type: 'error'});
      return;
    }
    toast({body: `${order.order_number} cancelled.`, type: 'info'});
    router.refresh();
  }

  async function dismissNotifications() {
    const result = await markNotificationsReadAction();
    if (!result.ok) {
      toast({body: result.error ?? 'Could not update notifications.', type: 'error'});
      return;
    }
    router.refresh();
  }

  // Attendance derived state
  const myEmployee = useMemo(() => data.employees.find((e) => e.profile_id === profile.id), [data.employees, profile.id]);
  const today = toLocalISODate();
  const myAttendance = useMemo(
    () =>
      data.attendance
        .filter((a) => (myEmployee ? a.employee_id === myEmployee.id : true))
        .sort((a, b) => b.work_date.localeCompare(a.work_date)),
    [data.attendance, myEmployee],
  );
  const todayRow = myAttendance.find((a) => a.work_date === today && a.check_in);
  const myLeaves = data.leaves;

  async function doCheckIn() {
    setAttBusy(true);
    const result = await checkInAction();
    setAttBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not check in.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Checked in.', type: 'info'});
    router.refresh();
  }

  async function doCheckOut() {
    setAttBusy(true);
    const result = await checkOutAction();
    setAttBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not check out.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Checked out.', type: 'info'});
    router.refresh();
  }

  async function submitLeave() {
    if (!leaveStart || !leaveEnd || leaveReason.trim().length < 3) {
      toast({body: 'Choose start and end dates and add a short reason.', type: 'error'});
      return;
    }
    setAttBusy(true);
    const result = await requestLeaveAction({start_date: leaveStart, end_date: leaveEnd, reason: leaveReason.trim()});
    setAttBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not send the leave request.', type: 'error'});
      return;
    }
    toast({body: result.message ?? 'Leave request sent.', type: 'info'});
    setLeaveStart(undefined);
    setLeaveEnd(undefined);
    setLeaveReason('');
    router.refresh();
  }

  const header = (
    <header className="waiter-header">
      <div className="staff-brand">
        <Image src="/logo-mark.svg" alt="" width={34} height={34} priority />
        <span>
          <strong>THE COFFEE BEAN</strong>
          <span>{isAttendance ? 'My attendance' : 'Waiter service'}</span>
        </span>
      </div>
      <div className="flex items-center gap-2">
        {isAttendance ? (
          <Link href="/waiter/orders" className="waiter-head-link">
            <ConciergeBell size={15} /> Orders
          </Link>
        ) : (
          <Link href="/waiter/attendance" className="waiter-head-link">
            <CalendarCheck size={15} /> Attendance
          </Link>
        )}
        <form action={logoutAction}>
          <Button label="Sign out" type="submit" variant="ghost" size="sm" isIconOnly icon={<LogOut size={15} />} className="cb-btn cb-btn-ghost-light cb-btn-sm" />
        </form>
      </div>
    </header>
  );

  if (isAttendance) {
    return (
      <div className="waiter-shell">
        {header}
        <main className="waiter-content">
          <h1 className="waiter-title">My attendance</h1>
          <p className="waiter-sub">{formatDate(new Date())} · Check in at the start of your shift and check out when you finish.</p>

          <div className="panel" style={{marginBottom: 14}}>
            <div className="panel-body">
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap'}}>
                <div>
                  <div className="card-label">Today&apos;s shift</div>
                  {todayRow ? (
                    <p style={{margin: 0, fontSize: 13.5}}>
                      Checked in at <strong>{formatTime(todayRow.check_in)}</strong>
                      {todayRow.check_out ? (
                        <>
                          {' '}· checked out at <strong>{formatTime(todayRow.check_out)}</strong>
                        </>
                      ) : (
                        ' · shift in progress'
                      )}
                    </p>
                  ) : (
                    <p style={{margin: 0, fontSize: 13.5, color: 'var(--cb-muted)'}}>You have not checked in yet today.</p>
                  )}
                </div>
                {!todayRow ? (
                  <Button label="Check in" variant="primary" size="lg" className="big-action" icon={<Check size={17} />} isDisabled={attBusy} onClick={doCheckIn} />
                ) : !todayRow.check_out ? (
                  <Button label="Check out" variant="secondary" size="lg" className="big-action" icon={<LogOut size={16} />} isDisabled={attBusy} onClick={doCheckOut} />
                ) : (
                  <span className="pill pill-green">Shift closed</span>
                )}
              </div>
            </div>
          </div>

          <div className="panel" style={{marginBottom: 14}}>
            <div className="panel-head">
              <div>
                <h2>Request leave</h2>
                <p>Your manager or the owner will approve or reject it.</p>
              </div>
            </div>
            <div className="panel-body">
              <div className="form-grid">
                <DateInput label="Start date" value={leaveStart as ComponentProps<typeof DateInput>['value']} onChange={setLeaveStart} isRequired width="100%" />
                <DateInput label="End date" value={leaveEnd as ComponentProps<typeof DateInput>['value']} onChange={setLeaveEnd} isRequired width="100%" />
              </div>
              <div style={{marginTop: 10}}>
                <TextArea label="Reason" value={leaveReason} onChange={(v) => setLeaveReason(v.slice(0, 500))} rows={3} placeholder="Family function, medical leave…" isRequired width="100%" />
              </div>
              <div style={{marginTop: 12}}>
                <Button label={attBusy ? 'Sending…' : 'Send leave request'} variant="primary" icon={<Send size={15} />} isDisabled={attBusy} onClick={submitLeave} />
              </div>
            </div>
          </div>

          <div className="panel" style={{marginBottom: 14}}>
            <div className="panel-head">
              <div>
                <h2>My leave requests</h2>
                <p>Latest requests and their review status.</p>
              </div>
            </div>
            {myLeaves.length ? (
              <div className="list-rows">
                {myLeaves.map((l) => (
                  <div className="list-row" key={l.id}>
                    <div>
                      <strong>
                        {formatDate(l.start_date)} → {formatDate(l.end_date)}
                      </strong>
                      <small>{l.reason}</small>
                    </div>
                    <span className={`pill ${l.status === 'approved' ? 'pill-green' : l.status === 'rejected' ? 'pill-red' : 'pill-warning'}`}>{l.status}</span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No leave requests" description="Requests you send appear here with their review status." figure="drawer" />
            )}
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>Recent attendance</h2>
                <p>Last 30 days of your recorded shifts.</p>
              </div>
            </div>
            {myAttendance.length ? (
              <div className="list-rows">
                {myAttendance.slice(0, 14).map((a) => (
                  <div className="list-row" key={a.id}>
                    <div>
                      <strong>{formatDate(a.work_date)}</strong>
                      <small>
                        {a.check_in ? `In ${formatTime(a.check_in)}` : 'No check-in'}
                        {a.check_out ? ` · Out ${formatTime(a.check_out)}` : ''}
                      </small>
                    </div>
                    <span className={`pill ${a.status === 'present' ? 'pill-green' : a.status === 'absent' ? 'pill-red' : 'pill-warning'}`}>{a.status.replace('_', ' ')}</span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No attendance yet" description="Your check-ins and check-outs will appear here." figure="lockers" />
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="waiter-shell">
      {header}
      <main className="waiter-content">
        {unread.length > 0 ? (
          <div className="notif-banner" role="status">
            <div>
              <strong>
                <Bell size={12} style={{verticalAlign: '-1px', marginRight: 4}} />
                {unread[0].title}
              </strong>
              {unread[0].body}
              {unread.length > 1 ? <div style={{fontSize: 11.5, opacity: 0.85, marginTop: 3}}>+{unread.length - 1} more notification{unread.length > 2 ? 's' : ''}</div> : null}
            </div>
            <button type="button" onClick={dismissNotifications} aria-label="Mark notifications as read">
              <Check size={17} />
            </button>
          </div>
        ) : null}

        <h1 className="waiter-title">{view === 'tables' ? 'Tables' : 'Active orders'}</h1>
        <p className="waiter-sub">
          {view === 'tables'
            ? `${availableTables} table${availableTables === 1 ? '' : 's'} available · select one to start an order.`
            : `${data.orders.length} order${data.orders.length === 1 ? '' : 's'} in progress · track kitchen status live.`}
        </p>

        <div className="waiter-tabs" role="tablist" aria-label="Waiter sections">
          <button type="button" role="tab" aria-selected={view === 'tables'} className={view === 'tables' ? 'is-active' : ''} onClick={() => setView('tables')}>
            <ConciergeBell size={15} /> Tables <span className="count">{data.tables.filter((t) => t.status === 'available').length}</span>
          </button>
          <button type="button" role="tab" aria-selected={view === 'orders'} className={view === 'orders' ? 'is-active' : ''} onClick={() => setView('orders')}>
            <Utensils size={15} /> Orders <span className="count">{data.orders.length}</span>
          </button>
          <Link href="/waiter/attendance" className="waiter-tab-link">
            <CalendarCheck size={15} /> Attendance
          </Link>
        </div>

        {view === 'tables' && !selectedTable ? (
          data.tables.length === 0 ? (
            <div className="panel">
              <EmptyState title="No tables configured" description="The owner or manager needs to add dining tables and open them before orders can be taken." figure="lockers" />
            </div>
          ) : (
            <>
              <div className="table-grid">
                {data.tables.map((t) => {
                  const linkedOrders = data.orders.filter((o) => o.table_id === t.id);
                  const disabled = t.status !== 'available';
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={`table-tile ${t.status === 'occupied' ? 'is-occupied' : ''} ${t.status === 'reserved' ? 'is-reserved' : ''} ${t.status === 'inactive' ? 'is-inactive' : ''}`}
                      disabled={disabled || t.status === 'inactive'}
                      onClick={() => {
                        if (t.status === 'available') {
                          setSelectedTableId(t.id);
                          setCart([]);
                        } else if (linkedOrders.length) {
                          setView('orders');
                        }
                      }}
                    >
                      <span className="table-tile-top">
                        <span className="table-tile-label">T{t.label}</span>
                        <TableStatusPill status={t.status} />
                      </span>
                      <span className="table-tile-meta">
                        {t.capacity} seats · {t.zone}
                        {linkedOrders.length ? ` · ${linkedOrders.length} open order` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="form-note" style={{marginTop: 12}}>
                Tap an available table to start an order. Occupied tables show their open order in the Orders tab, where you can request billing.
              </p>
            </>
          )
        ) : null}

        {view === 'tables' && selectedTable ? (
          <>
            <div className="flex items-center justify-between gap-2" style={{marginBottom: 12}}>
              <button type="button" className="waiter-back-btn" onClick={() => { setSelectedTableId(null); setCart([]); }}>
                <ChevronLeft size={16} /> All tables
              </button>
              <span className="pill pill-orange">Table {selectedTable.label} · {selectedTable.capacity} seats</span>
            </div>

            <div className="toolbar-filters" style={{marginBottom: 12}}>
              <div className="grow">
                <TextInput
                  label="Search menu"
                  isLabelHidden
                  type="search"
                  value={search}
                  onChange={setSearch}
                  placeholder="Search menu…"
                  startIcon={<Search size={15} />}
                  hasClear
                  width="100%"
                />
              </div>
            </div>
            <div className="waiter-chip-row" aria-label="Menu categories">
              <button type="button" className={`filter-chip ${categoryId === 'all' ? 'is-active' : ''}`} onClick={() => setCategoryId('all')}>
                All
              </button>
              {data.categories.map((c) => (
                <button key={c.id} type="button" className={`filter-chip ${categoryId === c.id ? 'is-active' : ''}`} onClick={() => setCategoryId(c.id)}>
                  {c.name}
                </button>
              ))}
            </div>

            {products.length === 0 ? (
              <div className="panel">
                <EmptyState
                  title="No items found"
                  description="Try a different search or category."
                  figure="query"
                  action={<Button label="Clear filters" variant="secondary" size="sm" onClick={() => { setSearch(''); setCategoryId('all'); }} />}
                />
              </div>
            ) : (
              <div className="waiter-menu-list">
                {products.map((item) => (
                  <div className="waiter-menu-item" key={item.id}>
                    <img src={item.image_url || '/images/coffee-cup.jpg'} alt="" loading="lazy" />
                    <div className="waiter-menu-item-info">
                      <strong>{item.name}</strong>
                      <span>
                        {item.variants.length ? 'From ' : ''}
                        {inr(item.price)} · {item.is_veg ? 'Veg' : 'Non-veg'}
                      </span>
                    </div>
                    <button type="button" onClick={() => addItem(item)} aria-label={`Add ${item.name} to order`}>
                      <Plus size={20} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {cart.length > 0 ? (
              <div className="panel" style={{marginTop: 16}}>
                <div className="panel-head">
                  <div>
                    <h2>Order for Table {selectedTable.label}</h2>
                    <p>{itemCount} item{itemCount === 1 ? '' : 's'} · estimate incl. tax &amp; service</p>
                  </div>
                  <button type="button" className="cart-item-remove" onClick={() => setCart([])}>
                    Clear all
                  </button>
                </div>
                <div className="list-rows">
                  {cart.map((line) => (
                    <div className="list-row" key={line.key} style={{alignItems: 'flex-start', flexWrap: 'wrap'}}>
                      <div style={{flex: 1, minWidth: 150}}>
                        <strong>{line.item.name}</strong>
                        <small>
                          {[line.variant?.name, ...line.addons.map((a) => `+ ${a.name}`)].filter(Boolean).join(' · ') || 'Regular'}
                          {line.instructions ? ` · ${line.instructions}` : ''}
                        </small>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="qty-stepper">
                          <button
                            type="button"
                            aria-label={`Decrease ${line.item.name}`}
                            onClick={() =>
                              setCart((prev) =>
                                prev.map((l) => (l.key === line.key ? {...l, qty: l.qty - 1} : l)).filter((l) => l.qty > 0),
                              )
                            }
                          >
                            <Minus size={15} />
                          </button>
                          <span>{line.qty}</span>
                          <button
                            type="button"
                            aria-label={`Increase ${line.item.name}`}
                            onClick={() => setCart((prev) => prev.map((l) => (l.key === line.key ? {...l, qty: Math.min(50, l.qty + 1)} : l)))}
                          >
                            <Plus size={15} />
                          </button>
                        </div>
                        <strong style={{minWidth: 66, textAlign: 'right'}}>{inr(unitPrice(line) * line.qty)}</strong>
                        {(line.item.variants.length > 0 || line.item.addons.length > 0 || line.instructions) ? (
                          <button
                            type="button"
                            className="cart-option-btn"
                            onClick={() =>
                              setCustomizing({
                                item: line.item,
                                variantId: line.variant?.id ?? '',
                                addonIds: line.addons.map((a) => a.id),
                                qty: line.qty,
                                instructions: line.instructions,
                                editingKey: line.key,
                              })
                            }
                          >
                            Edit
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        ) : null}

        {view === 'orders' ? (
          data.orders.length === 0 ? (
            <div className="panel">
              <EmptyState title="No active orders" description="Start a new order from the Tables tab. Ready orders and billing updates will notify you here." figure="relay" action={<Button label="Go to tables" variant="primary" onClick={() => setView('tables')} />} />
            </div>
          ) : (
            <>
              {data.orders.map((order) => {
                const statusSteps: Array<{key: string; label: string}> = [
                  {key: 'new', label: 'Sent'},
                  {key: 'accepted', label: 'Accepted'},
                  {key: 'preparing', label: 'Cooking'},
                  {key: 'ready', label: 'Ready'},
                ];
                const currentIndex = order.status === 'completed' ? 4 : statusSteps.findIndex((s) => s.key === order.status);
                return (
                  <article className="waiter-order-card" key={order.id}>
                    <div className="waiter-order-head">
                      <div>
                        <strong>{order.order_number}</strong>
                        <div style={{fontSize: 12, color: 'var(--cb-muted)', marginTop: 2}}>
                          {order.dining_tables?.label ? `Table ${order.dining_tables.label}` : order.order_type === 'takeaway' ? 'Takeaway' : order.order_type === 'delivery' ? 'Delivery' : 'Dine-in'}
                          {' · '}
                          {formatTime(order.created_at)}
                        </div>
                      </div>
                      <OrderStatusPill status={order.status} />
                    </div>

                    <div className="waiter-progress" aria-label={`Kitchen progress: ${order.status}`}>
                      {statusSteps.map((step, i) => (
                        <span key={step.key} className={i <= currentIndex ? 'is-done' : ''}>
                          {step.label}
                        </span>
                      ))}
                    </div>

                    <p className="waiter-order-items">
                      {(order.order_items ?? []).map((item, idx) => (
                        <span key={item.id}>
                          {idx > 0 ? ' · ' : ''}
                          <strong style={{color: 'var(--cb-ink)'}}>{item.quantity}×</strong> {item.item_name}
                          {item.variant_name ? ` (${item.variant_name})` : ''}
                          {item.addons && item.addons.length > 0 ? ` + ${item.addons.map((a) => a.name).join(', ')}` : ''}
                          {item.special_instructions ? ` — ${item.special_instructions}` : ''}
                        </span>
                      ))}
                    </p>

                    {order.status === 'ready' ? (
                      <div className="notif-banner" style={{marginBottom: 10}}>
                        <div>
                          <strong>Ready to serve</strong>
                          Collect from the kitchen and serve Table {order.dining_tables?.label ?? '—'}.
                        </div>
                      </div>
                    ) : null}

                    <div className="waiter-order-foot">
                      <div>
                        <span style={{fontFamily: 'var(--cb-display)', fontWeight: 700, fontSize: 18}}>{inr(order.total)}</span>
                        <span style={{fontSize: 11, color: 'var(--cb-muted)', display: 'block'}}>incl. tax · unpaid</span>
                      </div>
                      <div className="flex gap-2 flex-wrap" style={{justifyContent: 'flex-end'}}>
                        {order.status === 'new' ? (
                          <Button label="Cancel" variant="ghost" size="sm" isDisabled={busy} onClick={() => cancelOwnNewOrder(order)} />
                        ) : null}
                        <Button
                          label={requested[order.id] ? 'Billing requested' : 'Request billing'}
                          variant={requested[order.id] ? 'secondary' : 'primary'}
                          size="md"
                          isDisabled={busy || Boolean(requested[order.id])}
                          icon={<Bell size={15} />}
                          onClick={() => requestBill(order)}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </>
          )
        ) : null}
      </main>

      {view === 'tables' && selectedTable ? (
        <div className="waiter-bottom-bar">
          <div>
            <div className="total">{inrExact(total)}</div>
            <small>
              {itemCount} item{itemCount === 1 ? '' : 's'} · Table {selectedTable.label} · incl. {taxPct}% tax
            </small>
          </div>
          <Button
            label={busy ? 'Sending…' : 'Send to kitchen'}
            variant="primary"
            size="lg"
            className="big-action"
            icon={<Send size={16} />}
            isDisabled={busy || cart.length === 0}
            onClick={submitOrder}
          />
        </div>
      ) : null}

      {customizing ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setCustomizing(null);
          }}
          width={430}
          padding={0}
          maxHeight="90dvh"
        >
          <div className="staff-modal">
            <h2>{customizing.item.name}</h2>
            <p className="modal-sub">{customizing.item.description || 'Customise this item.'}</p>

            {customizing.item.variants.length > 0 ? (
              <div style={{marginBottom: 14}}>
                <Selector
                  label="Size / variant"
                  value={customizing.variantId}
                  onChange={(v) => setCustomizing({...customizing, variantId: v ?? ''})}
                  options={customizing.item.variants.map((v) => ({
                    value: v.id,
                    label: `${v.name} · ${inr(Number(customizing.item.price) + Number(v.price_delta))}`,
                  }))}
                  width="100%"
                  isRequired
                />
              </div>
            ) : null}

            {customizing.item.addons.length > 0 ? (
              <fieldset style={{border: '1px solid var(--cb-line)', borderRadius: 8, padding: '10px 12px', margin: '0 0 14px'}}>
                <legend style={{fontFamily: 'var(--cb-display)', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--cb-muted)', padding: '0 6px'}}>
                  Add-ons
                </legend>
                <div style={{display: 'grid', gap: 8}}>
                  {customizing.item.addons.map((a) => {
                    const checked = customizing.addonIds.includes(a.id);
                    return (
                      <label key={a.id} style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 13.5, cursor: 'pointer'}}>
                        <span style={{display: 'inline-flex', alignItems: 'center', gap: 8}}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setCustomizing({
                                ...customizing,
                                addonIds: e.target.checked ? [...customizing.addonIds, a.id] : customizing.addonIds.filter((id) => id !== a.id),
                              })
                            }
                          />
                          {a.name}
                        </span>
                        <span style={{color: 'var(--cb-muted)'}}>+ {inrExact(a.price)}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}

            <div className="flex items-center justify-between gap-3" style={{marginBottom: 12}}>
              <div>
                <div style={{fontFamily: 'var(--cb-display)', fontSize: 12, fontWeight: 600, marginBottom: 6}}>Quantity</div>
                <div className="qty-stepper">
                  <button type="button" aria-label="Decrease quantity" onClick={() => setCustomizing({...customizing, qty: Math.max(1, customizing.qty - 1)})}>
                    <Minus size={16} />
                  </button>
                  <span>{customizing.qty}</span>
                  <button type="button" aria-label="Increase quantity" onClick={() => setCustomizing({...customizing, qty: Math.min(50, customizing.qty + 1)})}>
                    <Plus size={16} />
                  </button>
                </div>
              </div>
              <strong style={{fontFamily: 'var(--cb-display)', fontSize: 22}}>
                {inr(
                  (Number(customizing.item.price) +
                    Number(customizing.item.variants.find((v) => v.id === customizing.variantId)?.price_delta ?? 0) +
                    customizing.item.addons.filter((a) => customizing.addonIds.includes(a.id)).reduce((s, a) => s + Number(a.price), 0)) *
                    customizing.qty,
                )}
              </strong>
            </div>

            <TextInput
              label="Special instructions (optional)"
              value={customizing.instructions}
              onChange={(v) => setCustomizing({...customizing, instructions: v.slice(0, 300)})}
              placeholder="Less sugar, no ice, extra shot…"
              width="100%"
            />

            <div className="modal-footer">
              <Button label="Cancel" variant="secondary" onClick={() => setCustomizing(null)} />
              <Button label={customizing.editingKey ? 'Update item' : 'Add to order'} variant="primary" icon={<Check size={15} />} onClick={addCustomized} />
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
