# 0046 The frame clock asks the chip, and a Mac gets back what it gave up

## Why
After 0045 the game was looked at again on the player's Mac mini (an Apple chip, twelve cores, a screen with two pixels to the point), in the desktop app's browser. It drew correctly with the new buffers and settings. But the clock that chooses the picture's size and level sees only the time between frames, and that has faults a Mac shows plainly:
- it walks to the right size one step at a time, and tries the next size up blind every minute or so;
- it cannot tell a chip that is too slow from frames held back by something else (in that browser pane, which was out of sight, frames came 24 to 44 ms apart while the chip needed 10 to 13), and gives way all the same;
- what it gives up it never takes back: a level lost in a bad half-minute stays lost for the whole visit, and so does the steady thirty once it has come on.

## Found on the Mac
Read from the note under the menu button (below), with the level set to Ultra in that browser:
- At the pane's own size (2048 by 1380 pixels): "Ultra · 72% size · 24 ms a frame · chip 10.5 ms" after 25 seconds; the size had gone from 100 to 72 at one reckoning. At a desk-sized view (2880 by 1800): 61 per cent at 16 seconds, then 52 per cent with the chip at 13 to 16 ms.
- **The chip's time is an upper bound, not a price.** It read 12.2 ms for a full picture and 13.3 ms for a quarter of one. A chip with time to spare slows its own clock. So a reading can show that a size fits, but not that a larger one would not.
- **Single passes say nothing on an Apple chip.** It draws tile by tile and the passes overlap in time: water 9.4, smoothing 9.3, motion 8.9, clouds 8.8, near light 8.5, scene 7.4 ms in a frame that took 12.2 in all. Only the whole frame's span means something.
- The game's own code takes 3 to 4 ms there. It is not what holds frames back.

## Decided
All of this is for a Mac with an Apple chip. Every other device is told nothing and its clock is step for step what it was in 0045.
- **The clock is told the chip's own time** (`js/look.js`, `settle(ms, work)`): the game's code time, the chip's time for a whole frame (one frame in eight is timed, first pass to last), and how soon the chip reported the frame done.
  - The next size up is taken at once when the chip's time, reckoned for that size (a quarter fixed, three quarters by the pixels), stays under 11 ms. When it would not, the size is still tried the old way after ten good seconds, because the reading is only an upper bound.
  - A chip that is far behind goes straight to the size that should fit (11.5 ms). Not after a trial that failed: then one step back is where it was well.
  - Late frames while code and chip are each under 9 ms, and the frame was done within 14, give up nothing. (On the Mac that was measured this seldom applies, for the reason above.)
  - The first 60 frames are not used and the readings start afresh after them; a reading older than four seconds is not used; after every change the chip is asked afresh.
- **A level that was given up is tried again.** After twenty seconds of frames on time at full size the level above is taken, at a smaller size. If it has to be given up again within ten seconds it is left alone for five minutes, then ten, then twenty.
- **The steady thirty is left again.** After a minute of it at full size, sixty is tried for two seconds, during which nothing is given up. If frames do not come sooner the thirty returns as it was, and the next trial waits twice as long.
- **A note on the menu button.** On a computer, a mouse resting on the menu button shows what the graphics are doing: level, picture size, time between frames, the chip's time where it is known, and on a Mac a second line with the code time, how soon the chip was done, and what the chip is. The panel's Renderer section has a "Frames" line. (It is also how the game was read on the player's Mac: the app's browser lets a helper rest the mouse and look, not click.)
- **A lower start on a Mac** (2, 2.8 or 4.2 million pixels by the count of cores, where 0045 guessed 3.4, 4.6 and 6.4): the measured Mac needed less, and a start that proves too small is put right within seconds.

## Not done
- Telling frames held back from outside from a slow chip, on an Apple chip. The plan was the chip's time; the chip's slowing clock spoils it. What is done instead is to take back what was given up once frames come on time again.
- Other chips are told nothing: what they report has not been seen.

## Checked
- Without a browser, 420 checks: told nothing, the clock matches 0045's step for step over 400 random runs; told the chip's time, a fast chip climbs at once, a slow one jumps, a time read at half, at double or at a third does no worse than no reading; a level lost in a bad half-minute comes back; a level that does not fit is tried seldom; frames held back for two minutes and then freed end at Ultra, full size and sixty; held back for good they end at Ultra, full size and a steady thirty, with nothing lost to the trials of sixty.
- In the test browser, running freely as a pretend Mac with the test machine's slowness allowed for: the size went from 100 to 60 per cent at one reckoning (told nothing: to 88). Pictures of the note under the menu button on a wide and a narrow window.
- The play-through batteries, twice, on the versions before the last small changes; after them the frame checks at Low and Ultra, the phone and desktop play screens, and the unit tests.
- Not seen: the game on the Mac's own screen with the pane in view. Everything read on the Mac was read with the pane out of sight, where frames are held back.
