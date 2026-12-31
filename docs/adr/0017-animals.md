# 0017. Animals with skeletons of their own

Status: accepted

## Context
The people's skeleton walks on two legs. The old wildlife were rigid shapes that hopped, and nobody kept a cow.

## Decision
- `tools/skeleton/critter.py` makes eleven bodies: solids blended from round-ended cones, cut into a net, unwrapped, and painted point by point; birds get every flight feather as its own blade; fish are laid out in rings.
- `js/critter.js` moves them, with no recordings: gaits that change with speed, feet planted by the distance travelled and set on the ground each for itself, and grazing, sitting, lying, flapping, gliding and swimming as blends. One skeleton takes about 20 microseconds.
- `js/animals.js` gives them lives. Herds, dogs and cats follow the size of the village. None can be hurt.
- The pigeon's letters say what the village's own news says; where the page may ask Claude, Claude puts it in the sender's words, and is told to add nothing.

## Consequences
About 2 MB more to fetch, each body when first needed. The heron, deer, hare and owl are still the old rigid ones.
