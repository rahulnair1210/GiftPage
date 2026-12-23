-- Run once to turn on the visit log (Dashboard -> SQL Editor -> New query -> paste -> Run). Safe to run again.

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
-- add the location columns if the table was made before this update:
alter table public.visits add column if not exists location text;
alter table public.visits add column if not exists country text;
-- how far the visitor scrolled: the furthest page they reached, out of how many:
alter table public.visits add column if not exists page integer;
alter table public.visits add column if not exists pages integer;
