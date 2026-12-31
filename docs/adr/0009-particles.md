# 0009. Particles that live on the GPU

Status: accepted, 27 December 2026

## Context

Every petal, spark and puff was an object of its own, moved in JavaScript and drawn with its own call.

## Decision

One buffer of 4,000 (High) or 9,000 (Ultra) particles, moved by a compute shader: petals that fall, lie and drift off on the current; mist and spray at the falls; motes by day, fireflies by night; drops and dust on request. Drawn in one call as soft quads that fade into what they touch. A petal is a signed distance shape, not a picture.

## What else was weighed

Sorting them back to front: not worth it for things this small and faint.

## Consequences

Hits and splashes no longer add draw calls.

Code: js/particles.js
