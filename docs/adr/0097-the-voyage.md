# 0097. The voyage: ships, an island, a gate in the sea

Status: accepted, 2 January 2027

## Why
The sea was something to row about on. The player asked for better boats, a crew, islands, wrecks, pirates and storms worth running from, and had long asked for torii gates with powers and small Shinto rites.

## What
- **Ground (`js/isle.js`).** Every world has the island Namikage and the landing Hamanasu. 420 seeded places are weighed by how much open sea lies round them; the best gets a ring of deep water, an island (beach, cliffs, summit, a hidden cove), stacks and islets, and a dredged way to the nearest good shore. `beyond.js` lays it last, and nothing else may be set down on it (`takes`). It costs about 100 ms once.
- **Ships (`js/ship.js`).** The model is built from parts in headless Blender (`tools/props/voyage.mjs`, with a new `loft` shape for hulls). A deck is an entry in `Q.decks` that answers "is this point on you, and how high are you there". Everybody standing on it is moved with it, so walking, aiming, fighting, companions and foes all work on deck without knowing about ships. The hull rides on wave heights read back from the sea; model instances can now pitch and roll (`models3d.js`, 48 bytes each).
- **Sailing.** The wind is the one that drives the waves. Best with it on the quarter, slow close to it, none straight into it; then oars. A companion can take the tiller and make for a place, tacking when it lies to windward.
- **Pirates (`js/voyage.js`).** Grey ships patrol from the second step of the tale on. They shoot, come alongside, lash on and board. Their crew are ordinary foes with a step of their own while on their own deck. They keep away from the landing.
- **The tale.** Seven steps: the landing, the silent gate, the wreck, the cove, the summit, the rite, the Yunagi. All people and ships are invented.
- **Gates (`js/gates.js`).** The gate in the sea, the gates in tarns, and the small gate before every wayside shrine. Bow twice, clap twice, bow once, unhurried. A gate that is awake gives what its country has for ten minutes and can be walked through to any other. The rite is the plain everyday form; nothing in it is played for laughs, and no real shrine or deity is named.

## Checked
Ten seeds: island, cove, gate and way over are there in each. In the game: lending, sailing to the gate, the silent gate, the wreck, boarding by three and by four, taking a ship, Captain Ushio, the mirror, the rite (and being told off for hurrying), passing through gates with the ship, sinking and being towed home, save and load. Not checked: a real phone's speed with two ships in view.
