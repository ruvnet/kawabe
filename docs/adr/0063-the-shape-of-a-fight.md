# 0063: The shape of a fight, and the line on the ground

Status: accepted, 31 December 2026

## The fight

There were already combinations, a guard and gathered blows. What was missing: everybody struck at once, swordsmen never met a blade, a blow's warning was a flicker of red, and nothing led to an end.

- **Balance.** Every warrior has one, shown under the health over their head. Blows, turned blows and heavy strokes break it down; left alone it comes back.
- **The finishing stroke.** A broken warrior can be finished with one press of Strike. It ends an ordinary one, pays half as much experience again and gives back half a blossom. One with a name loses a fifth (in a duel, three tenths) and fights on.
- **The glint.** A third of a second before a blow lands the weapon flashes: gold can be turned with Guard, red (the great club) cannot.
- **Turns.** One warrior attacks at a time, two when there are four or more, with a breath between. The others spread out and stand round.
- **Their guard.** Swordsmen, spearmen and glaives sometimes meet the first or second stroke. The third stroke and a gathered blow go through.
- **Weight.** The pause on a hit grows with the blow. Time slows for a moment when a blade is turned in time and when the last of them falls. With reduced motion asked for, the slowing, flash, bars and close view stay off.

All of it is in `js/combat.js`. `quest.js` and `foes.js` only ask it questions.

## The line on the ground

On the highest level the 28 paces round the wayfarer are a fine net of their own, and the common ground was cut away beneath it. On a steep bank the two disagree by a pace or more, and the sky showed through along the net's edge. Now the common ground runs on under the net's outer part, the net gives out raggedly, and its last row hangs down. The borders of squares of different fineness follow one line, both rims of the valley's outer ground have a hem, and the detailed surface fades over twenty paces where its map ends.

## Checked

Scripted fights: never more than one of three attacking; balance broke after five blows; six guards of six raised at the glint turned the blow; the club went through a guard; a named foe lost 8 of 36 to a finishing stroke. The line was reproduced at four places in the southern gorge and was gone at the same four after the change.
