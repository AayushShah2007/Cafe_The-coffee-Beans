'use client';

import {useMemo, useState, type ComponentProps} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {Download, FileSpreadsheet, Search, TrendingUp} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {DateInput} from '@astryxdesign/core/DateInput';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {WorkspaceData} from '@/lib/staff-types';
import type {Profile} from '@/lib/types';
import {daysAgo, downloadCSV, inr, toLocalISODate} from '@/lib/utils';
import {MetricCard, EmptyState} from './ui';

const COLORS = ['#E5A15B', '#191919', '#8B6A47', '#C97F36', '#6C7B65', '#B7A58D', '#9B4A38', '#4F6D7A', '#7C6A9B'];
type Grouping = 'day' | 'week' | 'month' | 'year';

function groupKey(date: Date, grouping: Grouping) {
  if (grouping === 'year') return String(date.getFullYear());
  if (grouping === 'month') return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  if (grouping === 'week') {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
  }
  return toLocalISODate(date);
}

function groupLabel(key: string, grouping: Grouping) {
  if (grouping === 'day') {
    const [y, m, d] = key.split('-').map(Number);
    return new Intl.DateTimeFormat('en-IN', {day: '2-digit', month: 'short'}).format(new Date(y, m - 1, d));
  }
  if (grouping === 'month') {
    const [y, m] = key.split('-').map(Number);
    return new Intl.DateTimeFormat('en-IN', {month: 'short', year: '2-digit'}).format(new Date(y, m - 1, 1));
  }
  if (grouping === 'week') return key.replace('-W', ' W');
  return key;
}

