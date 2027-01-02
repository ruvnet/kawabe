// Travelling together: other people's wayfarers, seen and met in the valleys they share. (docs/adr/0072)
//   valley    a shared valley is a valley beyond the pass like any other (js/lands.js), whose card is made from a word instead of by chance: the same word gives everybody the same hills, woods,
//             towns and hidden things. Nobody's own Kawabe is touched. The way there is the far road, so what is carried goes along and comes home again
//   others    each is a real body with the look, armour and arm his player chose, moved by the same skeleton. What arrives is where he is and what he is doing; the steps between are worked out here
//   foes      belong to whoever they rose against. The others see them, may strike them, and are struck by them; a blow is sent home to whoever keeps the foe
//   the town  is kept by whoever has been in the valley longest. The rest see it as he has it; what they want built, moved up or lit is asked of him, and done at once
import { createWire, words, num } from './wire.js';
import { createParley } from './parley.js';
import { createPlayer, LAN_L } from './anim.js';
import { createCritter } from './critter.js';
import { LAND, N } from './geo.js';
import { checkLand } from './lands.js';
import { WEAPONS, TEMPERS } from './weapons.js';
import { FORGED, THINGS, piecesOf } from './armory.js';
import { ACTS } from './puppet.js';
import { CRAFTS } from './souls.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r2 = (v) => Math.round(v * 100) / 100, r1 = (v) => Math.round(v * 10) / 10;
const MANY = 11, SLOT = ['head', 'body', 'arms', 'legs', 'hip'], FOE = ['wisp', 'hopper', 'still'], ST = ['idle', 'wind', 'strike', 'rest', 'slip', 'hop', 'toss'];
const A1 = ['heron', 'cedar', 'plum', 'crane', 'maple', 'otter', 'willow', 'fox', 'lotus', 'pine', 'swallow', 'iris', 'badger', 'reed', 'moth', 'bamboo'], A2 = ['ford', 'gate', 'hill', 'moon', 'rain', 'bell', 'mist', 'snow', 'lantern', 'bridge', 'stone', 'river', 'wind', 'well', 'field', 'path'];
export const MEETING = 'meeting-valley';
const tidy = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30), hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) || 7; };
// the card of a shared valley: everything on it follows from the word, so that nothing has to be sent
export const sharedLand = (code) => { const L = checkLand(null, 1, hash(code) % 2147483646 + 1); return { ...L, id: 'V' + code, shared: code }; };

