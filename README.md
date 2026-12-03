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

## Classement

Cote de Bronze à Légende et classements (joueurs, défi du jour, meilleures manches, historique) enregistrés sur l'appareil. Le classement en ligne entre joueurs demandera un petit serveur (par exemple Supabase) : prochaine étape.

## Technique

Le multijoueur utilise le projet Supabase configuré en haut de la section Multijoueur de `ricochet.js` (adresse et clé publique). Aucune table n'est nécessaire : seul le temps réel (Realtime) sert. Un projet gratuit se met en pause après une semaine sans activité ; il se réactive depuis le tableau de bord Supabase.


Trois fichiers statiques sans dépendance. Les articles viennent de l'API publique de Wikipédia en français (`fr.wikipedia.org/w/api.php`), appelée directement depuis le navigateur.
