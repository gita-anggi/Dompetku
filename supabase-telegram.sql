-- Jalankan di Supabase > SQL Editor (aman dijalankan ulang)
create table if not exists finance_data(
 user_id uuid primary key references auth.users on delete cascade,
 data jsonb not null,
 updated_at timestamptz default now());
alter table finance_data enable row level security;
drop policy if exists "own data" on finance_data;
create policy "own data" on finance_data for all
 using(auth.uid()=user_id) with check(auth.uid()=user_id);

create table if not exists tg_codes(
 code text primary key,
 user_id uuid not null references auth.users on delete cascade,
 created_at timestamptz default now());
create table if not exists tg_links(
 chat_id bigint primary key,
 user_id uuid not null references auth.users on delete cascade);
alter table tg_codes enable row level security;
alter table tg_links enable row level security;
drop policy if exists "own codes" on tg_codes;
create policy "own codes" on tg_codes for insert with check(auth.uid()=user_id);
