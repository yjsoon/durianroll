# Rail resume budget

Measured 31 December 2026 on a Linux orb, Node 26.15.1, against `a58632fa6e58153f1d39d2b016a7c37ffe1a2e40`.

| Item | Cost |
| --- | ---: |
| New source | 1 file, 75 lines, 2,981 bytes |
| Patch to existing files | 4 files, +11 −4 lines |
| Built JavaScript, all chunks | 3,649,113 → 3,650,315 bytes (+1,202) |
| Same, each chunk `gzip -9` | 1,392,160 → 1,392,671 bytes (+511) |
| Save, idle roll | 0 bytes, no key |
| Save, one braking train | 39 bytes at street time 0; 50 bytes per train with full-precision times |
| Save, crossing trip | 34 bytes alone, 23–26 beside a train |
| Save, typical worst case (one train and the trip) | 95 bytes |
| New assets, textures, map bytes, network requests, dependencies | 0 |
| New timers, listeners, storage keys or slots | 0 |

## Lifetime of the key

- A train entry is written only while street time is under `braked + 3` or under `release`, so it lasts at most 3.24 s after the last carriage pickup on that train.
- The crossing entry is written while its cycle is the current or previous 28 s signal cycle, so it lasts at most 56 s after the walkers were last moved.
- `restoreResume` reads at most 16 train entries. The save has no cap; 70 trains exist and each needs its own pickup within three seconds to appear.

## Runtime

- `saveResume` scans 70 trains: 0.98 µs per call, mean of 100,000 calls on an idle roll. It runs with each save, not each frame.
- `restoreResume` runs once per load.
- The crossing adds one `WeakMap` lookup per crossing walker per simulation step, six while the tile is in range. One three-field object per roll replaces the three fields each of the six crossing walkers carried. Frame time was not benchmarked; the change is below what the existing 30 Hz benches resolve.
- `test.ts` takes 1.5 s and loads no map tiles.

## Not measured

Browser load time, GPU time and phone performance. Nothing in this patch draws.
