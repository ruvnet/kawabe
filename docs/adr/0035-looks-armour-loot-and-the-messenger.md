# 0035 Your own look, armour worth winning, and a drawn messenger

## Why
The wayfarer looked the same for every player and for the whole game. Armour came in four sets that differed in a number. A beaten foe gave much the same whether it was a wisp or a warlord. The messenger was a plain block figure among painted people.

## Decided
- **A look of your own.** `js/wardrobe.js` (`Q.look2`) keeps fourteen choices: skin, hair colour and style, hat, cape, coat, trousers, trim, straw, face (beard, moustache, eye patch, fox mask, war paint), crest, build, height and a name. Colours are changed by repainting the hero's own texture by region, once per change, so nothing is paid per frame. Hair, coats, scarves and masks are small shells from `js/suits.js` cut to the body. The page is in the menu; the camera turns to face the wayfarer while it is open, and the game waits.
- **The hero has a body to themself.** `cast.own('hero')` reads the body apart from the shared cast, because its paint is now one person's.
- **Three more sets, and suits that do something.** River raider, captain and storm lord join the first four (`MAKE` in `js/suits.js`, `SETS` in `js/gear.js`). A whole suit has a power of its own (`WHOLE`): the raider wades and swims fast, the captain strikes harder, the storm lord's fifth blow brings thunder. Six new virtues may sit on any piece: leaping, silent, fierce, ember, drinking, fleet.
- **Loot by rank.** What falls is drawn by the opponent's tier: more pieces, better sets and rarer virtues from the hard ones, and a named menace's own armour is offered after a won fight. "Take it all, and wear the armour" puts on whatever is better than what is worn, and it shows on the body at once.
- **The messenger is a cartoon made of numbers.** `js/toon.js` builds him from sheets and tubes on the shared skeleton: a pullover with a collar, hands with fingers, loose curls, a satchel. He has four faces (at ease, a blink, talking, a grin), painted on a canvas the first time each is shown and sharing one set of points. His face is invented and drawn; it is nobody's likeness. `softBody` in `js/puppet.js`, which bent the old block figure, is gone.

## Cost
The messenger is 57 thousand corners near and 18 thousand far, built in about 50 ms, each face in 5 to 80 ms. The look page costs nothing until opened. A repaint of the hero takes one canvas pass.

## Not done
No likeness of a real person, by design. Armour does not yet change how villagers speak to you.
