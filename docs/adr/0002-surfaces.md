# 0002. Scanned surfaces, physically based light, parallax and displacement

Status: accepted, 27 December 2026

## Context

Ground, rock, timber and thatch were flat colours with a little noise.

## Decision

Ten surfaces were generated in Higgsfield and packed as two sheets: colour divided by its own mean (so that the palette still sets the hue) and height. Normals, roughness and hollows are made from the height as the page loads. Light is Cook-Torrance (GGX) for the sun and the split-sum approximation for the sky. Steep rock is laid from its two best sides and blended (biplanar, a cheaper triplanar). From High up, near ground is walked by parallax occlusion with self-shadow; on Ultra the ground within 14 m is a real displaced net, 19 cm to a mesh.

## What else was weighed

Separate normal and roughness images would have tripled the download. Displacing the whole valley costs millions of corners that the camera, high above, cannot see.

## Consequences

1.1 MB of images. Low keeps plain colours.

Code: js/surfaces.js, soil() and built() in js/gfx.js, tools/tex/pack.py
