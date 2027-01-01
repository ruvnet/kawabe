# 0074. The look of the film, its city, and its scenes

**Status:** accepted, 2026-12-31.

## Context

The new opening (0073) shows a city of lanterns, runs over roofs, a fight in bamboo and a flight up a castle. The game was asked to look like it, and to have its cities and scenes.

## Decision

- **Look** (`js/look.js`, `js/main.js`, `js/gfx.js`). The grade is gold where light falls and blue where it does not, with dark darks. Lanterns and windows are amber. Haze at dusk is thinner.
- **Kagari** (`js/cityplan.js`, `js/city.js`). One city to a world, on low level ground in the nearest great square that has room. Its plan is numbers, so the ground, the grass, the map and the
  meshes all agree. About 70 to 90 houses in rows, a canal with three bridges, a temple tower, a fair, a fire tower, a bamboo grove, and a keep of five floors on a stone terrace. It is made in
  pieces of forty paces, each twice: whole, and plain for far off. A house front's lattice is drawn by the shader, so a house is some two hundred faces.
- **Roofs are ground.** `city.floor` gives the highest thing under a point that somebody at that height could stand on; `city.push` keeps him out of walls lower than that. Against a wall in the
  air he kicks off it once. Off an edge he falls.
- **Scenes** (`js/scenes.js`), from the menu: across the roofs, down the lantern street, shadows in the bamboo, lantern night, the top of the keep. A scene has its own hour and weather; the valley's
  clock goes on behind it. Each was played to its end by a test (`tests/scenes.mjs`).

## Consequences

- The great square where the city stands no longer has the town or castle it may have had.
- A machine without a graphics chip drew every check. How fast the city runs on a real phone or computer has not been measured.
