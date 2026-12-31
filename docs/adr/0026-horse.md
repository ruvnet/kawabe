# 0026. A horse that comes when whistled for

**Status:** accepted, 27 December 2026

## Context
The valley grew past what is pleasant on foot, and there was a wish to ride, to fight from the saddle, and to call the horse with a whistle.

## Decision
- **Body.** One picture and one model made with Higgsfield (Tripo H3.1), cut down and fitted to the game's own four-legged skeleton by `tools/skeleton/horse.py`: 10,995 / 4,200 / 2,408 triangles by distance, 434 kB, loaded only when she is first called.
- **Gaits.** `js/critter.js` plants each hoof by the ground covered. Walk 3.0, trot 7.4, gallop 13.2 metres a second; a long straight push brings the gallop, and a kick spurs her for a moment, paid for in breath.
- **Calling.** The whistle is the sound file that was given. From far away she is put about 30 metres off, behind the view, and gallops in; she tries nine headings each step and takes the cheapest one that is open. If she is stuck for 1.6 seconds she is found again closer by.
- **Riding.** The same stick. She turns more slowly the faster she goes, slows uphill and in water, and slows to a walk before people, who step back. She will run down foes, not people.
- **Fighting.** Strikes reach 0.9 m further and to both sides, and hit harder above 6 metres a second. The rider's hips stay square to the saddle and his body turns to the blow.
- **Rider.** The hips are placed on the saddle as her back carries it in that very frame; thighs, knees and feet are solved from there (`req.ride` in `js/puppet.js`).

## Also changed
The search for what throws a soft shadow (`softShadow` in `js/light.js`) began 24 cm away from the point, so thin things such as an arm or the edge of a cape were found by some pixels and missed by others, which showed as dots. It now begins at the point itself. The number of looks is the same.

## Consequences
She does not go through doors, into the jail, or along the far road: he gets down first. She cannot be hurt.
