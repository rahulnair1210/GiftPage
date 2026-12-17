-- Run once to turn on replies from the Gifts section (Dashboard -> SQL Editor -> New query -> paste -> Run). Safe to run again.

-- Replies: one row each time the birthday person sends back the Gifts form (ticked options + an optional note).
-- Deleted together with its gift.
create table if not exists public.responses (
  id         bigint generated always as identity primary key,
  gift_id    text not null references public.gifts(id) on delete cascade,
  choices    jsonb not null default '[]'::jsonb,
  note       text,
  created_at timestamptz not null default now()
);
create index if not exists responses_gift_idx on public.responses (gift_id, created_at desc);
-- Lock it down: with RLS on and no policies, only the server (service role key) can read or write.
alter table public.responses enable row level security;
