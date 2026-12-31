# 0067. A PC's pace

Asked for: better performance on Windows. Four things in the game were wrong for a PC whatever its chip.

- **It answered every beat of a fast screen.** On a 144 or 240 Hz monitor it drew up to 240 pictures a second, and "Up to 60" did not in fact hold it to 60. `js/pace.js` measures the screen's beat and draws every second, third or fourth: whole beats, at about sixty or a little over. When the chip's own clock shows room to spare every beat is drawn, for as long as that keeps up. "Every frame the screen shows" can be chosen.
- **A computer was fixed at Ultra.** Only the picture's size could give way, so a laptop chip stayed at Ultra and stuttered. A PC still begins at Ultra but can come down a level, and a level given up is tried again later, as on a Mac.
- **The chip was only asked for its time on a Mac.** Now on Windows and Linux too, one frame in eight, so the picture's size goes straight to what fits.
- **A large ordinary monitor began at full size.** Above 3.3 million pixels (1440p and 4K) a PC now begins at a size guessed from the chip's maker and uses the finer steps a dense screen has.

**Drawing programs are made side by side** (`sideBySide`, js/chip.js). About forty are needed before the first picture. The renderer gets stand-ins at once and all are built together on other threads, which matters most on Windows, where each goes through Direct3D's compiler. The first frame waits for them; whatever is needed sooner is built on the spot.

## Measured
No Windows graphics chip was to hand. On two processor cores with software drawing the programs were ready after 6.2 to 7.0 s instead of 10.3 to 11.5 s. The pacing was run in simulation from 60 to 240 Hz: even frames, 60 to 82 a second. A frame in the village makes about 260 draws, 26 small uploads and one submission, so there was little to save there.
