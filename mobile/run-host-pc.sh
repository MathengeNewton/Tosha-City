#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "==== ToshaCity owner PC test $(date) ===="

if ! curl -sf --connect-timeout 2 http://127.0.0.1:4515/api/ >/dev/null; then
  echo "Docker API not up on :4515 — starting compose..."
  (cd .. && docker compose up -d) || true
  for i in 1 2 3 4 5 6 7 8 9 10; do
    curl -sf --connect-timeout 1 http://127.0.0.1:4515/api/ >/dev/null && break
    sleep 2
  done
fi

pkill -f 'expo start --web' 2>/dev/null || true
pkill -f 'scripts/api-proxy.js' 2>/dev/null || true
sleep 1

node scripts/api-proxy.js &
PROXY_PID=$!
trap 'kill '"$PROXY_PID"' 2>/dev/null || true' EXIT
sleep 1
echo "Owner API proxy: http://127.0.0.1:4516 → :4515"

(sleep 5 && xdg-open http://localhost:8081 >/dev/null 2>&1 || true) &

export EXPO_PUBLIC_API_URL=http://127.0.0.1:4516/api
echo "Starting Expo web on http://localhost:8081 ..."
exec npx expo start --web --port 8081 --host localhost
