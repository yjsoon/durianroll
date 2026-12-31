# Novice market laps

Every input-only pilot left Tiong Bahru Market on the integrated `origin/main` checkpoint [`72a340a`](https://github.com/yjsoon/durianroll/commit/72a340aee4ffc42cc30f81b549a27c3d0de8803b). The repeatable problems were **silent wrong-way blocking** and **a missed kopi catch that the player could still recover**. Neither required changing the ramp collision or pickup size rules.

## What happened at 20, 30 and 60 Hz

These are scripted novice-like behaviors, not observations of recruited players. Each rate runs all ten profiles from the normal 60 cm Countdown spawn. Time starts at the first controllable frame, except the first-pickup column, which starts at the first movement key. Values in the table are ranges across the three rates, in seconds.

| Profile | Behavior | First named pickup | Street arrival | Result |
|---|---|---:|---:|---|
| Straight | Hold forward with small corrections | 0.17–0.20 | 14.20 | Stool becomes ready; no return |
| Hesitate | Read, move, release, then resume | 0.17–0.20 | 15.83–15.85 | No stall |
| Counter glance | Brief left diagonal and late right correction | 0.25–0.27 | 14.57–14.60 | No stall |
| Counter overshoot | Hold left diagonal, reverse, cross back | 0.25–0.27 | 17.15–17.17 | Reached 2.93 m left of center at 30 Hz |
| Seats glance | Brief right diagonal, then overcorrect left | 0.22–0.25 | 14.35–14.37 | No stall |
| Seats overshoot | Cut in at the first table, reverse, re-enter | 0.22–0.25 | 17.77–17.80 | Missed flying kopi; collected the same cup from the floor |
| Wrong way | Hold reverse against the rear boundary, pause, then leave | 0.52–0.55 | 25.13–25.15 | 4.00–4.05 s blocked, no impact cue |
| Boost then lift | Boost out, lift off, then correct left | 0.13–0.15 | 13.17–13.20 | No stall |
| Late ramp turn | Stay left past the funnel, then correct right | 0.17–0.20 | 15.55–15.57 | 1.35–1.37 s slower than straight; no stall |
| Second helping | Bump stool, grow, reverse for the same stool | 0.17–0.20 | 18.92–18.95 | Exactly one stool +250 reward |

- **First feedback is fast.** The median time to the first named pickup in the model was 0.21 s, with a 0.13–0.55 s range. The ticker accepted 328 of 3,197 pickup events (10%). The other events still counted and could change size or cargo; ticker suppression is not a capture failure.
- **The wrong-way stall gives no recovery instruction.** In all three runs less than 20 cm of progress for at least 1 s flagged the stall. The rear boundary stopped movement at about 3.4 s, with no impact cue through the release at 7.4 s. Chromium still showed “Food stalls · 29 m” and the optional tissue order. The camera faced into the market, so the surface blocking reverse was off-screen. This was the only stall in the matrix. After 0.75–1 s of sustained input into the rear boundary, show a forward arrow and “W · Roll toward the ramp” (equivalent wording for touch/controller). Keep ordinary reversals, including the stool return, cue-free.
- **The kopi catch fails silently, then recovers.** The seat-side bump launched the same kopi peng at 1.50 s in all three rates. Chromium showed the catch arrow, but the cup was hard to pick out among nearby objects. The bonus window accepts contact only from 0.55 to 0.94 s after launch, about 0.40 s total before eligibility and position checks. All three laps missed the catch and picked up the same cup at 4.45–4.50 s without the bonus. Mark the landing spot while the cup is airborne; after landing, show “Missed the catch · Roll over the cup” for about 1.5 s or until picked up. Keep its point bonus and physics unchanged.
- **The stool and ramp work as recovery paths.** The model showed the stool requirement at 1.08–1.10 s, readiness at 4.50 s and the +250 confirmation at 6.70–6.75 s. A straight roll sees the ready cue but leaves without claiming it. Preserve the existing arrow and add “Double back” to the ready label before adding other hints. The late ramp correction recovered at every rate without blocking and Chromium already showed “Market exit · 12 m” on the ramp. Keep that HUD cue and the funnel geometry. If players still miss the turn, test a painted chevron where the funnel starts (aisle metre 30) rather than adding a second HUD instruction.

The same input profiles also exited 30/30 on pre-integration `c4db093`. First pickup, the three rear-wall stalls, three missed kopi catches, and three stool bonuses reproduced on both. Exit timings changed by at most 0.05 s in this matrix. The integrated market shows the optional chope order strip in the browser; these replays did not try to optimize or complete that side quest.

## Browser proof

Chromium replayed ten keyboard laps, one per profile across 20, 30 and 60 Hz. All ten showed the Seng Poh Road arrival toast at 13.20–25.20 s, and the first pickup banner appeared within 0.20–0.60 s of starting to move. The 60 Hz replay showed the stool readiness at 4.50 s and the +250 confirmation at 6.75 s. The [HUD log](browser-proof.json) records the changing cues; the [six-frame sheet](proof.webp) shows how they looked. The model trace establishes low displacement and cup identity, which still frames cannot show.

## Reproduce

Use the repository dependencies and run from its root with Node 24 or newer. The fast matrix uses the shipping `Game.step` loop and `ceil(90 / Hz)` substeps with ordinary digital WASD/Shift inputs. Its only setup differences from `new Game()` are the normal fresh URL's Countdown preferences and an observational pickup callback. The pilot uses coarse position observations at 5 Hz to steer and reads whether the stool is ready. It never sets pose, speed, inventory, time, targets or pickup eligibility. The optional JSON records every key change, collision, toss, banner decision, stall, pickup ID and departure.

```sh
npm ci
mkdir -p .amp/in/orb-backup/novice-laps
node --import tsx tools/swarm/novice-laps/test.ts .amp/in/orb-backup/novice-laps/laps.json
npm test
npm run test-feel
npm run test-ramp
npm run build
npm exec -- vite preview --host 127.0.0.1 --port 4189 --strictPort
```

With `agent-browser` and its Chromium installed, run the browser pass against that local preview. Each lap opens in a fresh incognito context and uses trusted keyboard events through CDP. The only script shim supplies a fixed cadence to the animation callback and reads visible HUD text; it cannot access the game. The default browser pass covers each profile once across all three rates; pass `all` as the third argument to replay all 30, or use a comma-separated list such as `second-helping:60,late-ramp-turn:30`.

```sh
node --import tsx tools/swarm/novice-laps/browser.ts .amp/in/orb-backup/novice-laps/browser http://127.0.0.1:4189/
```

Chromium uses the real Lite renderer at 720 × 450 CSS pixels and 2× DPR. The measured Hz values are game callback cadence, not hardware frame throughput, and the times are game-clock observations, not end-to-end input lag. This is desktop keyboard coverage only; touch, gamepad, WebGL and physical-device latency were not tested.
