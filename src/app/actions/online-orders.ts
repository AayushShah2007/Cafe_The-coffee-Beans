'use server';

import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {onlineOrderSchema} from '@/lib/validation';
import {isAdminConfigured, isSupabaseConfigured} from '@/lib/supabase/config';
import {createOptionalClient} from '@/lib/supabase/server';
import {createAdminClient} from '@/lib/supabase/admin';
import {markOnlineOrderPaid} from '@/lib/online-orders-server';
import {
  createRazorpayOrder,
  isRazorpayConfigured,
  razorpayKeyId,
  verifyCheckoutSignature,
} from '@/lib/razorpay';

export interface OnlineOrderSummary {
  id: string;
  order_number: string;
  order_type: 'takeaway' | 'delivery';
  subtotal: number;
  service_charge: number;
  tax_amount: number;
  tax_percent: number;
  total: number;
  payment_status: string;
}

export interface OnlineCheckoutGateway {
  key_id: string;
  razorpay_order_id: string;
  amount: number;
}

export type PlaceOnlineOrderResult =
  | {
      ok: true;
      order: OnlineOrderSummary;
      payment_mode: 'razorpay' | 'counter';
      gateway?: OnlineCheckoutGateway;
      message?: string;
    }
  | {ok: false; error: string};

const NOT_CONFIGURED = 'Online ordering is not connected yet. Please call the café on +91 93092 17938.';
const LOGIN_REQUIRED = 'Please log in or sign up before placing an order.';

function refreshStaff() {
  revalidatePath('/kitchen/display');
  revalidatePath('/owner/orders');
  revalidatePath('/manager/orders');
  revalidatePath('/cashier/orders');
  revalidatePath('/cashier/pos');
  revalidatePath('/owner/dashboard');
  revalidatePath('/manager/dashboard');
}

async function beginRazorpayPayment(order: {
  id: string;
  order_number: string;
  total: number;
  customer_name?: string | null;
  customer_phone?: string | null;
}) {
  const rzpOrder = await createRazorpayOrder({
    amountPaise: Math.round(Number(order.total) * 100),
    receipt: order.order_number,
    notes: {order_id: order.id, order_number: order.order_number},
  });
  if (!isAdminConfigured()) throw new Error('Service role key is missing. Cannot store the gateway order id.');
  const admin = createAdminClient();
  const {error} = await admin
    .from('orders')
    .update({gateway: 'razorpay', gateway_order_id: rzpOrder.id})
    .eq('id', order.id)
    .eq('payment_status', 'unpaid');
  if (error) throw new Error(error.message);
  return {
    key_id: razorpayKeyId(),
    razorpay_order_id: rzpOrder.id,
    amount: rzpOrder.amount,
  } satisfies OnlineCheckoutGateway;
}

/**
 * Public checkout step 1: validates the cart, stores the order in Supabase
 * (server-side prices, tax and totals) and, when Razorpay is configured,
 * opens a matching gateway order.
 */
export async function placeOnlineOrder(input: unknown): Promise<PlaceOnlineOrderResult> {
  const parsed = onlineOrderSchema.safeParse(input);
  if (!parsed.success) {
    return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check your order and try again.'};
  }
  if (!isSupabaseConfigured()) return {ok: false, error: NOT_CONFIGURED};

  let order: OnlineOrderSummary;
  try {
    const supabase = await createOptionalClient();
    if (!supabase) return {ok: false, error: NOT_CONFIGURED};
    const {
      data: {user},
    } = await supabase.auth.getUser();
    if (!user) return {ok: false, error: LOGIN_REQUIRED};
    const v = parsed.data;
    const payload = {
      order_type: v.order_type,
      customer_name: v.customer_name,
      customer_phone: v.customer_phone,
      customer_address: v.order_type === 'delivery' ? v.customer_address || '' : '',
      notes: v.notes || '',
      items: v.items.map((it) => ({
        menu_item_id: it.menu_item_id,
        variant_id: it.variant_id || null,
        addon_ids: it.addon_ids ?? [],
        quantity: it.quantity,
      })),
    };
    const {data, error} = await supabase.rpc('create_online_order', {p_order: payload});
    if (error) {
      console.error('create_online_order RPC failed', error.message);
      const message = error.message || 'Could not place the order.';
      return {ok: false, error: message.length < 200 ? message : 'Could not place the order. Please try again or call the café.'};
    }
    order = data as OnlineOrderSummary;
    if (!order?.id) return {ok: false, error: 'Could not place the order. Please try again.'};
  } catch (err) {
    console.error('placeOnlineOrder failed', err);
    return {ok: false, error: 'Something went wrong. Please try again or call the café on +91 93092 17938.'};
  }

  refreshStaff();

  // Razorpay is optional. Without keys, the café collects payment at the counter.
  if (!isRazorpayConfigured() || !isAdminConfigured()) {
    return {ok: true, order: {...order, payment_status: 'unpaid'}, payment_mode: 'counter'};
  }

  try {
    const gateway = await beginRazorpayPayment(order);
    return {ok: true, order: {...order, payment_status: 'unpaid'}, payment_mode: 'razorpay', gateway};
  } catch (err) {
    console.error('Razorpay order creation failed', err);
    return {
      ok: true,
      order: {...order, payment_status: 'unpaid'},
      payment_mode: 'counter',
      message: 'Online payment is not available right now. Your order is with the café — please pay at the counter.',
    };
  }
}

