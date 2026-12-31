# 0048 Hair from strand cards, grown when it is needed

Date: 2026-12-29. Status: accepted.

## Context

The kit's hair was a raised scalp with painted strands: no locks, a plain edge. It had to be much better, on phones too.

## What the research says

- Films and the newest games draw single strands, with mesh shaders or a software rasterizer (Frostbite 2019; Lipp and others 2026). Too costly here, for phones above all.
- Cards (ribbons carrying a painting of strands), after Scheuermann 2004, remain the usual way below that.
- Light on hair is usually shaded after Marschner and others 2003: a glance off the fibre, a pass through it, and a bounce inside it.

## Decision

- A close shell over the scalp, and over it a few hundred cards grown by rule in js/hair.js: rooted on the shell, combed, falling, resting on head, neck and shoulders, under a hat when one is worn. No new files of hair.
- No sorting or blending: a card's paint says how much of a pixel its strands cover, and that share of the four samples is drawn. The choice of samples depends on the card's depth, so that cards lying over one another add up.
- A simple form of Marschner's lobes; the free ends swing on a soft spring and in the wind.
- Six sliders: length, volume, wave, fringe, parting, tidy or tousled.
- Phones get fewer cards (340 to a desk's 560, before each style's own share).

## Found on the way

- Cards lying on the shoulders took their facing from them and shone like a shelf: below the skull they now face outward.
- The shell's hairline was low at the brow and left a bare wedge above each ear; both were in the earlier version (tools/kit/wear.py).

## Not there yet

- No shadow of hair on hair. No true strand simulation: only the ends swing.
- Cropped, topknot and tail styles are much plainer than long hair, and their fringe is straight.
- Judged in headless Chrome only: not on an iPhone or a Mac's own screen, and speed not measured there.
