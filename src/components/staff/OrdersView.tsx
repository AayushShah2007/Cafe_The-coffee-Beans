'use client';

import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {ChevronRight, Download, ReceiptText, Search, XCircle} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {Profile, WorkspaceData} from '@/lib/staff-types';
import type {Order, OrderStatus} from '@/lib/types';
import {ORDER_STATUS_FLOW, ORDER_STATUS_LABEL} from '@/lib/constants';
import {downloadCSV, formatDate, formatTime, inrExact, round2} from '@/lib/utils';
import {advanceOrderStatusAction, settleOrderAction} from '@/app/actions/orders';
import {EmptyState, MethodPill, OrderStatusPill, PaymentStatusPill, TypePill, useRealtimeRefresh} from './ui';
import {ReceiptView} from './Receipt';

function calcTotals(subtotal: number, taxPct: number, servicePct: number, discountType: 'none' | 'percent' | 'fixed', value: number) {
  const v = Number(value) || 0;
  let discount = 0;
  if (discountType === 'percent') discount = round2((subtotal * Math.min(100, v)) / 100);
  if (discountType === 'fixed') discount = Math.min(subtotal, Math.max(0, v));
  discount = Math.min(subtotal, Math.max(0, discount));
  const taxable = Math.max(0, subtotal - discount);
  const service = round2((taxable * servicePct) / 100);
  const tax = round2(((taxable + service) * taxPct) / 100);
  return {discount, service, tax, total: round2(taxable + service + tax)};
}

