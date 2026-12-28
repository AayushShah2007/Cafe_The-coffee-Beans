'use server';

import {revalidatePath} from 'next/cache';
import {createClient} from '@/lib/supabase/server';
import {tableSchema} from '@/lib/validation';
import {fail, requireActionSession, writeAudit} from './helpers';
import type {ActionResult, TableStatus} from '@/lib/types';

function refreshTables() {
  revalidatePath('/owner/tables');
  revalidatePath('/manager/tables');
  revalidatePath('/waiter/orders');
  revalidatePath('/cashier/pos');
  revalidatePath('/owner/dashboard');
}

export async function saveTableAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = tableSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the table details.'};
  const v = parsed.data;
  try {
    const supabase = await createClient();
    const {session} = check;
    let id = v.id ?? null;
    if (id) {
      const {error} = await supabase
        .from('dining_tables')
        .update({label: v.label, capacity: v.capacity, zone: v.zone, status: v.status})
        .eq('id', id);
      if (error) return {ok: false, error: error.message};
    } else {
      const {data: maxRow} = await supabase
        .from('dining_tables')
        .select('sort_order')
        .order('sort_order', {ascending: false})
        .limit(1)
        .maybeSingle();
      const {data, error} = await supabase
        .from('dining_tables')
        .insert({
          branch_id: session.profile.branch_id,
          label: v.label,
          capacity: v.capacity,
          zone: v.zone,
          status: v.status,
          sort_order: Number(maxRow?.sort_order ?? 0) + 1,
        })
        .select('id')
        .single();
      if (error) {
        if (error.code === '23505') return {ok: false, error: `Table ${v.label} already exists.`};
        return {ok: false, error: error.message};
      }
      id = data.id as string;
    }
    await writeAudit(supabase, session, v.id ? 'table.updated' : 'table.created', 'dining_table', id, {label: v.label, status: v.status});
    refreshTables();
    return {ok: true, message: 'Table saved.'};
  } catch (err) {
    return fail(err);
  }
}

export async function setTableStatusAction(id: string, status: TableStatus): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  if (!['available', 'occupied', 'reserved', 'inactive'].includes(status)) return {ok: false, error: 'Invalid table status.'};
  try {
    const supabase = await createClient();
    if (status === 'available') {
      const {count} = await supabase
        .from('orders')
        .select('id', {count: 'exact', head: true})
        .eq('table_id', id)
        .eq('payment_status', 'unpaid')
        .in('status', ['new', 'accepted', 'preparing', 'ready']);
      if ((count ?? 0) > 0) return {ok: false, error: 'This table still has an unpaid active order. Settle or cancel it first.'};
    }
    const {error} = await supabase.from('dining_tables').update({status}).eq('id', id);
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'table.status_changed', 'dining_table', id, {status});
    refreshTables();
    return {ok: true};
  } catch (err) {
    return fail(err);
  }
}

export async function deleteTableAction(id: string): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const {count} = await supabase
      .from('orders')
      .select('id', {count: 'exact', head: true})
      .eq('table_id', id)
      .eq('payment_status', 'unpaid')
      .in('status', ['new', 'accepted', 'preparing', 'ready']);
    if ((count ?? 0) > 0) return {ok: false, error: 'An active order is linked to this table. Settle or cancel it first.'};
    const {error} = await supabase.from('dining_tables').delete().eq('id', id);
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'table.deleted', 'dining_table', id);
    refreshTables();
    return {ok: true, message: 'Table deleted.'};
  } catch (err) {
    return fail(err);
  }
}
