# Durian Roll

This is a TypeScript, Vite and Three.js game. See [how to run it](README.md#run-locally), [the map and simulation](docs/architecture.md) and [focused tests by feature](docs/team-index.md).

## Production

Use the Durian Roll project in Amp and [the Cloudflare release guide](docs/cloudflare.md) when publishing an approved release. The production game is **https://durianroll.tk.sg/**. The custom domain serves the Vite build as Cloudflare Workers Static Assets. A Git push alone leaves production unchanged. The old Sites deployment is retired from the release workflow.

Build on Node 24 with `npm ci` and `npm run check-release`. Keep the release commit and Worker version together. The public verification command is `node tools/check-live.mjs --all` from a build of the deployed commit. It needs no credentials.

Use the current sources for changes. All historical swarm patches are already accounted for on main. Retain the canonical map downloads, [licence notices](public/DATA_LICENSES.md) and saved-roll compatibility when changing assets.
