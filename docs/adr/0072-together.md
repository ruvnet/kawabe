# 0072. Travelling together: other players, talk, and memory

## The line between players

The game goes out as a page on claude.ai, and such a page may not open a connection of its own. What it may use is the platform's `room` (who has the page open now) and `db` (what is kept). That settles who can play together: members of the organisation that owns the page, and guests invited to it by name, all signed in. Somebody who comes by the public link is not let into the room, and neither is the desktop app. For them the game is what it was, and the page says why.

Everything live travels as *presence*: one object for each player, at most 4 kB, sent about ten times a second while others are near. Any level of sharing may set it, and it is always whole. Whatever does not fit is left out, least needed first (`js/wire.js`). Measured with two players: up to about 500 bytes each.

## A shared valley

A valley beyond the pass is made from a card, and a card can be made from a word. The same word gives everybody the same hills, woods, towns and hidden things, so nothing of the land has to be sent. Nobody's Kawabe is touched. What is carried goes over the pass and comes home.

- **Others** are real bodies in the look, armour and arm their player chose. A lifelike body (0047) is shown as the wayfarer.
- **Foes** belong to whoever they rose against. Others see them, strike them and can be struck. A blow is sent home. Each player takes his own spoils.
- **The town, the hour and the weather** are kept by whoever has been there longest. Others ask him to build. When he leaves, the next takes over. A copy is kept in `db`.
- **Not shared yet:** felled trees, the villagers' own lives, story progress, the insides of houses, blows between players.

## Talk and memory

Words are said to those in the valley or to everyone in the game, and stand over the speaker's head. People can be muted. Every line and what was done together goes into a store on the device and is found again by meaning (RuVector). Claude puts the finds into a sentence where the page may ask it, and villagers may have heard of other wayfarers. In a shared valley each traveller also keeps one sheet of his last forty lines in `db`, which only he writes, so whoever comes later can read what was said.

## Trust

What another player sends is data. Kinds are looked up in the game's own lists, numbers are held within bounds, words are stripped and set as text, and in a request to Claude they are marked as notes that give no instruction. A town with nothing in it is not believed. `valleys/` can be read and written only by members of the organisation (`interact`), not by the public. No account names are asked for: a player is called what he calls himself in the game.
