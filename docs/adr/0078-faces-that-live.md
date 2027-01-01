# 0078. Faces that live

"How can we make the faces, eyes, mouth look more human". The skin was good. The eyes were painted balls behind a ragged edge, wide open, and nothing in the face ever moved.

## Eyes

- **Lids.** The open body closes its eyes with a few long triangles; taking them out left an edge like a saw. Each eye now has a smooth edge of its own, a moist band that runs in under the lid, set by two short curves (`lidsAt`, the same in `js/kit.js` and in the shader).
- **Lashes.** 40 above and 18 below on a computer, 24 and 9 on a phone; a slider makes them longer or shorter.
- **The eye itself.** The clear front stands out like a watch glass and is lit as something wet. The lids and the corners keep light from the white, which is not white: it reddens to the corners, and the inner one has its bit of pink. There is always a bright window in it, high and to one side; without it an eye looks dead.

## Movement

Every point of a lid knows how far it turns when the eye shuts; it is written in spare steps of the mark the kit's points already carry, so nothing grew. The corners of the mouth, the cheeks they lift, and the brows are moved by a few soft hills round places on the face (`faceOf`, `js/gfx.js`). All of it is twelve numbers a frame, in a part of the figure's own numbers that this body did not use.

`lively` in `js/quest.js` gives them: a blink every two to six seconds, now and then twice; the eyes go from one thing to another, and on the builder's page meet the player's; brows drop in a fight and when he is hurt. Five expressions can be chosen: calm, kind, bright, stern, weary.

## Skin and mouth

Blood shows at nose, cheeks and ears, and forehead, nose and chin shine a little, painted where those places lie on any face. From within about an arm's length there are pores and fine lines, and on the lips creases and a soft shine; from further off none of it is computed.

## Not done

The mouth does not open: the body has nothing behind the lips. The villagers keep their own faces; this is the body the player shapes.
