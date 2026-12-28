'use server';

import {revalidatePath} from 'next/cache';
import {createClient} from '@/lib/supabase/server';
import {expenseSchema} from '@/lib/validation';
import {fail, requireActionSession, writeAudit} from './helpers';
import type {ActionResult} from '@/lib/types';

function refreshExpenses() {
  revalidatePath('/owner/expenses');
  revalidatePath('/manager/expenses');
  revalidatePath('/owner/dashboard');
  revalidatePath('/manager/dashboard');
  revalidatePath('/owner/reports');
  revalidatePath('/manager/reports');
}

export async function saveExpenseAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the expense details.'};
  const v = parsed.data;
  const id = (input as {id?: string})?.id;

  try {
    const supabase = await createClient();
    const {session} = check;
    let expenseId = id ?? null;
    if (expenseId) {
      const {error} = await supabase
        .from('expenses')
        .update({
          category_id: v.category_id,
          amount: v.amount,
          description: v.description,
          expense_date: v.expense_date,
          receipt_url: v.receipt_url || null,
        })
        .eq('id', expenseId);
      if (error) return {ok: false, error: error.message};
    } else {
      const {data, error} = await supabase
        .from('expenses')
        .insert({
          branch_id: session.profile.branch_id,
          category_id: v.category_id,
          amount: v.amount,
          description: v.description,
          expense_date: v.expense_date,
          receipt_url: v.receipt_url || null,
          recorded_by: session.userId,
        })
        .select('id')
        .single();
      if (error) return {ok: false, error: error.message};
      expenseId = data.id as string;
    }
    await writeAudit(supabase, session, id ? 'expense.updated' : 'expense.recorded', 'expense', expenseId, {
      amount: v.amount,
      description: v.description,
      expense_date: v.expense_date,
    });
    refreshExpenses();
    return {ok: true, message: 'Expense saved.', data: {id: expenseId}};
  } catch (err) {
    return fail(err);
  }
}

export async function deleteExpenseAction(id: string): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const {error} = await supabase.from('expenses').delete().eq('id', id);
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'expense.deleted', 'expense', id);
    refreshExpenses();
    return {ok: true, message: 'Expense deleted.'};
  } catch (err) {
    return fail(err);
  }
}
