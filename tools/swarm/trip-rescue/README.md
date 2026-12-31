# Trip arrivals and recovery

A trip shows its own name and objective while the scene loads. Marina Bay Night Lap uses the night palette, including the short `?f1=1` link. The central registry in `src/day-trips.ts` supplies the same destination for startup, retry and recovery.

If a trip cannot load, **Back to my roll** returns to the market or the selected street save. The action clears the temporary trial and keeps the stored rolls. **Try again** reloads the original address. Other launch failures present the retry control. Returning still requires a connection.

Run `npm run test-trip-rescue` on Node 24. The test uses the real loading screen, rejection handler and exit action. It covers every registered trip, aliases, graphics errors and a simulated failed download. It runs entirely offline.

This check extends the original Southern Ferry report from team #78 and recovery patch from #86 at commit 6573e74. The historical patch is already integrated.
