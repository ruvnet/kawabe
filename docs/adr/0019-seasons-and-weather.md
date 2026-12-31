# 0019. Seasons and weather

Status: accepted

## Context
Seasons were a slow fade tied to the village's years, and in the tale they did not move at all until the last shrine. On foot a year lasts 75 seconds, so once free a season was gone in nineteen. There was no weather.

## Decision
- `js/weather.js` turns two clocks. On foot a season lasts three and a half minutes, whatever the village's years are doing; from above, one year is one round. Weather comes in spells of about a minute, drawn by lot, and the lots differ by season. What falls is rain or snow by the cold.
- Everything drawn, heard or felt is one of a few eased numbers (cloud, rain, snow, wind, fog, wet, snow lying, ice). `weatherLight` puts them into the frame's light in one place.
- Rain and snow (`js/rain.js`) are quads with no memory: each works out its place from its own number and the clock, in a box that follows the eye. One draw call, no compute, 700 to 4200 of them by quality, none when it is dry.
- Wet ground darkens and shines, and level ground holds puddles; the rings on them and on the river are worked out in the shader. An overcast sky is grey for everything that reflects it.
- `js/hazards.js` is what weather does to people: umbrellas, shelter from storms, lightning that marks its place 1.3 seconds before it strikes (foes too), cold in a blizzard that a roof, a lamp or hot tea keeps off, and fog that shortens what anything can see.
- The tale's premise changed with it: the seasons have not stopped, they have lost their places. A woken shrine calls its own season, or changes the sky.

## Consequences
`G` grew by three vectors (448 to 496 bytes). Deep winter freezes the river for anyone, not only at the end of the tale. Harvests lose about a tenth in a year of nothing but sun or nothing but storm. Old saves begin in spring.
