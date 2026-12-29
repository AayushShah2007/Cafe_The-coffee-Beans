-- ============================================================
-- ONLINE ORDERING — public checkout, online channel and payment
-- Adds online order creation (callable by the public with the anon key),
-- the 'online' payment method, and stock/invoice handling for prepaid orders.
-- ============================================================

-- ---------- new columns on orders ----------
alter table public.orders
  add column if not exists channel text not null default 'pos'
    check (channel in ('pos', 'waiter', 'online')),
  add column if not exists customer_address text,
  add column if not exists gateway text,
  add column if not exists gateway_order_id text,
  add column if not exists gateway_payment_id text;

create index if not exists orders_gateway_order_idx on public.orders (gateway_order_id) where gateway_order_id is not null;

-- ---------- payment method 'online' (Razorpay / gateway payments) ----------
do $$
begin
  if not exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'payment_method' and e.enumlabel = 'online'
  ) then
    alter type public.payment_method add value 'online';
  end if;
end $$;

-- ============================================================
-- create_online_order(p_order jsonb)
-- Public (anon) checkout: validates the menu items and prices on the server,
-- stores a takeaway/delivery order with channel = 'online' and payment_status = 'unpaid'.
-- Payment (online or at the counter) is recorded separately.
-- ============================================================
create or replace function public.create_online_order(p_order jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_branch uuid := '00000000-0000-4000-8000-000000000010';
  v_type public.order_type;
  v_name text;
  v_phone text;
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

  v_name := left(btrim(coalesce(p_order->>'customer_name', '')), 100);
  if char_length(v_name) < 2 then
    raise exception 'Enter your name';
  end if;

  v_phone := left(btrim(coalesce(p_order->>'customer_phone', '')), 20);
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
    branch_id, order_number, order_type, table_id, status, payment_status, channel,
    customer_name, customer_phone, customer_address, notes,
    subtotal, tax_percent, tax_amount, service_charge, total
  ) values (
    v_branch, v_order_number, v_type, null, 'new', 'unpaid', 'online',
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
          jsonb_build_object('order_number', v_order_number, 'total', v_total, 'type', v_type));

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
grant execute on function public.create_online_order(jsonb) to anon, authenticated;

-- ============================================================
-- advance_order_status — same workflow as before, plus:
-- completing an already-paid (online) order issues the invoice number
-- and deducts linked inventory in the same transaction.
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
  v_invoice text;
  v_item record;
  v_deduct numeric;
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

  -- Prepaid (online) orders: close the bill and deduct stock on completion.
  if p_status = 'completed' and v_order.payment_status = 'paid' and v_order.invoice_number is null then
    v_invoice := upper(coalesce((select invoice_prefix from public.cafe_settings where branch_id = v_order.branch_id), 'TCB'))
                 || '-' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-'
                 || lpad(nextval('public.invoice_number_seq')::text, 4, '0');
    update public.orders set invoice_number = v_invoice where id = p_order_id;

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
  end if;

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

  return jsonb_build_object('id', v_order.id, 'order_number', v_order.order_number, 'status', p_status, 'invoice_number', v_invoice);
end;
$$;

revoke all on function public.advance_order_status(uuid, public.order_status, text) from public;
grant execute on function public.advance_order_status(uuid, public.order_status, text) to authenticated;
