# 0077. Hair drawn from sculptures, beards, and a comb

The hair of 0048 and 0052 is grown by rule. A rule can comb hair down or back; it cannot cut a fringe, turn a curl or plait the fall of a tail. Short hair was thin, long hair a helmet, and nobody had a beard.

## From a sculpture to ribbons (`tools/hair/`)

Six heads were drawn as pictures and turned into models (Higgsfield: `nano_banana_3`, then Tripo H3.1, 12 credits each): plain green display heads that wear a wig, and two of them a beard. They are designs of our own and nobody's likeness. [mesh-2-hair](https://github.com/vibegameengine/mesh-2-hair) (MIT, VibeGameEngine; `cast/hair-LICENSE.txt`) tells the hair from the green, finds the locks in it and lays 20,000 to 30,000 strands along them. It is a page for a browser; `conv.mts` runs it without one.

`bake.py` then

1. carries the strands over to our head by places every face has (chin, mouth, nose, brow, ear), and moves each, with its neighbours, so that its root stands on our skin;
2. gathers them into bundles that run together, and keeps of each bundle its truest strand, as a ribbon as broad as the bundle: 540 for a computer, 330 for a phone;
3. notes for each ribbon the way out of the hair there, how much hair lies over it, and the one point of the skin it is tied to.

A style is about 100 to 150 KB, fetched when it is first chosen.

## In the game (`js/hair.js`, `lay`)

Each ribbon goes where its point of the skin goes, so every slider of the face carries hair and beard with it. Then it takes the sliders of length, volume, wave and tousling, is held off the skin itself (a net of its points, 12 mm to a mesh), and slips off a shoulder to the back or the front. A tail and a bun get the cord they are tied with, in the colour of the jacket's bands. Under a straw hat what would stand through it is left out; under a helmet the hair goes and the beard stays.

The shader learned four things: darker at the root and the deeper a ribbon lies; ends of another colour, if wanted; each strand starts and ends at a place of its own, so neither hairline nor hem is a line; and close by, hairs finer than the paint can hold.

Stubble, and the shade under a beard, are dots on the skin where the sculptures' beards were rooted (`cast/hairmap.js`).

## Doing it by hand

On the hair page a finger combs, cuts, lengthens, fills out or flattens hair and beard. What it does is kept as a net of 24 by 12 places round the head with four numbers at each, read where a ribbon is rooted, so it holds through a change of style and is saved with the look. A cut is made where the finger is. Combing goes round the head and not off it. Strokes can be taken back. With no tool in hand a finger turns the figure.

## Found on the way

Ribbons first came out nearly bare. The paint of a strand thins toward its end, and short hair was given only the last third of it: that was why short hair had always been thin. Now a ribbon has the whole of a strand's body and the shader ends it.

On a computer the sculpted styles keep their ribbons and get a few loose strands over them; strands alone (0052) lost the shape.
