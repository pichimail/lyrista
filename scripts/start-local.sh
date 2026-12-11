#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v docker >/dev/null || { echo 'Install Docker Desktop (or Docker Engine with Compose v2) first.' >&2; exit 1; }
docker compose version >/dev/null
# Resolve and keep a lockfile on the host when npm is available. Docker also supports first-run resolution.
if [[ ! -f package-lock.json ]] && command -v npm >/dev/null; then
  npm install --package-lock-only --no-audit --no-fund
fi
docker compose config --quiet
docker compose up --build -d
docker compose ps
printf '\nOpen http://localhost:3000/studio or http://localhost:3000/workspace\nInspect logs: docker compose logs -f web worker rq-worker\n'
