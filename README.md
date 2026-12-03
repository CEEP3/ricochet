# Ricochet

Jeu dans le navigateur : relier une page Wikipédia de départ à une page cible en un minimum de clics, uniquement par les liens des articles.

## Jouer

- **En ligne** : le site est publié sur GitHub Pages à chaque mise à jour de `main`.
- **Sur ton ordinateur** : télécharge `index.html`, `ricochet.css` et `ricochet.js` dans un même dossier, puis ouvre `index.html`. Rien à installer.

## Modes

- **Partie rapide** : facile (deux articles connus), normal (départ au hasard dans tout Wikipédia), expert (départ et cible au hasard) ; 1, 3 ou 5 manches.
- **Défi du jour** : le même parcours pour tout le monde, départ tiré de la une de Wikipédia. Seule la première tentative compte pour la cote.
- **Multijoueur** : un joueur crée un salon et partage son code (4 caractères) ou le lien. Jusqu'à 8 joueurs partent en même temps du même article vers la même cible et voient la progression des autres en direct. Classement par manche et classement final. Les joueurs passent par Supabase Realtime (un canal par salon) : ça fonctionne sur tous les réseaux, et un joueur ou l'hôte qui recharge sa page retrouve sa place.
- **Défier un ami** : choisis le départ et la cible, joue, puis envoie le lien avec ton score à battre.

## Règles

- Seuls les liens vers des articles comptent (pas de fichiers, catégories, portails, liens externes ni liens rouges).
- Pas de barre de recherche ; Ctrl+F coûte 10 % du score à chaque tentative.
- Retour possible, compté comme un clic.
- Score sur 5 000 par manche : 100 % pendant 20 s, puis −1 % toutes les 6 s (jamais sous 40 %). Pénalité de clics : les 5 premiers sont gratuits, puis −10 % par tranche de 5 clics, au plus −50 %. Le chrono s'arrête pendant le chargement des pages.
- En multijoueur : 3 000 points selon l'ordre d'arrivée (le premier les prend tous) + 2 000 selon le temps, avec la même pénalité de clics.

## Comptes et progression

Compte facultatif : juste un pseudo et un mot de passe, sans e-mail. La progression suit le joueur sur tous ses appareils.

- **XP et niveaux** : chaque manche rapporte de l'XP (score ÷ 10, 10 XP pour une manche perdue).
- **Liens** (la monnaie du jeu) : jusqu'à 50 par manche gagnée, plus les défis, les séries de jours et les montées de niveau.
- **Défis** : 3 défis du jour et 3 de la semaine, validés automatiquement.
- **Badges** : Premier ricochet, Éclair, Trois clics, Sans faute, Sans retour, Fidèle, Série de 7, Premier du salon, Centurion, Niveau 10.
- **Boutique de cosmétiques** : traces de chemin, habillages des articles (sépia, nuit, parchemin, terminal), cadres et titres de pseudo, effets de victoire.
- **Classements en ligne** : mondial (cote), semaine (points), défi du jour.

Les parcours choisis à la main (Défier un ami, parcours choisi en multijoueur) rapportent un peu d'XP mais ni Liens ni cote. Tous les gains sont calculés par le serveur.

Sans compte, tout fonctionne comme avant, avec une progression gardée sur l'appareil.

### Installation côté Supabase

1. SQL Editor : coller et exécuter `supabase-comptes.sql` (une fois ; le script peut être relancé sans perte).
2. Authentication → Sign In / Providers → Email : désactiver **Confirm email** (aucun e-mail n'existe : le jeu fabrique une adresse fictive à partir du pseudo).

Offre gratuite de Supabase : 50 000 joueurs actifs par mois et 500 Mo de base, largement suffisant.

## Technique

Trois fichiers statiques sans dépendance. Les articles viennent de l'API publique de Wikipédia en français (`fr.wikipedia.org/w/api.php`), appelée directement depuis le navigateur.

Le projet Supabase (adresse et clé publique en haut de `ricochet.js`) sert au multijoueur (table `ricochet_messages`, script `supabase.sql`, lue par requêtes web toutes les secondes) et aux comptes (script `supabase-comptes.sql`). Un projet gratuit se met en pause après une semaine sans activité ; il se réactive depuis le tableau de bord Supabase.
