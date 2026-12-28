import {cache} from 'react';
import {redirect} from 'next/navigation';
import {ROLE_HOME} from './constants';
import {isSupabaseConfigured} from './supabase/config';
import {createOptionalClient} from './supabase/server';
import type {AppRole, Profile} from './types';

export interface StaffSession {
  userId: string;
  email: string | null;
  profile: Profile;
}

/**
 * Server-side session lookup. RLS only lets a user read their own profile.
 * The role always comes from the protected profiles table, never from the client.
 */
export const getStaffSession = cache(async (): Promise<StaffSession | null> => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createOptionalClient();
  if (!supabase) return null;

  const {
    data: {user},
  } = await supabase.auth.getUser();
  if (!user) return null;

  const {data: profile} = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, role, active, branch_id, created_at')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile || !profile.active) return null;
  return {userId: user.id, email: user.email ?? null, profile: profile as Profile};
});

export async function requireStaff(allowed?: AppRole[]): Promise<StaffSession> {
  const session = await getStaffSession();
  if (!session) redirect('/staff/login');

  const role = session.profile.role;
  if (allowed && !allowed.includes(role)) {
    redirect(ROLE_HOME[role] ?? '/staff/login');
  }
  return session;
}

export function canManageOperations(role: AppRole) {
  return role === 'owner' || role === 'manager';
}

export function canManageMoney(role: AppRole) {
  return role === 'owner' || role === 'manager' || role === 'cashier';
}

export function isOwner(role: AppRole) {
  return role === 'owner';
}
