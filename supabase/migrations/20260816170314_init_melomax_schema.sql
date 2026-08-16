-- MeloMax Ventures Tyre Management System
-- Schema, RLS, storage, triggers, and clearly labelled SAMPLE inventory.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to postgres, service_role, authenticated, anon;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- users (profile row; passwords live in auth.users, never here)
-- ---------------------------------------------------------------------------

create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text,
  role text not null default 'customer' check (role in ('admin', 'customer')),
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists users_role_idx on public.users (role);
create index if not exists users_status_idx on public.users (status);
create index if not exists users_email_idx on public.users (email);
create index if not exists users_created_at_idx on public.users (created_at desc);

create trigger users_set_updated_at
before update on public.users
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
    from public.users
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
    from public.users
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
  insert into public.users (id, full_name, email, phone, role, status)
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

create or replace function private.protect_user_privileges()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    new.role := old.role;
    new.status := old.status;
    new.email := old.email;
  end if;
  return new;
end;
$$;

create trigger users_protect_privileges
before update on public.users
for each row execute function private.protect_user_privileges();

-- Admin-only RPC to sync role/status. Call from the SQL editor or service role.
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
  from public.users
  where lower(email) = lower(trim(user_email));

  if target_id is null then
    raise exception 'No registered user found for that email';
  end if;

  update public.users
  set role = 'admin',
      status = 'active'
  where id = target_id;

  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'admin')
  where id = target_id;
end;
$$;

