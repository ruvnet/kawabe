# 0006. Soft shadows that harden at the foot, and are kept

Status: accepted, 27 December 2026

## Context

Shadows had one softness everywhere and were drawn afresh every frame.

## Decision

Percentage-closer soft shadows: eight looks for what stands in the way, then a blur as wide as the gap calls for. What stands still is drawn into its own map every fourth frame and kept; only what moves is drawn over a copy each frame.

## What else was weighed

Cascades: the view is a small patch of valley, and one 2048 map covers it. Ray-marched contact shadows: the near-light pass already gives contact.

## Consequences

A swaying tree casts a shadow that moves in steps of four frames, which cannot be seen.

Code: PCSS in js/light.js, keep in js/gfx.js
