'use client';

import {useState} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {CheckCircle2, Clock, Coffee, CreditCard, LogIn, Minus, Plus, ShieldCheck, ShoppingBag, Store, Trash2, UserPlus, UserRound} from 'lucide-react';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TextArea} from '@astryxdesign/core/TextArea';
import {Selector} from '@astryxdesign/core/Selector';
import {Dialog} from '@astryxdesign/core/Dialog';
import {useCart} from './CartProvider';
import {useCustomer} from './CustomerAuthProvider';
import {VegMark} from './MenuCard';
import {inr, inrExact, round2} from '@/lib/utils';
import {
  placeOnlineOrder,
  startOnlinePayment,
  verifyOnlinePayment,
  type OnlineCheckoutGateway,
  type OnlineOrderSummary,
} from '@/app/actions/online-orders';

interface RazorpayInstance {
  open: () => void;
  on: (event: string, callback: (...args: unknown[]) => void) => void;
}

type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

let razorpayLoader: Promise<RazorpayConstructor> | null = null;

function loadRazorpay(): Promise<RazorpayConstructor> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No browser'));
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!razorpayLoader) {
    razorpayLoader = new Promise<RazorpayConstructor>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout]');
      if (existing) {
        existing.addEventListener('load', () => {
          if (window.Razorpay) resolve(window.Razorpay);
          else reject(new Error('Razorpay failed to load'));
        });
        existing.addEventListener('error', () => reject(new Error('Razorpay failed to load')));
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.dataset.razorpayCheckout = 'true';
      script.onload = () => {
        if (window.Razorpay) resolve(window.Razorpay);
        else reject(new Error('Razorpay failed to load'));
      };
      script.onerror = () => {
        razorpayLoader = null;
        reject(new Error('Razorpay failed to load'));
      };
      document.body.appendChild(script);
    });
  }
  return razorpayLoader;
}

type Step = 'cart' | 'success' | 'pending';

