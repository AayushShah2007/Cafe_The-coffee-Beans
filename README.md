# THE COFFEE BEAN — Café Website + Management Platform

A production-style public website and a role-based café management system for **The Coffee Bean**, the vegetarian café at Shop No. 6, Rishabh Raj Astral, Road No. 3, IC Colony, Borivali West, Mumbai, Maharashtra 400103.

> The public café brand is **THE COFFEE BEAN** (the real listing is singular: *The Coffee Bean*). The repository / project title is *The Coffee Beans* as requested. It is not The Coffee Bean & Tea Leaf and not any other branch.

- Public site: `/`, `/about`, `/menu`, `/gallery`, `/contact`, `/reserve` (nav label **Visit Us**)
- Staff sign-in: `/staff/login`
- Role workspaces: `/owner/dashboard`, `/manager/dashboard`, `/cashier/pos`, `/waiter/orders`, `/kitchen/display`

---

## 1. Verified business identity

Resolved from the supplied Google Maps share link `https://share.google/71HuPgdycNAKogHxd` on 28 December 2026.

| Field | Value |
| --- | --- |
| Listing name | **The Coffee Bean** |
| Address | Shop No. 6, Rishabh Raj Astral, Road No. 3, IC Colony, Borivali West, Mumbai, Maharashtra 400103 |
| Phone | +91 93092 17938 |
| Hours | 11:00 AM – 12:00 AM, every day (verified); website reservation slots run 11:00 AM – 11:30 PM |
| Google feature ID | `0x3be7b160cfa611cf:0x5dd58c4fafd9123b` |
| Google CID / `ludocid` | `6761464689447211579` |
| Google rating snapshot | 4.8 from 6 reviews (snapshot only; not live) |
| Coordinates | 19.2470706, 72.84862284 |
| Official Instagram | [@thecoffeebean_borivali](https://www.instagram.com/thecoffeebean_borivali) |
| Verified posts / reels embedded | `DhSzOJ7h7DI`, `DgzAYrril5E`, `Dg93ewfh1a_` |
| Dietary note | Official account describes the café as fully vegetarian |
| Map listing | https://www.google.com/maps/place/The+Coffee+Bean/data=!4m2!3m1!1s0x0:0x5dd58c4fafd9123b |

### What is placeholder content, not verified

- **Menu items, descriptions, prices, variants and add-ons** — seeded as sample data and labelled *Sample / Placeholder* in the UI and database (`is_placeholder = true`).
- **Tax rate, service charge, invoice prefix, GSTIN** — billing configuration is seeded at 0% / 0% / `TCB` / empty until the owner sets real values in **Settings**.
- **Dining tables** — sample floor plan.
- **Inventory items** — seeded with `current_stock = 0`; no fake stock.
- **Gallery photos, hero and section photos** — AI-generated or Unsplash/Pexels stock placeholders stored locally in `public/images/`; labelled `is_placeholder = true` and in the UI. Replace them through **Gallery** and **Website content**.
- **Loading-screen video** — a free Pexels stock clip (Los Muertos Crew, video 7488728) trimmed to a 5-second, muted, 720×1280 MP4 in `public/videos/coffee-brew.mp4` with a local poster frame. The first-visit intro plays it for about 5 seconds with a Skip button, then removes itself. Replace the file to use café footage.
- **Opening hours JSON, About story, philosophy, coffee copy and testimonials** — editable copy seeded as placeholder; testimonials are explicitly labelled as sample and must be replaced with real guest quotes or removed.
- **No fabricated analytics** — dashboards and reports compute only from real database rows. Staff pages never use demo data. The public website falls back to `src/lib/demo-data.ts` **only** when Supabase env vars are absent, so the site can be previewed before connecting a database.

No awards, history, reviews or Instagram content were invented.

---

## 2. Tech stack

- **Next.js 16.5.3 (App Router)** with **React 19.3.1** and **TypeScript**
- **Tailwind CSS 4** utilities plus custom CSS variables (`src/app/globals.css`) for the editorial café identity
- **Meta Astryx 0.7.36** (`@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@stylexjs/stylex`) as the primary component system: Button, Dialog, TextInput, TextArea, DateInput, Selector, Switch, Toast/ToastViewport, Theme/LinkProvider. Brand theme: `src/theme/coffee-beans.ts` → generated `coffee-beans.css/js/d.ts`.
- **Hairline 0.5.1** (`@lucasmarkes/hairline/react`, MIT) for subtle interactive SVG visuals in the homepage/about sections and for empty states in staff modules. Figures use `intensity`, `theme`, accessible `label`, and CSS turns animation off under `prefers-reduced-motion`.
- **Supabase**: Auth, PostgreSQL (with Row Level Security), Realtime, Storage
- **Recharts 3.7** for dashboard and report charts
- **React Hook Form + Zod 4** for public forms and shared validation; Zod also validates every staff Server Action
- **Lucide React** icons
- **pg + @supabase/supabase-js** for maintenance scripts

### Theme rebuild

After editing `src/theme/coffee-beans.ts`:

```bash
node node_modules/@astryxdesign/cli/clients/cli/bin/astryx.mjs theme build src/theme/coffee-beans.ts
```

`astryx doctor --built src` passes with no failures (one expected style-purity warning because the public brand pages and dense staff tables use custom semantic HTML/CSS classes alongside Astryx controls).

### "Niles" verification

"Niles" was checked against the public web. The plausible match is **Nile Auth / Nile Database** (`@niledatabase/react`, B2B multi-tenant auth built on Nile Postgres). It is a competing auth and database control plane:

- It would duplicate Supabase Auth, profiles, sessions and RLS-style tenant isolation for no gain in this single-café architecture.
- It is not installed. Supabase Auth + Postgres RLS remains the single source of identity and authorisation.
- If the café later chooses Nile Auth as an explicit architectural decision, the migration path is: replace `src/lib/auth.ts`, `src/app/actions/auth.ts` and `src/proxy.ts`, then port the `auth.uid()` helpers in the SQL migrations. No other library was installed to "satisfy" the name.

---

## 3. Feature summary

### Public website

- Editorial homepage: hero, about, featured coffee, featured food, popular menu, gallery preview, official Instagram embeds, testimonials, location, footer
- About page with brand story and Hairline visuals
- Dynamic Menu from Supabase: category filters, search, featured filter, product detail modal with variants/add-ons; owner edits publish automatically
- Online ordering: quick add from any menu card, product modal with size/add-ons and quantity, cart drawer with increase/decrease/remove, cart button with live item count in the navigation, cart saved in the browser between visits
- Customer accounts: `/login` with email + password (sign up / log in) or **Continue with Google**. New customers are saved in `customer_profiles` (never as staff). The navigation shows Log in or the customer's account menu (sign out).
- `/checkout`: takeaway or delivery, name and phone, delivery address and order notes, live subtotal/tax/total, order confirmation with the order number. **Login is required before an order is placed**: clicking Place order while logged out opens a “Login before you continue” popup with Log in / Create account buttons, and the server action + `create_online_order` also reject anyone who is not logged in. Each online order stores `orders.user_id`.
- Online orders are created through the `create_online_order` database function (prices, tax and totals are recalculated on the server; anon cannot read orders) and arrive live in the staff panel: **Owner/Manager/Cashier → Orders** (marked “Online”), the Kitchen display (chip shows “Online · paid” or “Online · unpaid”) and the cashier POS (unpaid online orders can be settled at the counter)
- Payments: Razorpay Checkout (UPI, cards, netbanking) when `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set, with server-side signature check and a webhook backup at `/api/payments/razorpay/webhook`. Without keys, the order is sent to the café as **pay at the counter** (cash/UPI/card), and the cashier settles it like any other bill
- Gallery with category filters, edge-to-edge editorial grid and lightbox for images/videos
- Reservations form (requests stay **pending** until a manager/owner reviews them)
- Contact page: verified address, phone, hours, Maps embed and directions, Instagram, contact form
- SEO: metadata, canonical URLs, Open Graph, sitemap, robots, Restaurant JSON-LD using verified data only, local image optimisation, lazy loading

### Staff roles and required URLs

| Role | Home | Allowed sections |
| --- | --- | --- |
| Owner | `/owner/dashboard` | Dashboard, Orders, POS, Kitchen, Tables, Menu, Inventory, Expenses, Staff, Attendance, Reservations, Messages, Reports, Gallery, Website content, Settings, Audit logs |
| Manager | `/manager/dashboard` | Dashboard, Orders, Tables, Menu, Inventory, Expenses, Attendance, Reservations, Messages, Reports |
| Cashier | `/cashier/pos` | New order / POS, Bills & history, My attendance |
| Waiter | `/waiter/orders` | Tables & orders (mobile-first), My attendance |
| Kitchen | `/kitchen/display` | Kitchen display (dark, tablet-first) |

- No public staff registration. Accounts exist only through the owner **Staff** screen or `scripts/create-owner.mjs`.
- Roles live in the protected `profiles` table. The Auth insert trigger always creates a safe inactive waiter row first; owner-only server code (`inviteStaffAction` / `scripts/create-owner.mjs`, using the service-role key) then sets the real role and active flag after Auth has attached the admin app metadata. A user can never change their own role, active flag or branch — enforced by the `guard_profile_update` trigger, RLS and server checks.
- `/staff/login` redirects an already signed-in employee to their role home. After sign-in the employee is redirected to the correct dashboard.
- Visiting another role's URL redirects to your own home; visiting a section not on your role's allow-list returns 404. Unauthenticated staff routes are blocked by `src/proxy.ts` (Next.js 16 proxy) and checked again in `requireStaff()`.
- Deactivating an employee bans Auth sign-in and blocks RLS access immediately (`profiles.active = false`).

### Workflow

`Waiter/POS creates order` → `Kitchen sees NEW` → `Accepted` → `Preparing` → `Ready` (waiter gets a Realtime notification) → `Cashier opens the unpaid order` → `Collect payment (Cash / UPI / Card + optional discount)` → `settle_order()` transaction records payment, assigns invoice number, marks order completed, deducts linked inventory and releases the table → receipt → dashboard/report totals update from real rows.

### Database-driven modules

- **POS**: dine-in/takeaway/delivery, available-table picker, category/search product grid, variants/add-ons/special instructions, qty editing, discounts, open orders, payment methods, transaction reference (never card numbers), bill preview, printable receipt, bill history.
- **Orders**: filter by status/type/payment + search, order detail, status advance, settle bill, receipt, CSV export.
- **Kitchen display**: live columns NEW / ACCEPTED / PREPARING / READY, elapsed timers, large touch targets, special instructions highlighted, realtime new-ticket toast, "Mark ready" notifies waiters.
- **Waiter**: mobile-first tables grid, available table selection, menu browsing with variants/add-ons, cart with large bottom bar, send to kitchen, track live kitchen progress, notification banner, request billing, cancel own new order, self attendance and leave requests.
- **Tables**: CRUD + status; occupied/available driven by orders.
- **Menu**: categories + items CRUD, variants/add-ons editor, availability/featured toggles, placeholder flag, inventory link (stock deducted per unit on settlement).
- **Inventory**: items, units, low-stock thresholds, alerts, additions/deductions/waste via `restock_inventory()` RPC, history including automatic order deductions.
- **Expenses**: categories, amounts, dates, description, recorder, optional private receipt upload (Supabase Storage `receipts` bucket, signed URLs), CSV export; only owner can delete.
- **Staff**: owner-only create employee accounts (Supabase Admin API server-side), role change, activate/deactivate, copyable login details; invite flow = create account with temporary password, share privately, employee signs in at `/staff/login`.
- **Attendance**: self check-in/check-out, working hours, history, leave requests, approve/reject for owner/manager.
- **Reservations**: pending/approve/reject/cancel, owner-only delete; realtime.
- **Messages**: website contact inbox, read/unread, owner-only delete.
- **Reports**: date range, daily/weekly/monthly/yearly grouping, Recharts charts (sales + order volume, category-wise, top products, payment mix, expenses by category), summary cards, product search, CSV exports for orders/products/expenses. Real data only; up to 1,000 rows per source over the last 365 days.
- **Gallery management**: upload photos/videos directly browser → Storage (50 MB limit), external URL, categories, captions, featured/published/placeholder switches, delete (also removes uploaded objects), reorder.
- **Website content**: hero, about/story, Instagram URL + embeds (validated to official Instagram post/reel URLs, max 3), testimonials editor.
- **Settings**: verified identity fields, tax %, service charge %, invoice prefix, GSTIN; billing values apply immediately to new orders/settlements.
- **Audit logs**: owner-only view of sensitive admin operations.

---

## 4. Database architecture

Migrations live in `supabase/migrations/` and are applied in filename order:

| Migration | Contents |
| --- | --- |
| `20261228000100_schema.sql` | 21+ core tables: `branches`, `profiles`, `cafe_settings`, `menu_categories`, `menu_items`, `menu_variants`, `menu_addons`, `dining_tables`, `orders`, `order_items`, `order_status_history`, `payments`, `expense_categories`, `expenses`, `employees`, `attendance`, `leave_requests`, `reservations`, `inventory_items`, `inventory_movements`, `gallery_media`, `website_content`, `audit_logs`, `notifications`, `contact_messages`. UUID PKs, FKs, unique constraints, checks, indexes, timestamps, branch-aware (`branch_id`) for future multi-branch growth. |
| `20261228000200_functions_triggers.sql` | Auth helpers (`is_owner`, `is_ops`, `is_money_role`, etc.), `handle_new_user` provisioning trigger, `guard_profile_update`, `guard_order_update`, `guard_inventory_update`, `updated_at` triggers, and transactional `SECURITY DEFINER` RPCs: `create_order`, `advance_order_status`, `settle_order`, `restock_inventory`. |
| `20261228000300_rls.sql` | Row Level Security enabled on every table with public-read / public-insert and role-scoped policies. |
| `20261228000400_seed.sql` | Single café branch, settings, placeholder menu/categories, tables, expense categories, inventory (0 stock), gallery metadata, website content and testimonials, all labelled as placeholder where applicable. |
| `20261228000500_storage_realtime.sql` | Storage buckets `gallery` (public read, owner write, 50 MB) and `receipts` (private, owner/manager), object policies, Realtime publication for orders/items/notifications/reservations/tables/inventory and replica identity. |
| `20261228000600_request_billing.sql` | `request_billing(order_id)` RPC: waiter asks cashier/manager/owner to bill a table via notifications + audit log. |

Key security properties:

- `settle_order()` runs as one transaction: payment insert, invoice number from a sequence, order update, inventory deduction linked through `menu_items.inventory_item_id`, stock movement rows, table release when no other unpaid active order exists, waiter settlement notification, audit log.
- `create_order()` re-reads menu prices, variants and add-ons server-side (client prices are never trusted), enforces table availability, blocks waiter discounts, computes subtotal, discount, service charge, tax and total from `cafe_settings`.
- RLS blocks direct order status updates by non-ops roles (`guard_order_update`); waiter/kitchen/cashier use the RPCs with their own restrictions. Only owner/manager can edit orders directly.
- `restock_inventory()` is the only path that changes `current_stock` (plus settlement), preventing silent stock edits.
- The Supabase service-role key is used **only** in `scripts/create-owner.mjs`, `scripts/backup-data.mjs` and in `src/app/actions/staff.ts` after an owner check. It is never imported by a Client Component.

### Encryption, access control and data protection

- **In transit:** Browser, Auth, database, Realtime and Storage traffic goes over HTTPS/TLS on a deployed site. `next.config.ts` sets HSTS in addition to the other security headers. Local `http://localhost` is not encrypted.
- **At rest:** Supabase encrypts the Postgres database and Storage at rest. Supabase Auth hashes passwords; the app never stores plaintext passwords and never stores card numbers. UPI/card references are short staff-entered references only.
- **Access control:** RLS is enabled on every public table (25 of 25 verified on the hosted project). Anonymous users can read only public menu/settings/gallery/website data and can insert contact/reservation requests. Every staff page is gated by the proxy, server checks and database policies. Public sign-ups are disabled and passwords must be at least 10 characters.
- **Backups are not automatic on every plan.** The hosted project currently reports `pitr_enabled: false` and an empty backup list. For real protection, enable **Point-in-Time Recovery** or scheduled backups in Supabase Dashboard → Database → Backups (a paid feature on Supabase), and keep off-site copies.
- **Logical backup script:** `npm run db:backup` exports all 25 public tables to `backups/tcb-backup-<timestamp>.json`. Run it regularly and copy the file off-site; `backups/` is gitignored. Auth users are managed by Supabase Auth and are not in the JSON file. Schema is in `supabase/migrations/` in Git.
- **Restore plan:** keep migrations in Git, restore from a Supabase backup/PITR first, and test a restore in a staging project before relying on it. No system can guarantee zero data loss; Supabase and the site owner share this responsibility.

---

## 5. Local setup

### Prerequisites

- Node.js ≥ 22.13 (built with Node 26)
- A Supabase project (hosted free tier is sufficient). Docker is *not* required for this workflow.

### Steps

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a Supabase project at https://supabase.com and open **Project Settings → API** to copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` public key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` secret key → `SUPABASE_SERVICE_ROLE_KEY` (server only)

3. Copy the environment example and fill it in:

   ```bash
   cp .env.example .env.local
   ```

4. Apply the database migrations. Either:
   - **SQL editor (simplest, no CLI):** open Supabase → SQL Editor and run each file in `supabase/migrations/` in filename order, **or**
   - **Supabase CLI:** link the project and push:

     ```bash
     npx supabase link --project-ref <your-project-ref>
     npx supabase db push
     ```

   The seed migration inserts the placeholder café data. Re-running migrations on an existing project is not required.

5. In Supabase **Authentication → Sign In / Providers → Email**, disable **Allow new users to sign up** and set the minimum password length to **10**. The app has no public staff registration. On this project these settings are already applied (`disable_signup: true`, `password_min_length: 10`; a direct sign-up request returns `422 signup_disabled`). Keep email/password enabled for staff sign-in.

6. Provision the owner account (uses the service-role key locally):

   ```bash
   npm run create-owner -- --email owner@example.com --password "a-long-unique-password" --name "Owner Name"
   ```

   Re-running with the same email promotes/updates that user to an active owner. The script writes an audit log row (`owner.provisioned` / `owner.promoted`).

7. Start the site:

   ```bash
   npm run dev
   ```

   - Public website: http://localhost:3000
   - Staff login: http://localhost:3000/staff/login

8. Sign in as the owner and open **Staff** to create your manager, cashier, waiter and kitchen accounts. Open **Settings** to set the real tax %, service charge and invoice prefix, and **Menu / Gallery / Website content** to replace placeholder content with the café's verified material.

### Running without Supabase

With no `.env.local`, the public website renders from `src/lib/demo-data.ts` placeholders and shows clear notices on forms. Staff login shows a configuration warning and cannot sign in. No staff analytics are fabricated.

---

## 6. Employee invitation process

There is no public registration and no self-selected role.

1. **Owner** signs in → **Staff** → **Create employee account**.
2. Enter full name, work email, optional phone, role (owner / manager / cashier / waiter / kitchen) and a temporary password of at least 10 characters (a generator is provided).
3. The server action (`inviteStaffAction`) checks that the caller is an owner and active, then uses the server-only service-role client to call `auth.admin.createUser` with `app_metadata: {role, active: true, provisioned: true}`. Auth runs the `on_auth_user_created` trigger before it saves app metadata, so the trigger creates a safe inactive waiter `profiles` row and an `employees` row; the action then updates the profile with the chosen role, name, phone and active flag, and sets the employee designation/status.
4. The UI shows the login URL, email and temporary password once, with a **Copy login details** button. Share them privately.
5. The employee signs in at `/staff/login` and lands on their role dashboard. Ask them to change the password from Supabase Auth (or the owner can reset it via Supabase dashboard) — password-reset UI is intentionally not exposed publicly.
6. To remove access, the owner uses **Deactivate** on the Staff screen: Auth sign-in is banned, `profiles.active = false`, and RLS immediately denies all staff access. Roles can be changed from the role selector; owners cannot change their own role or deactivate themselves.

Schema note: `inviteStaffAction` expects `SUPABASE_SERVICE_ROLE_KEY`. If it is missing, the action returns an explicit error asking you to add it.

---

## 7. Owner account provisioning

- Preferred: `npm run create-owner -- --email ... --password ... --name ...` (see above).
- Alternative: create the user in Supabase Dashboard → Authentication → Users, then run `create-owner` with the same email to promote the user and sync the profile. Or run the same Supabase Admin API call from your own secure environment.
- Do **not** insert staff rows with the anon key; RLS and the profile guard prevent self-escalation.

Environment variables used by the script (`.env.local`):

```
NEXT_PUBLIC_SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
# optional instead of CLI flags:
OWNER_EMAIL=...
OWNER_PASSWORD=...
OWNER_NAME=...
```

---

## 8. Testing and verification

```bash
npm run typecheck    # tsc --noEmit
npm run lint         # eslint .
npm run build        # production build
npm run db:test-rls  # live RLS tests against your Supabase project
```

### RLS test script

`scripts/test-rls.mjs` creates two temporary Auth users (owner + waiter) with random passwords, signs them in through the real Auth API and asserts via PostgREST that:

- anon can read public menu/settings/gallery/website tables and cannot read orders, profiles, employees, expenses, payments, reservations, messages, audit logs or notifications;
- a waiter sees only their own profile, cannot read expenses/payments/audit logs, cannot escalate their own role, cannot edit another profile, cannot create menu items, cannot settle bills, cannot adjust stock and cannot update café settings;
- an owner can read audit logs and profiles, cannot change their own role, and can change another employee's role;
- all temporary users and probe rows are removed in a `finally` block.

The script was run against the hosted project and printed `39 passed, 0 failed` — `All RLS checks passed`.

### What has been verified

- `npm run typecheck` — passed
- `npm run lint` — passed (0 errors)
- `npm run build` — passed (Next.js 16.5.3 production build; all routes compiled)
- `astryx doctor --built src` — 15 pass, 1 expected style-purity warning, 0 failures
- Hosted Supabase project (`mlabspsflqilnqhqvmeu`): all 6 migrations applied; 25 public tables have RLS enabled; seeded settings, 8 categories, 15 menu items, 10 tables, 12 inventory items, gallery and website content are present
- `npm run db:test-rls` — 39 passed, 0 failed on the hosted project
- Live workflow test with real Auth users and RPCs — 19 passed, 0 failed: owner restock → waiter creates dine-in order → kitchen advances `new → accepted → preparing → ready` → waiter gets READY notification → waiter requests billing → owner gets billing notification → owner settles by UPI → payment and invoice persist → linked stock is deducted → table is released → status history and audit logs are complete; test rows were cleaned up
- Browser test against the production server: public pages returned 200; an unauthenticated `/owner/dashboard` redirected to `/staff/login`; owner sign-in redirected to `/owner/dashboard` and loaded live figures from Supabase; the owner created a waiter from **Staff**, and the waiter profile was active with the correct role and wrote an audit log
- Auth: public customer sign-ups are enabled (instant confirmation, no email needed) and create only a `customer_profiles` row; staff accounts are still created only by the owner and live in `profiles`/`employees` (public sign-up never grants staff access)
- Storage test: owner uploaded to `gallery`, public URL returned 200, anon upload was blocked by RLS, owner delete worked; owner uploaded a private PDF to `receipts`, signed URL returned 200, anon signing was blocked, owner delete worked; test objects were removed
- Realtime test: an authenticated owner channel reached `SUBSCRIBED` and received a live `notifications` INSERT event; the test row was removed
- Backup test: `npm run db:backup` exported all 25 public tables; the test export was removed
- Online ordering test: `create_online_order` rejected an empty cart, created a takeaway order with server-side pricing (₹230 × 2 + 5% tax = ₹483), stored `channel = 'online'`, wrote staff notifications, and anon `select` on `orders` returned no rows (RLS)
- Public checkout browser test against the production build: quick add → cart count 1 → quantity increased to 2 → `/checkout` showed ₹360 + ₹18 tax = ₹378 → placed order `ORD-261229-0003` → confirmation screen shown → the order appeared in **Owner → Orders** as “Online · Test Customer · Delivery” with address, items and the settle-bill form. Test orders were removed afterwards

### What has not been verified here

- Browser-to-browser Realtime UI refresh in two tabs (Realtime delivery to an authenticated client and the UI hook exist and were tested separately)
- Every button and screen in all 17 staff modules; the main workflow, owner dashboard, Staff invite and Settings password rule were tested
- Reports charts with populated sales data, CSV download, and expense/attendance/reservation validation on every edge case
- Reports charts with populated sales data, CSV download, and expense/attendance/reservation validation on every edge case
- Live Razorpay payment with real keys (the checkout, signature check and webhook are implemented and type-checked, but no Razorpay account keys were available here; without keys the site uses “pay at the counter”)
- No card data touches this app: Razorpay hosts the payment window
- A production deployment on Vercel and a restore from backup

---

## 9. Deployment

### Vercel (recommended)

1. The repository is pushed to GitHub: `https://github.com/AayushShah2007/Cafe_The-coffee-Beans` (branch `main`).
2. In Vercel, **Add New → Project** and import the repository. Framework preset: Next.js. Build command `npm run build`, install `npm install`.
3. Add environment variables in Vercel → Project → Settings → Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (Production + Preview; server-only)
   - `NEXT_PUBLIC_SITE_URL=https://your-domain.example` (your final HTTPS URL)
   - Optional for online payments: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (see `.env.example`; add the webhook URL `https://your-domain.example/api/payments/razorpay/webhook` in the Razorpay dashboard with the `payment.captured` event)
4. Deploy. Vercel runs the Next.js 16 proxy (`src/proxy.ts`) for session refresh and route gating.
5. In Supabase → Authentication → URL Configuration, set the Site URL to your deployment URL and add `https://<your-domain>/auth/callback` to the Redirect URLs (plus `http://localhost:3000/auth/callback` for local tests).
6. Google sign-in: in Google Cloud Console create an OAuth client (Web application) with Authorised redirect URI `https://mlabspsflqilnqhqvmeu.supabase.co/auth/v1/callback`, then paste the Client ID and Client Secret in Supabase → Authentication → Providers → Google and enable it. The “Continue with Google” button on `/login` then works; until then, email + password works.
7. Provision the production owner once from your machine with `.env.local` pointing at the same Supabase project: `npm run create-owner -- --email ... --password ... --name ...`.
8. Smoke-check: `/`, `/menu`, `/gallery`, `/staff/login`; sign in with each role; confirm Realtime works on orders/kitchen; upload one gallery image; settle a test order and check Reports.

Notes:

- `next/font/google` downloads Space Grotesk and DM Sans at build time; external Instagram embeds (official `instagram.com/p|reel` iframes) load in the browser at runtime. Both need outbound network from the build/browser.
- No secrets are exposed to the browser: only `NEXT_PUBLIC_*` variables reach client bundles.
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`) are set in `next.config.ts`.

### Other Node hosts

Any host running Node ≥ 22.13 and `npm run build && npm run start` works. Put it behind HTTPS, set the same environment variables, and forward all routes to the Next.js server (the proxy handles cookies).

---

## 10. Project structure

```
src/
  app/
    (site)/                 public pages: home, about, menu, gallery, contact, reserve
    staff/login/            staff sign-in
    [role]/[section]/       dynamic, allow-listed staff workspace
    actions/                Server Actions (auth, orders, menu, tables, inventory,
                            expenses, staff, attendance, reservations/messages, settings, gallery, public)
    globals.css             public + staff design system / layout styles
    layout.tsx, providers.tsx, not-found.tsx, robots.ts, sitemap.ts
  components/
    public/                 nav, footer, menu browser/modal, gallery, forms, embeds, reveal
    staff/                  StaffShell, Dashboard, Orders, Pos, Kitchen, Waiter, Tables, Menu,
                            Inventory, Expenses, Staff, Attendance, Reservations, Messages,
                            Reports, Gallery, Website, Settings, Audit, LoginForm, Receipt, ui
  lib/
    constants.ts            verified business data, role homes/navigation, statuses
    types.ts, staff-types.ts, validation.ts, utils.ts
    auth.ts                 server session + role helpers
    data.ts, demo-data.ts   public loader + demo fallback only when Supabase is absent
    staff-data.ts           per-section RLS-respecting loader
    upload.ts               browser → Supabase Storage upload helper
    supabase/               config, browser client, server client, admin client
  theme/coffee-beans.*      Astryx brand theme source + generated outputs
  proxy.ts                  Next.js 16 session refresh + staff route gate
supabase/migrations/        schema, RPCs/triggers, RLS, seed, storage/realtime, request_billing
scripts/                    create-owner.mjs, test-rls.mjs
public/images/              local placeholder café photography + logo-mark.svg
public/videos/              loading-screen coffee video + poster (placeholder stock, replaceable)
```

---

## 11. Design notes

- **Identity**: charcoal `#191919` / `#373737`, accent orange `#E5A15B`, cream `#F2E9DB`, white, muted text `#77716B`; headings Space Grotesk, body DM Sans. Large editorial type, asymmetric public layouts, warm accents, restrained motion, minimal rounded cards and no glassmorphism overload.
- **Astryx**: every button, dialog, form field, selector, toast, switch and theme comes from Astryx; a custom `coffee-beans` theme extends the neutral theme with café tokens. Some dense staff tables and public editorial sections use semantic HTML plus the design tokens for precise layout; that is the reason for the single `astryx doctor` style-purity warning.
- **Hairline**: used selectively — homepage/about brand visuals and staff empty states (orders basket, inventory basket, search query, reservation drawer, KDS stack/relay/turntable/phosphor). Each figure has `label`, suitable `intensity`, light/dark theme, and the CSS reduced-motion rule disables transitions/animations.
- **Motion**: `Reveal` uses IntersectionObserver and starts visible when `prefers-reduced-motion: reduce`; Recharts animations are disabled.

---

## 12. Licence and credits

- Astryx Core, Neutral theme and CLI: Meta Astryx (check package licences in `node_modules/@astryxdesign/*`).
- Hairline: MIT, Lucas Markes — https://hairline.lucasmarkes.com
- Lucide icons: ISC.
- Placeholder photography: generated locally for this project or sourced from Unsplash/Pexels under their licences; credited in the seeded metadata/README of the owner dashboard workflow. Replace with the café's own authorised media before launch.
- All brand-specific facts above come from the supplied Google Maps listing and the café's official Instagram; unverified content is labelled placeholder.
