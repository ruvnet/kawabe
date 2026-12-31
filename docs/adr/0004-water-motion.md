# 0004. Water: a solved current, FFT waves, a ripple field

Status: accepted, 27 December 2026

## Context

The river was a sheet with scrolling noise.

## Decision

Three layers. The current is a stream function solved once over the river on a 512 x 512 grid, so it keeps to the banks and parts round all 636 stones. The surface is a JONSWAP wave spectrum turned into height, slope and curvature by an inverse FFT in a compute shader (two tiles, 128 x 128). Round the camera a 256 x 256 wave-equation field takes what disturbs the water (feet, koi, floats, the falls) and carries the foam downstream.

## What else was weighed

A sum of sines (what the first version had) repeats visibly. A full fluid solve every frame costs far more and looks the same from above. There is no sea in the game: the FFT runs a river chop, not an ocean swell.

## Consequences

About 2 % of the frame. The same curvature drives the light nets on the bed: where a wave focuses light, the bed is bright.

Code: js/water.js

Sources: Tessendorf 2001; Vlachos 2010 (flow maps); github.com/sebbasim/GodotOceanWaves for a readable account of the spectrum
