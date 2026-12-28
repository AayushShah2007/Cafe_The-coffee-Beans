-- THE COFFEE BEAN — Supabase Storage buckets, policies and Realtime publication

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('gallery', 'gallery', true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm']),
  ('receipts', 'receipts', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public gallery files are readable by anyone; only the owner can write.
create policy gallery_objects_public_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'gallery');
create policy gallery_objects_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery' and public.is_owner());
create policy gallery_objects_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'gallery' and public.is_owner())
  with check (bucket_id = 'gallery' and public.is_owner());
create policy gallery_objects_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'gallery' and public.is_owner());

-- Receipts are private; owner and manager can read/write them.
create policy receipt_objects_ops_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.is_ops());
create policy receipt_objects_ops_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.is_ops());
create policy receipt_objects_ops_update on storage.objects for update to authenticated
  using (bucket_id = 'receipts' and public.is_ops())
  with check (bucket_id = 'receipts' and public.is_ops());
create policy receipt_objects_ops_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.is_ops());

-- Realtime for live order, KDS, notification and reservation updates.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;

alter table public.orders replica identity full;
alter table public.order_items replica identity full;
alter table public.notifications replica identity full;
alter table public.reservations replica identity full;
alter table public.dining_tables replica identity full;

do $$
declare
  t text;
begin
  foreach t in array array['orders', 'order_items', 'order_status_history', 'notifications', 'reservations', 'dining_tables', 'inventory_items'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
