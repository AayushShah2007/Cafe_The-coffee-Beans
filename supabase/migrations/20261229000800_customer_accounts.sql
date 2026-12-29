-- ============================================================
-- CUSTOMER ACCOUNTS — public sign-up / login (email + Google),
-- saved customer details, and login-only online checkout.
-- Customers are stored in customer_profiles, never as staff.
-- ============================================================

-- ==== 1. customer_profiles table + RLS ====
create table if not exists public.customer_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_profiles_email_lowercase check (email = lower(email))
);

alter table public.customer_profiles enable row level security;

drop policy if exists customer_profiles_select_own on public.customer_profiles;
create policy customer_profiles_select_own on public.customer_profiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists customer_profiles_update_own on public.customer_profiles;
create policy customer_profiles_update_own on public.customer_profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop trigger if exists customer_profiles_updated_at on public.customer_profiles;
create trigger customer_profiles_updated_at
before update on public.customer_profiles
for each row execute function public.set_updated_at();

-- Save any auth users that already exist without a staff profile (earlier customer sign-ups).
insert into public.customer_profiles (id, full_name, email, phone)
select
  u.id,
  left(coalesce(
    nullif(u.raw_user_meta_data->>'full_name', ''),
    nullif(u.raw_user_meta_data->>'name', ''),
    nullif(u.raw_app_meta_data->>'full_name', ''),
    split_part(coalesce(u.email, 'customer'), '@', 1)
  ), 100),
  lower(coalesce(u.email, u.id::text || '@customer.local')),
  left(nullif(coalesce(u.raw_user_meta_data->>'phone', u.raw_app_meta_data->>'phone'), ''), 30)
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;

-- ==== 2. handle_new_user — customers vs provisioned staff ====
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role public.app_role := 'waiter';
  v_active boolean := false;
  v_name text;
  v_phone text;
  v_code text;
  v_provisioned boolean := false;
begin
  begin
    v_provisioned := coalesce((new.raw_app_meta_data->>'provisioned')::boolean, false);
  exception when others then
    v_provisioned := false;
  end;

  v_name := coalesce(
    nullif(new.raw_user_meta_data->>'full_name', ''),
    nullif(new.raw_user_meta_data->>'name', ''),
    nullif(new.raw_app_meta_data->>'full_name', ''),
    split_part(coalesce(new.email, 'customer'), '@', 1)
  );
  v_phone := coalesce(
    nullif(new.raw_user_meta_data->>'phone', ''),
    nullif(new.raw_app_meta_data->>'phone', '')
  );

  -- Public sign-ups (email/password or Google) are café customers.
  -- They are saved in customer_profiles only and get no staff access.
  if not v_provisioned then
    insert into public.customer_profiles (id, full_name, email, phone)
    values (
      new.id,
      left(v_name, 100),
      lower(coalesce(new.email, new.id::text || '@customer.local')),
      left(v_phone, 30)
    )
    on conflict (id) do nothing;
    return new;
  end if;

  -- Staff accounts are created only by the owner/service role with the
  -- 'provisioned' flag in raw_app_meta_data. Role comes from that metadata.
  begin
    if new.raw_app_meta_data ? 'role' and new.raw_app_meta_data->>'role' is not null then
      v_role := (new.raw_app_meta_data->>'role')::public.app_role;
    end if;
  exception when others then
    v_role := 'waiter';
  end;

  v_active := coalesce((new.raw_app_meta_data->>'active')::boolean, false) and v_provisioned;

  v_code := upper(left(v_role::text, 3)) || '-' || upper(substr(replace(new.id::text, '-', ''), 1, 6));

  insert into public.profiles (id, full_name, email, phone, role, active, branch_id)
  values (new.id, v_name, lower(coalesce(new.email, new.id::text || '@staff.local')), v_phone, v_role, v_active,
          '00000000-0000-4000-8000-000000000010')
  on conflict (id) do nothing;

  insert into public.employees (profile_id, employee_code, designation, status)
  values (new.id, v_code, initcap(v_role::text), case when v_active then 'active' else 'inactive' end)
  on conflict (profile_id) do nothing;

  return new;
end;
$$;

-- ==== 3. orders.user_id — every online order belongs to a customer account ====
alter table public.orders
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists orders_user_idx on public.orders (user_id) where user_id is not null;

