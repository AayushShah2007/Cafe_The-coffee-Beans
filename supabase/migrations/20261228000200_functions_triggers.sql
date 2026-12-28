-- THE COFFEE BEAN — helper functions, guards, workflow RPCs and triggers

-- ============================================================
-- Generic helpers
-- ============================================================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ============================================================
-- Authorization helpers (SECURITY DEFINER avoids RLS recursion)
-- ============================================================
create or replace function public.current_app_role()
returns public.app_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active = true;
$$;

create or replace function public.current_branch_id()
returns uuid
language sql stable security definer set search_path = public as $$
  select branch_id from public.profiles where id = auth.uid() and active = true;
$$;

create or replace function public.current_employee_id()
returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.employees where profile_id = auth.uid();
$$;

create or replace function public.is_active_staff()
returns boolean
language sql stable security definer set search_path = public as $$
  select public.current_app_role() is not null;
$$;

create or replace function public.is_owner()
returns boolean
language sql stable security definer set search_path = public as $$
  select public.current_app_role() = 'owner';
$$;

create or replace function public.is_ops()
returns boolean
language sql stable security definer set search_path = public as $$
  select public.current_app_role() in ('owner', 'manager');
$$;

create or replace function public.is_money_role()
returns boolean
language sql stable security definer set search_path = public as $$
  select public.current_app_role() in ('owner', 'manager', 'cashier');
$$;

grant execute on function public.current_app_role() to authenticated, anon;
grant execute on function public.current_branch_id() to authenticated, anon;
grant execute on function public.current_employee_id() to authenticated;
grant execute on function public.is_active_staff() to authenticated, anon;
grant execute on function public.is_owner() to authenticated, anon;
grant execute on function public.is_ops() to authenticated, anon;
grant execute on function public.is_money_role() to authenticated, anon;

-- ============================================================
-- New auth user -> profile + employee record
-- Role comes ONLY from admin-controlled raw_app_meta_data.
-- Public self-sign-ups stay inactive.
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role public.app_role := 'waiter';
  v_active boolean := false;
  v_name text;
  v_phone text;
  v_code text;
begin
  begin
    if new.raw_app_meta_data ? 'role' and new.raw_app_meta_data->>'role' is not null then
      v_role := (new.raw_app_meta_data->>'role')::public.app_role;
    end if;
  exception when others then
    v_role := 'waiter';
  end;

  v_active := coalesce((new.raw_app_meta_data->>'active')::boolean, false)
              and coalesce((new.raw_app_meta_data->>'provisioned')::boolean, false);

  v_name := coalesce(nullif(new.raw_app_meta_data->>'full_name', ''), split_part(coalesce(new.email, 'staff'), '@', 1));
  v_phone := nullif(new.raw_app_meta_data->>'phone', '');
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ============================================================
-- Guard: no role self-escalation, no unauthorised profile edits
-- ============================================================
create or replace function public.guard_profile_update()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- SQL editor / service role / migrations: auth.uid() is null.
  if auth.uid() is null then
    return new;
  end if;

  -- Nobody can change their own role, active flag or branch.
  if old.id = auth.uid() then
    if new.role is distinct from old.role then
      raise exception 'You cannot change your own role';
    end if;
    if new.active is distinct from old.active or new.branch_id is distinct from old.branch_id then
      raise exception 'You cannot change your own account status or branch';
    end if;
  end if;

  if not public.is_owner() then
    if new.role is distinct from old.role
       or new.active is distinct from old.active
       or new.branch_id is distinct from old.branch_id
       or new.email is distinct from old.email then
      raise exception 'Only the owner can change role, status, branch or email';
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_profiles_guard
before update on public.profiles
for each row execute function public.guard_profile_update();

-- ============================================================
-- Guard: orders can only be updated through workflow RPCs
-- ============================================================
create or replace function public.guard_order_update()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or current_setting('app.rpc', true) = 'on' or public.is_ops() then
    return new;
  end if;
  raise exception 'Order updates must use the order workflow functions';
end;
$$;

