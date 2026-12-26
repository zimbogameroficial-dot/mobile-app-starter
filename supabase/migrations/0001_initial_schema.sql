-- VEKI initial schema. Apply in Supabase SQL Editor.
-- Never expose service_role keys in the browser.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  category text not null check (category in ('appearance','body','mindset')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  completed_on date not null default current_date,
  created_at timestamptz not null default now(),
  unique (habit_id, completed_on)
);

create table if not exists public.user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  updated_at timestamptz not null default now()
);

-- Subscription state is server-managed only. Clients may read their own row,
-- but must never be allowed to grant or modify Premium access.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','premium')),
  status text not null default 'inactive' check (status in ('inactive','pending','active','past_due','canceled','expired')),
  billing_period text check (billing_period in ('monthly','yearly')),
  current_period_end timestamptz,
  provider_customer_id text,
  provider_subscription_id text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.user_progress enable row level security;
alter table public.subscriptions enable row level security;

create policy "Profiles: read own" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "Profiles: create own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);
create policy "Profiles: update own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "Habits: manage own" on public.habits
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Habit logs: manage own" on public.habit_logs
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Progress: read own" on public.user_progress
  for select to authenticated using (auth.uid() = user_id);
create policy "Subscriptions: read own" on public.subscriptions
  for select to authenticated using (auth.uid() = user_id);

-- No client INSERT/UPDATE/DELETE policy for progress or subscriptions.
-- Create/update these records only through trusted server-side functions
-- after validating the authenticated user or payment provider webhook.
