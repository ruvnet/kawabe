# 0093. Weight, rock, water and lightning

"Can we improve gravity, climbing and swimming animations, allow using the staff weapon when hit with lightning, unlock special XP and capabilities."

## Weight

One pull for everything felt like paper. The wayfarer now falls by four: 18 going up with the button held, 32 once it is let go (so a tap is 1.0 m high and a held leap 1.7), 14.5 for the moment he hangs at the top, 27 coming down, and never faster than 27 m/s. In the air he keeps the way he had and can only bend it. He can still leap for an eighth of a second after walking off an edge, and a leap asked for a moment before landing happens as he lands. Ground that drops away is fallen from, not glued to. What is steeper than 1.72 and drops further than a body's height he slides down.

Falls over about 7 m cost health, less in deep snow or if he keeps moving and rolls out of it. They never kill.

In the air and on landing the body is not played from a movement but placed by its speed: one knee up and arms thrown up, gathered at the top, legs reaching for the ground, wheeling if it is a long way; then the knees take the landing (`dip`).

## Rock

`js/grip.js`. Walk into, or leap at, a slope steeper than 1.5 and he takes hold. Each hand and foot rests on its hold while the body passes and then finds the next: the wheel of the four holds turns by the distance climbed, so nothing slides on the stone. His spine lies along the slope. 20 seconds of climbing are in him and come back in 9 of hanging still, so no wall is a wall for good; rain makes it harder. When strength is gone he slides, he does not fall. Ladders in Kagari use the same holds instead of a dip to dark.

Before this a cliff was clambered up on foot at a fifth of his pace.

## Water

Four ways of swimming, mixed by what he is doing: treading, the breast stroke (gently, and under water), the crawl (hard, along the top, rolling at the shoulders and turning his face for air every other stroke), and stretched out after a dive or a hard kick. His pace comes from the strokes. Leaping into deep water with the stick forward he goes in head first. The back is straightened out of whatever stance the body had on land. A hard splash used to leave solid white plates on the water: its foam is now capped below the point where the lace closes.

## Lightning

`js/storm.js`. A bolt that finds him with the pilgrim's staff in hand goes into the staff and wakes it. Held up in a storm (Guard) it draws lightning and drinks it without harm; letting go and raising it as the ring closes is worth more. Storm experience is its own: 4, 20, 50, 95, 160 give Spark, Thunder step, Thunderclap, Sky-caller and Storm body. Above 24 m out in the country the staff can ask for a storm itself, once in four minutes, if it is warm enough for thunder. No other weapon does this. Saved as `storm` in the quest save.

## And a mistake

Record 91 gave the trees' finder in `js/wilds.js` the name of the finder of things to pick up. For a night, something always seemed to lie at his feet, and Strike could not strike. `tools/check/names.mjs` now looks for two functions of one name on one object in every file. And holding the button strikes, whatever is being offered.

## Not done

Other travellers in a shared valley see a climber walking up the rock. Trees cannot be climbed. Foes do not fall from heights.
