# Trip exits ask before a stamp is lost

Branch `swarm/trip-quota`, base `6573e745b65608715e59be828a6e17ba9488f1fe`. Review #75 (slot-review) found that leaving a day trip skipped the storage-full question that every other page change asks. A trip writes its stamp once, on completion. When the browser's store is full that write is refused, the stamp lives only in the tab, and **Back to my roll**, Mandai's **Restart** and Junction Rally's **Retry** and **Leave** dropped it without a word. They now ask first.

![The question above Mandai's pause menu](prompt.webp)

## What changed

`src/swarm/trip-quota/index.ts` (66 lines) adds one function, `depart(go, desk?)`. It runs the page change at once unless progress is waiting on a full store. Then it shows quota-rescue's existing prompt through `hold`, with the same **Stay** and **Leave anyway** buttons, and runs the page change only if the player leaves anyway.

`integrate.patch` touches three files, 15 lines added and 6 removed:

* `src/day-trips.ts`: `leaveTrip` goes through `depart`. Ten trip modules call it directly, so their **Back to my roll** is covered too, not only the two named in the review. The other five trips leave through the pause menu, which `main.ts` already guards. The link it builds, the return ticket (`save=street`) and `stampTrip` are unchanged.
* `src/swarm/mandai-wings/index.ts`: **Restart** reloads the page, which reads the stamp back from the browser, so it asks too.
* `src/swarm/junction-rally/index.ts`: **Retry** and **Leave** sit on the HUD outside the pause menu, so they never reached the gate in `main.ts`. They now ask in the HUD's own menu. The roll pauses behind the question, and **Stay** lands on the pause menu as the main game's prompt does.

No `main.ts` change, no guide write, no new storage key, CSS, asset, timer or dependency. `public/swarm/trip-quota/` is not needed.

## Decisions to review

* `main.ts` already asks before it calls `leaveTrip` from the pause menu. Without a way to pass that on, `depart` treats an open prompt (`#quotaLeave` inside an open dialog) as the player's answer and goes straight through. That avoids a second identical question. A `force` argument from `main.ts` would be cleaner and is a one-line follow-up for whoever owns that file.
* A scene page such as Mandai replaces the HUD and has no `#menu`. `depart` adds a `<dialog id="menu">` to the body for the question so it picks up the game's menu styling, shows it above the scene's pause dialog, and removes it on **Stay** or Esc. Keys pressed inside it don't reach the scene, which otherwise toggles its pause menu on Esc (River Run also on M and C).
* Guard copy only. When a stamp is waiting, the first sentence says so: "This browser has no room left for Durian Roll, so this trip’s stamp isn’t saved. Leave or restart now and you’ll have to earn the stamp again." With other progress waiting too it adds "and some other progress" and "your newest finds or settings may be missing". Without a stamp the main game's wording stays. Buttons, labels and roles are quota-rescue's, untouched.
* The pause menu's **Back to my roll** on a HUD trip still shows `main.ts`'s wording ("some progress isn’t saved"), because that prompt is raised there.
* Completion itself is unchanged. A trip in the main game already shows quota-rescue's toast when the stamp is refused. A scene page has no toast and this branch adds none.
* Left alone, outside the named scope: the reload and variant buttons of the other scene trips (Supertrees, Seletar, River Run, Container Port), which call `location.reload()` or `location.replace(url)` directly, and closing the tab.

## Test

```sh
node --import tsx tools/swarm/trip-quota/test.ts
```

Node, `tsx` and `linkedom` only. No browser, network or server, and nothing is written inside the repository. It checks that all three hunks of the patch apply, then plays one departure in two fresh processes: through `leaveTrip` as `src/` has it, and through a copy of `day-trips.ts` with the patch applied, built in a temporary folder that links back to the real `saves.ts` and `swarm/`. Storage is a map with a character budget that throws `QuotaExceededError`. Once the patch is integrated the test notices and runs the second half against the tree itself.

Before, on the base: Mandai is completed on a full store, the browser refuses the stamp, and `leaveTrip()` calls `location.replace('…/?save=street')` at once with no dialog. The stamp is gone. The test asserts exactly that, so it fails if the bug stops reproducing.

After, with the patch:

1. the same exit opens one prompt with the stamp wording and does not navigate;
2. a key pressed inside the prompt does not reach a scene's key listener;
3. **Stay** leaves the page, `sgTrial` and the waiting stamp as they were, and removes the prompt;
4. Mandai's restart asks, and Esc closes and removes the prompt without reloading;
5. Junction Rally asks in the HUD menu, pauses, uses the two-item wording, and **Stay** shows the pause menu;
6. a `leaveTrip` call made while `main.ts`'s prompt is being answered navigates once, with no second question;
7. **Leave anyway** goes once to `?save=street`, and only then clears `sgTrial`;
8. when room returns, the retry stores both stamps and leaves without building a prompt;
9. a waiting setting with no stamp keeps the main game's wording;
10. a browser with storage switched off is never asked.

Nine deliberate breakages of `depart` each fail the test: no open-prompt check, no key isolation, prompt not removed on Stay, or on Esc, no pause, always a second dialog, prompt left behind after a successful retry, one wording for both cases, and the stamp wording dropped. Removing the early return for an empty queue does not fail it. That line only saves building a dialog.

## Verification

| Check | Result |
| --- | --- |
| `tools/swarm/trip-quota/test.ts` on this branch | Passes. Before: left at once, stamp gone. After: asked first. |
| Same test on a tree with the patch applied | Passes in its integrated mode. |
| `tsc --noEmit` with the patch applied | Passes. |
| With the patch applied: return-ticket, junction-rally, mandai-wings and quota-rescue tests, `ui-test.ts dayTrips`, `ui-test.ts --trips`, `vite build` and `ui-test.ts bundle` | All pass. |
| Headless Chromium against `vite`, software WebGL, 1280 × 720 and 390 × 844 | See below. |

Browser run: `localStorage` was filled until Chromium refused one more character (`QuotaExceededError`, code 22). The stamp was then written by calling the page's own `stampTrip` from the console, not by playing either trip to the finish. On Mandai the prompt appeared above the pause dialog; Esc and **Stay** closed only the prompt and returned focus to **Back to my roll**; **Restart** asked; **Leave anyway** landed on `?save=street` with no stamp stored. On Junction Rally, **Leave** while cruising froze the distance readout at 180 m until Esc, **Stay** opened the pause menu, **Retry** then **Leave anyway** reloaded `?trip=junction-rally&save=street`, and the pause menu's **Back to my roll** asked once and left once.

Not checked: Firefox, Safari, a phone, touch, a gamepad, and the other trips in a browser. Their exits are covered only through the shared `leaveTrip` and the `--trips` harness, which never fills the store. After **Stay** on Junction Rally, focus rests on the page until the next Tab, the same as after **Stay** in the main game's prompt.

## Performance

Nothing runs per frame. An exit with nothing waiting costs one array length check on top of the old code: 2.1 to 2.3 µs per `leaveTrip` call before and 2.3 to 2.5 µs after in Node, link building included, which is within run-to-run noise. No DOM is built unless a write has been refused. `day-trips.ts` is part of the menu, so the module joins the startup `guide` chunk: 470,947 to 472,129 bytes, +1,182 raw and +430 gzipped. The Junction Rally chunk grows by 35 bytes and Mandai's by 22. No other chunk changes size.

## Provenance

Original work on `yjsoon/durianroll`. It reuses `hold` and `unsaved` from `src/swarm/quota-rescue`, the `#menu` styling in `src/style.css`, and the `sgTrip/` key from `src/day-trips.ts`. No third-party code, art or data was added.
