-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- It is safe to run again. It creates the storage buckets the app uses, the access rules for
-- them, and the table behind the footer newsletter form.

-- 1. Buckets ------------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('fabrics', 'fabrics', false),
       ('references', 'references', false),   -- also holds AI renders
       ('catalogue', 'catalogue', true)
on conflict (id) do nothing;

-- 2. Private buckets: every user can only touch files inside a folder named after their own id.
--    The app saves files as  <user id>/<design id>/<file>.
drop policy if exists "desoflow_own_files_read"   on storage.objects;
drop policy if exists "desoflow_own_files_insert" on storage.objects;
drop policy if exists "desoflow_own_files_update" on storage.objects;
drop policy if exists "desoflow_own_files_delete" on storage.objects;

create policy "desoflow_own_files_read" on storage.objects for select to authenticated
  using (bucket_id in ('fabrics', 'references') and (storage.foldername(name))[1] = auth.uid()::text);

create policy "desoflow_own_files_insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('fabrics', 'references') and (storage.foldername(name))[1] = auth.uid()::text);

create policy "desoflow_own_files_update" on storage.objects for update to authenticated
  using (bucket_id in ('fabrics', 'references') and (storage.foldername(name))[1] = auth.uid()::text);

create policy "desoflow_own_files_delete" on storage.objects for delete to authenticated
  using (bucket_id in ('fabrics', 'references') and (storage.foldername(name))[1] = auth.uid()::text);

-- 3. Public catalogue bucket: anyone can read.
drop policy if exists "desoflow_catalogue_read" on storage.objects;
create policy "desoflow_catalogue_read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'catalogue');

-- 4. Newsletter table (footer form). Visitors can add an email, nobody can read the list from the site.
create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);
alter table public.subscribers enable row level security;
drop policy if exists "desoflow_subscribe" on public.subscribers;
create policy "desoflow_subscribe" on public.subscribers for insert to anon, authenticated with check (true);
