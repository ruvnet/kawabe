# 0089. A monastery in the clouds

Status: accepted · 2027-01-02

## What was wanted

A mountain monastery made with headless Blender: people, a mission, lanterns, high up, in a small green valley.

## What was decided

**The place is found, not set.** `beyond.monastery()` looks for high ground in the snow country within a day's walk of the first village, the same for everybody with the same seed (6–36 ms on five seeds). The land is then shaped round it: level green ground 90 paces wide, a wall of rock and snow round that, a terrace for the great hall, one way in. Everything else the world places keeps clear of it. Its ground stays green in every season.

**Five buildings, from lists of parts.** `tools/props/monastery.mjs` holds them; `mcp/` builds, paints and bakes them in Blender without a window. A roof with four slopes (`hip-roof`) was added to the shapes for this.

**Fewer faces, part by part.** Taking faces away from a model as a whole folded its thin roofs flat and then to nothing. A model made of many closed parts is now made simpler one part at a time; each must keep its area and its outline, and the smallest parts are left out when that is not enough (`parted` in `tools/props/bake.py`).

**Models packed small.** Points and faces are sorted into planes, written as differences and deflated, and a level's three pictures lie side by side in one (`tools/props/pack.py`). The city's fourteen models went from 42 MB in 141 files to 32 MB in 70; the monastery's five take 5.5 MB in 25. What a phone fetches for a street is smaller by the same share.

**A tale with six steps.** The lamp that lit every lantern on the mountain has gone out. Three embers, each with something standing over it; five lanterns with a beast on each, to be lit in an order the monks know, each a part of it; and in the tower, what drank the flame. Seven monks can be talked to, one teaches the staff (he stops before anyone is hurt), one feeds, one has maps, and one may sit with them.

## Found on the way

- Every small stone in the game had a hole in it: the first row of cells was never joined. Mended in `js/field.js`.
- Boulders hung on cliffs. They now keep off anything steeper than about 45°, and are sunk into slopes.
- A low sun on a wet road burned a white hole in the picture. The shine now rises to a limit.
- Models on phones are drawn with the lighter shader of record 85.

## What it costs

5.5 MB of files. The world search runs once. At the gate a phone draws the middle and far versions until somebody comes close.
