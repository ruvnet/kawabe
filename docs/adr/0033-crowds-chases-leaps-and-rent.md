# 0033 A village full of people, foes that follow, a leap, and what you own

## Why
On Ultra the game ran well in the woods and badly in a busy village. Foes stopped at the edge of the old valley. The camera could be pushed out of a room. There was no jump. What the wayfarer owned was hard to get to, and did not feel owned.

## Measured first
Sixty people round a tea house on Ultra, 560 by 760, software renderer. Corners sent in one frame:

| | shadows | river's picture | scene |
|---|---|---|---|
| before | 775,000 | 1,038,000 | 957,000 |
| after | every other frame | 265,000 | 502,000 |

A frame in the village now costs 1.17 times one in the woods by day and 1.29 at night (it was not measured on a phone).

## Decided
- **A lighter body that keeps its paint.** Every villager and foe has a fourth list of corners, 42% of the whole, made on the points it already has (meshoptimizer, weighing normals and paint). It is used from ten metres out; the whole one only for whoever is near. Shadows and reflections take lighter lists still.
- **Only what the water can show is drawn in it.** A distance-to-water grid is worked out once. A thing `h` above the water and `d` from the eye can be seen in it only if the water is nearer to it than `d*h/(eye+h)`. Most of a village fails that.
- **People out of sight are posed every fourth frame**, those past 24 m every second. Bodies are drawn in order of mesh.
- **Foes go where the wayfarer goes**, round what is in the way, and by a found path when that fails. Past 21 m (27 for a named one) for two breaths, they give up, walk home and mend.
- **The fan-dancer's legs were re-rigged.** The service that fitted her bones put both legs in the middle; `tools/skeleton/legs.json` says where they are.
- **The leap** goes over anything lower than the knee and over sweeps and slams. Space leaps; J strikes.
- **Rooms are closed.** The eye stays within 0.34 rad to either side, and beyond the walls there is a dim house and not the sky.
- **Houses can be bought and let.** A runner brings takings and rent four times a day and keeps a tenth of the takings. Whatever is owned can be gone to at once from the map or the Shops page.
- **The great bell** was all below 200 Hz, which a tablet cannot sound. Its upper partials are raised (12 dB more through such a speaker).
- Sound that says it runs while its clock stands still is thrown away and opened again at the next tap.

## Costs
Each body file is about 16 kB larger. A leap over a stone that ends on it slides off to the side.
