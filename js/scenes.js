// Scenes out of the opening film, to be played (docs/adr/0074): the run over the roofs, the fight in the bamboo, the flight down the lantern street, lantern night, and the top of the keep.
// All of them are in Kagari (js/city.js). Each puts the wayfarer where it begins and the day at its hour; when it is over, or given up, everything is as it was, but he may stay where he is.
import { MB, M } from './geo.js';
import { pics } from './pics.js';
import { GROVE, FAIR, KEEP, TERR, GATE, CANAL, roofAt } from './cityplan.js';
import { keepTop } from './city.js';
const KEY = 'kawabe-scenes', clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const LIST = [
  { id: 'roofs', ja: '屋根走り', name: 'Across the roofs', text: 'Run the roofs of the great street, swing over the canal, and take every light on the way.', min: 1052 },
  { id: 'flight', ja: '灯の道', name: 'Down the lantern street', text: 'Fly from the south gate over the market and up to the castle. Each hoop of light lifts you to the next.', min: 1078 },
  { id: 'bamboo', ja: '竹林の影', name: 'Shadows in the bamboo', text: 'Three waves of masked fighters come out of the mist. Have your weapon ready.', min: 995, wx: 'cloud' },
  { id: 'fair', ja: '灯籠の夜', name: 'Lantern night', text: 'The fair by the drum. Let three lanterns go, and wait for what follows.', min: 1235 },
  { id: 'top', ja: '天守', name: 'The top of the keep', text: 'Stand over the city at dusk. When you have looked long enough, leap.', min: 1088 },
];

