# 0066. Snow, trails, and what a mountain does

Snow used to be a white painted on the ground. A steep slope showed the rock's grain through it, nothing walked in it left a mark, and a mountain was only a high place.

## Decision

**Lasting snow is real snow.** The country paints its ground a white with blue in it above the snow line and in the snow lands. The ground shader reads that colour back as "snow lies here all year" and shades it as it shades winter snow: it settles by slope, drifts across the wind, glitters, and gives way to banded rock where it is too steep to hold. Under it the rock is not dug by parallax and its grain is stilled, or its cuts show through as dark dashes. Snow also lights what stands on it from below, white where turf is green. Where it lies, rain falls as snow (`W.here`).

**Everything that walks leaves prints.** `js/tracks.js` keeps one 1024-square picture of the ground about the wayfarer, 51.2 paces wide and repeating, so walking on only wipes the strips that come into it. Wayfarer, horses, foes, villagers and beasts stamp it, in snow and in sand. Falling snow fills the prints. On the finest level the raised ground sinks where they are.

**Trails go up.** One in five squares of country has a trail that winds to its summit. It is part of `path()`, so trees and rocks keep off it, and it is marked with cairns and red flags.

**A mountain does things** (`js/mountain.js`):

- An avalanche starts with a crack, runs down the steepest way, and carries off whoever stands in it. It can be outrun to the side. A loud blow can start one.
- Stones come loose on bare slopes.
- Sandstorms rise in the dunes, and foes see no better in them than you do.
- Snow blows off the ridges in a wind.
- Holding Roll on a snowy slope is a long slide down it.

An avalanche ends at the foot of its slope or in a hollow, and needs a run-out of at least 24 paces below the place it is let go, or there is none.

## Consequences

- The height of the land has not changed for anything already placed; `crags` only adds to high ground with nothing on it.
- Standing in an avalanche costs two hearts of ten. It never kills outright.
- The prints cost one texture and five samples, within 25 paces, and only while something has left any.
