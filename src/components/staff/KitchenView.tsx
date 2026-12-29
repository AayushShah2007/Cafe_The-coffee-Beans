'use client';

import {useEffect, useMemo, useState} from 'react';
import Image from 'next/image';
import {useRouter} from 'next/navigation';
import {Check, ChefHat, Clock, LogOut, Timer, UtensilsCrossed} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {useToast} from '@astryxdesign/core/Toast';
import type {Order, OrderStatus} from '@/lib/types';
import type {Profile} from '@/lib/staff-types';
import {ORDER_TYPE_LABEL} from '@/lib/constants';
import {formatTime} from '@/lib/utils';
import {advanceOrderStatusAction} from '@/app/actions/orders';
import {logoutAction} from '@/app/actions/auth';
import {EmptyState, type FigureName, useRealtimeRefresh} from './ui';

const COLUMNS: Array<{status: OrderStatus; title: string; figure: FigureName; empty: string}> = [
  {status: 'new', title: 'New orders', figure: 'stack', empty: 'No new tickets'},
  {status: 'accepted', title: 'Accepted', figure: 'relay', empty: 'Nothing accepted yet'},
  {status: 'preparing', title: 'Preparing', figure: 'turntable', empty: 'Nothing on the stove'},
  {status: 'ready', title: 'Ready to serve', figure: 'phosphor', empty: 'No orders waiting'},
];

