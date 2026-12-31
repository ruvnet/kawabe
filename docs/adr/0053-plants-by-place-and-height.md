# 0053 Plants by place and height

## Context
The valley had ten kinds of plant and they were strewn much the same everywhere. Asked for: more variety by area and altitude; flowers, ferns, wheat, trees and swamps.

## Decision
- Eleven new kinds in js/flora.js: daisy, lupine, spider lily and alpine cushion; wheat; cattail, lotus, standing water and dead trunk; spruce and wind-bent dwarf pine. Their small pieces are solid coloured geometry (layers 23 to 31), so no new pictures are needed.
- `patches()` in js/geo.js finds two marshes (level, low, near water) and two grain fields (level, clear of road and hills) from the lie of the land, so each valley gets its own. The marshes are levelled a little so pools can stand.
- By height: flowers and fern patches in the valley (spider lilies by the water), spruce from 6 m, dwarf pine from about 15 m, alpine cushions above 9 m. Nothing small grows on a cliff.
- Grass thins in marshes and fields. New plants give way to houses and paths (also in saves made before they existed).
- Everything new is appended after what was there, so the numbers that saved games keep for felled trees still point at the same trees.

## Consequences
- Seen from the fields, the plants cost about three times the triangles they did (30k to 96k); from the village about a sixth more. Measured in a software renderer; frame rate on real hardware has not been measured.
- Marsh pools are flat pieces and their edges can look angular where the ground meets them.
- Wheat cannot be harvested yet.
