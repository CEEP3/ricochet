# Ricochet : le code serveur (PocketBase)

Les comptes, la progression, les classements, les amis et le multijoueur de Ricochet tournent dans PocketBase, sur le
serveur de la maison. Le compte joueur est celui du studio (voir `docs/compte-joueur.md` dans le dépôt Studio).

| Fichier | Rôle |
| --- | --- |
| `pb_migrations/1796760100_ricochet_collections.js` | Les collections de Ricochet, avec la boutique et les défis. |
| `pb_hooks/ricochet.pb.js` | Les routes `POST /api/ricochet/<fonction>`, le ménage du multijoueur et la commande de reprise. |
| `pb_hooks/ricochet_logique.js` | Les calculs : gains, cote, défis, badges, boutique. Copie fidèle des fonctions SQL de Supabase. |
| `pb_hooks/ricochet_serveur.js` | Les routes : lecture et écriture dans la base, autour des calculs. |
| `pb_hooks/ricochet_reprise.js` | La reprise des données exportées de Supabase. |
| `outils/exporter-supabase.sh` | L'export des données de Supabase, en lecture seule. |
| `outils/rejouer.js` | Vérification de la reprise de Supabase (décembre 2026). Depuis le barème de cote du 8/12/2026, les cotes ne correspondent plus : outil gardé pour mémoire. |
| `outils/essai-api.mjs` | Essai complet des routes sur un PocketBase d'essai. |

Après une fusion sur `main`, le déployeur du serveur copie `pb_hooks` et `pb_migrations` dans PocketBase et le relance.

## Les routes

`POST /api/ricochet/<fonction>`, avec un corps JSON et, si besoin, l'en-tête `Authorization: <jeton>`. Les noms et
les réponses sont ceux des anciennes fonctions de Supabase : `submit_round` `{p}`, `buy_item` `{item}`, `equip_item`
`{k, item}`, `my_quests`, `my_friends`, `add_friend` `{p}`, `remove_friend` `{p}`, `pseudo_available` `{p}`,
`weekly_board`, `daily_board`, `delete_my_account`. Elles remplacent aussi les lectures directes de tables :
`moi` (profil et objets achetés, profil créé à la première visite), `boutique` et `classement`.
Une erreur de jeu répond 400 avec `{"message": "…"}` en français.

Multijoueur : collection `ricochet_salons` (`code` de 4 caractères, `sender`, `payload`). On ne lit que les messages
de son salon : `GET /api/collections/ricochet_salons/records?code=ABCD`, ou en direct par
`/api/realtime` avec l'abonnement `ricochet_salons?options={"query":{"code":"ABCD"}}`. Ménage après 6 heures.

## Vérifier

```sh
# Calculs : rejouer les manches exportées de Supabase (ancien barème de cote : écarts attendus depuis le 8/12/2026)
node serveur/outils/rejouer.js donnees.json
# Routes : sur un PocketBase d'essai lancé avec ces pb_hooks et pb_migrations (et ceux du dépôt Studio)
node serveur/outils/essai-api.mjs http://127.0.0.1:18090
```

## Reprise des données de Supabase (au moment de la bascule)

```sh
cd ~/apps/socle
SUPABASE_DB_URL=$(grep '^SUPABASE_DB_URL=' .env | cut -d= -f2-) ~/apps/ricochet/serveur/outils/exporter-supabase.sh ~/apps/socle/reprise-supabase
node ~/apps/ricochet/serveur/outils/rejouer.js reprise-supabase/donnees.json      # doit dire OK
docker cp reprise-supabase/donnees.json socle-pocketbase-1:/tmp/donnees.json
docker compose exec pocketbase pocketbase ricochet-reprise /tmp/donnees.json --dir=/pb_data --hooksDir=/pb_hooks --migrationsDir=/pb_migrations
docker compose exec pocketbase rm /tmp/donnees.json
```

La reprise peut être relancée : les joueurs déjà repris sont retrouvés, et leurs données remplacées par celles de
l'export. Les mots de passe sont repris sous leur forme chiffrée (bcrypt).
