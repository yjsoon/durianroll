#!/bin/sh
# WebGL captures. Usage: shoot.sh <vite origin> <output folder> [view...]
# Prefix a view with "far-" for the distant model.
set -e
origin=$1; out=$(realpath "$2"); shift 2
[ $# -gt 0 ] || set -- night garages podium deck driver above rear
agent-browser open about:blank >/dev/null
agent-browser set viewport 1280 720 1.5 >/dev/null
for v in "$@"; do
  far=; name=${v#far-}; [ "$name" = "$v" ] || far='&far'
  agent-browser open "$origin/tools/swarm/pit-pavilion/preview.html?view=$name$far" >/dev/null
  agent-browser wait --fn 'window.result' >/dev/null
  echo "$v $(agent-browser eval 'JSON.stringify(window.result)')"
  agent-browser screenshot "$out/$v.png" >/dev/null
done
