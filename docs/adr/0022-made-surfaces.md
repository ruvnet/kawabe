# ADR 0022: Surfaces nobody painted, and cheaper light

Status: accepted. Date: 2026-12-28.

## Decision

- Eight surfaces are worked out by the graphics chip as the game starts (`js/grain.js`): bark, woven cloth, rush matting, moss, old paint, snow, sand and bamboo. Each repeats at its edges. They add nothing to the download. Phones make them at 256 squares, others at 512.
- One look at such a surface gives tone, slope and roughness; a scanned one takes two looks.
- The slopes and roughness of the ten scanned surfaces are kept at half size on phones: 10 MB less.
- Beyond 62 m no bump is read at all, and beyond 60 m a shadow is two looks and not nine. Nearer by, five looks settle it when they agree.
- Pipelines are told what they are for when they are made (WGSL `override`): ground, sky and people no longer contain `discard`, which stops a tile-based chip from skipping what is hidden.
- The choice of plants is kept while the view has hardly moved. Elements of the page are looked up once. The size of the picture is asked for once a frame.

## Measured

On the test machine, which has no graphics chip, a frame costs the same as before, with the new surfaces in it. Looks per pixel of near ground went from about 26 to about 20, and of far ground to about 14 (counted in the code, not timed). The gain from leaving out `discard` cannot be seen there; "Measure this device" shows it on a real one.
