'use server';

import {revalidatePath} from 'next/cache';
import {createClient} from '@/lib/supabase/server';
import {createOrderSchema, settleOrderSchema, type CreateOrderInput} from '@/lib/validation';
import {fail, requireActionSession} from './helpers';
import type {ActionResult, OrderStatus} from '@/lib/types';

const ORDER_STATUSES: OrderStatus[] = ['new', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'];

export async function createOrderAction(input: CreateOrderInput): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager', 'cashier', 'waiter']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = createOrderSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the order.'};

  try {
    const supabase = await createClient();
    const {session} = check;
    const payload = parsed.data;
    // Waiters can never apply a discount. The database enforces this too.
    if (session.profile.role === 'waiter') {
      payload.discount_type = null;
      payload.discount_value = 0;
    }
    const {data, error} = await supabase.rpc('create_order', {p_order: payload});
    if (error) {
      console.error('create_order RPC failed', error.message);
      return {ok: false, error: error.message};
    }
    revalidatePath('/kitchen/display');
    revalidatePath('/waiter/orders');
    revalidatePath('/cashier/pos');
    revalidatePath('/cashier/orders');
    revalidatePath('/owner/orders');
    return {ok: true, message: 'Order sent to the kitchen.', data};
  } catch (err) {
    console.error('createOrderAction failed', err);
    return fail(err);
  }
}

export async function advanceOrderStatusAction(orderId: string, status: OrderStatus, note?: string): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager', 'cashier', 'waiter', 'kitchen']);
  if (!check.ok) return {ok: false, error: check.error};
  if (typeof orderId !== 'string' || !ORDER_STATUSES.includes(status)) {
    return {ok: false, error: 'Invalid order or status.'};
  }
  try {
    const supabase = await createClient();
    const {data, error} = await supabase.rpc('advance_order_status', {
      p_order_id: orderId,
      p_status: status,
      p_note: note ?? null,
    });
    if (error) {
      console.error('advance_order_status RPC failed', error.message);
      return {ok: false, error: error.message};
    }
    revalidatePath('/kitchen/display');
    revalidatePath('/waiter/orders');
    revalidatePath('/cashier/pos');
    revalidatePath('/owner/orders');
    return {ok: true, message: `Order moved to ${status}.`, data};
  } catch (err) {
    console.error('advanceOrderStatusAction failed', err);
    return fail(err);
  }
}

export async function settleOrderAction(input: {
  order_id: string;
  method: 'cash' | 'upi' | 'card';
  transaction_ref?: string;
  discount_type?: 'none' | 'percent' | 'fixed' | null;
  discount_value?: number;
}): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager', 'cashier']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = settleOrderSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the payment details.'};

  try {
    const supabase = await createClient();
    const {data, error} = await supabase.rpc('settle_order', {
      p_order_id: parsed.data.order_id,
      p_method: parsed.data.method,
      p_transaction_ref: parsed.data.transaction_ref || null,
      p_discount_type: parsed.data.discount_type ?? null,
      p_discount_value: parsed.data.discount_value ?? null,
    });
    if (error) {
      console.error('settle_order RPC failed', error.message);
      return {ok: false, error: error.message};
    }
    revalidatePath('/cashier/pos');
    revalidatePath('/cashier/orders');
    revalidatePath('/owner/orders');
    revalidatePath('/owner/dashboard');
    revalidatePath('/manager/dashboard');
    revalidatePath('/waiter/orders');
    return {ok: true, message: 'Payment recorded and bill settled.', data};
  } catch (err) {
    console.error('settleOrderAction failed', err);
    return fail(err);
  }
}

export async function markNotificationsReadAction(): Promise<ActionResult> {
  const check = await requireActionSession();
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const {error} = await supabase
      .from('notifications')
      .update({is_read: true})
      .eq('user_id', check.session.userId)
      .eq('is_read', false);
    if (error) return {ok: false, error: error.message};
    revalidatePath('/waiter/orders');
    return {ok: true};
  } catch (err) {
    return fail(err);
  }
}

export async function requestBillingAction(orderId: string): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager', 'cashier', 'waiter']);
  if (!check.ok) return {ok: false, error: check.error};
  if (typeof orderId !== 'string' || !orderId) return {ok: false, error: 'Invalid order.'};
  try {
    const supabase = await createClient();
    const {error} = await supabase.rpc('request_billing', {p_order_id: orderId});
    if (error) {
      console.error('request_billing RPC failed', error.message);
      return {ok: false, error: error.message};
    }
    revalidatePath('/cashier/orders');
    revalidatePath('/owner/orders');
    revalidatePath('/manager/orders');
    revalidatePath('/waiter/orders');
    return {ok: true, message: 'Billing requested. The cashier has been notified.'};
  } catch (err) {
    return fail(err);
  }
}
