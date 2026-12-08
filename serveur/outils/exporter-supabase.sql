-- Export des données de Ricochet (lecture seule), utilisé par exporter-supabase.sh
select json_build_object(
  'exporte_le', now(),
  'users', (select coalesce(json_agg(json_build_object('id', id, 'hash', encrypted_password, 'created_at', created_at) order by created_at), '[]') from auth.users),
  'profiles', (select coalesce(json_agg(p order by p.created_at), '[]') from public.profiles p),
  'rounds', (select coalesce(json_agg(r order by r.created_at), '[]') from public.rounds r),
  'friends', (select coalesce(json_agg(f), '[]') from public.friends f),
  'owned_items', (select coalesce(json_agg(o), '[]') from public.owned_items o),
  'quest_claims', (select coalesce(json_agg(q), '[]') from public.quest_claims q),
  'shop_items', (select coalesce(json_agg(s order by s.sort), '[]') from public.shop_items s),
  'quest_defs', (select coalesce(json_agg(d), '[]') from public.quest_defs d));
