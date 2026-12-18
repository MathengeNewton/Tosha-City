#!/usr/bin/env bash
set -euo pipefail
cd /home/mercy-kanene/Desktop/toshacity/Tosha-City/mobile
exec >> /tmp/toshacity-host-pc.log 2>&1
echo "==== $(date) ===="

# Make sure Docker API is up
if ! curl -sf --connect-timeout 2 http://127.0.0.1:4515/api/ >/dev/null; then
  echo "Starting docker compose backend..."
  cd /home/mercy-kanene/Desktop/toshacity/Tosha-City
  docker compose up -d 2>&1 || true
  sleep 5
  cd /home/mercy-kanene/Desktop/toshacity/Tosha-City/mobile
fi

pkill -f 'expo start --web' 2>/dev/null || true
pkill -f 'scripts/api-proxy.js' 2>/dev/null || true
sleep 1

node scripts/api-proxy.js &
PROXY_PID=$!
trap 'kill $PROXY_PID 2>/dev/null || true' EXIT
sleep 1

echo "Opening http://localhost:8081 ..."
(sleep 4 && (xdg-open http://localhost:8081 2>/dev/null || true)) &

export EXPO_PUBLIC_API_URL=http://127.0.0.1:4516/api
# Also mirror to the foreground terminal for the user
exec > >(tee -a /tmp/toshacity-host-pc.log) 2>&1
npx expo start --web --port 8081 --host localhost