export function createCompany(Q) {
  const { X, H, U, S = X.S, sound } = Q, { R, toast, brain } = X, wire = createWire(), C = { wire, mates: new Map(), host: true, on: false }, t0 = Date.now() - Math.floor(Math.random() * 400), P = C.parley = createParley(Q, C);
  const code = C.code = LAND && LAND.shared ? LAND.shared : null, KIND = X.kinds, kinds = Object.keys(KIND); let sendT = 0, hallT = 0, beat = 0;
  C.name = () => words(Q.look2?.called, 16) || 'Wayfarer'; C.key = () => wire.me || P.D.me; C.place = () => (Q.towns?.here?.()?.name || (LAND ? LAND.name : 'Kawabe'));
  const CRAFT = Object.keys(CRAFTS), key = (m) => (typeof m.by === 'string' && m.by ? m.by : typeof m.presence.u === 'string' && /^d[a-z0-9]{4,12}$/.test(m.presence.u) ? m.presence.u : 'p' + m.peer);

  // ---------------------------------------------------------------- what is said of oneself
  const look = () => { const L = Q.look2.L; return Q.look2.OPT.map(o => (L[o[0]] | 0).toString(36)).join(''); };
  const wearing = () => { const on = Q.gear.outfit()?.on || {}; return SLOT.map(s => (on[s] ? [on[s].set | 0, on[s].hue | 0] : 0)); };
  let foeId = 0; const slain = [], blows = []; let bn = 0;
  const near = (x, z, d) => { for (const m of C.mates.values()) if (!m.room && Math.hypot(m.x - x, m.z - z) < d) return true; return false; };
  function foes() {
    const L = []; for (const e of Q.E) { if (e.dead || e.mirror || !(e.type === 'foe' || FOE.includes(e.type)) || e.hid > 0) continue; const d = Math.hypot(e.x - H.x, e.z - H.z); if (d > 46 || !near(e.x, e.z, 60)) continue; e.nid = e.nid || ++foeId; L.push([d, e]); }
    return L.sort((a, b) => a[0] - b[0]).slice(0, 6).map(([, e]) => [e.nid, e.type === 'foe' ? e.kind : e.type, e.tier | 0 || 1, r1(e.x), r1(e.z), r1(e.yaw % 6.2832), Math.max(1, Math.round(e.hp)), Math.round(e.maxHp || e.hp), Math.max(0, ST.indexOf(e.st)), r1(e.amp || 0), r1(e.scale || 1)]);
  }
  function tellValley() {
    const a = Q.heroNow || {}, w = Q.armSay(), hurry = C.mates.size > 0, o = { u: P.D.me, n: C.name(), t0, k: Math.floor(Date.now() / 2000), p: [r2(H.x), r2(H.y), r2(H.z), r2(((H.ride ? H.ride.yaw : H.yaw) % 6.2832))], a: [a.act || 0, a.u == null ? -1 : r2(a.u), r2(a.amp || 0), (a.lan ? 1 : 0) | (a.wet ? 2 : 0) | (a.hang ? 4 : 0) | (H.ride ? 8 : 0) | (Q.room ? 16 : 0) | (U.paused || U.journalOpen || U.dlg || Q.mode !== 'adv' ? 32 : 0) | (H.st === 'dead' ? 64 : 0), r2(a.twist || 0)], h: [Math.max(0, Math.ceil(H.hp)), H.max], l: look(), g: wearing(), w, s: P.out(false) };
    if (H.ride) { const r = H.ride.rec; o.r = [typeof r?.coat === 'string' ? r.coat : 'bay', r?.build || 'sturdy', r1(H.ride.v || 0)]; } else o.r = null;
    o.j = a.wet ? [r2(Q.swim.prone), r2(Q.swim.pitch), r2(Q.swim.crawl)] : null; if (a.hang) o.i = [Q.air.paint | 0, r2(Q.air.bank || 0)]; else o.i = null;
    // those who walk with him, the ship he is on, and whether he hangs on a rock: seen by the others as well (docs/adr/0101)
    { const L = hurry ? (Q.band?.with?.() || []).filter((m) => m.e && !m.e.out).slice(0, 3) : [], h = H.aboard && H.aboard === Q.ship?.mine ? H.aboard : null, g = Q.grip?.on ? Q.grip.pose() : null; o.e = L.length ? L.map((m) => [CRAFT.indexOf(m.craft), m.dye | 0, m.woman ? 1 : 0, r1(m.e.x), r1(m.e.z), r1(m.e.yaw % 6.2832), r1(m.e.amp || 0), m.lie != null ? 1 : 0]) : null; o.y = h ? [h.kind === 'yunagi' ? 1 : 0, r1(h.x), r1(h.z), r2(h.yaw % 6.2832), r1(h.set), r2(h.roll)] : null; o.z = g ? [r2(g.ph % 6.2832), r1(g.go || 0)] : null; }
    if (hurry) { const f = foes(); o.f = f.length ? f : null; o.d = slain.length ? slain.slice(-6) : null; o.x = blows.length ? blows.slice(-6) : null; } else o.f = o.d = o.x = null;
    if (C.host) { o.c = [S.day | 0, Math.floor(S.min), +X.weather.p.toFixed(4), X.weather.kind]; o.q = null; if (hurry && town.parts.length) { town.at = (town.at + 1) % town.parts.length; o.b = [town.rev, town.at, town.parts.length, town.parts[town.at]]; } else o.b = null; } else { o.c = o.b = null; o.q = asks.length ? asks.slice(-4) : null; }
    wire.say(o);
  }
  const tellHall = () => wire.tell({ u: P.D.me, n: C.name(), k: Math.floor(Date.now() / 5000), v0: code ? [code, LAND.name] : null, s: P.out(true) });

  // ---------------------------------------------------------------- the others
  // a word or a number that means nothing here is taken for the plain thing
  const armOf = (w) => { if (!Array.isArray(w)) return { r: 0 }; const [k, a, b, c] = w; if (k === 'o' && typeof a === 'string' && (Object.hasOwn(FORGED, a) || Object.hasOwn(THINGS, a) || a === 'fists')) return { own: a }; if (k === 'm' && typeof a === 'string' && Object.values(WEAPONS).some(q => q.model === a)) return { model: a, len: num(b, 0.4, 1.6, 1), temper: Object.hasOwn(TEMPERS, c) ? c : null }; return { r: a ? 1 : 0 }; };
  function arrive(p) {
    const m = { peer: p.peer, key: key(p), name: 'Wayfarer', x: num(p.presence.p?.[0], -1e5, 1e5), z: num(p.presence.p?.[2], -1e5, 1e5), y: 0, yaw: 0, hp: 1, max: 1, act: null, u: -1, amp: 0, fl: 0, at: 0, born: 0, obj: R.object(), anim: createPlayer({ idle: 'hero_idle', walk: 'hero_walk', run: 'hero_run' }), say: '', sayT: 0, look: '', L: {}, fit: { on: {}, nohat: false, nocape: false }, foes: new Map(), gone: new Set(), did: new Set(), taken: 0, asked: 0, ph: 0, v: 0, parts: null, rev: '' };
    m.body = C.mates.size < 6 ? X.cast.own('hero') : X.cast.want('hero'); m.own = C.mates.size < 6; m.body.ready?.then(() => { m.paint = true; }); C.mates.set(p.peer, m); return m;
  }
  function depart(m) { C.mates.delete(m.peer); if (m.hull) { Q.ship.drop(m.hull); m.hull = null; } for (const q of m.bodies || []) q.obj.destroy?.(); for (const e of m.foes.values()) { e.dead = true; e.gone = true; } if (m.greeted) { const f = P.person(m.key, m.name); f.last = Date.now(); f.place = C.place(); P.keep(); toast(`${m.name} has gone.`); } m.tag?.remove(); m.obj.destroy?.(); m.horse?.obj.destroy?.(); if (m.own) setTimeout(() => m.body.mesh?.free?.(), 1500); }
  function take(m, p) {                                                     // what he has said of himself, checked
    const d = p.presence, a = Array.isArray(d.a) ? d.a : [], q = Array.isArray(d.p) ? d.p : []; m.name = words(d.n, 16) || 'Wayfarer'; m.t0 = num(d.t0, 0, 9e15, 9e15); m.fresh = p.updatedAt; m.guest = p.guest;
    m.tx = num(q[0], -1e5, 1e5, m.x); m.ty = num(q[1], -200, 600, m.y); m.tz = num(q[2], -1e5, 1e5, m.z); m.tyaw = num(q[3], -7, 7, m.yaw); m.act = typeof a[0] === 'string' && Object.hasOwn(ACTS, a[0]) ? a[0] : null; m.u = num(a[1], -1, 1, -1); m.amp = num(a[2], 0, 1.4, 0); m.fl = num(a[3], 0, 255, 0) | 0; m.twist = num(a[4], -3.2, 3.2, 0); m.hp = num(d.h?.[0], 0, 999, 1); m.max = num(d.h?.[1], 1, 999, 1);
    if (typeof d.l === 'string' && d.l !== m.look) { m.look = d.l; Q.look2.OPT.forEach((o, i) => { const v = parseInt(d.l[i], 36); m.L[o[0]] = v >= 0 && v < o[2].length ? v : o[3] | 0; }); m.paint = true; m.g = ''; }
    const g = JSON.stringify(d.g || 0) + m.look; if (g !== m.g) { m.g = g; const on = {}; if (Array.isArray(d.g)) SLOT.forEach((s, i) => { const v = d.g[i]; if (Array.isArray(v)) on[s] = { set: num(v[0], 1, 7, 1) | 0, hue: num(v[1], 0, 15, 0) | 0 }; }); m.fit = { on: Q.look2.dressAs(m.L, on), nohat: !!on.head || m.L.hat > 0, nocape: !!on.body || m.L.cape > 0 }; }
    const w = JSON.stringify(d.w || 0); if (w !== m.w) { m.w = w; try { m.mesh = Q.mateMesh(armOf(d.w), m); } catch { m.mesh = Q.mateMesh({ r: 0 }, m); } }
    m.pals = (Array.isArray(d.e) ? d.e : []).slice(0, 3).filter((q) => Array.isArray(q) && Math.hypot(num(q[3], -1e5, 1e5, 1e6) - m.tx, num(q[4], -1e5, 1e5, 1e6) - m.tz) < 60).map((q) => ({ craft: CRAFT[num(q[0], 0, CRAFT.length - 1, 0) | 0], dye: num(q[1], 0, 12, 0) | 0, woman: !!q[2], x: num(q[3], -1e5, 1e5, 0), z: num(q[4], -1e5, 1e5, 0), yaw: num(q[5], -7, 7, 0), amp: num(q[6], 0, 1.4, 0), lie: !!q[7] }));
    m.sails = Array.isArray(d.y) && Math.hypot(num(d.y[1], -1e5, 1e5, 1e6) - m.tx, num(d.y[2], -1e5, 1e5, 1e6) - m.tz) < 20 ? { k: d.y[0] ? 'yunagi' : 'kamome', x: num(d.y[1], -1e5, 1e5, 0), z: num(d.y[2], -1e5, 1e5, 0), yaw: num(d.y[3], -7, 7, 0), set: num(d.y[4], 0, 1, 0), roll: num(d.y[5], -0.5, 0.5, 0) } : null; m.clings = Array.isArray(d.z) ? { ph: num(d.z[0], -7, 7, 0), go: num(d.z[1], 0, 1, 0), z: 0.42, dx: 0, dy: 1, range: 1 } : null;
    m.ride = Array.isArray(d.r) ? { coat: typeof d.r[0] === 'string' && Object.hasOwn(Q.stable.COATS, d.r[0]) ? d.r[0] : 'bay', build: Object.hasOwn(Q.stable.BUILDS, d.r[1]) ? d.r[1] : 'sturdy', v: num(d.r[2], 0, 20) } : null; m.air = Array.isArray(d.i) ? [num(d.i[0], 0, 20) | 0, num(d.i[1], -1.5, 1.5)] : null;
    m.wet = m.fl & 2 ? [num(d.j?.[0], 0, 1), num(d.j?.[1], -1.6, 3), num(d.j?.[2] ?? 0, 0, 1)] : null; m.busy = !!(m.fl & 32); m.room = !!(m.fl & 16); P.hear(m, d.s, false); if (!m.busy) mirror(m, d); struck(m, d.x); C.clock = d.c;
  }
  const paint = (m) => { if (!m.paint || !m.own || !m.body.mesh?.own) return; m.paint = false; Q.look2.paintAs(m.body.mesh, m.L); };

  // ---------------------------------------------------------------- foes that rose against somebody else
  function mirror(m, d) {
    const L = Array.isArray(d.f) ? d.f.slice(0, 6) : [], seen = new Set(), dead = Array.isArray(d.d) ? d.d : [];
    for (const f of L) {
      if (!Array.isArray(f)) continue; const id = f[0] | 0; if (!id || m.gone.has(id)) continue; seen.add(id); const x = num(f[3], -1e5, 1e5), z = num(f[4], -1e5, 1e5); let e = m.foes.get(id);
      if (!e) { if (Math.hypot(x - H.x, z - H.z) > 70 || Q.E.length > 26) continue; const kind = typeof f[1] === 'string' ? f[1] : ''; if (FOE.includes(kind)) e = Q.spawn(kind, x, z, { quiet: true, scale: num(f[10], 0.5, 3, 1) }); else if (Object.hasOwn(Q.foes.KINDS, kind)) e = Q.foes.spawn(kind, x, z, { tier: num(f[2], 1, 5, 1) | 0, quiet: true }); else continue;
        e.mirror = m; e.mid = id; e.maxHp = num(f[7], 1, 999, 4); e.hp = num(f[6], 1, 999, 4); e.step = shadow; e.evade = null; e.armor = null; const hurt = e.onHurt; e.onHurt = (q, dmg) => { hurt?.(q, dmg); blows.push([++bn, m.peer, id, Math.max(1, Math.round(dmg))]); if (blows.length > 12) blows.shift(); q.mine = true; }; const end = e.onDead; e.onDead = (q) => { m.foes.delete(id); m.gone.add(id); end?.(q); if (!q.gone) together(m, q); }; m.foes.set(id, e); }
      e.sx = x; e.sz = z; e.syaw = num(f[5], -7, 7); const hp = num(f[6], 1, 999, e.hp); if (hp < e.hp) { e.hp = hp; e.flash = 0.1; } const st = ST[num(f[8], 0, ST.length - 1) | 0]; if (st !== e.st) { e.st = st; e.st_t = 0; e.bit = false; } e.samp = num(f[9], 0, 1.4);
    }
    for (const [id, e] of [...m.foes]) if (!seen.has(id) && !e.dead) { if (dead.includes(id)) { e.hp = 0; Q.kill(e, !(e.mine || Math.hypot(e.x - H.x, e.z - H.z) < 16)); } else { e.lost = (e.lost || 0) + 1; if (e.lost > 6) { e.dead = true; e.gone = true; m.foes.delete(id); } } } else e.lost = 0;
    if (m.gone.size > 60) m.gone = new Set([...m.gone].slice(-30));
  }
  // his foe, seen from here: it goes where he says it goes, and what stands in the way of its blow is hit
  function shadow(e, dt, d) {
    e.amp = e.samp || 0; e.ph = (e.ph || 0) + dt * (6 + e.amp * 5); e.st_t += dt; const k = Math.min(1, dt * 9); e.x += (e.sx - e.x) * k; e.z += (e.sz - e.z) * k; if (Math.hypot(e.sx - e.x, e.sz - e.z) > 9) { e.x = e.sx; e.z = e.sz; } e.y = Q.floorY(e.x, e.z); e.yaw += Q.angDiff(e.syaw, e.yaw) * k; if (e.type === 'hopper') e.air = e.st === 'hop' ? Math.sin(Math.min(1, e.st_t / 0.5) * Math.PI) * 1.1 : 0; if (e.type === 'wisp') e.reach = clamp((e.reach || 0) + (d < 2.6 ? dt * 2.4 : -dt * 3), 0, 1);
    if (H.st === 'dead' || e.bit) return; const at = Math.atan2(H.x - e.x, H.z - e.z); if (e.st === 'strike' && e.st_t > 0.08 && d < (e.K?.reach || 2.4) && Math.abs(Q.angDiff(at, e.yaw)) < 1) { e.bit = true; Q.hurt(e.harm || e.dmg || 1, e.x, e.z); } else if (e.type === 'wisp' && d < 0.9 && !(e.again > Q.t)) { e.again = Q.t + 1.2; Q.hurt(1, e.x, e.z); }
  }
  function struck(m, L) {                                                  // blows of his on foes kept here
    if (!Array.isArray(L)) return; for (const b of L.slice(-6)) { if (!Array.isArray(b) || b[1] !== C.peer || m.did.has(b[0])) continue; m.did.add(b[0]); if (m.did.size > 80) m.did = new Set([...m.did].slice(-40)); const e = Q.E.find(q => q.nid === b[2] && !q.dead && !q.mirror); if (!e || Math.hypot(e.x - m.x, e.z - m.z) > 26) continue; e.helped = m; Q.harm(e, num(b[3], 1, 30, 1), 2.4, m); }
  }
  function together(m, e) { const f = P.person(m.key, m.name); f.felled++; f.last = Date.now(); if (f.felled === 1 || f.felled % 10 === 0) P.note(m.key, `You and ${m.name} laid ${f.felled === 1 ? 'a foe' : f.felled + ' foes'} to rest together in ${C.place()}.`); P.keep(); }
  C.fell = (e) => { if (e.mirror) return; if (e.nid) { slain.push(e.nid); if (slain.length > 10) slain.shift(); } if (e.helped && C.mates.has(e.helped.peer)) together(e.helped, e); };
  // where two stand together only one of them stirs up the country, or everything would rise twice
  C.junior = () => { for (const m of C.mates.values()) if (!m.room && !m.busy && m.t0 < t0 && Math.hypot(m.x - H.x, m.z - H.z) < 45) return true; return false; };

  // ---------------------------------------------------------------- the town, kept by whoever has been here longest
  const town = { rev: '', parts: [], at: 0, t: 0, busy: null }, asks = []; let an = 0, wrote = '';
  const roll = () => X.town.list().map(b => [b.num, kinds.indexOf(b.kind), b.tier, b.done ? 1 : 0, r1(b.x), r1(b.z), b.yawStep].join(',')).join(';');
  function keepTown() { const s = roll(), rev = hash(s).toString(36); if (rev === town.rev) return; town.rev = rev; town.parts = []; for (let i = 0; i < s.length || !i; i += 1100) town.parts.push(s.slice(i, i + 1100)); if (wire.db && s && rev !== wrote) { clearTimeout(town.wt); town.wt = setTimeout(async () => { wrote = rev; await wire.write(`valleys/${code}/town/now`, { s, t: Date.now(), n: C.name(), land: LAND.name }); }, 9000); } }
  const readTown = (s) => (typeof s === 'string' ? s.slice(0, 20000).split(';').slice(0, 170).map(r => r.split(',').map(Number)).filter(r => r.length === 7 && r.every(Number.isFinite) && kinds[r[1]] && r[0] >= 0 && r[0] < 1e6 && r[4] > 0 && r[4] < N && r[5] > 0 && r[5] < N) : []);
  function followTown(want) {                                              // one thing at a time, so that nothing stalls
    const have = new Map(X.town.list().map(b => [b.num, b])), ids = new Set(want.map(r => r[0])); for (const [k, b] of have) if (!ids.has(k)) return X.town.raze(b), true;
    for (const [k, kd, tier, done, x, z, yaw] of want) { const b = have.get(k); if (b && b.kind === kinds[kd] && Math.hypot(b.x - x, b.z - z) < 1.2) { if (b.tier === tier && (!!b.done || !done)) continue; X.town.grow(b, clamp(tier, 1, KIND[b.kind].tiers), !!done); return true; } if (b) { X.town.raze(b); return true; } X.town.raise({ num: k, kind: kinds[kd], tier: clamp(tier, 1, KIND[kinds[kd]].tiers), x, z, yaw: yaw & 7, done: !!done }); return true; } return false;
  }
  X.town.guest = () => !!code && !C.host; X.town.ask = (what, ...rest) => { if (!code || C.host) return false; const h = C.keeper; if (what === 'raze') { toast(`Only ${h ? h.name : 'the one who keeps the valley'} can take a building down here.`); return true; } asks.push([++an, what, ...rest]); if (asks.length > 6) asks.shift(); toast(what === 'up' ? 'Asked for.' : 'The place is marked. It will be raised in a moment.'); sendT = 0; return true; };
  function serve(m, L) { if (!Array.isArray(L)) return; for (const q of L.slice(-4)) { if (!Array.isArray(q) || !((q[0] | 0) > m.asked)) continue; m.asked = q[0] | 0; if (X.town.list().length > 150) continue; if (q[1] === 'new' && typeof q[2] === 'string' && Object.hasOwn(KIND, q[2])) { const b = X.town.fresh(q[2], num(q[3], 2, N - 2, 60), num(q[4], 2, N - 2, 60), num(q[5], 0, 7) | 0); if (b) { toast(`${m.name} is raising ${/^[aeiou]/i.test(q[2]) ? 'an' : 'a'} ${KIND[q[2]].name?.toLowerCase() || q[2]}.`); const f = P.person(m.key, m.name); f.built++; P.note(m.key, `${m.name} raised a ${KIND[q[2]].name?.toLowerCase() || q[2]} in ${LAND.name}.`); } } else if (q[1] === 'up') { const b = X.town.list().find(o => o.num === (q[2] | 0)); if (b && b.done && b.tier < KIND[b.kind].tiers) X.town.grow(b, b.tier + 1, false); } } }
  let was = null, led = false; const rule = (host) => {                                 // taking the valley over, or handing it to somebody who was here before
    if (host === C.host && was !== null) return; C.host = host; if (was === null) was = S.evolve; if (host) { S.evolve = was; S.evolveKeep = null; if (led) { led = false; X.weather.hold('sky', null); } } else { was = S.evolve; led = true; S.evolveKeep = was; S.evolve = false; } X.renderEvo?.(); };
  function follow(h, d) {
    const c = d.c; if (Array.isArray(c) && !h.busy) { const min = num(c[1], 0, 1440), gap = Math.abs(((S.min - min + 720) % 1440 + 1440) % 1440 - 720); S.day = num(c[0], 1, 1e7, S.day) | 0; if (gap > 4) S.min = min; const w = X.weather; if (Number.isFinite(c[2]) && Math.abs(w.p - c[2]) > 0.004) w.p = num(c[2], 0, 0.9999); if (typeof c[3] === 'string' && w.has(c[3]) && w.holdKind !== c[3]) w.hold('sky', c[3]); }
    const b = d.b; if (Array.isArray(b) && typeof b[0] === 'string' && b[2] > 0 && b[2] < 20) { if (h.rev !== b[0] || !h.parts || h.parts.length !== b[2]) { h.rev = b[0]; h.parts = new Array(b[2] | 0).fill(null); town.want = null; town.done = false; } if (h.parts[b[1] | 0] == null && typeof b[3] === 'string') h.parts[b[1] | 0] = b[3].slice(0, 1200); if (!town.want && !town.done && h.parts.every(q => q != null)) { const L = readTown(h.parts.join('')); if (L.length || !X.town.list().length) town.want = L; town.done = true; } }
    if (town.want && !(town.t > Q.t)) { town.t = Q.t + 0.12; if (!followTown(town.want)) { town.want = null; } else town.dirty = true; } if (town.dirty && !town.want) { town.dirty = false; X.town.settle(); }
  }

  // ---------------------------------------------------------------- the frame
  let entered = false; async function enter() { entered = true; if (!code || !(await wire.join(code))) return; C.since = performance.now(); P.recall(code); const kept = await wire.read(`valleys/${code}/town/now`); if (kept && typeof kept.s === 'string' && Number.isFinite(kept.t)) { const L = readTown(kept.s), last = +P.D.alone[code] || 0; if (L.length && kept.t > last && kept.s !== roll()) { town.kept = L; } } }
  C.net = (dt) => {
    if (wire.state !== 'on') return; if (!entered) enter(); beat += dt; const real = performance.now(); C.on = !!wire.valley;
    if (real > hallT) { hallT = real + 1500; tellHall(); for (const p of wire.about()) { const m = { peer: p.peer, key: key(p), name: words(p.presence.n, 16) || 'Wayfarer' }; P.hear(m, p.presence.s, true); } C.onHall?.(); }
    if (!C.on) return; C.peer = wire.valley.peers().find(p => p.sameTab)?.peer || C.peer;
    const L = wire.here().slice(0, MANY), alive = new Set(); let head = null; for (const p of L) { if (Date.now() - p.updatedAt > 25000) continue; alive.add(p.peer); let m = C.mates.get(p.peer); if (!m) m = arrive(p); if (m.last !== p.presence) { m.last = p.presence; take(m, p); } if (Date.now() - p.updatedAt < 9000 && (m.t0 < t0 || m.t0 === t0 && m.peer < C.peer) && (!head || m.t0 < head.t0)) head = m; }
    for (const m of [...C.mates.values()]) if (!alive.has(m.peer)) depart(m);
    if (real - C.since > 2200) { rule(!head); C.keeper = head; if (head) follow(head, head.last); else { if (town.kept) { if (!followTown(town.kept)) { town.kept = null; X.town.settle(); } } else keepTown(); for (const m of C.mates.values()) serve(m, m.last?.q); if (!(town.st > real)) { town.st = real + 20000; P.D.alone[code] = Date.now(); P.keep(); } } }
    if (real > sendT) { sendT = real + (C.mates.size ? 90 : 1500); tellValley(); }
    for (const m of C.mates.values()) if (!m.busy && Math.hypot(m.x - H.x, m.z - H.z) < 40) { const f = P.D.folk[m.key]; if (f) f.min += dt / 60; }
  };
  const step = (m, dt) => {
    const k = Math.min(1, dt * 11), x0 = m.x, z0 = m.z; if (!m.born || Math.hypot(m.tx - m.x, m.tz - m.z) > 14) { m.x = m.tx; m.z = m.tz; m.y = m.ty; m.yaw = m.tyaw; m.born = 1; } else { m.x += (m.tx - m.x) * k; m.z += (m.tz - m.z) * k; m.y += (m.ty - m.y) * k; m.yaw += Q.angDiff(m.tyaw, m.yaw) * k; } m.v = Math.hypot(m.x - x0, m.z - z0) / Math.max(dt, 1e-3); m.ph += dt * (6 + m.v * 1.9); m.sayT = Math.max(0, m.sayT - dt);
    const d = Math.hypot(m.x - H.x, m.z - H.z); m.near = d < 26 && !m.room; if (d < 24 && !m.greeted) { m.greeted = true; P.meet(m); }
    // two bodies do not stand in one place
    if (d < 0.62 && d > 1e-3 && !m.room && !Q.room && !H.ride && !m.ride && H.st !== 'dead' && Math.abs(m.y - H.y) < 1.2) { const q = (0.62 - d) * 0.5; Q.moveBody(H, (H.x - m.x) / d * q, (H.z - m.z) / d * q); }
  };
  // their ship, where they say she is; one may step onto her
  function vessel(m, dt) { const s = m.sails; if (!s || !Q.ship) { if (m.hull) { Q.ship.drop(m.hull); m.hull = null; } return; } if (m.hull && m.hull.kind !== s.k) { Q.ship.drop(m.hull); m.hull = null; } const h = m.hull ||= Q.ship.make(s.k, s.x, s.z, s.yaw, { guest: true, moored: 'safe' }), k = Math.min(1, dt * 6), far = Math.hypot(s.x - h.x, s.z - h.z) > 20; Q.ship.shift(h, far ? s.x : h.x + (s.x - h.x) * k, far ? s.z : h.z + (s.z - h.z) * k, h.yaw + Q.angDiff(s.yaw, h.yaw) * k, h.set + (s.set - h.set) * k, h.roll + (s.roll - h.roll) * k); }
  C.step = (dt) => { for (const m of C.mates.values()) { step(m, dt); vessel(m, dt); } };
  function pals(m, dt, opaque) { const L = m.pals || []; m.bodies = m.bodies || []; L.forEach((q, i) => { const b = m.bodies[i] ||= { x: q.x, z: q.z, yaw: q.yaw, ph: 0, obj: R.object(), anim: createPlayer() }, k = Math.min(1, dt * 8), far = Math.hypot(q.x - b.x, q.z - b.z) > 12; b.x = far ? q.x : b.x + (q.x - b.x) * k; b.z = far ? q.z : b.z + (q.z - b.z) * k; b.yaw += Q.angDiff(q.yaw, b.yaw) * k; b.ph += dt * (q.amp > 0.1 ? 4.6 + q.amp * 5 : 0); const ms = Q.band.figureOf(q.craft, q.dye, q.woman), y = Q.floorY(b.x, b.z), j = b.anim.pose(dt, q.lie ? { act: 'down', u: 1 } : { amp: q.amp, phase: b.ph }); b.obj.set(Q.scaled(X.trs(b.x, y, b.z, b.yaw), Q.FIG, Q.FIG, Q.FIG), null, 0, 4, q.amp, 0, j); opaque.push({ mesh: ms, obj: b.obj, count: ms.count }); }); }
  C.draw = (dt, opaque) => {
    for (const m of C.mates.values()) {
      if (m.room || Q.room || !m.mesh || !m.born) continue; const d = Math.hypot(m.x - X.cam.tx, m.z - X.cam.tz); if (d > 130) continue; paint(m); pals(m, dt, opaque); const L = m.L, wide = [0.94, 1, 1.06, 1.12][L.build] || 1, tall = [0.95, 1, 1.05][L.height] || 1, F = Q.FIG; let mat, y = m.y, swim = null;
      if (m.ride) { const h = m.horse || (m.horse = { x: 0, y: 0, z: 0, yaw: 0, v: 0, cr: createCritter(Math.random() * 90), obj: R.object() }); h.x = m.x; h.z = m.z; h.y = m.y; h.yaw = m.yaw; Q.stable.show(h, { id: 'm' + m.ride.coat, coat: m.ride.coat, build: m.ride.build, cloth: 0 }, false, { v: m.ride.v, act: 'stand' }, opaque, dt); const b = m.body.mesh, hip = b ? b.joints[1] : 0.92; y = m.y + 1.42 - hip * F * 0.94; }
      if (m.wet) { m.prone = (m.prone || 0) + (m.wet[0] - (m.prone || 0)) * Math.min(1, dt * 6); m.pitch = (m.pitch || 0) + (m.wet[1] - (m.pitch || 0)) * Math.min(1, dt * 6); m.stroke = ((m.stroke || 0) + dt * (2.6 + 2.6 * m.prone)) % 6.28318; m.crawl = (m.crawl || 0) + ((m.wet[2] || 0) - (m.crawl || 0)) * Math.min(1, dt * 3); swim = { k: m.prone, ph: m.stroke, c: m.crawl, g: 0 }; mat = Q.swim.bodyAt(m.x, y, m.z, m.yaw, m.pitch, F * wide, F * tall, m.crawl * 0.5 * Math.cos(m.stroke - 4.4)); }
      else mat = Q.scaled(X.trs(m.x, y, m.z, m.yaw), F * wide, F * tall, F * wide);
      const j = m.anim.pose(dt, { act: m.act, u: m.u < 0 ? undefined : m.u, amp: m.ride ? 0 : m.amp, phase: m.ph, ride: !!m.ride, twist: m.ride ? m.twist : 0, hang: m.air ? 1 : 0, climb: m.clings || undefined, swim, fade: 0.08, props: m.fl & 1 && !m.air && !swim ? LAN_L : 0 }); m.obj.set(mat, null, 0, 4, m.amp, 0, j); opaque.push({ mesh: m.mesh, obj: m.obj, count: m.mesh.count }); if (m.air) { m.sail = m.sail || R.object(); Q.air.sail(m.air[0], m.yaw, m.air[1], m.x, m.y, m.z, m.sail, opaque); }
    }
    tags();
  };
  // names over heads, and what is being said
  const box = document.createElement('div'); box.id = 'mates'; box.setAttribute('aria-hidden', 'true'); document.querySelector('#hud').prepend(box);
  function tags() {
    for (const m of [...C.mates.values()]) {
      const t = m.tag || (m.tag = (() => { const e = document.createElement('div'); e.append(document.createElement('p'), document.createElement('b'), document.createElement('i')); box.append(e); return e; })()), hide = m.room || Q.room || Q.mode !== 'adv' || U.journalOpen || U.paused, p = hide ? null : X.project([m.x, m.y + (m.ride ? 3.0 : m.fl & 64 ? 0.9 : 2.1), m.z]);
      if (!p || p[0] < 8 || p[0] > innerWidth - 8 || p[1] < 40 || p[1] > innerHeight - 20) { if (!t.hidden) t.hidden = true; continue; } t.hidden = false; const s = m.sayT > 0 ? m.say : ''; if (t.firstChild.textContent !== s) t.firstChild.textContent = s; t.firstChild.hidden = !s; const n = m.name + (m.busy ? ' \u2026' : ''); if (t.children[1].textContent !== n) t.children[1].textContent = n; t.lastChild.style.setProperty('--hp', (m.hp / m.max).toFixed(2)); t.style.transform = `translate3d(${Math.round(p[0])}px,${Math.round(p[1])}px,0) translate(-50%,-100%)`;
    }
    if (me.t > 0) { me.t -= Q.dt || 0.016; const p = X.project([H.x, H.y + 2.15, H.z]); me.e.hidden = me.t <= 0 || !p; if (p) me.e.style.transform = `translate3d(${Math.round(p[0])}px,${Math.round(p[1])}px,0) translate(-50%,-100%)`; }
  }
  const me = { t: 0, e: document.createElement('div') }; me.e.append(document.createElement('p')); me.e.hidden = true; box.append(me.e); C.spoke = (x) => { me.e.firstChild.textContent = x; me.t = 5 + x.length * 0.06; me.e.hidden = false; };
  C.marks = () => [...C.mates.values()].filter(m => m.born).map(m => ({ id: 'mate' + m.peer, kind: 'menace', x: m.x, z: m.z, c: '#8fd0ff', always: true, label: m.name, name: m.name, note: 'Another wayfarer.' }));

  // ---------------------------------------------------------------- going somewhere together
  C.go = (word) => { const c = tidy(word); if (c.length < 3) return toast('A valley\u2019s word needs three letters or more.'); if (c === code) return toast('You are there already.'); if (Q.room || H.ride || Q.air.aloft || Q.cage || U.dlg || H.st === 'dead') return toast('Stand on open ground first.'); C.panel?.(false); Q.lands.debug.go(sharedLand(c)); };
  C.leave = () => { if (!code) return; if (Q.room || H.ride || Q.air.aloft || Q.cage || U.dlg) return toast('Stand on open ground first.'); C.panel?.(false); Q.lands.debug.go(null); };
  C.fresh = () => `${A1[Math.random() * A1.length | 0]}-${A2[Math.random() * A2.length | 0]}-${10 + (Math.random() * 90 | 0)}`;
  C.walkTo = (peer) => { const m = C.mates.get(peer); if (!m) return; if (Q.room || H.ride || Q.air.aloft || Q.cage || U.dlg) return toast('Stand on open ground first.'); for (const r of [1.6, 2.4, 3.4]) for (let a = 0; a < 6.28; a += 0.7) { const x = m.x + Math.sin(a) * r, z = m.z + Math.cos(a) * r; if (Q.heroStand(x, z)) { C.panel?.(false); U.fade?.(1); Q.fadeOut = 1; Q.place(x, z, Math.atan2(m.x - x, m.z - z)); return; } } toast(`There is no room to stand by ${m.name} just now.`); };
  return C;
}
