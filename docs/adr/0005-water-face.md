# 0005. Refraction and reflection traced over the drawn scene

Status: accepted, 27 December 2026

## Context

Water has to show the bed bent and the bank mirrored, without drawing the world twice on a phone.

## Decision

Opaque things are drawn first, with each pixel keeping its distance in alpha. The water pass then walks a bent ray down and a mirrored ray up over that picture. On Ultra a true mirror picture is drawn (half size, no grass, plants two levels coarser), and only when water is in view.

## What else was weighed

Hardware ray tracing: not available on the web. A mirror picture at every level: it was 19 to 23 % of the frame when measured.

## Consequences

Things outside the picture cannot be reflected below Ultra; the sky and a bank colour stand in for them.

Code: fsFace in js/water.js
