-- =====================================================================
-- Ricochet : comptes, progression, défis, badges et boutique
-- À coller une seule fois dans Supabase > SQL Editor, puis "Run".
-- Le script peut être relancé sans risque (il ne supprime aucune donnée).
-- =====================================================================

-- ---------- Profils (un par compte) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text not null check (pseudo ~ '^[A-Za-z0-9_-]{3,20}$'),
  created_at timestamptz not null default now(),
  xp bigint not null default 0,
  coins bigint not null default 0,
  rating int not null default 1000,
  peak int not null default 1000,
  rounds int not null default 0,
  wins int not null default 0,
  total_score bigint not null default 0,
  best int not null default 0,
  streak int not null default 0,
  best_streak int not null default 0,
  last_win_day date,
  badges text[] not null default '{}',
  equipped jsonb not null default '{}'::jsonb
);
create unique index if not exists profiles_pseudo_unique on public.profiles (lower(pseudo));
create index if not exists profiles_rating on public.profiles (rating desc);

-- ---------- Manches jouées par les joueurs connectés ----------
create table if not exists public.rounds (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  day date not null default (now() at time zone 'Europe/Paris')::date,
  mode text not null,
  start_title text not null,
  target_title text not null,
  path text[] not null,
  clicks int not null,
  elapsed_ms int not null,
  cheats int not null default 0,
  won boolean not null,
  rank int,
  players int,
  score int not null
);
create index if not exists rounds_user on public.rounds (user_id, created_at desc);
create index if not exists rounds_day on public.rounds (day, mode);

-- ---------- Boutique ----------
create table if not exists public.shop_items (
  id text primary key,
  kind text not null check (kind in ('trail', 'theme', 'frame', 'title', 'effect')),
  name text not null,
  price int not null default 0,          -- 0 = gratuit une fois les conditions remplies
  min_level int not null default 1,
  badge text,                            -- badge requis (sinon null)
  sort int not null default 0
);
create table if not exists public.owned_items (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null references public.shop_items(id),
  bought_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

-- ---------- Défis quotidiens et hebdomadaires ----------
create table if not exists public.quest_defs (
  key text primary key,
  period text not null check (period in ('day', 'week')),
  label text not null,
  kind text not null,
  goal int not null,
  param text,
  reward_coins int not null,
  reward_xp int not null
);
create table if not exists public.quest_claims (
  user_id uuid not null references public.profiles(id) on delete cascade,
  quest_key text not null,
  period_start date not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, quest_key, period_start)
);

-- ---------- Accès : lecture publique des classements, écriture uniquement via les fonctions ----------
alter table public.profiles enable row level security;
alter table public.rounds enable row level security;
alter table public.shop_items enable row level security;
alter table public.owned_items enable row level security;
alter table public.quest_defs enable row level security;
alter table public.quest_claims enable row level security;

drop policy if exists "profils publics" on public.profiles;
create policy "profils publics" on public.profiles for select to anon, authenticated using (true);
drop policy if exists "manches publiques" on public.rounds;
create policy "manches publiques" on public.rounds for select to anon, authenticated using (true);
drop policy if exists "boutique publique" on public.shop_items;
create policy "boutique publique" on public.shop_items for select to anon, authenticated using (true);
drop policy if exists "défis publics" on public.quest_defs;
create policy "défis publics" on public.quest_defs for select to anon, authenticated using (true);
drop policy if exists "mes objets" on public.owned_items;
create policy "mes objets" on public.owned_items for select to authenticated using (user_id = auth.uid());
drop policy if exists "mes défis" on public.quest_claims;
create policy "mes défis" on public.quest_claims for select to authenticated using (user_id = auth.uid());

grant select on public.profiles, public.rounds, public.shop_items, public.quest_defs to anon, authenticated;
grant select on public.owned_items, public.quest_claims to authenticated;
revoke insert, update, delete on public.profiles, public.rounds, public.shop_items, public.owned_items, public.quest_defs, public.quest_claims from anon, authenticated;

