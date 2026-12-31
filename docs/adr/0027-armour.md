# 0027. Armour that is worn, and what the fallen carry

**Status:** accepted, 27 December 2026

## Context
The wayfarer was one painted body, hat and cape and all. He was to wear armour that shows, taken from those he beats, and to end as a samurai.

## Decision
- **Undressing.** The triangles of `cast/hero.js` were sorted into hat, man and cape at every level of detail (`tools/skeleton/undress.py`), so either can be left off without a second body.
- **A suit is one mesh.** `js/suits.js` builds stiff shells cut to his measure, each on one joint of his skeleton, with paint drawn on a canvas: laced scales, riveted plate, mail, splints, cloth. Smoothness is in the paint's alpha. Whatever is worn is one more draw on the same pose, not a dozen.
- **Four sets, four pieces, six colours, four grades,** six traits. Foot soldier's, lacquered (level 6), lord's (level 12) and the shades' (level 4, light and quiet).
- **What it does.** With guard g, g / (g + 11) of every blow is kept out, at most 62 in the hundred. The parts add up from blow to blow, so there is no luck in it.
- **Loot.** The Unquiet, raiders and shades lie where they fell for 45 seconds and can be searched. What they carry grows with their tier. A piece of masterwork, or one with a trait, is given a name and a line of history by Claude where the page may ask.

## Also changed
Far off, bodies are drawn with fewer corners, and their paint was scrambled there, since a corner takes its place on the paint with it. Every point now also carries the colour round about it, worked out when a body is read, and the coarser bodies use that.
