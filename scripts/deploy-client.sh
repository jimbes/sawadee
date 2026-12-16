#!/usr/bin/env bash
# Met en ligne le client (le jeu dans le navigateur) sur l'hébergement web, par SSH.
#
#   scripts/deploy-client.sh           construit le client puis l'envoie
#   scripts/deploy-client.sh --essai   montre ce qui serait envoyé ou supprimé, sans rien changer
#
# L'adresse du serveur de zone vient de client/config.production.json (copié en
# config.json à côté de index.html). Laisser "serveurDeZone" vide = mode solo.
#
# Réglages, modifiables par variables d'environnement :
#   SAWADEE_SSH  destination SSH (un alias de ~/.ssh/config)   défaut : n0c
#   SAWADEE_DIR  dossier du site sur l'hébergement            défaut : sawadee
set -euo pipefail

cd "$(dirname "$0")/.."
SSH_TARGET="${SAWADEE_SSH:-n0c}"
REMOTE_DIR="${SAWADEE_DIR:-sawadee}"
DRY_RUN=""
[[ "${1:-}" == "--essai" ]] && DRY_RUN="--dry-run"

echo "→ Construction du client"
npm run build:client

cp client/config.production.json client/dist/config.json
echo "→ Serveur de zone : $(grep -o '"serveurDeZone"[^,}]*' client/dist/config.json)"

NOTE=""
[[ -n "$DRY_RUN" ]] && NOTE="(essai : aucun changement)"
echo "→ Envoi vers ${SSH_TARGET}:${REMOTE_DIR}/ ${NOTE}"
# --delete retire les anciens fichiers du jeu (leurs noms changent à chaque version).
# .well-known (certificat HTTPS) et .htaccess (réglages de l'hébergeur) ne sont jamais touchés.
rsync -az --delete $DRY_RUN --itemize-changes \
  --exclude='.well-known' --exclude='.htaccess' \
  client/dist/ "${SSH_TARGET}:${REMOTE_DIR}/"

echo "✓ Terminé"