-- ---------- Création du profil à l'inscription ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, pseudo) values (new.id, new.raw_user_meta_data ->> 'pseudo');
  return new;
end $$;
drop trigger if exists ricochet_new_user on auth.users;
create trigger ricochet_new_user after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.pseudo_available(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select p ~ '^[A-Za-z0-9_-]{3,20}$' and not exists (select 1 from public.profiles where lower(pseudo) = lower(p));
$$;

-- ---------- Outils ----------
create or replace function public.ricochet_today() returns date
language sql stable as $$ select (now() at time zone 'Europe/Paris')::date $$;
create or replace function public.ricochet_week() returns date
language sql stable as $$ select date_trunc('week', (now() at time zone 'Europe/Paris'))::date $$;
-- XP nécessaire pour atteindre le niveau L : 250 × L × (L − 1)
create or replace function public.ricochet_level(xp bigint) returns int
language sql immutable as $$ select greatest(1, floor((1 + sqrt(1 + xp / 62.5)) / 2)::int) $$;

-- Défis actifs : 3 quotidiens et 3 hebdomadaires, tirés chaque jour / chaque semaine
create or replace function public.active_quests() returns setof public.quest_defs
language sql stable security definer set search_path = public as $$
  (select * from public.quest_defs where period = 'day' order by md5(key || public.ricochet_today()::text) limit 3)
  union all
  (select * from public.quest_defs where period = 'week' order by md5(key || public.ricochet_week()::text) limit 3);
$$;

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

-- ---------- Enregistrer une manche : tous les gains sont calculés ici ----------
create or replace function public.submit_round(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  prof public.profiles;
  v_mode text := p ->> 'mode';
  v_start text := left(p ->> 'start', 200);
  v_target text := left(p ->> 'target', 200);
  v_path text[];
  v_clicks int := greatest(0, coalesce((p ->> 'clicks')::int, 0));
  v_ms int := greatest(0, coalesce((p ->> 'elapsed')::int, 0));
  v_cheats int := greatest(0, least(50, coalesce((p ->> 'cheats')::int, 0)));
  v_won boolean := coalesce((p ->> 'won')::boolean, false);
  v_rank int := nullif((p ->> 'rank')::int, 0);
  v_players int := nullif((p ->> 'players')::int, 0);
  v_custom boolean;
  v_today date := public.ricochet_today();
  tf float; cf float; v_score int := 0;
  v_xp int := 0; v_coins int := 0; v_delta int := 0;
  old_level int; new_level int;
  q public.quest_defs; done_quests jsonb := '[]'::jsonb;
  new_badges text[] := '{}'; b text;
  bonus int := 0;
begin
  if uid is null then raise exception 'Connecte-toi pour enregistrer tes parties.'; end if;
  select * into prof from public.profiles where id = uid for update;
  if not found then raise exception 'Profil introuvable.'; end if;
  if v_mode not in ('facile', 'normal', 'expert', 'daily', 'custom', 'challenge', 'multi', 'multi-custom') then raise exception 'Mode inconnu.'; end if;
  select array_agg(left(x, 200)) into v_path from (select jsonb_array_elements_text(p -> 'path') x limit 300) s;
  if v_path is null or cardinality(v_path) < 1 then raise exception 'Chemin manquant.'; end if;
  if v_path[1] <> v_start then raise exception 'Chemin incohérent.'; end if;
  if v_won and (cardinality(v_path) < 2 or v_path[cardinality(v_path)] <> v_target) then raise exception 'Chemin incohérent.'; end if;
  if v_clicks < cardinality(v_path) - 1 or v_clicks > 1000 then raise exception 'Nombre de clics incohérent.'; end if;
  if v_won and v_ms < greatest(500, v_clicks * 150) then raise exception 'Partie trop rapide pour être honnête.'; end if;
  if (select count(*) from public.rounds where user_id = uid and created_at > now() - interval '1 hour') >= 80 then
    raise exception 'Trop de parties en une heure : fais une pause !';
  end if;
  v_custom := v_mode in ('custom', 'challenge', 'multi-custom');

  -- Score (même barème que le jeu)
  if v_won then
    tf := least(1, greatest(0.4, 1 - (v_ms / 1000.0 - 20) / 600));
    cf := greatest(0.5, 1 - 0.1 * floor(greatest(0, v_clicks - 1) / 5));
    if v_mode in ('multi', 'multi-custom') and v_rank is not null and v_players is not null and v_players > 1 then
      v_rank := least(greatest(v_rank, 1), v_players);
      v_score := round((3000 * (1 - (v_rank - 1)::float / v_players) + 2000 * tf) * cf * power(0.9, v_cheats));
    else
      v_score := round(5000 * tf * cf * power(0.9, v_cheats));
    end if;
  end if;

  -- Gains : les parcours choisis à la main rapportent peu (sinon on pourrait tricher facilement)
  if v_custom then
    v_xp := case when v_won then v_score / 50 else 0 end;
    v_coins := 0;
  else
    v_xp := case when v_won then v_score / 10 else 10 end;
    v_coins := case when v_won then least(50, v_score / 100) else 0 end;
    v_delta := case when v_won then round((v_score - 3500) / 60.0) else -20 end;
    if v_mode = 'daily' and exists (select 1 from public.rounds where user_id = uid and mode = 'daily' and day = v_today) then
      v_delta := 0; v_coins := 0; v_xp := v_xp / 5;   -- seule la première tentative du jour compte
    end if;
  end if;

  insert into public.rounds (user_id, mode, start_title, target_title, path, clicks, elapsed_ms, cheats, won, rank, players, score)
  values (uid, v_mode, v_start, v_target, v_path, v_clicks, v_ms, v_cheats, v_won, v_rank, v_players, v_score);

  -- Série : jours consécutifs avec au moins une manche gagnée (hors parcours perso)
  if v_won and not v_custom and (prof.last_win_day is null or prof.last_win_day < v_today) then
    prof.streak := case when prof.last_win_day = v_today - 1 then prof.streak + 1 else 1 end;
    prof.best_streak := greatest(prof.best_streak, prof.streak);
    prof.last_win_day := v_today;
    bonus := least(prof.streak, 7) * 5;
    v_coins := v_coins + bonus;
  end if;

  old_level := public.ricochet_level(prof.xp);
  prof.xp := prof.xp + v_xp;
  prof.coins := prof.coins + v_coins;
  prof.rating := greatest(0, prof.rating + v_delta);
  prof.peak := greatest(prof.peak, prof.rating);
  prof.rounds := prof.rounds + 1;
  prof.wins := prof.wins + (case when v_won then 1 else 0 end);
  prof.total_score := prof.total_score + v_score;
  if not v_custom then prof.best := greatest(prof.best, v_score); end if;

  -- Défis terminés
  for q in select * from public.active_quests() loop
    if not exists (select 1 from public.quest_claims where user_id = uid and quest_key = q.key
                   and period_start = case when q.period = 'day' then v_today else public.ricochet_week() end)
       and public.quest_progress(uid, q) >= q.goal then
      insert into public.quest_claims (user_id, quest_key, period_start)
      values (uid, q.key, case when q.period = 'day' then v_today else public.ricochet_week() end);
      prof.coins := prof.coins + q.reward_coins;
      prof.xp := prof.xp + q.reward_xp;
      v_coins := v_coins + q.reward_coins;
      v_xp := v_xp + q.reward_xp;
      done_quests := done_quests || jsonb_build_object('label', q.label, 'coins', q.reward_coins, 'xp', q.reward_xp);
    end if;
  end loop;

  -- Montée de niveau : 50 Liens par niveau gagné × niveau
  new_level := public.ricochet_level(prof.xp);
  if new_level > old_level then
    for i in old_level + 1 .. new_level loop
      prof.coins := prof.coins + 50 * i;
      v_coins := v_coins + 50 * i;
    end loop;
  end if;

  -- Badges
  foreach b in array array[
    case when v_won then 'premiere' end,
    case when v_won and not v_custom and v_ms < 30000 then 'eclair' end,
    case when v_won and not v_custom and v_clicks <= 3 then 'trois-clics' end,
    case when v_won and not v_custom and v_score >= 5000 then 'cinq-mille' end,
    case when prof.rounds >= 100 then 'centurion' end,
    case when prof.streak >= 7 then 'serie7' end,
    case when v_won and v_mode in ('multi', 'multi-custom') and v_rank = 1 and v_players > 1 then 'podium' end,
    case when new_level >= 10 then 'niveau10' end,
    case when (select count(*) from public.rounds where user_id = uid and won and mode = 'daily') >= 7 then 'fidele' end,
    case when (select count(*) from public.rounds where user_id = uid and won and clicks = cardinality(path) - 1 and mode not in ('custom', 'challenge', 'multi-custom')) >= 10 then 'sans-retour' end
  ] loop
    if b is not null and not (b = any(prof.badges)) then
      prof.badges := prof.badges || b;
      new_badges := new_badges || b;
    end if;
  end loop;

  update public.profiles set xp = prof.xp, coins = prof.coins, rating = prof.rating, peak = prof.peak, rounds = prof.rounds,
    wins = prof.wins, total_score = prof.total_score, best = prof.best, streak = prof.streak, best_streak = prof.best_streak,
    last_win_day = prof.last_win_day, badges = prof.badges
  where id = uid;

  return jsonb_build_object(
    'score', v_score, 'xp', v_xp, 'coins', v_coins, 'streak_bonus', bonus, 'rating_delta', v_delta,
    'rating', prof.rating, 'level', new_level, 'level_up', new_level > old_level,
    'quests', done_quests, 'badges', to_jsonb(new_badges), 'custom', v_custom);
end $$;

-- ---------- Défis du moment avec la progression du joueur ----------
create or replace function public.my_quests() returns table (key text, period text, label text, goal int, progress int, reward_coins int, reward_xp int, claimed boolean)
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); q public.quest_defs;
begin
  for q in select * from public.active_quests() loop
    key := q.key; period := q.period; label := q.label; goal := q.goal;
    reward_coins := q.reward_coins; reward_xp := q.reward_xp;
    progress := case when uid is null then 0 else least(public.quest_progress(uid, q), q.goal) end;
    claimed := uid is not null and exists (select 1 from public.quest_claims c where c.user_id = uid and c.quest_key = q.key
      and c.period_start = case when q.period = 'day' then public.ricochet_today() else public.ricochet_week() end);
    return next;
  end loop;
end $$;

-- ---------- Boutique : acheter et équiper ----------
create or replace function public.item_unlocked(uid uuid, it public.shop_items) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles pr where pr.id = uid
    and public.ricochet_level(pr.xp) >= it.min_level
    and (it.badge is null or it.badge = any(pr.badges)));
