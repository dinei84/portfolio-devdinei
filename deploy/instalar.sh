#!/usr/bin/env bash
# Prepara uma VPS Ubuntu nova: Docker, memória de reserva, segredos e backup diário.
# Pode rodar de novo: não troca segredos nem apaga dados. Uso: sudo deploy/instalar.sh
set -euo pipefail
cd "$(dirname "$0")"
[ "$(id -u)" = 0 ] || { echo 'Rode com sudo.'; exit 1; }

if ! docker compose version >/dev/null 2>&1; then
  apt-get update -q
  apt-get install -yq docker.io docker-compose-v2
fi
systemctl enable --now docker

# Máquina de 1 GB: sem reserva, um pico de memória derruba o site.
if [ -z "$(swapon --show --noheadings)" ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi

if [ ! -e .env ]; then
  (
    umask 077
    sed -e "s/^AUTH_SECRET=$/AUTH_SECRET=$(openssl rand -hex 48)/" \
      -e "s/^POSTGRES_PASSWORD=$/POSTGRES_PASSWORD=$(openssl rand -hex 24)/" .env.example >.env
  )
  echo 'deploy/.env criado, com os segredos sorteados.'
fi

printf '15 6 * * * root %q >>/var/log/portfolio-backup.log 2>&1\n' "$PWD/backup.sh" \
  >/etc/cron.d/portfolio-backup

echo 'Pronto. Agora preencha deploy/.env e rode: sudo deploy/atualizar.sh'
