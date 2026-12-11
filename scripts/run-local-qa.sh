#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
qa="lyrista-qa-$$"
qa_dir="$(mktemp -d)"
qa_password="$(python3 -c 'import secrets;print(secrets.token_hex(24))')"
server_pid=""
cleanup(){ if [ -n "$server_pid" ]; then kill "$server_pid" 2>/dev/null || true; fi; docker stop "$qa" >/dev/null 2>&1 || true; rm -rf -- "$qa_dir"; }
trap cleanup EXIT
docker run --rm -d --name "$qa" -p 127.0.0.1:54379:5432 -e POSTGRES_PASSWORD="$qa_password" -e POSTGRES_DB=lyrista postgres:16-alpine >/dev/null
for i in $(seq 1 25); do docker exec "$qa" pg_isready -U postgres -d lyrista >/dev/null 2>&1 && break; sleep 1; done
export DATABASE_URL="postgresql://postgres:$qa_password@127.0.0.1:54379/lyrista"
export LYRISTA_BROWSER_PREVIEW=1 LYRISTA_MEDIA_DIR="$qa_dir" NEXT_PUBLIC_SITE_URL=http://127.0.0.1:4381 LYRISTA_QA_DISK=1 LYRISTA_QA_URL=http://127.0.0.1:4381
npm run db:push -- --url="$DATABASE_URL" > "$qa_dir/schema.log" 2>&1 || { echo "QA DB schema failed"; exit 1; }
if [ "$#" -eq 0 ] || [ "$1" != "--reuse-build" ]; then npm run build; fi
node_modules/.bin/next start -H 127.0.0.1 -p 4381 > "$qa_dir/web.log" 2>&1 &
server_pid=$!
for i in $(seq 1 30); do curl -fsS http://127.0.0.1:4381/api/health >/dev/null 2>&1 && break; sleep 1; done
curl -fsS http://127.0.0.1:4381/api/health
node scripts/test-browser-midi.cjs
npm run test:e2e -- --grep-invert 'actual HT-Demucs'
if [ "${LYRISTA_RUN_MODEL_TEST:-0}" = "1" ]; then LYRISTA_TEST_ONNX=1 npm run test:e2e -- --grep 'actual HT-Demucs'; fi
