'use client';

import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {
  ArrowRight,
  BadgeIndianRupee,
  Check,
  Minus,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {Profile, WorkspaceData} from '@/lib/staff-types';
import type {MenuAddon, MenuItem, MenuVariant, Order, OrderType} from '@/lib/types';
import {formatDate, formatTime, inr, inrExact, round2} from '@/lib/utils';
import {createOrderAction, settleOrderAction} from '@/app/actions/orders';
import {EmptyState, MethodPill, OrderStatusPill, PaymentStatusPill, TypePill} from './ui';
import {ReceiptView} from './Receipt';

interface CartLine {
  key: string;
  item: MenuItem;
  variant: MenuVariant | null;
  addons: MenuAddon[];
  qty: number;
  instructions: string;
}

interface Customizing {
  item: MenuItem;
  variantId: string;
  addonIds: string[];
  qty: number;
  instructions: string;
  editingKey?: string;
}

type PosTab = 'new' | 'open' | 'history';

function variantPrice(item: MenuItem, variant: MenuVariant | null) {
  return Number(item.price) + Number(variant?.price_delta ?? 0);
}

function lineUnit(line: Pick<CartLine, 'item' | 'variant' | 'addons'>) {
  return variantPrice(line.item, line.variant) + line.addons.reduce((s, a) => s + Number(a.price), 0);
}

function calcTotals(subtotal: number, settings: WorkspaceData['settings'], discountType: 'none' | 'percent' | 'fixed', discountValue: number) {
  const value = Number(discountValue) || 0;
  let discount = 0;
  if (discountType === 'percent') discount = round2((subtotal * Math.min(100, Math.max(0, value))) / 100);
  if (discountType === 'fixed') discount = Math.min(subtotal, Math.max(0, value));
  discount = Math.min(subtotal, Math.max(0, discount));
  const taxable = Math.max(0, subtotal - discount);
  const servicePct = Number(settings?.service_charge_percent ?? 0);
  const taxPct = Number(settings?.tax_percent ?? 0);
  const service = round2((taxable * servicePct) / 100);
  const tax = round2(((taxable + service) * taxPct) / 100);
  const total = round2(taxable + service + tax);
  return {discount, taxable, service, tax, taxPct, servicePct, total};
}

export function PosView({profile, data}: {profile: Profile; data: WorkspaceData}) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<PosTab>('new');
  const [orderType, setOrderType] = useState<OrderType>('dine_in');
  const [tableId, setTableId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [discountType, setDiscountType] = useState<'none' | 'percent' | 'fixed'>('none');
  const [discountValue, setDiscountValue] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customizing, setCustomizing] = useState<Customizing | null>(null);
  const [busy, setBusy] = useState(false);
  const [lastOrder, setLastOrder] = useState<{order_number: string; total: number; id: string} | null>(null);

  // Billing state
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<'cash' | 'upi' | 'card'>('cash');
  const [txnRef, setTxnRef] = useState('');
  const [settleDiscountType, setSettleDiscountType] = useState<'none' | 'percent' | 'fixed'>('none');
  const [settleDiscountValue, setSettleDiscountValue] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  const openOrders = useMemo(
    () => data.orders.filter((o) => o.payment_status === 'unpaid' && o.status !== 'cancelled'),
    [data.orders],
  );
  const historyOrders = useMemo(
    () => data.orders.filter((o) => o.payment_status === 'paid' || o.status === 'cancelled'),
    [data.orders],
  );
  const selectedOrder = useMemo(() => openOrders.find((o) => o.id === selectedOrderId) ?? null, [openOrders, selectedOrderId]);

  const productList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.items
      .filter((i) => i.is_available)
      .filter((i) => (categoryId === 'all' ? true : i.category_id === categoryId))
      .filter((i) => (q ? i.name.toLowerCase().includes(q) || (i.description ?? '').toLowerCase().includes(q) : true));
  }, [data.items, categoryId, search]);

  const subtotal = round2(cart.reduce((s, line) => s + lineUnit(line) * line.qty, 0));
  const totals = calcTotals(subtotal, data.settings, discountType, Number(discountValue));

  const settleCalc = useMemo(() => {
    if (!selectedOrder) return null;
    return calcTotals(Number(selectedOrder.subtotal), data.settings, settleDiscountType, Number(settleDiscountValue));
  }, [selectedOrder, data.settings, settleDiscountType, settleDiscountValue]);

  const tableOptions = useMemo(
    () => [
      {
        value: '',
        label: orderType === 'dine_in' ? 'Select an available table…' : 'No table needed',
        disabled: orderType === 'dine_in',
      },
      ...data.tables
        .filter((t) => t.status !== 'inactive')
        .map((t) => ({
          value: t.id,
          label: `Table ${t.label} · ${t.capacity} seats · ${t.status}`,
          disabled: t.status !== 'available',
        })),
    ],
    [data.tables, orderType],
  );

  const categoryOptions = useMemo(
    () => [
      {value: 'all', label: 'All categories'},
      ...data.categories.map((c) => ({value: c.id, label: c.name})),
    ],
    [data.categories],
  );

  function addSimple(item: MenuItem) {
    const defaultVariant = item.variants.find((v) => v.is_default) ?? null;
    if (item.variants.length > 0 || item.addons.length > 0) {
      setCustomizing({
        item,
        variantId: defaultVariant?.id ?? item.variants[0]?.id ?? '',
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
  }

  function addCustomized() {
    if (!customizing) return;
    const {item} = customizing;
    const variant = item.variants.find((v) => v.id === customizing.variantId) ?? null;
    if (item.variants.length > 0 && !variant) {
      toast({body: 'Choose a size or variant.', type: 'error'});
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

  function editLine(line: CartLine) {
    setCustomizing({
      item: line.item,
      variantId: line.variant?.id ?? line.item.variants.find((v) => v.is_default)?.id ?? line.item.variants[0]?.id ?? '',
      addonIds: line.addons.map((a) => a.id),
      qty: line.qty,
      instructions: line.instructions,
      editingKey: line.key,
    });
  }

  function updateQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => (l.key === key ? {...l, qty: Math.min(50, l.qty + delta)} : l))
        .filter((l) => l.qty > 0),
    );
  }

  function resetCart() {
    setCart([]);
    setDiscountType('none');
    setDiscountValue('');
    setCustomerName('');
    setCustomerPhone('');
    setDeliveryAddress('');
    setOrderNotes('');
    setTableId('');
    setLastOrder(null);
  }

  async function submitOrder() {
    if (!cart.length) {
      toast({body: 'Add at least one item to the order.', type: 'error'});
      return;
    }
    if (orderType === 'dine_in' && !tableId) {
      toast({body: 'Choose an available table for dine-in.', type: 'error'});
      return;
    }
    if (orderType === 'delivery' && deliveryAddress.trim().length < 5) {
      toast({body: 'Add the delivery address.', type: 'error'});
      return;
    }
    setBusy(true);
    const notesParts = [
      orderType === 'delivery' && deliveryAddress.trim() ? `Delivery address: ${deliveryAddress.trim()}` : '',
      orderNotes.trim(),
    ].filter(Boolean);
    const result = await createOrderAction({
      order_type: orderType,
      table_id: orderType === 'dine_in' ? tableId : null,
      customer_name: customerName.trim() || undefined,
      customer_phone: customerPhone.trim() || undefined,
      notes: notesParts.join(' · ') || undefined,
      discount_type: discountType === 'none' ? null : discountType,
      discount_value: discountType === 'none' ? 0 : Number(discountValue) || 0,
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
      toast({body: result.error ?? 'Could not create the order.', type: 'error'});
      return;
    }
    const created = result.data as {id: string; order_number: string; total: number};
    toast({body: `Order ${created.order_number} sent to the kitchen.`, type: 'info'});
    resetCart();
    setLastOrder(created);
    router.refresh();
  }

  function startBilling(order: Order) {
    setSelectedOrderId(order.id);
    setPayMethod('cash');
    setTxnRef('');
    setSettleDiscountType(order.discount_type ?? 'none');
    setSettleDiscountValue(order.discount_type && Number(order.discount_value) > 0 ? String(order.discount_value) : '');
  }

  async function settleSelected() {
    if (!selectedOrder || !settleCalc) return;
    if ((payMethod === 'upi' || payMethod === 'card') && txnRef.trim().length < 3) {
      toast({body: 'Add the UPI / card transaction reference.', type: 'error'});
      return;
    }
    setBusy(true);
    const result = await settleOrderAction({
      order_id: selectedOrder.id,
      method: payMethod,
      transaction_ref: txnRef.trim() || undefined,
      discount_type: settleDiscountType === 'none' ? null : settleDiscountType,
      discount_value: settleDiscountType === 'none' ? 0 : Number(settleDiscountValue) || 0,
    });
    setBusy(false);
    if (!result.ok) {
      toast({body: result.error ?? 'Could not settle the bill.', type: 'error'});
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
      method: string;
    };
    toast({body: `Payment recorded · invoice ${settled.invoice_number}.`, type: 'info'});
    const receipt: Order = {
      ...selectedOrder,
      invoice_number: settled.invoice_number,
      subtotal: Number(settled.subtotal),
      discount_type: settleDiscountType === 'none' ? null : settleDiscountType,
      discount_value: settleDiscountType === 'none' ? 0 : Number(settleDiscountValue) || 0,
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
          order_id: selectedOrder.id,
          amount: Number(settled.total),
          method: payMethod,
          status: 'paid',
          transaction_ref: txnRef.trim() || null,
          created_by: profile.id,
          created_at: new Date().toISOString(),
        },
      ],
    };
    setReceiptOrder(receipt);
    setSelectedOrderId(null);
    router.refresh();
  }

  function openHistoryReceipt(order: Order) {
    setReceiptOrder(order);
  }

  const hasMenu = data.items.length > 0;

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="eyebrow">Cashier point of sale</span>
          <h1>New order &amp; billing</h1>
          <p>Create dine-in, takeaway and delivery orders. Bills are settled through the database transaction that records payment, deducts stock and frees the table.</p>
        </div>
        <div className="page-actions">
          <div className="cb-segmented" role="tablist" aria-label="POS sections">
            <button type="button" role="tab" aria-selected={tab === 'new'} className={tab === 'new' ? 'is-active' : ''} onClick={() => setTab('new')}>
              New order
            </button>
            <button type="button" role="tab" aria-selected={tab === 'open'} className={tab === 'open' ? 'is-active' : ''} onClick={() => setTab('open')}>
              Open orders ({openOrders.length})
            </button>
            <button type="button" role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'is-active' : ''} onClick={() => setTab('history')}>
              Bill history
            </button>
          </div>
        </div>
      </div>

      {lastOrder && tab === 'new' ? (
        <div className="notif-banner no-print" style={{background: '#1f3322'}}>
          <div>
            <strong>Order sent to kitchen</strong>
            {lastOrder.order_number} · {inrExact(lastOrder.total)} · It now appears in Open orders for billing once the kitchen prepares it.
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedOrderId(lastOrder.id);
              setTab('open');
              setLastOrder(null);
            }}
            style={{display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, whiteSpace: 'nowrap'}}
          >
            Open billing <ArrowRight size={14} />
          </button>
        </div>
      ) : null}

      {tab === 'new' ? (
        <div className="pos-layout">
          <div className="pos-menu-panel">
            <div className="toolbar-row" style={{marginBottom: 4}}>
              <div className="toolbar-filters" style={{flex: 1}}>
                <div className="grow">
                  <TextInput
                    label="Search menu"
                    isLabelHidden
                    type="search"
                    value={search}
                    onChange={setSearch}
                    placeholder="Search available items…"
                    startIcon={<Search size={15} />}
                    hasClear
                  />
                </div>
                <Selector
                  label="Category"
                  isLabelHidden
                  value={categoryId}
                  onChange={setCategoryId}
                  options={categoryOptions}
                  width={190}
                />
              </div>
              <span className="pill pill-neutral">{productList.length} items available</span>
            </div>

            {!hasMenu ? (
              <EmptyState
                title="No available menu items"
                description="The owner needs to add menu items and mark them available before orders can be taken."
                figure="basket"
              />
            ) : productList.length === 0 ? (
              <EmptyState
                title="No items match your search"
                description="Try another name or clear the category filter."
                figure="query"
                action={
                  <Button
                    label="Clear filters"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearch('');
                      setCategoryId('all');
                    }}
                  />
                }
              />
            ) : (
              <div className="pos-product-grid">
                {productList.map((item) => {
                  const hasChoices = item.variants.length > 0 || item.addons.length > 0;
                  return (
                    <button key={item.id} type="button" className="pos-product" onClick={() => addSimple(item)} aria-label={`Add ${item.name}`}>
                      <span className="pos-product-img">
                        <img src={item.image_url || '/images/coffee-cup.jpg'} alt="" loading="lazy" />
                      </span>
                      <span className="pos-product-info">
                        <strong>{item.name}</strong>
                        <span>
                          <span>{hasChoices ? 'From ' : ''}&nbsp;</span>
                          <b>{inr(item.price)}</b>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <aside className="cart-panel" aria-label="Current order">
            <div className="cart-head">
              <h2>Current order</h2>
              {cart.length ? (
                <button type="button" className="cart-item-remove" onClick={() => setCart([])}>
                  <Trash2 size={12} /> Clear
                </button>
              ) : null}
            </div>

            <div className="cart-scroll">
              {!cart.length ? (
                <div className="cart-empty">
                  <ShoppingBag size={22} style={{margin: '0 auto 8px', display: 'block', opacity: 0.5}} />
                  Tap a menu item to add it to this order.
                </div>
              ) : (
                cart.map((line) => (
                  <div className="cart-item" key={line.key}>
                    <div className="cart-item-top">
                      <div>
                        <strong>{line.item.name}</strong>
                        <div className="cart-item-opts">
                          {[
                            line.variant?.name,
                            ...line.addons.map((a) => `+ ${a.name}`),
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Regular'}
                        </div>
                        {line.instructions ? <div className="cart-item-opts">Note: {line.instructions}</div> : null}
                      </div>
                      <b>{inrExact(lineUnit(line) * line.qty)}</b>
                    </div>
                    <div className="cart-item-controls">
                      <div className="qty-stepper">
                        <button type="button" aria-label={`Decrease ${line.item.name}`} onClick={() => updateQty(line.key, -1)}>
                          <Minus size={13} />
                        </button>
                        <span>{line.qty}</span>
                        <button type="button" aria-label={`Increase ${line.item.name}`} onClick={() => updateQty(line.key, 1)}>
                          <Plus size={13} />
                        </button>
                      </div>
                      {(line.item.variants.length > 0 || line.item.addons.length > 0 || line.instructions) && (
                        <button type="button" className="cart-option-btn" onClick={() => editLine(line)}>
                          Edit options
                        </button>
                      )}
                      <button type="button" className="cart-item-remove" onClick={() => setCart((prev) => prev.filter((l) => l.key !== line.key))}>
                        <X size={12} /> Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="cart-summary">
              <div className="cart-type-row" role="group" aria-label="Order type">
                {(
                  [
                    {value: 'dine_in', label: 'Dine-in'},
                    {value: 'takeaway', label: 'Takeaway'},
                    {value: 'delivery', label: 'Delivery'},
                  ] as Array<{value: OrderType; label: string}>
                ).map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    className={`cart-type-btn ${orderType === t.value ? 'is-active' : ''}`}
                    onClick={() => {
                      setOrderType(t.value);
                      if (t.value !== 'dine_in') setTableId('');
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {orderType === 'dine_in' ? (
                <Selector
                  label="Table"
                  value={tableId}
                  onChange={setTableId}
                  options={tableOptions}
                  placeholder="Select an available table…"
                  width="100%"
                />
              ) : null}

              <div className="form-grid" style={{marginTop: 8}}>
                <TextInput label="Guest name" value={customerName} onChange={setCustomerName} placeholder="Optional" width="100%" />
                <TextInput label="Phone" value={customerPhone} onChange={setCustomerPhone} placeholder="Optional" width="100%" />
              </div>
              {orderType === 'delivery' ? (
                <div style={{marginTop: 8}}>
                  <TextArea label="Delivery address" value={deliveryAddress} onChange={setDeliveryAddress} placeholder="Flat, building, street, landmark" rows={2} width="100%" isRequired />
                </div>
              ) : null}
              <div style={{marginTop: 8}}>
                <TextInput label="Order note (optional)" value={orderNotes} onChange={setOrderNotes} placeholder="Packing or service note" width="100%" />
              </div>

              <div className="form-grid" style={{marginTop: 8}}>
                <Selector
                  label="Discount"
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

              <div className="cart-totals">
                <div className="cart-total-row">
                  <span>Subtotal</span>
                  <span>{inrExact(subtotal)}</span>
                </div>
                {totals.discount > 0 ? (
                  <div className="cart-total-row is-discount">
                    <span>Discount</span>
                    <span>− {inrExact(totals.discount)}</span>
                  </div>
                ) : null}
                {totals.servicePct > 0 ? (
                  <div className="cart-total-row">
                    <span>Service charge ({totals.servicePct}%)</span>
                    <span>{inrExact(totals.service)}</span>
                  </div>
                ) : null}
                <div className="cart-total-row">
                  <span>Tax ({totals.taxPct}%)</span>
                  <span>{inrExact(totals.tax)}</span>
                </div>
                <div className="cart-total-row is-grand">
                  <span>Payable</span>
                  <span>{inrExact(totals.total)}</span>
                </div>
              </div>

              <div className="cart-actions">
                <Button
                  label={busy ? 'Sending order…' : 'Send order to kitchen'}
                  variant="primary"
                  width="100%"
                  size="lg"
                  icon={<Utensils size={16} />}
                  isDisabled={busy || !cart.length}
                  onClick={submitOrder}
                  className="big-action"
                />
                <span className="form-note" style={{margin: 0}}>
                  Payment is collected separately in Open orders after the order is prepared. Totals here match the database calculation at settlement.
                </span>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      {tab === 'open' ? (
        <div className="pos-layout">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h2>Open orders</h2>
                <p>Unpaid orders across kitchen, waiter and counter. Select one to generate and settle its bill.</p>
              </div>
              <span className="pill pill-orange">{openOrders.length} waiting for payment</span>
            </div>
            {!openOrders.length ? (
              <EmptyState
                title="No open orders"
                description="New orders from waiters and the POS appear here automatically in real time."
                figure="basket"
              />
            ) : (
              <div className="table-wrap">
                <table className="cb-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Type / Table</th>
                      <th>Items</th>
                      <th>Kitchen</th>
                      <th>Time</th>
                      <th className="num">Total</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {openOrders.map((o) => (
                      <tr key={o.id} style={selectedOrderId === o.id ? {background: '#fdf4e8'} : undefined}>
                        <td>
                          <span className="strong">{o.order_number}</span>
                          <span className="sub">{o.customer_name || 'Walk-in guest'}</span>
                        </td>
                        <td>
                          {o.order_type === 'dine_in' ? `Dine-in${o.dining_tables?.label ? ` · Table ${o.dining_tables.label}` : ''}` : o.order_type === 'takeaway' ? 'Takeaway' : 'Delivery'}
                        </td>
                        <td>{(o.order_items ?? []).reduce((s, it) => s + Number(it.quantity), 0)}</td>
                        <td><OrderStatusPill status={o.status} /></td>
                        <td className="nowrap">{formatTime(o.created_at)}</td>
                        <td className="num strong">{inr(o.total)}</td>
                        <td>
                          <div className="actions">
                            <Button label={selectedOrderId === o.id ? 'Selected' : 'Bill'} variant={selectedOrderId === o.id ? 'primary' : 'secondary'} size="sm" onClick={() => startBilling(o)} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <aside className="cart-panel" aria-label="Bill settlement">
            <div className="cart-head">
              <h2>Generate bill</h2>
              {selectedOrder ? <OrderStatusPill status={selectedOrder.status} /> : null}
            </div>
            {!selectedOrder || !settleCalc ? (
              <div className="cart-scroll">
                <div className="cart-empty">
                  <ReceiptText size={22} style={{margin: '0 auto 8px', display: 'block', opacity: 0.5}} />
                  Choose an open order to review its items and collect payment.
                </div>
              </div>
            ) : (
              <>
                <div className="cart-scroll">
                  <div className="kv-list" style={{marginBottom: 12}}>
                    <div className="kv-row">
                      <span>Order</span>
                      <span>{selectedOrder.order_number}</span>
                    </div>
                    <div className="kv-row">
                      <span>Type</span>
                      <span>
                        {selectedOrder.order_type === 'dine_in'
                          ? `Dine-in${selectedOrder.dining_tables?.label ? ` · Table ${selectedOrder.dining_tables.label}` : ''}`
                          : selectedOrder.order_type === 'takeaway'
                            ? 'Takeaway'
                            : 'Delivery'}
                      </span>
                    </div>
                    <div className="kv-row">
                      <span>Placed</span>
                      <span>{formatDate(selectedOrder.created_at, true)}</span>
                    </div>
                  </div>

                  {(selectedOrder.order_items ?? []).map((item) => (
                    <div className="cart-item" key={item.id}>
                      <div className="cart-item-top">
                        <div>
                          <strong>
                            {item.quantity} × {item.item_name}
                          </strong>
                          <div className="cart-item-opts">
                            {[item.variant_name, ...(item.addons ?? []).map((a) => `+ ${a.name}`)].filter(Boolean).join(' · ') || 'Regular'}
                          </div>
                          {item.special_instructions ? <div className="cart-item-opts">Note: {item.special_instructions}</div> : null}
                        </div>
                        <b>{inrExact(item.line_total)}</b>
                      </div>
                    </div>
                  ))}

                  {selectedOrder.notes ? <p className="form-note" style={{marginTop: 10}}>Order note: {selectedOrder.notes}</p> : null}

                  <div className="form-grid" style={{marginTop: 10}}>
                    <Selector
                      label="Adjust discount"
                      value={settleDiscountType}
                      onChange={(v) => setSettleDiscountType((v as 'none' | 'percent' | 'fixed') ?? 'none')}
                      options={[
                        {value: 'none', label: 'No discount'},
                        {value: 'percent', label: 'Percent (%)'},
                        {value: 'fixed', label: 'Fixed amount (₹)'},
                      ]}
                      width="100%"
                    />
                    <TextInput
                      label={settleDiscountType === 'percent' ? 'Discount %' : 'Discount ₹'}
                      type="text"
                      value={settleDiscountValue}
                      onChange={setSettleDiscountValue}
                      placeholder="0"
                      isDisabled={settleDiscountType === 'none'}
                      width="100%"
                    />
                  </div>

                  <div style={{marginTop: 12}}>
                    <div style={{fontFamily: 'var(--cb-display)', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--cb-muted)', marginBottom: 6}}>
                      Payment method
                    </div>
                    <div className="cart-type-row">
                      {(['cash', 'upi', 'card'] as Array<'cash' | 'upi' | 'card'>).map((m) => (
                        <button key={m} type="button" className={`cart-type-btn ${payMethod === m ? 'is-active' : ''}`} onClick={() => setPayMethod(m)}>
                          {m === 'cash' ? 'Cash' : m === 'upi' ? 'UPI' : 'Card'}
                        </button>
                      ))}
                    </div>
                    {payMethod !== 'cash' ? (
                      <TextInput
                        label={payMethod === 'upi' ? 'UPI transaction reference' : 'Card transaction reference'}
                        value={txnRef}
                        onChange={setTxnRef}
                        placeholder="Reference from the payment terminal / app"
                        isRequired
                        width="100%"
                      />
                    ) : null}
                    {payMethod === 'card' ? <p className="form-note">Never enter card numbers. Record only the terminal reference.</p> : null}
                  </div>
                </div>

                <div className="cart-summary">
                  <div className="cart-totals" style={{marginTop: 0}}>
                    <div className="cart-total-row">
                      <span>Subtotal</span>
                      <span>{inrExact(Number(selectedOrder.subtotal))}</span>
                    </div>
                    {settleCalc.discount > 0 ? (
                      <div className="cart-total-row is-discount">
                        <span>Discount</span>
                        <span>− {inrExact(settleCalc.discount)}</span>
                      </div>
                    ) : null}
                    {settleCalc.servicePct > 0 ? (
                      <div className="cart-total-row">
                        <span>Service charge ({settleCalc.servicePct}%)</span>
                        <span>{inrExact(settleCalc.service)}</span>
                      </div>
                    ) : null}
                    <div className="cart-total-row">
                      <span>Tax ({settleCalc.taxPct}%)</span>
                      <span>{inrExact(settleCalc.tax)}</span>
                    </div>
                    <div className="cart-total-row is-grand">
                      <span>Payable</span>
                      <span>{inrExact(settleCalc.total)}</span>
                    </div>
                  </div>
                  <div className="cart-actions">
                    <Button
                      label={busy ? 'Recording payment…' : `Collect ${inrExact(settleCalc.total)} · ${payMethod.toUpperCase()}`}
                      variant="primary"
                      size="lg"
                      width="100%"
                      icon={<BadgeIndianRupee size={17} />}
                      isDisabled={busy}
                      onClick={settleSelected}
                      className="big-action"
                    />
                    <Button label="Cancel selection" variant="ghost" size="sm" width="100%" onClick={() => setSelectedOrderId(null)} />
                  </div>
                </div>
              </>
            )}
          </aside>
        </div>
      ) : null}

      {tab === 'history' ? (
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Bill &amp; receipt history</h2>
              <p>Latest 150 orders, newest first. Paid bills show invoice numbers and payment method.</p>
            </div>
            <span className="pill pill-neutral">{historyOrders.length} settled / closed</span>
          </div>
          {!historyOrders.length ? (
            <EmptyState
              title="No settled bills yet"
              description="Settle an open order and its payment record and receipt will appear here."
              figure="drawer"
            />
          ) : (
            <div className="table-wrap">
              <table className="cb-table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Order</th>
                    <th>Type</th>
                    <th>Date</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th className="num">Total</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {historyOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="strong nowrap">{o.invoice_number ?? '—'}</td>
                      <td className="nowrap">{o.order_number}</td>
                      <td><TypePill type={o.order_type} /></td>
                      <td className="nowrap">{formatDate(o.created_at, true)}</td>
                      <td>{o.payments?.[0] ? <MethodPill method={o.payments[0].method} /> : '—'}</td>
                      <td>{o.status === 'cancelled' ? <span className="pill pill-red">Cancelled</span> : <PaymentStatusPill status={o.payment_status} />}</td>
                      <td className="num strong">{inr(o.total)}</td>
                      <td>
                        <div className="actions">
                          <Button label="Receipt" variant="ghost" size="sm" icon={<ReceiptText size={13} />} onClick={() => openHistoryReceipt(o)} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {customizing ? (
        <Dialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setCustomizing(null);
          }}
          width={470}
          padding={0}
          maxHeight="90dvh"
        >
          <div className="staff-modal">
            <h2>{customizing.item.name}</h2>
            <p className="modal-sub">{customizing.item.description || 'Customise this item for the order.'}</p>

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
                      <label key={a.id} style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 13, cursor: 'pointer'}}>
                        <span style={{display: 'inline-flex', alignItems: 'center', gap: 8}}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setCustomizing({
                                ...customizing,
                                addonIds: e.target.checked
                                  ? [...customizing.addonIds, a.id]
                                  : customizing.addonIds.filter((id) => id !== a.id),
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

            <div className="form-grid">
              <div>
                <div style={{fontFamily: 'var(--cb-display)', fontSize: 12, fontWeight: 600, marginBottom: 6}}>Quantity</div>
                <div className="qty-stepper">
                  <button type="button" aria-label="Decrease quantity" onClick={() => setCustomizing({...customizing, qty: Math.max(1, customizing.qty - 1)})}>
                    <Minus size={14} />
                  </button>
                  <span>{customizing.qty}</span>
                  <button type="button" aria-label="Increase quantity" onClick={() => setCustomizing({...customizing, qty: Math.min(50, customizing.qty + 1)})}>
                    <Plus size={14} />
                  </button>
                </div>
              </div>
              <div style={{fontFamily: 'var(--cb-display)', textAlign: 'right', alignSelf: 'end'}}>
                <div style={{fontSize: 10, letterSpacing: '0.09em', textTransform: 'uppercase', color: 'var(--cb-muted)'}}>Line total</div>
                <div style={{fontSize: 22, fontWeight: 700, letterSpacing: '-0.03em'}}>
                  {inrExact(
                    (variantPrice(customizing.item, customizing.item.variants.find((v) => v.id === customizing.variantId) ?? null) +
                      customizing.item.addons.filter((a) => customizing.addonIds.includes(a.id)).reduce((s, a) => s + Number(a.price), 0)) *
                      customizing.qty,
                  )}
                </div>
              </div>
            </div>

            <div style={{marginTop: 12}}>
              <TextInput
                label="Special instructions (optional)"
                value={customizing.instructions}
                onChange={(v) => setCustomizing({...customizing, instructions: v.slice(0, 300)})}
                placeholder="Less sugar, no ice, extra shot…"
                width="100%"
              />
            </div>

            <div className="modal-footer">
              <Button label="Cancel" variant="secondary" onClick={() => setCustomizing(null)} />
              <Button
                label={customizing.editingKey ? 'Update item' : 'Add to order'}
                variant="primary"
                icon={<Check size={15} />}
                onClick={addCustomized}
              />
            </div>
          </div>
        </Dialog>
      ) : null}

      {receiptOrder ? <ReceiptView order={receiptOrder} settings={data.settings} onClose={() => setReceiptOrder(null)} /> : null}
    </div>
  );
}
