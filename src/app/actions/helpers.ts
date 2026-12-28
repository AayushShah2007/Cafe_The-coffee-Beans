import {getStaffSession, type StaffSession} from '@/lib/auth';
import type {AppRole, ActionResult} from '@/lib/types';

export type SessionCheck = {ok: true; session: StaffSession} | {ok: false; error: string};

export async function requireActionSession(allowed?: AppRole[]): Promise<SessionCheck> {
  const session = await getStaffSession();
  if (!session) return {ok: false, error: 'Your session has expired. Sign in again.'};
  if (!session.profile.active) return {ok: false, error: 'This account is inactive.'};
  if (allowed && !allowed.includes(session.profile.role)) {
    return {ok: false, error: 'You do not have permission for this action.'};
  }
  return {ok: true, session};
}

export function fail(error: unknown, fallback = 'Something went wrong. Try again.'): ActionResult {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String((error as {message?: string}).message ?? '');
    if (message && message.length < 240) return {ok: false, error: message};
  }
  if (typeof error === 'string' && error) return {ok: false, error};
  return {ok: false, error: fallback};
}

export async function writeAudit(
  supabase: Awaited<ReturnType<typeof import('@/lib/supabase/server').createClient>>,
  session: StaffSession,
  action: string,
  entityType: string,
  entityId: string | null,
  details: Record<string, unknown> = {},
) {
  try {
    await supabase.from('audit_logs').insert({
      actor_id: session.userId,
      branch_id: session.profile.branch_id,
      action,
      entity_type: entityType,
      entity_id: entityId,
      details,
    });
  } catch (err) {
    console.error('Audit log write failed', err);
  }
}
