-- PENDING: kept out of supabase/migrations on purpose, because every Vercel build (previews included) runs
-- scripts/pre-deploy.mjs, which applies that folder to the production database. Move this file into
-- supabase/migrations/ in the commit that turns module billing on.
-- Pick-your-modules CRM plan (2026-12-12): which modules each CRM account pays for, and the Stripe subscription that
-- bills them. Written only by the server (service role) from lib/saas/crm-modules-server.ts; the browser never reads
-- this table directly, so RLS is on with no policies.
create table if not exists public.location_modules (
  location_id            text primary key,
  company_id             text,
  modules                text[] not null default '{}',
  stripe_customer_id     text,
  stripe_subscription_id text,
  status                 text,
  updated_by             text,
  updated_at             timestamptz not null default now()
);
create index if not exists location_modules_company_idx on public.location_modules (company_id);
create index if not exists location_modules_subscription_idx on public.location_modules (stripe_subscription_id);
alter table public.location_modules enable row level security;

-- Prices are settings, not code (Critical Rule #1). One row per module, cents per month. A module with no row uses the
-- default in lib/saas/crm-modules.ts. (bot_settings in this database is the LinkedIn bot's per-user table, not a
-- key/value store, so prices get their own small table.) Seeded only where a row is missing, so an edited price is
-- never overwritten by a re-run.
create table if not exists public.crm_module_prices (
  module_key  text primary key,
  price_cents integer not null check (price_cents >= 0 and price_cents <= 100000),
  updated_at  timestamptz not null default now()
);
alter table public.crm_module_prices enable row level security;
insert into public.crm_module_prices (module_key, price_cents) values
  ('core', 900), ('texting', 700), ('missed-call', 300), ('web-chat', 300), ('social-inbox', 300), ('google-business', 400),
  ('email-marketing', 700), ('social-planner', 500), ('reputation', 500), ('links-qr', 200), ('pipelines', 500), ('forms', 400),
  ('payments', 600), ('sites', 900), ('blogs', 300), ('automation', 900), ('courses', 700), ('communities', 500),
  ('affiliates', 500), ('influencers', 300), ('ai', 1500)
on conflict (module_key) do nothing;
