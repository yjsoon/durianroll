# Restore Coast

Mandai and Southern Ferry release their old GPU bindings when WebGL is lost. Three rebuilds the bindings for the same scene when WebGL returns. The trip stays paused at the same position with the same cargo, progress, clock and camera until the player chooses Resume.

Apply `integrate.patch` from the repository root. It wires both trips into the existing `releaseBuffers` helper. The helper's optional borrowed-shell argument lets the trips pass just their scene; the main roll still passes its shell as before. The patch leaves Lite rendering, static geometry, and page teardown unchanged.

## Run the regression

Install the lockfile dependencies with `npm ci`, and have `agent-browser` and its Chromium available. The runner starts its own loopback Vite server and uses SwiftShader. It does not need credentials or a deployed copy.

```sh
git apply --check tools/swarm/restore-coast/integrate.patch
git apply tools/swarm/restore-coast/integrate.patch
node --import tsx tools/swarm/restore-coast/test.ts
```

The same test on the unpatched base should fail with `old WebGL dispose listeners survived context loss`. It rolls and observes a bird in Mandai, and boards the moving ferry with a packed basket. For three real `WEBGL_lose_context` cycles per trip, it checks that graphics loss freezes gameplay, clears old listeners, and blocks Resume. Each restore must redraw the same paused frame, focus the re-enabled Resume button and preserve the trip state. The test also checks that play advances after Resume.

## Budget

- No dependencies, new runtime assets, draw calls or per-frame work. Recovery adds one scene traversal per WebGL loss and keeps no resource registry between events.
- The existing helper deduplicates shared geometry, compiled materials and sampled textures for that traversal. Three drops its instance-buffer bindings without rebuilding the scene when WebGL is lost.
- At each loss, the observed resources must have zero old disposal callbacks. Once the first restored frame uploads visible resources, later restores must keep the same counts. These counts show listener retention, not GPU memory in bytes.

## Results against the pinned base

Chromium with SwiftShader, 640 × 360 CSS pixels at 2× DPR. Counts are geometry / instance / material / texture listeners, before loss → after the first restore → after the third restore.

| Trip | Unpatched | Patched |
| --- | --- | --- |
| Mandai | 36/1/10/3 → 70/2/10/4 → 138/4/10/6 | 36/1/10/3 → 34/1/8/1 → 34/1/8/1 |
| Southern Ferry | 23/0/8/1 → 43/0/8/2 → 83/0/8/4 | 23/0/8/1 → 20/0/7/1 → 20/0/7/1 |

All three patched losses cleared the tracked callbacks in both trips, including callbacks for objects that were drawn earlier and were out of sight at the time of loss. Each restored frame matched the pre-loss framebuffer hash. This test does not cover physical GPUs or phones.

See [source notes](../../../public/swarm/restore-coast/SOURCES.txt).
