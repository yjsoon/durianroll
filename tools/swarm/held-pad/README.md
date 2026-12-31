# Held pad

Swarm #85, following the #75 slot-review finding, on `6573e745b65608715e59be828a6e17ba9488f1fe`. Original patch and test; no external code or assets. `integrate.patch` changes only `src/controller.ts`.

Menu A confirms only when both the current and previous menu samples are navigation-neutral: no D-pad direction or left-stick input past the existing menu threshold. An A edge during navigation or on the release sample is discarded. Holding A through neutral does nothing; release it and press again. Direction takes priority on a chord and retains its repeat timing. Raw A edges for first launch, gameplay input, and dialog focus rules are unchanged.

```sh
node --import tsx tools/swarm/held-pad/test.ts --baseline
git apply --check tools/swarm/held-pad/integrate.patch
node --import tsx tools/swarm/held-pad/test.ts
```

The default test applies the patch to an isolated copy and runs the real controller with synthetic pad samples and a small dialog double. The base clicked **Restart roll** once in each accidental sequence (held direction and same-sample release), failing 2 of 4 cases. With the patch both sequences produced zero clicks, a deliberate press clicked once, and all 4 cases passed. Controls cover paused Day trips navigation, launch and resume, and the first-launch A edge. No browser, server, network, physical controller, or real save was used by the test.

The guard reuses existing direction state, with no added allocations, queries, timers, or work in gameplay polling. No frame-time benchmark was run.
