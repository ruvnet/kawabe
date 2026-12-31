# 0028. Growth: experience, skills, duels, shades

**Status:** accepted, 27 December 2026

## Decision
- **Experience** comes from foes laid to rest, and from what the game already counts: things found, shrines woken, errands, pearls, the Ginger Challenge. Level n needs 24 + 10 (n - 1)^1.2. Levels go to 30. A game from before this begins at the level its deeds are worth, up to 12.
- **Skills.** Twenty, in four ladders of five: Blade, Guard, Shadow, Road. A level gives a point; a skill costs one to three.
- **Names.** Wayfarer, sword-hand, foot soldier, ronin, retainer, samurai. The last needs level 15, three duels won and armour from head to foot. The valley then gives two swords and a cuirass, and people bow.
- **Duels** (`js/duels.js`). Somebody comes up the road and waits to be asked. What they wear and wield is what they stake. Nobody dies: at an eighth of their strength they yield; the blow that would fell the wayfarer ends it and costs a third of his purse. Taking the stake, or bowing and leaving it, are both ways to win. They are written by Claude where the page may ask.
- **Shades** (`shade` in `js/foes.js`). From level 4, after dark, up to three at once, never from in front. They throw stars, and when struck are gone in smoke and out of it behind you.
