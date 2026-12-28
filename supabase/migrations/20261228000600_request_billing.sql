-- ============================================================
-- request_billing — waiter asks the cashier / manager / owner to bill a table
-- ============================================================
create or replace function public.request_billing(p_order_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_role public.app_role := public.current_app_role();
  v_order public.orders%rowtype;
  v_table_label text;
  v_target record;
  v_body text;
  v_count integer := 0;
begin
  if v_uid is null or v_role is null or v_role not in ('owner', 'manager', 'cashier', 'waiter') then
    raise exception 'Not authorised to request billing' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id;
  if not found then
    raise exception 'Order not found';
  end if;
  if v_role = 'waiter' and v_order.waiter_id is distinct from v_uid then
    raise exception 'You can only request billing for your own orders' using errcode = '42501';
  end if;
  if v_order.payment_status = 'paid' then
    raise exception 'This order is already paid';
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'A cancelled order cannot be billed';
  end if;

  if v_order.table_id is not null then
    select label into v_table_label from public.dining_tables where id = v_order.table_id;
  end if;
  v_body := 'Order ' || v_order.order_number
         || case when v_table_label is not null then ' · Table ' || v_table_label else '' end
         || ' is waiting for billing.';

  for v_target in
    select id from public.profiles
    where branch_id = v_order.branch_id
      and active = true
      and role in ('owner', 'manager', 'cashier')
  loop
    insert into public.notifications (branch_id, user_id, title, body, type, order_id)
    values (v_order.branch_id, v_target.id, 'Billing requested', v_body, 'billing', v_order.id);
    v_count := v_count + 1;
  end loop;

  insert into public.audit_logs (branch_id, actor_id, action, entity_type, entity_id, details)
  values (v_order.branch_id, v_uid, 'order.billing_requested', 'order', v_order.id,
          jsonb_build_object('order_number', v_order.order_number, 'notified', v_count));

  return jsonb_build_object('id', v_order.id, 'order_number', v_order.order_number, 'notified', v_count);
end;
$$;

revoke all on function public.request_billing(uuid) from public;
grant execute on function public.request_billing(uuid) to authenticated;
