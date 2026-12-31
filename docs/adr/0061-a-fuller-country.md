# 0061 A fuller country: kinds of land, their plants and animals, land to build on, towns and walled castles

## Status

Accepted.

## What was wanted

More diversity in the landscape, plants and animals. More usable land, towns and castles.

## Decision

**Kinds of country.** The endless land is divided into wide, ragged-edged regions about 440 m across (`js/regions.js`): green hills, coast, snow country, dunes, deep forest, moor, stone pillars, blossom country and burnt land. Each has its own ground, landforms, colour on the map and plants; sixteen new kinds of plant and rock were added after the old ones, so that saved felled trees keep their places.

**Animals.** Each region has its own wildlife (`js/beasts.js`): deer, stags, boar, monkeys, cranes and gulls among them, on the game's own skeleton rigs.

**Land to build on.** Outside the valley the player may claim a plot and build a farm, cottage, lodge, mason's yard, shop or watchtower (`js/holdings.js`). The ground under a building is levelled. Up to twelve holdings; they pay each new day and are kept in `kawabe-holds`.

**Towns and walled castles.** One site may stand in each 640 m square (`js/townplan.js`, `js/towns.js`). Towns have two streets, shops and a market. Castles have walls, turrets, a gate and a keep with a hall that can be entered. Both are put up when they come within 200 m and taken down beyond 215 m, and are shown on the map. Monsters do not come inside.

**Culling far meshes.** Tiled meshes were binned on a grid fixed over the valley, so a mesh far out fell into one tile and was never culled. The grid is now laid over each mesh's own bounds.

## Measured

In the cloud test machine's software renderer at the middle setting, a frame in open country took about 2.0 s, in a town 3.0 s, in a castle 4.0 s and in the valley's own village about 4.0 s. These show proportion only, not speed on a real device.

Share of 400 sampled spots where a cottage fits, before and after levelling: coast 11 to 101, snow 27 to 268, dunes 15 to 292, moor 15 to 229, burnt land 8 to 363 (counts out of 400).

## Not done

Courting and marriage, torii powers and the emperor's path come later.