export function ReportsView({profile, data}: {profile: Profile; data: WorkspaceData}) {
  const today = toLocalISODate();
  const [from, setFrom] = useState(daysAgo(30));
  const [to, setTo] = useState(today);
  const [grouping, setGrouping] = useState<Grouping>('day');
  const [search, setSearch] = useState('');

  const report = useMemo(() => {
    const start = from <= to ? from : to;
    const end = from <= to ? to : from;

    const ordersAll = data.orders.filter((o) => {
      const d = toLocalISODate(new Date(o.created_at));
      return d >= start && d <= end;
    });
    const paidOrders = ordersAll.filter((o) => o.payment_status === 'paid' && o.status !== 'cancelled');
    const payments = data.payments.filter((p) => {
      const d = toLocalISODate(new Date(p.created_at));
      return d >= start && d <= end;
    });
    const expenses = data.expenses.filter((e) => e.expense_date >= start && e.expense_date <= end);

    const revenue = payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const paidBills = payments.length;
    const avgOrder = paidBills ? revenue / paidBills : 0;
    const itemsSold = paidOrders.reduce(
      (sum, o) => sum + (o.order_items ?? []).reduce((s, it) => s + Number(it.quantity), 0),
      0,
    );
    const cancelled = ordersAll.filter((o) => o.status === 'cancelled').length;

    // Trend buckets from real payments and orders.
    const buckets = new Map<string, {key: string; label: string; revenue: number; orders: number}>();
    const ensure = (key: string) => {
      if (!buckets.has(key)) buckets.set(key, {key, label: groupLabel(key, grouping), revenue: 0, orders: 0});
      return buckets.get(key)!;
    };
    for (const p of payments) ensure(groupKey(new Date(p.created_at), grouping)).revenue += Number(p.amount);
    for (const o of ordersAll) ensure(groupKey(new Date(o.created_at), grouping)).orders += 1;
    const trend = Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key));

    // Product and category aggregates from paid orders.
    const itemCategory = new Map(data.items.map((i) => [i.id, i.category?.name ?? 'Other']));
    const itemsMap = new Map<string, {name: string; qty: number; revenue: number; category: string}>();
    const catMap = new Map<string, number>();
    for (const o of paidOrders) {
      for (const it of o.order_items ?? []) {
        const category = (it.menu_item_id && itemCategory.get(it.menu_item_id)) || 'Other';
        const rec = itemsMap.get(it.item_name) ?? {name: it.item_name, qty: 0, revenue: 0, category};
        rec.qty += Number(it.quantity);
        rec.revenue += Number(it.line_total);
        itemsMap.set(it.item_name, rec);
        catMap.set(category, (catMap.get(category) ?? 0) + Number(it.line_total));
      }
    }
    const allProducts = Array.from(itemsMap.values()).sort((a, b) => b.revenue - a.revenue);
    const q = search.trim().toLowerCase();
    const products = q ? allProducts.filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)) : allProducts;
    const topProducts = products.slice(0, 8);
    const categorySales = Array.from(catMap.entries())
      .map(([name, value]) => ({name, value: Math.round(value)}))
      .sort((a, b) => b.value - a.value);

    // Payment method split from payments.
    const methodMap = new Map<string, number>();
    for (const p of payments) methodMap.set(p.method, (methodMap.get(p.method) ?? 0) + Number(p.amount));
    const paymentMix = Array.from(methodMap.entries()).map(([name, value]) => ({
      name: name === 'upi' ? 'UPI' : name === 'card' ? 'Card' : 'Cash',
      value: Math.round(value),
    }));

    // Expense split from categories.
    const expenseMap = new Map<string, number>();
    for (const e of expenses) {
      const name = e.expense_categories?.name ?? 'Other';
      expenseMap.set(name, (expenseMap.get(name) ?? 0) + Number(e.amount));
    }
    const expenseMix = Array.from(expenseMap.entries())
      .map(([name, value]) => ({name, value: Math.round(value)}))
      .sort((a, b) => b.value - a.value);

    return {
      start,
      end,
      ordersAll,
      paidOrders,
      payments,
      expenses,
      revenue,
      totalExpenses,
      paidBills,
      avgOrder,
      itemsSold,
      cancelled,
      estimatedProfit: revenue - totalExpenses,
      trend,
      products,
      topProducts,
      categorySales,
      paymentMix,
      expenseMix,
    };
  }, [data, from, to, grouping, search]);

  function exportOrders() {
    downloadCSV(
      `coffee-bean-orders-${report.start}-to-${report.end}.csv`,
      report.ordersAll.map((o) => ({
        order_number: o.order_number,
        invoice_number: o.invoice_number ?? '',
        created_at: o.created_at,
        order_type: o.order_type,
        table: o.table_label ?? o.dining_tables?.label ?? '',
        status: o.status,
        payment_status: o.payment_status,
        subtotal: o.subtotal,
        discount: o.discount_amount,
        tax: o.tax_amount,
        total: o.total,
      })),
      ['order_number', 'invoice_number', 'created_at', 'order_type', 'table', 'status', 'payment_status', 'subtotal', 'discount', 'tax', 'total'],
    );
  }

  function exportExpenses() {
    downloadCSV(
      `coffee-bean-expenses-${report.start}-to-${report.end}.csv`,
      report.expenses.map((e) => ({
        date: e.expense_date,
        category: e.expense_categories?.name ?? '',
        amount: e.amount,
        description: e.description,
        recorded_by: e.profiles?.full_name ?? '',
      })),
      ['date', 'category', 'amount', 'description', 'recorded_by'],
    );
  }

  function exportProducts() {
    downloadCSV(
      `coffee-bean-product-sales-${report.start}-to-${report.end}.csv`,
      report.products.map((p) => ({item: p.name, category: p.category, quantity_sold: p.qty, item_sales: p.revenue})),
      ['item', 'category', 'quantity_sold', 'item_sales'],
    );
  }

  const hasData = report.ordersAll.length > 0 || report.payments.length > 0 || report.expenses.length > 0;
  const exportName = profile.role === 'owner' ? 'Owner' : 'Manager';

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">{profile.role === 'owner' ? 'Owner analytics' : 'Operational analytics'}</span>
          <h1>Reports &amp; analytics</h1>
          <p>Every number and chart is calculated from actual orders, payments and expenses in the database. No sample analytics.</p>
        </div>
        <div className="page-actions">
          <Button label="Export orders CSV" variant="secondary" size="sm" icon={<Download size={14} />} onClick={exportOrders} />
          <Button label="Export products CSV" variant="secondary" size="sm" icon={<FileSpreadsheet size={14} />} onClick={exportProducts} />
          <Button label="Export expenses CSV" variant="primary" size="sm" icon={<Download size={14} />} onClick={exportExpenses} />
        </div>
      </div>

      <div className="panel" style={{marginBottom: 18}}>
        <div className="panel-body">
          <div className="toolbar-row" style={{marginBottom: 0, alignItems: 'flex-end'}}>
            <div className="toolbar-filters">
              <DateInput label="From date" value={report.start as ComponentProps<typeof DateInput>['value']} onChange={(v) => v && setFrom(v)} max={today as ComponentProps<typeof DateInput>['max']} width={180} />
              <DateInput label="To date" value={report.end as ComponentProps<typeof DateInput>['value']} onChange={(v) => v && setTo(v)} max={today as ComponentProps<typeof DateInput>['max']} width={180} />
              <div>
                <div style={{fontFamily: 'var(--cb-display)', fontSize: 12, fontWeight: 600, marginBottom: 6}}>Group sales by</div>
                <div className="cb-segmented" role="group" aria-label="Group sales trend">
                  {(['day', 'week', 'month', 'year'] as Grouping[]).map((g) => (
                    <button key={g} type="button" className={grouping === g ? 'is-active' : ''} onClick={() => setGrouping(g)}>
                      {g === 'day' ? 'Daily' : g === 'week' ? 'Weekly' : g === 'month' ? 'Monthly' : 'Yearly'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="toolbar-filters">
              {[
                {label: '7 days', days: 7},
                {label: '30 days', days: 30},
                {label: '90 days', days: 90},
              ].map((preset) => (
                <button
                  key={preset.days}
                  type="button"
                  className="filter-chip"
                  onClick={() => {
                    setFrom(daysAgo(preset.days));
                    setTo(today);
                    setGrouping(preset.days <= 31 ? 'day' : preset.days <= 120 ? 'week' : 'month');
                  }}
                >
                  Last {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="metric-grid">
        <MetricCard label="Revenue" value={inr(Math.round(report.revenue))} sub={`${report.paidBills} paid bills`} tone="orange" icon={<TrendingUp size={13} />} />
        <MetricCard label="Orders" value={report.ordersAll.length} sub={`${report.cancelled} cancelled`} />
        <MetricCard label="Average order value" value={inr(Math.round(report.avgOrder))} sub="Revenue ÷ paid bills" />
        <MetricCard label="Items sold" value={report.itemsSold} sub="Across paid orders" />
        <MetricCard label="Total expenses" value={inr(Math.round(report.totalExpenses))} sub={`${report.expenses.length} expense entries`} />
        <MetricCard label="Estimated profit" value={inr(Math.round(report.estimatedProfit))} sub="Revenue − recorded expenses" tone="dark" />
        <MetricCard label="Expense ratio" value={report.revenue > 0 ? `${Math.round((report.totalExpenses / report.revenue) * 100)}%` : '—'} sub="Expenses ÷ revenue" />
        <MetricCard label="Avg. daily revenue" value={inr(Math.round(report.revenue / Math.max(1, new Set(report.payments.map((p) => toLocalISODate(new Date(p.created_at)))).size)))} sub="Per day with paid bills" />
      </div>

      {!hasData ? (
        <div className="panel section-gap">
          <EmptyState
            title="No business data in this date range"
            description="Once orders are settled and expenses are recorded, real charts and summaries appear here. Change the dates or clear filters to see more."
            figure="plot"
          />
        </div>
      ) : (
        <>
          <div className="panel section-gap">
            <div className="panel-head">
              <div>
                <h2>Sales &amp; order volume</h2>
                <p>
                  {grouping === 'day' ? 'Daily' : grouping === 'week' ? 'Weekly' : grouping === 'month' ? 'Monthly' : 'Yearly'} revenue
                  (bars) and order volume (line) · {report.start} to {report.end}
                </p>
              </div>
              <span className="pill pill-orange">{report.trend.length} periods</span>
            </div>
            <div className="panel-body">
              {report.trend.length ? (
                <div className="chart-box chart-box-lg">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={report.trend} margin={{top: 8, right: 6, left: -8, bottom: 0}}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e7dfd3" vertical={false} />
                      <XAxis dataKey="label" tick={{fontSize: 10, fill: '#77716B'}} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                      <YAxis yAxisId="left" tick={{fontSize: 10, fill: '#77716B'}} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v}`} />
                      <YAxis yAxisId="right" orientation="right" allowDecimals={false} tick={{fontSize: 10, fill: '#77716B'}} tickLine={false} axisLine={false} />
                      <Tooltip
                        formatter={(value, name) => [name === 'revenue' ? inr(Number(value)) : Number(value), name === 'revenue' ? 'Revenue' : 'Orders']}
                        contentStyle={{borderRadius: 8, border: '1px solid #e3d8c9', fontSize: 12}}
                      />
                      <Legend wrapperStyle={{fontSize: 12}} />
                      <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill="#E5A15B" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                      <Line yAxisId="right" type="monotone" dataKey="orders" name="Orders" stroke="#191919" strokeWidth={2} dot={{r: 2.5, fill: '#191919'}} isAnimationActive={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState title="No trend data" description="No payments or orders in this period." figure="plot" />
              )}
            </div>
          </div>

          <div className="chart-grid section-gap">
            <div className="panel">
              <div className="panel-head">
                <div>
                  <h2>Category-wise sales</h2>
                  <p>Paid order value by menu category.</p>
                </div>
              </div>
              <div className="panel-body">
                {report.categorySales.length ? (
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={report.categorySales} layout="vertical" margin={{top: 4, right: 20, left: 8, bottom: 0}}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e7dfd3" horizontal={false} />
                        <XAxis type="number" tick={{fontSize: 10, fill: '#77716B'}} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v}`} />
                        <YAxis type="category" dataKey="name" width={92} tick={{fontSize: 11, fill: '#373737'}} tickLine={false} axisLine={false} />
                        <Tooltip formatter={(value) => [inr(Number(value)), 'Sales']} contentStyle={{borderRadius: 8, border: '1px solid #e3d8c9', fontSize: 12}} />
                        <Bar dataKey="value" fill="#191919" radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false}>
                          {report.categorySales.map((entry, i) => (
                            <Cell key={entry.name} fill={i === 0 ? '#E5A15B' : '#191919'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyState title="No category sales" description="Settle a bill to see category performance." figure="plot" />
                )}
              </div>
            </div>

            <div className="panel">
              <div className="panel-head">
                <div>
                  <h2>Top products</h2>
                  <p>Best sellers by item sales value.</p>
                </div>
              </div>
              <div className="panel-body">
                {report.topProducts.length ? (
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={report.topProducts} layout="vertical" margin={{top: 4, right: 24, left: 8, bottom: 0}}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e7dfd3" horizontal={false} />
                        <XAxis type="number" tick={{fontSize: 10, fill: '#77716B'}} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v}`} />
                        <YAxis type="category" dataKey="name" width={120} tick={{fontSize: 10.5, fill: '#373737'}} tickLine={false} axisLine={false} />
                        <Tooltip formatter={(value) => [inr(Number(value)), 'Item sales']} contentStyle={{borderRadius: 8, border: '1px solid #e3d8c9', fontSize: 12}} />
                        <Bar dataKey="revenue" fill="#C97F36" radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyState title="No product sales yet" description="Top products appear after bills are settled." figure="basket" />
                )}
              </div>
            </div>

            <div className="panel">
              <div className="panel-head">
                <div>
                  <h2>Payment methods</h2>
                  <p>Collected revenue split by cash, UPI and card.</p>
                </div>
              </div>
              <div className="panel-body">
                {report.paymentMix.length ? (
                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'center'}}>
                    <div className="chart-box" style={{height: 230}}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={report.paymentMix} dataKey="value" nameKey="name" innerRadius={46} outerRadius={80} paddingAngle={2} isAnimationActive={false}>
                            {report.paymentMix.map((entry, i) => (
                              <Cell key={entry.name} fill={COLORS[i % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value) => [inr(Number(value)), 'Collected']} contentStyle={{borderRadius: 8, border: '1px solid #e3d8c9', fontSize: 12}} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="kv-list">
                      {report.paymentMix.map((p, i) => (
                        <div className="kv-row" key={p.name}>
                          <span className="flex items-center gap-2">
                            <span style={{width: 9, height: 9, borderRadius: 2, background: COLORS[i % COLORS.length], display: 'inline-block'}} />
                            {p.name}
                          </span>
                          <span>{inr(p.value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <EmptyState title="No payments yet" description="Payment method split appears once bills are paid." figure="basket" />
                )}
              </div>
            </div>

            <div className="panel">
              <div className="panel-head">
                <div>
                  <h2>Expenses by category</h2>
                  <p>Recorded expenses in the selected period.</p>
                </div>
              </div>
              <div className="panel-body">
                {report.expenseMix.length ? (
                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'center'}}>
                    <div className="chart-box" style={{height: 230}}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={report.expenseMix} dataKey="value" nameKey="name" innerRadius={46} outerRadius={80} paddingAngle={2} isAnimationActive={false}>
                            {report.expenseMix.map((entry, i) => (
                              <Cell key={entry.name} fill={COLORS[i % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value) => [inr(Number(value)), 'Expense']} contentStyle={{borderRadius: 8, border: '1px solid #e3d8c9', fontSize: 12}} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="kv-list">
                      {report.expenseMix.map((e, i) => (
                        <div className="kv-row" key={e.name}>
                          <span className="flex items-center gap-2">
                            <span style={{width: 9, height: 9, borderRadius: 2, background: COLORS[i % COLORS.length], display: 'inline-block'}} />
                            {e.name}
                          </span>
                          <span>{inr(e.value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <EmptyState title="No expenses in this period" description="Recorded expenses will appear here by category." figure="drawer" />
                )}
              </div>
            </div>
          </div>

          <div className="panel section-gap">
            <div className="panel-head">
              <div>
                <h2>Product sales table</h2>
                <p>All items sold in paid orders between {report.start} and {report.end}.</p>
              </div>
              <div style={{width: 270, maxWidth: '100%'}}>
                <TextInput
                  label="Search products"
                  isLabelHidden
                  type="search"
                  value={search}
                  onChange={setSearch}
                  placeholder="Search item or category…"
                  startIcon={<Search size={15} />}
                  hasClear
                />
              </div>
            </div>
            <div className="table-wrap">
              {report.products.length ? (
                <table className="cb-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Category</th>
                      <th className="num">Qty sold</th>
                      <th className="num">Item sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.products.map((p) => (
                      <tr key={p.name}>
                        <td className="strong">{p.name}</td>
                        <td>{p.category}</td>
                        <td className="num">{p.qty}</td>
                        <td className="num strong">{inr(p.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <EmptyState
                  title={search ? 'No products match that search' : 'No product sales yet'}
                  description={search ? 'Try a different item or category name.' : 'Settle an order to populate this table.'}
                  figure="query"
                  action={search ? <Button label="Clear search" variant="secondary" size="sm" onClick={() => setSearch('')} /> : undefined}
                />
              )}
            </div>
            <div className="panel-foot">
              Exported by {exportName} · Reports use up to the latest 1,000 orders/payments/expenses in the last 365 days. CSV export covers the selected date range.
            </div>
          </div>
        </>
      )}
    </div>
  );
}
