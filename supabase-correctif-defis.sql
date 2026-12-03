-- Correctif : calcul des défis (à exécuter une fois dans SQL Editor)
create or replace function public.quest_progress(uid uuid, q public.quest_defs) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  since date := case when q.period = 'day' then public.ricochet_today() else public.ricochet_week() end;
  n bigint;
  lim int := case when q.param ~ '^[0-9]+$' then q.param::int else 0 end;   -- seuil numérique éventuel
  page text := coalesce(q.param, '');                                       -- page à visiter éventuelle
begin
  select case q.kind
    when 'wins' then count(*) filter (where won and mode not in ('custom', 'challenge', 'multi-custom'))
    when 'fast' then count(*) filter (where won and clicks <= lim and mode not in ('custom', 'challenge', 'multi-custom'))
    when 'quick' then count(*) filter (where won and elapsed_ms <= lim * 1000 and mode not in ('custom', 'challenge', 'multi-custom'))
    when 'points' then coalesce(sum(score) filter (where mode not in ('custom', 'challenge', 'multi-custom')), 0)
    when 'daily' then count(*) filter (where won and mode = 'daily')
    when 'multi' then count(*) filter (where mode in ('multi', 'multi-custom'))
    when 'multi_first' then count(*) filter (where won and rank = 1 and players > 1 and mode in ('multi', 'multi-custom'))
    when 'noback' then count(*) filter (where won and clicks = cardinality(path) - 1 and mode not in ('custom', 'challenge', 'multi-custom'))
    when 'hard' then count(*) filter (where won and mode in ('normal', 'expert'))
    when 'visit' then count(*) filter (where page = any(path))
    else 0 end
  into n
  from public.rounds where user_id = uid and day >= since;
  return least(n, 2000000000)::int;
end $$;

revoke execute on function public.quest_progress(uuid, public.quest_defs) from public, anon;
