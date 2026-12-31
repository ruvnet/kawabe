# 0015. Village life: feelings, talk, property, law, and bodies that take up room

Status: accepted

## Context
People had needs, choices and an economy, but walked through each other, said nothing to each other, and nothing the wayfarer did to them mattered.

## Decision
- **js/civic.js** holds what the village is to itself: five feelings a person, ties between pairs, news that passes from mouth to mouth, owners, rent and landlords, businesses, a vote on one law a year, theft and the lock-up, the dead, and three neighbouring valleys that trade or make war. It wraps the economy's births, weddings and deaths, so there is one place where each happens. Feelings add to the urgencies in js/agents.js; they never replace the choice.
- **js/street.js** holds bodies. A grid of 1.3 m squares keeps the check for neighbours short (under 0.1 ms a frame for 34 people). People step to one side of whoever is ahead, always the same side.
- A blow puts a grown person down; wounds heal slowly, and five kill (three may). Children are never hurt: they run.
- The watch is a chase with a choice at the end: pay, serve, or resist. Losing to the watch leads to the lock-up, not to a shrine.
- Beside a person, a tap speaks and a held press strikes. Nobody is struck in the middle of a fight, or while something else takes the blow.
- Years pass by themselves from the first morning, at about 75 seconds each on foot. The tale was changed to fit: the seasons are stuck, not the years.

## Consequences
A new valley starts with four households who already have a history. Old saves load as they were, and their years begin to pass. The bridge of the tale is left for the wayfarer to ask for.
