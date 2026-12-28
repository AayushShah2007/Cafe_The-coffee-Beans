import {createClient} from '@supabase/supabase-js';
import {isAdminConfigured, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL} from './config';

/**
 * Service-role client. Use ONLY in server actions after an owner check.
 * Never import this module from a Client Component.
 */
export function createAdminClient() {
  if (!isAdminConfigured()) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured. Owner provisioning and staff invitations need it.');
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {autoRefreshToken: false, persistSession: false},
  });
}