$$;

create or replace function public.buy_item(item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); it public.shop_items; prof public.profiles;
begin
  if uid is null then raise exception 'Connecte-toi pour acheter.'; end if;
  select * into it from public.shop_items where id = item;
  if not found then raise exception 'Objet inconnu.'; end if;
  if it.price <= 0 then raise exception 'Cet objet ne s''achète pas : il se débloque.'; end if;
  if exists (select 1 from public.owned_items where user_id = uid and item_id = item) then raise exception 'Tu as déjà cet objet.'; end if;
  if not public.item_unlocked(uid, it) then raise exception 'Niveau ou badge requis pour cet objet.'; end if;
  select * into prof from public.profiles where id = uid for update;
  if prof.coins < it.price then raise exception 'Pas assez de Liens.'; end if;
  update public.profiles set coins = coins - it.price where id = uid;
  insert into public.owned_items (user_id, item_id) values (uid, item);
  return jsonb_build_object('coins', prof.coins - it.price);
end $$;

create or replace function public.equip_item(k text, item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); it public.shop_items; eq jsonb;
begin
  if uid is null then raise exception 'Connecte-toi d''abord.'; end if;
  if k not in ('trail', 'theme', 'frame', 'title', 'effect') then raise exception 'Emplacement inconnu.'; end if;
  if item is null or item = '' then
    update public.profiles set equipped = equipped - k where id = uid returning equipped into eq;
    return eq;
  end if;
  select * into it from public.shop_items where id = item and kind = k;
  if not found then raise exception 'Objet inconnu.'; end if;
  if not (
    (it.price > 0 and exists (select 1 from public.owned_items where user_id = uid and item_id = item))
    or (it.price <= 0 and public.item_unlocked(uid, it))
  ) then raise exception 'Objet pas encore débloqué.'; end if;
  update public.profiles set equipped = equipped || jsonb_build_object(k, item) where id = uid returning equipped into eq;
  return eq;
