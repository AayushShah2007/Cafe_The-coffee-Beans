import type {Metadata} from 'next';
import {redirect} from 'next/navigation';
import {LoginForm} from '@/components/staff/LoginForm';
import {getStaffSession} from '@/lib/auth';
import {isSupabaseConfigured} from '@/lib/supabase/config';
import {ROLE_HOME, ROLES} from '@/lib/constants';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Staff sign in',
  description: 'Secure sign in for The Coffee Bean staff.',
  robots: {index: false, follow: false},
};

export default async function StaffLoginPage() {
  const session = await getStaffSession();
  if (session) {
    const home = ROLE_HOME[session.profile.role] ?? '/staff/login';
    redirect(home);
  }
  return <LoginForm configured={isSupabaseConfigured() && ROLES.length > 0} />;
}
