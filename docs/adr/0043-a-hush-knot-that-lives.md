# 0043 A hush-knot that lives

## Why
The player sent a picture of a hush-knot (the clenched thorn that the Keeper asks you to break, seventeen of them about the valley) and asked for a better model and animation. It was a dented ball with twelve straight spikes, four sticks for legs and four lit dots, and it stood stock still until it vanished.

## Decided
- **The model is a knot** (`buildKnot` in `js/props.js`): three pairs of thick vines wound round three axes at right angles, each going over one crossing and under the next, the whole ball tipped so that no band lies level. That is how a monkey's fist is tied, and it is what "a clenched fist of thorn" asks for. Hooked thorns stand off the vines, dark at the root and bone-pale at the point, the biggest on the crown. Five roots come out of its underside and go into the ground. Three young shoots rise from its shoulders and curl over like fern heads. A few of last year's leaves are caught in it. The vines are smooth tubes whose frame is carried along the path (`tube`), coloured darker toward the middle of the ball, and their colour makes the shader draw them as bark.
- **Something is alight inside** (`buildKnotGlow`): a heart in the middle, seen between the vines, and a bud in each of the eight gaps that three bands leave. It is a second mesh on the same matrix, brightened by its tint.
- **It moves** (`knotLive` in `js/story.js`, run from the thing's own `draw`): it breathes (a slow squash and stretch), writhes a fifth of a turn back and forth, and its heart beats in two thumps, 0.7 times a second. When the wayfarer comes within six metres it clenches, trembles, and its heart goes up to 1.9 a second. The shoots and the crown thorns sway in the wind by the same means as leaves.
- **Struck, it is thrown back** on its roots away from the blow and rocks itself still in under a second (a weight on a spring: the lean is a shear, so the roots stay where they are), flashing pale as it goes.
- **Broken, it lets go**: for half a second a husk swells, then slumps flat into the ground and darkens while its lights go out, and a ring runs out over the grass. The husk takes no part in anything: nothing bumps into it and it cannot be struck. The knot itself is gone at once, as before, so the story, the map and the saved game see no difference.
- **Only near the wayfarer.** The full knot is 2,462 triangles and 628 for its lights, where the old one was about 400. So it is drawn, and lives, only within about twenty-three metres; further off a plain shape of the same outline stands still in its place (`buildKnotFar`, 388 triangles). At the start of the game three of the seventeen are full knots.

## Not done
It still does not strike back: the Keeper says so, and the first three are there to teach the staff.

## Checked
`t/knotsee.mjs`: seventeen knots found; pictures of it standing, with somebody near, in the middle of its recoil and as it breaks; its numbers at each step (lean after a blow, still again later, a husk that is there and then gone, coins dropped). Not seen on a phone.
