# A trip edit no longer renames the boot code

Branch `swarm/travel-cache`, base `393f45c672927f6fa18b41a82d8a9c506a6693f1`. One edited line in a lazy trip gave 13 JavaScript files new hashed names, 368 kB gzip, including the 210 kB entry that every visitor loads. With the patch the same edit renames 2 files, 15 kB: the trip and a 10 kB entry.

## Provenance

Review #97, against `src/main.ts:23–44,103`, `src/swarm/little-india/index.ts:9` and `vite.config.ts:9–21`: "one in-memory Tekka copy edit changed 12 JS hashes (361 KB gzip across routes), including the 203 KB gzip entry even for non-visitors; an unchanged rebuild matched all." This base has one more trip, so the count here is 13. The code is original to this branch and uses only Rollup's documented `manualChunks(id, { getModuleInfo, getModuleIds })`. No new package, no third-party code.

## Cause

A chunk's file name hashes its code and the file names it loads. `src/main.ts` names every lazy trip, so a trip edit renames the chunk that holds `main.ts`. At the base that chunk is the whole boot chunk (`index`, 119 game modules), and 11 lazy chunks read shared code from it, so they are renamed too.

## Implementation

`chunks.ts` (72 lines) exports `apart(name)`, a wrapper for the existing `manualChunks` function. `integrate.patch` (`git apply tools/swarm/travel-cache/integrate.patch`) adds it to `vite.config.ts`: 5 lines added, 2 removed. `main.ts` and the trips are untouched.

- **The entry keeps only `main.ts`** and Vite's preload shim. Nothing imports it, so its name can change without renaming anything else.
- **The 119 other modules of the old entry move to a `game` chunk**, in the same execution order. Only code already loaded at boot can join, so lazy trips stay lazy. Vite preloads `game` from `index.html` like the other boot chunks.
- **Every other module stays in its chunk.** Rollup gives a named chunk the unnamed modules it imports, earliest in execution order first. Naming `game` alone let it take 53 modules from `guide` and `miniatures`, and a `game.ts` edit then renamed 864 kB instead of 589 kB. The plan reproduces that rule and names those modules explicitly.

## Performance

Measured by `test.ts`: production builds in memory, minified, gzip level 6, Vite 6.4.1, Rollup 4.71.1, Node 26.15. Each row adds one statement to one file and counts the files whose hashed name changes, which is what a returning visitor downloads again. The review's own copy edit ("Roll through" to "Roll past") gives the same first row.

| One edit in | Base plan | Patched plan |
| --- | ---: | ---: |
| Tekka trip (`little-india/index.ts`) | 13 files, 368.4 kB | 2 files, 15.2 kB |
| `main.ts` | 12 files, 363.2 kB | 1 file, 10.0 kB |
| `game.ts` | 20 files, 589.4 kB | 21 files, 589.8 kB |

A visitor who opens no trip downloads 210.5 kB again after a trip or `main.ts` edit at the base, and 10.0 kB with the patch.

| | Base | Patched |
| --- | ---: | ---: |
| Entry | 210,463 B | 9,997 B, plus `game` 200,983 B |
| JavaScript at boot | 1,280,156 B, 10 files | 1,280,646 B, 11 files (+490 B) |
| All JavaScript | 1,470,631 B, 30 files | 1,470,957 B, 31 files (+326 B) |

## Tradeoffs

- **Adopting the plan renames 28 of 31 files once, 1,268 kB (1,079 kB at boot).** Their modules are identical, but Rollup re-letters colliding export aliases when a chunk is added; in `three-core`, `places` and `transport` only the final `export{}` line differs. `streets`, `kerbs`, `spotter`, the stylesheets, fonts and worker keep their names. A boot-only visitor is ahead after six trip or `main.ts` deploys (200 kB saved each). Landed with a change that already edits game code (589 kB renamed anyway), the extra is about 680 kB across all routes.
- **Game edits cost 0.3 kB more**, and boot makes one more preloaded request.
- **The plan copies a Rollup rule** (`getChunkDefinitionsFromManualChunks`). If an upgrade changes it, modules shift between chunks. The bundle still runs, and the test fails on the "same chunk" check.
- **Not fixed: lazy files named by shared code.** A `spotter` edit renames 21 files at the base and 22 with the patch (590.8 and 591.1 kB); a `night/weekend` edit 13 and 14 (372.9 and 373.3 kB). `hud.ts`, `night/lights.ts` and `map.ts` hold those `import()` calls and are imported everywhere. Only moving the calls helps, which chunking cannot do.
- **An edit that changes what a chunk exports still renames it**, for example a trip that starts using a helper `guide` did not export. That is the same at the base.

## Verification

`node --import tsx tools/swarm/travel-cache/test.ts` (about 45 s, existing packages only, no browser, network or server; nothing is written). It builds nine times, under the base plan and the patched plan, and gives the same result whether or not the patch is applied to the tree. It checks that:

- the base plan shows the fault, and an unchanged rebuild under the patched plan matches every name and `index.html`;
- a Tekka edit renames exactly `index` and `little-india`, and a `main.ts` edit exactly `index`;
- the entry holds one source module, `main.ts`, and no chunk imports it;
- every module is in the chunk of the same name as before, except the old entry's, which are in `game` in their former order;
- the boot set gains `game` and nothing else, `index.html` preloads it, and asset names are unchanged;
- total gzip grows by under 1 kB, and a `game.ts` edit renames the same files as before plus `game`;
- `integrate.patch` applies to the tree, or reverses if already applied.

Two deliberate mistakes in `chunks.ts` each fail it: a dispatcher pattern that never matches, and dropping the rule that keeps existing chunks intact.

With the patch applied these also pass: `npm run build` (`tsc` and `vite build`; the "larger than 500 kB" warning for the entry is gone), `npm run test-bundle` (the built entry, preloads and first input, then all 15 built trip routes in LinkeDOM), and strict `tsc` on `chunks.ts` and the patched `vite.config.ts`.

## Limits

- Not run in a browser or against the deployed host. The saving assumes hashed files are cached long-term and `index.html` is revalidated; the host's cache headers were not inspected.
- The spotter and weekend figures come from the same builds run by hand, not from `test.ts`. The full `ui-test.ts` list was not run.
- Vite's preload shim now runs after the game modules instead of before them, still ahead of `main.ts`.
- The entry is as large as `main.ts` (41 kB source). Its static imports join `game` automatically; its own code is downloaded again on every trip edit.
