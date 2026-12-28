'use server';

import {revalidatePath} from 'next/cache';
import {contactSchema, reservationSchema, type ContactInput, type ReservationInput} from '@/lib/validation';
import {isSupabaseConfigured} from '@/lib/supabase/config';
import {createOptionalClient} from '@/lib/supabase/server';

export interface PublicFormState {
  ok: boolean;
  error?: string;
  message?: string;
}

const BRANCH_ID = '00000000-0000-4000-8000-000000000010';

const NOT_CONFIGURED =
  'Online requests are not connected yet. Add the Supabase environment variables, or call the café on +91 93092 17938.';

export async function createReservation(input: ReservationInput): Promise<PublicFormState> {
  const parsed = reservationSchema.safeParse(input);
  if (!parsed.success) {
    return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the form and try again.'};
  }
  if (!isSupabaseConfigured()) return {ok: false, error: NOT_CONFIGURED};

  try {
    const supabase = await createOptionalClient();
    if (!supabase) return {ok: false, error: NOT_CONFIGURED};
    const {name, phone, email, reservation_date, reservation_time, guest_count, special_request} = parsed.data;
    const {error} = await supabase.from('reservations').insert({
      branch_id: BRANCH_ID,
      name,
      phone,
      email: email || null,
      reservation_date,
      reservation_time,
      guest_count,
      special_request: special_request || null,
      status: 'pending',
    });
    if (error) {
      console.error('Reservation insert failed', error.message);
      return {ok: false, error: 'We could not send your request. Please call the café.'};
    }
    revalidatePath('/owner/reservations');
    revalidatePath('/manager/reservations');
    return {
      ok: true,
      message:
        'Request received. Your table is NOT confirmed yet — the café team will review it and contact you on the number you shared.',
    };
  } catch (err) {
    console.error('Reservation action failed', err);
    return {ok: false, error: 'Something went wrong. Please call the café on +91 93092 17938.'};
  }
}

export async function sendContactMessage(input: ContactInput): Promise<PublicFormState> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the form and try again.'};
  }
  if (!isSupabaseConfigured()) return {ok: false, error: NOT_CONFIGURED};

  try {
    const supabase = await createOptionalClient();
    if (!supabase) return {ok: false, error: NOT_CONFIGURED};
    const {name, email, phone, message} = parsed.data;
    const {error} = await supabase.from('contact_messages').insert({
      branch_id: BRANCH_ID,
      name,
      email,
      phone: phone || null,
      message,
      is_read: false,
    });
    if (error) {
      console.error('Contact insert failed', error.message);
      return {ok: false, error: 'We could not send your message. Please call the café.'};
    }
    revalidatePath('/owner/messages');
    revalidatePath('/manager/messages');
    return {ok: true, message: 'Message sent. The café team will get back to you by email or phone.'};
  } catch (err) {
    console.error('Contact action failed', err);
    return {ok: false, error: 'Something went wrong. Please call the café on +91 93092 17938.'};
  }
}
