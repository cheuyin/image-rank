#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
UVICORN="$BACKEND_DIR/.venv/bin/uvicorn"

if [[ ! -x "$UVICORN" ]]; then
  echo "Backend virtualenv not found at $UVICORN"
  echo "Set it up once with: cd backend && python3 -m venv .venv && .venv/bin/pip install -e '.[dev]'"
  exit 1
fi

if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
  echo "Frontend dependencies missing. Run once: cd frontend && npm install"
  exit 1
fi

find_free_port() {
  local start_port="$1"
  "$BACKEND_DIR/.venv/bin/python" -c "
import socket, sys
port = int(sys.argv[1])
while port < int(sys.argv[1]) + 50:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        try:
            s.bind(('127.0.0.1', port))
            print(port)
            break
        except OSError:
            port += 1
" "$start_port"
}

BACKEND_PORT="${BACKEND_PORT:-$(find_free_port 8011)}"
FRONTEND_PORT="${FRONTEND_PORT:-$(find_free_port 5173)}"

PIDS=()
cleanup() {
  trap - INT TERM EXIT
  for pid in "${PIDS[@]:-}"; do
    kill "$pid" 2>/dev/null || true
  done
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

echo "Starting Image Rank..."
echo "  Backend:  http://127.0.0.1:${BACKEND_PORT}"
echo "  Frontend: http://127.0.0.1:${FRONTEND_PORT}"
echo "Press Ctrl+C to stop both."
echo

(
  cd "$BACKEND_DIR"
  exec "$UVICORN" evalrig.main:app --host 127.0.0.1 --port "$BACKEND_PORT" --reload
) &
PIDS+=($!)

(
  cd "$FRONTEND_DIR"
  export VITE_API_PROXY_TARGET="http://127.0.0.1:${BACKEND_PORT}"
  exec npm run dev -- --host 127.0.0.1 --port "$FRONTEND_PORT" --strictPort
) &
PIDS+=($!)

wait
