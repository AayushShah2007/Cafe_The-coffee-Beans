#!/usr/bin/env node
/**
 * Live Row Level Security tests against a hosted Supabase project.
 *
 * Run:
 *   npm run db:test-rls
 *
 * Requires the variables from .env.local:
 *   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
 *
 * The script creates two temporary staff auth users (owner + waiter) with random
 * passwords, signs them in through the real Auth API, and checks what each role
 * can read and write through PostgREST. Both users and any probe rows are deleted
 * in the finally block. Use a staging project or a fresh project: RLS tests write
 * temporary audit rows and a menu probe row that are cleaned up.
 */

import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';

try {
  process.loadEnvFile('.env.local');
} catch {
  // Environment variables may already be set by the shell / CI.
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey || url.includes('your-project')) {
  console.error('\n✖ Missing Supabase env vars. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in .env.local.\n');
  process.exit(1);
}

const admin = createClient(url, serviceKey, {auth: {autoRefreshToken: false, persistSession: false}});
const anon = createClient(url, anonKey, {auth: {autoRefreshToken: false, persistSession: false}});

const RUN = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const PASSWORD = `Rls!${RUN}Aa1`;
const PROBE_SLUG = `rls-probe-${RUN}`;
const createdUserIds = [];
let probeMenuItemId = null;
const results = [];

function check(name, passed, detail = '') {
  results.push({name, passed, detail});
  console.log(`${passed ? '  ✓' : '  ✗'} ${name}${detail ? ` — ${detail}` : ''}`);
}

function roleClient(accessToken) {
  return createClient(url, anonKey, {
    auth: {autoRefreshToken: false, persistSession: false},
    global: {headers: {Authorization: `Bearer ${accessToken}`}},
  });
}

async function createStaff(role, label) {
  const email = `rls-test-${label}-${RUN}@example.invalid`;
  const {data, error} = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    app_metadata: {role, active: true, provisioned: true, full_name: `RLS Test ${label}`},
    user_metadata: {full_name: `RLS Test ${label}`},
  });
  if (error || !data?.user) throw new Error(`createUser(${label}) failed: ${error?.message || 'no user'}`);
  const userId = data.user.id;
  createdUserIds.push(userId);

  // Match scripts/create-owner.mjs and inviteStaffAction: the Auth insert trigger
  // makes a safe inactive waiter row, then admin provisioning sets the real role.
  const {data: profile, error: profileError} = await admin
    .from('profiles')
    .upsert(
      {
        id: userId,
        full_name: `RLS Test ${label}`,
        email,
        role,
        active: true,
        branch_id: '00000000-0000-4000-8000-000000000010',
      },
      {onConflict: 'id'},
    )
    .select('role, active')
    .single();
  if (profileError) throw new Error(`provision profile(${label}) failed: ${profileError.message}`);
  await admin
    .from('employees')
    .update({designation: role === 'owner' ? 'Owner' : 'Waiter', status: 'active'})
    .eq('profile_id', userId);

  const signIn = await anon.auth.signInWithPassword({email, password: PASSWORD});
  if (signIn.error || !signIn.data.session) throw new Error(`signIn(${label}) failed: ${signIn.error?.message || 'no session'}`);
  return {id: userId, email, client: roleClient(signIn.data.session.access_token), profile};
}

async function expectRows(client, table, label) {
  const {data, error} = await client.from(table).select('*').limit(5);
  return {rows: data || [], error, label};
}

