-- Ricochet : installation du multijoueur dans Supabase
-- À coller une seule fois dans Supabase > SQL Editor, puis cliquer sur "Run".

create table if not exists public.ricochet_messages (
  id bigint generated always as identity primary key,
  code text not null check (code ~ '^[A-Z0-9]{4}$'),
  sender text not null check (char_length(sender) <= 40),
  payload jsonb not null check (pg_column_size(payload) <= 8000),
  created_at timestamptz not null default now()
);
create index if not exists ricochet_messages_code_id on public.ricochet_messages (code, id);
create index if not exists ricochet_messages_created on public.ricochet_messages (created_at);

-- Tout le monde peut lire et envoyer des messages de salon, personne ne peut les modifier.
alter table public.ricochet_messages enable row level security;
drop policy if exists "ricochet lecture" on public.ricochet_messages;
drop policy if exists "ricochet envoi" on public.ricochet_messages;
create policy "ricochet lecture" on public.ricochet_messages for select to anon, authenticated using (true);
create policy "ricochet envoi" on public.ricochet_messages for insert to anon, authenticated with check (true);
grant select, insert on public.ricochet_messages to anon, authenticated;
grant usage, select on sequence public.ricochet_messages_id_seq to anon, authenticated;

-- Ménage automatique : les messages de plus de 6 heures sont effacés de temps en temps.
create or replace function public.ricochet_cleanup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if random() < 0.02 then
    delete from public.ricochet_messages where created_at < now() - interval '6 hours';
  end if;
  return null;
end $$;
drop trigger if exists ricochet_cleanup on public.ricochet_messages;
create trigger ricochet_cleanup after insert on public.ricochet_messages
  for each statement execute function public.ricochet_cleanup();
