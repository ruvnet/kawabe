# 0037 Gokuen Shura, the Last Mercy

## Why
The player wrote a boss and his whole history, and supplied his body: Akihiro, a kind samurai whose village and family were burned on the emperor's order, who made himself an oni to end all suffering by ending all freedom. He does not think himself evil. The game had menaces written by the model and the Year Bell's keeper to face, but nobody whose story the fight itself tells.

## Decided
- **The words are the player's.** His creed, his three lines for the fight and his last question are used as written (`SAID` and `STORY` in `js/shura.js`); the full text is kept with the build notes. Lines made up for him by the model (`Q.talk.person`) are told who he is and what he would never say.
- **He waits; he does not hunt.** `Q.shura` puts a burnt gate on wide level ground far from any house, with three offerings on the way to it (the food and flowers he leaves at empty shrines). Finding one, or him, marks the gate on the map. The button reads "Face him", and the first meeting offers four things: stand against him, ask who he was, speak with him, or not yet.
- **Three stages, told by the fight.** He is a kind of foe like any other (`KINDS.oni` in `js/foes.js`: an iron club, a slam, very little knock-back) at a tier set by the player's level. At two thirds of his strength and at one third he speaks and grows quicker and harder (`rage`). If the fight ends any other way than his fall, he goes back to waiting.
- **The ending is quiet.** The flame goes out, a man, an oni no longer, bows toward where his village stood, and the last words are the player's: he asks whether she would have been proud of him, and gets no answer. The wooden fox goes into the pack as a key item, with coin, experience and a last piece of armour.
- **His body** is the player's model through the usual way in: Blender for one material and the game's bone names, `tools/cast/slim.mjs`, `tools/skeleton/body.py` (a new `turn=0` for a model that is already the rigged one), then the lighter lists. 22,268 points, 14,000 triangles at the finest, a 1024 skin, 807 kB, fetched only when he is first seen.

## Cost
One more body file and one module, both fetched on need. Nothing runs for him in the far valleys.

## Not done
Nothing cruel is shown, and no child is ever in it: the burning is told, not drawn, and his daughter is only a wooden fox. He has no second form and no minions. The artefact he is looking for is not in the game yet.

## Changed after it went out
- **He waits at the rim of the valley, where the road leads.** The first rule took the widest level place far from any house, which was often the one in the middle of the valley: the land an inn or a bath house needs, and sometimes ground on the far bank that cannot be walked to before the bridge is built. Now the ground is rated higher the nearer it lies to the valley's edge, and the best place that a path from the road reaches is taken (`ground` in `js/shura.js`). A place already saved stays where it is.
