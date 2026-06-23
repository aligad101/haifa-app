-- ============================================================
-- HAIFA LOYALTY APP — Supabase Schema
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- 1. PROFILES (extends Supabase auth.users)
create table public.profiles (
  id            uuid references auth.users(id) on delete cascade primary key,
  name          text not null,
  email         text not null,
  birthday      date,
  points        integer not null default 0,
  tier          text not null default 'free' check (tier in ('free','regular','gold')),
  role          text not null default 'customer' check (role in ('customer','admin')),
  referral_code text unique,
  referred_by   text,
  created_at    timestamptz default now()
);

-- 2. TRANSACTIONS
create table public.transactions (
  id         bigserial primary key,
  user_id    uuid references public.profiles(id) on delete cascade,
  type       text not null check (type in ('earn','redeem','send','receive','bonus')),
  points     integer not null,
  note       text,
  created_at timestamptz default now()
);

-- 3. Enable Row Level Security
alter table public.profiles    enable row level security;
alter table public.transactions enable row level security;

-- 4. RLS Policies — customers see only their own data
create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

create policy "Users can view own transactions"
  on public.transactions for select using (auth.uid() = user_id);

create policy "Users can insert own transactions"
  on public.transactions for insert with check (auth.uid() = user_id);

-- 5. Admin policy — admins can read/write everything
create policy "Admins can do everything on profiles"
  on public.profiles for all using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "Admins can do everything on transactions"
  on public.transactions for all using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

-- ============================================================
-- HOW TO CREATE AN ADMIN ACCOUNT
-- 1. Sign up normally in the app with your friend's email
-- 2. Run this query (replace the email):
--
--   update public.profiles set role = 'admin'
--   where email = 'owner@haifacafe.ca';
--
-- The app will automatically show the admin dashboard.
-- ============================================================

-- ============================================================
-- RUN THIS IF YOU ALREADY HAVE THE TABLES (adds new columns)
-- ============================================================
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists avatar_url text;

-- Add last_seen column (run this in SQL Editor)
alter table public.profiles add column if not exists last_seen date;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists phone text;

-- ============================================================
-- UNIQUE CONSTRAINTS — run in SQL Editor to prevent duplicates
-- ============================================================
alter table public.profiles add column if not exists last_seen date;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists phone text;

-- Enforce unique email and phone at database level
alter table public.profiles drop constraint if exists profiles_email_unique;
alter table public.profiles drop constraint if exists profiles_phone_unique;
alter table public.profiles add constraint profiles_email_unique unique (email);
alter table public.profiles add constraint profiles_phone_unique unique (phone);

-- ============================================================
-- ENABLE REAL-TIME (run this in SQL Editor)
-- ============================================================
alter publication supabase_realtime add table public.profiles;
alter publication supabase_realtime add table public.transactions;

-- ============================================================
-- PENDING REWARDS TABLE (run once in SQL Editor)
-- ============================================================
create table if not exists public.pending_rewards (
  id          bigserial primary key,
  user_id     uuid references public.profiles(id) on delete cascade,
  reward_name text not null,
  status      text not null default 'pending' check (status in ('pending','used')),
  created_at  timestamptz default now()
);
alter table public.pending_rewards disable row level security;

-- ============================================================
-- PROMO CODES SYSTEM (run in SQL Editor)
-- ============================================================
create table if not exists public.promo_codes (
  id          bigserial primary key,
  code        text not null unique,
  reward_pts  integer not null default 0,
  description text,
  expires_at  timestamptz,
  max_uses    integer default null, -- null = unlimited
  uses        integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz default now()
);

create table if not exists public.used_promos (
  id         bigserial primary key,
  user_id    uuid references public.profiles(id) on delete cascade,
  code       text not null,
  used_at    timestamptz default now(),
  unique(user_id, code)  -- prevents same user using same code twice
);

alter table public.promo_codes disable row level security;
alter table public.used_promos disable row level security;

-- Sample promo codes to test with
insert into public.promo_codes (code, reward_pts, description, expires_at, max_uses)
values 
  ('WELCOME50',  50,  'Welcome bonus',        '2027-01-01', null),
  ('HAIFA100',   100, 'Grand opening special', '2026-12-31', 200),
  ('SUMMER25',   25,  'Summer promo',          '2026-09-01', null)
on conflict (code) do nothing;

