#!/usr/bin/env bash
# Coloca no ar a última versão da main. Serve para a primeira vez e para as próximas.
# Uso: sudo deploy/atualizar.sh
set -euo pipefail
cd "$(dirname "$0")"
[ "$(id -u)" = 0 ] || { echo 'Rode com sudo.'; exit 1; }

docker compose pull --quiet
docker compose up -d --wait banco
./backup.sh
# Migra antes de trocar o site: se falhar, a versão atual continua no ar.
docker compose run --rm --no-deps -T site node scripts/admin.mjs migrar
docker compose up -d --wait
docker image prune -f >/dev/null
echo 'No ar.'
