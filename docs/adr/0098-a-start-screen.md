# 0098. A start screen

Status: accepted, 2 January 2027

## Why
The first thing anybody saw was a card that offered a film. The player asked for a proper opening page: go on, play with others, the map, and how fine the picture is, with a check, and Ultra to begin with, on phones and on computers.

## What
- `js/start.js`, `css/start.css`. Shown each time the game opens, over the living valley, which turns slowly behind it. Not shown when the page has reloaded itself after losing the graphics chip, nor straight after New game.
- **Continue** says who, which level, which day and where. Somebody new gets **Begin**, which goes straight into the opening film (it can be skipped).
- **New game** asks first. **Play together** says how many are there now. **Map** is the real one, drawn small; touching it opens it. When any of these is shut, the start screen is there again.
- **Picture quality**: four levels. Ultra is the default everywhere. On phones and PCs it is "the top, free to ease off": size first, then level, as `look.js` always did. A level chosen by hand stays as chosen.
- **Check this device** draws the view at each level (`bench.js`, now able to report to another page), writes frames a second under each, and offers a better level if the chosen one is too much. It never changes it by itself.

## Not done
On an iPhone Ultra was only run in a simulated browser, not on the real chip.
