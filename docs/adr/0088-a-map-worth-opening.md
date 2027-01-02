# 0088. A map worth opening

"Greatly important the mapping system. UI/UX and design style. State of the art, using RuVector." The old map was a small painted square in a page of the journal: grey over what was unknown, a heap of little signs over what was known, and nothing to ask it.

## The look

A picture map under gold clouds, as on a painted screen. What has been walked is painted in full; what was only seen from afar is paler. Round the known ground stand clouds of gold leaf, laid in squares. Beyond them is black lacquer, and on it, in gold dust, the contours of what is really there: a hint, not a secret told. Places are seals, a cut-out picture on a round of lacquer whose colour says what sort of thing it is.

## How it is drawn

- **Squares of ground** at four sizes, 160 m to 10 km, 128 points a side (`js/mapland.js`), worked out from the world itself in the worker that makes the land. Height, woods, distance to the nearest path, depth of water, wash, snow.
- **Every line is worked out at the pixel** on the graphics card (`js/mapdraw.js`): contours, shores, paths, woods, waves, brush strokes that run down the slopes. Nothing blurs when one looks closer. A missing square is stood in for by a coarser one.
- **It can be tipped** and looked across: the same squares, raised.
- While it is open the land behind it is not drawn. It is drawn anew only when something has changed, and never while the card still has two pictures to finish.
- **The round map in the corner** is the same land from the same squares. Before, it was painted again in every tick it was shown, and once held the game up for a third of a second.
- Where the card cannot do it, the old map still opens.

## What it knows (RuVector)

`js/mapmind.js` keeps every place, person and memory on the map as a vector in RuVector. The first 27 numbers say what it is for, by a small dictionary of meanings; the other 96 what it is called, by its letters.

- **Ask it in words**: "somewhere to sleep" finds an inn that has neither word in its name; "shiraka" finds Shirakawa. The engine finds the nearest; those that share neither a meaning nor a name are left out, because a nearest neighbour always exists.
- **Where one might go**: what the wayfarer needs now (hurt, night falling, a full purse) and what he has liked to go to before are asked as one question. The reason is said on the card.
- **Like it**: others of its kind.
- **Memories**: whatever the game puts on a title card is kept with the place it happened at, and can be found again.

It is a dictionary and not a language model: it knows some 400 words. Nothing leaves the device.

## The way there

An A* search over a grid in the worker: a slope costs, water costs more, a path costs least, a bridge is dry. The card shows how long it is, how much of it is uphill, and its profile. Chosen, it lies on the map in red brush strokes and on the ground as small lights a few paces apart.

## By hand

One finger moves, two zoom, turn and tip; a double tap comes nearer; a tap on a numbered seal opens the heap. Mouse: wheel, drag, right button turns. Keys: arrows, plus and minus, `/` to search, `M` or Esc to close.

## Not done

The map is drawn for one person: where friends are is shown, their marks are not shared. Names of places a player gives himself are not possible yet.
