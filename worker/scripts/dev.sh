#!/usr/bin/env bash
# Run the worker locally without Docker.
#   PYTHON=.venv/bin/python worker/scripts/dev.sh start|stop|status
set -euo pipefail
cd "$(dirname "$0")/.."
PY="${PYTHON:-python3}"
PIDFILE="${PIDFILE:-/tmp/lyrista-worker.pid}"
LOGFILE="${LOGFILE:-/tmp/lyrista-worker.log}"
running() { [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; }
case "${1:-start}" in
  start)
    if running; then echo "worker already running (pid $(cat "$PIDFILE"))"; exit 0; fi
    DATA_DIR="${DATA_DIR:-./data}" DEVICE=cpu ENABLE_YTDLP=false nohup "$PY" -m uvicorn app.main:app --host "${HOST:-127.0.0.1}" --port "${PORT:-8000}" >>"$LOGFILE" 2>&1 &
    echo $! >"$PIDFILE"
    echo "worker started (pid $!, log $LOGFILE)" ;;
  stop)
    if running; then
      pid="$(cat "$PIDFILE")"; kill "$pid"
      for _ in $(seq 1 50); do kill -0 "$pid" 2>/dev/null || break; sleep 0.2; done
      rm -f "$PIDFILE"; echo "worker stopped"
    else echo "worker not running"; fi ;;
  status)
    if running; then echo "worker running (pid $(cat "$PIDFILE"))"; else echo "worker stopped"; exit 1; fi ;;
  *) echo "usage: $0 start|stop|status"; exit 2 ;;
esac
