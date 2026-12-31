# Shoreline audit

From the repo root, with `npm ci`, Node 22+ and `agent-browser` with Chromium installed:

```sh
AGENT_BROWSER_ARGS=--disable-webgl node --import tsx tools/swarm/shoreline-audit/test.ts
```

The command starts a loopback Vite server and a fresh Chromium session, then closes both. The flag uses the game's Lite renderer for headless runs. Pass route names to run a subset: `siloso`, `siloso-float`, `east-coast`, `timber`, `pontoon`, `flyer`. Set `SHORE_OUT` to save entry and recovery screenshots. Every run prints positions, transitions, support, splash and recovery measurements as JSON.

Each route opens a public 60 cm location link about 3 m inland, holds **W** to cross, and holds **S** to return along the same line. The observer copies state after each real draw. It does not move the player, change velocity, seed saves, skip clocks, or disable obstacles and pickups. The fixed edge checkpoints distinguish a real crossing from contact that flips in place. The return checks cover rising in the water, reaching the appropriate dry support plane, and clearing water drag and spray after release.

`KNOWN siloso-float` records a baseline anomaly: near the first floating ring, contact becomes dry about 1.5 m offshore and the return into the water produces a second splash. A parallel line 1.5 m away is the clean control. The suite reports the specific signature separately from new failures; other transitions, missed crossings or incomplete recovery still fail. Use `SHORE_STRICT=1` to make that finding fail the run too. See [the captured measurements](proof.jsonl) for all six routes on the requested base.
