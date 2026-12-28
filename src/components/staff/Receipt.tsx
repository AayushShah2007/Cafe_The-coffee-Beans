'use client';

import {Printer} from 'lucide-react';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Button} from '@astryxdesign/core/Button';
import type {CafeSettings, Order} from '@/lib/types';
import {formatDate, formatTime, inrExact, PAYMENT_LABEL_FALLBACK} from '@/lib/receipt-utils';

export function ReceiptView({
  order,
  settings,
  method,
  onClose,
}: {
  order: Order;
  settings: CafeSettings | null;
  method?: string | null;
  onClose: () => void;
}) {
  const paymentMethod = method ?? order.payments?.[0]?.method ?? null;
  const businessName = settings?.business_name ?? 'The Coffee Bean';
  const address = settings?.address ?? 'Shop No. 6, Rishabh Raj Astral, Road No. 3, IC Colony, Borivali West, Mumbai 400103';
  const phone = settings?.phone ?? '+91 93092 17938';
  const gst = settings?.gst_number;

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      width={430}
      maxHeight="90dvh"
      purpose="info"
    >
      <div className="receipt-print-area">
        <div className="receipt">
          <h2>{businessName}</h2>
          <div className="r-center r-small">{address}</div>
          <div className="r-center r-small">Phone: {phone}</div>
          {gst ? <div className="r-center r-small">GSTIN: {gst}</div> : null}
          <div className="r-rule" />
          <div className="r-row">
            <span>{order.invoice_number ? 'INVOICE' : 'ORDER'}</span>
            <strong>{order.invoice_number ?? order.order_number}</strong>
          </div>
          <div className="r-row">
            <span>Order</span>
            <span>{order.order_number}</span>
          </div>
          <div className="r-row">
            <span>Date</span>
            <span>
              {formatDate(order.created_at)} · {formatTime(order.created_at)}
            </span>
          </div>
          <div className="r-row">
            <span>Type</span>
            <span>
              {order.order_type === 'dine_in' ? 'Dine-in' : order.order_type === 'takeaway' ? 'Takeaway' : 'Delivery'}
              {order.table_label ? ` · Table ${order.table_label}` : order.dining_tables?.label ? ` · Table ${order.dining_tables.label}` : ''}
            </span>
          </div>
          {order.customer_name ? (
            <div className="r-row">
              <span>Guest</span>
              <span>{order.customer_name}</span>
            </div>
          ) : null}
          <div className="r-rule" />
          <div className="r-row r-small">
            <span>ITEM</span>
            <span>AMOUNT</span>
          </div>
          {(order.order_items ?? []).map((item) => (
            <div className="r-item" key={item.id}>
              <div className="r-row">
                <span>
                  {item.quantity} × {item.item_name}
                </span>
                <span>{inrExact(item.line_total)}</span>
              </div>
              {item.variant_name || (item.addons && item.addons.length > 0) ? (
                <div className="r-small" style={{paddingLeft: 14}}>
                  {[item.variant_name, ...(item.addons ?? []).map((a) => `+ ${a.name}`)].filter(Boolean).join(', ')}
                </div>
              ) : null}
              {item.special_instructions ? (
                <div className="r-small" style={{paddingLeft: 14}}>Note: {item.special_instructions}</div>
              ) : null}
            </div>
          ))}
          <div className="r-rule" />
          <div className="r-row">
            <span>Subtotal</span>
            <span>{inrExact(order.subtotal)}</span>
          </div>
          {Number(order.discount_amount) > 0 ? (
            <div className="r-row">
              <span>
                Discount
                {order.discount_type === 'percent' ? ` (${order.discount_value}%)` : ''}
              </span>
              <span>− {inrExact(order.discount_amount)}</span>
            </div>
          ) : null}
          {Number(order.service_charge) > 0 ? (
            <div className="r-row">
              <span>Service charge</span>
              <span>{inrExact(order.service_charge)}</span>
            </div>
          ) : null}
          <div className="r-row">
            <span>Tax ({Number(order.tax_percent).toFixed(2)}%)</span>
            <span>{inrExact(order.tax_amount)}</span>
          </div>
          <div className="r-row total">
            <span>{order.payment_status === 'paid' ? 'PAID' : 'PAYABLE'}</span>
            <span>{inrExact(order.total)}</span>
          </div>
          {paymentMethod ? (
            <div className="r-row">
              <span>Payment</span>
              <span>{PAYMENT_LABEL_FALLBACK[paymentMethod] ?? paymentMethod}</span>
            </div>
          ) : null}
          <div className="r-rule" />
          <div className="r-meta">
            Thank you for visiting {businessName}.
            <br />
            Good coffee. Better connections.
          </div>
        </div>
      </div>
      <div className="receipt-actions no-print">
        <Button label="Print receipt" variant="primary" icon={<Printer size={15} />} onClick={() => window.print()} />
        <Button label="Close" variant="secondary" onClick={onClose} />
      </div>
    </Dialog>
  );
}
