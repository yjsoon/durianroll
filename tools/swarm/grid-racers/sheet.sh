#!/usr/bin/env bash
# Render the sheet in headless Chromium.
#   tools/swarm/grid-racers/sheet.sh <absolute output directory> [name=query ...]
set -euo pipefail
cd "$(dirname "$0")/../../.."
out=$1 && shift
mkdir -p "$out"
[ $# -gt 0 ] || set -- 'grid=view=grid' 'lite=view=grid&lite' 'quarter=view=quarter' 'behind=view=behind&id=2'
npx esbuild tools/swarm/grid-racers/sheet.ts --bundle --format=iife --outfile="$out/sheet.js" --log-level=error
echo '<!doctype html><meta charset=utf-8><style>body{margin:0;overflow:hidden}canvas{display:block}</style><body><script src=sheet.js></script>' >"$out/sheet.html"
ab() { agent-browser --session grid-racers "$@"; }
trap 'ab close >/dev/null 2>&1 || true' EXIT
ab open about:blank >/dev/null
ab set viewport ${SIZE:-1200 750 2} >/dev/null
for shot; do
  ab open "file://$out/sheet.html?${shot#*=}" >/dev/null
  ab wait --fn 'window.result' >/dev/null
  echo "${shot%%=*} $(ab eval 'JSON.stringify(window.result)')"
  ab screenshot "$out/${shot%%=*}.png" >/dev/null
done
