#!/usr/bin/env bash
set -euo pipefail

cd "apps/$1"

# The gateway serves all three on one origin.
if [[ -n "${SPLATTERBOARD_DEV_HOST:-}" ]]; then
  origin="https://$SPLATTERBOARD_DEV_HOST"
  export FRONTEND_ORIGINS="$origin"
  export SPLATTERBOARD_PUBLIC_SYNC_SERVER_HTTP_URL="$origin/api/v1"
  export SPLATTERBOARD_PUBLIC_SYNC_SERVER_WEBSOCKET_URL="wss://$SPLATTERBOARD_DEV_HOST/sync"
  export SPLATTERBOARD_PUBLIC_JOIN_BASE_URL="$origin/draw/"
  export SPLATTERBOARD_PUBLIC_ASSET_BASE_URL="$origin"
else
  FRONTEND_ORIGINS="$(bash ../../scripts/derive-frontend-origins.sh)"
  export FRONTEND_ORIGINS
  export SPLATTERBOARD_PUBLIC_SYNC_SERVER_HTTP_URL=http://localhost:3030/api/v1
  export SPLATTERBOARD_PUBLIC_SYNC_SERVER_WEBSOCKET_URL=ws://localhost:3030
  export SPLATTERBOARD_PUBLIC_JOIN_BASE_URL=http://localhost:3000/draw/
  export SPLATTERBOARD_PUBLIC_ASSET_BASE_URL=http://localhost:3030
fi
export SPLATTERBOARD_PUBLIC_COLORING_ASSET_BASE_URL=""
export VITE_API_URL="$SPLATTERBOARD_PUBLIC_SYNC_SERVER_HTTP_URL"
export VITE_BASE=/
if [[ "$1" == server ]]; then
  export DATABASE_URL=./sqlite/dev.db
  exec bun --env-file=../../.env --watch src/index.ts
fi
exec bun run dev
