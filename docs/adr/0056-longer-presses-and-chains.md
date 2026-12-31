# 0056 Longer presses and chains of buttons

## Context
Asked for: more capabilities from several moves, controls held longer or shorter, and combinations.

## Decision
- A tap still acts at once. A button kept down then gathers (two or three steps) and the blow comes on letting go. This replaces holding Strike to keep swinging.
- Chains within 0.85 s, two buttons within 0.09 s, moves from the air, a roll or a guard, a short tap of Guard to flick a blow aside, and held Roll to run faster. Seventeen in all (js/moves.js).
- All-round moves never strike bystanders.
- Moves tried are saved and listed in the journal's Tale page.

## Consequences
- Controllers and keyboards report held Kick and Roll as well as Strike, Guard and Jump.
