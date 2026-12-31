# 0008. Sky, clouds, mist, shafts, and the finish

Status: accepted, 27 December 2026

## Context

The sky was a gradient, and the picture had one grade for the whole year.

## Decision

Single scattering through air, haze and ozone fills a 128 x 64 table each frame; sky, distance haze and reflections read it. Clouds, rim banks, river mist, sun shafts and lantern glow are marched at a quarter of the size and laid back edge-aware. Then camera motion blur (the hero stays sharp), a six-step bloom chain, exposure for the time of day, 45 % of the AgX film curve, and a lift-gamma-gain grade for each season and hour.

## What else was weighed

Full AgX washed the noon out; none of it let the low sun burn. A cloud texture would not cast matching shadows.

## Consequences

Clouds cost about 2 to 3 % of a frame. Motion blur is off for people who ask for less motion.

Code: js/atmos.js, js/look.js, js/light.js