export function OrdersView({profile, data}: {profile: Profile; data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  useRealtimeRefresh(['orders', 'order_items', 'payments']);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [type, setType] = useState('all');
  const [payment, setPayment] = useState('all');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<Order | null>(null);

  // Settlement form state
  const [method, setMethod] = useState<'cash' | 'upi' | 'card'>('cash');
  const [txnRef, setTxnRef] = useState('');
  const [discountType, setDiscountType] = useState<'none' | 'percent' | 'fixed'>('none');
  const [discountValue, setDiscountValue] = useState('');

  const activeOrder = useMemo(() => data.orders.find((o) => o.id === activeId) ?? null, [data.orders, activeId]);
  const canSettle = ['owner', 'manager', 'cashier'].includes(profile.role);
  const taxPct = Number(data.settings?.tax_percent ?? 0);
  const servicePct = Number(data.settings?.service_charge_percent ?? 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.orders.filter((o) => {
      if (status !== 'all' && o.status !== status) return false;
      if (type !== 'all' && o.order_type !== type) return false;
      if (payment !== 'all' && o.payment_status !== payment) return false;
      if (q) {
        const hay = [o.order_number, o.invoice_number ?? '', o.customer_name ?? '', o.customer_phone ?? '', o.dining_tables?.label ?? '']
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.orders, search, status, type, payment]);

  const settlePreview = useMemo(() => {
    if (!activeOrder) return null;
    return calcTotals(Number(activeOrder.subtotal), taxPct, servicePct, discountType, Number(discountValue));
  }, [activeOrder, taxPct, servicePct, discountType, discountValue]);

  function openOrder(order: Order) {
    setActiveId(order.id);
    setMethod('cash');
    setTxnRef('');
    setDiscountType(order.discount_type ?? 'none');
    setDiscountValue(order.discount_type && Number(order.discount_value) > 0 ? String(order.discount_value) : '');
  }

  async function advance(order: Order, next: OrderStatus) {
    if (next === 'cancelled' && !window.confirm(`Cancel ${order.order_number}? This cannot be undone.`)) return;
    setBusy(true);
    const result = await advanceOrderStatusAction(order.id, next);
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not update the order.', type: 'error'});
      return;
    }
    toast({body: `${order.order_number} moved to ${ORDER_STATUS_LABEL[next]}.`, type: 'info'});
    if (next === 'cancelled') setActiveId(null);
    router.refresh();
  }

  async function settle() {
    if (!activeOrder || !settlePreview) return;
    if ((method === 'upi' || method === 'card') && txnRef.trim().length < 3) {
      toast({body: 'Add the transaction reference for UPI or card payments.', type: 'error'});
      return;
    }
    setBusy(true);
    const result = await settleOrderAction({
      order_id: activeOrder.id,
      method,
      transaction_ref: txnRef.trim() || undefined,
      discount_type: discountType === 'none' ? null : discountType,
      discount_value: discountType === 'none' ? 0 : Number(discountValue) || 0,
    });
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not settle this bill.', type: 'error'});
      return;
    }
    const settled = result.data as {
      invoice_number: string;
      subtotal: number;
      discount_amount: number;
      service_charge: number;
      tax_amount: number;
      tax_percent: number;
      total: number;
    };
    const merged: Order = {
      ...activeOrder,
      invoice_number: settled.invoice_number,
      subtotal: Number(settled.subtotal),
      discount_type: discountType === 'none' ? null : discountType,
      discount_value: discountType === 'none' ? 0 : Number(discountValue) || 0,
      discount_amount: Number(settled.discount_amount),
      service_charge: Number(settled.service_charge),
      tax_amount: Number(settled.tax_amount),
      tax_percent: Number(settled.tax_percent),
      total: Number(settled.total),
      payment_status: 'paid',
      status: 'completed',
      payments: [
        {
          id: 'new',
          order_id: activeOrder.id,
          amount: Number(settled.total),
          method,
          status: 'paid',
          transaction_ref: txnRef.trim() || null,
          created_by: profile.id,
          created_at: new Date().toISOString(),
        },
      ],
    };
    toast({body: `Payment recorded · invoice ${settled.invoice_number}.`, type: 'info'});
    setActiveId(null);
    setReceipt(merged);
    router.refresh();
  }

  function exportCsv() {
    downloadCSV(
      `coffee-bean-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      filtered.map((o) => ({
        order_number: o.order_number,
        invoice_number: o.invoice_number ?? '',
        created_at: o.created_at,
        order_type: o.order_type,
        table: o.dining_tables?.label ?? '',
        status: o.status,
        payment_status: o.payment_status,
        payment_method: o.payments?.[0]?.method ?? '',
        subtotal: o.subtotal,
        discount: o.discount_amount,
        tax: o.tax_amount,
        total: o.total,
      })),
      ['order_number', 'invoice_number', 'created_at', 'order_type', 'table', 'status', 'payment_status', 'payment_method', 'subtotal', 'discount', 'tax', 'total'],
    );
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">{profile.role === 'cashier' ? 'Billing desk' : profile.role === 'owner' ? 'Owner operations' : 'Daily operations'}</span>
          <h1>Orders</h1>
          <p>Every order across waiter, POS and kitchen in one place. Updates arrive in real time.</p>
        </div>
        <div className="page-actions">
          <Button label="Export CSV" variant="secondary" icon={<Download size={15} />} onClick={exportCsv} />
        </div>
      </div>

      <div className="panel" style={{marginBottom: 18}}>
        <div className="panel-body">
          <div className="toolbar-row" style={{marginBottom: 0}}>
            <div className="toolbar-filters" style={{flex: 1}}>
              <div className="grow">
                <TextInput
                  label="Search orders"
                  isLabelHidden
                  type="search"
                  value={search}
                  onChange={setSearch}
                  placeholder="Order number, invoice, guest, phone or table…"
                  startIcon={<Search size={15} />}
                  hasClear
                />
              </div>
              <Selector
                label="Status"
                isLabelHidden
                value={status}
                onChange={setStatus}
                width={150}
                options={[
                  {value: 'all', label: 'All statuses'},
                  ...(['new', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'] as OrderStatus[]).map((s) => ({
                    value: s,
                    label: ORDER_STATUS_LABEL[s],
                  })),
                ]}
              />
              <Selector
                label="Order type"
                isLabelHidden
                value={type}
                onChange={setType}
                width={140}
                options={[
                  {value: 'all', label: 'All types'},
                  {value: 'dine_in', label: 'Dine-in'},
                  {value: 'takeaway', label: 'Takeaway'},
                  {value: 'delivery', label: 'Delivery'},
                ]}
              />
              <Selector
                label="Payment status"
                isLabelHidden
                value={payment}
                onChange={setPayment}
                width={150}
                options={[
                  {value: 'all', label: 'All payments'},
                  {value: 'unpaid', label: 'Unpaid'},
                  {value: 'paid', label: 'Paid'},
                ]}
              />
            </div>
            <span className="pill pill-neutral">{filtered.length} of {data.orders.length} orders</span>
          </div>
        </div>
      </div>

      <div className="panel">
        {filtered.length ? (
          <div className="table-wrap">
            <table className="cb-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Type / Table</th>
                  <th>Items</th>
                  <th>Placed</th>
                  <th>Kitchen status</th>
                  <th>Payment</th>
                  <th className="num">Total</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <span className="strong">{o.order_number}</span>
                      <span className="sub">
                        {o.channel === 'online' ? 'Online · ' : ''}
                        {o.invoice_number ? `Invoice ${o.invoice_number}` : o.customer_name || 'Walk-in guest'}
                      </span>
                    </td>
                    <td>
                      <TypePill type={o.order_type} />
                      {o.order_type === 'dine_in' && o.dining_tables?.label ? <span className="sub">Table {o.dining_tables.label}</span> : null}
                    </td>
                    <td>{(o.order_items ?? []).reduce((s, it) => s + Number(it.quantity), 0)}</td>
                    <td className="nowrap">
                      {formatDate(o.created_at)}
                      <span className="sub">{formatTime(o.created_at)}</span>
                    </td>
                    <td><OrderStatusPill status={o.status} /></td>
                    <td>
                      <PaymentStatusPill status={o.payment_status} />
                      {o.payments?.[0] ? (
                        <span className="sub">
                          <MethodPill method={o.payments[0].method} />
                        </span>
                      ) : null}
                    </td>
                    <td className="num strong">{inrExact(o.total)}</td>
                    <td>
                      <div className="actions">
                        <Button label="Open" variant="secondary" size="sm" endContent={<ChevronRight size={13} />} onClick={() => openOrder(o)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title={data.orders.length ? 'No orders match these filters' : 'No orders yet'}
            description={
              data.orders.length
                ? 'Try a different status, type, payment filter or search term.'
                : 'Orders created from the waiter app or POS will appear here immediately.'
            }
            figure={data.orders.length ? 'query' : 'basket'}
            action={
              data.orders.length ? (
                <Button
                  label="Clear filters"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setStatus('all');
                    setType('all');
                    setPayment('all');
                  }}
                />
              ) : undefined
            }
          />
        )}
      </div>

      {activeOrder && settlePreview ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setActiveId(null);
          }}
          width={640}
          padding={0}
          maxHeight="92dvh"
        >
          <div className="staff-modal">
            <div style={{display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap'}}>
              <div>
                <h2>{activeOrder.order_number}</h2>
                <p className="modal-sub" style={{marginBottom: 8}}>
                  {formatDate(activeOrder.created_at, true)} · {activeOrder.order_type === 'dine_in' ? 'Dine-in' : activeOrder.order_type === 'takeaway' ? 'Takeaway' : 'Delivery'}
                  {activeOrder.dining_tables?.label ? ` · Table ${activeOrder.dining_tables.label}` : ''}
                </p>
              </div>
              <div className="flex gap-2 items-center flex-wrap">
                {activeOrder.channel === 'online' ? <span className="pill pill-orange">Online order</span> : null}
                <OrderStatusPill status={activeOrder.status} />
                <PaymentStatusPill status={activeOrder.payment_status} />
              </div>
            </div>

            {activeOrder.customer_name || activeOrder.customer_phone ? (
              <p className="form-note" style={{marginTop: -4}}>
                Guest: {activeOrder.customer_name || '—'} {activeOrder.customer_phone ? `· ${activeOrder.customer_phone}` : ''}
              </p>
            ) : null}

            {activeOrder.customer_address ? (
              <p className="form-note" style={{marginTop: -4}}>
                Deliver to: {activeOrder.customer_address}
              </p>
            ) : null}

            <div className="panel" style={{marginTop: 10}}>
              <div className="table-wrap">
                <table className="cb-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th className="num">Qty</th>
                      <th className="num">Line total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activeOrder.order_items ?? []).map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span className="strong">{item.item_name}</span>
                          <span className="sub">
                            {[item.variant_name, ...(item.addons ?? []).map((a) => `+ ${a.name}`)].filter(Boolean).join(' · ') || 'Regular'}
                            {item.special_instructions ? ` · Note: ${item.special_instructions}` : ''}
                          </span>
                        </td>
                        <td className="num">{item.quantity}</td>
                        <td className="num">{inrExact(item.line_total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {activeOrder.notes ? <p className="form-note" style={{marginTop: 10}}>Order note: {activeOrder.notes}</p> : null}

            {activeOrder.status !== 'cancelled' && activeOrder.status !== 'completed' ? (
              <div style={{marginTop: 14}}>
                <div className="card-label">Update order status</div>
                <div className="flex flex-wrap gap-2">
                  {ORDER_STATUS_FLOW[activeOrder.status].map((next) => (
                    <Button
                      key={next}
                      label={next === 'cancelled' ? 'Cancel order' : `Move to ${ORDER_STATUS_LABEL[next]}`}
                      variant={next === 'cancelled' ? 'destructive' : 'primary'}
                      size="sm"
                      isDisabled={busy}
                      icon={next === 'cancelled' ? <XCircle size={14} /> : <ChevronRight size={14} />}
                      onClick={() => advance(activeOrder, next)}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {activeOrder.payment_status === 'paid' ? (
              <div className="modal-footer" style={{justifyContent: 'space-between'}}>
                <div>
                  <span className="pill pill-green">Paid</span>{' '}
                  {activeOrder.invoice_number ? <span className="mono">{activeOrder.invoice_number}</span> : null}
                  {activeOrder.payments?.[0] ? <span style={{marginLeft: 8}}><MethodPill method={activeOrder.payments[0].method} /></span> : null}
                </div>
                <div className="flex gap-2">
                  <Button label="Close" variant="secondary" onClick={() => setActiveId(null)} />
                  <Button label="View receipt" variant="primary" icon={<ReceiptText size={15} />} onClick={() => setReceipt(activeOrder)} />
                </div>
              </div>
            ) : activeOrder.status === 'cancelled' ? (
              <div className="modal-footer">
                <span className="pill pill-red">Cancelled · cannot be billed</span>
                <Button label="Close" variant="secondary" onClick={() => setActiveId(null)} />
              </div>
            ) : canSettle ? (
              <div style={{marginTop: 18}}>
                <div className="card-label">Settle bill &amp; record payment</div>
                <div className="panel" style={{padding: 14, background: '#fcfaf6'}}>
                  <div className="form-grid">
                    <Selector
                      label="Payment method"
                      value={method}
                      onChange={(v) => setMethod((v as 'cash' | 'upi' | 'card') ?? 'cash')}
                      options={[
                        {value: 'cash', label: 'Cash'},
                        {value: 'upi', label: 'UPI'},
                        {value: 'card', label: 'Card'},
                      ]}
                      width="100%"
                    />
                    {method !== 'cash' ? (
                      <TextInput
                        label={method === 'upi' ? 'UPI reference' : 'Card terminal reference'}
                        value={txnRef}
                        onChange={setTxnRef}
                        placeholder="Transaction reference"
                        isRequired
                        width="100%"
                      />
                    ) : (
                      <div />
                    )}
                    <Selector
                      label="Apply discount"
                      value={discountType}
                      onChange={(v) => setDiscountType((v as 'none' | 'percent' | 'fixed') ?? 'none')}
                      options={[
                        {value: 'none', label: 'No discount'},
                        {value: 'percent', label: 'Percent (%)'},
                        {value: 'fixed', label: 'Fixed amount (₹)'},
                      ]}
                      width="100%"
                    />
                    <TextInput
                      label={discountType === 'percent' ? 'Discount %' : 'Discount ₹'}
                      type="text"
                      value={discountValue}
                      onChange={setDiscountValue}
                      placeholder="0"
                      isDisabled={discountType === 'none'}
                      width="100%"
                    />
                  </div>
                  <div className="kv-list" style={{marginTop: 14}}>
                    <div className="kv-row">
                      <span>Subtotal</span>
                      <span>{inrExact(Number(activeOrder.subtotal))}</span>
                    </div>
                    {settlePreview.discount > 0 ? (
                      <div className="kv-row">
                        <span>Discount</span>
                        <span>− {inrExact(settlePreview.discount)}</span>
                      </div>
                    ) : null}
                    {servicePct > 0 ? (
                      <div className="kv-row">
                        <span>Service charge ({servicePct}%)</span>
                        <span>{inrExact(settlePreview.service)}</span>
                      </div>
                    ) : null}
                    <div className="kv-row">
                      <span>Tax ({taxPct}%)</span>
                      <span>{inrExact(settlePreview.tax)}</span>
                    </div>
                    <div className="kv-row" style={{fontFamily: 'var(--cb-display)', fontSize: 18, fontWeight: 700, paddingTop: 4}}>
                      <span style={{color: 'var(--cb-ink)'}}>Payable now</span>
                      <span>{inrExact(settlePreview.total)}</span>
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <Button label="Close" variant="secondary" onClick={() => setActiveId(null)} />
                  <Button
                    label={busy ? 'Recording payment…' : `Collect ${inrExact(settlePreview.total)} & settle`}
                    variant="primary"
                    isDisabled={busy}
                    onClick={settle}
                  />
                </div>
              </div>
            ) : (
              <div className="modal-footer">
                <span className="form-note" style={{margin: 0}}>Only a cashier, manager or owner can settle a bill.</span>
                <Button label="Close" variant="secondary" onClick={() => setActiveId(null)} />
              </div>
            )}
          </div>
        </Dialog>
      ) : null}

      {receipt ? <ReceiptView order={receipt} settings={data.settings} onClose={() => setReceipt(null)} /> : null}
    </div>
  );
}
