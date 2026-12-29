#!/usr/bin/env bash
# Start the NestJS backend and the three frontends (learner, admin and superadmin site) together.
# Usage: ./dev.sh            (or: npm run dev)
#        ./dev.sh --setup    also run migrations + demo seed before starting
# Press Ctrl+C to stop everything.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

# Install dependencies if missing
if [ ! -e node_modules/@nestjs/cli/package.json ]; then
  echo "[setup] Installing backend dependencies..."
  npm install
fi
for app in frontend admin-frontend superadmin-frontend; do
  if [ ! -e "$app/node_modules/vite/package.json" ]; then
    echo "[setup] Installing $app dependencies..."
    (cd "$app" && npm install)
  fi
done

# Backend needs a .env with DATABASE_URL and JWT_SECRET
if [ ! -f .env ] && [ -z "${DATABASE_URL:-}" ]; then
  echo "[error] No .env file found in $ROOT"
  echo "        Copy .env.example to .env and fill in DATABASE_URL and JWT_SECRET, e.g.:"
  echo "          NODE_ENV=development"
  echo "          DATABASE_URL=postgres://postgres:postgres@localhost:5432/tilbek"
  echo "          JWT_SECRET=<random string, at least 32 characters>"
  echo "          TYPEORM_SYNCHRONIZE=false"
  exit 1
fi

if [ "${1:-}" = "--setup" ]; then
  echo "[setup] Running migrations and demo seed..."
  npm run db:migrate
  npm run seed:demo
fi

# Refuse to start if an old run is still holding the ports
busy=""
for port in 8888 5173 5174 5175; do
  if ss -ltn "sport = :$port" 2>/dev/null | grep -q LISTEN; then
    busy="$busy $port"
  fi
done
if [ -n "$busy" ]; then
  echo "[error] Port(s)$busy already in use - an old dev run is probably still going."
  echo "        Stop it with Ctrl+C in its terminal, or run:  pkill -f 'nest start --watch'; pkill -f vite"
  exit 1
fi

pids=()
cleanup() {
  trap - INT TERM HUP EXIT
  set +e  # keep going even if the terminal is gone and echo fails
  echo 2>/dev/null
  echo "[dev] Stopping..." 2>/dev/null
  for pid in "${pids[@]}"; do
    kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
  done
  # Give them a few seconds, then force-stop anything still alive
  for _ in 1 2 3 4 5 6; do
    alive=0
    for pid in "${pids[@]}"; do
      kill -0 -- "-$pid" 2>/dev/null && alive=1
    done
    [ "$alive" = 0 ] && break
    sleep 0.5
  done
  for pid in "${pids[@]}"; do
    kill -KILL -- "-$pid" 2>/dev/null || true
  done
}
# HUP covers closing the terminal window/tab
trap cleanup INT TERM HUP EXIT

# Each command runs in its own process group (setsid) so we can stop the whole tree.
setsid bash -c 'npm run start:dev 2>&1 | sed -u "s/^/[backend]  /"' &
pids+=($!)
setsid bash -c 'cd frontend && npm run dev 2>&1 | sed -u "s/^/[frontend] /"' &
pids+=($!)
setsid bash -c 'cd admin-frontend && npm run dev 2>&1 | sed -u "s/^/[admin]    /"' &
pids+=($!)
setsid bash -c 'cd superadmin-frontend && npm run dev 2>&1 | sed -u "s/^/[superadmin] /"' &
pids+=($!)

echo "[dev] Backend:  http://localhost:8888/api  (Swagger: http://localhost:8888/api/docs)"
echo "[dev] Learners: http://localhost:5173"
echo "[dev] Admin:    http://localhost:5174"
echo "[dev] Superadmin: http://localhost:5175"
echo "[dev] Press Ctrl+C to stop everything."

# Exit (and stop the others) as soon as any of them dies
wait -n || true
