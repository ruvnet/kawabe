# 0010. Draw less, draw it cheaper, and measure on the real device

Status: accepted, 27 December 2026

## Context

High lagged on a phone. The forest was one mesh of 1.12 million corners, drawn whole two or three times a frame.

## Decision

Frustum culling (ground and scenery in tiles; people, buildings and creatures by bounding ball; grass and plants one by one). Occlusion culling by lines of sight over the ground heights when the camera is low. Distance culling, and a floor on apparent size. Three levels of detail for every plant. GPU instancing with a compute pass that culls and lights each grass tuft once, then draws indirectly. Undergrowth streamed in 12 m squares round the camera. Kept shadows (0006). The picture itself is drawn smaller when a device falls behind, down to 60 %, and sharpened; only then does the level drop. Menu, Measure this device, times each level on the spot and picks one.

## What else was weighed

A depth pyramid for occlusion: with a high camera almost nothing in the valley hides anything, and it would cost a pass. Judging speed on the test machine alone: it has no graphics chip, so only its ratios mean anything.

## Consequences

Milliseconds a frame on the software renderer, 360 x 520, High, old to new: river 2783 (version 37), 1752 (38), 1432 (39); low view 3917, 2478, 1618. The scenery mesh went from 1,120,002 corners to 204,927. Game code takes about 1.5 ms a frame there. Real numbers have to come from real devices.

Code: js/gfx.js (tiled, runs, outside), SOW, js/look.js, js/bench.js, behindHill in js/main.js

Sources: app.cinevva.com/blog/2026-05-11-foliage-overdraw
