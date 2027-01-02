# 0083. The sea

"Implement and optimise on PCs ... WaveWorks and water capabilities". The coast had the river's water: two small tiles of chop, made for a stream ten metres wide.

## A port of NVIDIA WaveWorks 2.2

WaveWorks is open source under the MIT licence since this version (`docs/waveworks-LICENSE.txt`). `js/waveworks.js` is a port of its compute shaders from HLSL to WGSL.

- **Wind waves.** Four cascades, 190, 36, 7 and 1.3 metres across, of a JONSWAP sea raised by the wind here and a swell from further out. Height and both sideways shifts come back from one inverse FFT, which is what makes crests sharp and troughs round.
- **Foam** is made where the shifted surface folds over itself, spreads, and is gone in a few seconds.
- **Local waves.** 64 metres of water round the eye answer to whatever disturbs them, with the real law: long waves run faster than short ones, which is what makes a wake a wake.

## What had to change for the web

- Browsers have no double precision, which WaveWorks needs for its clock. Each frequency is rounded to a whole number of turns in 240 seconds, so the clock never grows.
- All four cascades go in one dispatch, into layers of the texture that already held the river's waves: the water's shader was at its limit of sixteen textures and needs no more now.
- Foam is blurred both ways in one pass, not two.
- The local waves lie on a torus, so the patch can follow the player without moving the waves.

- **Heights read back.** A small shader finds how high the sea stands at eight places and sends the numbers to the processor, a frame or two late. A boat and a swimmer ride the very waves that are drawn.

## At the edge, and on it

- **Surf** (`js/water.js`) is ours, not WaveWorks': lines of white that run in from two metres of water to none, higher and whiter as the wind rises, each dragging a lace of foam.
- **A boat** (`js/boat.js`) lies along each stretch of coast, drawn up in knee-deep water. Step in, steer as you walk, come ashore where it is shallow. She leans with the waves, leaves a wake and stays where you left her. In open country only, not in the home valley.

## How hard it blows

The Beaufort table is WaveWorks' own. Clear weather gives 2 to 3, a high wind or a storm nearly 6. Checked by reading the surface back: waves of 0.6 m (significant height) at force 2, 1.6 m at 5.8. They die away in the shallows, and the river, ponds and tarns are as they were.

## Cost

A computer gets 256 x 256 for each cascade and the local waves; a phone 128 x 128 and no local waves. Nothing at all is worked out unless there is sea within 150 metres, and nothing while it is behind you. `tools/sea/index.html` measures the waves and draws a wake without the game. Not yet timed on a real PC's graphics card: the settings page's GPU timer has a line of its own for it.
