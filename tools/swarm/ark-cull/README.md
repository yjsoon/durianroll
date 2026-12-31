# Ark Cull

Mandai Lite gives the renderer 4 × 4 m batches of the same decorative triangles, so it can skip batches outside the camera frustum. This changes no route, collision or bird-sightline geometry. WebGL keeps the original single static mesh.

The patch targets `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`, which already contains the Mandai trip. Apply [integrate.patch](integrate.patch) from the repository root (only needed once). No dependencies or assets are added. See [source credits](../../../public/swarm/ark-cull/SOURCES.txt).

```sh
npm ci
node --import tsx tools/swarm/ark-cull/test.ts
git apply --check tools/swarm/ark-cull/integrate.patch
git apply tools/swarm/ark-cull/integrate.patch
node --import tsx tools/swarm/ark-cull/test.ts --integrated
npm run test-mandai-wings
npm run build
```

The fast test checks vertices, winding, normals, colors, conservative bounds, and Lite pixel parity across a cell edge. The integrated test compares all 45,454 triangles with the original builder and verifies the separate sightline mesh. The existing Mandai replay checks both trail levels, bird watching, both gust directions, and disposal.

## Reproduce the browser measurements

Run Vite with `npm run local` in the integrated checkout. The probe uses the real Mandai scene, camera and Lite renderer, holding each player pose fixed. It alternates the original geometry, partition and hidden-art control in the same scene, warming each mode for 12 frames before recording 48 `Aviary.update` plus `LiteRenderer.render` samples per pose. Triangle counts are static-art submissions after frustum culling. The separate pixel check compares the backing-buffer RGBA exactly, excluding the HTML HUD.

```sh
export AGENT_BROWSER_SESSION=ark-cull
for pose in start reverse low left deck falls glide; do
  agent-browser open "http://localhost:5173/swarm/mandai-wings/SOURCES.txt?cost=$pose"
  agent-browser set viewport 390 844 2
  agent-browser eval --stdin < tools/swarm/ark-cull/browser-probe.js
  agent-browser eval "ark.sample('$pose')"
done
agent-browser eval 'Object.fromEntries(Object.entries(ark.poses).map(([n,p]) => [n,ark.compare(p)]))'
agent-browser eval 'Array.from({length:16}, (_,i) => ark.compare([i%2?6:0,6-i*1.85,i*.41,.15,i%2===1]))'
agent-browser close
```

Use `/?trip=mandai-wings&lite` for the full trip. The viewport is CSS 390 × 844 at browser DPR 2; Lite's existing raster budget caps the backing canvas at 451 × 976. These are Linux orb Chromium CPU results, not phone hardware or presentation-frame timings.

## Static geometry budget

Keep all 45,454 triangles, with at most 140 static meshes and no new textures. The 4 m grid has 137 static meshes and uses 4,919,892 bytes of vertex/index arrays instead of 5,192,616: smaller batches use 16-bit indices. Mesh objects, bounds and renderer working memory are excluded. The wide surfaces get their own batch so they cannot keep an otherwise off-screen cell in view; drawing them last lets nearer details fill the depth buffer first.

The grid trial compared 3, 4, 6 and 8 m cells. At the opening fork, 3 m cells sent 30,104 triangles in 121 calls; 4 m sent 31,394 in 82 calls. The 6 m and 8 m grids sent 33,114 and 36,152 triangles there. The 4 m grid keeps the submission reduction without the 3 m grid's increase in mesh overhead.

| Fixed pose | Before p50 / p95 (ms) | After p50 / p95 (ms) | Hidden p50 (ms) | After static calls / triangles |
| --- | ---: | ---: | ---: | ---: |
| Opening fork | 39.7 / 41.1 | 38.6 / 39.4 | 9.6 | 82 / 31,394 |
| Opening fork, facing back | 28.6 / 30.3 | 26.7 / 27.4 | 5.9 | 9 / 2,418 |
| Under the bridge | 36.2 / 40.1 | 34.5 / 38.8 | 9.4 | 44 / 20,386 |
| West path, looking across | 32.5 / 44.4 | 31.0 / 42.3 | 7.8 | 39 / 14,188 |
| Canopy deck | 43.1 / 51.9 | 41.7 / 51.1 | 14.0 | 42 / 14,902 |
| Waterfall | 51.2 / 72.4 | 47.9 / 63.4 | 8.5 | 15 / 5,408 |
| Reverse glide | 28.7 / 34.9 | 27.3 / 34.9 | 8.9 | 44 / 17,966 |

The original submitted one batch of 45,454 triangles in each pose. The final grid cut static submissions by 31–95% and saved 1.1–3.3 ms at the median. The hidden control still runs much faster: culling off-screen batches leaves the cost of the visible terrain and foliage. Exact pixel differences: zero at all seven listed poses and 16 additional camera poses.