create trigger trg_orders_guard
before update on public.orders
for each row execute function public.guard_order_update();

-- ============================================================
-- Guard: stock changes only through restock_inventory / settlement
-- ============================================================
create or replace function public.guard_inventory_update()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or current_setting('app.rpc', true) = 'on' then
    return new;
  end if;
  if new.current_stock is distinct from old.current_stock then
    raise exception 'Stock changes must use restock_inventory()';
  end if;
  return new;
end;
$$;

create trigger trg_inventory_guard
before update on public.inventory_items
for each row execute function public.guard_inventory_update();

-- ============================================================
-- updated_at triggers
-- ============================================================
do $$
declare
  t text;
begin
  foreach t in array array[
    'branches', 'profiles', 'employees', 'cafe_settings', 'inventory_items',
    'menu_categories', 'menu_items', 'dining_tables', 'orders', 'expenses',
    'gallery_media', 'website_content'
  ] loop
    execute format('drop trigger if exists trg_%s_updated on public.%I', t, t);
    execute format('create trigger trg_%s_updated before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end;
$$;

-- ============================================================
-- create_order(p_order jsonb) — atomic order + items + history
-- Roles: owner, manager, cashier, waiter
-- ============================================================
create or replace function public.create_order(p_order jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_role public.app_role := public.current_app_role();
  v_branch uuid := coalesce(public.current_branch_id(), '00000000-0000-4000-8000-000000000010');
  v_type public.order_type;
  v_table uuid;
  v_table_row public.dining_tables%rowtype;
  v_waiter uuid := null;
  v_dtype text;
  v_dval numeric := 0;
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
  v_discount_amount numeric := 0;
  v_service numeric := 0;
  v_tax numeric := 0;
  v_total numeric := 0;
  v_tax_pct numeric := 0;
  v_service_pct numeric := 0;
  v_order_id uuid;
  v_order_number text;
  v_row jsonb;
begin
  if v_uid is null or v_role is null or v_role not in ('owner', 'manager', 'cashier', 'waiter') then
    raise exception 'Not authorised to create orders' using errcode = '42501';
  end if;

  if p_order is null or jsonb_typeof(p_order) <> 'object' then
    raise exception 'Invalid order payload';
  end if;

  begin
    v_type := (p_order->>'order_type')::public.order_type;
  exception when others then
    raise exception 'Invalid order type';
  end;
  if v_type is null then
    raise exception 'Order type is required';
  end if;

  if p_order ? 'table_id' and nullif(p_order->>'table_id', '') is not null then
    begin
      v_table := (p_order->>'table_id')::uuid;
    exception when others then
      raise exception 'Invalid table';
    end;
  end if;

  if v_type = 'dine_in' then
    if v_table is null then
      raise exception 'Choose a table for a dine-in order';
    end if;
    select * into v_table_row from public.dining_tables
      where id = v_table and branch_id = v_branch for update;
    if not found then
      raise exception 'Table not found';
    end if;
    if v_table_row.status = 'inactive' then
      raise exception 'Table % is inactive', v_table_row.label;
    end if;
    if v_table_row.status = 'occupied' then
      raise exception 'Table % is already occupied', v_table_row.label;
    end if;
  else
    v_table := null;
  end if;

  if v_role = 'waiter' then
    v_waiter := v_uid;
  end if;

  if v_role in ('owner', 'manager', 'cashier') then
    v_dtype := nullif(p_order->>'discount_type', '');
    if v_dtype is not null and v_dtype not in ('percent', 'fixed') then
      raise exception 'Invalid discount type';
    end if;
    v_dval := greatest(0, coalesce((p_order->>'discount_value')::numeric, 0));
    if v_dtype = 'percent' then
      v_dval := least(v_dval, 100);
    end if;
  end if;

  if jsonb_typeof(coalesce(p_order->'items', 'null'::jsonb)) is distinct from 'array'
     or jsonb_array_length(coalesce(p_order->'items', '[]'::jsonb)) = 0 then
    raise exception 'Add at least one item to the order';
  end if;

  for v_it in select value from jsonb_array_elements(p_order->'items') loop
    v_qty := coalesce((v_it->>'quantity')::integer, 0);
    if v_qty < 1 or v_qty > 50 then
      raise exception 'Item quantity must be between 1 and 50';
    end if;

    select * into v_menu from public.menu_items
      where id = (v_it->>'menu_item_id')::uuid and branch_id = v_branch and is_available = true;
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

  if v_dtype = 'percent' then
    v_discount_amount := round(v_subtotal * v_dval / 100.0, 2);
  elsif v_dtype = 'fixed' then
    v_discount_amount := least(v_subtotal, v_dval);
  else
    v_discount_amount := 0;
  end if;
  v_discount_amount := least(v_subtotal, greatest(0, v_discount_amount));

  select coalesce(tax_percent, 0), coalesce(service_charge_percent, 0)
    into v_tax_pct, v_service_pct
    from public.cafe_settings where branch_id = v_branch limit 1;

  v_tax_pct := coalesce(v_tax_pct, 0);
  v_service_pct := coalesce(v_service_pct, 0);
  v_service := round(greatest(0, v_subtotal - v_discount_amount) * v_service_pct / 100.0, 2);
  v_tax := round((greatest(0, v_subtotal - v_discount_amount) + v_service) * v_tax_pct / 100.0, 2);
  v_total := round(greatest(0, v_subtotal - v_discount_amount) + v_service + v_tax, 2);

  v_order_number := 'ORD-' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-'
                    || lpad(nextval('public.order_number_seq')::text, 4, '0');

  perform set_config('app.rpc', 'on', true);

  insert into public.orders (
    branch_id, order_number, order_type, table_id, status, payment_status, waiter_id,
    customer_name, customer_phone, notes, subtotal, discount_type, discount_value, discount_amount,
    tax_percent, tax_amount, service_charge, total
  ) values (
    v_branch, v_order_number, v_type, v_table, 'new', 'unpaid', v_waiter,
    nullif(left(coalesce(p_order->>'customer_name', ''), 100), ''),
    nullif(left(coalesce(p_order->>'customer_phone', ''), 20), ''),
    nullif(left(coalesce(p_order->>'notes', ''), 500), ''),
    v_subtotal, v_dtype, v_dval, v_discount_amount,
    v_tax_pct, v_tax, v_service, v_total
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
  values (v_order_id, 'new', v_uid, 'Order created');

  if v_table is not null then
    update public.dining_tables set status = 'occupied' where id = v_table;
  end if;

  insert into public.audit_logs (branch_id, actor_id, action, entity_type, entity_id, details)
  values (v_branch, v_uid, 'order.created', 'order', v_order_id,
          jsonb_build_object('order_number', v_order_number, 'total', v_total, 'type', v_type));

  return jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_number,
    'subtotal', v_subtotal,
    'discount_amount', v_discount_amount,
    'tax_amount', v_tax,
    'service_charge', v_service,
    'total', v_total,
    'status', 'new'
  );
end;
$$;

revoke all on function public.create_order(jsonb) from public;
grant execute on function public.create_order(jsonb) to authenticated;

-- ============================================================
-- advance_order_status — NEW -> ACCEPTED -> PREPARING -> READY -> COMPLETED
-- ============================================================
create or replace function public.advance_order_status(
  p_order_id uuid,
  p_status public.order_status,
  p_note text default null
)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_role public.app_role := public.current_app_role();
  v_order public.orders%rowtype;
  v_table_label text;
  v_waiter record;
  v_valid boolean := false;
  v_body text;
begin
  if v_uid is null or v_role is null then
    raise exception 'Not authorised' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  v_valid := (v_order.status = 'new' and p_status in ('accepted', 'cancelled'))
          or (v_order.status = 'accepted' and p_status in ('preparing', 'cancelled'))
          or (v_order.status = 'preparing' and p_status in ('ready', 'cancelled'))
          or (v_order.status = 'ready' and p_status in ('completed', 'cancelled'));
  if not v_valid then
    raise exception 'Invalid status change from % to %', v_order.status, p_status;
  end if;

  if v_role = 'kitchen' then
    if p_status = 'cancelled' then
      raise exception 'Kitchen staff cannot cancel orders' using errcode = '42501';
    end if;
  elsif v_role in ('cashier', 'waiter') then
    if not (v_order.status = 'new' and p_status = 'cancelled') then
      raise exception 'Only the kitchen, manager or owner can advance preparation status' using errcode = '42501';
    end if;
    if v_role = 'waiter' and v_order.waiter_id is distinct from v_uid then
      raise exception 'You can only cancel your own new orders' using errcode = '42501';
    end if;
  elsif v_role not in ('owner', 'manager') then
    raise exception 'Not authorised' using errcode = '42501';
  end if;

  perform set_config('app.rpc', 'on', true);

  update public.orders
    set status = p_status,
        completed_at = case when p_status = 'completed' then now() else completed_at end
    where id = p_order_id;

  insert into public.order_status_history (order_id, status, changed_by, note)
  values (p_order_id, p_status, v_uid, nullif(left(coalesce(p_note, ''), 300), ''));

  if v_order.table_id is not null then
    select label into v_table_label from public.dining_tables where id = v_order.table_id;
  end if;
  v_body := 'Order ' || v_order.order_number
         || case when v_table_label is not null then ' · Table ' || v_table_label else '' end
         || ' is ' || initcap(p_status::text) || '.';

  if p_status = 'cancelled' and v_order.table_id is not null then
    if not exists (
      select 1 from public.orders
      where table_id = v_order.table_id and id <> v_order.id
        and payment_status = 'unpaid' and status not in ('completed', 'cancelled')
    ) then
      update public.dining_tables set status = 'available'
        where id = v_order.table_id and status = 'occupied';
    end if;
  end if;

  if p_status = 'ready' then
    if v_order.waiter_id is not null then
      insert into public.notifications (branch_id, user_id, title, body, type, order_id)
      values (v_order.branch_id, v_order.waiter_id, 'Order ready to serve', v_body, 'ready', v_order.id);
    else
      for v_waiter in select id from public.profiles where role = 'waiter' and active = true and branch_id = v_order.branch_id loop
        insert into public.notifications (branch_id, user_id, title, body, type, order_id)
        values (v_order.branch_id, v_waiter.id, 'Order ready to serve', v_body, 'ready', v_order.id);
      end loop;
    end if;
  elsif p_status = 'cancelled' and v_order.waiter_id is not null then
    insert into public.notifications (branch_id, user_id, title, body, type, order_id)
    values (v_order.branch_id, v_order.waiter_id, 'Order cancelled', v_body, 'cancelled', v_order.id);
  end if;

  insert into public.audit_logs (branch_id, actor_id, action, entity_type, entity_id, details)
  values (v_order.branch_id, v_uid, 'order.status_changed', 'order', v_order.id,
          jsonb_build_object('from', v_order.status, 'to', p_status, 'order_number', v_order.order_number));

  return jsonb_build_object('id', v_order.id, 'order_number', v_order.order_number, 'status', p_status);
end;
$$;

revoke all on function public.advance_order_status(uuid, public.order_status, text) from public;
grant execute on function public.advance_order_status(uuid, public.order_status, text) to authenticated;

-- ============================================================
-- settle_order — bill, payment, stock deduction, table release
-- ============================================================
create or replace function public.settle_order(
  p_order_id uuid,
  p_method public.payment_method,
  p_transaction_ref text default null,
  p_discount_type text default null,
  p_discount_value numeric default null
)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_role public.app_role := public.current_app_role();
  v_order public.orders%rowtype;
  v_subtotal numeric := 0;
  v_dtype text;
  v_dval numeric := 0;
  v_discount numeric := 0;
  v_tax_pct numeric := 0;
  v_service_pct numeric := 0;
  v_service numeric := 0;
  v_tax numeric := 0;
  v_total numeric := 0;
  v_invoice text;
  v_payment_id uuid;
  v_item record;
  v_deduct numeric;
  v_body text;
begin
  if v_uid is null or v_role is null or v_role not in ('owner', 'manager', 'cashier') then
    raise exception 'Only a cashier, manager or owner can settle a bill' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'A cancelled order cannot be billed';
  end if;
  if v_order.payment_status = 'paid' then
    raise exception 'This order is already paid';
  end if;

  select coalesce(sum(line_total), 0) into v_subtotal from public.order_items where order_id = v_order.id;
  if v_subtotal <= 0 then
    raise exception 'Order has no billable items';
  end if;

  v_dtype := v_order.discount_type;
  v_dval := coalesce(v_order.discount_value, 0);

  if p_discount_type = 'none' then
    v_dtype := null;
    v_dval := 0;
  elsif p_discount_type in ('percent', 'fixed') then
    v_dtype := p_discount_type;
    v_dval := greatest(0, coalesce(p_discount_value, 0));
    if v_dtype = 'percent' then
      v_dval := least(v_dval, 100);
    end if;
  elsif p_discount_type is not null and p_discount_type <> '' then
    raise exception 'Invalid discount type';
  end if;

  if v_dtype = 'percent' then
    v_discount := round(v_subtotal * v_dval / 100.0, 2);
  elsif v_dtype = 'fixed' then
    v_discount := least(v_subtotal, v_dval);
  else
    v_discount := 0;
  end if;
  v_discount := least(v_subtotal, greatest(0, v_discount));

  select coalesce(tax_percent, 0), coalesce(service_charge_percent, 0)
    into v_tax_pct, v_service_pct
    from public.cafe_settings where branch_id = v_order.branch_id limit 1;
  v_tax_pct := coalesce(v_tax_pct, 0);
  v_service_pct := coalesce(v_service_pct, 0);
  v_service := round(greatest(0, v_subtotal - v_discount) * v_service_pct / 100.0, 2);
  v_tax := round((greatest(0, v_subtotal - v_discount) + v_service) * v_tax_pct / 100.0, 2);
  v_total := round(greatest(0, v_subtotal - v_discount) + v_service + v_tax, 2);

  v_invoice := upper(coalesce((select invoice_prefix from public.cafe_settings where branch_id = v_order.branch_id), 'TCB'))
               || '-' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-'
               || lpad(nextval('public.invoice_number_seq')::text, 4, '0');

  perform set_config('app.rpc', 'on', true);

  insert into public.payments (order_id, branch_id, amount, method, status, transaction_ref, created_by)
  values (v_order.id, v_order.branch_id, v_total, p_method, 'paid', nullif(left(coalesce(p_transaction_ref, ''), 120), ''), v_uid)
  returning id into v_payment_id;

  update public.orders
    set subtotal = v_subtotal,
        discount_type = v_dtype,
        discount_value = v_dval,
        discount_amount = v_discount,
        tax_percent = v_tax_pct,
        tax_amount = v_tax,
        service_charge = v_service,
        total = v_total,
        payment_status = 'paid',
        status = 'completed',
        invoice_number = v_invoice,
        cashier_id = v_uid,
        completed_at = now()
    where id = v_order.id;

  -- Deduct linked inventory inside the same transaction.
  for v_item in
    select oi.quantity, mi.inventory_item_id, mi.inventory_per_unit
    from public.order_items oi
    join public.menu_items mi on mi.id = oi.menu_item_id
    where oi.order_id = v_order.id
      and mi.inventory_item_id is not null
      and mi.inventory_per_unit > 0
  loop
    v_deduct := round(v_item.quantity * v_item.inventory_per_unit, 3);
    if v_deduct > 0 then
      update public.inventory_items
        set current_stock = greatest(0, current_stock - v_deduct)
        where id = v_item.inventory_item_id;
      insert into public.inventory_movements (
        inventory_item_id, branch_id, movement_type, quantity, note, reference_order_id, created_by
      ) values (
        v_item.inventory_item_id, v_order.branch_id, 'deduction', v_deduct,
        'Auto deduction for ' || v_order.order_number, v_order.id, v_uid
      );
    end if;
  end loop;

  -- Release the table if no other unpaid active order sits on it.
  if v_order.table_id is not null then
    if not exists (
      select 1 from public.orders
      where table_id = v_order.table_id and id <> v_order.id
        and payment_status = 'unpaid' and status not in ('completed', 'cancelled')
    ) then
      update public.dining_tables set status = 'available'
        where id = v_order.table_id and status = 'occupied';
    end if;
  end if;

  insert into public.order_status_history (order_id, status, changed_by, note)
  values (v_order.id, 'completed', v_uid, 'Settled · ' || v_invoice || ' · ' || initcap(p_method::text));

  if v_order.waiter_id is not null then
    v_body := 'Order ' || v_order.order_number || ' settled · ' || v_invoice || ' · ₹' || to_char(v_total, 'FM999999990.00');
    insert into public.notifications (branch_id, user_id, title, body, type, order_id)
    values (v_order.branch_id, v_order.waiter_id, 'Payment settled', v_body, 'payment', v_order.id);
  end if;

  insert into public.audit_logs (branch_id, actor_id, action, entity_type, entity_id, details)
  values (v_order.branch_id, v_uid, 'order.settled', 'order', v_order.id,
          jsonb_build_object('invoice_number', v_invoice, 'total', v_total, 'method', p_method, 'payment_id', v_payment_id));

  return jsonb_build_object(
    'id', v_order.id,
    'order_number', v_order.order_number,
    'invoice_number', v_invoice,
    'payment_id', v_payment_id,
    'subtotal', v_subtotal,
    'discount_amount', v_discount,
    'service_charge', v_service,
    'tax_amount', v_tax,
    'tax_percent', v_tax_pct,
    'total', v_total,
    'method', p_method
  );
end;
$$;

revoke all on function public.settle_order(uuid, public.payment_method, text, text, numeric) from public;
grant execute on function public.settle_order(uuid, public.payment_method, text, text, numeric) to authenticated;

-- ============================================================
-- restock_inventory — additions, deductions and waste
-- Roles: owner, manager
-- ============================================================
create or replace function public.restock_inventory(
  p_item_id uuid,
  p_movement_type public.movement_type,
  p_quantity numeric,
  p_note text default null
)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_item public.inventory_items%rowtype;
  v_new_stock numeric;
begin
  if v_uid is null or not public.is_ops() then
    raise exception 'Only the owner or manager can adjust stock' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Quantity must be greater than zero';
  end if;
  if p_movement_type not in ('addition', 'deduction', 'waste') then
    raise exception 'Unsupported stock movement type';
  end if;

  select * into v_item from public.inventory_items where id = p_item_id for update;
  if not found then
    raise exception 'Inventory item not found';
  end if;

  if p_movement_type = 'addition' then
    v_new_stock := v_item.current_stock + p_quantity;
  else
    if v_item.current_stock < p_quantity then
      raise exception 'Only % % of % is in stock', v_item.current_stock, v_item.unit, v_item.name;
    end if;
    v_new_stock := v_item.current_stock - p_quantity;
  end if;

  perform set_config('app.rpc', 'on', true);

  update public.inventory_items set current_stock = v_new_stock where id = p_item_id;

  insert into public.inventory_movements (inventory_item_id, branch_id, movement_type, quantity, note, created_by)
  values (p_item_id, v_item.branch_id, p_movement_type, p_quantity, nullif(left(coalesce(p_note, ''), 300), ''), v_uid);

  insert into public.audit_logs (branch_id, actor_id, action, entity_type, entity_id, details)
  values (v_item.branch_id, v_uid, 'inventory.adjusted', 'inventory_item', p_item_id,
          jsonb_build_object('type', p_movement_type, 'quantity', p_quantity, 'new_stock', v_new_stock));

  return jsonb_build_object('id', p_item_id, 'current_stock', v_new_stock);
end;
$$;

revoke all on function public.restock_inventory(uuid, public.movement_type, numeric, text) from public;
grant execute on function public.restock_inventory(uuid, public.movement_type, numeric, text) to authenticated;
