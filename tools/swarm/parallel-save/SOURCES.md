# Source notes

No dataset, artwork, sound, font or third-party code was added, and nothing is fetched at run time. The module is original and has no imports beyond `src/saves.ts`. The references below were read on 31 December 2026 to check browser behaviour the design depends on.

* HTML Standard, [Web storage](https://html.spec.whatwg.org/multipage/webstorage.html). The `localStorage` getter "provides access to shared state. This specification does not define the interaction with other agent clusters in a multiprocess user agent, and authors are encouraged to assume that there is no locking mechanism." This is why the guard compares in the same task as it writes and still documents a race. The same page defines the `storage` event as a queued task on other documents, too late for a save that must finish inside `pagehide`, so the guard reads the slot instead of listening.
* MDN, [Window: requestAnimationFrame()](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame): calls "are paused in most browsers when running in background tabs or hidden `<iframe>`s". A hidden tab's roll clock therefore stands still, and only a visible window without focus can save unattended. The test model follows this rule.
* MDN, [Document: hasFocus()](https://developer.mozilla.org/en-US/docs/Web/API/Document/hasFocus), for rule 4, and [Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API), whose `navigator.locks.request()` returns a promise and so cannot guard a synchronous unload save.
* This repository at the base commit: `src/main.ts` (`save`, `restart`, `switchMode`, the visibility and pagehide handlers), `src/saves.ts` (the storage adapter and `readRoll`), `src/hud.ts` (cable result), and `ui-test.ts`, whose LinkeDOM setup `tab.ts` follows.

The review finding that prompted the work: restore 40 s in two tabs, advance tab A to 90 s, then hide B or enter a trip there; idle B writes 40 s back and also replaces `sgGuide`.
