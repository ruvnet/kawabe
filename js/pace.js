// How often to draw. A screen that shows 144 or 240 pictures a second asks for that many, and a game that answers every time spends the whole graphics chip on
// pictures nobody can tell apart, and then stumbles. So the screen's own beat is measured, and every second (third, fourth) one is drawn: the most that still makes
// about sixty. Whole beats, so each picture stays up equally long. Where the chip says it has room to spare, every beat is drawn, for as long as that goes well.
//   mode: 0 left to itself, 1 up to about sixty, 2 a steady thirty (js/main.js sees to that), 3 every beat the screen has
export function createPace() {
  const gaps = []; let at = -1, k = 0, n = 1, beat = 16.7, room = 0, barred = 0, drawn = 0, since = 0;
  function decide(mode, work, now) {
    gaps.sort((a, b) => a - b); beat = gaps[Math.floor(gaps.length * 0.12)]; gaps.length = 0; const most = beat > 11.5 ? 1 : Math.max(1, Math.floor(17.4 / beat)), each = drawn > 0 ? (now - since) / drawn : beat; drawn = 0; since = now; if (barred > 0) barred--;
    if (most === 1 || mode === 3) { n = 1; room = 0; return; }
    if (mode !== 0) { n = most; return; }
    if (n === 1) { if (!(room > 0) || each > beat * 1.2) { if (room > 0) barred = 60; room = 0; n = most; } return; }      // (was drawing every beat: did it keep up?)
    n = most; if (!barred && work && work.chip > 0 && work.chip < beat * 0.6 && work.code < beat * 0.4) { if (++room > 3) n = 1; } else room = 0;
  }
  return {
    get beat() { return beat; }, get every() { return n; }, get rate() { return Math.round(1000 / (beat * n)); },
    // called on every beat of the screen: is this one to be drawn?
    due(now, mode = 0, work = null) {
      const g = now - at; at = now; if (g > 2 && g < 60) gaps.push(g); if (gaps.length >= 64) decide(mode, work, now);
      if (++k < n) return false; k = 0; drawn++; return true;
    },
  };
}
