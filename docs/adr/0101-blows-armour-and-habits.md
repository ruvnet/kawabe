# 0101. Blows that bend a body, armour that breaks, weapons that learn, and more of your friends

Status: accepted (2 January 2027)

## Why

A foe who was struck played a flinch and nothing else; a strong foe was only one with more health; a sword was the same sword after a thousand cuts; and a friend in the same valley was seen alone even if he came with two companions or under sail.

## What

- **Springs** (`js/bodies.js`). Two springs, one in the back and one in the neck, run through foes, companions and the hero. A blow sets them going by its force, direction and height. `js/puppet.js` bends the joints by them on top of whatever movement is being played, so nothing has to be interrupted. Steps of at most 0.02 s keep them stable at low frame rates.
- **Armour in pieces.** Foes of rank two and up, and bosses, wear a helmet, shoulder guards and a breastplate hung on their own joints. Where the blow comes from decides which piece takes it; an arrow to the head strikes the helmet. A piece lets about half the harm through until it gives; then it flies off, clatters to the ground, and its owner is stunned for a moment. Nobody is hurt more than before by accident: blows from behind meet no plate. Foes mirrored from another player's game wear none, since only their keeper can count the blows.
- **Habits** (`js/habits.js`). Each kind of weapon remembers how it is used (quick, heavy, at reach, keen, calm) and at 24, 80 and 190 points takes on what it has been used for most. Saved as `hab`.
- **Shared valleys** (`js/company.js`). A player's presence now also carries up to three companions, the ship he is on, and whether he hangs on a rock. Each number is checked and must lie near him. His ship is a real deck: a friend can stand on it and is carried along.

## Not done

Trees are drawn as thousands of copies and do not bend when somebody runs into them, and ropes do not hang by physics. Things made with AI are not yet sent to friends; buildings are.

## Checked

Three foes with all pieces on, from three sides; pieces that break and fall; sixty blows that teach a sword; save and load. Two browsers in one valley: companions seen on both sides, one player carried thirty metres on the other's ship, no page errors, presence at most 370 bytes of 3,900. Not tried on a real phone or between two real accounts.
