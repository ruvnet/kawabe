# 0016. The still things get bodies, and deaths

Status: accepted

## Context
Stillstones, wisps and their cousins were rigid shapes that hopped or spun, and vanished when struck down.

## Decision
- Three bodies are made in code (`tools/skeleton/beast.py`): boulders cut by planes, each rigid on its own bone; a hollow robe in folds; vines wound along the bones. Shapes, weights, three levels of detail and painted skins come out of one script, in the same file format as the people, so the same puppet moves them.
- A point can carry a light of its own (its stored green is negative): eyes and embers skip the lighting.
- The rules of each foe did not change, except for one new kind, the briar. What is seen now matches them: the arms go up through the leap and come down where it lands.
- Whatever falls lies a moment and sinks away. At most eight at a time.

## Consequences
About 1 MB more to fetch, in the background. Until a body has come, the old shape stands in.
