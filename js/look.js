// The colour grade, and how much of the engine a device is asked to run.
// A grade is what a colourist would dial in: lift (the darks), gamma (the middle), gain (the brights), each with its own tint; then saturation,
// contrast, the lens's dark corners, and a little haze in the blacks. Each season and each part of the day has one; the frame gets the blend.
const G = (lift, gamma, gain, sat, con, vig, haze, light = 1) => ({ lift: [...lift, sat], gamma: [...gamma, con], gain: [...gain, vig], film: [haze, 0.45, 1.35, light] });      // light: exposure, as an eye that opens in the evening
const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k].map((v, i) => v + (b[k][i] - v) * t); return o; };
// (toned after the opening film, docs/adr/0074: gold where the light falls, blue where it does not, and darks that are dark)
const DAY = G([0.002, 0.009, 0.020], [1.03, 1.01, 0.99], [1.07, 1.01, 0.94], 1.14, 0.27, 0.38, 0.010);
const DUSK = G([0.006, 0.012, 0.034], [1.30, 1.31, 1.27], [1.14, 1.09, 0.82], 1.16, 0.36, 0.42, 0.002, 1.26);          // blue in the shadows, amber in the light
const DAWN = G([0.008, 0.014, 0.028], [1.28, 1.22, 1.22], [1.14, 1.04, 0.95], 1.16, 0.30, 0.38, 0.010, 1.10);          // pale, soft
const NIGHT = G([0.000, 0.010, 0.040], [1.06, 1.14, 1.34], [1.18, 1.05, 0.99], 1.22, 0.36, 0.48, 0.000, 1.14);
const AUTUMN = G([0.010, 0.006, 0.004], [1.05, 1.00, 0.94], [1.06, 1.00, 0.92], 1.10, 0.22, 0.38, 0.024);
const WINTER = G([0.004, 0.012, 0.024], [0.99, 1.02, 1.05], [0.98, 1.01, 1.05], 0.88, 0.16, 0.36, 0.030);
const SUMMER = G([0.000, 0.010, 0.010], [1.01, 1.03, 0.97], [1.02, 1.02, 0.96], 1.16, 0.24, 0.36, 0.014);
export function gradeFor({ warm, amb, morning, low = 0, autumn, snow, bloom }) {
  let g = mix(DAY, SUMMER, Math.max(0, 1 - bloom - autumn - snow) * 0.8); g = mix(g, AUTUMN, Math.min(1, autumn) * 0.8); g = mix(g, WINTER, Math.min(1, snow) * 0.9);
  g = mix(g, morning ? DAWN : DUSK, Math.min(1, warm) * 0.85); g.film[3] = 1 + ((morning ? DAWN : DUSK).film[3] - 1) * low; return mix(NIGHT, g, amb);
}

