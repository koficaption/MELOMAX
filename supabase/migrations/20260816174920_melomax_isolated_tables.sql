-- Isolate MeloMax Ventures from the existing public schema
-- (that schema already contains an SMM/reseller application).

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to postgres, service_role, authenticated, anon;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.compute_tyre_status(qty integer, threshold integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when coalesce(qty, 0) <= 0 then 'out_of_stock'
    when coalesce(qty, 0) <= coalesce(threshold, 5) then 'low_stock'
    else 'in_stock'
  end;
$$;

create table if not exists public.mm_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text,
  role text not null default 'customer' check (role in ('admin', 'customer')),
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mm_profiles_role_idx on public.mm_profiles (role);
create index if not exists mm_profiles_status_idx on public.mm_profiles (status);
create index if not exists mm_profiles_email_idx on public.mm_profiles (email);
create index if not exists mm_profiles_created_at_idx on public.mm_profiles (created_at desc);

drop trigger if exists mm_profiles_set_updated_at on public.mm_profiles;
create trigger mm_profiles_set_updated_at
before update on public.mm_profiles
for each row execute function private.set_updated_at();

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.mm_profiles
    where id = (select auth.uid())
      and role = 'admin'
      and status = 'active'
  );
$$;

create or replace function private.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.mm_profiles
    where id = (select auth.uid())
      and status = 'active'
  );
$$;

revoke all on function private.is_admin() from public;
revoke all on function private.is_active_user() from public;
grant execute on function private.is_admin() to authenticated, anon, service_role;
grant execute on function private.is_active_user() to authenticated, anon, service_role;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.mm_profiles (id, full_name, email, phone, role, status)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(trim(new.raw_user_meta_data->>'phone'), ''),
    'customer',
    'active'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

create or replace function private.protect_mm_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Allow SQL editor / service-role bootstrapping (no JWT).
  if (select auth.uid()) is null then
    return new;
  end if;
  if not private.is_admin() then
    new.role := old.role;
    new.status := old.status;
    new.email := old.email;
  end if;
  return new;
end;
$$;

drop trigger if exists mm_profiles_protect_privileges on public.mm_profiles;
create trigger mm_profiles_protect_privileges
before update on public.mm_profiles
for each row execute function private.protect_mm_profile_privileges();

create or replace function private.promote_to_admin(user_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_id uuid;
begin
  select id into target_id
  from public.mm_profiles
  where lower(email) = lower(trim(user_email));

  if target_id is null then
    raise exception 'No MeloMax user found for that email. Register first at /register.';
  end if;

  update public.mm_profiles
  set role = 'admin',
      status = 'active'
  where id = target_id;

  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'admin')
  where id = target_id;
end;
$$;

revoke all on function private.promote_to_admin(text) from public, anon, authenticated;

create table if not exists public.mm_categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mm_categories_name_idx on public.mm_categories (name);

drop trigger if exists mm_categories_set_updated_at on public.mm_categories;
create trigger mm_categories_set_updated_at
before update on public.mm_categories
for each row execute function private.set_updated_at();

