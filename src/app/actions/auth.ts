'use server';

import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {isSupabaseConfigured} from '@/lib/supabase/config';
import {ROLE_HOME} from '@/lib/constants';
import {loginSchema, type LoginInput} from '@/lib/validation';
import type {AppRole, ActionResult} from '@/lib/types';

export async function loginAction(input: LoginInput): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check your email and password.'};
  }
  if (!isSupabaseConfigured()) {
    return {ok: false, error: 'Supabase is not configured yet. Add the environment variables from .env.example.'};
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch (err) {
    console.error('Login client error', err);
    return {ok: false, error: 'Could not reach the authentication service.'};
  }

  const {data, error} = await supabase.auth.signInWithPassword({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
  });
  if (error || !data.user) {
    return {ok: false, error: 'Incorrect email or password.'};
  }

  const {data: profile} = await supabase
    .from('profiles')
    .select('role, active')
    .eq('id', data.user.id)
    .maybeSingle();

  if (!profile || !profile.active) {
    await supabase.auth.signOut();
    return {ok: false, error: 'This staff account is inactive. Ask the owner to activate it.'};
  }

  const home = ROLE_HOME[profile.role as AppRole] ?? '/staff/login';
  redirect(home);
}

export async function logoutAction(): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch (err) {
    console.error('Logout error', err);
  }
  redirect('/staff/login');
}