-- ==== 4. create_online_order — login required, stores the customer id ====
create or replace function public.create_online_order(p_order jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_branch uuid := '00000000-0000-4000-8000-000000000010';
  v_type public.order_type;
  v_name text;
  v_phone text;
  v_profile_name text;
  v_profile_phone text;
  v_address text;
  v_notes text;
  v_it jsonb;
  v_menu public.menu_items%rowtype;
  v_variant public.menu_variants%rowtype;
  v_variant_id uuid;
  v_variant_name text;
  v_variant_delta numeric;
  v_addon public.menu_addons%rowtype;
  v_addon_id_text text;
  v_addons jsonb;
  v_addon_total numeric;
  v_qty integer;
  v_unit numeric;
  v_line numeric;
  v_subtotal numeric := 0;
  v_items jsonb := '[]'::jsonb;
  v_service numeric := 0;
  v_tax numeric := 0;
  v_total numeric := 0;
  v_tax_pct numeric := 0;
  v_service_pct numeric := 0;
  v_order_id uuid;
  v_order_number text;
  v_row jsonb;
  v_target record;
  v_body text;
begin
  if v_uid is null then
    raise exception 'Please log in or sign up before placing an order' using errcode = '42501';
  end if;

  if p_order is null or jsonb_typeof(p_order) <> 'object' then
    raise exception 'Invalid order';
  end if;

  begin
    v_type := (p_order->>'order_type')::public.order_type;
  exception when others then
    raise exception 'Choose takeaway or delivery';
  end;
  if v_type not in ('takeaway', 'delivery') then
    raise exception 'Online orders are takeaway or delivery only';
  end if;

  select nullif(coalesce(full_name, ''), ''), nullif(coalesce(phone, ''), '')
    into v_profile_name, v_profile_phone
    from public.customer_profiles where id = v_uid;

  v_name := left(btrim(coalesce(nullif(p_order->>'customer_name', ''), v_profile_name, '')), 100);
  if char_length(v_name) < 2 then
    raise exception 'Enter your name';
  end if;

  v_phone := left(btrim(coalesce(nullif(p_order->>'customer_phone', ''), v_profile_phone, '')), 20);
  if v_phone !~ '^[+]?[0-9][0-9 -]{7,18}$' then
    raise exception 'Enter a valid phone number';
  end if;

  v_address := nullif(left(btrim(coalesce(p_order->>'customer_address', '')), 400), '');
  if v_type = 'delivery' and (v_address is null or char_length(v_address) < 8) then
    raise exception 'Enter the delivery address';
  end if;
  if v_type = 'takeaway' then
    v_address := null;
  end if;

  v_notes := nullif(left(btrim(coalesce(p_order->>'notes', '')), 400), '');

  if jsonb_typeof(coalesce(p_order->'items', 'null'::jsonb)) is distinct from 'array'
     or jsonb_array_length(coalesce(p_order->'items', '[]'::jsonb)) = 0 then
    raise exception 'Add at least one item to the order';
  end if;
  if jsonb_array_length(p_order->'items') > 30 then
    raise exception 'This order has too many items. Please call the café.';
  end if;

  for v_it in select value from jsonb_array_elements(p_order->'items') loop
    v_qty := coalesce((v_it->>'quantity')::integer, 0);
    if v_qty < 1 or v_qty > 20 then
      raise exception 'Item quantity must be between 1 and 20';
    end if;

    begin
      select * into v_menu from public.menu_items
        where id = (v_it->>'menu_item_id')::uuid and branch_id = v_branch and is_available = true;
    exception when others then
      raise exception 'A selected menu item is unavailable or does not exist';
    end;
    if not found then
      raise exception 'A selected menu item is unavailable or does not exist';
    end if;

    v_variant_id := null;
    v_variant_name := null;
    v_variant_delta := 0;

    if nullif(v_it->>'variant_id', '') is not null then
      select * into v_variant from public.menu_variants
        where id = (v_it->>'variant_id')::uuid and menu_item_id = v_menu.id;
      if not found then
        raise exception 'A selected variant is not valid for %', v_menu.name;
      end if;
      v_variant_id := v_variant.id;
      v_variant_name := v_variant.name;
      v_variant_delta := v_variant.price_delta;
    else
      select * into v_variant from public.menu_variants
        where menu_item_id = v_menu.id and is_default = true limit 1;
      if found then
        v_variant_id := v_variant.id;
        v_variant_name := v_variant.name;
        v_variant_delta := v_variant.price_delta;
      end if;
    end if;

    v_addons := '[]'::jsonb;
    v_addon_total := 0;
    if v_it ? 'addon_ids' and jsonb_typeof(v_it->'addon_ids') = 'array' then
      for v_addon_id_text in select jsonb_array_elements_text(v_it->'addon_ids') loop
        select * into v_addon from public.menu_addons
          where id = v_addon_id_text::uuid and menu_item_id = v_menu.id and is_active = true;
        if not found then
          raise exception 'A selected add-on is not valid for %', v_menu.name;
        end if;
        v_addons := v_addons || jsonb_build_object('id', v_addon.id, 'name', v_addon.name, 'price', v_addon.price);
        v_addon_total := v_addon_total + v_addon.price;
      end loop;
    end if;

    v_unit := round(v_menu.price + v_variant_delta, 2);
    v_line := round((v_unit + v_addon_total) * v_qty, 2);
    v_subtotal := v_subtotal + v_line;

    v_items := v_items || jsonb_build_object(
      'menu_item_id', v_menu.id,
      'item_name', v_menu.name,
      'variant_id', v_variant_id,
      'variant_name', v_variant_name,
      'unit_price', v_unit,
      'quantity', v_qty,
      'addons', v_addons,
      'special_instructions', nullif(left(coalesce(v_it->>'special_instructions', ''), 300), ''),
      'line_total', v_line
    );
  end loop;

  select coalesce(tax_percent, 0), coalesce(service_charge_percent, 0)
    into v_tax_pct, v_service_pct
    from public.cafe_settings where branch_id = v_branch limit 1;
  v_tax_pct := coalesce(v_tax_pct, 0);
  v_service_pct := coalesce(v_service_pct, 0);

  v_service := round(v_subtotal * v_service_pct / 100.0, 2);
  v_tax := round((v_subtotal + v_service) * v_tax_pct / 100.0, 2);
  v_total := round(v_subtotal + v_service + v_tax, 2);

  v_order_number := 'ORD-' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-'
                    || lpad(nextval('public.order_number_seq')::text, 4, '0');

  perform set_config('app.rpc', 'on', true);

  insert into public.orders (
    branch_id, order_number, order_type, table_id, status, payment_status, channel, user_id,
    customer_name, customer_phone, customer_address, notes,
    subtotal, tax_percent, tax_amount, service_charge, total
  ) values (
    v_branch, v_order_number, v_type, null, 'new', 'unpaid', 'online', v_uid,
    v_name, v_phone, v_address, v_notes,
    v_subtotal, v_tax_pct, v_tax, v_service, v_total
  ) returning id into v_order_id;

  for v_row in select value from jsonb_array_elements(v_items) loop
    insert into public.order_items (
      order_id, menu_item_id, item_name, variant_id, variant_name, unit_price,
      quantity, addons, special_instructions, line_total
    ) values (
      v_order_id,
      (v_row->>'menu_item_id')::uuid,
      v_row->>'item_name',
      nullif(v_row->>'variant_id', '')::uuid,
      nullif(v_row->>'variant_name', ''),
      (v_row->>'unit_price')::numeric,
      (v_row->>'quantity')::integer,
      coalesce(v_row->'addons', '[]'::jsonb),
      nullif(v_row->>'special_instructions', ''),
      (v_row->>'line_total')::numeric
    );
  end loop;

  insert into public.order_status_history (order_id, status, changed_by, note)
  values (v_order_id, 'new', null, 'Online order placed');

  insert into public.audit_logs (branch_id, actor_id, action, entity_type, entity_id, details)
  values (v_branch, null, 'order.online_placed', 'order', v_order_id,
          jsonb_build_object('order_number', v_order_number, 'total', v_total, 'type', v_type, 'user_id', v_uid));

  -- Ping the staff who take online orders.
  v_body := 'Order ' || v_order_number || ' · ' || initcap(v_type::text) || ' · ₹'
            || to_char(v_total, 'FM999999990.00') || ' · ' || v_name;
  for v_target in
    select id from public.profiles
    where branch_id = v_branch and active = true and role in ('owner', 'manager', 'cashier')
  loop
    insert into public.notifications (branch_id, user_id, title, body, type, order_id)
    values (v_branch, v_target.id, 'New online order', v_body, 'online', v_order_id);
  end loop;

  return jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_number,
    'order_type', v_type,
    'subtotal', v_subtotal,
    'service_charge', v_service,
    'tax_amount', v_tax,
    'tax_percent', v_tax_pct,
    'total', v_total,
    'status', 'new',
    'payment_status', 'unpaid'
  );
end;
$$;

revoke all on function public.create_online_order(jsonb) from public;
revoke all on function public.create_online_order(jsonb) from anon;
grant execute on function public.create_online_order(jsonb) to authenticated;
