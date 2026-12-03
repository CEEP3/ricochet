-- =====================================================================
-- Ricochet : amis (à coller une fois dans Supabase > SQL Editor, puis "Run")
-- On ajoute un ami par son pseudo, sans demande à accepter (comme « suivre »).
-- =====================================================================
create table if not exists public.friends (
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
create index if not exists friends_friend on public.friends (friend_id);
alter table public.friends enable row level security;
drop policy if exists "mes amis" on public.friends;
create policy "mes amis" on public.friends for select to authenticated using (user_id = auth.uid());
grant select on public.friends to authenticated;
revoke insert, update, delete on public.friends from anon, authenticated;

create or replace function public.add_friend(p text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); f public.profiles;
begin
  if uid is null then raise exception 'Connecte-toi pour ajouter des amis.'; end if;
  select * into f from public.profiles where lower(pseudo) = lower(trim(p));
  if not found then raise exception 'Aucun joueur ne s''appelle « % ».', trim(p); end if;
  if f.id = uid then raise exception 'C''est toi !'; end if;
  if (select count(*) from public.friends where user_id = uid) >= 200 then raise exception 'Tu as déjà 200 amis.'; end if;
  insert into public.friends (user_id, friend_id) values (uid, f.id) on conflict do nothing;
  return f.pseudo;
end $$;

create or replace function public.remove_friend(p text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Non connecté.'; end if;
  delete from public.friends fr using public.profiles pr
  where fr.user_id = auth.uid() and fr.friend_id = pr.id and lower(pr.pseudo) = lower(trim(p));
end $$;

create or replace function public.my_friends()
returns table (pseudo text, equipped jsonb, xp bigint, rating int, rounds int, wins int, streak int, last_played timestamptz, week_points bigint, follows_me boolean)
language sql stable security definer set search_path = public as $$
  select pr.pseudo, pr.equipped, pr.xp, pr.rating, pr.rounds, pr.wins, pr.streak,
    (select max(r.created_at) from public.rounds r where r.user_id = pr.id),
    coalesce((select sum(r.score) from public.rounds r where r.user_id = pr.id and r.day >= public.ricochet_week()
              and r.mode not in ('custom', 'challenge', 'multi-custom')), 0)::bigint,
    exists (select 1 from public.friends b where b.user_id = pr.id and b.friend_id = auth.uid())
  from public.friends f join public.profiles pr on pr.id = f.friend_id
  where f.user_id = auth.uid()
  order by pr.rating desc;
$$;

revoke execute on function public.add_friend(text), public.remove_friend(text), public.my_friends() from public, anon;
grant execute on function public.add_friend(text), public.remove_friend(text), public.my_friends() to authenticated;
