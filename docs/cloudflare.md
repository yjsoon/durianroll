# Releasing Durian Roll

[durianroll.tk.sg](https://durianroll.tk.sg/) is the production address. Use the **Durian Roll project in Amp** for releases. The Cloudflare Worker `durianroll` serves the contents of `dist/` on this one custom domain. There is no server script, database, account login, CI deploy or automatic deploy on push. The Workers development and preview hostnames are disabled. The site uses the same root-relative links as the Vite build.

## Make a release

1. Review and push the tested commit to [yjsoon/durianroll](https://github.com/yjsoon/durianroll). Record the full SHA and the currently deployed Worker version. Use the same existing Amp credential and Cloudflare account as the previous successful deploy. Only Wrangler needs these values. Keep them out of the repository, client code, test harnesses and logs.
2. Ask Puck to start a Sol release worker in the project directly. Have it check out the exact SHA in a clean directory, match the current Worker version against the previous release and deploy with the configuration in [wrangler.jsonc](../wrangler.jsonc). Ask for the deployed Worker version and live check results. Have the worker archive its thread when it hands back the results. Only the dedicated hostname is in scope. Leave the wildcard and all other DNS and account settings alone.
3. Verify the live game over HTTPS from a second connection. Open the market, pick up a drink, enter [Marina Bay Night Lap](https://durianroll.tk.sg/?trip=night-lap), race, choose **Back to my roll** and check the durian and timer. Check [after dark](https://durianroll.tk.sg/?night=1) and [the full roll](https://durianroll.tk.sg/?watch=full) as well. On a fresh page, sound should start only after the first tap. Set **Pause → Volume** to 0% and back to 100%, and check it silences and restores the game. Look at Capitol Building, Raffles Hotel, Thian Hock Keng, Nagore Dargah, VivoCity and Sri Veeramakaliamman Temple. Roll a [1.6 km durian](https://durianroll.tk.sg/?at=1.2900,103.8400&heading=90&d=1600) across the city and check the aerial buildings and trail. Follow the [Dragon Playground walk](https://durianroll.tk.sg/?walk=dragon) and pick up the first toy.

### Commands for the Amp release worker

Use Node 24 and npm. Set `RELEASE_SHA` to the requested full Git commit. Supply the existing `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` privately in the release environment for Wrangler. No built file needs either value.

Before Wrangler runs, `check-release` checks the Worker name, the one custom domain, the disabled preview hosts and the static asset directory. It also checks that only the fingerprinted files under `/assets/` have the immutable cache rule.

```sh
set -eu
test -n "$RELEASE_SHA"
test "$(git rev-parse HEAD)" = "$RELEASE_SHA"
test -z "$(git status --porcelain)"
npm ci
npm run check-release
npx --yes wrangler@4.177.0 deploy --config wrangler.jsonc --dry-run
npx --yes wrangler@4.177.0 deploy --config wrangler.jsonc
node tools/check-live.mjs --all
```

The local `check-release` command builds the production site, checks the startup and retry screen, resolves the playable [gallery](../README.md#places-to-try) links, tests the map worker, runs the gameplay suite in `test.ts` and opens the built market and all sixteen trips. It never publishes. Keep the old build live if a check fails. Run the dry run and production deploy with the same configuration. Stop if the selected Worker or domain differs from the one above.

Use `node tools/check-live.mjs` for a smaller read-only check from a checkout built at the same SHA. It checks the main entry links, the [Helix](https://durianroll.tk.sg/?road=Helix) and [Cavenagh](https://durianroll.tk.sg/?road=Cavenagh) approaches, all sixteen day trip links, code, styles, worker, credits, the [illustrated guide](https://durianroll.tk.sg/guide.pdf), share card, artwork and sample map files. Both checks verify the packed and canonical map files, cache and security headers, and a genuine 404 for a missing tile. The full check also compares every other served asset. Neither mode requires Cloudflare credentials. Avoid running the full check repeatedly on a metered connection. On a network requiring an HTTPS proxy, run `node --use-env-proxy --use-system-ca tools/check-live.mjs` with the proxy already configured.

The game links to `public/guide.pdf` under **Pause → How to play**. It opens only on request. The link preview is a frame from the market. Refresh it with `node tools/share-card.mjs` after changing the opening scene. The live head tags use absolute URLs on this hostname.

`public/game.webmanifest` identifies the game by the root of this domain. The launcher shortcuts use the standard trip, pace and replay URLs. Rebuild icons from the game’s original SVG with `node tools/home-icons.mjs`. There is no service worker. New builds use the active HTML and hashed assets without a second cache to update.

For changes to the controls, run `node tools/check-touch.mjs` after the build with [Playwright and Chromium available](../README.md#build-and-checks). This optional browser test runs separately from `check-release`. On production, open [Helix Bridge](https://durianroll.tk.sg/?road=Helix) at 390 × 664 and [Bedok Town Park Bridge](https://durianroll.tk.sg/?road=Bedok+arch) at 320 × 568 with touch enabled. Check the place name before starting to roll. It should sit below the district, with room for the Cruise button at Bedok.

## What to check

- The XML icon, web fonts, JS modules, stylesheets and both map workers are served directly. A missing file must never be replaced by an HTML shell. Trips use query strings on `/`, so no catch-all rewrite is needed.
- Each `.bin` is a gzip payload. The [three fingerprinted map files](architecture.md#download-sizes) contain packed data. The original files under `/map/` hold JSON. Cloudflare should serve the file as binary, with the gzip bytes intact after standard HTTP decoding. A successful HTML response in its place will break the map.
- [The cache rules](../public/_headers) apply the one-year immutable policy only to the fingerprinted files under `/assets/`. HTML, the map and the other stable names must remain revalidatable. Check both a first visit and a reload after release. Leave existing browser saves in place during the reload test.
- Cloudflare can add its own Web Analytics script to a compressed HTML response. The game bundle does not add an analytics script. Check for any other difference in HTML and for any change in the bytes of a served asset.
- Saved rolls, stamps, collections and lap ghosts are local to a browser profile and origin. They cannot follow a player to a different hostname automatically. Updating this same host preserves access to them.

## Recovery

A release problem can be reversed by redeploying the last known good commit from a clean checkout, or rolling the Worker back to its recorded known good version. Verify the corresponding assets and playable routes again. No DNS change is needed. Keep the release SHA and Worker version together so a rollback is unambiguous.

For a rollback, start with the previous Worker version. The first launch preceded the checked-in Wrangler configuration. Use the checks from the matching release when comparing old bundles, since the filenames and map formats have changed.

## Release history

These releases went to [durianroll.tk.sg](https://durianroll.tk.sg/) between 31 December 2026 and 1 January 2027 UTC. Each link identifies the exact source used for that deployment. Check the active version in Cloudflare before a release or rollback. Later documentation commits can move `main` ahead of the live build.

| Source | Worker version | What changed |
| --- | --- | --- |
| [0ab65b1](https://github.com/yjsoon/durianroll/commit/0ab65b1ce5b8b51192bb8c76d40942733c14d478) | `72f61806-3bb3-40da-813d-c9fc4cdf797e` | The hawker stall Signboard UI ([11ec5d7](https://github.com/yjsoon/durianroll/commit/11ec5d765ceffe3b9fe2fef9c8d1ca57049b961e)) with self-hosted lettering and a size line map on loading, and street pictures and traffic beside the market loaded gradually before the ramp shows them |
| [088a46f](https://github.com/yjsoon/durianroll/commit/088a46fd938e5fba806c4951516cff523954a112) | `d6440065-a836-45df-bec3-665bbfbc3f43` | City preparation finished before a slow device leaves the market, and the downtown towers' artwork painted on the CPU and uploaded while they are hidden |
| [fdb4ce8](https://github.com/yjsoon/durianroll/commit/fdb4ce87ceb1e4a17a107af9f28add67f4f63760) | `b6e23c54-fe8b-4549-9e8d-1c81c09318f3` | Three drawing detail levels that step down on slow devices and are remembered for the next visit, and quicker distance tests in collisions |
| [629298e](https://github.com/yjsoon/durianroll/commit/629298ed1145135034b902b9694c0d3ffc77c59c) | `96ef8175-e8f0-4354-afdf-0a92363d36b6` | Walking crowds sized by LTA ridership and food-centre stalls, busier at Raffles Place, Orchard and interchanges, quieter in estates and parks, and moving to heartland interchanges at night |
| [afdde16](https://github.com/yjsoon/durianroll/commit/afdde163bbba881273db9f4d8655c368b21e4c4a) | `7c5ef552-a3be-4d35-ba18-8e4943d11939` | Striped kerbs at signalised crossings, National Day flags and lamp banners in August or with `?flags=1`, air-con units in newer blocks' windows, and cost, shader and look review tools with GitHub Actions running `check-release` |
| [3388e0e](https://github.com/yjsoon/durianroll/commit/3388e0e1b4eb919dea79041c8596f8f57dcfc651) | `a349a2e7-d768-4d34-a8b0-838492749aa0` | Orchard shop windows painted on the CPU, bougainvillea troughs on overhead bridges and air-con units on HDB flats, and shaders prepared again after a lost WebGL context is restored |
| [c37530b](https://github.com/yjsoon/durianroll/commit/c37530b1684f37cf7fec23c79586887187772800) | `bef3b575-2a74-4e2a-b085-35b7cb7d1426` | Singapore recordings of a food-court crowd, MRT door warning and a koel, a late save from another tab picked up on arrival, and Dragon Playground pickup-size and offshore foam test coverage |
| [d4bc877](https://github.com/yjsoon/durianroll/commit/d4bc87716b365bf16daeb7f518168a3b5bb4bce3) | `405ecbbf-de9b-402c-92fc-f31a3023ac56` | Stall, crossing and MRT chime sounds from Straits Rush, gaps closed in the Marina Barrage model, and a walk compass that moves on only while rolling |
| [b991d9a](https://github.com/yjsoon/durianroll/commit/b991d9a70dc34f0d89019f97e5aee2034d1975e5) | `1439250e-3e2f-4ec1-a6f0-42a23e9a8ac1` | A way back while a walk link is loading, controller paging through every clue, and Marina Barrage's courtyard, path and solar rows |
| [bafc8b8](https://github.com/yjsoon/durianroll/commit/bafc8b8629157f09940b01ca300bdd6bb43ea338) | `92de13e1-e265-432d-805e-38d58a5295b0` | One Good Roar at Merlion Park, a taped-off breakfast row that opens at 2 m, ice cream cart and myna calls on street rolls, a way back when walk pickups fail to load and the last Siloso find pointed across the lagoon |
| [90a7bf6](https://github.com/yjsoon/durianroll/commit/90a7bf62b667183cfc4050341c3c1e18de8b16d6) | `1038089c-aff4-433e-bddf-ac70018befbb` | Auntie Gao's order chit on the Countdown result, an original soundtrack with a music switch, and frame timings with `?perf` |
| [77932ae](https://github.com/yjsoon/durianroll/commit/77932ae56f84a8837f7298e82510c5f3f6c790ce) | `6c96b12c-3248-4fa4-8f8f-def852d30d72` | Lau Pa Sat's plaza paving stays drawn in front of the market, and the walk compass stays local through detours and growth gaps |
| [21faa05](https://github.com/yjsoon/durianroll/commit/21faa05604deec1c0548366dd3c96ee4918042e8) | `b33c0ec2-8576-426d-b781-1a3c1193c4ff` | Winning postcards keep Singapore and the island ring from the finale, with a paper edge |
| [b20d2e8](https://github.com/yjsoon/durianroll/commit/b20d2e863955134cc1399e93a11a8f1e009cac2c) | `1855f296-6499-4ece-afc1-e362726c2eea` | Lau Pa Sat's eight illustrated fronts and octagonal edge, a Satay Street supper walk, and island keepsake shaders prepared before the first landing |
| [98d39e6](https://github.com/yjsoon/durianroll/commit/98d39e66d13248ae445fd82808056077e3aef96c) | `5ed62b0a-c1b6-4ae6-8518-d2eba87cee52` | Island chart shaders prepared in the aerial city before the sea crossing |
| [f908a83](https://github.com/yjsoon/durianroll/commit/f908a830aded25c640991ef8950f0b65c88d57ad) | `bc8c1802-1a06-4192-82c3-af1bbe20b8c0` | The 41 Singapore sets as collection hunts with a clue, picture checklist and pickup sizes, and market exit shaders warmed before the street appears |
| [e136d6f](https://github.com/yjsoon/durianroll/commit/e136d6f8535b090b82747cc7ff35931c222dd23f) | `7557ec93-934b-4b1a-9e23-e0aec7f5b3bb` | Look for local footpath pickups before pointing back to the market |
| [312f3d6](https://github.com/yjsoon/durianroll/commit/312f3d6de534ba0279281323fd23df2904245b6f) | `53cc6102-1774-4509-89e0-524a2ebe0124` | Traditional toys and a neighbourhood walk at Toa Payoh Dragon Playground |
| [d911399](https://github.com/yjsoon/durianroll/commit/d911399cc7646f72c48c5374df5a07902c4f82f4) | `c3b652ae-5703-4a43-a76f-d6f718e56f70` | Street shaders built one at a time before leaving the market, and faster solid faces in Lite |
| [0bf234e](https://github.com/yjsoon/durianroll/commit/0bf234ea8d1b6e16c9673ef2af577e823cfa933d) | `abb209f3-5aae-4b56-b016-b1c1e47424b8` | A way back from a stalled day trip, evenly lit Robertson Quay paving in Lite, no street pickup hints from expressways and Cruise clear of expressway messages |
| [352c2e5](https://github.com/yjsoon/durianroll/commit/352c2e512d4418a94dd63cc586a0dd654c401361) | `25a2d6a3-2120-4622-a636-34b864351cb0` | Street loading and shader warm-up: terrain tiles decode in the background, shadowless shaders build before 75 m and slow devices settle quality before the street appears |
| [6e84d9a](https://github.com/yjsoon/durianroll/commit/6e84d9a9d328f109789d9a00280daf5a44ca86d3) | `8c3a9a9f-b5f2-4869-a213-e6cfae20b318` | Upload only the changed rows of the trail mask and aerial atlases above 1.6 km |
| [9abeb21](https://github.com/yjsoon/durianroll/commit/9abeb215c91b3ca19c59e4d9c43a622b143b7e6c) | `ddc181a1-2522-4a1e-a079-b75ef7cefa2a` | 34 SingaRide-based landmarks from the Civic District to Changi, pickup suggestions only where there is a way in, and wide durians kept in tunnels after reload |
| [07eda0c](https://github.com/yjsoon/durianroll/commit/07eda0c1be4201f08d7b282e13debda69b8a05e2) | `b72afb9b-54fc-4dba-9fb4-d8e260ce7c34` | One shared sound mixer with a Volume slider in Pause |
| [a01cdc0](https://github.com/yjsoon/durianroll/commit/a01cdc073cc8aaba3b33861bd63988b9da97c420) | `587e80bb-89ab-48fe-bb2b-56213acb495f` | Save the roll after a map jump |
| [82ffbf4](https://github.com/yjsoon/durianroll/commit/82ffbf409b3f38748a2a8ca50fa7b5c1a2898689) | `e1e764a4-2e7c-497f-918a-3f1b1af047cd` | Return to the same spot after a map jump and optional pins for nearby pickups |
| [258e5db](https://github.com/yjsoon/durianroll/commit/258e5db4e15a9de1b778073a5e05993808f98247) | `36373cee-4c5d-452d-baac-0da593ccffad` | Free Play, Turbo and size rallies, filled tree gaps, the Tekong ferry walk and minimap steering |
| [60f1e8b](https://github.com/yjsoon/durianroll/commit/60f1e8bd5f4842de29f43b5cad2ef0eed64efe2e) | `51e023a9-c75f-4fd7-9fa1-78fc76d9683d` | Separate location labels from the steering tips and Cruise button on phones |
| [9871f22](https://github.com/yjsoon/durianroll/commit/9871f226502e507f1a6f2366c1d69cdc121d3b6b) | `339e0477-aa8b-467e-b4c5-1a1982e543ac` | Clearer bridge approaches, fewer camera rays on turns and a playable gallery in the README |
| [3034d2c](https://github.com/yjsoon/durianroll/commit/3034d2c468abf57452c6c85b6bde4b5767c195c3) | `d392fde3-6968-443a-a84a-b8a32684eb44` | Smaller map downloads, a retry button at startup and consistent pickup sizes in Pause |
| [56215be](https://github.com/yjsoon/durianroll/commit/56215bedf637dc29c2f416a85c39fb1a4d44eed5) | `0545d0c5-f35b-4cd6-a5aa-2f5d82d358d1` | Home screen shortcuts, illustrated guide and smoother junctions |
| [45f49db](https://github.com/yjsoon/durianroll/commit/45f49db38cb1f0c9b79e2668e510e37b48fe5e01) | `fa0ad91d-9b75-4747-801c-1670d04c0661` | Public launch on Cloudflare with the Marina Bay night race |

For `60f1e8b`, Amp and a second connection each passed 1,108 URL and file comparisons, including sixteen trip links, two bridge links and 767 compressed maps. A missing map returned 404. Requests with a matching ETag returned 304 for the manifest, the map overview, the entry script and the game stylesheet. The home page, Helix and Bedok links delivered identical HTML on repeat visits. The HTTP Night Lap link redirected to HTTPS with its trip selection intact. The [playtest log](playtest-checklist.md#release-checks) records checks that require a running game.
