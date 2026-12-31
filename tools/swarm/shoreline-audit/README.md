# Shoreline audit

From the repo root, with `npm ci`, Node 22+ and `agent-browser` with Chromium installed:

```sh
AGENT_BROWSER_ARGS=--disable-webgl node --import tsx tools/swarm/shoreline-audit/test.ts
```

The command starts a loopback Vite server and a fresh Chromium session, then closes both. The flag uses the game's Lite renderer for headless runs. Pass route names to run a subset: `siloso`, `siloso-float`, `east-coast`, `timber`, `pontoon`, `flyer`. Set `SHORE_OUT` to save entry and recovery screenshots. Every run prints positions, transitions, support, splash and recovery measurements as JSON.

Each route opens a public 60 cm location link about 3 m inland, holds **W** to cross, and holds **S** to return along the same line. The observer copies state after each real draw. It does not move the player, change velocity, seed saves, skip clocks, or disable obstacles and pickups. The fixed edge checkpoints distinguish a real crossing from contact that flips in place. The return checks cover rising in the water, reaching the appropriate dry support plane, and clearing water drag and spray after release.

The [original trace](proof.jsonl) records a second splash near the first swim ring, about 1.5 m off Siloso. The collision solver treated the toy as solid pavement. The ring now dips and the buoyancy spring lifts the durian. Every lane must have exactly one entry splash and one return to shore. Run `npm run test-shoreline` for the matching six lanes without a browser, including the float crossing at 20, 30 and 60 Hz.
