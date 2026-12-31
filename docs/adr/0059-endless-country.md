# 0059 An endless country beyond the valley

## Status

Accepted.

## What was wanted

No border that carries you off to another town when you reach it. Walk for ever, through forest and countryside and up into the mountains, and come upon villages, hot springs and hidden places on foot. Keep the map and teleporting. Glowing water at dusk, night and dawn, and a sky with stars in it.

## Decision

**One country from one seed.** The valley stays as it was. Past it, height, biome, rivers, gorges and places are worked out from a seed and the position alone (`js/beyond.js`), so the same seed always gives the same country and nothing has to be stored but what you have done there.

**Built round the traveller.** The ground comes in 60 m squares with coarser meshes farther off; a 180 m window of full detail (height, colour, meadow, grass) slides with you and is built a little each frame (`js/roam.js`). The whole window is built at once only after a teleport.

**Places.** Villages, mountain villages, hot springs, tea houses, shrines, great trees, ruins, eagle summits with hang gliders, hidden hollows, isles and stone rings are raised as you come near and put away as you leave (`js/hamlets.js`). People there give errands that send you to another place. Coins, mushrooms, ginger and wards lie about the country.

**Remembered.** What has been found, the errands and the explored ground are kept in `localStorage` under `kawabe-wild`, by seed. A new game draws a new country.

**Map.** It follows you. Explored ground is drawn, places found are marked, a few unfound ones show as rumours, and a tap on known ground teleports.

**No walls.** Trunks and boulders are shouldered round. A face of rock is not walked up, but pushing at it for a moment turns the walk into a slow clamber.

**Glowing water.** A plankton light in both water shaders, strongest near shores and where you wade, on from dusk to dawn.

**Night sky.** Three depths of stars, a pale river of stars and a falling star now and then, drawn in the sky and in the water. Clouds thin and dim at night. Dragging past the lowest the eye goes lifts the gaze into the sky.

## Measured

In a software-rendered browser, not on a phone: walking out about 600 m, the streaming step took 7 ms at the 95th percentile and at worst 80 ms; the step for places took at worst 9 ms. Before the grass was built a little at a time the worst was 565 ms. Frame rate on real devices has not been measured.

## Limits

- The far country has no interiors, shops or the six named people; those stay in the valley.
- Places are drawn from a small set of parts, so villages resemble one another.
- Villagers out there are few and simple: they stroll, talk and give errands.