async function main() {
  console.log(`\nRLS test run ${RUN} against ${url}\n`);

  const {data: categories} = await admin.from('menu_categories').select('id, branch_id').limit(1);
  const {data: menuItems} = await admin.from('menu_items').select('id').limit(1);
  const categoryId = categories?.[0]?.id ?? null;
  const branchId = categories?.[0]?.branch_id ?? '00000000-0000-4000-8000-000000000010';
  const probeMenuId = menuItems?.[0]?.id ?? null;

  console.log('1. Anonymous (not signed in)');
  for (const table of ['menu_items', 'menu_categories', 'cafe_settings', 'gallery_media', 'website_content']) {
    const {rows, error} = await expectRows(anon, table, table);
    check(`anon can read public table ${table}`, !error, error?.message || `${rows.length} row(s)`);
  }
  for (const table of ['orders', 'order_items', 'profiles', 'employees', 'audit_logs', 'expenses', 'payments', 'reservations', 'contact_messages', 'leave_requests', 'notifications']) {
    const {rows, error} = await expectRows(anon, table, table);
    check(`anon cannot read sensitive table ${table}`, rows.length === 0, error ? `error: ${error.message}` : `${rows.length} row(s) returned`);
  }
  const anonSettingsUpdate = await anon.from('cafe_settings').update({tax_percent: 99}).neq('branch_id', '00000000-0000-0000-0000-000000000000').select('id');
  check('anon cannot update cafe_settings', (anonSettingsUpdate.data || []).length === 0, anonSettingsUpdate.error ? `error: ${anonSettingsUpdate.error.message}` : '0 rows updated');

  console.log('\n2. Provisioning test staff through Auth');
  const owner = await createStaff('owner', 'owner');
  const waiter = await createStaff('waiter', 'waiter');
  check('Provisioned owner profile is active with role owner', owner.profile?.role === 'owner' && owner.profile?.active === true, `role=${owner.profile?.role}, active=${owner.profile?.active}`);
  check('Provisioned waiter profile is active with role waiter', waiter.profile?.role === 'waiter' && waiter.profile?.active === true, `role=${waiter.profile?.role}, active=${waiter.profile?.active}`);

  console.log('\n3. Waiter (role = waiter)');
  const waiterProfiles = await waiter.client.from('profiles').select('id, role, active');
  check(
    'waiter sees only their own profile',
    !waiterProfiles.error && (waiterProfiles.data || []).length === 1 && waiterProfiles.data[0].id === waiter.id,
    waiterProfiles.error?.message || `${(waiterProfiles.data || []).length} profile(s)`,
  );
  for (const table of ['audit_logs', 'expenses', 'payments', 'profiles']) {
    if (table === 'profiles') continue;
    const {rows, error} = await expectRows(waiter.client, table, table);
    check(`waiter cannot read ${table}`, rows.length === 0, error ? `error: ${error.message}` : `${rows.length} row(s) returned`);
  }
  const waiterOrders = await waiter.client.from('orders').select('id').limit(1);
  check('waiter can read orders (active staff)', !waiterOrders.error, waiterOrders.error?.message || `${(waiterOrders.data || []).length} row(s)`);

  // Self role escalation: must fail via guard trigger and leave role unchanged.
  const escalate = await waiter.client.from('profiles').update({role: 'owner'}).eq('id', waiter.id).select('role');
  const afterEscalate = await waiter.client.from('profiles').select('role').eq('id', waiter.id).single();
  check('waiter cannot escalate own role to owner', Boolean(escalate.error) || (escalate.data || []).length === 0, escalate.error?.message || 'no rows changed');
  check('waiter role is still waiter after escalation attempt', afterEscalate.data?.role === 'waiter', `role=${afterEscalate.data?.role}`);

  const updateOther = await waiter.client.from('profiles').update({full_name: 'Hacked'}).eq('id', owner.id).select('id');
  check('waiter cannot update another profile', (updateOther.data || []).length === 0, updateOther.error?.message || '0 rows updated');

  if (categoryId) {
    const insertMenu = await waiter.client
      .from('menu_items')
      .insert({branch_id: branchId, category_id: categoryId, name: 'RLS probe item', slug: PROBE_SLUG, price: 1})
      .select('id');
    if (insertMenu.data?.length) probeMenuItemId = insertMenu.data[0].id;
    check('waiter cannot create a menu item', Boolean(insertMenu.error) || (insertMenu.data || []).length === 0, insertMenu.error?.message || 'no row inserted');
  } else {
    check('waiter cannot create a menu item', false, 'skipped: no menu_categories row to reference');
  }

  const waiterSettle = await waiter.client.rpc('settle_order', {p_order_id: randomUUID(), p_method: 'cash', p_transaction_ref: null, p_discount_type: null, p_discount_value: null});
  check('waiter cannot settle a bill (settle_order RPC)', Boolean(waiterSettle.error), waiterSettle.error?.message || 'unexpected success');

  const waiterRestock = await waiter.client.rpc('restock_inventory', {p_item_id: randomUUID(), p_movement_type: 'addition', p_quantity: 1, p_note: 'rls test'});
  check('waiter cannot adjust stock (restock_inventory RPC)', Boolean(waiterRestock.error), waiterRestock.error?.message || 'unexpected success');

  const waiterSettings = await waiter.client.from('cafe_settings').update({tax_percent: 99}).neq('branch_id', '00000000-0000-0000-0000-000000000000').select('id');
  check('waiter cannot update cafe_settings', (waiterSettings.data || []).length === 0, waiterSettings.error?.message || '0 rows updated');

  if (probeMenuId) {
    const waiterAdvance = await waiter.client.rpc('advance_order_status', {p_order_id: randomUUID(), p_status: 'accepted', p_note: null});
    check('waiter cannot advance an unknown/non-new order status', Boolean(waiterAdvance.error), waiterAdvance.error?.message || 'unexpected success');
  }

  console.log('\n4. Owner (role = owner)');
  const ownerProfiles = await owner.client.from('profiles').select('id').limit(50);
  check('owner can list profiles (incl. test waiter)', !ownerProfiles.error && (ownerProfiles.data || []).some((p) => p.id === waiter.id), ownerProfiles.error?.message || `${(ownerProfiles.data || []).length} profile(s)`);

  const ownerAudit = await expectRows(owner.client, 'audit_logs', 'audit_logs');
  check('owner can read audit_logs', !ownerAudit.error, ownerAudit.error?.message || `${ownerAudit.rows.length} row(s)`);

  const ownerSelfEscalate = await owner.client.from('profiles').update({role: 'manager'}).eq('id', owner.id).select('role');
  const ownerAfter = await owner.client.from('profiles').select('role').eq('id', owner.id).single();
  check('owner cannot change their own role', Boolean(ownerSelfEscalate.error) || (ownerSelfEscalate.data || []).length === 0, ownerSelfEscalate.error?.message || 'no rows changed');
  check('owner role is unchanged after self-change attempt', ownerAfter.data?.role === 'owner', `role=${ownerAfter.data?.role}`);

  const ownerPromote = await owner.client.from('profiles').update({role: 'cashier'}).eq('id', waiter.id).select('role');
  check('owner can change another employee role', !ownerPromote.error && (ownerPromote.data || []).length === 1 && ownerPromote.data[0].role === 'cashier', ownerPromote.error?.message || 'updated');
  const ownerRevert = await owner.client.from('profiles').update({role: 'waiter'}).eq('id', waiter.id).select('role');
  check('owner can restore the test waiter role', !ownerRevert.error && (ownerRevert.data || [])[0]?.role === 'waiter', ownerRevert.error?.message || 'restored');

  const ownerCannotAnonRead = await anon.from('audit_logs').select('id').limit(1);
  check('audit logs stay hidden from anon after owner writes', (ownerCannotAnonRead.data || []).length === 0, ownerCannotAnonRead.error?.message || '0 row(s)');
}

try {
  await main();
} catch (err) {
  console.error(`\n✖ RLS test run aborted: ${err.message}\n`);
  results.push({name: 'test run completed', passed: false, detail: err.message});
} finally {
  try {
    if (probeMenuItemId) await admin.from('menu_items').delete().eq('id', probeMenuItemId);
    await admin.from('menu_items').delete().eq('slug', PROBE_SLUG);
    for (const id of createdUserIds) {
      const {error} = await admin.auth.admin.deleteUser(id);
      if (error) console.warn(`⚠ Could not delete test user ${id}: ${error.message}`);
    }
  } catch (cleanupErr) {
    console.warn(`⚠ Cleanup warning: ${cleanupErr.message}`);
  }
}

const failed = results.filter((r) => !r.passed);
console.log(`\nSummary: ${results.length - failed.length} passed, ${failed.length} failed`);
if (failed.length) {
  for (const f of failed) console.error(`  ✗ ${f.name}${f.detail ? ` — ${f.detail}` : ''}`);
  process.exit(1);
}
console.log('✔ All RLS checks passed.\n');
