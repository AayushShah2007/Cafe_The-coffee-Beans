'use server';

import {revalidatePath} from 'next/cache';
import {createClient} from '@/lib/supabase/server';
import {fail, requireActionSession, writeAudit} from './helpers';
import type {ActionResult, ReservationStatus} from '@/lib/types';

const RESERVATION_STATUSES: ReservationStatus[] = ['pending', 'approved', 'rejected', 'cancelled'];

export async function reviewReservationAction(id: string, status: ReservationStatus): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  if (!RESERVATION_STATUSES.includes(status)) return {ok: false, error: 'Invalid reservation status.'};
  try {
    const supabase = await createClient();
    const {error} = await supabase
      .from('reservations')
      .update({
        status,
        reviewed_by: check.session.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'reservation.reviewed', 'reservation', id, {status});
    revalidatePath('/owner/reservations');
    revalidatePath('/manager/reservations');
    revalidatePath('/owner/dashboard');
    revalidatePath('/manager/dashboard');
    return {ok: true, message: `Reservation marked ${status}.`};
  } catch (err) {
    return fail(err);
  }
}

export async function deleteReservationAction(id: string): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const {error} = await supabase.from('reservations').delete().eq('id', id);
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'reservation.deleted', 'reservation', id);
    revalidatePath('/owner/reservations');
    return {ok: true, message: 'Reservation deleted.'};
  } catch (err) {
    return fail(err);
  }
}

export async function markMessageReadAction(id: string, isRead: boolean): Promise<ActionResult> {
  const check = await requireActionSession(['owner', 'manager']);
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const {error} = await supabase.from('contact_messages').update({is_read: isRead}).eq('id', id);
    if (error) return {ok: false, error: error.message};
    revalidatePath('/owner/messages');
    revalidatePath('/manager/messages');
    return {ok: true};
  } catch (err) {
    return fail(err);
  }
}

export async function deleteMessageAction(id: string): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  try {
    const supabase = await createClient();
    const {error} = await supabase.from('contact_messages').delete().eq('id', id);
    if (error) return {ok: false, error: error.message};
    await writeAudit(supabase, check.session, 'message.deleted', 'contact_message', id);
    revalidatePath('/owner/messages');
    return {ok: true, message: 'Message deleted.'};
  } catch (err) {
    return fail(err);
  }
}
