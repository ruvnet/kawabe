# 0003. Erosion as noise, not simulation

Status: accepted, 27 December 2026

## Context

The mountains were flat facets. Worn slopes sell a landscape, but simulating rain takes seconds and cannot be asked for one point at a time.

## Decision

Stripes that run down whatever slope there is, summed over a few sizes, each bending the next. Applied in JavaScript to the mountains outside the valley, and once on the GPU as a 1024 x 1024 map of worn slope for the ground shader. Heights inside the valley do not change.

## What else was weighed

Hydraulic simulation (too slow at start-up). Eroding the valley floor too: refused, because saved games depend on it.

## Consequences

Saved games are untouched: t/plant.mjs checks that every tree, stone and path is where it was.

Code: js/atmos.js (ERODE, eroded), js/geo.js

Sources: blog.runevision.com/2026/03 (the same family of technique; this is our own code)