end $$;

-- ---------- Classements ----------
create or replace function public.weekly_board() returns table (pseudo text, equipped jsonb, points bigint, rounds bigint)
language sql stable security definer set search_path = public as $$
  select p.pseudo, p.equipped, sum(r.score)::bigint, count(*)::bigint
  from public.rounds r join public.profiles p on p.id = r.user_id
  where r.day >= public.ricochet_week() and r.mode not in ('custom', 'challenge', 'multi-custom')
  group by p.id order by 3 desc limit 50;
$$;
create or replace function public.daily_board() returns table (pseudo text, equipped jsonb, score int, clicks int, elapsed_ms int, path text[])
language sql stable security definer set search_path = public as $$
  select distinct on (p.id) p.pseudo, p.equipped, r.score, r.clicks, r.elapsed_ms, r.path
  from public.rounds r join public.profiles p on p.id = r.user_id
  where r.mode = 'daily' and r.day = public.ricochet_today()
  order by p.id, r.created_at asc;   -- première tentative de chacun
$$;

-- ---------- Supprimer son compte ----------
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Non connecté.'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.quest_progress(uuid, public.quest_defs) from public, anon;
revoke execute on function public.item_unlocked(uuid, public.shop_items) from public, anon;
grant execute on function public.pseudo_available(text), public.my_quests(), public.weekly_board(), public.daily_board(), public.active_quests() to anon, authenticated;
grant execute on function public.submit_round(jsonb), public.buy_item(text), public.equip_item(text, text), public.delete_my_account() to authenticated;

