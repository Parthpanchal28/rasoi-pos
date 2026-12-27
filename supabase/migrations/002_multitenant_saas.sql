-- RasoiPOS v2: Multi-Tenant SaaS Migration
-- Run this in your Supabase SQL Editor to support multiple restaurants,
-- mobile-number + PIN login for Owners & Staff, and Monthly/Yearly plans.

create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tagline text null,
  address text null,
  phone text not null,
  gstin text null,
  default_gst_percent integer not null default 5,
  plan text not null default 'trial' check (plan in ('trial', 'monthly', 'yearly')),
  plan_status text not null default 'active' check (plan_status in ('active', 'expired', 'suspended')),
  plan_expires_at timestamptz null default (now() + interval '14 days'),
  created_at timestamptz not null default now()
);

-- Add phone & restaurant_id to profiles for Mobile + PIN login
alter table public.profiles add column if not exists restaurant_id uuid references public.restaurants(id) on delete cascade;
alter table public.profiles add column if not exists phone text;
create unique index if not exists idx_profiles_phone_unique on public.profiles(phone) where phone is not null;

-- Add restaurant_id to all tenant tables
alter table public.restaurant_tables add column if not exists restaurant_id uuid references public.restaurants(id) on delete cascade;
alter table public.menu_categories add column if not exists restaurant_id uuid references public.restaurants(id) on delete cascade;
alter table public.menu_items add column if not exists restaurant_id uuid references public.restaurants(id) on delete cascade;
alter table public.customers add column if not exists restaurant_id uuid references public.restaurants(id) on delete cascade;
alter table public.orders add column if not exists restaurant_id uuid references public.restaurants(id) on delete cascade;
alter table public.kots add column if not exists restaurant_id uuid references public.restaurants(id) on delete cascade;

-- RLS for restaurants table
alter table public.restaurants enable row level security;
drop policy if exists "Allow POS read/write restaurants" on public.restaurants;
create policy "Allow POS read/write restaurants" on public.restaurants for all using (true) with check (true);

do $$
begin
  alter publication supabase_realtime add table public.restaurants;
exception when duplicate_object then null;
end $$;
