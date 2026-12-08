#!/bin/sh
# Construction pour Cloudflare Pages : ne publie que les fichiers du jeu (ni le code serveur, ni les fichiers SQL).
# Réglages du projet Cloudflare Pages : commande de construction « sh cloudflare-pages.sh », dossier de sortie « dist ».
set -e
rm -rf dist
mkdir dist
cp index.html infos.html ricochet.css ricochet.js dist/
# Le navigateur vérifie toujours s'il y a du neuf (comme sur le serveur).
printf '/*\n  Cache-Control: no-cache\n' > dist/_headers
