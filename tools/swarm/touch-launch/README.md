# Touch launch

Swarm #87 follows up on the #78 night-mobile review, based on `origin/main` at `6573e745b65608715e59be828a6e17ba9488f1fe`. The cue, icon and test are original and use no new dependencies. Apply `integrate.patch` from the repository root to wire the cue into the HUD.

Before, the touch instructions required a coarse primary pointer and the floating stick appeared only after a drag started. After, a phone or hybrid with touch points but no coarse primary pointer gets one passive “Drag to roll” cue on the left in normal play. It stays available after the launch instructions expire, gives way to the active stick, and returns on release. Coarse-pointer instructions and keyboard, controller and special-mode HUDs are unchanged.

The stylesheet is 699 bytes raw (429 bytes with standalone gzip). The cue adds one HUD element and a visibility check to the existing throttled HUD refresh; it adds no input listeners, timers, assets or steering work. Frame time was not measured.

Run `node --import tsx tools/swarm/touch-launch/test.ts` from the root before applying the patch. It checks patch applicability and 15 offline DOM/selector cases, including **0 → 1** idle touch cues on a touch-capable, non-coarse launch and no second cue during a drag. It models the media condition and does not render the HUD. Real-device layout, touch feel and Chromium/Safari rendering remain unverified; the test uses no browser, network or server.
