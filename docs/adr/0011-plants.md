# 0011. Trees grown by space colonisation, leaves on masked cards

Status: accepted, 27 December 2026

## Context

Trees were forks of sticks with single triangles for blossom.

## Decision

Ten species. Branches are grown by space colonisation towards points strewn through the crown, thickness by the pipe model. Leaves are eight sprays generated in Higgsfield, cut out as signed distance fields and re-levelled at every smaller size so that far trees do not go bald. Edges are resolved over the four samples of each pixel. Wind moves them at three scales; light passes through leaves from behind; blossom, green, red and bare follow the season.

## What else was weighed

Recursive (fractal) branching, which the old trees used, fills space badly. Modelled trees from a generator: a download for each, and all alike. Alpha blending: needs sorting.

## Consequences

Every species, three individuals each at three levels, is grown in about 0.2 s and takes 1.1 MB on the GPU; the old forest took about 45 MB.

Code: js/flora.js, tools/tex/leaves.py

Sources: algorithmicbotany.org/papers/colonization.egwnp2007.pdf