// 3 everything, with a true mirror for the water; 2 everything but that; 1 the scene and its surfaces alone; 0 plain colours (gfx.js has the list).
// Left to itself it starts at the top everywhere (on a phone with a smaller picture), and comes down from there where it must. Whatever the level, the first thing given up when a device falls behind is
// sharpness: the picture is drawn a little smaller and sharpened. Only when that is not enough does the level drop. After ten good seconds it tries one step back up.
//
// A computer's screen with small pixels (a Mac's, most of all) is its own case: `screen.dense`. Two of its pixels are as wide as one on an ordinary monitor, so a
// picture drawn at half size there is as sharp as a full one anywhere else, while a full one is four times the work. So on such a screen the steps go deeper
// (down to about one drawn pixel for each pixel of an ordinary monitor), every one of them is used before a level is given up (the mist, the soft shadows and the
// water's mirror are worth more than pixels too small to see), and the start is not the top but the largest size within `screen.start` pixels: a guess made from
// what the chip says of itself (js/chip.js), which this clock corrects. Without `screen` nothing here differs from before.
//
// `work`: where the chip can be asked how long a frame really took it (js/gfx.js times one frame in eight on a Mac), settle is told: { code, chip, done }, in
// milliseconds: the game's own code, the whole frame on the chip, and how long after it was handed over the chip reported it finished. The time between frames only
// says how often the screen was served. It cannot tell a chip that is too slow from frames held back by something else (a window out of sight, a battery saver, a
// busy page), and it cannot see room to spare at all, because a screen never asks for more than its sixty. With the chip's own time:
//   - late frames while the work is light (code and chip each under 9 ms, and finished within 14) are not the picture's doing: nothing is given up for them
//   - the next size up is taken at once when the chip's time, reckoned for that size, still leaves room (under 11 ms)
//   - a chip that is far behind goes straight to the size that should fit (11.5 ms), not there one step at a time
// A frame's cost is reckoned as a quarter that does not change with the size and three quarters that go with the pixels, as "Measure this device" does. A size
// that was taken and at once proved too much is still left alone for a minute, whoever said there was room. Told nothing, the clock is as it was.
// The chip's time is an upper bound, not a price: an Apple chip that has time to spare slows its own clock, and was seen to take 12 ms for a full picture and 13
// for a quarter of one. So "no room by the reckoning" forbids nothing: the next size is then tried the old way, after ten good seconds.
//
// `screen.regain` (a Mac): a level that was given up is tried again. After twenty seconds of frames on time at full size the level above is taken, at a smaller
// size; if it has to be given up again within ten seconds it is left alone for five minutes, then ten, then twenty. Whatever ran the picture down (a slow start, a
// window that was out of sight for a while, a heavy moment) does not leave it down for the rest of the visit.
const KEY = 'kawabe-gfx', NAMES = ['Low', 'Medium', 'High', 'Ultra'], SCALES = [1, 0.88, 0.77, 0.68, 0.6], DENSE = [1, 0.85, 0.72, 0.61, 0.52];
export function createQuality(slow, screen = null) {
  const dense = !!(screen && screen.dense), S = dense ? DENSE : SCALES, deep = dense ? S.length - 1 : 3, back = dense ? 2 : 1;      // deep: the last step before a level is given up; back: where the next level starts
  let want = 'auto', auto = 3, at = slow ? 2 : 0, late = 0, good = 0, bad = 0, tried = 99, rest = 0;
  const top = auto, regain = !!(screen && screen.regain); let calm = 0, barred = 0, bar = 400, trial = 0;      // regain: how long all has been well at full size, how long the level above is left alone, and whether one is on trial
  if (dense && screen.px > 0 && screen.start > 0) { const k = S.findIndex(s => screen.px * s * s <= screen.start); at = k < 0 ? deep - 1 : Math.min(deep - 1, k); if (at > 0) good = 9; }      // (a guess is checked sooner than a finding: after four good seconds, not ten)
  if (screen && screen.ultra) want = 3;      // a computer begins at Ultra (the picture's size still follows the frame clock); a choice made before stands
  try { const v = localStorage.getItem(KEY); if (/^[0-3]$/.test(v || '')) want = +v; else if (v === 'auto') want = 'auto'; } catch {}
  const q = {
    names: NAMES,
    get level() { return want === 'auto' ? auto : want; }, get scale() { return S[at]; }, get steps() { return S; }, dense, get top() { return want === 'auto' ? top : want; },
    get label() { return want === 'auto' ? `Auto (${NAMES[auto]})` : NAMES[want]; }, get floor() { return at === S.length - 1 || (want === 'auto' && auto === 0); },
    // nothing more to give up, or little: the frame loop counts how long a device stays behind in this state before it settles for a steady thirty (js/main.js).
    // On a dense screen that is only once the levels are spent too: there the small steps are the first resort, not a sign of the end
    get stuck() { return S[at] < 0.8 && (!dense || want !== 'auto' || (auto === 0 && at === S.length - 1)); },
    choose(level, scale) { want = level; at = Math.max(0, S.findIndex(s => s <= scale + 0.01)); late = good = 0; rest = 30; try { localStorage.setItem(KEY, String(want)); } catch {} },
    settle(ms, work = null) {
      tried++; if (rest > 0) rest--; if (barred > 0) barred--; if (trial > 0) trial--;
      const known = !!work && work.chip > 0, at0 = at, cost = (k) => work.chip * (0.25 + 0.75 * (S[k] / S[at0]) ** 2), easy = known && work.code < 9, light = easy && work.chip < 9 && !(work.done >= 14);
      if (ms > 20.5 && !light) {
        good = 0; if (++late < 2 && ms < 32) return; late = 0; const failed = tried < 4; if (failed) rest = 90; const last = want === 'auto' && auto > 0 ? deep : S.length - 1;      /* failed: a size just taken proved too much. One step back is where it was well */
        calm = 0; if (at < last) { at++; if (easy && !failed) while (at < last && cost(at) > 11.5) at++; } else if (want === 'auto' && auto > 0) { auto--; at = back; if (trial > 0) { trial = 0; barred = bar; bar = Math.min(1600, bar * 2); } }
      } else {
        late = 0;
        if (at === 0) { if (regain && want === 'auto' && auto < top && ms < 17.9 && !barred && ++calm > 26) { calm = 0; auto++; at = back; trial = 13; good = 0; } return; }      /* (a level given up is tried again: see the head of this file) */
        calm = 0; if (rest) return;
        if (known && easy && cost(at - 1) < 11) good += 4; else if (ms < 17.9) good += dense && ms < 11.5 ? 4 : 1;      /* (room by the chip's own time: at once. Else the old way: ten good seconds, or a frame in under 11.5 ms on a screen that shows more than sixty a second) */
        if (good > 13) { good = 0; at--; tried = 0; }
      }
    },
    crawl(ms) { if (want !== 'auto' || auto === 0) return false; bad = ms > 85 && ms < 4000 ? bad + 1 : Math.max(0, bad - 1); if (bad < 6) return false; bad = 0; auto--; return true; },      // hardly moving at all: do not wait for the average
    // what the start screen shows and sets (js/start.js): Ultra there means the top, left free to ease off where the device falls behind; the others are kept as chosen
    get picked() { return want === 'auto' ? 3 : want; }, pick(k) { want = k === 3 ? (screen && screen.ultra ? 3 : 'auto') : k; if (want === 'auto') auto = 3; late = good = bad = 0; try { localStorage.setItem(KEY, String(want)); } catch {} },
    cycle() { want = want === 'auto' ? 3 : want === 0 ? 'auto' : want - 1; late = good = 0; try { localStorage.setItem(KEY, String(want)); } catch {} return q.label; },
  };
  return q;
}
