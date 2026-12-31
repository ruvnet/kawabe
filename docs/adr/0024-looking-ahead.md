# ADR 0024: Looking where they are going

Status: accepted. Date: 2026-12-28.

## Decision

- Each walker tries eleven headings at two paces and takes the cheapest: a little for turning or slowing, a great deal for whoever would be met within two seconds (`js/steer.js`). They pass on one side by habit.
- What still overlaps is moved apart at walking speed. Things that stand about, animals and stones count as bodies.
- People bound for one door each choose a place of their own beside it.
- River and bank stones more than a step high are round bodies for everybody. They were only pictures before.
- Walk into someone and they turn, and answer according to how they feel and what they remember. You may apologise, talk, or be rude; it is remembered.
- The walkable valley reaches 28 m past the last field and not 12.5: 44 % more ground.

## Measured

Six minutes of village life, twelve people, sampled five times a second: pairs closer than 50 cm went from 123 to 10, people standing in things from 286 to 0. 386 stones were walked at from up to four sides (746 walks): none let anybody through, nobody got stuck. The cost is 0.06 ms a step.
