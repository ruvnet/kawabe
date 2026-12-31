# 0032. Businesses that can be entered, owned and run

**Status:** accepted, 28 December 2026

## Decision
- **Nine kinds:** tea house, bakery, noodle shop, sake shop, eating house, smithy, lantern house, hot spring, inn. Each is an ordinary plan (`js/tradekit.js`), so siting, the build animation, saving and the village's own council all work on it unchanged.
- **Each has a room of its own** (`js/tradehouse.js`), a keeper with a name and a temper, and neighbours and travellers in the seats, chosen by the hour and the day. The keeper comes with the place whoever owns it.
- **Owning one** (`js/trades.js`). Takings are counted by the hour from the size of the village, the season, the weather, the hours it keeps, its price, its name and its shelves. Wages and the village levy come out. A cheap shop with full shelves earns a good name slowly; a dear one spends it.
- **Bought or built with the wayfarer's own mon.** The materials are added to the village stores and taken out again, so opening a shop never costs the village its timber.
- **People open shops by themselves:** three kinds in the first days, then more as days pass and the village grows.
- **The lantern house** is music, dancing, dice and gossip. **The hot spring** is bathed in in robes, as was done at the time, and mostly hidden by steam. Steam is a kind of fire with no fire in it (`js/flame.js`).
- **The fisher** buys and sells, swaps for what comes off the land, sells a better hook, and sets a dare a day.

## Consequences
The village council needs level ground near the road for up to nine more buildings. Where there is none, the page of shops says so and nothing is charged.