revoke all on function private.promote_to_admin(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------

create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists categories_name_idx on public.categories (name);

create trigger categories_set_updated_at
before update on public.categories
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- settings (single row)
-- ---------------------------------------------------------------------------

create table if not exists public.settings (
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

create trigger settings_set_updated_at
before update on public.settings
for each row execute function private.set_updated_at();

insert into public.settings (
  id,
  company_name,
  contact_email,
  contact_phone,
  contact_address,
  currency,
  low_stock_threshold
) values (
  1,
  'MeloMax Ventures',
  'hello@melomaxventures.com',
  '+233 00 000 0000',
  'Accra, Ghana',
  'GHS',
  5
) on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- tyres
-- ---------------------------------------------------------------------------

create table if not exists public.tyres (
  id bigint generated always as identity primary key,
  name text not null,
  brand text not null,
  model text,
  size text not null,
  category_id bigint not null references public.categories (id) on delete restrict,
  price numeric(12, 2) not null check (price >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  description text,
  image_url text,
  status text not null default 'out_of_stock' check (status in ('in_stock', 'low_stock', 'out_of_stock')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tyres_category_id_idx on public.tyres (category_id);
create index if not exists tyres_status_idx on public.tyres (status);
create index if not exists tyres_brand_idx on public.tyres (brand);
create index if not exists tyres_size_idx on public.tyres (size);
create index if not exists tyres_created_at_idx on public.tyres (created_at desc);
create index if not exists tyres_updated_at_idx on public.tyres (updated_at desc);
create index if not exists tyres_price_idx on public.tyres (price);
create index if not exists tyres_stock_idx on public.tyres (stock_quantity);
create index if not exists tyres_is_sample_idx on public.tyres (is_sample);
create index if not exists tyres_name_idx on public.tyres (name);

create or replace function private.sync_tyre_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  threshold integer;
begin
  select low_stock_threshold into threshold from public.settings where id = 1;
  new.status := private.compute_tyre_status(new.stock_quantity, coalesce(threshold, 5));
  return new;
end;
$$;

create trigger tyres_sync_status
before insert or update of stock_quantity, status on public.tyres
for each row execute function private.sync_tyre_status();

create trigger tyres_set_updated_at
before update on public.tyres
for each row execute function private.set_updated_at();

create or replace function private.recompute_tyre_statuses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.tyres
  set status = private.compute_tyre_status(stock_quantity, new.low_stock_threshold);
  return new;
end;
$$;

create trigger settings_recompute_tyre_status
after update of low_stock_threshold on public.settings
for each row execute function private.recompute_tyre_statuses();

-- ---------------------------------------------------------------------------
-- activity logs
-- ---------------------------------------------------------------------------

create table if not exists public.activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.users (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  item_name text,
  created_at timestamptz not null default now()
);

create index if not exists activity_logs_created_at_idx on public.activity_logs (created_at desc);
create index if not exists activity_logs_actor_id_idx on public.activity_logs (actor_id);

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
  if tg_table_name = 'tyres' then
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
  elsif tg_table_name = 'categories' then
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

  insert into public.activity_logs (actor_id, action, entity_type, entity_id, item_name)
  values ((select auth.uid()), action_label, tg_table_name, entity_key, item_label);

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger tyres_activity
after insert or update or delete on public.tyres
for each row execute function private.record_activity();

create trigger categories_activity
after insert or update or delete on public.categories
for each row execute function private.record_activity();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.users enable row level security;
alter table public.categories enable row level security;
alter table public.tyres enable row level security;
alter table public.settings enable row level security;
alter table public.activity_logs enable row level security;

alter table public.users force row level security;
alter table public.categories force row level security;
alter table public.tyres force row level security;
alter table public.settings force row level security;
alter table public.activity_logs force row level security;

-- users
create policy users_select_self_or_admin
on public.users
for select
to authenticated
using (
  id = (select auth.uid())
  or (select private.is_admin())
);

create policy users_update_self_or_admin
on public.users
for update
to authenticated
using (
  id = (select auth.uid())
  or (select private.is_admin())
)
with check (
  id = (select auth.uid())
  or (select private.is_admin())
);

create policy users_delete_admin
on public.users
for delete
to authenticated
using ((select private.is_admin()));

-- categories: public catalogue read, admin write
create policy categories_select_all
on public.categories
for select
to anon, authenticated
using (true);

create policy categories_insert_admin
on public.categories
for insert
to authenticated
with check ((select private.is_admin()));

create policy categories_update_admin
on public.categories
for update
to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

create policy categories_delete_admin
on public.categories
for delete
to authenticated
using ((select private.is_admin()));

-- tyres: public catalogue read, admin write
create policy tyres_select_all
on public.tyres
for select
to anon, authenticated
using (true);

create policy tyres_insert_admin
on public.tyres
for insert
to authenticated
with check ((select private.is_admin()));

create policy tyres_update_admin
on public.tyres
for update
to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

create policy tyres_delete_admin
on public.tyres
for delete
to authenticated
using ((select private.is_admin()));

-- settings
create policy settings_select_all
on public.settings
for select
to anon, authenticated
using (true);

create policy settings_update_admin
on public.settings
for update
to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

-- activity logs
create policy activity_logs_select_admin
on public.activity_logs
for select
to authenticated
using ((select private.is_admin()));

create policy activity_logs_insert_admin
on public.activity_logs
for insert
to authenticated
with check ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values
  ('tyre-images', 'tyre-images', true),
  ('company-assets', 'company-assets', true)
on conflict (id) do nothing;

create policy storage_tyre_images_public_read
on storage.objects
for select
to public
using (bucket_id = 'tyre-images');

create policy storage_company_assets_public_read
on storage.objects
for select
to public
using (bucket_id = 'company-assets');

create policy storage_tyre_images_admin_insert
on storage.objects
for insert
to authenticated
with check (bucket_id = 'tyre-images' and (select private.is_admin()));

create policy storage_tyre_images_admin_update
on storage.objects
for update
to authenticated
using (bucket_id = 'tyre-images' and (select private.is_admin()))
with check (bucket_id = 'tyre-images' and (select private.is_admin()));

create policy storage_tyre_images_admin_delete
on storage.objects
for delete
to authenticated
using (bucket_id = 'tyre-images' and (select private.is_admin()));

create policy storage_company_assets_admin_insert
on storage.objects
for insert
to authenticated
with check (bucket_id = 'company-assets' and (select private.is_admin()));

create policy storage_company_assets_admin_update
on storage.objects
for update
to authenticated
using (bucket_id = 'company-assets' and (select private.is_admin()))
with check (bucket_id = 'company-assets' and (select private.is_admin()));

create policy storage_company_assets_admin_delete
on storage.objects
for delete
to authenticated
using (bucket_id = 'company-assets' and (select private.is_admin()));

-- ---------------------------------------------------------------------------
-- SAMPLE / DEMO DATA
-- These rows are marked is_sample = true so they can be removed without
-- touching real inventory. Replace via Admin → Tyres or CSV import.
-- ---------------------------------------------------------------------------

insert into public.categories (name, description)
values
  ('Passenger Car', 'Tyres for everyday passenger vehicles'),
  ('SUV', 'Tyres designed for sport utility vehicles'),
  ('Truck', 'Heavy-duty tyres for trucks'),
  ('Bus', 'Tyres for passenger buses and coaches'),
  ('Motorcycle', 'Motorcycle and scooter tyres'),
  ('Commercial', 'Light commercial and van tyres'),
  ('Agricultural', 'Farm and agricultural equipment tyres')
on conflict (name) do nothing;

insert into public.tyres (
  name, brand, model, size, category_id, price, stock_quantity, description, image_url, is_sample
)
select
  sample.name,
  sample.brand,
  sample.model,
  sample.size,
  c.id,
  sample.price,
  sample.stock_quantity,
  sample.description,
  sample.image_url,
  true
from (
  values
    (
      'MeloMax Touring 16 (SAMPLE)',
      'MeloMax',
      'Touring Comfort',
      '205/55 R16',
      'Passenger Car',
      850.00,
      24,
      'SAMPLE DATA — replace with live inventory. A balanced passenger touring tyre for city and highway use.',
      '/sample/tyre-passenger.svg'
    ),
    (
      'MeloMax Sport 17 (SAMPLE)',
      'MeloMax',
      'SportGrip',
      '225/45 R17',
      'Passenger Car',
      1120.00,
      8,
      'SAMPLE DATA — replace with live inventory. Performance-oriented passenger tyre with strong wet grip.',
      '/sample/tyre-sport.svg'
    ),
    (
      'MeloMax A/T SUV (SAMPLE)',
      'MeloMax',
      'AllTerrain',
      '265/70 R17',
      'SUV',
      1650.00,
      12,
      'SAMPLE DATA — replace with live inventory. All-terrain SUV tyre for mixed on- and off-road driving.',
      '/sample/tyre-suv.svg'
    ),
    (
      'MeloMax Highway Truck (SAMPLE)',
      'MeloMax',
      'HaulMaster',
      '315/80 R22.5',
      'Truck',
      2480.00,
      4,
      'SAMPLE DATA — replace with live inventory. Long-haul truck tyre. Stock is below the default low-stock threshold.',
      '/sample/tyre-truck.svg'
    ),
    (
      'MeloMax City Bus (SAMPLE)',
      'MeloMax',
      'CityRide',
      '275/70 R22.5',
      'Bus',
      2210.00,
      0,
      'SAMPLE DATA — replace with live inventory. Urban bus tyre currently marked out of stock for interface testing.',
      '/sample/tyre-bus.svg'
    ),
    (
      'MeloMax Moto 17 (SAMPLE)',
      'MeloMax',
      'StreetBite',
      '120/70 ZR17',
      'Motorcycle',
      420.00,
      18,
      'SAMPLE DATA — replace with live inventory. Motorcycle sport-touring tyre.',
      '/sample/tyre-moto.svg'
    )
) as sample(name, brand, model, size, category, price, stock_quantity, description, image_url)
join public.categories c on c.name = sample.category
where not exists (
  select 1 from public.tyres t where t.name = sample.name
);

-- Data API grants (hosted projects no longer auto-expose new tables).
grant usage on schema public to anon, authenticated, service_role;

grant select on table public.categories to anon, authenticated, service_role;
grant insert, update, delete on table public.categories to authenticated, service_role;

grant select on table public.tyres to anon, authenticated, service_role;
grant insert, update, delete on table public.tyres to authenticated, service_role;

grant select on table public.settings to anon, authenticated, service_role;
grant update on table public.settings to authenticated, service_role;

grant select, update on table public.users to authenticated, service_role;
grant delete on table public.users to authenticated, service_role;

grant select, insert on table public.activity_logs to authenticated, service_role;

grant usage, select on all sequences in schema public to authenticated, service_role;
