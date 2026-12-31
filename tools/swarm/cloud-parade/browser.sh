#!/usr/bin/env bash
# Roll a built preview with the W key in WebGL and in Lite.
#   tools/swarm/cloud-parade/browser.sh http://localhost:4173 <absolute output directory>
set -euo pipefail
url=$1 out=$2
mkdir -p "$out"
for mode in webgl lite; do
  ab() { agent-browser --session "sky-$mode" "$@"; }
  [ $mode = lite ] && export AGENT_BROWSER_ARGS=--disable-webgl,--disable-webgl2,--disable-3d-apis
  trap 'ab close >/dev/null 2>&1 || true' EXIT
  ab open about:blank >/dev/null
  ab set viewport 390 844 2 >/dev/null
  for walk in merlion siloso; do
    ab open "$url/?walk=$walk" >/dev/null
    ab wait --fn 'document.querySelector("#splash")?.hidden && document.querySelector("#view")' >/dev/null
    ab wait 2500 >/dev/null
    ab screenshot "$out/$mode-$walk-0.png" >/dev/null
    # agent-browser leaves event.code empty, and the game reads only that.
    ab eval "dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' }))" >/dev/null
    ab wait 5000 >/dev/null
    ab eval "dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' }))" >/dev/null
    ab screenshot "$out/$mode-$walk-1.png" >/dev/null
    state=$(ab eval '(view.getContext("webgl2") ? "WebGL 2" : "Lite") + ", " + count.textContent')
    echo "$mode $walk $state"
    # Fail if the durian never rolled or the wrong renderer started.
    [[ $state != *" 0 picked"* && $state == *$([ $mode = lite ] && echo Lite || echo WebGL)* ]]
  done
  ab close >/dev/null
done
