# 0014. Grass grown on the graphics card, and crowns that face the eye

Status: accepted (2026-12-28). Replaces the stored grass field at High and Ultra, and the fixed leaf cards of 0011.

## Context
Grass was 110,000 stored tufts of six wide blades: sparse, spiky, with hard patch edges. Leaves were fixed cards, so a crown seen at a bad angle turned into flat slabs, and detail levels switched in one frame.

## Decision
* **Grass** (`js/meadow.js`). Three nested grids of cells round the wayfarer (24, 42 and 90 cm). A compute pass decides for each cell, from a hash of its world position, whether a tuft stands there; culls it; and works out clump (Voronoi), combing, slope, tread, wind and light once for the tuft. Blades are Bezier curves built in the vertex shader. Three indirect draws in all.
* **Tread.** A 32 m sheet that follows the wayfarer remembers where people walked; it springs back over some seconds.
* **Stability.** Cells never move, so grass does not swim. Grids overlap and tufts sink or rise between them. A blade is never thinner than about a pixel. Heights are read from the triangles the ground is drawn with.
* **Trees** (`js/flora.js`). Most sprays are clusters turned about two thirds of the way to the viewer and lit as round, with more and smaller ones at every level. Levels dissolve into each other over a band of distance. Leaves tremble one by one. Trunks go 45 cm into the ground.

## Measured (software renderer, 420 x 300, High; before -> after)
* Strongly changing pixels in a still view: 0.74 % -> 0.14 %; gliding: 1.27 % -> 0.73 %. No frame in a slow glide, zoom or turn stands out from its neighbours.
* Frame time at 360 x 520: 13 to 25 % more on a machine without a graphics chip, by view. The quality governor thins the grass first.

## Also found
Species were numbered differently on the two sides when a valley grows only some of them; shrubs lost leaves in winter and had wrong colours.