-- ---------- Catalogue de la boutique ----------
insert into public.shop_items (id, kind, name, price, min_level, badge, sort) values
  ('trail-classique',   'trail',  'Ligne classique',        0, 1, null, 0),
  ('trail-pointilles',  'trail',  'Pointillés',           150, 1, null, 1),
  ('trail-metro',       'trail',  'Ligne de métro',       300, 3, null, 2),
  ('trail-neon',        'trail',  'Néon',                 450, 5, null, 3),
  ('trail-or',          'trail',  'Fil d''or',            800, 10, null, 4),
  ('trail-arc',         'trail',  'Arc-en-ciel',         1200, 15, null, 5),
  ('trail-eclair',      'trail',  'Éclair',                 0, 1, 'cinq-mille', 6),
  ('theme-clair',       'theme',  'Papier blanc',           0, 1, null, 0),
  ('theme-sepia',       'theme',  'Sépia',                200, 1, null, 1),
  ('theme-nuit',        'theme',  'Lecture de nuit',      300, 2, null, 2),
  ('theme-parchemin',   'theme',  'Parchemin',            500, 4, null, 3),
  ('theme-terminal',    'theme',  'Terminal rétro',       700, 8, null, 4),
  ('frame-argent',      'frame',  'Cadre argent',         150, 1, null, 1),
  ('frame-or',          'frame',  'Cadre or',             400, 4, null, 2),
  ('frame-neon',        'frame',  'Cadre néon',           600, 6, null, 3),
  ('frame-flamme',      'frame',  'Cadre flamme',           0, 1, 'serie7', 4),
  ('frame-centurion',   'frame',  'Cadre centurion',        0, 1, 'centurion', 5),
  ('title-explorateur', 'title',  'Explorateur',            0, 1, null, 0),
  ('title-bibliothecaire','title','Bibliothécaire',       200, 1, null, 1),
  ('title-speleologue', 'title',  'Spéléologue des liens',350, 3, null, 2),
  ('title-homonymies',  'title',  'Roi des homonymies',   500, 5, null, 3),
  ('title-meteore',     'title',  'Météore',                0, 1, 'eclair', 4),
  ('title-champion',    'title',  'Champion de salon',      0, 1, 'podium', 5),
  ('title-encyclopediste','title','Encyclopédiste',         0, 20, null, 6),
  ('effect-confettis',  'effect', 'Confettis',            250, 1, null, 1),
  ('effect-etoiles',    'effect', 'Pluie d''étoiles',     400, 3, null, 2),
  ('effect-ricochet',   'effect', 'Ricochet',             600, 6, null, 3)