export function CheckoutView({
  taxPercent,
  servicePercent,
  cafeName = 'The Coffee Bean',
}: {
  taxPercent: number;
  servicePercent: number;
  cafeName?: string;
}) {
  const {lines, count, subtotal, setQty, remove, clear} = useCart();
  const {user} = useCustomer();

  const [askLogin, setAskLogin] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [orderType, setOrderType] = useState<'takeaway' | 'delivery'>('takeaway');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [step, setStep] = useState<Step>('cart');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [placed, setPlaced] = useState<{order: OnlineOrderSummary; paid: boolean} | null>(null);
  const [pending, setPending] = useState<OnlineOrderSummary | null>(null);

  const service = round2((subtotal * servicePercent) / 100);
  const tax = round2(((subtotal + service) * taxPercent) / 100);
  const total = round2(subtotal + service + tax);

  function openGateway(order: OnlineOrderSummary, gateway: OnlineCheckoutGateway, prefill: {name: string; phone: string}) {
    setBusy(true);
    setError(null);
    setNotice(null);
    loadRazorpay()
      .then((RazorpayCtor) => {
        let finished = false;
        const rzp = new RazorpayCtor({
          key: gateway.key_id,
          amount: gateway.amount,
          currency: 'INR',
          name: cafeName,
          description: `Order ${order.order_number}`,
          order_id: gateway.razorpay_order_id,
          prefill: {name: prefill.name, contact: prefill.phone},
          notes: {order_number: order.order_number},
          theme: {color: '#E5A15B'},
          handler: async (response: unknown) => {
            finished = true;
            const resp = response as {
              razorpay_order_id: string;
              razorpay_payment_id: string;
              razorpay_signature: string;
            };
            const verified = await verifyOnlinePayment({
              order_id: order.id,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
            });
            setBusy(false);
            if (verified.ok) {
              setPending(null);
              setPlaced({order: {...order, payment_status: 'paid'}, paid: true});
              setStep('success');
            } else {
              setPending(order);
              setError(verified.error ?? 'Payment could not be verified.');
              setStep('pending');
            }
          },
          modal: {
            ondismiss: () => {
              setBusy(false);
              if (!finished) {
                setPending(order);
                setNotice(
                  'Payment was not completed. Your order is saved and unpaid — try the payment again, or pay at the counter when you collect.',
                );
                setStep('pending');
              }
            },
          },
        });
        rzp.on('payment.failed', () => {
          setBusy(false);
          setPending(order);
          setError('The payment attempt failed. No money was collected for this attempt.');
          setStep('pending');
        });
        rzp.open();
      })
      .catch((err) => {
        console.error('Razorpay checkout failed to open', err);
        setBusy(false);
        setPending(order);
        setError('Could not open the payment window. Check your internet connection, or pay at the counter.');
        setStep('pending');
      });
  }

  async function placeOrder() {
    if (busy) return;
    setError(null);
    setNotice(null);

    // The customer must be logged in before the order can be placed.
    if (!user) {
      setAskLogin(true);
      return;
    }

    if (name.trim().length < 2) {
      setError('Enter your name.');
      return;
    }
    if (!/^[+]?[0-9][0-9 -]{7,18}$/.test(phone.trim())) {
      setError('Enter a valid phone number.');
      return;
    }
    if (orderType === 'delivery' && address.trim().length < 8) {
      setError('Enter the delivery address.');
      return;
    }
    if (lines.length === 0) {
      setError('Your cart is empty.');
      return;
    }

    setBusy(true);
    const result = await placeOnlineOrder({
      order_type: orderType,
      customer_name: name.trim(),
      customer_phone: phone.trim(),
      customer_address: orderType === 'delivery' ? address.trim() : undefined,
      notes: notes.trim() || undefined,
      items: lines.map((line) => ({
        menu_item_id: line.menu_item_id,
        variant_id: line.variant_id,
        addon_ids: line.addons.map((a) => a.id),
        quantity: line.quantity,
      })),
    });

    if (!result.ok) {
      setBusy(false);
      setError(result.error);
      return;
    }

    // The order now exists in the café's system. Empty the cart so it cannot be
    // submitted twice.
    clear();

    if (result.payment_mode === 'razorpay' && result.gateway) {
      openGateway(result.order, result.gateway, {name: name.trim(), phone: phone.trim()});
      return;
    }

    setBusy(false);
    setPlaced({order: result.order, paid: false});
    setNotice(result.message ?? null);
    setStep('success');
  }

  async function retryPayment() {
    if (!pending || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const started = await startOnlinePayment(pending.id);
    if (!started.ok) {
      setBusy(false);
      setError(started.error);
      return;
    }
    openGateway(pending, started.gateway, {name: name.trim(), phone: phone.trim()});
  }

  if (step === 'success' && placed) {
    return (
      <div className="form-panel checkout-success" role="status">
        <CheckCircle2 size={40} color={placed.paid ? '#37713d' : '#b26a1f'} />
        <span className="eyebrow" style={{margin: '14px 0 4px'}}>
          {placed.paid ? 'Paid online' : 'Pay at the counter'}
        </span>
        <h2 style={{fontFamily: 'var(--cb-display)', fontSize: 32, letterSpacing: '-0.03em', margin: '0 0 8px'}}>
          Order placed.
        </h2>
        <p style={{color: 'var(--cb-muted)', marginTop: 0}}>
          Your order number is <strong>{placed.order.order_number}</strong>. The café has received it and the kitchen
          has started on it. Show this number when you {placed.order.order_type === 'delivery' ? 'receive' : 'collect'} your order.
        </p>
        {!placed.paid ? (
          <div className="placeholder-note" style={{marginTop: 16}}>
            <Store size={16} style={{flexShrink: 0, marginTop: 2}} />
            <span>
              <strong>{inrExact(placed.order.total)} is due at the counter.</strong> Pay by cash, UPI or card when you
              collect your order. Online payment is not switched on for this café yet
              {notice ? ` — ${notice}` : '.'}
            </span>
          </div>
        ) : (
          <div className="placeholder-note" style={{marginTop: 16}}>
            <ShieldCheck size={16} style={{flexShrink: 0, marginTop: 2}} />
            <span>
              <strong>{inrExact(placed.order.total)} paid online.</strong> A confirmation from the payment provider
              was verified on our server.
            </span>
          </div>
        )}
        <div className="kv-list" style={{marginTop: 18}}>
          <div className="kv-row">
            <span>Subtotal</span>
            <span>{inrExact(placed.order.subtotal)}</span>
          </div>
          {Number(placed.order.service_charge) > 0 ? (
            <div className="kv-row">
              <span>Service charge</span>
              <span>{inrExact(placed.order.service_charge)}</span>
            </div>
          ) : null}
          <div className="kv-row">
            <span>Tax ({Number(placed.order.tax_percent)}%)</span>
            <span>{inrExact(placed.order.tax_amount)}</span>
          </div>
          <div className="kv-row" style={{fontFamily: 'var(--cb-display)', fontSize: 18, fontWeight: 700, paddingTop: 4}}>
            <span style={{color: 'var(--cb-ink)'}}>{placed.paid ? 'Paid' : 'Due at counter'}</span>
            <span>{inrExact(placed.order.total)}</span>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap" style={{marginTop: 20}}>
          <Button label="Order something else" href="/menu" variant="primary" className="cb-btn" />
          <Button label="Back to home" href="/" variant="secondary" />
        </div>
      </div>
    );
  }

  if (step === 'pending' && pending) {
    return (
      <div className="form-panel checkout-success" role="status">
        <CreditCard size={38} color="#b26a1f" />
        <span className="eyebrow" style={{margin: '14px 0 4px'}}>Payment pending</span>
        <h2 style={{fontFamily: 'var(--cb-display)', fontSize: 30, letterSpacing: '-0.03em', margin: '0 0 8px'}}>
          {pending.order_number} is saved.
        </h2>
        <p style={{color: 'var(--cb-muted)', marginTop: 0}}>
          {notice ??
            'The café has your order, but the online payment is not complete yet. Try again, or pay at the counter when you collect your order.'}
        </p>
        {error ? (
          <p className="form-error" role="alert" style={{marginBottom: 14}}>
            {error}
          </p>
        ) : null}
        <div className="placeholder-note" style={{marginTop: 6}}>
          <Clock size={16} style={{flexShrink: 0, marginTop: 2}} />
          <span>
            Amount due: <strong>{inrExact(pending.total)}</strong>. Until it is paid, the order shows as unpaid in the
            café&apos;s staff panel. If money was deducted but this did not update, call{' '}
            <a href="tel:+919309217938" style={{fontWeight: 700}}>+91 93092 17938</a>.
          </span>
        </div>
        <div className="flex gap-2 flex-wrap" style={{marginTop: 20}}>
          <Button
            label={busy ? 'Opening payment…' : 'Retry payment'}
            variant="primary"
            className="cb-btn"
            isDisabled={busy}
            onClick={retryPayment}
          />
          <Button
            label="Pay at the counter instead"
            variant="secondary"
            isDisabled={busy}
            onClick={() => {
              setError(null);
              setNotice('Pay at the counter when you collect your order.');
              setPlaced({order: {...pending, payment_status: 'unpaid'}, paid: false});
              setPending(null);
              setStep('success');
            }}
          />
        </div>
      </div>
    );
  }

  if (count === 0) {
    return (
      <div className="form-panel checkout-success" role="status">
        <ShoppingBag size={38} strokeWidth={1.4} color="#9b8d7b" />
        <h2 style={{fontFamily: 'var(--cb-display)', fontSize: 30, letterSpacing: '-0.03em', margin: '16px 0 8px'}}>
          Your cart is empty.
        </h2>
        <p style={{color: 'var(--cb-muted)', marginTop: 0}}>
          Add a coffee, a sandwich or a dessert from the menu, then come back here to check out.
        </p>
        <div style={{marginTop: 18}}>
          <Button label="Browse the menu" href="/menu" variant="primary" size="lg" className="cb-btn" />
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="grid-main-side reserve-grid checkout-grid">
      <form
        className="form-panel"
        onSubmit={(e) => {
          e.preventDefault();
          void placeOrder();
        }}
        noValidate
      >
        <span className="eyebrow">Checkout</span>
        <h2 style={{fontFamily: 'var(--cb-display)', fontSize: 28, letterSpacing: '-0.03em', margin: '6px 0 6px'}}>
          Who is this order for?
        </h2>
        <p style={{color: 'var(--cb-muted)', fontSize: 14, marginTop: 0, marginBottom: 20}}>
          The café uses your name and phone only to prepare and hand over this order.
        </p>

        {!user ? (
          <div className="placeholder-note">
            <UserRound size={16} style={{flexShrink: 0, marginTop: 2}} />
            <span>
              <strong>Log in before you place your order.</strong> Use email and password or Google. Your cart stays
              saved. <Link href="/login?next=/checkout" style={{textDecoration: 'underline', fontWeight: 700}}>Log in</Link>{' '}
              or{' '}
              <Link href="/login?next=/checkout&mode=signup" style={{textDecoration: 'underline', fontWeight: 700}}>
                create an account
              </Link>
              .
            </span>
          </div>
        ) : (
          <p className="form-note" style={{margin: '0 0 16px'}}>
            Ordering as <strong style={{color: 'var(--cb-ink)'}}>{user.email ?? user.name}</strong>.
          </p>
        )}

        {error ? (
          <p className="form-error" role="alert" style={{marginBottom: 16}}>
            {error}
          </p>
        ) : null}

        <div className="form-grid">
          <TextInput
            label="Full name"
            value={name}
            onChange={setName}
            isRequired
            placeholder="Your name"
            autoComplete="name"
            width="100%"
          />
          <TextInput
            label="Phone number"
            type="tel"
            value={phone}
            onChange={setPhone}
            isRequired
            placeholder="+91 98XXX XXXXX"
            autoComplete="tel"
            width="100%"
          />
          <Selector
            label="Order type"
            options={[
              {value: 'takeaway', label: 'Takeaway — collect at the café'},
              {value: 'delivery', label: 'Delivery — address below'},
            ]}
            value={orderType}
            onChange={(v) => setOrderType(v === 'delivery' ? 'delivery' : 'takeaway')}
            isRequired
            width="100%"
          />
          <div />
          {orderType === 'delivery' ? (
            <div className="span-2">
              <TextInput
                label="Delivery address"
                value={address}
                onChange={setAddress}
                isRequired
                placeholder="Flat, building, road, landmark, pin code"
                autoComplete="street-address"
                width="100%"
              />
            </div>
          ) : null}
          <div className="span-2">
            <TextArea
              label="Order note"
              value={notes}
              onChange={setNotes}
              isOptional
              rows={3}
              maxLength={400}
              placeholder="Less sugar, no ice, call on arrival…"
            />
          </div>
        </div>

        <div className="placeholder-note" style={{marginTop: 18, marginBottom: 0}}>
          <ShieldCheck size={16} style={{flexShrink: 0, marginTop: 2}} />
          <span>
            <strong>How payment works.</strong> If online payment is switched on, a secure Razorpay window opens for
            UPI, cards and netbanking. Otherwise your order is sent to the café and you pay at the counter when you
            collect it. Prices, tax and totals are calculated on the server.
          </span>
        </div>

        <div className="form-actions">
          <p className="form-note" style={{margin: 0, maxWidth: '44ch'}}>
            By placing the order you agree to be contacted on this number about this order.
          </p>
          <Button
            label={busy ? 'Placing order…' : `Place order · ${inr(total)}`}
            type="submit"
            variant="primary"
            size="lg"
            className="cb-btn"
            isLoading={busy}
            isDisabled={busy}
          />
        </div>
      </form>

      <aside className="form-stack" aria-label="Order summary">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Order summary</h2>
              <p>{count} {count === 1 ? 'item' : 'items'} from the menu</p>
            </div>
            <Link href="/menu" className="checkout-edit-link">
              Edit cart
            </Link>
          </div>
          <div className="panel-body">
            <div className="cart-lines checkout-lines">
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

            <div className="kv-list" style={{marginTop: 14}}>
              <div className="kv-row">
                <span>Subtotal</span>
                <span>{inrExact(subtotal)}</span>
              </div>
              {servicePercent > 0 ? (
                <div className="kv-row">
                  <span>Service charge ({servicePercent}%)</span>
                  <span>{inrExact(service)}</span>
                </div>
              ) : null}
              <div className="kv-row">
                <span>Tax ({taxPercent}%)</span>
                <span>{inrExact(tax)}</span>
              </div>
              <div className="kv-row" style={{fontFamily: 'var(--cb-display)', fontSize: 20, fontWeight: 700, paddingTop: 4}}>
                <span style={{color: 'var(--cb-ink)'}}>Total</span>
                <span>{inrExact(total)}</span>
              </div>
            </div>
            <p className="form-note" style={{margin: '10px 0 0'}}>
              The final total is recalculated by the café server when the order is placed.
            </p>
          </div>
        </div>
      </aside>
    </div>

    {askLogin ? (
      <Dialog
        isOpen
        onOpenChange={(open) => {
          if (!open) setAskLogin(false);
        }}
        width={440}
        padding={0}
        purpose="info"
      >
        <div className="auth-prompt" role="alertdialog" aria-labelledby="login-prompt-title">
          <span className="auth-prompt-icon" aria-hidden="true">
            <UserRound size={22} />
          </span>
          <h2 id="login-prompt-title">Login before you continue.</h2>
          <p>
            Create an account or log in to place your order. Your cart is saved, so nothing is lost.
          </p>
          <div className="auth-prompt-actions">
            <Button
              label="Log in"
              href="/login?next=/checkout"
              variant="primary"
              width="100%"
              icon={<LogIn size={16} />}
              className="cb-btn"
              onClick={() => setAskLogin(false)}
            />
            <Button
              label="Create account"
              href="/login?next=/checkout&mode=signup"
              variant="secondary"
              width="100%"
              icon={<UserPlus size={16} />}
              onClick={() => setAskLogin(false)}
            />
          </div>
          <button type="button" className="auth-link" onClick={() => setAskLogin(false)}>
            Not now
          </button>
        </div>
      </Dialog>
    ) : null}
    </>
  );
}
