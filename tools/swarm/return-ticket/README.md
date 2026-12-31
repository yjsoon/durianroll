# Return Ticket

Short street tours and the full demo now carry `save=street` forward when the street roll is the only saved roll and the URL doesn't name a slot. An explicit `save` choice still wins. If both rolls exist and the URL doesn't name a slot, the market remains the default. Normal loads, the MBS replay, and direct day-trip links keep their existing defaults.

## Integration and proof

The shared hook is in `integrate.patch`. From the repository root:

```sh
node --import tsx tools/swarm/return-ticket/test.ts
git apply --check tools/swarm/return-ticket/integrate.patch
```

The test uses only Node APIs beyond the repository's `tsx` loader. It covers 10 cases, including mixed demo, location and trial parameters, explicit slot choices, both saves, no saves, and a day trip with a stale demo parameter.

At the base revision, Shenton → Take over → Orchard Underground emitted `?trip=orchard-underground` with only a street roll saved. The full replay's exit also omitted `save=street`. With the patch, Shenton emits `?trip=orchard-underground&save=street`. Leaving the full replay for play emits `?save=street`; choosing Orchard from that roll uses the same trip URL. On the trip, **Back to my roll** emits only `?save=street`, including when the incoming trip URL carries stale watch, location, and trial parameters.

## Budget and provenance

At most two save lookups and one history replacement per eligible demo launch. No per-frame work, new storage keys, assets, network requests, or dependencies. The change adds no save writes and leaves trip isolation and the choice syntax alone.

Based on `yjsoon/durianroll` at `9ebfe4cbace370018b53bbab89088683469afe3c`. The hook reuses the existing `sgSave` and `sgMarketSave` slots, the tour takeover and restart path in `src/main.ts`, and the trip URL cleanup in `src/day-trips.ts`. No third-party material was added.
