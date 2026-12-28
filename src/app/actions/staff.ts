'use server';

import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {createAdminClient} from '@/lib/supabase/admin';
import {isAdminConfigured} from '@/lib/supabase/config';
import {inviteStaffSchema} from '@/lib/validation';
import {ROLE_LABEL} from '@/lib/constants';
import {fail, requireActionSession, writeAudit} from './helpers';
import type {ActionResult} from '@/lib/types';

function refreshStaff() {
  revalidatePath('/owner/staff');
  revalidatePath('/owner/attendance');
  revalidatePath('/manager/attendance');
}

export async function inviteStaffAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  if (!isAdminConfigured()) {
    return {
      ok: false,
      error: 'Staff invitations need SUPABASE_SERVICE_ROLE_KEY on the server. Add it to .env.local and restart.',
    };
  }
  const parsed = inviteStaffSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: parsed.error.issues[0]?.message ?? 'Check the staff details.'};
  const v = parsed.data;

  try {
    const admin = createAdminClient();
    const {data: created, error} = await admin.auth.admin.createUser({
      email: v.email.toLowerCase(),
      password: v.password,
      email_confirm: true,
      app_metadata: {
        role: v.role,
        active: true,
        provisioned: true,
        full_name: v.full_name,
        phone: v.phone || null,
      },
      user_metadata: {full_name: v.full_name},
    });
    if (error || !created.user) {
      console.error('createUser failed', error?.message);
      return {ok: false, error: error?.message?.includes('already') ? 'A user with this email already exists.' : error?.message || 'Could not create the staff account.'};
    }

    const supabase = await createClient();
    await supabase.from('employees').update({designation: ROLE_LABEL[v.role]}).eq('profile_id', created.user.id);
    await writeAudit(supabase, check.session, 'staff.created', 'profile', created.user.id, {
      email: v.email.toLowerCase(),
      role: v.role,
      full_name: v.full_name,
    });
    refreshStaff();
    return {
      ok: true,
      message: `${v.full_name} can now sign in at /staff/login as ${ROLE_LABEL[v.role]}. Share the email and temporary password privately and ask them to change it.`,
      data: {userId: created.user.id},
    };
  } catch (err) {
    console.error('inviteStaffAction failed', err);
    return fail(err);
  }
}

const roleUpdateSchema = z.object({
  profile_id: z.string().uuid(),
  role: z.enum(['owner', 'manager', 'cashier', 'waiter', 'kitchen']),
});

export async function updateStaffRoleAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = roleUpdateSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: 'Invalid role change.'};
  if (parsed.data.profile_id === check.session.userId) {
    return {ok: false, error: 'You cannot change your own role.'};
  }
  if (!isAdminConfigured()) return {ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY is required to change roles.'};

  try {
    const admin = createAdminClient();
    const {error: authErr} = await admin.auth.admin.updateUserById(parsed.data.profile_id, {
      app_metadata: {role: parsed.data.role},
    });
    if (authErr) return {ok: false, error: authErr.message};

    const supabase = await createClient();
    const {error} = await supabase.from('profiles').update({role: parsed.data.role}).eq('id', parsed.data.profile_id);
    if (error) return {ok: false, error: error.message};
    await supabase.from('employees').update({designation: ROLE_LABEL[parsed.data.role]}).eq('profile_id', parsed.data.profile_id);
    await writeAudit(supabase, check.session, 'staff.role_changed', 'profile', parsed.data.profile_id, {role: parsed.data.role});
    refreshStaff();
    return {ok: true, message: `Role changed to ${ROLE_LABEL[parsed.data.role]}.`};
  } catch (err) {
    return fail(err);
  }
}

const activeSchema = z.object({profile_id: z.string().uuid(), active: z.boolean()});

export async function setStaffActiveAction(input: unknown): Promise<ActionResult> {
  const check = await requireActionSession(['owner']);
  if (!check.ok) return {ok: false, error: check.error};
  const parsed = activeSchema.safeParse(input);
  if (!parsed.success) return {ok: false, error: 'Invalid account change.'};
  if (parsed.data.profile_id === check.session.userId) {
    return {ok: false, error: 'You cannot deactivate your own owner account.'};
  }
  if (!isAdminConfigured()) return {ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY is required to change account status.'};

  try {
    const admin = createAdminClient();
    const {error: authErr} = await admin.auth.admin.updateUserById(parsed.data.profile_id, {
      app_metadata: {active: parsed.data.active},
      ban_duration: parsed.data.active ? 'none' : '876000h',
    });
    if (authErr) return {ok: false, error: authErr.message};

    const supabase = await createClient();
    const {error} = await supabase.from('profiles').update({active: parsed.data.active}).eq('id', parsed.data.profile_id);
    if (error) return {ok: false, error: error.message};
    await supabase
      .from('employees')
      .update({status: parsed.data.active ? 'active' : 'inactive'})
      .eq('profile_id', parsed.data.profile_id);
    await writeAudit(supabase, check.session, parsed.data.active ? 'staff.activated' : 'staff.deactivated', 'profile', parsed.data.profile_id);
    refreshStaff();
    return {ok: true, message: parsed.data.active ? 'Staff account activated.' : 'Staff account deactivated and sign-in blocked.'};
  } catch (err) {
    return fail(err);
  }
}
