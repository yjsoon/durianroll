#!/bin/sh
# Rebuilds proof.webp. Run from the root with integrate.patch applied. Needs agent-browser.
# Usage: render.sh <vite origin> <scratch directory>
set -e
kit=tools/swarm/void-windows
node --import tsx $kit/play.ts "$2"
for stop in slab deck newer walkup; do
  agent-browser --session void-windows open "$1/$kit/webgl.html?stop=$stop" >/dev/null
  agent-browser --session void-windows set viewport 960 540 1 >/dev/null
  agent-browser --session void-windows wait --fn 'Boolean(window.ready)' >/dev/null
  for night in false true; do
    agent-browser --session void-windows eval "JSON.stringify(shoot($night))"
    agent-browser --session void-windows screenshot "$2/gl-$stop-$night.png" >/dev/null
  done
done
agent-browser --session void-windows close >/dev/null
set --  "$2"
for stop in slab deck newer walkup; do
  set -- "$@" "$1/gl-$stop-false.png" "$1/gl-$stop-true.png" "$1/lite-$stop-on.png"
done
shift
magick montage "$@" -tile 3x -geometry 640x360+3+3 -quality 84 $kit/proof.webp
