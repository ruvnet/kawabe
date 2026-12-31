# 0038 The villagers are the player's six

## Why
The player sent Takenomori Collection 02: Koharu the dancer, Suzu the shrine attendant, Chiyo the tea merchant, Isamu the samurai, Ren the monk and Gen the carpenter, each at three levels of detail, and asked that every person in the valley use the new, finer models. The villagers were still the first cast: some 6,500 triangles and a 768 skin each, with faces that did not survive a close look. A body that failed to arrive on a poor connection also left its plain stand-in figure in place for good.

## Decided
- **Six bodies, made from the pack's mobile level** (26,000 to 33,000 triangles). The pack paints most of each figure with the colours of its points and its cloth with small repeating pictures, so a body is first baked into one skin on new UVs (Blender: Smart UV Project, the head laid out 2.6 times its size so that the face gets more of the picture), then slimmed, given the game's skeleton and its lighter lists as every body is (`tools/cast/npc`, `tools/skeleton`, `tools/cast/slim.mjs`). The head is kept whole in the finest list, because its eyes and brows are small shells of their own that slimming would lose.
- **What each costs.** 20,000 triangles at the finest, about 7,000 in the light painted list, then 2,000 and 500 plain; a 1024 skin; 0.79 to 0.94 MB a file. Such a body says `heavy: 1.5`, and the renderer counts it as that much further off when it picks a list. Measured on Ultra in a crowd of some sixty people, a person costs about 7,600 corners, as before.
- **Who wears what.** Villagers by trade and chance: Gen for the men who work, Chiyo and Suzu for the women. Each body has six dyes of its own, chosen by eye from a sheet of thirteen (`tint` in `js/cast.js`): teal, russet, brown, olive and green, no purple or pink workwear. The colours each of the six was made in are kept for the six themselves (0039). The watch, and the man Gokuen Shura once was, are Isamu. Shopkeepers and the people who stop at the shops are these six too, Madam Shion and the singer being Koharu.
- **The old and the young keep their own bodies**, because the pack has neither. Old Toki, the Keeper, is an old woman and stays the woman she was (the first version of this change gave her place to Ren, a man half her age, which was wrong and was put right the same evening). The valley's elders keep the old man's body, one in three being Ren; Granny Yu and the fortune teller take the old woman's. Children keep theirs, and so do Sami, the smith and every foe.
- **Long robes step short.** A body may give a `stride` (`GAIT` in `js/cast.js`): the walk is mixed in that much less and turned over that much faster (`js/puppet.js`), so a kimono's hem is not pulled wide by a field hand's stride.
- **A body that fails is asked for again** for as long as the game is open (`bring` in `js/cast.js`), and the loading card waits up to six seconds for the Keeper's and the three that most villagers wear.
- **The five bodies they replace are gone** from the game (farmer, wife, woman, merchant, gate); their names still work and stand for one of the six.

## Cost
The three bodies most villagers wear are about 2.5 MB to fetch, where the five they replace were 1.5 MB. In the test browser the valley opened in 11.0 s against 10.4 s before (medians of four runs each, which vary by more than that between themselves).

## Not done
The pack's own ten animations are not used: the villagers move with the game's clips on the game's skeleton, and the pack's sleeve and hem bones are folded into the arm and the hips. There is no child, old or stout body among the six, so a village of forty has many faces alike. Hands lose their fingers in the slimming.