-- ============================================================
-- ORDERS TABLE (run in SQL Editor)
-- ============================================================
create table if not exists public.orders (
  id           bigserial primary key,
  user_id      uuid references public.profiles(id) on delete cascade,
  order_number integer not null,
  items        jsonb not null default '[]',
  pickup_time  text,
  total        numeric(10,2),
  status       text not null default 'pending' check (status in ('pending','ready','done','cancelled')),
  created_at   timestamptz default now()
);
alter table public.orders disable row level security;

-- ============================================================
-- FULL ORDERING SYSTEM SCHEMA
-- ============================================================

-- Orders table (enhanced)
create table if not exists public.orders (
  id              bigserial primary key,
  user_id         uuid references public.profiles(id) on delete cascade,
  order_number    integer not null,
  items           jsonb not null default '[]',
  pickup_time     text,
  pickup_type     text default 'asap' check (pickup_type in ('asap','scheduled')),
  priority_fee    numeric(10,2) default 0,
  subtotal        numeric(10,2),
  tax             numeric(10,2),
  total           numeric(10,2),
  payment_method  text default 'pay_at_store',
  payment_status  text default 'pending' check (payment_status in ('pending','paid','refunded','partially_refunded')),
  status          text not null default 'received' check (status in ('received','preparing','ready','completed','cancelled','expired')),
  points_awarded  integer default 0,
  special_note    text,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

-- Order status history
create table if not exists public.order_status_history (
  id         bigserial primary key,
  order_id   bigint references public.orders(id) on delete cascade,
  status     text not null,
  note       text,
  created_at timestamptz default now()
);

-- Refund requests
create table if not exists public.refund_requests (
  id            bigserial primary key,
  order_id      bigint references public.orders(id) on delete cascade,
  user_id       uuid references public.profiles(id) on delete cascade,
  reason        text not null,
  comments      text,
  photos        jsonb default '[]',
  status        text default 'pending' check (status in ('pending','approved_full','approved_partial','store_credit','rejected')),
  refund_amount numeric(10,2),
  admin_note    text,
  created_at    timestamptz default now(),
  resolved_at   timestamptz
);

-- Support tickets
create table if not exists public.support_tickets (
  id           bigserial primary key,
  user_id      uuid references public.profiles(id) on delete cascade,
  order_id     bigint references public.orders(id) on delete set null,
  ticket_number text unique,
  subject      text not null,
  status       text default 'open' check (status in ('open','in_progress','waiting_customer','resolved','closed')),
  priority     text default 'normal' check (priority in ('low','normal','high','urgent')),
  created_at   timestamptz default now(),
  updated_at   timestamptz default now()
);

-- Support messages (live chat)
create table if not exists public.support_messages (
  id         bigserial primary key,
  ticket_id  bigint references public.support_tickets(id) on delete cascade,
  sender_id  uuid references public.profiles(id) on delete set null,
  is_staff   boolean default false,
  message    text not null,
  read_at    timestamptz,
  created_at timestamptz default now()
);

-- Notifications
create table if not exists public.notifications (
  id         bigserial primary key,
  user_id    uuid references public.profiles(id) on delete cascade,
  title      text not null,
  body       text not null,
  type       text default 'info' check (type in ('order','points','refund','support','promo','info')),
  data       jsonb default '{}',
  read_at    timestamptz,
  created_at timestamptz default now()
);

-- Menu items (for admin management)
create table if not exists public.menu_items (
  id           bigserial primary key,
  category     text not null,
  name         text not null,
  price_r      numeric(10,2),
  price_l      numeric(10,2),
  flavors      jsonb default '[]',
  addons       jsonb default '[]',
  available    boolean default true,
  created_at   timestamptz default now()
);

-- Audit logs
create table if not exists public.audit_logs (
  id         bigserial primary key,
  actor_id   uuid references public.profiles(id) on delete set null,
  action     text not null,
  entity     text,
  entity_id  text,
  details    jsonb default '{}',
  created_at timestamptz default now()
);

-- Enable RLS off for all new tables
alter table public.orders disable row level security;
alter table public.order_status_history disable row level security;
alter table public.refund_requests disable row level security;
alter table public.support_tickets disable row level security;
alter table public.support_messages disable row level security;
alter table public.notifications disable row level security;
alter table public.menu_items disable row level security;
alter table public.audit_logs disable row level security;

-- Enable realtime
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.support_messages;
alter publication supabase_realtime add table public.order_status_history;
