'use server';

import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {toLocalISODate} from '@/lib/utils';
import {fail, requireActionSession} from './helpers';
import type {ActionResult} from '@/lib/types';

function refreshAttendance() {
  revalidatePath('/owner/attendance');
  revalidatePath('/manager/attendance');
  revalidatePath('/cashier/attendance');
  revalidatePath('/waiter/attendance');
  revalidatePath('/owner/dashboard');
  revalidatePath('/manager/dashboard');
}

async function ownEmployeeId(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const {data} = await supabase.from('employees').select('id').eq('profile_id', userId).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

export async function checkInAction(): Promise<ActionResult> {
  const check = await requireActionSession();
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const employeeId = await ownEmployeeId(supabase, check.session.userId);
    if (!employeeId) return {ok: false, error: 'No employee record is linked to your account.'};
    const today = toLocalISODate();
    const {data: existing} = await supabase
      .from('attendance')
      .select('id, check_in, check_out')
      .eq('employee_id', employeeId)
      .eq('work_date', today)
      .maybeSingle();

    if (existing) {
      if (existing.check_in && !existing.check_out) return {ok: false, error: 'You are already checked in.'};
      if (existing.check_out) return {ok: false, error: 'Today’s shift is already closed.'};
      const {error} = await supabase
        .from('attendance')
        .update({check_in: new Date().toISOString(), status: 'present'})
        .eq('id', existing.id);
      if (error) return {ok: false, error: error.message};
    } else {
      const {error} = await supabase.from('attendance').insert({
        employee_id: employeeId,
        work_date: today,
        check_in: new Date().toISOString(),
        status: 'present',
      });
      if (error) return {ok: false, error: error.message};
    }
    refreshAttendance();
    return {ok: true, message: 'Checked in. Have a good shift.'};
  } catch (err) {
    return fail(err);
  }
}

export async function checkOutAction(): Promise<ActionResult> {
  const check = await requireActionSession();
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const employeeId = await ownEmployeeId(supabase, check.session.userId);
    if (!employeeId) return {ok: false, error: 'No employee record is linked to your account.'};
    const today = toLocalISODate();
    const {data: existing} = await supabase
      .from('attendance')
      .select('id, check_in, check_out')
      .eq('employee_id', employeeId)
      .eq('work_date', today)
      .maybeSingle();
    if (!existing?.check_in) return {ok: false, error: 'Check in first.'};
    if (existing.check_out) return {ok: false, error: 'You are already checked out.'};
    const {error} = await supabase
      .from('attendance')
      .update({check_out: new Date().toISOString()})
      .eq('id', existing.id);
    if (error) return {ok: false, error: error.message};
    refreshAttendance();
    return {ok: true, message: 'Checked out. See you next shift.'};
  } catch (err) {
    return fail(err);
  }
}

const leaveSchema = z.object({
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a start date'),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose an end date'),
  reason: z.string().trim().min(3, 'Add a short reason').max(500),
});

export async function requestLeaveAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession();
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = leaveSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the leave request.'};
  if (parsed.data.end_date < parsed.data.start_date) return {ok: false, error: 'End date must be on or after the start date.'};
  try {
    const supabase = await createClient();
    const employeeId = await ownEmployeeId(supabase, check.session.userId);
    if (!employeeId) return {ok: false, error: 'No employee record is linked to your account.'};
    const {error} = await supabase.from('leave_requests').insert({
      employee_id: employeeId,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date,
      reason: parsed.data.reason,
      status: 'pending',
    });
    if (error) return {ok: false, error: error.message};
    refreshAttendance();
    return {ok: true, message: 'Leave request sent for review.'};
  } catch (err) {
    return fail(err);
  }
}

export async function reviewLeaveAction(id: string, status: 'approved' | 'rejected'): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  if (!['approved', 'rejected'].includes(status)) return {ok: false, error: 'Invalid leave decision.'};
  try {
    const supabase = await createClient();
    const {error} = await supabase
      .from('leave_requests')
      .update({status, reviewed_by: check.session.userId, reviewed_at: new Date().toISOString()})
      .eq('id', id);
    if (error) return {ok: false, error: error.message};
    refreshAttendance();
    return {ok: true, message: `Leave ${status}.`};
  } catch (err) {
    return fail(err);
  }
}