export function createScenes(Q) {
  const { X, H, U, sound } = Q, { S, R, toast } = X, C = Q.city, Z = { on: null, LIST }; if (!C?.site) return null;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, best = read(), keep = () => { try { localStorage.setItem(KEY, JSON.stringify(best)); } catch { /* for this visit only */ } };
  let run = null, was = null, lights = [], sky = [], wait = null; const P = C.site.city, at = (x, z) => C.at(x, z), yawOf = (x0, z0, x1, z1) => { const [a, b] = at(x0, z0), [c, d] = at(x1, z1); return Math.atan2(c - a, d - b); };

  // ---------------------------------------------------------------- what is drawn
  const mesh = {}, get = (k, f) => mesh[k] || (mesh[k] = R.mesh(f()));
  const light = () => get('light', () => { const mb = new MB(); mb.sw = -1.2; for (const [r, y0, y1, r1] of [[0.02, -0.24, -0.02, 0.17], [0.17, -0.02, 0.26, 0.01]]) mb.cyl(0, y0, 0, r, r1, y1 - y0, 6, [1.0, 0.62, 0.22]); return mb.finish(); });
  const hoop = () => get('hoop', () => { const mb = new MB(); mb.sw = -1.2; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, b = (i + 1) / 24 * 6.2832; mb.beam([Math.cos(a) * 2.5, Math.sin(a) * 2.5, 0], [Math.cos(b) * 2.5, Math.sin(b) * 2.5, 0], 0.075, 0.075, [0.95, 0.52, 0.16], 5); } return mb.finish(); });
  const paper = () => get('paper', () => { const mb = new MB(); mb.sw = -1; mb.cyl(0, 0, 0, 0.26, 0.36, 0.5, 8, [0.95, 0.60, 0.28]); mb.cyl(0, 0.5, 0, 0.36, 0.20, 0.26, 8, [0.95, 0.60, 0.28]); return mb.finish(); });
  const objs = []; let used = 0; const obj = () => objs[used++] || (objs.push(R.object()), objs[used++ - 1] || objs[objs.length - 1]);
  Z.draw = (opaque) => {
    used = 0; if (Q.room) return; const t = Q.t;
    for (const l of lights) { if (l.got && t - l.got > 0.5) continue; const big = l.r > 1.5, k = l.got ? 1 + (t - l.got) * 1.6 : big && l !== lights.find((q) => !q.got) ? 0.9 : 1 + Math.sin(t * 3.4 + l.x) * 0.05, o = obj(); o.set(Q.scaled(M.trs(l.x, l.y + (big ? 0 : Math.sin(t * 2 + l.z) * 0.12), l.z, big ? l.yaw : t * 1.5), k, k, k), null, 1); opaque.push({ mesh: big ? hoop() : light(), obj: o, count: (big ? hoop() : light()).count, noShadow: true }); }
    for (const l of sky) { const o = obj(); o.set(Q.scaled(M.trs(l.x, l.y, l.z, l.a), l.s, l.s, l.s), null, 1); opaque.push({ mesh: paper(), obj: o, count: paper().count, noShadow: true }); }
  };
  const let_go = (x, y, z, v = 0.55) => { if (sky.length > 90) sky.shift(); sky.push({ x, y, z, v: v * (0.8 + Math.random() * 0.5), a: Math.random() * 6, s: 0.8 + Math.random() * 0.5, p: Math.random() * 6, t: 0 }); };

  // ---------------------------------------------------------------- beginning and ending
  const now = (w, left) => { let n = Z.hudEl; if (!n) { n = Z.hudEl = document.createElement('div'); n.id = 'scenehud'; n.setAttribute('role', 'status'); const b = document.createElement('b'), i = document.createElement('span'), x = document.createElement('button'); x.type = 'button'; x.textContent = 'Leave'; x.addEventListener('click', () => { sound.sfx('ui'); Z.stop(); }); n.append(b, i, x); document.querySelector('#hud').append(n); } n.hidden = w == null; document.body.classList.toggle('scene', w != null); if (w != null) { if (n.firstChild.textContent !== w) n.firstChild.textContent = w; if (n.children[1].textContent !== left) n.children[1].textContent = left; } };
  function hour(s) { was = was || { kind: X.weather.holdKind, now: X.weather.kind, left: X.weather.left }; X.setHour(s.min / 60); X.weather.hold('kind', s.wx || 'clear'); X.weather.settle(); }
  const back = () => { X.setHour(null); if (!was) return; X.weather.hold('kind', was.kind || null); if (!was.kind) X.weather.set(was.now, Math.max(20, was.left)); was = null; };
  const wing = (on) => { const A = Q.air; if (on) { if (!A.own) { Z.lent = true; A.own = 'lent'; A.torn = false; A.paint = 1; } } else if (Z.lent) { Z.lent = false; if (A.own === 'lent') { if (A.aloft) { Z.owe = true; return; } A.own = null; } } };
  Z.start = (id) => {
    const s = LIST.find((q) => q.id === id); if (!s || H.st === 'dead') return; if (Q.duels.on || Q.story.bossBar?.()) return toast('Not in the middle of a fight.');
    if (Q.room) Q.rooms.leave(true); if (H.ride) Q.horse.down(true); Z.stop(true); if (Q.air.aloft) Q.air.mode = null, document.body.classList.remove('aloft'); U.menu(false); Z.panel(false); U.fade(1); Q.fadeOut = 1;
    const [x, z] = at(0, 70); Q.place(x, z, C.turn + Math.PI); wait = { s, t: 0 }; hour(s); now(s.name, 'Making the city ready…');
  };
  // (the city has to stand before anything in it can begin)
  function begin(s) { run = Z.on = { s, t: 0, n: 0, step: 0 }; lights = []; H.hp = H.max; H.st = 'free'; H.hop = false; ACTS[s.id].go(run); Q.fadeOut = 1; sound.sfx('sail'); U.card(s.name, s.ja, 'Scene'); }
  Z.stop = (quiet) => { if (!run && !wait) return; const r = run; run = Z.on = null; wait = null; lights = []; Q.swing = null; if (r) ACTS[r.s.id].end?.(r); wing(false); back(); now(null); if (!quiet) toast('You are still in Kagari. Walk on, or take a road home from the map.'); };
  function won(text, score, label) { const r = run; if (!r) return; const id = r.s.id, first = !best[id], b = best[id]; if (score != null && (!b || score < b.v)) best[id] = { v: score, l: label }; else if (!b) best[id] = { v: 0, l: 'Done' }; keep(); sound.sfx('find'); Q.path.gain(first ? 30 : 8); if (first) { H.mon += 60; sound.sfx('coin'); } const l = best[id].l; Z.stop(true); U.card(text, label ? `${label}${b && l !== label ? `. Best: ${l}` : b && l === label ? '. Your best yet' : ''}` : first ? '60 mon, and a story to tell' : '', 'Kagari'); X.persist(); }
  const secs = (t) => `${t.toFixed(1)} s`;

  // ---------------------------------------------------------------- the scenes themselves
  const roofY = (h, back2 = 0) => h.h1 + h.h2 + h.h3 + 0.15 + h.rise * (1 - Math.abs(back2) / (h.d / 2 + 0.75));
  const ACTS = {
    roofs: {
      go(r) {
        const south = P.houses.filter((h) => h.row === 'west'), north = P.houses.filter((h) => h.row === 'avenue' && h.x < 0), a = south[0], off = 0; r.last = north[north.length - 1];
        const put = (h, k) => { const z = h.z + k * h.w * 0.3, [x, zz] = at(h.x, z); lights.push({ x, z: zz, y: C.y + roofY(h) + 1.15, r: 1.5 }); }; south.forEach((h, i) => { if (i) put(h, i % 2 ? 0 : -0.4); }); north.forEach((h, i) => { if (i) put(h, 0); });
        const e = south[south.length - 1], n0 = north[0]; r.swing = { a: [e.x, e.z - e.w / 2 - 0.1, roofY(e)], b: [n0.x, n0.z + n0.w * 0.15, roofY(n0)], done: false };
        for (const u of [0.28, 0.5, 0.72]) { const q = arc(r.swing, u), [x, z] = at(q[0], q[1]); lights.push({ x, z, y: C.y + q[2] + 0.9, r: 1.9 }); }
        const [x, z] = at(a.x, a.z + a.w * 0.3); Q.place(x, z, yawOf(0, 10, 0, 0)); H.y = C.y + roofY(a) + 0.02; X.cam.yaw = H.yaw - Math.PI; X.cam.ty = H.y + 1; r.low = 0; toast('Run and leap. At the last roof, jump for the rope.');
      },
      step(r, dt) {
        take(r); const [lx, lz] = C.into(H.x, H.z), w = r.swing; now('Across the roofs', `${r.n} of ${lights.length} · ${secs(r.t)}`);
        if (!w.done && Math.abs(lx - w.a[0]) < 4.4 && lz < w.a[1] + 0.9 && lz > w.a[1] - 3.2 && H.y - C.y > w.a[2] - 2.6) { w.done = true; Q.swing = { t: 0, dur: 1.75, at: (u) => { const q = arc(w, u), [x, z] = at(q[0], q[1]); return [x, C.y + q[2], z]; }, yaw: yawOf(0, 10, 0, 0) }; sound.sfx('sail'); }
        if (H.y - C.y < 2 && !Q.swing) { if ((r.low += dt) > 0.7) { const s0 = w.done && lz < CANAL.z ? P.houses.filter((h) => h.row === 'avenue' && h.x < 0) : P.houses.filter((h) => h.row === 'west'), h = s0.reduce((a, q) => (Math.abs(q.z - lz - 2) < Math.abs(a.z - lz - 2) ? q : a)), [x, z] = at(h.x, h.z); H.x = x; H.z = z; H.y = C.y + roofY(h) + 0.02; H.vx = H.vz = 0; H.hop = false; Q.fadeOut = 0.8; r.t += 2; r.low = 0; toast('Back up. Two seconds lost.'); } } else r.low = 0;
        if (w.done && !Q.swing && lz < r.last.z + 0.6 && H.y - C.y > 3) won('Across the roofs', r.t + (lights.length - r.n) * 2, `${secs(r.t)}, ${r.n} of ${lights.length} lights`);
      },
    },
    flight: {
      go(r) {
        wing(true); const L = [[0, 74, 12.5], [0, 62, 11.2], [1.4, 48, 10.2], [-1.4, 34, 9.8], [0, 20, 9.4], [0, 6, 9.2], [0, -8, 9.8], [0, -21, 13], [0, -33, 18], [13, -44, 23.5], [21, -60, 28], [10, -78, 32.5], [-9, -79, 36], [-17, -64, 39.5]];
        L.forEach(([x, z, y], i) => { const n = L[Math.min(L.length - 1, i + 1)], p = L[Math.max(0, i - 1)], [wx, wz] = at(x, z); lights.push({ x: wx, z: wz, y: C.y + y, r: 2.9, yaw: yawOf(p[0], p[1], n[0], n[1]) }); });
        const [x, z] = at(0, GATE + 7); Q.place(x, z, yawOf(0, 10, 0, 0)); H.y = C.y + 15; X.cam.yaw = H.yaw - Math.PI; const A = Q.air; A.launch?.(9.5, 1.5); toast('Steer with the stick. Go through the hoops.');
      },
      step(r, dt) {
        const A = Q.air; take(r); const l = lights.find((q) => !q.got);
        // the wind of the lamps carries him up or down to the next hoop; left and right are his own affair. One that he has flown past is gone
        if (l && A.aloft) { const dx = H.x - l.x, dz = H.z - l.z, far = Math.hypot(dx, dz), want = clamp((l.y - 1.6 - H.y) / Math.max(0.3, far / Math.max(8, A.v)), -7, 11); A.vy += (want - A.vy) * Math.min(1, dt * 9); A.v += (Math.max(A.v, 10) - A.v) * Math.min(1, dt * 2); if (dx * Math.sin(l.yaw) + dz * Math.cos(l.yaw) > 2.4 && far < 16) l.got = -9; }
        now('Down the lantern street', `${r.n} of ${lights.length} hoops · ${secs(r.t)}`);
        if (lights.every((l) => l.got)) { if (!r.top) { r.top = r.t; r.score = r.n; A.vy = Math.max(A.vy, 2); toast('The roof of the keep is under you. Come down on it if you can.'); } }
        if (!A.aloft && r.t > 1.2) { const up = H.y - C.y > TERR.h + 20; if (up) won('On the roof of the world', lights.length - r.n, `${r.n} of ${lights.length} hoops, and the keep`); else if (r.top || r.n > 4) won('Down the lantern street', lights.length - r.n + 1, `${r.n} of ${lights.length} hoops`); else { Z.stop(true); toast('Down too soon. Scenes are in the menu: try again from there.'); } }
      },
    },
    bamboo: {
      go(r) { const [x, z] = at(GROVE.x + 6, GROVE.z); Q.place(x, z, yawOf(10, 0, 0, 0)); X.cam.yaw = H.yaw - Math.PI; r.wave = 0; r.gap = 1.6; r.foes = []; },
      step(r, dt) {
        if (Math.random() < dt * 9) { const a = Math.random() * 6.28, q = Math.random() * 9; Q.fxAdd('puff', { x: H.x + Math.cos(a) * q, y: H.y + 4 + Math.random() * 3, z: H.z + Math.sin(a) * q, vx: 0.5, vz: 0.2, vy: -0.9, g: 0, life: 4.5, s: 0.05, col: [0.62, 0.72, 0.30] }); }
        const left = r.foes.filter((e) => !e.dead).length; now('Shadows in the bamboo', r.wave ? `Wave ${r.wave} of 3 · ${left} left` : 'Somebody is there');
        if (left) return; if (r.wave === 3) { if ((r.gap -= dt) < 0) won('The bamboo is quiet', r.t, secs(r.t)); return; } if ((r.gap -= dt) > 0) return;
        r.wave++; r.gap = 2.2; const lv = clamp(1 + Math.floor(Q.path.lv / 7), 1, 4), K = [['shade', 'shade'], ['shade', 'spear', 'shade'], ['shade', 'blade', 'spear', 'shade']][r.wave - 1]; r.foes = K.map((k, i) => { const a = i / K.length * 6.2832 + r.wave, [x, z] = at(GROVE.x + Math.cos(a) * 8.4, GROVE.z + Math.sin(a) * 6.6), e = Q.foes.spawn(k, x, z, { tier: lv, aggro: 40, quiet: true, amb: false }); Q.burst(x, C.y + 0.8, z, 10, [0.30, 0.34, 0.30], 2.4); return e; }); sound.sfx('drums');
      },
      end(r) { for (const e of r.foes || []) if (!e.dead) { e.dead = e.gone = true; } },
    },
    fair: {
      go(r) { const [x, z] = at(FAIR.x + 2, FAIR.z + 10.4); Q.place(x, z, yawOf(0, 10, 0, 0)); X.cam.yaw = H.yaw - Math.PI; r.sent = 0; r.beat = 1; for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, q = 6 + Math.random() * 40, [lx, lz] = at(FAIR.x + Math.cos(a) * q, FAIR.z + Math.sin(a) * q); let_go(lx, C.y + 4 + Math.random() * 26, lz); }
        const [tx, tz] = at(FAIR.x + 6, FAIR.z + 6.6); r.use = Q.add({ x: tx, z: tz, y: C.y, alive: true, r: 0, use: { label: 'Light', icon: 'lantern', r: 9, act: () => { if (!run || r.sent >= 3 || r.hold > Q.t) return; r.hold = Q.t + 1.4; r.sent++; Q.pose?.(1.1); sound.sfx('chime', 3 + r.sent * 2); let_go(H.x + Math.sin(H.yaw) * 0.6, H.y + 1.5, H.z + Math.cos(H.yaw) * 0.6, 0.8); toast(['One for whoever lit the first fire here.', 'One for the road.', 'And one you do not have to explain.'][r.sent - 1]); if (r.sent === 3) { r.fin = 0; r.use.gone = true; } } } }); },
      step(r, dt) {
        now('Lantern night', r.fin == null ? `${3 - r.sent} lantern${r.sent === 2 ? '' : 's'} to let go` : 'Look up');
        if ((r.beat -= dt) < 0) { r.beat = 2.1; sound.sfx('drums'); } if (Math.random() < dt * (r.fin == null ? 0.6 : 5)) { const a = Math.random() * 6.28, q = 5 + Math.random() * 34, [x, z] = at(FAIR.x + Math.cos(a) * q, FAIR.z + Math.sin(a) * q); let_go(x, C.y + 1.5, z); }
        if (r.fin == null) return; const f0 = r.fin; r.fin += dt; if (Math.floor(f0 / 0.62) !== Math.floor(r.fin / 0.62) && r.fin < 14) { const x = -60 + Math.random() * 70, [wx, wz] = at(x, -48 - Math.random() * 40), y = C.y + 30 + Math.random() * 18; flower(wx, y, wz); } if (r.fin > 15.5) won('Lantern night', null, '');
      },
      end(r) { if (r.use) r.use.gone = true; },
    },
    top: {
      go(r) { wing(true); const [x, z] = at(KEEP.x, KEEP.z); Q.place(x, z, yawOf(0, 0, 0, 10)); H.y = C.y + TERR.h + keepTop + 0.26; X.cam.yaw = H.yaw - Math.PI; X.cam.ty = H.y + 1; for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, q = 14 + Math.random() * 60, [lx, lz] = at(Math.cos(a) * q, KEEP.z + Math.sin(a) * q); let_go(lx, C.y + 10 + Math.random() * 36, lz); } },
      step(r) { now('The top of the keep', Q.air.aloft ? 'Fly where you like' : 'Jump, and fly'); if (!Q.air.aloft && H.hop && H.hopT > 0.28) Q.air.launch(8.5, 2.5); if (Q.air.aloft) r.flew = true; if (r.flew && !Q.air.aloft) won('Over the city', null, ''); else if (!Q.air.aloft && H.y - C.y < TERR.h + 12 && r.t > 2) { if (!r.fell) { r.fell = true; won('Down from the keep', null, ''); } } },
    },
  };
  // the line of the swing: down off the last roof, low over the water, and up to the first roof on the other side
  const arc = (w, u) => { const k = (1 - Math.cos(u * Math.PI)) / 2; return [w.a[0] + (w.b[0] - w.a[0]) * k, w.a[1] + (w.b[1] - w.a[1]) * k, w.a[2] + (w.b[2] - w.a[2]) * k - 3.2 * Math.sin(k * Math.PI)]; };
  function take(r, then) { for (const l of lights) if (!l.got && Math.hypot(l.x - H.x, l.y - H.y - (l.r > 2.5 ? 1.6 : 1.0), l.z - H.z) < l.r) { l.got = Q.t; r.n++; sound.sfx('chime', r.n % 10); Q.burst(l.x, l.y, l.z, 10, [1.9, 1.1, 0.35], 3); then?.(l); } }
  const HUES = [[2.6, 1.2, 0.35], [2.4, 0.5, 0.4], [1.0, 1.9, 2.6], [2.5, 2.0, 0.9], [1.9, 0.8, 2.3]];
  function flower(x, y, z) { const c = HUES[Math.floor(Math.random() * HUES.length)]; sound.sfx('dull'); if (X.level() > 1) { for (const [n, v] of [[60, 11], [60, 7.5], [40, 4]]) R.emit({ x, y, z, n, speed: v, col: c, size: 2.6 }); } else for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, e = Math.acos(2 * Math.random() - 1), v = 6.5; Q.fxAdd('puff', { x, y, z, vx: Math.cos(a) * Math.sin(e) * v, vz: Math.sin(a) * Math.sin(e) * v, vy: Math.cos(e) * v + 1, g: 3.4, life: 1.7, s: 0.3, col: c }); } }

  Z.step = (dt) => {
    for (const l of sky) { l.t += dt; l.y += l.v * dt; l.x += (Math.sin(l.t * 0.5 + l.p) * 0.22 + 0.16) * dt; l.z += Math.cos(l.t * 0.4 + l.p) * 0.2 * dt; } if (sky.length && sky[0].y > C.y + 75) sky.shift(); if (sky.length && !C.near(H.x, H.z, 120)) sky = [];
    if (!run && !wait && !Z.owe && Q.air.own === 'lent') Q.air.own = null;      // (a borrowed wing goes back)
    if (Z.owe && !Q.air.aloft) { Z.owe = false; if (Q.air.own === 'lent') Q.air.own = null; }
    if (wait) { wait.t += dt; Q.fadeOut = 1; U.fade(1); if (C.ready() && wait.t > 0.5 || wait.t > 14) { const s = wait.s; wait = null; begin(s); } return; }
    if (Q.swing) { const w = Q.swing; w.t += dt; const u = Math.min(1, w.t / w.dur), [x, y, z] = w.at(u); H.x = x; H.y = y; H.z = z; H.yaw = w.yaw; H.vx = H.vz = 0; H.hop = true; H.vy = 0; H.hopT = 0.3; H.high = 2; if (u >= 1) { Q.swing = null; H.hop = true; H.vy = 2.2; H.vx = Math.sin(w.yaw) * 6; H.vz = Math.cos(w.yaw) * 6; } }
    if (Q.fadeOut > 0 && (Q.air.aloft || Q.swing)) { Q.fadeOut = Math.max(0, Q.fadeOut - dt * 1.5); U.fade(Q.fadeOut); }      // (on his feet the dark lifts by itself: js/quest.js)
    if (!run) return; run.t += dt; if (H.st === 'dead') { Z.stop(true); return; } if (!C.near(H.x, H.z, 60)) { Z.stop(true); toast('You have left Kagari, and the scene with it.'); return; } ACTS[run.s.id].step(run, dt);
  };
  Z.marks = () => (run && run.s.id === 'flight' ? lights.filter((l) => !l.got).slice(0, 1) : []);

  // ---------------------------------------------------------------- the page they are chosen from
  let page = null; Z.panel = (on) => {
    if (!page) { page = document.createElement('aside'); page.className = 'glass panel'; page.id = 'scenes'; page.setAttribute('aria-label', 'Scenes'); page.innerHTML = '<h2><span class="ttl">Scenes<span class="jp" lang="ja">名場面</span></span><i class="sprig" aria-hidden="true"></i><button class="ib" data-x="1" aria-label="Close scenes"><svg class="i"><use href="#i-no"/></svg></button></h2><p class="lead">Moments from the opening film, to be played in Kagari, the city of lanterns. Each takes you straight there.</p><ul></ul>'; page.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b) { sound.sfx('ui'); Z.start(b.dataset.s); } else if (e.target.closest('[data-walk]')) { sound.sfx('ui'); Z.visit(); } else if (e.target.closest('[data-x]')) { sound.sfx('ui'); Z.panel(false); } }); document.querySelector('#hud').append(page); }
    page.hidden = !on; Z.open = !!on; if (!on) return; U.release?.(); page.querySelector('ul').innerHTML = `<li><button type="button" data-walk="1"><img data-pic="scene-city" alt=""><span><b>Walk the city<i lang="ja">篝</i></b><small>No task and no clock. Streets, shops, the canal, the temple and the castle.</small></span></button></li>` + LIST.map((s) => `<li><button type="button" data-s="${s.id}"><img data-pic="scene-${s.id}" alt=""><span><b>${s.name}<i lang="ja">${s.ja}</i></b><small>${s.text}</small>${best[s.id] ? `<em>${best[s.id].l}</em>` : ''}</span></button></li>`).join(''); pics(page); page.scrollTop = 0;
  };
  Z.visit = () => { if (Q.room) Q.rooms.leave(true); if (H.ride) Q.horse.down(true); Z.stop(true); Z.panel(false); U.menu(false); const [x, z] = at(0, 84); Q.place(x, z, C.turn + Math.PI); X.cam.yaw = C.turn; Q.fadeOut = 1; if (S.min > 330 && S.min < 1085) S.min = 1085; U.card('Kagari', 'watch fire', 'The city of lanterns'); };
  return Z;
}
