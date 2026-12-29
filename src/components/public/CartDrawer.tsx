'use client';

import Image from 'next/image';
import {Coffee, Minus, Plus, ShoppingBag, Trash2} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {useCart} from './CartProvider';
import {VegMark} from './MenuCard';
import {inr} from '@/lib/utils';

export function CartDrawer() {
  const {lines, count, subtotal, isOpen, closeCart, setQty, remove, clear} = useCart();

  if (!isOpen) return null;

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => {
        if (!open) closeCart();
      }}
      width={460}
      padding={0}
      maxHeight="90dvh"
      purpose="info"
    >
      <div className="cart-drawer">
        <div className="cart-drawer-head">
          <div>
            <span className="eyebrow" style={{margin: 0}}>Your order</span>
            <h2 className="cart-drawer-title">Cart {count > 0 ? <span>{count}</span> : null}</h2>
          </div>
          {count > 0 ? (
            <button type="button" className="cart-clear" onClick={clear}>
              <Trash2 size={13} /> Clear
            </button>
          ) : null}
        </div>

        {lines.length === 0 ? (
          <div className="cart-empty">
            <ShoppingBag size={34} strokeWidth={1.4} />
            <strong>Your cart is empty</strong>
            <p>Add a coffee, a sandwich or a dessert from the menu to start an order.</p>
            <Button label="Browse the menu" href="/menu" variant="primary" className="cb-btn" onClick={closeCart} />
          </div>
        ) : (
          <>
            <div className="cart-lines">
              {lines.map((line) => (
                <div className="cart-line" key={line.key}>
                  <div className="cart-line-media">
                    {line.image_url ? (
                      <Image src={line.image_url} alt="" fill sizes="64px" style={{objectFit: 'cover'}} />
                    ) : (
                      <Coffee size={22} strokeWidth={1.3} />
                    )}
                  </div>
                  <div className="cart-line-body">
                    <div className="cart-line-top">
                      <div>
                        <strong className="cart-line-name">
                          <VegMark isVeg={line.is_veg} />
                          {line.name}
                        </strong>
                        {(line.variant_name || line.addons.length > 0) && (
                          <span className="cart-line-meta">
                            {[line.variant_name, ...line.addons.map((a) => `+ ${a.name}`)].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="cart-line-remove"
                        aria-label={`Remove ${line.name}`}
                        onClick={() => remove(line.key)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="cart-line-bottom">
                      <div className="cart-qty" role="group" aria-label={`Quantity for ${line.name}`}>
                        <button
                          type="button"
                          onClick={() => setQty(line.key, line.quantity - 1)}
                          aria-label={line.quantity === 1 ? `Remove ${line.name}` : `Decrease ${line.name}`}
                        >
                          <Minus size={13} />
                        </button>
                        <span aria-live="polite">{line.quantity}</span>
                        <button
                          type="button"
                          onClick={() => setQty(line.key, line.quantity + 1)}
                          disabled={line.quantity >= 20}
                          aria-label={`Increase ${line.name}`}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <strong className="cart-line-price">{inr(line.unit_price * line.quantity)}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="cart-drawer-foot">
              <div className="kv-row cart-subtotal">
                <span>Subtotal</span>
                <strong>{inr(subtotal)}</strong>
              </div>
              <p className="form-note" style={{margin: '6px 0 14px'}}>
                Taxes and charges are shown at checkout.
              </p>
              <div className="flex gap-2">
                <Button label="Keep browsing" variant="ghost" onClick={closeCart} />
                <Button label="Go to checkout" href="/checkout" variant="primary" className="cb-btn cart-checkout-btn" onClick={closeCart} />
              </div>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
