# 0076. Models for the city

Kagari (0074) was made of boxes dressed by the shader (0075). From the far end of the street that is enough; from three paces it is not. This puts modelled buildings and objects in their place.

## Where they come from

Fourteen things: the keep, the great gate, a corner turret, the five-roofed pagoda, three town houses (shop, white storehouse, restaurant), a tea house, a three-floor inn, a food stall, a loaded cart, a stone lantern, a river boat and the drum tower. Each was first drawn as a single picture on a plain ground (Higgsfield, `nano_banana_3`), then turned into a model of 20,000 to 56,000 faces with colour, roughness and relief (Higgsfield, Tripo H3.1). All are designs of our own; no existing building, game or film is copied.

## What was done to them (`tools/props/`)

As they come, such models have thousands of scraps of picture, half of the sheet is wasted on undersides, and their faces cannot be made fewer without tearing at every cut. `bake.py` joins the points again, drops the underside, makes the faces fewer, lays the surface out afresh in large pieces (xatlas) and carries the old pictures over texel by texel from the nearest place on the old surface that faces the same way. This is done three times:

| | faces | picture |
|---|---|---|
| near | 6,000 to 28,000 | 2048 (objects 1024) |
| middle | 2,000 to 9,500 | 1024 (objects 512) |
| far | 260 to 2,000 | 512 (objects 256) |

The fronts of houses get nearly twice the sheet of their sides. What is lit from within is found by colour, and for houses also by where the windows are. First tried and given up: coarser lists of faces over the same points and pictures. Every cut in the picture tore.

## How they are drawn (`js/models3d.js`)

One pipeline, many at once. The light is the very light of everything else, with two lines of it exchanged, so snow, rain, lamps, mist and the wayfarer's stippling all hold. Which are seen, and how finely, is settled once a frame for the eye, the sun and the river together. The middle and far versions are fetched when somebody comes within 190 paces of the city; the near one only when he first stands close. Until they have come, and if they never come, the city stands as it did in 0074. Leaving the city frees all of it.

## What can be stood on

The height of each model's top over a grid of 40 by 40 is kept in `js/propdata.js`. Roofs, the gate and the keep are walked on by that, and walls are boxes set by hand inside each model. The five scenes were played through again by the test player, and somebody is pushed against walls and through both gates (`walk.mjs`).

## Cost

Seen from high over the city on Ultra: 145 models, 149,000 faces. In the street on a phone's setting: about 76,000. Not measured on a real phone or computer.

The artifact host serves plain binary files to nobody who comes by a public link, so points and faces are written as text in scripts (`props/<name>-0.js`, and `props/far.js` for the two coarser versions of all), as the bodies in `cast/` are; the pictures are ordinary webp. Together 41 MB. The page may hold 256 MB in all, so the old long flight was encoded again from its first copies, at 1.2 instead of 1.9 megabits a second, which freed 44 MB. It is still 1280 by 720.
