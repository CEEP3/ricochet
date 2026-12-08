#!/bin/sh
# Export des données de Ricochet depuis Supabase, en lecture seule (rien n'est modifié dans Supabase).
# Usage : SUPABASE_DB_URL=… serveur/outils/exporter-supabase.sh /dossier/de/sortie
# L'adresse de connexion (« Session pooler ») est rangée dans ~/apps/socle/.env, jamais sur GitHub.
# Le fichier produit contient les mots de passe chiffrés : droits 600, à garder sur le serveur.
set -eu
OUT=${1:?dossier de sortie}
: "${SUPABASE_DB_URL:?SUPABASE_DB_URL manquant}"
ICI=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$OUT"; rm -f "$OUT/donnees.json"
if ! docker run --rm --user "$(id -u):$(id -g)" -e SUPABASE_DB_URL -e PGOPTIONS='-c default_transaction_read_only=on' \
  -v "$OUT:/out" -v "$ICI/exporter-supabase.sql:/export.sql:ro" postgres:17-alpine \
  sh -c 'umask 077; psql "$SUPABASE_DB_URL" -X -A -t -q -v ON_ERROR_STOP=1 -o /out/donnees.json -f /export.sql' 2>"$OUT/erreur.txt"; then
  sed 's/postgresql:[^ ]*/[adresse masquée]/g' "$OUT/erreur.txt"; rm -f "$OUT/erreur.txt" "$OUT/donnees.json"
  echo "ÉCHEC de l'export"; exit 1
fi
rm -f "$OUT/erreur.txt"; chmod 600 "$OUT/donnees.json"
echo "Export écrit dans $OUT/donnees.json"
