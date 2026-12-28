-- THE COFFEE BEAN — Row Level Security
-- Every table is protected. Public reads and public form inserts are explicit.
-- Privileged workflows run through SECURITY DEFINER RPCs above.

alter table public.branches enable row level security;
alter table public.profiles enable row level security;
alter table public.employees enable row level security;
alter table public.cafe_settings enable row level security;
alter table public.inventory_items enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.menu_variants enable row level security;
alter table public.menu_addons enable row level security;
alter table public.dining_tables enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payments enable row level security;
alter table public.expense_categories enable row level security;
alter table public.expenses enable row level security;
alter table public.attendance enable row level security;
alter table public.leave_requests enable row level security;
alter table public.reservations enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.gallery_media enable row level security;
alter table public.website_content enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;
alter table public.contact_messages enable row level security;

-- ---------- branches ----------
create policy branches_select on public.branches for select to authenticated
  using (public.is_active_staff());
create policy branches_update_owner on public.branches for update to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- ---------- profiles ----------
create policy profiles_select_self_or_ops on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_ops());
create policy profiles_update_self_or_owner on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_owner())
  with check (id = auth.uid() or public.is_owner());

-- ---------- employees ----------
create policy employees_select_self_or_ops on public.employees for select to authenticated
  using (profile_id = auth.uid() or public.is_ops());
create policy employees_insert_owner on public.employees for insert to authenticated
  with check (public.is_owner());
create policy employees_update_owner on public.employees for update to authenticated
  using (public.is_owner()) with check (public.is_owner());
create policy employees_delete_owner on public.employees for delete to authenticated
  using (public.is_owner());

-- ---------- cafe settings (public read) ----------
create policy cafe_settings_public_read on public.cafe_settings for select to anon, authenticated
  using (true);
create policy cafe_settings_insert_owner on public.cafe_settings for insert to authenticated
  with check (public.is_owner());
create policy cafe_settings_update_owner on public.cafe_settings for update to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- ---------- menu (public read, ops write) ----------
create policy menu_categories_public_read on public.menu_categories for select to anon, authenticated
  using (is_active = true or public.is_active_staff());
create policy menu_categories_insert_ops on public.menu_categories for insert to authenticated
  with check (public.is_ops());
create policy menu_categories_update_ops on public.menu_categories for update to authenticated
  using (public.is_ops()) with check (public.is_ops());
create policy menu_categories_delete_ops on public.menu_categories for delete to authenticated
  using (public.is_ops());

create policy menu_items_public_read on public.menu_items for select to anon, authenticated
  using (true);
create policy menu_items_insert_ops on public.menu_items for insert to authenticated
  with check (public.is_ops());
create policy menu_items_update_ops on public.menu_items for update to authenticated
  using (public.is_ops()) with check (public.is_ops());
create policy menu_items_delete_ops on public.menu_items for delete to authenticated
  using (public.is_ops());

create policy menu_variants_public_read on public.menu_variants for select to anon, authenticated
  using (true);
create policy menu_variants_insert_ops on public.menu_variants for insert to authenticated
  with check (public.is_ops());
create policy menu_variants_update_ops on public.menu_variants for update to authenticated
  using (public.is_ops()) with check (public.is_ops());
create policy menu_variants_delete_ops on public.menu_variants for delete to authenticated
  using (public.is_ops());

create policy menu_addons_read on public.menu_addons for select to anon, authenticated
  using (is_active = true or public.is_active_staff());
create policy menu_addons_insert_ops on public.menu_addons for insert to authenticated
  with check (public.is_ops());
create policy menu_addons_update_ops on public.menu_addons for update to authenticated
  using (public.is_ops()) with check (public.is_ops());
create policy menu_addons_delete_ops on public.menu_addons for delete to authenticated
  using (public.is_ops());

-- ---------- dining tables ----------
create policy dining_tables_select_staff on public.dining_tables for select to authenticated
  using (public.is_active_staff());
create policy dining_tables_insert_ops on public.dining_tables for insert to authenticated
  with check (public.is_ops());
create policy dining_tables_update_ops on public.dining_tables for update to authenticated
  using (public.is_ops()) with check (public.is_ops());
create policy dining_tables_delete_ops on public.dining_tables for delete to authenticated
  using (public.is_ops());

-- ---------- orders (read: all active staff; write through RPCs) ----------
create policy orders_select_staff on public.orders for select to authenticated
  using (public.is_active_staff());
create policy orders_update_ops on public.orders for update to authenticated
  using (public.is_ops()) with check (public.is_ops());

create policy order_items_select_staff on public.order_items for select to authenticated
  using (public.is_active_staff());

create policy order_status_history_select_staff on public.order_status_history for select to authenticated
  using (public.is_active_staff());

-- ---------- payments (money roles only) ----------
create policy payments_select_money on public.payments for select to authenticated
  using (public.is_money_role());

-- ---------- expenses ----------
create policy expense_categories_select_ops on public.expense_categories for select to authenticated
  using (public.is_ops());
