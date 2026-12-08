# Ricochet sur le serveur CEEP3 : les fichiers du jeu servis tels quels (aucune construction).
# Le code serveur (dossier serveur/) est installé dans PocketBase par le déployeur, pas dans cette image.
FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY index.html infos.html ricochet.css ricochet.js /srv/
EXPOSE 8080
