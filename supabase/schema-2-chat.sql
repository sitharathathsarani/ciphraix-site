-- Run in Supabase > SQL Editor (after schema.sql)
create table if not exists public.chat_messages (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  session_id  text not null check (char_length(session_id) <= 64),
  role        text not null check (role in ('user','assistant')),
  content     text not null check (char_length(content) <= 4000),
  ip_hash     text
);
create index if not exists chat_messages_session_idx on public.chat_messages (session_id, created_at);
create index if not exists chat_messages_iphash_idx  on public.chat_messages (ip_hash, created_at desc);
create index if not exists chat_messages_created_idx on public.chat_messages (created_at desc);

-- Locked down: only the server-side service_role key can touch it
alter table public.chat_messages enable row level security;
