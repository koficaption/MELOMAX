# MeloMax Ventures Tyre Management System

Professional tyre inventory platform for **MeloMax Ventures**. Administrators manage stock, categories and customers from a dashboard. Registered customers browse a live catalogue with prices in **Ghana Cedis (GHS)**.

Stack: **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase Auth + PostgreSQL**.

Inventory is never hard-coded for production use. Sample rows are labelled `SAMPLE` / `is_sample = true` so they can be replaced from the admin dashboard or CSV import.

## Features

- Customer registration and login
- Separate administrator login
- Role-based access (customers cannot reach admin pages or change stock)
- Admin dashboard statistics
- Tyre CRUD, search, filter, sort
- Category management with dropdown selection on the tyre form
- User management (view, disable/enable, delete)
- Inventory status: In Stock, Low Stock, Out of Stock
- Settings: company name, logo, contact, currency, low-stock threshold
- CSV import and export
- Administrator activity log
- Responsive layout for desktop, tablet and mobile

## 1. Create a Supabase project

1. Create a project at [https://supabase.com](https://supabase.com).
2. In **Authentication → Providers → Email**, turn off **Confirm email** while you set up the first accounts (you can turn it back on later).
3. Copy the project URL and publishable/anon key from **Project Settings → API**.

## 2. Configure the app

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_publishable_or_anon_key
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_publishable_or_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

`SUPABASE_SERVICE_ROLE_KEY` stays on the server only. It is required to fully delete Auth users. Never expose it in client code.

## 3. Run the database migration

In the Supabase dashboard open **SQL Editor** and run the contents of:

`supabase/migrations/20260816174920_melomax_isolated_tables.sql`

That script creates isolated MeloMax tables so they do not collide with any other application already in the same project:

- `public.mm_profiles` (profile rows; passwords are hashed by Supabase Auth, never stored here)
- `public.mm_categories`
- `public.mm_tyres`
- `public.mm_settings` (default company name **MeloMax Ventures**, currency **GHS**, low-stock threshold **5**)
- `public.mm_activity_logs`
- Row Level Security policies
- Storage buckets `tyre-images` and `company-assets`
- Example categories and **sample** tyres for interface testing

If you use the Supabase CLI against a linked project:

```bash
npx supabase db push
```

If this Supabase project already contains another application, MeloMax uses isolated `mm_*` tables and does not overwrite existing `users`, `orders`, or `settings` rows.

## 4. Create the first administrator

Normal registration always creates a **customer**. Promote one account after it exists.

1. Open `/register` and create an account, for example `admin@melomaxventures.com`.
2. In the SQL editor run:

```sql
select private.promote_to_admin('admin@melomaxventures.com');
```

Or from the repo (needs the service role key in the environment):

```bash
node --env-file=.env.local scripts/promote-admin.mjs admin@melomaxventures.com
```

3. Sign in at `/admin/login`.

A helper file is also at `supabase/sql/promote_admin.sql`.

## 5. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| URL | Who |
| --- | --- |
| `/register` | Customer sign-up |
| `/login` | Customer sign-in |
| `/catalogue` | Tyre catalogue |
| `/admin/login` | Administrator sign-in |
| `/admin` | Dashboard |

## Managing live inventory

Administrators should use the dashboard, not source code:

1. **Categories** → add the real vehicle categories.
2. **Tyres → Add Tyre** → enter name, size, brand, model, category, price (GHS) and stock.
3. Optional: **Import CSV** using `public/templates/tyres-import-template.csv`.
4. Remove demo stock with **SQL Editor**:

```sql
delete from public.mm_tyres where is_sample = true;
```

(`supabase/sql/remove_sample_data.sql`)

## Security model

- Passwords are hashed by Supabase Auth. They are never stored in `public.users` and never shown in the UI.
- `role` is stored on `public.users`. User-editable `user_metadata` is not used for authorization.
- RLS allows public read of the catalogue. Only active admins can insert, update or delete tyres, categories, settings and users.
- Proxy + layouts block customers from `/admin` routes.

## Scripts

```bash
npm run dev      # development server
npm run build    # production build
npm run start    # run production build
npm run lint     # eslint
npm test         # unit tests
```

## Project structure

```
src/app              Pages, layouts, API routes
src/components       Reusable UI, layouts, tyre cards/forms
src/lib              Auth, formatting, validation, CSV, Supabase clients
supabase/migrations  Database schema and sample data
public/templates     CSV import template
```