create table if not exists public.mm_settings (
  id integer primary key default 1 check (id = 1),
  company_name text not null default 'MeloMax Ventures',
  company_logo_url text,
  contact_email text,
  contact_phone text,
  contact_address text,
  currency text not null default 'GHS',
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists mm_settings_set_updated_at on public.mm_settings;
create trigger mm_settings_set_updated_at
before update on public.mm_settings
for each row execute function private.set_updated_at();

insert into public.mm_settings (
  id, company_name, contact_email, contact_phone, contact_address, currency, low_stock_threshold
) values (
  1, 'MeloMax Ventures', 'hello@melomaxventures.com', '+233 00 000 0000', 'Accra, Ghana', 'GHS', 5
) on conflict (id) do nothing;

create table if not exists public.mm_tyres (
  id bigint generated always as identity primary key,
  name text not null,
  brand text not null,
  model text,
  size text not null,
  category_id bigint not null references public.mm_categories (id) on delete restrict,
  price numeric(12, 2) not null check (price >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  description text,
  image_url text,
  status text not null default 'out_of_stock' check (status in ('in_stock', 'low_stock', 'out_of_stock')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mm_tyres_category_id_idx on public.mm_tyres (category_id);
create index if not exists mm_tyres_status_idx on public.mm_tyres (status);
create index if not exists mm_tyres_brand_idx on public.mm_tyres (brand);
create index if not exists mm_tyres_size_idx on public.mm_tyres (size);
create index if not exists mm_tyres_created_at_idx on public.mm_tyres (created_at desc);
create index if not exists mm_tyres_updated_at_idx on public.mm_tyres (updated_at desc);
create index if not exists mm_tyres_price_idx on public.mm_tyres (price);
create index if not exists mm_tyres_stock_idx on public.mm_tyres (stock_quantity);
create index if not exists mm_tyres_is_sample_idx on public.mm_tyres (is_sample);
create index if not exists mm_tyres_name_idx on public.mm_tyres (name);

create or replace function private.sync_tyre_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  threshold integer;
begin
  select low_stock_threshold into threshold from public.mm_settings where id = 1;
  new.status := private.compute_tyre_status(new.stock_quantity, coalesce(threshold, 5));
  return new;
end;
$$;

drop trigger if exists mm_tyres_sync_status on public.mm_tyres;
create trigger mm_tyres_sync_status
before insert or update of stock_quantity, status on public.mm_tyres
for each row execute function private.sync_tyre_status();

drop trigger if exists mm_tyres_set_updated_at on public.mm_tyres;
create trigger mm_tyres_set_updated_at
before update on public.mm_tyres
for each row execute function private.set_updated_at();

create or replace function private.recompute_tyre_statuses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.mm_tyres
  set status = private.compute_tyre_status(stock_quantity, new.low_stock_threshold);
  return new;
end;
$$;

drop trigger if exists mm_settings_recompute_tyre_status on public.mm_settings;
create trigger mm_settings_recompute_tyre_status
after update of low_stock_threshold on public.mm_settings
for each row execute function private.recompute_tyre_statuses();

create table if not exists public.mm_activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.mm_profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  item_name text,
  created_at timestamptz not null default now()
);

create index if not exists mm_activity_logs_created_at_idx on public.mm_activity_logs (created_at desc);
create index if not exists mm_activity_logs_actor_id_idx on public.mm_activity_logs (actor_id);

create or replace function private.record_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_label text;
  item_label text;
  entity_key text;
begin
  if tg_table_name = 'mm_tyres' then
    if tg_op = 'INSERT' then
      action_label := 'Added tyre';
      item_label := new.name;
      entity_key := new.id::text;
    elsif tg_op = 'DELETE' then
      action_label := 'Deleted tyre';
      item_label := old.name;
      entity_key := old.id::text;
    elsif tg_op = 'UPDATE' and new.stock_quantity is distinct from old.stock_quantity then
      action_label := 'Updated stock';
      item_label := new.name || ' (' || old.stock_quantity || ' → ' || new.stock_quantity || ')';
      entity_key := new.id::text;
    elsif tg_op = 'UPDATE' then
      action_label := 'Updated tyre';
      item_label := new.name;
      entity_key := new.id::text;
    end if;
  elsif tg_table_name = 'mm_categories' then
    if tg_op = 'INSERT' then
      action_label := 'Added category';
      item_label := new.name;
      entity_key := new.id::text;
    elsif tg_op = 'DELETE' then
      action_label := 'Deleted category';
      item_label := old.name;
      entity_key := old.id::text;
    else
      action_label := 'Updated category';
      item_label := new.name;
      entity_key := new.id::text;
    end if;
  end if;

  insert into public.mm_activity_logs (actor_id, action, entity_type, entity_id, item_name)
  values ((select auth.uid()), action_label, tg_table_name, entity_key, item_label);

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists mm_tyres_activity on public.mm_tyres;
create trigger mm_tyres_activity
after insert or update or delete on public.mm_tyres
for each row execute function private.record_activity();

drop trigger if exists mm_categories_activity on public.mm_categories;
create trigger mm_categories_activity
after insert or update or delete on public.mm_categories
for each row execute function private.record_activity();

alter table public.mm_profiles enable row level security;
alter table public.mm_categories enable row level security;
alter table public.mm_tyres enable row level security;
alter table public.mm_settings enable row level security;
alter table public.mm_activity_logs enable row level security;

alter table public.mm_profiles force row level security;
alter table public.mm_categories force row level security;
alter table public.mm_tyres force row level security;
alter table public.mm_settings force row level security;
alter table public.mm_activity_logs force row level security;

drop policy if exists mm_profiles_select_self_or_admin on public.mm_profiles;
create policy mm_profiles_select_self_or_admin
on public.mm_profiles for select to authenticated
using (id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists mm_profiles_update_self_or_admin on public.mm_profiles;
create policy mm_profiles_update_self_or_admin
on public.mm_profiles for update to authenticated
using (id = (select auth.uid()) or (select private.is_admin()))
with check (id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists mm_profiles_delete_admin on public.mm_profiles;
create policy mm_profiles_delete_admin
on public.mm_profiles for delete to authenticated
using ((select private.is_admin()));

drop policy if exists mm_categories_select_all on public.mm_categories;
create policy mm_categories_select_all
on public.mm_categories for select to anon, authenticated
using (true);

drop policy if exists mm_categories_insert_admin on public.mm_categories;
create policy mm_categories_insert_admin
on public.mm_categories for insert to authenticated
with check ((select private.is_admin()));

drop policy if exists mm_categories_update_admin on public.mm_categories;
create policy mm_categories_update_admin
on public.mm_categories for update to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

drop policy if exists mm_categories_delete_admin on public.mm_categories;
create policy mm_categories_delete_admin
on public.mm_categories for delete to authenticated
using ((select private.is_admin()));

drop policy if exists mm_tyres_select_all on public.mm_tyres;
create policy mm_tyres_select_all
on public.mm_tyres for select to anon, authenticated
using (true);

drop policy if exists mm_tyres_insert_admin on public.mm_tyres;
create policy mm_tyres_insert_admin
on public.mm_tyres for insert to authenticated
with check ((select private.is_admin()));

drop policy if exists mm_tyres_update_admin on public.mm_tyres;
create policy mm_tyres_update_admin
on public.mm_tyres for update to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

drop policy if exists mm_tyres_delete_admin on public.mm_tyres;
create policy mm_tyres_delete_admin
on public.mm_tyres for delete to authenticated
using ((select private.is_admin()));

drop policy if exists mm_settings_select_all on public.mm_settings;
create policy mm_settings_select_all
on public.mm_settings for select to anon, authenticated
using (true);

drop policy if exists mm_settings_update_admin on public.mm_settings;
create policy mm_settings_update_admin
on public.mm_settings for update to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

drop policy if exists mm_activity_logs_select_admin on public.mm_activity_logs;
create policy mm_activity_logs_select_admin
on public.mm_activity_logs for select to authenticated
using ((select private.is_admin()));

drop policy if exists mm_activity_logs_insert_admin on public.mm_activity_logs;
create policy mm_activity_logs_insert_admin
on public.mm_activity_logs for insert to authenticated
with check ((select private.is_admin()));

insert into storage.buckets (id, name, public)
values
  ('tyre-images', 'tyre-images', true),
  ('company-assets', 'company-assets', true)
on conflict (id) do nothing;

drop policy if exists storage_tyre_images_public_read on storage.objects;
create policy storage_tyre_images_public_read
on storage.objects for select to public
using (bucket_id = 'tyre-images');

drop policy if exists storage_company_assets_public_read on storage.objects;
create policy storage_company_assets_public_read
on storage.objects for select to public
using (bucket_id = 'company-assets');

drop policy if exists storage_tyre_images_admin_insert on storage.objects;
create policy storage_tyre_images_admin_insert
on storage.objects for insert to authenticated
with check (bucket_id = 'tyre-images' and (select private.is_admin()));

drop policy if exists storage_tyre_images_admin_update on storage.objects;
create policy storage_tyre_images_admin_update
on storage.objects for update to authenticated
using (bucket_id = 'tyre-images' and (select private.is_admin()))
with check (bucket_id = 'tyre-images' and (select private.is_admin()));

drop policy if exists storage_tyre_images_admin_delete on storage.objects;
create policy storage_tyre_images_admin_delete
on storage.objects for delete to authenticated
using (bucket_id = 'tyre-images' and (select private.is_admin()));

drop policy if exists storage_company_assets_admin_insert on storage.objects;
create policy storage_company_assets_admin_insert
on storage.objects for insert to authenticated
with check (bucket_id = 'company-assets' and (select private.is_admin()));

drop policy if exists storage_company_assets_admin_update on storage.objects;
create policy storage_company_assets_admin_update
on storage.objects for update to authenticated
using (bucket_id = 'company-assets' and (select private.is_admin()))
with check (bucket_id = 'company-assets' and (select private.is_admin()));

drop policy if exists storage_company_assets_admin_delete on storage.objects;
create policy storage_company_assets_admin_delete
on storage.objects for delete to authenticated
using (bucket_id = 'company-assets' and (select private.is_admin()));

grant select, insert, update, delete on table public.mm_profiles to authenticated, service_role;
grant select on table public.mm_categories to anon, authenticated, service_role;
grant insert, update, delete on table public.mm_categories to authenticated, service_role;
grant select on table public.mm_tyres to anon, authenticated, service_role;
grant insert, update, delete on table public.mm_tyres to authenticated, service_role;
grant select on table public.mm_settings to anon, authenticated, service_role;
grant update on table public.mm_settings to authenticated, service_role;
grant select, insert on table public.mm_activity_logs to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

insert into public.mm_categories (name, description)
values
  ('Passenger Car', 'Tyres for everyday passenger vehicles'),
  ('SUV', 'Tyres designed for sport utility vehicles'),
  ('Truck', 'Heavy-duty tyres for trucks'),
  ('Bus', 'Tyres for passenger buses and coaches'),
  ('Motorcycle', 'Motorcycle and scooter tyres'),
  ('Commercial', 'Light commercial and van tyres'),
  ('Agricultural', 'Farm and agricultural equipment tyres')
on conflict (name) do nothing;

insert into public.mm_tyres (
  name, brand, model, size, category_id, price, stock_quantity, description, image_url, is_sample
)
select
  sample.name, sample.brand, sample.model, sample.size, c.id, sample.price,
  sample.stock_quantity, sample.description, sample.image_url, true
from (
  values
    ('MeloMax Touring 16 (SAMPLE)', 'MeloMax', 'Touring Comfort', '205/55 R16', 'Passenger Car', 850.00, 24, 'SAMPLE DATA — replace with live inventory.', '/sample/tyre-passenger.svg'),
    ('MeloMax Sport 17 (SAMPLE)', 'MeloMax', 'SportGrip', '225/45 R17', 'Passenger Car', 1120.00, 8, 'SAMPLE DATA — replace with live inventory.', '/sample/tyre-sport.svg'),
    ('MeloMax A/T SUV (SAMPLE)', 'MeloMax', 'AllTerrain', '265/70 R17', 'SUV', 1650.00, 12, 'SAMPLE DATA — replace with live inventory.', '/sample/tyre-suv.svg'),
    ('MeloMax Highway Truck (SAMPLE)', 'MeloMax', 'HaulMaster', '315/80 R22.5', 'Truck', 2480.00, 4, 'SAMPLE DATA — replace with live inventory. Low stock for testing.', '/sample/tyre-truck.svg'),
    ('MeloMax City Bus (SAMPLE)', 'MeloMax', 'CityRide', '275/70 R22.5', 'Bus', 2210.00, 0, 'SAMPLE DATA — currently out of stock for interface testing.', '/sample/tyre-bus.svg'),
    ('MeloMax Moto 17 (SAMPLE)', 'MeloMax', 'StreetBite', '120/70 ZR17', 'Motorcycle', 420.00, 18, 'SAMPLE DATA — replace with live inventory.', '/sample/tyre-moto.svg')
) as sample(name, brand, model, size, category, price, stock_quantity, description, image_url)
join public.mm_categories c on c.name = sample.category
where not exists (select 1 from public.mm_tyres t where t.name = sample.name);
