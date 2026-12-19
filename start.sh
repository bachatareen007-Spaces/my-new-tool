#!/usr/bin/env bash
# macOS / Linux equivalent of start.bat
set -e
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Node.js not found. Install it from https://nodejs.org"; exit 1; }
[ -d node_modules ] || { echo "First run: installing dependencies..."; npm install; }
if [ ! -f .env.local ]; then
  if [ -f .env.example ]; then cp .env.example .env.local; else : > .env.local; fi
  echo "Created .env.local"
fi
PORT="${PORT:-3000}"
( sleep 6; URL="http://localhost:$PORT"; (command -v open >/dev/null && open "$URL") || (command -v xdg-open >/dev/null && xdg-open "$URL") || true ) &
exec npm run dev -- -p "$PORT"
