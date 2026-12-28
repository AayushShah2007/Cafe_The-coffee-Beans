#!/usr/bin/env node
/**
 * Logical backup of every public table to backups/tcb-backup-<timestamp>.json
 *
 * Usage: npm run db:backup
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (from .env.local).
 * Auth users are managed by Supabase Auth and are not included; profiles and all
 * café data are included. Store copies off-site (not only on this computer).
 */

import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

try {
  process.loadEnvFile('.env.local');
} catch {
  // Environment variables may already be set by the shell / CI.
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey || url.includes('your-project')) {
  console.error('\n✖ Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.\n');
  process.exit(1);
}

const TABLES = [
  'branches',
  'cafe_settings',
  'profiles',
  'employees',
  'menu_categories',
  'menu_items',
  'menu_variants',
  'menu_addons',
  'dining_tables',
  'orders',
  'order_items',
  'order_status_history',
  'payments',
  'expense_categories',
  'expenses',
  'attendance',
  'leave_requests',
  'reservations',
  'inventory_items',
  'inventory_movements',
  'gallery_media',
  'website_content',
  'audit_logs',
  'notifications',
  'contact_messages',
];

const PAGE = 1000;

async function fetchTable(table) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE) {
    const res = await fetch(`${url}/rest/v1/${table}?select=*&limit=${PAGE}&offset=${offset}`, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`${table}: HTTP ${res.status} ${body.slice(0, 300)}`);
    }
    const page = await res.json();
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  return rows;
}

const exportData = {
  project: url,
  createdAt: new Date().toISOString(),
  tables: {},
  counts: {},
};

let total = 0;
for (const table of TABLES) {
  const rows = await fetchTable(table);
  exportData.tables[table] = rows;
  exportData.counts[table] = rows.length;
  total += rows.length;
  console.log(`  ${table}: ${rows.length} row(s)`);
}

mkdirSync('backups', {recursive: true});
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const file = join('backups', `tcb-backup-${stamp}.json`);
writeFileSync(file, JSON.stringify(exportData, null, 2), 'utf8');
console.log(`\n✔ Backup written: ${file} (${total} rows across ${TABLES.length} tables)`);
console.log('  Keep a copy off-site. This file has no secrets but contains business data — do not commit it.\n');
