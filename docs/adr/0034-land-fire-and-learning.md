# 0034 Choosing ground, opening ground, and fire

## Why
Placing a building meant guessing. There were stars on the map, but not a reason with them. A full valley had no way to grow. Fire was only for lamps and hearths. The village ran out of things to learn after twelve discoveries.

## Decided
- **The best places, with reasons.** RuVector still proposes the sites most like what suits a building (some 240 of them). Each is now measured: how level, how far by path from the road, how far to the water, how many homes near, height, trees, quiet. The score is weighed by what that kind of building wants (`WANT` in `js/ground.js`), and the strongest reasons are put into words. Claude, if it may be asked, gets the same facts as the headman and says which it would take; it can only pick from the list.
- **Clearing.** A circle of wood is given to up to three villagers, who walk there and fell it tree by tree. The ground stays open, saved as a list of plants; it can be let grow back. Where there is no open ground for a building, the least wooded place near the village is offered instead. The council does the same by itself.
- **Fire.** A torch, an ember blade or a thrown pot lights a tree at the second touch and a building at the third (the first says what is about to happen). Heat grows, more in summer and less in winter, and falls with rain and with hands and buckets. It jumps to what stands close. A building that is lost leaves ashes to search. Being seen is a crime with its own fine and term. Foes catch fire and run for water; nobody who lives in the valley is burned.
- **Eight later discoveries**, each with an effect that can be seen or counted: wells, the long saw, lamp oil, roof tiles, cut and fill, printing, the water clock, fireworks. The player may say what is worked on next, and pay towards it.

## Costs
Choosing takes about 40 ms when a building is picked. At most ten things burn at once, and fourteen flames are drawn.
