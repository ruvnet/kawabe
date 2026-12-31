# 0052. Strands on a computer

Date: 2026-12-29

## Context
The Frostbite team's strand hair (SIGGRAPH 2019, https://www.advances.realtimerendering.com/s2019/hair_presentation_final.pdf) renders every strand with MSAA, Marschner lighting, dual scattering with deep opacity maps, and simulation.

## Decision
On a computer (not the small-device settings, not a browser drawing with the processor), at Ultra and within 7 m, the cards above the lowest layer are replaced by thin strands grown along them (about 13,000 for long hair, js/hair.js `strands`). They share the cards' shader: Marschner-style lobes, coverage in the multisamples, swinging ends. Light lost among other strands is painted in by depth, which is the simple fallback the presentation describes, not dual scattering.

## Not done
Deep opacity maps, dual scattering, strand simulation and the visibility buffer. Speed on a real graphics card is not measured.

## Checked
The same view with and without strands in headless Chrome; kitplay at Ultra with a made-up chip.
