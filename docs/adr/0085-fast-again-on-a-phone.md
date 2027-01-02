# 0085. Fast again on a phone

"The iOS version has gotten slow." It had: between 30 December and 1 January the main pass of a picture had grown by 87 % at home and 70 % in the wild, on a phone's own settings.

## What was slow

One long shader did every surface: thirteen kinds of thing, each with its own questions, one after another. A chip of the kind in an iPhone gives every pixel room for the largest thing its shader might do, so each new kind of wall, moss or puddle was paid for by every blade of grass. Leaving single features out made no difference; leaving the questions out took two thirds of the time away.

## What was done

On phones and tablets (`small` in `js/gfx.js`, which puts `SLIM` into the shaders):

- **A short shader of its own** (`shadeSlim`). What a wall is made of comes from a table, not a chain of questions: which picture, how large, how strong, how rough. One look at a picture for each surface, bumps only underfoot, no mirror of the sky in what is dull.
- **Plants are lit at their corners**, and a pixel has only its leaf to look up.
- **Nothing is cut away that does not need to be.** A shader that may throw a pixel away keeps the chip from skipping what is hidden, so the one that can is only used for what stands between the camera and the wayfarer (`pOpaque`), and its twin without it (`pSolid`) for the rest.
- **Air is laid once per pixel**, when the picture is put together, not for every layer behind another.
- **Cloud and mist** take fewer steps and lay each picture under the next.
- The sky is drawn last, and only where there is sky.

And on every device the processor was relieved:

- **Land is made in a worker** (`js/landwork.js`, `js/landmake.js`). It was 63 % of the cost of walking. Without workers it is made in the page, a slice at a time, as before.
- **Horses' coats** are painted, and **building sites** put into the RuVector index, a little in each picture. Each had held the game up for about a third of a second.

## Measured

Milliseconds for the main pass, phone settings, 1311 x 603, on a machine without a graphics card. They compare versions; they are not what a phone needs.

| | 30 December | 1 January | now |
|---|---|---|---|
| home | 4,244 | 7,933 | 3,100-3,650 |
| wild | 2,732 | 4,657 | - |
| fields | - | 6,000-6,400 | 2,980-3,260 |

**Not measured on an iPhone.** The machine used pays for both sides of a question and for what is hidden, which an iPhone partly does not, so the gain there will be another number.
