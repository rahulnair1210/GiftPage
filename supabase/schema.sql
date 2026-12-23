-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.

create table if not exists public.gifts (
  id              text primary key,
  edit_key_hash   text not null,
  status          text not null default 'draft' check (status in ('draft','pending','paid','disabled')),
  slug            text unique,
  pending_slug    text,
  config          jsonb not null default '{}'::jsonb,
  unlock_at       timestamptz,
  email           text,
  phone           text,
  amount          integer,
  currency        text default 'INR',
  order_id        text unique,
  payment_id      text,
  photo_paths     jsonb not null default '[]'::jsonb,
  paid_at         timestamptz,
  emailed_at      timestamptz,
  expires_at      timestamptz,
  disabled_reason text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists gifts_status_updated_idx on public.gifts (status, updated_at);
create index if not exists gifts_expires_idx on public.gifts (expires_at) where status = 'paid';
create index if not exists gifts_pending_slug_idx on public.gifts (pending_slug) where status = 'pending';

create table if not exists public.reports (
  id         bigint generated always as identity primary key,
  slug       text not null,
  reason     text,
  details    text,
  created_at timestamptz not null default now()
);

-- Lock the tables: with RLS on and no policies, only the server (service role key) can read or write.
alter table public.gifts   enable row level security;
alter table public.reports enable row level security;

-- Public bucket for gift photos. File names are random, and the server only reveals URLs after a gift opens.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gift-photos', 'gift-photos', true, 62914560, array['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/ogg','audio/webm','video/mp4','video/webm','video/quicktime'])
on conflict (id) do nothing;

-- Lets the server check how much storage is used before accepting an upload.
create or replace function public.gift_storage_used(p_bucket text default 'gift-photos')
returns bigint
language sql
security definer
set search_path = ''
as $$
  select coalesce(sum((metadata->>'size')::bigint), 0)::bigint
  from storage.objects
  where bucket_id = p_bucket;
$$;
revoke all on function public.gift_storage_used(text) from public, anon, authenticated;
grant execute on function public.gift_storage_used(text) to service_role;

-- Visit log: one row each time a published gift link is opened ('view') or the gift itself is opened ('open').
-- Stores time and a device description only (no IP address, no location). Deleted together with its gift.
create table if not exists public.visits (
  id         bigint generated always as identity primary key,
  gift_id    text not null references public.gifts(id) on delete cascade,
  event      text not null check (event in ('view','open')),
  device     text,
  os         text,
  browser    text,
  location   text,
  country    text,
  created_at timestamptz not null default now()
);
create index if not exists visits_gift_idx on public.visits (gift_id, created_at desc);
alter table public.visits enable row level security;