create policy expense_categories_insert_ops on public.expense_categories for insert to authenticated
  with check (public.is_ops());
create policy expense_categories_update_ops on public.expense_categories for update to authenticated
  using (public.is_ops()) with check (public.is_ops());
create policy expense_categories_delete_owner on public.expense_categories for delete to authenticated
  using (public.is_owner());

create policy expenses_select_ops on public.expenses for select to authenticated
  using (public.is_ops());
create policy expenses_insert_ops on public.expenses for insert to authenticated
  with check (public.is_ops() and recorded_by = auth.uid());
create policy expenses_update_ops on public.expenses for update to authenticated
  using (public.is_ops()) with check (public.is_ops());
create policy expenses_delete_owner on public.expenses for delete to authenticated
  using (public.is_owner());

-- ---------- inventory ----------
create policy inventory_items_select_ops on public.inventory_items for select to authenticated
  using (public.is_ops());
create policy inventory_items_insert_ops on public.inventory_items for insert to authenticated
  with check (public.is_ops());
create policy inventory_items_update_ops on public.inventory_items for update to authenticated
  using (public.is_ops()) with check (public.is_ops());
create policy inventory_items_delete_owner on public.inventory_items for delete to authenticated
  using (public.is_owner());

create policy inventory_movements_select_ops on public.inventory_movements for select to authenticated
  using (public.is_ops());

-- ---------- attendance & leave ----------
create policy attendance_select_own_or_ops on public.attendance for select to authenticated
  using (employee_id = public.current_employee_id() or public.is_ops());
create policy attendance_insert_own_or_ops on public.attendance for insert to authenticated
  with check (employee_id = public.current_employee_id() or public.is_ops());
create policy attendance_update_own_or_ops on public.attendance for update to authenticated
  using (employee_id = public.current_employee_id() or public.is_ops())
  with check (employee_id = public.current_employee_id() or public.is_ops());
create policy attendance_delete_ops on public.attendance for delete to authenticated
  using (public.is_ops());

create policy leave_requests_select_own_or_ops on public.leave_requests for select to authenticated
  using (employee_id = public.current_employee_id() or public.is_ops());
create policy leave_requests_insert_own on public.leave_requests for insert to authenticated
  with check (employee_id = public.current_employee_id() and status = 'pending' and reviewed_by is null);
create policy leave_requests_update_ops on public.leave_requests for update to authenticated
  using (public.is_ops()) with check (public.is_ops());
create policy leave_requests_delete_own_pending on public.leave_requests for delete to authenticated
  using (employee_id = public.current_employee_id() and status = 'pending');

-- ---------- reservations (public request insert only) ----------
create policy reservations_public_insert on public.reservations for insert to anon, authenticated
  with check (status = 'pending' and reviewed_by is null and reviewed_at is null);
create policy reservations_select_ops on public.reservations for select to authenticated
  using (public.is_ops());
create policy reservations_update_ops on public.reservations for update to authenticated
  using (public.is_ops()) with check (public.is_ops());
create policy reservations_delete_owner on public.reservations for delete to authenticated
  using (public.is_owner());

-- ---------- gallery & CMS ----------
create policy gallery_media_public_read on public.gallery_media for select to anon, authenticated
  using (is_published = true or public.is_owner());
create policy gallery_media_insert_owner on public.gallery_media for insert to authenticated
  with check (public.is_owner());
create policy gallery_media_update_owner on public.gallery_media for update to authenticated
  using (public.is_owner()) with check (public.is_owner());
create policy gallery_media_delete_owner on public.gallery_media for delete to authenticated
  using (public.is_owner());

create policy website_content_public_read on public.website_content for select to anon, authenticated
  using (true);
create policy website_content_insert_owner on public.website_content for insert to authenticated
  with check (public.is_owner());
create policy website_content_update_owner on public.website_content for update to authenticated
  using (public.is_owner()) with check (public.is_owner());
create policy website_content_delete_owner on public.website_content for delete to authenticated
  using (public.is_owner());

-- ---------- audit logs ----------
create policy audit_logs_select_owner on public.audit_logs for select to authenticated
  using (public.is_owner());
create policy audit_logs_insert_staff on public.audit_logs for insert to authenticated
  with check (public.is_active_staff() and actor_id = auth.uid());

-- ---------- notifications ----------
create policy notifications_select_own on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_update_own on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete_own on public.notifications for delete to authenticated
  using (user_id = auth.uid());

-- ---------- contact messages ----------
create policy contact_messages_public_insert on public.contact_messages for insert to anon, authenticated
  with check (is_read = false);
create policy contact_messages_select_ops on public.contact_messages for select to authenticated
  using (public.is_ops());
create policy contact_messages_update_ops on public.contact_messages for update to authenticated
  using (public.is_ops()) with check (public.is_ops());
create policy contact_messages_delete_owner on public.contact_messages for delete to authenticated
  using (public.is_owner());