function elapsedLabel(from: string, nowMs: number) {
  const diff = Math.max(0, Math.floor((nowMs - new Date(from).getTime()) / 1000));
  const m = Math.floor(diff / 60);
  const s = diff % 60;
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function isDelayed(from: string, nowMs: number) {
  return nowMs - new Date(from).getTime() > 15 * 60 * 1000;
}

export function KitchenView({
  profile,
  orders,
  embedded = false,
}: {
  profile?: Profile;
  orders: Order[];
  embedded?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 20_000);
    return () => clearInterval(id);
  }, []);

  useRealtimeRefresh(['orders', 'order_items'], (payload) => {
    if (payload.table === 'orders' && payload.eventType === 'INSERT') {
      const orderNumber = typeof payload.new.order_number === 'string' ? payload.new.order_number : 'New order';
      toast({body: `New kitchen ticket: ${orderNumber}`, type: 'info'});
    }
  });

  const grouped = useMemo(() => {
    const map: Record<string, Order[]> = {new: [], accepted: [], preparing: [], ready: []};
    for (const o of orders) {
      if (map[o.status as string]) map[o.status as string].push(o);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => a.created_at.localeCompare(b.created_at));
    }
    return map;
  }, [orders]);

  const activeCount = orders.filter((o) => ['new', 'accepted', 'preparing'].includes(o.status)).length;
  const readyCount = grouped.ready?.length ?? 0;

  async function move(order: Order, next: OrderStatus) {
    setBusyId(order.id);
    const result = await advanceOrderStatusAction(order.id, next);
    setBusyId(null);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not update the order.', type: 'error'});
      return;
    }
    if (next === 'ready') toast({body: `${order.order_number} is ready — the waiter has been notified.`, type: 'info'});
    router.refresh();
  }

  const board = (
    <div className="kds-columns">
      {COLUMNS.map((col) => {
        const list = grouped[col.status] ?? [];
        return (
          <section className="kds-col" data-status={col.status} key={col.status} aria-label={col.title}>
            <div className="kds-col-head">
              <h2>{col.title}</h2>
              <span>{list.length}</span>
            </div>
            {list.length === 0 ? (
              <div className="kds-empty">
                <EmptyState title={col.empty} figure={col.figure} dark />
              </div>
            ) : (
              <div className="kds-cards">
                {list.map((order) => {
                  const delayed = isDelayed(order.created_at, nowMs);
                  const busy = busyId === order.id;
                  return (
                    <article className={`kds-card ${col.status === 'new' ? 'is-new' : ''}`} key={order.id}>
                      <div className="kds-card-head">
                        <div>
                          <div className="kds-order-num">{order.order_number}</div>
                          <div className="kds-order-meta">
                            {order.order_type === 'dine_in' && order.dining_tables?.label ? (
                              <span className="kds-chip is-table">Table {order.dining_tables.label}</span>
                            ) : null}
                            <span className="kds-chip is-orange">{ORDER_TYPE_LABEL[order.order_type] ?? order.order_type}</span>
                            {order.channel === 'online' ? (
                              <span className="kds-chip">{order.payment_status === 'paid' ? 'Online · paid' : 'Online · unpaid'}</span>
                            ) : null}
                            {order.order_items && order.order_items.length > 0 ? (
                              <span className="kds-chip">
                                {order.order_items.reduce((s, it) => s + Number(it.quantity), 0)} items
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <div className="kds-timer" style={delayed ? {color: '#ff9d84'} : undefined}>
                          <strong>{elapsedLabel(order.created_at, nowMs)}</strong>
                          <span>
                            <Clock size={10} style={{display: 'inline', verticalAlign: '-1px', marginRight: 3}} />
                            {formatTime(order.created_at)}
                          </span>
                        </div>
                      </div>

                      <div className="kds-items">
                        {(order.order_items ?? []).map((item) => (
                          <div className="kds-item" key={item.id}>
                            <span className="kds-qty">{item.quantity}</span>
                            <div>
                              <div className="kds-item-name">{item.item_name}</div>
                              {item.variant_name || (item.addons && item.addons.length > 0) ? (
                                <div className="kds-item-variant">
                                  {[item.variant_name, ...(item.addons ?? []).map((a) => `+ ${a.name}`)].filter(Boolean).join(' · ')}
                                </div>
                              ) : null}
                              {item.special_instructions ? (
                                <span className="kds-item-note">Note: {item.special_instructions}</span>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>

                      {order.notes ? <div className="kds-order-note">Order note: {order.notes}</div> : null}

                      <div className="kds-card-foot">
                        {col.status === 'new' ? (
                          <button type="button" className="kds-btn is-primary" disabled={busy} onClick={() => move(order, 'accepted')}>
                            <Check size={16} /> Accept order
                          </button>
                        ) : null}
                        {col.status === 'accepted' ? (
                          <button type="button" className="kds-btn is-primary" disabled={busy} onClick={() => move(order, 'preparing')}>
                            <ChefHat size={16} /> Start preparing
                          </button>
                        ) : null}
                        {col.status === 'preparing' ? (
                          <button type="button" className="kds-btn is-ready" disabled={busy} onClick={() => move(order, 'ready')}>
                            <UtensilsCrossed size={16} /> Mark ready
                          </button>
                        ) : null}
                        {col.status === 'ready' ? (
                          <button type="button" className="kds-btn" disabled={busy} onClick={() => move(order, 'completed')}>
                            <Check size={16} /> Handed over
                          </button>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );

  if (embedded) {
    return (
      <div>
        <div className="page-head">
          <div>
            <span className="eyebrow">Kitchen display</span>
            <h1>Live kitchen board</h1>
            <p>Same live tickets as the kitchen tablet. Marking an order ready notifies the waiter automatically.</p>
          </div>
          <div className="page-actions">
            <span className="pill pill-orange">{activeCount} in progress</span>
            <span className="pill pill-green">{readyCount} ready</span>
          </div>
        </div>
        <div className="panel" style={{padding: 16, background: '#151618', borderColor: '#2c2e32'}}>
          {board}
        </div>
      </div>
    );
  }

  return (
    <div className="kds-shell">
      <header className="kds-topbar">
        <div className="kds-brand">
          <Image src="/logo-mark.svg" alt="" width={36} height={36} priority />
          <div>
            <strong>THE COFFEE BEAN</strong>
            <span>Kitchen display system</span>
          </div>
        </div>
        <div className="kds-stats">
          <span className="live-dot" style={{color: '#8bd491'}}>Live</span>
          <span className="kds-stat">
            In progress <b>{activeCount}</b>
          </span>
          <span className="kds-stat">
            Ready <b>{readyCount}</b>
          </span>
          <span className="kds-stat">
            <Timer size={12} style={{verticalAlign: '-1px', marginRight: 4}} />
            {new Intl.DateTimeFormat('en-IN', {hour: '2-digit', minute: '2-digit', hour12: true}).format(new Date(nowMs))}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span style={{fontSize: 12, color: '#b7b1a7'}}>{profile?.full_name || 'Kitchen team'}</span>
          <form action={logoutAction}>
            <Button label="Sign out" type="submit" variant="ghost" size="sm" icon={<LogOut size={14} />} className="cb-btn cb-btn-ghost-light cb-btn-sm" />
          </form>
        </div>
      </header>
      <main className="kds-content">{board}</main>
    </div>
  );
}
