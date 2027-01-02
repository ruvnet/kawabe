# 0092. Made while you play

"More diverse missions, challenges and dynamic gameplay driven by AI and an unlimited world, including the ability to generate new models, characters, objects, architecture, buildings, items and opponents. These have advanced abilities, evolution, memory and intelligence."

## Who makes what

**Claude writes a plan; the game builds it.** In the menu, *Make something* takes a wish in plain words: a thing or building, a creature, a weapon or armour, somebody to meet, or a whole tale. Claude answers with one JSON object in a small vocabulary. It is checked field by field against fixed lists and limits (`js/forge.js`), anything unknown or too large is dropped, and it is built on the spot. Nothing that comes back is ever run as code or set as markup.

**Without Claude** the same vocabulary is filled by makers in the game, out of a seed and the words of the wish: ten kinds of building, six builds of creature.

**Buildings and objects** are up to 80 parts of 13 shapes in the game's own materials, kept within 16 by 22 metres, with solid parts that can be bumped into and lanterns that light. Each has one power: rest, light, call, see, feed, warm, listen, wind or ward. Used often it grows, twice, and does more.

**Creatures** are soft shapes melted together (the distance fields of record 68), lifted into five to fifteen pieces that move: legs, arms, claws, wings, a tail, or eleven coils that follow the head. A body takes 5 to 70 ms to make.

## What learns

- **Its next blow.** Each creature has two or three blows and a small linear learner over how much the player guards, rolls and swings. What found him before is likelier next time.
- **Its kind.** What one learned is handed to the next of the same build.
- **Its blood.** Seven numbers (pace, patience, reach, strength, boldness, size, recovery) are bred: each fight scores one, and the next creature is a child of the best, with some change. All seven stay within limits that keep a fight fair.
- **The one that beat you** remembers it. It comes back larger, with one more trait, and says what it noticed.
- **The one that was listened to** lies down instead, and can be visited.

## Tales

A tale is a place, a person, a creature, two to four things to do (meet, seek, order, hold, carry, fight) and a choice. One goes round now and then by itself. Five are drawn up and RuVector keeps the one least like those already told. Claude may then rewrite it as one story; steps it gives that cannot be staged are left out.

## Limits

24 made things and 8 tame creatures are kept in a save. Made things are not shared with other players yet.
