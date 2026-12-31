# 0054 Surer feet: collisions, and learning from steps

## Context
Asked for: better collision between villagers and objects, and villagers who learn and improve by themselves with ruv-FANN.

## Decision
- Paths are planned round things standing in the way, not only round blocked squares. Things are kept clear by the whole width of a body, wide things are no longer missed, and animals count as bodies.
- js/footing.js: each step taken near something is watched for a second. A knock or a standstill is remembered in a map of awkward places (paths avoid them; it fades) and teaches one small ruv-FANN network (9 → 10 → 1) how risky a step looks. Steering adds that risk to its costs, more for people who have walked more.
- It is advice only. It cannot let anybody through anything, and if the network fails it is dropped and steering carries on.
- Saved with the game. The Minds panel shows steps learned from and the share ending badly.

## Measured
One 8-minute headless run each, phone size, up to 56 people: 5,512 knock-frames with learning on, 26,440 with it off. One run each, so the size of the gain is rough.

## Consequences
- The network is shared (village know-how); what is personal is how much each leans on it.
- Crowds at night still jam at doors.
