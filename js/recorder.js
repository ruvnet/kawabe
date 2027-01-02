// The speed recorder (docs/adr/0095): five minutes of ordinary play, every frame timed, and afterwards where it was slow, and what was going on there. It is kept on this device as it runs, so that if the
// page dies the last moments before it are still known. Nothing leaves the device: the report can be copied, and pasted wherever its owner likes.
const KEY = 'kawabe-rec', LONG = 300, SLOW = 80;
const mid = (a) => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0), r1 = (v) => Math.round(v * 10) / 10, mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const SAYS = { fight: 'In a fight', town: 'In the city', home: 'In the village', wild: 'Out in the country', rain: 'Rain or storm', snow: 'Snow', night: 'At night', ride: 'On horseback', swim: 'In the water', fly: 'In the air', room: 'Indoors', climb: 'On a cliff', crowd: 'Twelve people or more near', fire: 'Near fire', limp: 'Bodies falling', menu: 'With a page open', boat: 'In the boat' };
const PARTS = { world: 'the village', play: 'the adventure', list: 'laying out the picture', chip: 'handing it to the graphics chip', rest: 'everything else' };

/* o: { now(): what is going on, as { flags: [...], place, x, z, level, size, drawn, people, foes }; toast, chip: () => text } */
export function createRecorder(o) {
  const C = { on: false }; let D = null, sec = null, at = 0, t0 = 0, mark0 = 0, parts = {}, badge = null, box = null, built = '';
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch { /* then it is only in memory */ } };
  C.last = () => { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); return d && Array.isArray(d.s) ? d : null; } catch { return null; } };
  C.note = (what) => { if (C.on) built = what; };      // (something heavy has just been made: named if this frame turns out slow)
  C.mark = (name) => { if (!C.on) return; const t = performance.now(); parts[name] = (parts[name] || 0) + t - mark0; mark0 = t; };
  C.begin = () => { if (C.on) { mark0 = performance.now(); } };
  C.start = () => {
    C.on = true; t0 = at = performance.now(); parts = {}; sec = null; D = { v: 1, when: Date.now(), chip: o.chip(), screen: `${innerWidth}x${innerHeight}@${devicePixelRatio || 1}`, cores: navigator.hardwareConcurrency || 0, s: [], h: [], done: false }; keep();
    badge = badge || Object.assign(document.createElement('button'), { id: 'recbadge', type: 'button' }); badge.setAttribute('aria-label', 'Stop recording speed'); badge.onclick = (e) => { e.stopPropagation(); C.stop(); }; badge.hidden = false; document.body.append(badge); tick(); o.toast('Recording. Play as you like: fight, ride, swim, go to town. Tap the red mark to stop early.');
  };
  const tick = () => { if (badge) { const left = Math.max(0, LONG - (at - t0) / 1000); badge.textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`; } };
  // one frame has been made. gap: since the one before; code: what the game's own code took of it
  C.frame = (now, code) => {
    if (!C.on) return; const gap = now - at; at = now; if (gap > 4000) { mark0 = performance.now(); parts = {}; return; }      // (the page was away)
    const sum = Object.values(parts).reduce((a, b) => a + b, 0); parts.rest = (parts.rest || 0) + Math.max(0, code - sum); const k = Math.floor((now - t0) / 1000);
    if (!sec || sec.k !== k) { if (sec) shut(); sec = { k, g: [], c: 0, p: {} }; } sec.g.push(gap); sec.c += code; for (const q in parts) sec.p[q] = (sec.p[q] || 0) + parts[q];
    if (gap > SLOW && D.h.length < 120 && now - t0 > 1500) { const w = o.now(), top = Object.entries(parts).sort((a, b) => b[1] - a[1])[0]; D.h.push([k, Math.round(gap), Math.round(code), top && top[1] > 4 ? top[0] : '', built, w.flags.join(' '), w.place]); }
    parts = {}; built = ''; if (now - t0 > LONG * 1000) C.stop();
  };
  function shut() { const w = o.now(), n = sec.g.length, worst = Math.max(...sec.g); D.s.push([sec.k, n, Math.round(mean(sec.g)), Math.round(worst), r1(sec.c / n), w.level, w.size, w.flags.join(' '), w.place, Math.round(w.x), Math.round(w.z), w.people, w.foes, Object.entries(sec.p).map(([a, b]) => a[0] + r1(b / n)).join(' '), w.verts || 0, w.mem || 0]); if (D.s.length % 8 === 0) keep(); tick(); }
  C.stop = () => { if (!C.on) return; C.on = false; if (sec) shut(); sec = null; D.done = true; keep(); badge.hidden = true; C.show(D); };

  // ---------------------------------------------------------------- what it comes to
  C.read = (d) => {
    const S = d.s.filter((s) => s[1] > 0), n = S.reduce((a, s) => a + s[1], 0), secs = S.length, fps = secs ? n / secs : 0, by = {}, places = {}, smooth = S.filter((s) => s[1] >= 50).length / Math.max(1, secs), poor = S.filter((s) => s[1] < 28).length / Math.max(1, secs);
    for (const s of S) { for (const f of s[7].split(' ').filter(Boolean)) (by[f] = by[f] || []).push(s); const p = (places[s[8]] = places[s[8]] || []); p.push(s); }
    const why = Object.entries(by).filter(([, L]) => L.length >= 4 && secs - L.length >= 4).map(([f, L]) => { const other = S.filter((s) => !L.includes(s)), a = mean(L.map((s) => s[1])), b = mean(other.map((s) => s[1])); return { f, with: a, without: b, secs: L.length, cost: b - a }; }).filter((w) => w.cost > 2.5).sort((a, b) => b.cost - a.cost);
    const where = Object.entries(places).filter(([, L]) => L.length >= 3).map(([p, L]) => ({ p, fps: mean(L.map((s) => s[1])), secs: L.length, code: mean(L.map((s) => s[4])) })).sort((a, b) => a.fps - b.fps).slice(0, 4);
    const P = {}; for (const s of S) for (const q of s[13].split(' ')) { const v = +q.slice(1) || 0, k = { w: 'world', p: 'play', l: 'list', c: 'chip', r: 'rest' }[q[0]]; if (k) P[k] = (P[k] || 0) + v / secs; }
    const code = mean(S.map((s) => s[4])), frame = fps ? 1000 / fps : 0; return { secs, fps, smooth, poor, code, frame, held: code > frame * 0.7 ? 'code' : 'chip', why, where, parts: P, stalls: d.h, worst: d.h.slice().sort((a, b) => b[1] - a[1]).slice(0, 6), level: mid(S.map((s) => s[5])), size: mid(S.map((s) => s[6])) };
  };
  C.text = (d) => { const r = C.read(d); return ['KAWABE SPEED REPORT 1', `${new Date(d.when).toISOString().slice(0, 16)} ${d.chip} ${d.screen} cores ${d.cores} ${d.done ? '' : 'ENDED EARLY'}`, `${r.secs}s avg ${r1(r.fps)} fps, smooth ${Math.round(r.smooth * 100)}%, poor ${Math.round(r.poor * 100)}%, code ${r1(r.code)}ms of ${r1(r.frame)}ms, level ${r.level} size ${r.size}`, 'parts ' + Object.entries(r.parts).map(([k, v]) => `${k} ${r1(v)}`).join(', '), ...r.why.map((w) => `${w.f}: ${r1(w.with)} against ${r1(w.without)} fps (${w.secs}s)`), ...r.where.map((w) => `at ${w.p}: ${r1(w.fps)} fps, code ${r1(w.code)} (${w.secs}s)`), 'stalls [second, ms, code, part, built, doing, place]', ...d.h.slice().sort((a, b) => b[1] - a[1]).slice(0, 24).map((h) => JSON.stringify(h)), 'seconds [s, frames, avg ms, worst ms, code, level, size, doing, place, x, z, people, foes, parts, verts]', ...d.s.filter((_, i) => i % 3 === 0 || d.s[i][1] < 28).slice(0, 130).map((s) => JSON.stringify(s.slice(0, 15)))].join('\n'); };
  C.show = (d = C.last()) => {
    if (!d) return o.toast('Nothing has been recorded yet.'); const r = C.read(d); box?.remove(); box = document.createElement('section'); box.className = 'glass panel'; box.id = 'recbox'; const add = (tag, text, cls, to = box) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; to.append(e); return e; };
    add('h2', 'How fast it ran'); const line = add('p', r.secs < 5 ? 'That was too short to say anything.' : `${Math.round(r.fps)} frames a second on average over ${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')}. ${r.poor > 0.02 ? `Rough ${Math.round(r.poor * 100)}% of the time.` : 'Never rough for long.'}${d.done ? '' : ' It ended early: the page was closed or stopped.'}`); line.className = 'lead';
    if (r.secs >= 5) {
      const cv = add('canvas'); cv.width = 660; cv.height = 150; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Frames a second over the recording'); const g = cv.getContext('2d'), top = Math.max(60, ...d.s.map((s) => s[1])), Y = (v) => 140 - v / top * 128; g.font = '20px sans-serif'; for (const v of [30, 60]) { g.strokeStyle = 'rgba(70,52,34,.28)'; g.beginPath(); g.moveTo(34, Y(v)); g.lineTo(660, Y(v)); g.stroke(); g.fillStyle = 'rgba(60,44,28,.8)'; g.fillText(String(v), 2, Y(v) + 7); } g.fillStyle = 'rgba(178,58,34,.28)'; for (const h of d.h) g.fillRect(34 + h[0] / Math.max(1, r.secs) * 626, 8, 2, 132); g.strokeStyle = '#3c4f7c'; g.lineWidth = 3; g.beginPath(); d.s.forEach((s, i) => g[i ? 'lineTo' : 'moveTo'](34 + s[0] / Math.max(1, r.secs) * 626, Y(s[1]))); g.stroke(); add('small', 'Blue: frames a second. Red: a stall.');
      const list = (h, L) => { if (!L.length) return; add('h3', h); const u = add('ul'); for (const t of L) add('li', t, '', u); };
      list('What slowed it', r.why.slice(0, 5).map((w) => `${SAYS[w.f] || w.f}: ${Math.round(w.with)} frames a second, against ${Math.round(w.without)} otherwise`)); list('Slowest places', r.where.filter((w) => w.fps < r.fps - 1).slice(0, 3).map((w) => `${w.p}: ${Math.round(w.fps)}`));
      list('Stalls', r.worst.slice(0, 4).map((h) => `${Math.floor(h[0] / 60)}:${String(h[0] % 60).padStart(2, '0')}, a pause of ${(h[1] / 1000).toFixed(2)} s${h[4] ? `, making ${h[4]}` : h[3] && PARTS[h[3]] ? `, on ${PARTS[h[3]]}` : ''}`)); add('p', r.held === 'code' ? 'The processor is what holds it back.' : 'The graphics chip is what holds it back.');
    }
    const row = add('div', null, 'row'), but = (t, f) => { const b = add('button', t, '', row); b.type = 'button'; b.onclick = () => f(b); }; but('Copy the report', async (b) => { const t = C.text(d); try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch { const a = add('textarea'); a.value = t; a.readOnly = true; a.rows = 6; a.select(); b.textContent = 'Select and copy'; } }); but('Record again', () => { box.remove(); box = null; C.start(); }); but('Close', () => { box.remove(); box = null; }); document.body.append(box); add('small', 'Paste the report to whoever looks after the game. It holds times, places in the valley and what this device is; nothing about you.');
  };
  // the last one broke off: say so once
  C.hail = () => { const d = C.last(); if (d && !d.done && d.s.length > 3) { d.done = true; d.cut = true; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* no matter */ } d.done = false; const s = d.s[d.s.length - 1]; o.toast(`The last speed recording broke off after ${d.s.length} seconds, at ${s[8]}. It is in the menu, under Record speed.`); } };
  return C;
}
