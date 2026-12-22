# Ricochet

Jeu dans le navigateur : relier une page Wikipédia de départ à une page cible en un minimum de clics, uniquement par les liens des articles.

## Jouer

- **En ligne** : https://serveur.tail43c9a7.ts.net/ricochet/ (serveur de la maison), mis à jour tout seul après chaque fusion sur `main`.
- **Sur ton ordinateur** : télécharge `index.html`, `ricochet.css` et `ricochet.js` dans un même dossier, puis ouvre `index.html` (parties solo ; les comptes et le multijoueur demandent le serveur).

## Modes

- **Partie rapide** : facile (deux articles connus, tirés parmi environ 2 100), normal (départ au hasard dans tout Wikipédia), expert (départ et cible au hasard) ; 1, 3 ou 5 manches.
- **Défi du jour** : le même parcours pour tout le monde, départ tiré de la une de Wikipédia. Seule la première tentative compte pour la cote.
- **Multijoueur** : un joueur crée un salon et partage son code (4 caractères) ou le lien. Jusqu'à 8 joueurs partent en même temps du même article vers la même cible et voient la progression des autres en direct. Classement par manche et classement final. Les messages du salon passent par le serveur de la maison (PocketBase, en direct, avec une lecture régulière en secours) : ça fonctionne sur tous les réseaux, et un joueur ou l'hôte qui recharge sa page retrouve sa place.
- **Temps limite (multijoueur)** : l'hôte choisit une durée (aucune, 30 s, 1, 2, 3, 5 ou 10 min ; 1 min par défaut) et quand le chrono démarre : dès le départ, ou quand le 1er, 2 ou 3 joueurs ont trouvé (le 1er par défaut). À zéro, ceux qui ne sont pas arrivés sont « hors temps » : 0 point pour la manche, comme un abandon. Il reste toujours au moins un joueur à minuter (« 3 ont trouvé » à 3 joueurs devient « 2 ont trouvé »). L'hôte est l'arbitre, comme pour les places : il garde l'heure de fin, et recharger sa page ne fait pas gagner de temps. Les chargements de pages comptent dans ce temps (pas dans le score).
- **Défier un ami** : choisis le départ et la cible, joue, puis envoie le lien avec ton score à battre.

## Règles

- Seuls les liens vers des articles comptent (pas de fichiers, catégories, portails, liens externes ni liens rouges).
- Pas de barre de recherche ; Ctrl+F coûte 10 % du score à chaque tentative.
- Retour possible, compté comme un clic.
- Score sur 5 000 par manche : 100 % pendant 20 s, puis −1 % toutes les 6 s (jamais sous 40 %). Pénalité de clics : les 3 premiers sont gratuits, puis −1 % par clic, au plus −50 %. Le chrono s'arrête pendant le chargement des pages.
- En multijoueur : 3 000 points selon l'arrivée + 2 000 selon le temps, avec la même pénalité de clics. Le premier prend tous les points d'arrivée ; les suivants perdent leur part de place peu à peu selon leur retard sur lui (en entier à 1 min de retard). C'est une course : un joueur ne dépasse jamais le score de celui arrivé juste avant lui (au plus 1 point de moins).

## Comptes et progression

Compte facultatif : juste un pseudo et un mot de passe, sans e-mail. C'est le compte du studio, commun à ses jeux. La progression suit le joueur sur tous ses appareils.

- **XP et niveaux** : chaque manche rapporte de l'XP (score ÷ 10, 10 XP pour une manche perdue).
- **Liens** (la monnaie du jeu) : jusqu'à 50 par manche gagnée, plus les défis, les séries de jours et les montées de niveau.
- **Défis** : 3 défis du jour et 3 de la semaine, validés automatiquement.
- **Badges** : Premier ricochet, Éclair, Trois clics, Sans faute, Sans retour, Fidèle, Série de 7, Premier du salon, Centurion, Niveau 10.
- **Boutique de cosmétiques** : traces de chemin, habillages des articles (sépia, nuit, parchemin, terminal), cadres et titres de pseudo, effets de victoire.
- **Classements en ligne** : mondial (cote), semaine (points), défi du jour.

Les parcours choisis à la main (Défier un ami, parcours choisi en multijoueur) rapportent un peu d'XP mais ni Liens ni cote. Tous les gains sont calculés par le serveur.

Sans compte, tout fonctionne comme avant, avec une progression gardée sur l'appareil.

## Technique

Trois fichiers statiques sans dépendance. Les articles viennent de l'API publique de Wikipédia en français (`fr.wikipedia.org/w/api.php`), appelée directement depuis le navigateur.

Les comptes, la progression, les classements et le multijoueur tournent dans PocketBase, sur le serveur de la maison :
le code est dans `serveur/` (voir son README), installé dans PocketBase par le déployeur du serveur après chaque fusion.
Le jeu lui-même est servi par un petit conteneur Caddy (`Dockerfile`, `Caddyfile`, `compose.yml`, port 3014).

Avant le déménagement, tout passait par un projet Supabase : les scripts `supabase*.sql` sont gardés pour mémoire.

## Cloudflare (pages du jeu toujours en ligne)

Les pages du jeu sont aussi servies par Cloudflare (gratuit), pour rester jouables la nuit quand le serveur de la
maison est éteint. Projet « Worker » relié à ce dépôt : branche `main`, commande de construction
`sh cloudflare-pages.sh`, commande de déploiement `npx wrangler deploy` (lit `wrangler.jsonc`, qui publie le dossier
`dist`). Sur une adresse `….workers.dev` ou `….pages.dev`, le jeu appelle PocketBase à l'adresse complète du serveur ;
si le serveur dort, un message invite à jouer sans compte.

Pages légales : `infos.html` (mentions légales, confidentialité, conditions).
