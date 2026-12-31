# 0068. Shapes made of distances

Two posts were sent about building worlds from signed distance fields: a shape is a function that says how far a point is from its surface, small functions join, melt and cut, and there is no mesh to repair. They are honest about the price: walking a ray through a field at every pixel of every frame is heavy, and the project they praise most works its field out once and keeps the result.

## Decision

`js/field.js` holds the small functions (ball, slab, limb, soft union, soft cut, noise) and one way to keep the result: the field is sampled on a lattice when a shape is first needed and its surface lifted off it as triangles (surface nets). The shade of each point is asked of the same field, a few steps out along the normal. After that it is drawn like anything else, on every level and every device, and costs no download.

- **Every stone in the game** is one of eight, at three finenesses, turned and stretched. `MB.stone` still draws its 32 lots, so nothing placed after a stone moved. Faces are split flat and worn at the edge; some lie in beds; one is cracked by frost. Snow on a stone is the same field held up a little, less the stone.
- **The stone bridges** have feet, a thin waist, beds of harder rock and a second window.
- **Caves**: a hill of rock with a room, a mouth to walk in by and a hole in the roof. Half the great places of five kinds of country are caves now. A fire burns inside, and one can rest there. The floor is trodden earth.
- **Ice spires** are flat-faced blades (plain geometry: a field rounds what should be sharp) with a material of their own, cracks and trapped air at three depths under the face.

## Weighed and left

- Marching the field per pixel: too heavy for phones, and it would not take the game's shadows, fog and lamps without a second renderer.
- Turning the land itself into a field: everything that walks, builds and saves asks one height for each place.
- Splats: they need sorting or a great deal of memory.

## Measured

All eight stones at all three finenesses: 0.36 s if every one is asked for; an arch 0.11 s and a cave 0.16 s, once each. The valley's picture has 325 thousand points instead of 252 thousand at Ultra; phones get stones one step plainer.