on conflict (id) do update set kind = excluded.kind, name = excluded.name, price = excluded.price,
  min_level = excluded.min_level, badge = excluded.badge, sort = excluded.sort;

-- ---------- Catalogue des défis ----------
insert into public.quest_defs (key, period, label, kind, goal, param, reward_coins, reward_xp) values
  ('d-wins3',     'day',  'Gagne 3 manches',                                   'wins',        3, null,   40, 150),
  ('d-fast5',     'day',  'Atteins une cible en 5 clics ou moins',             'fast',        1, '5',    40, 150),
  ('d-quick90',   'day',  'Trouve une cible en moins de 90 secondes',          'quick',       1, '90',   40, 150),
  ('d-daily',     'day',  'Termine le défi du jour',                           'daily',       1, null,   50, 200),
  ('d-points',    'day',  'Marque 10 000 points',                              'points',  10000, null,   40, 150),
  ('d-noback',    'day',  'Gagne une manche sans utiliser Retour',             'noback',      1, null,   30, 100),
  ('d-hard',      'day',  'Gagne une manche en Normal ou Expert',              'hard',        1, null,   50, 200),
  ('d-multi',     'day',  'Joue une manche en multijoueur',                    'multi',       1, null,   30, 100),
  ('w-wins20',    'week', 'Gagne 20 manches',                                  'wins',       20, null,  200, 800),
  ('w-fast4',     'week', 'Atteins 5 cibles en 4 clics ou moins',              'fast',        5, '4',   200, 800),
  ('w-points',    'week', 'Marque 75 000 points',                              'points',  75000, null,  200, 800),
  ('w-multi1',    'week', 'Arrive premier 3 fois en multijoueur',              'multi_first', 3, null,  250, 900),
  ('w-daily5',    'week', 'Termine 5 défis du jour',                           'daily',       5, null,  250, 900),
  ('w-noback10',  'week', 'Gagne 10 manches sans utiliser Retour',             'noback',     10, null,  200, 800),
  ('w-chat',      'week', 'Passe par la page « Chat » pendant une partie',     'visit',       1, 'Chat', 150, 500),
  ('w-lune',      'week', 'Passe par la page « Lune » pendant une partie',     'visit',       1, 'Lune', 150, 500)
on conflict (key) do update set period = excluded.period, label = excluded.label, kind = excluded.kind, goal = excluded.goal,
  param = excluded.param, reward_coins = excluded.reward_coins, reward_xp = excluded.reward_xp;
