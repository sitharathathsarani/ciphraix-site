-- Run this in Supabase Dashboard > SQL Editor > New query > Run
create table if not exists public.contact_messages (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name)    between 1 and 100),
  email       text not null check (char_length(email)   between 5 and 200),
  message     text not null check (char_length(message) between 5 and 5000),
  ip_hash     text,
  status      text not null default 'new'  -- new | replied | closed
);

create index if not exists contact_messages_created_idx on public.contact_messages (created_at desc);
create index if not exists contact_messages_iphash_idx  on public.contact_messages (ip_hash, created_at desc);

-- Lock the table: RLS on + NO policies = public/anon key can't read or write.
-- Only the server-side service_role key (used in the Netlify Function) can.
alter table public.contact_messages enable row level security;
