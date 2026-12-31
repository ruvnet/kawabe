# 0047: Our own open character kit, and a builder in the game

Date: 2026-12-29. Status: accepted (first round).

## What was asked

The player wanted a character builder inside the game, with our own characters: lifelike, in the kind of look and builder the big engines offer, but under our own licence so that others can use them.

## What we may not use, and what we use instead

Humanoit (a browser character editor we looked at) and the characters it edits are Epic Games' MetaHuman material: its bodies, rig, skin and hair. Their terms do not let them go into a public game like this one, so nothing of Epic's is used or was copied: no mesh, no texture, no hair, no rig, no preset.

The body comes instead from Meta's Momentum Human Rig (MHR), published under the Apache License 2.0: a body surface at several levels of detail, a skeleton, and "identity components" that say how real bodies and heads differ. Apache 2.0 lets us change it and pass it on, with its licence and a notice of what we changed. Everything else in the kit is made here and is under the MIT licence: the paint, the eyes, the hair and clothes, our own sculpting of the face, the builder, and the tools.

## What the kit is

Three data files and one module; nothing else in the game is needed to use it.

- `cast/kit.js`: the body in the game's own form (32-byte skinned points, four lists of corners from fine to coarse: 15,900 to 930 triangles when dressed), its paint sheet (2048 squared) and a sheet of masks (cloth, eyebrows, lips, nails, socks). 824 kB.
- `cast/kitshapes.js`: 42 shapes, each a list of the points it moves: 18 of MHR's identity components (build, head, hands) and 24 of our own, one for a single feature each (nose, jaw, chin, cheeks, lips, eyes, brow, ears, forehead). 265 kB.
- `cast/kitwear.js`: eyeballs, three heads of hair with a knot and a tail, a jacket with bands and a sash, wide pleated trousers. Each point is tied to the body, so a piece follows every slider. 211 kB.
- `js/kit.js`: reads them, shapes the body, paints it, and says which pieces are on. `docs/kit.md` tells how to use it elsewhere.
- `tools/kit`: the tools that made it, served beside it as text (`.py.txt`), so that others can make it again or change it. Run from the first step, they give the same three files.

How the body was made ready (tools/kit, numpy only; MHR's own code is not run):

1. A neutral shape is chosen and the body is turned, with MHR's own 127 joints and weights, into the T-pose every body in the game shares; then its joints are folded into the game's 26. All the game's movements therefore fit it as they are.
2. MHR closes each eye with a few long triangles. They are taken out and a ball is put behind each opening, sized by the lid's edge.
3. The face was painted by an image model (Seedream, through Higgsfield, 2.5 credits) over our own grey picture of this body from the front and the side, for an invented face of no real person. Because the picture keeps our outline to the pixel (98 % and 95 % overlap), its paint can be carried back onto the body exactly. The rest of the skin is made to match by rule. Light and shade the picture brought with it are taken out again over the body's surface, not on the flat sheet.
4. An under-shirt and under-trousers are painted on the skin itself. The body is never drawn bare, whatever is taken off.

How a look is applied in the game:

- A slider is a number from -1 to 1. Shapes are added to the rest pose; then bones are made longer, broader or thicker by moving each joint where its parent's measure puts it and each point with the joints it hangs on (so limb lengths and girths cost no data). The feet are set back on the ground. Normals are worked out again; centres of rotation go with the bones. On the test machine one step takes 6 ms, so a slider can be dragged.
- "Surprise me" also draws from nine of MHR's components that have no slider. That is what makes two faces differ as real faces do.
- Paint is put together on a canvas: skin tone (nine), lips, eyebrows in the hair's colour, the under-clothes' dye, socks. What is worn has one sheet of its own: jacket (painted with the body's own map), trousers, hair strands, and an eye painted by rule in any of seven colours.
- Where a garment covers the skin well, the skin's triangles under it are not drawn.
- Armour (js/suits.js) is cut to the old wayfarer's measure. Each shell is carried over joint by joint; the head's by where the flesh lies and how big it is. Wide trousers give way to leg armour, and hair to a helmet.

## In the game

"Your look" now starts with a choice of body: the wayfarer as he was, or "Lifelike, yours to shape". The second shows five tabs: Body, Face, Hair, Clothes, Moves. Nothing of the kit is fetched until it is chosen; a save without it is read as before, and a look that names it is checked value by value when read. If the kit cannot be fetched, the old wayfarer stands in. The renderer learned one thing: a figure may wear more meshes on its bones than one suit.

## Limits we set

- The kit has one adult body. There is no child's body in it, and the builder cannot make one: head and limbs keep adult measures.
- It must not be used to make a likeness of a real person. The face is invented, and the game's own people (Finneto, the six) stay as they are.
- Nothing bare, no adult-themed clothes.

## What is not there yet

- Hair is a raised scalp with painted strands: no loose locks, no cards. Its edge is plain.
- One jacket, one pair of trousers. No sandals, no long robe, no sleeves that hang.
- The old wardrobe's hats, capes, masks and crests do not fit this body and are not offered on it. Armour fits roughly.
- One face paint. A second (older, or with a beard's shadow) would widen what "Surprise me" can draw.
- Skin is shaded like everything else, with a little less roughness. No light through the ears, no fine wrinkles that move.
- The eyes do not blink or look about: MHR's published expression components do not move the lids.
- Only the wayfarer can wear it. Villagers could: the pieces are made for that.
- Tested in headless Chrome only. Not yet seen on an iPhone, nor judged on a Mac's own screen.

## Round 2 (2026-12-29)

- Added: a second face paint, a long hair style, strand ends cut out of the hair's paint, a straw hat, sandals, pleated hakama, a warm band on skin where light turns to shade, one paint sheet for all wear.
- Fixed: the tail, knot, soles and hakama had been lit inside out; dark lines showed along the jacket's sheet seams.
- A saved look from before this round stays barefoot.
- Still not there: loose hair locks, blinking, the old hats and capes on the new body, villagers in the kit. The list above that names "no sandals" and "one face paint" is from round 1.
