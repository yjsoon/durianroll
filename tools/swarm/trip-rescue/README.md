# Trip rescue

Swarm #86 follows the Southern Ferry failure reported in review #78 (night-mobile). It is based on `yjsoon/durianroll` at `6573e745b65608715e59be828a6e17ba9488f1fe` and adds no third-party material. The only production change is the `src/main.ts` launch rejection handler in `integrate.patch`.

On a failed trip launch, **Back to my roll** uses the same exit as a working trip. It replaces the failed URL with the default market URL or `?save=street`, drops launch overrides, and clears the session trial without touching either saved roll. **Try again** still reloads the original URL. The handler recognizes the day-trip registry, the legacy `?tricks=1` link, and `?trip=night-lap` ahead of registration. Ordinary failures keep their original message and retry behavior.

The failure path adds one native button with a 44 px minimum height. It uses no new assets, imports, timers, save keys, or frame work. Showing the control needs no network request. Returning still needs the base game to load; this patch does not add offline game caching.

```sh
node --import tsx tools/swarm/trip-rescue/test.ts
git apply --check tools/swarm/trip-rescue/integrate.patch
```

The Node test runs the actual catch handler and trip exit with the splash markup and simulated launch rejections. Before (`--baseline`), a rejected Ferry import exposes one action and fails the two-action assertion. After, all nine cases pass: six failed trip launches can return in one click without reloading the trip or accessing local storage, and three non-trip failures remain retry-only. No browser, server, or network runs in the test. Visual layout, a real rejected chunk request, and loading the destination while offline were not exercised.
