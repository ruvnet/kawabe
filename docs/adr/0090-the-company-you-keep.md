# 0090. The company you keep

"Improve the dialog system and give each NPC agentic capabilities and tools: the ability to join me, or be sent on their own missions, possibly dying or seceding or giving up. They can do it freely or paid."

## Who

Grown people only, twenty and over. The valley's own (ask one), strangers at tea houses, springs, villages and towns, a new one every few days. Eight crafts: blade, spear-bearer, hunter, herb-woman, pathfinder, monk, smith, biwa player. Each is made from a seed (`js/souls.js`): six traits, a past, a manner, something they want. Claude may write the words on the card; it never touches what counts in play.

## How they decide

- **In a fight** each weighs five things to do (go for it, guard you, mend, hang back, run) against six numbers about the moment, with weights of their own. The weights start from their nature. Every choice is then set against what came of it, and moved a little. This is an online linear learner, kept in the save.
- **On the road** something happens one to three times. They choose what to do by skill, nature and what has worked before, and it goes well or it does not.
- **When asked** they weigh how they feel about you, the fee, their nerve and how bad it looks, and may refuse. More money helps with the greedy.
- **Memory** is a list of short notes in RuVector, searched by likeness when something comes up.

## What they can do through Claude

Each talk carries tools: `recall`, `join`, `go_on_errand`, `change_ways`, `wait_or_follow`, `walk_away`. The engine answers, not the model: `join` for two mon a day comes back refused if they ask ten. Without Claude the same things are buttons.

## How they fight

They use the bodies and blows of `js/foes.js` unchanged. While a companion fights, the foe is put where the wayfarer stands, and the blow is sent on. When a foe goes for a companion it is the other way round. So every kind of foe and every kind of blow works with them, and nothing had to be written twice.

## What can go wrong

They can fall, and have under a minute to be helped up. On an errand they can be hurt, turn back, run off with the purse, lie somewhere waiting for you (a mark on the map, and whoever did it still there), or die. The dead have a stone where it happened. Unpaid, or after watching you hurt people, they leave. A proud one with a weapon turns against you, takes along whoever likes you least, and makes camp; that can be settled with money and an apology, or not.

Nobody under twenty can be asked, and nobody can be courted here.
