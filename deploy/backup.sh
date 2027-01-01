#!/usr/bin/env bash
# Cópia do banco em deploy/backups, guardada por 14 dias. Roda todo dia pelo cron (instalar.sh).
# Restaurar: gunzip -c ARQUIVO | sudo docker compose exec -T banco psql -v ON_ERROR_STOP=1 -U portfolio portfolio
set -euo pipefail
cd "$(dirname "$0")"
umask 077
mkdir -p backups
arquivo="backups/$(date +%F-%H%M%S).sql.gz"
docker compose exec -T banco pg_dump -U portfolio --clean --if-exists portfolio | gzip >"$arquivo.parcial"
mv "$arquivo.parcial" "$arquivo"
find backups -name '*.sql.gz*' -mtime +14 -delete
echo "Backup: $arquivo"
