# 0075. What buildings and things are made of

**Status:** accepted, 2026-12-31.

## Decision

Sixteen materials, each 1024 points across, as colour and height, and slopes, roughness and openness (`tools/tex/arch.py`, `tools/tex/things.py`, `js/surfaces.js`).

| From | Materials |
|---|---|
| [Poly Haven](https://polyhaven.com) scans, CC0, heights and slopes as measured | coursed castle stone, boards, timber grain, plaster, paving flags, linen, peeling lacquer |
| worked out from the shape of the tiles | roof tiles |
| Higgsfield pictures, heights worked out from their light | straw-wrapped casks, dyed cloth, four lit rooms, market goods, a gilded screen, carved boards, granite, raked gravel |

How they are laid (`arch`, `timber`, `stained`, `room` in `js/gfx.js`):

- Near by, the line of sight is walked into the heights, so a stone stands before its joint; at Ultra the bumps shade each other.
- As a picture is made smaller, the slopes it loses are given to its roughness (after Toksvig), so far roofs shine broadly and do not glitter.
- Timber's grain runs the long way of whatever was cut from it: the mesh builder writes that way into the material's number.
- Walls are streaked under the eaves, stone is green near water, and lacquer peels where it is old.
- About half the windows are open behind their bars, and a room is seen in there that shifts as one walks by (interior mapping, after van Dongen).

## Consequences

- 8.6 MB to fetch on a computer, 2.7 MB on a phone, after the game has started. In memory 179 MB at full size, so only strong chips take it; the rest, and every phone, take the half size at 45 MB.
- Drawn without a graphics chip, a frame of the city took 13 % longer at Ultra and no longer at High.
- The heights of the Higgsfield pictures are guesses from light and dark, good for relief and not true to measure.
