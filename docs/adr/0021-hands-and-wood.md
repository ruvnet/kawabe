# ADR 0021: Hands, wood, and asking twice

Status: accepted. Date: 2026-12-28.

## Fighting

- Every blow is a row in a table (`js/weapons.js`, `js/armory.js`): acts, duration, reach, arc, extra damage, push. Fists, kicks and anything picked up use the same table as swords, so there is one fighting system and not four.
- Strike and Kick each run in threes and may be mixed. A press is remembered from 18 % of a blow onward; before that it is taken for the same press.
- Guard is held. Raised less than 0.24 s before a blow lands, it turns the blow aside: the foe reels and the next blow does 2.5 times as much. Held longer it stops blows until it breaks. It never covers the back.
- Strike from behind the guard is the heavy blow; Strike during a roll is a rush.
- Eight kinds of thing lie about (branch, stone, jar, pot lid, pole, hoe, torch, melon). They wear out, and each may be thrown. What flies moves in legs of 0.35 m, because at a low frame rate one step used to carry it over a foe.

## Trees

- Any tree inside the valley may be felled; an axe does it in about three strokes, fists in many. It falls away from whoever cut it and hurts what it lands on. It gives timber to the pack and wood to the village, leaves a stump, and grows back after six days.
- Only the list of cut trees is saved, so the placing of plants (and every older save) is unchanged.

## Mending

- Six seconds after the last blow the wayfarer begins to mend, half a blossom every nine seconds, three times as fast indoors or by a fire. Sleep still mends everything.

## Camera

- Twelve points between the wayfarer and the lens are compared with the ground. If any is too low the camera climbs, and if climbing is not enough it comes closer. It also no longer slides back behind a talk box, or toward a speaker, when that would put it inside a hill.

## Fewer calls

- In WebKit every WebGPU call crosses to another process, so the number of calls matters more than their size. Small uniform blocks now live in shared buffers sent once a frame, a pass is not told what it already knows, held things are drawn together, and moving shadows are refreshed every other frame below Ultra. Calls per frame fell from 614 to about 440 on Medium.
- Whatever is thrown away is destroyed after the frame that last used it. Destroying it at once was the "Validation failure" in fights.

## Asking twice

- Every picture, module, music file and WebAssembly file is asked for up to six times with growing pauses (`js/again.js`). If the main script itself is lost the page starts again, twice at most, then offers a button.
- Tested by dropping each of 79 files twice: the game starts with no notice.

## Small news

- A line or two that nobody speaks, with nothing hanging on it, is shown as a slip (three at most) and does not stop the game. Speech, choices and turns of the story keep the box.
