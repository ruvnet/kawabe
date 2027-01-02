# 0094. Falling for real

"Add ragdoll falling physics if you fall off a mountain or something too high, and eventually you die if it's too big a drop. Add better death animation in respawn."

**The body.** `js/ragdoll.js`: sixteen points of the skeleton, 27 links (bones, and ranges for the back and neck), 17 pairs kept apart, knees and elbows that bend one way, integrated by position (Verlet) at 100 steps a second with 24 m/s^2, against the real ground, its slope and its boulders; it floats in water. It starts from the pose and the movement he had. `limp()` in js/puppet.js lays the skin on it, bone by bone by the shortest turn, and leaves the pose where the next movement begins from it. He sits up from his back; from his face he gets his knees under him.

**When.** Landing faster than 19 m/s (about 7 m) without rolling out of it; in the air past 25 m/s with no deep water below; sliding down a face faster than 7.4; and when he is killed. A wing opened in the fall saves him. The armed fallen go the same way (6 at once, 2 on the lowest setting), thrown by the blow that felled them.

**What it costs.** `toll(v)`: nothing to 19 m/s, all he has at 33 (20 m), a curve between; deep snow is worth 3.5, rolling 3.5. 12 m takes 4 of 10, 18 m 7, 24 m is death. Each bump on the way down a mountain adds its own.

**After.** Time slows, the eye stays low by him and goes round, petals fall, one character is written and two things are offered: get up here (where he last stood on level ground with nobody near, half his health) or wake in safety (whole, but an eighth of his purse, at most 60 mon, lies where he fell until he fetches it or falls again). Waking is lying, sitting up, a knee, and standing. Nothing gruesome is shown.
