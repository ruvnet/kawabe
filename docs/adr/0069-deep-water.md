# 0069. Deep water

The sea was two metres deep at most, and the wayfarer waded across it to his waist. Asked for: deeper water, and swimming under it.

## Decision

**The bed goes down, the shore does not.** In `wild()` (js/beyond.js) whatever lay more than 0.72 under the water is pushed down by up to seven times as much more, with humps and hollows. Shores, fords, harbours and everything built stay as they were. The sea is some 6 metres deep on average and 12 at most; lakes and tarns 3 to 6. The valley's own river and ponds keep their beds, because saved bridges stand in them, so there he still wades. Paths no longer make a causeway across deep water.

**Swimming** (js/swim.js) takes over from walking where the water is deeper than 1.34, as gliding does in the air. Roll becomes Dive and Jump becomes Rise, both held; Strike becomes a kick that surges him forward. Along the top it costs nothing. Below, a breath of 32 seconds runs down in a ring of ink; when it is gone it costs a heart and carries him up. Water never kills. The body lies flat, nose where it is going, with a stroke and a beat of the legs worked out in js/puppet.js. He can climb out onto any deck in reach. Foes, wild things and the pigeon keep to the shore, and nothing strikes him while he is under.

**The look from below** is one function in the ground shader's fog, `drowned()`: red goes first with distance, a net of light moves over the bed, shafts come down through it, and the top of the water is a round window onto the sky with a mirror round it. Because every material already ends in `fogged()`, all of them have it, on every level of graphics. The mist, rain, mirror and raised ground are left out while the eye is under.

**The bed is lived in.** Reefs, kelp woods, meadows of eelgrass (plants like the others, 0.9 MB for ten kinds at three finenesses); five sorts of fish that school and part round a swimmer, a turtle, and jellies that glow at night (js/seabed.js); clams with a pearl, and now and then a strongbox. Six, fifteen and thirty pearls each lengthen the breath. What has been taken is saved.

## Infinigen

Three corals were grown by [Infinigen](https://github.com/princeton-vl/infinigen) (BSD 3-Clause; `cast/sea-LICENSE.txt`), run once in Blender, closed, slimmed and packed to 105 kB (`tools/sea`). It runs only there: it is Python on Blender, takes up to a minute for one coral, and its models have ten to a hundred times the triangles a phone can draw. The branching corals came apart when slimmed, so those, the kelp and the grass are the game's own.
