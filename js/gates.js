// The gates that stand by themselves, in a tarn, on a moor, in the sea (docs/adr/0097). Each keeps something. Bow twice, clap twice, bow once, and do not hurry it: then it is awake, it gives what it has, and a gate that
// is awake can be walked through to any other that is. The form is the plain one of any wayside shrine, kept small and kept with respect; the gates and what they give are this country's own.
import { WATER_Y } from './geo.js';
const FORM = ['Bow', 'Bow', 'Clap', 'Clap', 'Bow'], LAST = 600;
// what each gives, by the country it stands in (js/regions.js: 0 green, 1 coast, 2 snow, 3 dunes, 4 forest, 5 moor, 6 karst, 7 blossom, 8 ember)
export const POWERS = {
  tide: { name: 'The tide gate', c: '#8fd0ea', kanji: '\u6f6e', gives: 'A fair wind, wherever you point her, and breath to spare under water.' }, peak: { name: 'The peak gate', c: '#dfe9f4', kanji: '\u5cf0', gives: 'The cold lets go of you, and rock is kinder to your hands.' },
  wood: { name: 'The wood gate', c: '#a8d08a', kanji: '\u68ee', gives: 'Those who mean you harm see you later than they should.' }, storm: { name: 'The storm gate', c: '#c9b8ff', kanji: '\u96f7', gives: 'Every blow lands harder, and lightning knows your staff.' },
  wind: { name: 'The wind gate', c: '#f0dca0', kanji: '\u98a8', gives: 'The road is shorter under your feet.' },
};
const BY = ['wood', 'tide', 'peak', 'wind', 'wood', 'storm', 'wind', 'wind', 'storm'];
export function createGates(Q) {
  const { X, H, U, sound } = Q, { R, toast, beyond } = X, G = { busy: null, woken: {}, on: null, t: 0, told: 0 }; let look = 0, at = null, thing = null, beam = null, fx = 0;
  const sea = () => { const v = beyond?.tide?.at; if (!v) return null; const [x, z] = v.at(0, 128); return { key: 'sea', x, z, r: 26, kind: 'tide', yaw: v.yaw, name: 'the gate in the sea', sea: true, y: WATER_Y }; };
  const site = (p) => ({ key: p.key, x: p.x, z: p.z, r: 7.5, kind: BY[p.country] || 'wind', yaw: p.turn * Math.PI / 4, name: p.name || 'a gate in a tarn', y: p.y, land: p });
  // the small gate before a wayside shrine (js/props.js: buildShrine) is one of them
  const small = (p) => { const a = (p.turn || 0) * 0.7854, x = p.x + Math.sin(a) * 3, z = p.z + Math.cos(a) * 3; return { key: 'h' + p.key, x, z, r: 2.1, kind: BY[p.country] || 'wind', yaw: a, name: p.name || 'a wayside shrine', y: X.groundY(x, z), small: true }; };
  G.sea = sea; G.has = (k) => G.on === k && G.t > 0; G.awake = (key) => !!G.woken[key];
  const ready = (g) => g && !(g.sea && !Q.voyage.gateHas()) && (g.sea ? H.aboard ? H.aboard.v < 2.4 : Q.swim.on && !Q.swim.under : true);
  const use = { get label() { return at && !at.sea || Q.voyage.gateHas() ? 'The rite' : 'The gate'; }, icon: 'hand', r: 9, when: () => !!at && !G.busy && !Q.ship.on && Math.hypot(at.x - H.x, at.z - H.z) < at.r && (at.sea ? !!H.aboard || Q.swim.on : true), act: () => begin() };
  function begin() {
    const g = at; if (!g) return; if (g.sea && !Q.voyage.gateHas()) return Q.voyage.silent(); if (!ready(g)) return toast('Bring her to a stop under it first.'); G.busy = { g, i: 0, t: 0.5, label: FORM[0] }; if (!G.told) { G.told = 1; toast('Bow twice, clap twice, bow once. Leave each a breath to end in.'); } H.vx = H.vz = 0; sound.sfx('bellish');
  }
  // true: the press was for the rite
  G.press = (a) => {
    const b = G.busy; if (!b) return false; if (a !== 'a') { G.busy = null; return a === 'jump'; } if (b.t < 0.72) { b.i = 0; b.t = 0; b.label = FORM[0]; sound.sfx('dull'); toast('Slowly. Nobody is waiting. Begin again.'); return true; }
    const k = FORM[b.i]; b.i++; b.t = 0; if (!Q.ship.on) { const w = Math.atan2(b.g.x - H.x, b.g.z - H.z); if (Math.hypot(b.g.x - H.x, b.g.z - H.z) > 1.5) H.yaw = w; } if (H.st === 'free' || H.st === 'pose') Q.pose(k === 'Bow' ? 0.9 : 0.4, k === 'Bow' ? 'bow' : 'receive'); if (k === 'Bow') sound.sfx('swing', 0); else { sound.sfx('knock'); Q.burst(H.x + Math.sin(H.yaw) * 0.5, H.y + 1.25, H.z + Math.cos(H.yaw) * 0.5, 4, [1.6, 1.5, 1.1], 1.2); }
    if (b.i >= FORM.length) { const g = b.g; G.busy = null; Q.after(0.9, () => wake(g)); } else b.label = FORM[b.i]; return true;
  };
  function wake(g) {
    const P = POWERS[g.kind], first = !G.woken[g.key]; G.woken[g.key] = { x: Math.round(g.x), z: Math.round(g.z), k: g.kind, n: g.name, yaw: +g.yaw.toFixed(2), sea: g.sea ? 1 : 0 }; G.on = g.kind; G.t = LAST; sound.sfx(first ? 'awake' : 'chime', 3); give(g.kind);
    const y = g.sea ? WATER_Y : g.y; for (const d of [0, 0.25, 0.5]) Q.fxAdd('ring', { x: g.x, y: y + 0.3, z: g.z, delay: d, life: 1.6, r0: 1, r1: g.sea ? 24 : g.small ? 4 : 9, col: [1.8, 1.5, 0.9], a: 0.55 }); Q.fxAdd('pillar', { x: g.x, y, z: g.z, w: g.sea ? 7 : g.small ? 1.6 : 3, h: g.sea ? 24 : g.small ? 5 : 9, life: 2.2, col: [1.6, 1.4, 1.0], a: 0.28 }); if (first) { Q.path.gain(40); U.card(P.name, P.gives, P.kanji); } else toast(P.gives);
    Q.voyage.woke?.(g, first); X.persist(); const L = Object.entries(G.woken).filter(([k]) => k !== g.key); if (L.length || !first) Q.after(first ? 4.2 : 1.4, () => { if (!U.dlg && !Q.room && H.st !== 'dead' && Math.hypot(H.x - g.x, H.z - g.z) < g.r + 6) through(g, L); });
  }
  function through(g, L) {
    const S = Q.ship.mine, opts = L.sort((a, b) => Math.hypot(a[1].x - H.x, a[1].z - H.z) - Math.hypot(b[1].x - H.x, b[1].z - H.z)).slice(0, 5).map(([k, w]) => ({ label: `${POWERS[w.k].name} \u00b7 ${w.n}`, act: () => go(w, k) })); opts.push({ label: 'The valley', act: () => { const p = Q.story.respawnAt(); pass(() => Q.place(p.x, p.z, p.yaw)); } }, { label: 'Stay here', pri: true, act: () => {} });
    U.say([['', 'Between the posts the air stands like water. Beyond it is somewhere else.']], null, opts); void S; void g;
  }
  const pass = (f) => { U.fade(1); Q.fadeOut = 1.8; sound.sfx('chime', 6); Q.after(0.35, () => { f(); X.cam.tx = H.x; X.cam.tz = H.z; X.persist(); }); };
  function go(w) { pass(() => { if (w.sea) { const v = beyond.tide.at, S = Q.ship.mine; if (S && !S.sinking) { const [x, z] = v.at(0, 142); S.x = x; S.z = z; S.yaw = v.yaw; S.v = 0; S.sail = 0; S.moored = null; S.set = 0; H.aboard = null; const p = S.at(0.6, -2); H.x = p[0]; H.z = p[1]; H.y = S.yAt(...p); H.aboard = S; } else { const [x, z] = v.at(0, 52); Q.place(x, z, v.yaw + Math.PI); } return; } const s = Math.sin(w.yaw), c = Math.cos(w.yaw); for (let r = 0; r < 26; r += 1.5) { const x = w.x + s * (2 + r), z = w.z + c * (2 + r); if (X.groundY(x, z) > WATER_Y - 0.5 && Q.heroStand(x, z, 0.4)) return Q.place(x, z, w.yaw); } Q.place(w.x + s * 6, w.z + c * 6, w.yaw); }); }
  function give(k) { if (k === 'tide') { Q.ship.fair = LAST; } else if (k === 'storm') H.brave = Math.max(H.brave || 0, LAST); else if (k === 'peak') H.chai = Math.max(H.chai || 0, LAST); else if (k === 'wind') H.swift = Math.max(H.swift || 0, LAST); }
  G.step = (dt) => {
    if (!beyond) return; if (G.t > 0 && (G.t -= dt) <= 0) { G.on = null; toast('What the gate gave you is spent.'); } if (Q.room) { G.busy = null; return; }
    if (G.busy) { const b = G.busy; b.t += dt; const [mx, my] = U.move(); if (Math.hypot(mx, my) > 0.35 && b.t > 0.3 || Math.hypot(b.g.x - H.x, b.g.z - H.z) > b.g.r + 5 || H.st === 'dead' || H.st === 'hurt') G.busy = null; }
    if ((look -= dt) <= 0) {
      look = 0.6; let best = null, bd = 40; const s = sea(); if (s) { const d = Math.hypot(s.x - H.x, s.z - H.z); if (d < bd) { bd = d; best = s; } } for (const p of beyond.marksNear(H.x, H.z, 40)) if (p.kind === 'gate') { const d = Math.hypot(p.x - H.x, p.z - H.z); if (d < bd) { bd = d; best = site(p); } } for (const p of beyond.placesNear(H.x, H.z, 24)) if (p.kind === 'shrine') { const g = small(p), d = Math.hypot(g.x - H.x, g.z - H.z); if (d < bd && d < 12) { bd = d; best = g; } } at = best;
      if (beam) { for (const b of beam) { const i = Q.hooks.indexOf(b); if (i >= 0) Q.hooks.splice(i, 1); } beam = null; } if (best && !best.small) { const c = Math.cos(best.yaw), n = Math.sin(best.yaw); beam = (best.sea ? [-5, 0, 5] : [-2.4, 0, 2.4]).map((k) => ({ x: best.x + k * c, z: best.z - k * n, y: best.sea ? WATER_Y + 12.6 : best.y + 6.3 })); Q.hooks.push(...beam); }
      if (!thing) thing = Q.add({ x: 0, z: 0, r: 0, use });
    }
    if (thing) { if (at) { const d = Math.hypot(at.x - H.x, at.z - H.z), k = at.small ? 1 : Math.min(d, 2) / (d || 1); thing.x = H.x + (at.x - H.x) * k; thing.z = H.z + (at.z - H.z) * k; } else thing.x = 1e6; }
    if (at && G.woken[at.key] && (fx -= dt) <= 0) { fx = 0.22; const c = Math.cos(at.yaw), n = Math.sin(at.yaw), w = at.sea ? 8 : at.small ? 1 : 3.6, u = (Math.random() * 2 - 1) * w; Q.fxAdd('puff', { x: at.x + u * c, y: (at.sea ? WATER_Y : at.y) + Math.random() * (at.sea ? 9 : at.small ? 2.2 : 4.5), z: at.z - u * n, vx: 0, vz: 0, vy: 0.35, g: 0, life: 2.6, s: 0.05, col: [1.9, 1.6, 0.9] }); }
  };
  G.draw = () => {};
  G.marks = () => Object.entries(G.woken).filter(([, w]) => Number.isFinite(w.x)).map(([k, w]) => ({ id: 'torii-' + k, kind: 'curio', sort: 'gate', x: w.x, z: w.z, c: POWERS[w.k]?.c || '#f0dca0', always: true, name: POWERS[w.k]?.name || 'A gate', label: 'Gate', note: `Awake. ${POWERS[w.k]?.gives || ''} Keep its rite, and it lets you through to any other that is awake.` }));
  G.brief = () => (G.on ? ` A gate has blessed the wayfarer: ${POWERS[G.on].gives}` : ''); G.save = () => (Object.keys(G.woken).length ? { w: G.woken, on: G.on, t: Math.round(G.t), d: G.told } : undefined);
  G.load = (d) => { G.busy = null; G.woken = {}; G.on = null; G.t = 0; G.told = d?.d | 0; for (const [k, w] of Object.entries(d?.w || {}).slice(0, 60)) if (w && Number.isFinite(w.x) && Number.isFinite(w.z) && POWERS[w.k]) G.woken[String(k).slice(0, 20)] = { x: w.x, z: w.z, k: w.k, n: String(w.n || '').slice(0, 40), yaw: +w.yaw || 0, sea: w.sea ? 1 : 0 }; if (POWERS[d?.on]) { G.on = d.on; G.t = Math.max(0, Math.min(LAST, +d.t || 0)); give(G.on); if (G.on === 'tide') Q.ship.fair = G.t; } };
  void R; return G;
}
