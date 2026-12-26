-- RasoiPOS: Restaurant POS & Live KOT Schema
-- Run this migration in your Supabase SQL Editor or via `supabase db push`

create extension if not exists "pgcrypto";

-- 1. Profiles (Staff & Roles)
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  role text not null check (role in ('admin', 'waiter', 'kitchen')),
  pin text not null check (char_length(pin) >= 4),
  created_at timestamptz not null default now()
);

-- 2. Restaurant Tables
create table if not exists public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  seats integer not null default 4,
  status text not null default 'available' check (status in ('available', 'occupied', 'billing')),
  active_order_id uuid null,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

-- 3. Menu Categories
create table if not exists public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Menu Items
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.menu_categories(id) on delete cascade,
  name text not null,
  price numeric(10, 2) not null check (price >= 0),
  is_veg boolean not null default true,
  is_available boolean not null default true,
  description text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_menu_items_category on public.menu_items(category_id);

-- 5. Customers (CRM)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  total_visits integer not null default 0,
  total_spent numeric(12, 2) not null default 0,
  last_visit_at timestamptz null,
  created_at timestamptz not null default now()
);

-- 6. Orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number serial,
  table_id uuid null references public.restaurant_tables(id) on delete set null,
  order_type text not null default 'dine_in' check (order_type in ('dine_in', 'takeaway')),
  customer_id uuid null references public.customers(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'paid', 'cancelled')),
  subtotal numeric(10, 2) not null default 0,
  discount numeric(10, 2) not null default 0,
  discount_type text not null default 'flat' check (discount_type in ('flat', 'percent')),
  gst_percent numeric(5, 2) not null default 5,
  total numeric(10, 2) not null default 0,
  payment_mode text null check (payment_mode in ('upi', 'cash', 'card', 'split')),
  split_details jsonb null,
  created_by text null,
  created_at timestamptz not null default now(),
  paid_at timestamptz null
);

-- Link restaurant_tables.active_order_id -> orders.id
alter table public.restaurant_tables
  drop constraint if exists fk_restaurant_tables_active_order;
alter table public.restaurant_tables
  add constraint fk_restaurant_tables_active_order
  foreign key (active_order_id) references public.orders(id) on delete set null;

create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_created_at on public.orders(created_at desc);

-- 7. Kitchen Order Tickets (KOTs)
create table if not exists public.kots (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  kot_number integer not null,
  status text not null default 'pending' check (status in ('pending', 'preparing', 'ready', 'cancelled')),
  cancel_reason text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_kots_order_id on public.kots(order_id);
create index if not exists idx_kots_status_created on public.kots(status, created_at asc);

-- 8. KOT Line Items
create table if not exists public.kot_items (
  id uuid primary key default gen_random_uuid(),
  kot_id uuid not null references public.kots(id) on delete cascade,
  menu_item_id uuid null references public.menu_items(id) on delete set null,
  item_name text not null,
  price numeric(10, 2) not null check (price >= 0),
  quantity integer not null check (quantity > 0),
  notes text null,
  is_done boolean not null default false,
  is_veg boolean not null default true
);

create index if not exists idx_kot_items_kot_id on public.kot_items(kot_id);

-- Helper trigger to update updated_at
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_restaurant_tables_updated_at on public.restaurant_tables;
create trigger trg_restaurant_tables_updated_at
  before update on public.restaurant_tables
  for each row execute function public.set_updated_at();

drop trigger if exists trg_menu_items_updated_at on public.menu_items;
create trigger trg_menu_items_updated_at
  before update on public.menu_items
  for each row execute function public.set_updated_at();

drop trigger if exists trg_kots_updated_at on public.kots;
create trigger trg_kots_updated_at
  before update on public.kots
  for each row execute function public.set_updated_at();

-- Enable Row Level Security (permissive starter policies for LAN/PIN-based POS;
-- tighten with auth.uid() checks when enabling Supabase Auth email logins)
alter table public.profiles enable row level security;
alter table public.restaurant_tables enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.kots enable row level security;
alter table public.kot_items enable row level security;

create policy "Allow POS read/write profiles" on public.profiles for all using (true) with check (true);
create policy "Allow POS read/write tables" on public.restaurant_tables for all using (true) with check (true);
create policy "Allow POS read/write categories" on public.menu_categories for all using (true) with check (true);
create policy "Allow POS read/write menu_items" on public.menu_items for all using (true) with check (true);
create policy "Allow POS read/write customers" on public.customers for all using (true) with check (true);
create policy "Allow POS read/write orders" on public.orders for all using (true) with check (true);
create policy "Allow POS read/write kots" on public.kots for all using (true) with check (true);
create policy "Allow POS read/write kot_items" on public.kot_items for all using (true) with check (true);

-- Enable Realtime Replication
do $$
begin
  alter publication supabase_realtime add table public.restaurant_tables;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.kots;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.kot_items;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.menu_items;
exception when duplicate_object then null;
end $$;
