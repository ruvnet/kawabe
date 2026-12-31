# 0018. Rooms behind the doors

Status: accepted

## Context
Every building was a shell. The shop was a page in the journal, and the lock-up was a picture of its own door.

## Decision
- `js/rooms.js` builds a room when a door is opened and throws it away on leaving. It floats 300 m above its building at the same place on the map, so saves, quests and the map need to know nothing about it.
- Indoors the valley is not drawn: no ground, trees, grass or water. A room is a few thousand triangles.
- It is a dolls' house: the wall towards the eye is missing, but it and the roof still cast their shadow (`shadeOnly`), so sun falls through windows nobody can see. The shaders know they are indoors by one number (`camPos.w = 2`).
- Those inside are the people who would be: the family asleep at night, the owner behind the counter, whoever is really locked up.

## Consequences
Trade is with a person who can remember what you did to them. Things can be stolen, and the watch comes. Foes and quests stand still while the wayfarer is indoors.

# Also in this version: cheaper grass
A blade's corners are worked out once and shared between its triangles (40 % fewer to shade), tufts out of view are turned away before any other work, and those behind a rise in the ground are not drawn.