const retrySchema = z.object({order_id: z.string().uuid()});

/** Public checkout step 1b: opens a fresh gateway order for an unpaid online order. */
export async function startOnlinePayment(
  orderId: string,
): Promise<{ok: true; gateway: OnlineCheckoutGateway; order_number: string} | {ok: false; error: string}> {
  const parsed = retrySchema.safeParse({order_id: orderId});
  if (!parsed.success) return {ok: false, error: 'Invalid order.'};
  if (!isRazorpayConfigured() || !isAdminConfigured()) {
    return {ok: false, error: 'Online payment is not switched on for this café yet. Please pay at the counter.'};
  }
  try {
    const supabase = await createOptionalClient();
    if (!supabase) return {ok: false, error: NOT_CONFIGURED};
    const {
      data: {user},
    } = await supabase.auth.getUser();
    if (!user) return {ok: false, error: LOGIN_REQUIRED};

    const admin = createAdminClient();
    const {data, error} = await admin
      .from('orders')
      .select('id, order_number, total, status, payment_status, channel, customer_name, customer_phone, user_id')
      .eq('id', orderId)
      .maybeSingle();
    if (error) return {ok: false, error: error.message};
    const order = data as {
      id: string;
      order_number: string;
      total: number;
      status: string;
      payment_status: string;
      channel: string;
      user_id: string | null;
    } | null;
    if (!order || order.channel !== 'online' || order.user_id !== user.id) {
      return {ok: false, error: 'Order not found.'};
    }
    if (order.payment_status === 'paid') return {ok: false, error: 'This order is already paid.'};
    if (order.status === 'cancelled') return {ok: false, error: 'This order was cancelled. Please place a new order.'};
    const gateway = await beginRazorpayPayment(order);
    return {ok: true, gateway, order_number: order.order_number};
  } catch (err) {
    console.error('startOnlinePayment failed', err);
    return {ok: false, error: 'Could not start the payment. Please try again.'};
  }
}

const verifySchema = z.object({
  order_id: z.string().uuid(),
  razorpay_order_id: z.string().min(3).max(120),
  razorpay_payment_id: z.string().min(3).max(120),
  razorpay_signature: z.string().min(10).max(300),
});

/**
 * Public checkout step 2: verifies the Razorpay signature and marks the order paid.
 * The webhook route does the same check as a backup if the browser closes early.
 */
export async function verifyOnlinePayment(
  input: unknown,
): Promise<{ok: true; order_number: string; payment_status: 'paid'} | {ok: false; error: string}> {
  const parsed = verifySchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: 'Invalid payment response.'};
  if (!isRazorpayConfigured() || !isAdminConfigured()) {
    return {ok: false, error: 'Online payment is not switched on for this café yet.'};
  }
  const v = parsed.data;

  if (!verifyCheckoutSignature(v)) {
    console.warn('Razorpay signature mismatch for order', v.order_id);
    return {ok: false, error: 'Payment could not be verified. If money was deducted, call the café on +91 93092 17938.'};
  }

  try {
    const admin = createAdminClient();
    const {data, error} = await admin
      .from('orders')
      .select('id, order_number, total, status, payment_status, channel, gateway_order_id, branch_id')
      .eq('id', v.order_id)
      .maybeSingle();
    if (error) return {ok: false, error: error.message};
    const order = data as {
      id: string;
      order_number: string;
      total: number;
      status: string;
      payment_status: string;
      channel: string;
      gateway_order_id: string | null;
      branch_id: string;
    } | null;
    if (!order || order.channel !== 'online') return {ok: false, error: 'Order not found.'};
    if (order.gateway_order_id !== v.razorpay_order_id) {
      return {ok: false, error: 'Payment does not match this order.'};
    }
    if (order.payment_status === 'paid') {
      return {ok: true, order_number: order.order_number, payment_status: 'paid'};
    }

    await markOnlineOrderPaid(order, v.razorpay_payment_id, 'order.online_payment_verified');
    refreshStaff();
    return {ok: true, order_number: order.order_number, payment_status: 'paid'};
  } catch (err) {
    console.error('verifyOnlinePayment failed', err);
    return {ok: false, error: 'Payment could not be saved. Please call the café on +91 93092 17938.'};
  }
}

