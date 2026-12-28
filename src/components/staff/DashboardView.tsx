'use client';

import {useMemo} from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  ChartNoAxesCombined,
  CircleDollarSign,
  ClipboardList,
  Clock,
  Coffee,
  Package,
  ReceiptIndianRupee,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {Button} from '@astryxdesign/core/Button';
import type {Profile, Reservation, WorkspaceData} from '@/lib/staff-types';
import {formatDate, formatTime, getGreeting, inr, toLocalISODate} from '@/lib/utils';
import {MetricCard, OrderStatusPill, ReservationStatusPill} from './ui';

const CHART_COLORS = ['#E5A15B', '#191919', '#8B6A47', '#C97F36', '#6C7B65', '#B7A58D', '#9B4A38', '#4F6D7A'];

export function DashboardView({profile, data}: {profile: Profile; data: WorkspaceData}) {
  const today = toLocalISODate();
  const now = new Date();
  const monthStart = toLocalISODate(new Date(now.getFullYear(), now.getMonth(), 1));
  const isOwner = profile.role === 'owner';

  const computed = useMemo(() => {
    const monthOrders = data.orders.filter((o) => toLocalISODate(new Date(o.created_at)) >= monthStart);
    const todayOrders = data.orders.filter((o) => toLocalISODate(new Date(o.created_at)) === today);
    const todayPayments = data.payments.filter((p) => toLocalISODate(new Date(p.created_at)) === today);
    const monthPayments = data.payments.filter((p) => toLocalISODate(new Date(p.created_at)) >= monthStart);
    const todayRevenue = todayPayments.reduce((sum, p) => sum + Number(p.amount), 0);
    const monthRevenue = monthPayments.reduce((sum, p) => sum + Number(p.amount), 0);
    const monthExpenses = data.expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const todayExpenses = data.expenses
      .filter((e) => e.expense_date === today)
      .reduce((sum, e) => sum + Number(e.amount), 0);
    const avgOrder = todayPayments.length ? todayRevenue / todayPayments.length : 0;
    const pendingOrders = data.orders.filter(
      (o) => !['completed', 'cancelled'].includes(o.status) || o.payment_status === 'unpaid',
    );
    const lowStock = data.inventory.filter((i) => i.is_active && Number(i.current_stock) <= Number(i.low_stock_threshold));
    const presentToday = data.attendance.filter((a) => a.check_in && (!a.check_out || a.status !== 'absent')).length;
    const activeEmployees = data.employees.filter((e) => e.status === 'active').length;

    // 14-day revenue series from real payments only.
    const revenue14: Array<{label: string; date: string; revenue: number; orders: number}> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = toLocalISODate(d);
      const dayPayments = data.payments.filter((p) => toLocalISODate(new Date(p.created_at)) === iso);
      revenue14.push({
        label: new Intl.DateTimeFormat('en-IN', {day: '2-digit', month: 'short'}).format(d),
        date: iso,
        revenue: Math.round(dayPayments.reduce((sum, p) => sum + Number(p.amount), 0)),
        orders: dayPayments.length,
      });
    }

    // Category-wise sales from paid orders in the last 30 days.
    const categoryByItemId = new Map(data.items.map((i) => [i.id, i.category?.name ?? 'Uncategorised']));
    const catMap = new Map<string, number>();
    const itemMap = new Map<string, {name: string; qty: number; revenue: number}>();
    for (const order of data.orders) {
      if (order.payment_status !== 'paid') continue;
      for (const item of order.order_items ?? []) {
        const cat = (item.menu_item_id && categoryByItemId.get(item.menu_item_id)) || 'Other';
        catMap.set(cat, (catMap.get(cat) ?? 0) + Number(item.line_total));
        const rec = itemMap.get(item.item_name) ?? {name: item.item_name, qty: 0, revenue: 0};
        rec.qty += Number(item.quantity);
        rec.revenue += Number(item.line_total);
        itemMap.set(item.item_name, rec);
      }
    }
    const categorySales = Array.from(catMap.entries())
      .map(([name, value]) => ({name, value: Math.round(value)}))
      .sort((a, b) => b.value - a.value);
    const bestSellers = Array.from(itemMap.values()).sort((a, b) => b.qty - a.qty).slice(0, 6);
    const recentOrders = [...data.orders].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6);

    return {
      monthOrders,
      todayOrders,
      todayPayments,
      monthPayments,
      todayRevenue,
      monthRevenue,
      monthExpenses,
      todayExpenses,
      avgOrder,
      pendingOrders,
      lowStock,
      presentToday,
      activeEmployees,
      revenue14,
      categorySales,
      bestSellers,
      recentOrders,
      estimatedProfit: monthRevenue - monthExpenses,
    };
  }, [data, monthStart, today]);

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">{isOwner ? 'Owner overview' : 'Manager overview'}</span>
          <h1>
            {getGreeting()}, {profile.full_name?.split(' ')[0] || 'there'}.
          </h1>
          <p>{formatDate(new Date())} · All figures below are calculated from live orders, payments and expenses.</p>
        </div>
        <div className="page-actions">
          {isOwner ? (
            <>
              <Button label="Open POS" href="/owner/pos" variant="secondary" icon={<ReceiptIndianRupee size={15} />} />
              <Button label="View reports" href="/owner/reports" variant="primary" icon={<ChartNoAxesCombined size={15} />} />
            </>
          ) : (
            <Button label="View reports" href="/manager/reports" variant="primary" icon={<ChartNoAxesCombined size={15} />} />
          )}
        </div>
      </div>

      <div className="metric-grid">
        <MetricCard
          label="Today's revenue"
          value={inr(computed.todayRevenue)}
          sub={`${computed.todayPayments.length} paid bill${computed.todayPayments.length === 1 ? '' : 's'} today`}
          tone="orange"
          icon={<CircleDollarSign size={13} />}
        />
        <MetricCard
          label="Today's sales"
          value={computed.todayPayments.length}
          sub={`${computed.todayOrders.length} order${computed.todayOrders.length === 1 ? '' : 's'} placed today`}
          icon={<ReceiptIndianRupee size={13} />}
        />
        <MetricCard
          label="Avg. order value"
          value={inr(Math.round(computed.avgOrder))}
          sub="Today · paid bills only"
          icon={<TrendingUp size={13} />}
        />
        <MetricCard
          label="Monthly revenue"
          value={inr(Math.round(computed.monthRevenue))}
          sub={`${computed.monthOrders.length} orders this month`}
          tone="dark"
          icon={<ChartNoAxesCombined size={13} />}
        />
        <MetricCard
          label="Total orders"
          value={computed.monthOrders.length}
          sub="This calendar month"
          icon={<ClipboardList size={13} />}
        />
        <MetricCard
          label="Expenses"
          value={inr(Math.round(computed.monthExpenses))}
          sub={`${data.expenses.length} entries this month`}
          icon={<Wallet size={13} />}
        />
        <MetricCard
          label="Estimated profit"
          value={inr(Math.round(computed.estimatedProfit))}
          sub="Revenue − recorded expenses (before COGS)"
          icon={<CircleDollarSign size={13} />}
        />
        <MetricCard
          label="Pending orders"
          value={computed.pendingOrders.length}
          sub={`${computed.todayOrders.filter((o) => o.status === 'new').length} new today`}
          icon={<Clock size={13} />}
        />
      </div>

      <div className="chart-grid section-gap">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Daily revenue · last 14 days</h2>
              <p>Paid bills only. Days with no payments show zero.</p>
            </div>
            <span className="pill pill-neutral">Recharts</span>
          </div>
          <div className="panel-body">
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={computed.revenue14} margin={{top: 8, right: 8, left: -14, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7dfd3" vertical={false} />
                  <XAxis dataKey="label" tick={{fontSize: 10, fill: '#77716B'}} tickLine={false} axisLine={false} interval={1} />
                  <YAxis tick={{fontSize: 10, fill: '#77716B'}} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v}`} />
                  <Tooltip
                    cursor={{fill: 'rgba(229,161,91,0.10)'}}
                    formatter={(value) => [inr(Number(value)), 'Revenue']}
                    contentStyle={{borderRadius: 8, border: '1px solid #e3d8c9', fontSize: 12}}
                  />
                  <Bar dataKey="revenue" fill="#E5A15B" radius={[4, 4, 0, 0]} maxBarSize={30} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Category-wise sales</h2>
              <p>Paid orders from the last 30 days, by item category.</p>
            </div>
          </div>
          <div className="panel-body">
            {computed.categorySales.length ? (
              <div style={{display: 'grid', gridTemplateColumns: '160px 1fr', gap: 14, alignItems: 'center', minHeight: 280}}>
                <div style={{width: 160, height: 200}}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={computed.categorySales}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={44}
                        outerRadius={74}
                        paddingAngle={2}
                        isAnimationActive={false}
                      >
                        {computed.categorySales.map((entry, index) => (
                          <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => [inr(Number(value)), 'Sales']} contentStyle={{borderRadius: 8, border: '1px solid #e3d8c9', fontSize: 12}} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="kv-list">
                  {computed.categorySales.slice(0, 8).map((c, i) => (
                    <div className="kv-row" key={c.name} style={{paddingBottom: 6}}>
                      <span className="flex items-center gap-2">
                        <span style={{width: 9, height: 9, borderRadius: 2, background: CHART_COLORS[i % CHART_COLORS.length], display: 'inline-block'}} />
                        {c.name}
                      </span>
                      <span>{inr(c.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="empty-state-cb" style={{padding: '48px 14px'}}>
                <strong>No paid orders yet</strong>
                Categories appear here after the first bill is settled.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid-main-side section-gap">
        <div className="form-stack">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>Best-selling items</h2>
                <p>By quantity sold in paid orders from the last 30 days.</p>
              </div>
              <Button label="Full reports" href={isOwner ? '/owner/reports' : '/manager/reports'} variant="ghost" size="sm" endContent={<ArrowUpRight size={14} />} />
            </div>
            <div className="table-wrap">
              {computed.bestSellers.length ? (
                <table className="cb-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Item</th>
                      <th className="num">Qty sold</th>
                      <th className="num">Item sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computed.bestSellers.map((item, i) => (
                      <tr key={item.name}>
                        <td style={{width: 36, color: 'var(--cb-muted)'}}>{String(i + 1).padStart(2, '0')}</td>
                        <td className="strong">{item.name}</td>
                        <td className="num">{item.qty}</td>
                        <td className="num strong">{inr(item.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="empty-state-cb">
                  <strong>No sales yet</strong>
                  Settled bills will rank your best-selling items here.
                </div>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>Recent orders</h2>
                <p>The latest orders across every channel.</p>
              </div>
              <Button label="All orders" href={isOwner ? '/owner/orders' : '/manager/orders'} variant="ghost" size="sm" />
            </div>
            <div className="table-wrap">
              {computed.recentOrders.length ? (
                <table className="cb-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Type</th>
                      <th>Time</th>
                      <th>Status</th>
                      <th className="num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computed.recentOrders.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <span className="strong">{o.order_number}</span>
                          <span className="sub">{o.table_label || o.dining_tables?.label ? `Table ${o.table_label ?? o.dining_tables?.label}` : o.customer_name || 'Walk-in'}</span>
                        </td>
                        <td>{o.order_type === 'dine_in' ? 'Dine-in' : o.order_type === 'takeaway' ? 'Takeaway' : 'Delivery'}</td>
                        <td className="nowrap">{formatTime(o.created_at)}</td>
                        <td><OrderStatusPill status={o.status} /></td>
                        <td className="num strong">{inr(o.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="empty-state-cb">
                  <strong>No orders yet</strong>
                  New orders will show here in real time.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="form-stack">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>Staff attendance today</h2>
                <p>{computed.presentToday} checked in of {computed.activeEmployees} active employees.</p>
              </div>
              <Users size={17} color="var(--cb-orange-deep)" />
            </div>
            <div className="panel-body">
              <div className="stock-bar" style={{width: '100%', height: 8}}>
                <span style={{width: `${computed.activeEmployees ? Math.min(100, (computed.presentToday / computed.activeEmployees) * 100) : 0}%`}} />
              </div>
              {data.attendance.length ? (
                <div className="list-rows" style={{marginTop: 10, marginInline: -18, marginBottom: -18}}>
                  {data.attendance.slice(0, 5).map((a) => (
                    <div className="list-row" key={a.id}>
                      <div>
                        <strong>{a.employees?.profiles?.full_name ?? 'Staff member'}</strong>
                        <small>{a.employees?.employee_code} · {a.employees?.profiles?.full_name ? '' : ''}{formatTime(a.check_in)} in{a.check_out ? ` · ${formatTime(a.check_out)} out` : ''}</small>
                      </div>
                      <span className="pill pill-green">{a.check_out ? 'Checked out' : 'Present'}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="form-note" style={{margin: '12px 0 0'}}>No check-ins recorded today yet.</p>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>Reservations to review</h2>
                <p>Requests stay pending until a manager or owner approves them.</p>
              </div>
              <CalendarClock size={17} color="var(--cb-orange-deep)" />
            </div>
            {data.reservations.length ? (
              <div className="list-rows">
                {data.reservations.slice(0, 5).map((r: Reservation) => (
                  <div className="list-row" key={r.id}>
                    <div>
                      <strong>{r.name} · {r.guest_count} guest{r.guest_count === 1 ? '' : 's'}</strong>
                      <small>{formatDate(r.reservation_date)} at {String(r.reservation_time).slice(0, 5)} · {r.phone}</small>
                    </div>
                    <ReservationStatusPill status={r.status} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state-cb">
                <strong>No pending requests</strong>
                New table requests will wait here for review.
              </div>
            )}
            <div className="panel-foot">
              <Link href={isOwner ? '/owner/reservations' : '/manager/reservations'} style={{textDecoration: 'underline', fontWeight: 600}}>
                Review all reservations →
              </Link>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>Inventory alerts</h2>
                <p>{computed.lowStock.length} item{computed.lowStock.length === 1 ? '' : 's'} at or below threshold.</p>
              </div>
              {computed.lowStock.length ? <AlertTriangle size={17} color="#b24a2f" /> : <Package size={17} color="#4e8f55" />}
            </div>
            {computed.lowStock.length ? (
              <div className="list-rows">
                {computed.lowStock.slice(0, 6).map((item) => (
                  <div className="list-row" key={item.id}>
                    <div>
                      <strong>{item.name}</strong>
                      <small>Threshold {Number(item.low_stock_threshold)} {item.unit}</small>
                    </div>
                    <span className="pill pill-red">
                      {Number(item.current_stock)} {item.unit} left
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state-cb" style={{padding: '24px 16px'}}>
                <Coffee size={20} color="#4e8f55" />
                <p style={{margin: '8px 0 0'}}>All tracked items are above their low-stock threshold.</p>
              </div>
            )}
            <div className="panel-foot">
              <Link href={isOwner ? '/owner/inventory' : '/manager/inventory'} style={{textDecoration: 'underline', fontWeight: 600}}>
                Open inventory →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
