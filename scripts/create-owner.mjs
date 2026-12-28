#!/usr/bin/env node
/**
 * Provision (or promote) an owner account for The Coffee Bean.
 *
 * Usage:
 *   npm run create-owner -- --email owner@example.com --password "long-password" --name "Owner Name" [--phone "+91..."]
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local (or the environment).
 * Safe to re-run: an existing auth user with the same email is updated to an active owner.
 */

import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';

try {
  process.loadEnvFile('.env.local');
} catch {
  // Environment variables may already be set by the shell / CI.
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      out[key] = next;
      i++;
    } else {
      out[key] = 'true';
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const email = (args.email || process.env.OWNER_EMAIL || '').trim().toLowerCase();
const password = args.password || process.env.OWNER_PASSWORD || '';
const fullName = (args.name || process.env.OWNER_NAME || 'Café Owner').trim();
const phone = (args.phone || process.env.OWNER_PHONE || '').trim();
const BRANCH_ID = '00000000-0000-4000-8000-000000000010';

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  fail('Pass a valid owner email: --email owner@example.com');
}
if (password.length < 10) {
  fail('Pass a password with at least 10 characters: --password "..."');
}
if (password.length > 72) {
  fail('Supabase passwords must be 72 characters or fewer.');
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey || url.includes('your-project')) {
  fail('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Add them to .env.local first.');
}

const admin = createClient(url, serviceKey, {
  auth: {autoRefreshToken: false, persistSession: false},
});

async function findUserByEmail(target) {
  let page = 1;
  for (;;) {
    const {data, error} = await admin.auth.admin.listUsers({page, perPage: 1000});
    if (error) throw new Error(`Could not list auth users: ${error.message}`);
    const match = (data.users || []).find((u) => (u.email || '').toLowerCase() === target);
    if (match) return match;
    if (!data.users || data.users.length < 1000) return null;
    page++;
  }
}

async function main() {
  if (!serviceKey.startsWith('sb_secret') && serviceKey.split('.').length !== 3) {
    console.warn('⚠ The service role key does not look like a Supabase secret key. Continuing anyway…');
  }

  let userId = null;
  let mode = 'created';

  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: {role: 'owner', active: true, provisioned: true, full_name: fullName, phone: phone || null},
    user_metadata: {full_name: fullName},
  });

  if (created.error || !created.data?.user) {
    const message = created.error?.message || 'Unknown error';
    if (/already|registered|exists/i.test(message)) {
      const existing = await findUserByEmail(email);
      if (!existing) throw new Error(`Auth reported an existing user but none matched ${email}: ${message}`);
      const updated = await admin.auth.admin.updateUserById(existing.id, {
        password,
        email_confirm: true,
        app_metadata: {
          ...(existing.app_metadata || {}),
          role: 'owner',
          active: true,
          provisioned: true,
          full_name: fullName,
          phone: phone || null,
        },
        user_metadata: {...(existing.user_metadata || {}), full_name: fullName},
      });
      if (updated.error) throw new Error(`Could not promote existing auth user: ${updated.error.message}`);
      userId = existing.id;
      mode = 'promoted';
    } else {
      throw new Error(`Could not create auth user: ${message}`);
    }
  } else {
    userId = created.data.user.id;
  }

  // Keep the protected profile row in sync. The service role bypasses RLS and auth.uid() is null,
  // so the profile guard trigger allows this administrative update.
  const {error: profileError} = await admin.from('profiles').upsert(
    {
      id: userId,
      full_name: fullName,
      email,
      phone: phone || null,
      role: 'owner',
      active: true,
      branch_id: BRANCH_ID,
    },
    {onConflict: 'id'},
  );
  if (profileError) throw new Error(`Owner auth user exists, but profile update failed: ${profileError.message}`);

  const {data: employee, error: empLookupError} = await admin
    .from('employees')
    .select('id, employee_code')
    .eq('profile_id', userId)
    .maybeSingle();
  if (empLookupError) throw new Error(`Could not read employee record: ${empLookupError.message}`);

  const code = `OWN-${userId.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
  if (employee) {
    const {error} = await admin.from('employees').update({designation: 'Owner', status: 'active', employee_code: code}).eq('id', employee.id);
    if (error) throw new Error(`Could not update employee record: ${error.message}`);
  } else {
    const {error} = await admin.from('employees').insert({
      profile_id: userId,
      employee_code: code,
      designation: 'Owner',
      status: 'active',
    });
    if (error && error.code !== '23505') throw new Error(`Could not create employee record: ${error.message}`);
  }

  await admin
    .from('audit_logs')
    .insert({
      branch_id: BRANCH_ID,
      actor_id: null,
      action: mode === 'created' ? 'owner.provisioned' : 'owner.promoted',
      entity_type: 'profile',
      entity_id: userId,
      details: {email, name: fullName, via: 'scripts/create-owner.mjs', run_id: randomUUID()},
    })
    .then(({error}) => {
      if (error) console.warn(`⚠ Audit log entry was not written: ${error.message}`);
    });

  console.log('\n✔ Owner account ready');
  console.log(`  Mode:     ${mode}`);
  console.log(`  Name:     ${fullName}`);
  console.log(`  Email:    ${email}`);
  console.log(`  User ID:  ${userId}`);
  console.log(`  Sign in:  ${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/staff/login`);
  console.log('\nNext: sign in as the owner and open Staff to create manager, cashier, waiter and kitchen accounts.\n');
}

main().catch((err) => {
  console.error(`\n✖ ${err.message}\n`);
  process.exit(1);
});
