# 0030. Horses of one's own

**Status:** accepted, 28 December 2026

## Decision
- **The saddle comes off.** The triangles of `cast/horse.js` were sorted into tack and horse. The back under the saddle did not exist, so it was carried across from its edges and coloured to match (`tools/skeleton/coats.py`).
- **Coats are recipes.** Two sheets, 166 kB together, say where coat, mane and bridle lie, how high each spot is, which patch it falls in and where a blaze would run. `js/coats.js` paints any coat from the one bay skin in the browser. A foal's coat is mixed from its parents'.
- **Builds** (sturdy, light, heavy, foal) stretch the body and its bones together.
- **Tempers.** Six. They set speed, breath, how quickly a horse takes to people and how near it lets them come. A steady or shy horse lifts its head at danger 11 to 30 metres off.
- **Kuri** has to be won: she carried the post for a man lost in the snow. Otsune at the horse yard tells it; the mare must be approached softly and fed, then followed to the lost post bag; the whistle comes out of that. In games where she had already come to the whistle she stays, and Otsune offers to begin again.
- **Wild horses** graze in a far meadow. Hurried, they run. Below 70 of 100 in trust they always throw their rider. Above it he has to hold on for six seconds, pushing against the way he tips.
- **The yard** holds eight. Two that are trusted may have a foal, born after two days and grown after four more.

## Consequences
The yard needs eleven metres square, which the valley does not have, so up to five trees are taken out where it is laid. One horse is painted at a time, when it first comes near.
