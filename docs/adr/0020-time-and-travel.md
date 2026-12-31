# 0020. One sun, and more than one way over the pass

Status: accepted

## Context
A day took 150 seconds, a season 210 on foot and three and a half from above, so seasons outran the days. And the far road sometimes stopped for good at 3 %: the old page had asked the browser to reload, and in an app's web view that is sometimes simply not done. On phones the music could stay silent: sound was only asked for as a finger went down, which a phone does not accept.

## Decision
- One clock. A day is ten minutes (five or twenty by a setting), nights a little quicker than days. A season is three days. A village year takes half a day. Sleeping and sitting out a sentence move the season on too.
- From above, 4x and up is a time-lapse: the light holds, no weather falls, and one year is one round of the seasons (40 s, 8 s, 0.5 s).
- Leaving a valley (`kawabeGo`, js/bootname.js, a plain script so that it is there even when nothing else has loaded): first everything stops and the graphics memory is given back, then a reload; after 5 s another kind of reload and a button; after 11 s, or on the button, the next valley opens in a frame that fills the page. The same button appears if a start-up stage says the same thing for 20 s.
- Building work is a soft knock heard only from close by, on the game's own sound switch; insects are gone, and fair weather is silent under the music.
- Sound starts from any finished tap, comes back from an interruption, plays with the phone's silent switch on, and a recording that did not arrive is asked for again.

## Consequences
Village life on foot is slower: a year every five minutes, where it was 75 seconds.
