# Guide bar

Swarm #108, based on `393f45c672927f6fa18b41a82d8a9c506a6693f1`. The original [integration patch](integrate.patch) is archived here. The game already includes it. No new assets or dependencies.

The ordinary land roll shows the pickup limit under the diameter and the next size milestone at the end of the existing bar. The limit rounds down from one quarter of the diameter. The bar still measures progress between the same milestones; the opening tip, objective cues and special-mode bars stay as they were. The labels are plain, readable text, not a live region or new controls.

Before, the 60 cm roll started at 31% with no label, and the 1, 2, 4 and 8 m resets offered no explanation. After, the same 31% reads “Pick up to 15 cm” and “Next 1 m”; the four resets advance the label to 2, 4, 8 and 16 m. The test compares fill at every stage boundary. The HUD keeps its existing update cadence, reuses text nodes, and writes only changed values. An offline Chromium HUD fixture recorded zero mutations in the size plate across 1,000 unchanged updates.

The original branch’s separate Chromium fixture checked desktop, narrow portrait and short landscape layouts; at 320 px the launch plate kept its 40.1 px height and went from 1.8 px of location overlap to 8.1 px of clearance. The fixture used the actual HUD markup, CSS and score update with stubbed game state. It did not replay the earlier timed run or test on a physical phone or with a screen reader; Chromium's accessibility snapshot did expose both labels as text.

The current test uses the integrated guide and pickup rules. It checks the labels and fill on either side of all 20 milestones, including the maximum safe pickup, and verifies that a hidden guide can return at the same diameter. This DOM check runs without a browser.

```sh
npm run test-guide-bar
```
