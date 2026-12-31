# 0055 The map shows what is still unknown

## Context
Asked for: show unwalked and undiscovered areas.

## Decision
- Three looks: unexplored (inked and hatched), seen from a way off but not walked (pale), walked (clear). Walking is kept separately from seeing: a 4.5 m way round where the wayfarer has been on the ground.
- Places not yet found or heard of are marked "?" only roughly (to the nearest 12 m), without a name, and cannot be travelled to.
- The journal's map says how much has been walked and seen and how many places are undiscovered.
- Walked ground is saved after the seen ground in the same string; older saves load with nothing marked walked.

## Consequences
- In an older save, ground walked before now shows as seen until walked again.
