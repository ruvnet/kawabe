# 0042 One slip at a time

## Why
Small news came as slips of paper under the map, up to three at once. On a phone held upright three two-line slips cover a third of the screen, right over the wayfarer. The player asked for them one at a time.

## Decided
- **One slip is up; the rest wait out of sight** (`toast` in `js/main.js`). A small "+2" at the end of the slip says how many wait.
- **A slip stays as long as it takes to read** (1.2 s and 48 ms a letter, between 2.4 and 9 s), **and less while others wait** (0.9 s and 34 ms a letter, between 1.8 and 5.2 s). When news arrives behind a slip that is up, that slip's time is shortened at once, but it is never taken down in under half a second.
- **The same news is told once**: news that is up or waiting is not added again. Told again while it is up alone, it only stays longer.
- **A warning goes to the front** and cuts the slip that is up down to 0.7 s, unless that is a warning too.
- **Five may wait.** Beyond that the oldest small news is let go. News that has waited more than 45 s when its turn comes is dropped: it is no longer news. Warnings are kept.
- **While a piece is being played** (the music panel hides the slips) the queue stands still and goes on afterwards.
- The slips that wait are already in the page, hidden. What has been said can still be read from `#toast`, which the tests do, and a screen reader hears each as it comes up.

## Checked
`t/toastplay.mjs` on a 390 × 844 screen with real clocks: one up of three sent together, the count, no repeats, the shorter time, the warning's place, the limit of five, the wait during music, and that all go by. Not checked on a phone.
