# 0007. Occlusion, bounced light, sky light and lanterns

Status: accepted, 27 December 2026

## Context

Corners were lit like open ground, and only one lantern gave light at night.

## Decision

One half-size pass gives both ambient occlusion and one bounce of colour, with a 32-sector visibility bitmask instead of two horizons. Sky light is nine spherical-harmonic numbers gathered from the real sky each frame. Every glowing paper window or lantern in any mesh is found automatically and the nearest eight to sixteen light their surroundings.

## What else was weighed

Probe grids (DDGI) need rays we do not have. Two separate passes for occlusion and bounce would read the same pixels twice.

## Consequences

Light bounces only off what is on the screen.

Code: SSIL, ENV and LAMPLOOK in js/light.js

Sources: arxiv.org/abs/2301.11376; Jimenez et al., Practical Real-Time Strategies for Accurate Indirect Occlusion
