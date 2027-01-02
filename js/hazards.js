// What the weather does to those who are out in it (docs/adr/0019): umbrellas and shelter for the village, lightning that can be seen coming, cold that a fire or a roof takes off,
// fog that hides the wayfarer from what hunts him, and the season's own small greetings. The weather itself is js/weather.js.
import { MB, heightAt } from './geo.js';

const TURN = { Spring: ['Spring comes to the valley.', 'The ice lets go. Something green is already under it.'], Summer: ['Summer comes to the valley.', 'The days grow long. Storms build over the hills.'], Autumn: ['Autumn comes to the valley.', 'The maples turn. The wind has leaves in it.'], Winter: ['Winter comes to the valley.', 'The first cold. Deep snow and a frozen river may follow.'] };
const NEWS = { storm: 'Thunder. If the ground glows blue, get off it.', blizzard: 'A blizzard. A roof, a lantern or a fire keeps the cold off.', fog: 'Fog comes down. You are harder to see in it.' };
const PAPER = [[0.74, 0.20, 0.15], [0.24, 0.34, 0.56], [0.90, 0.82, 0.62], [0.36, 0.48, 0.32]];

function buildBrolly(col) {                                              // oiled paper on bamboo ribs, its grip at the origin
  const mb = new MB(), n = 14, R = 0.60, y0 = 0.74, y1 = 0.97, dark = col.map(v => v * 0.72), at = (k, r, y) => [Math.cos(k / n * 6.2832) * r, y, Math.sin(k / n * 6.2832) * r];
  for (let k = 0; k < n; k++) for (const [r0, r1, h0, h1, c] of [[0.0, 0.40, y1, y0 + 0.10, col], [0.40, 0.52, y0 + 0.10, y0 + 0.035, [0.93, 0.90, 0.80]], [0.52, R, y0 + 0.035, y0, col]]) {
    const a = at(k, r0, h0), b = at(k + 1, r0, h0), d = at(k, r1, h1), e = at(k + 1, r1, h1), m = (k + 0.5) / n * 6.2832, up = [Math.cos(m) * 0.38, 0.92, Math.sin(m) * 0.38], dn = up.map(v => -v), low = 0.006;
    for (const [p, q, s] of [[a, e, d], [a, b, e]]) { mb.raw(p, up, c); mb.raw(q, up, c); mb.raw(s, up, c); } for (const [p, q, s] of [[a, d, e], [a, e, b]]) for (const v of [p, q, s]) mb.raw([v[0], v[1] - low, v[2]], dn, dark);
  }
  mb.limb([0, -0.10, 0], [0, y1 + 0.05, 0], 0.012, 0.012, [0.50, 0.36, 0.20], 6); return mb.finish();
}
function buildBolt(seed) {                                               // a crooked line of light, about twenty metres of it, with two branches
  const mb = new MB(); let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; mb.sw = -1.25; const run = (p, y1, w, lean) => { while (p[1] < y1) { const q = [p[0] + (rnd() - 0.5) * 1.5 + lean, p[1] + 0.8 + rnd() * 1.2, p[2] + (rnd() - 0.5) * 1.5]; mb.limb(p, q, w, w, [1.5, 1.7, 2.1], 5); p = q; if (lean === 0 && rnd() < 0.2) run(p.slice(), p[1] + 3.5, w * 0.45, rnd() < 0.5 ? 0.8 : -0.8); } }; run([0, 0, 0], 24, 0.07, 0); return mb.finish();
}

export function createHazards(Q, weather) {
  const { X, H, U, sound } = Q, { R, S, toast } = X, n = weather.now, T = { chill: 0, struck: 0, bolt: null }; let shown = null, news = null, gap = 6, chillT = 0;
  const brolly = PAPER.map(c => R.mesh(buildBrolly(c))), objs = [], bolts = [11, 47, 83].map(k => R.mesh(buildBolt(k))), objBolt = R.object();
  const adv = () => Q.mode === 'adv' && !U.paused, homes = () => S.buildings.some(b => b.done && Math.hypot(b.x - H.x, b.z - H.z) < 5.5);
  // ---- the village: who goes in, and who puts a paper roof up
  const child = (v) => X.ageOf(v) < 14, out = (v) => !(v.fall || v.flee || v.stag > 0 || v.hold > 0);
  T.shelter = (v) => {                                                   // true: this person is seeing to it, and has nothing else to do now (main.js, stepVillagers)
    if (v.inn) { if (n.rough < 0.25 || v.flee || v.fall) { v.inn = false; v.wait = Math.random() * 3; return false; } return true; }
    if (n.rough > 0.45 && !v.dash && out(v) && !X.civic.Z.jail[v.id]) { const b = S.buildings.find(b => b.id === v.home && b.done); if (b) { v.dash = true; v.path = null; v.wait = 0; v.goal = { x: b.fit.ent.x, z: b.fit.ent.z }; } } else if (n.rough < 0.25) v.dash = false;
    return false;
  };
  T.home = (v) => { if (v.dash && n.rough > 0.25) { v.inn = true; v.dash = false; v.chat = null; return true; } return false; };
  T.brolly = (v) => (n.rain > 0.14 || (n.snow > 0.4)) && out(v) && !child(v) && v.role !== 'farmer' && [...v.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 4 > 0;
  T.open = [];                                                            // [x, y, z, yaw, scale, which]: filled by main.js as it draws the people
  T.drawBrollies = (opaque) => { T.open.forEach(([x, y, z, yaw, sc, k], i) => { const o = objs[i] || (objs[i] = R.object()), c = Math.cos(yaw) * sc, s = Math.sin(yaw) * sc, lean = Math.min(0.30, n.wind * 0.10); o.set([c, 0, -s, 0, s * lean, sc, c * lean, 0, s, 0, c, 0, x, y, z, 1], null); opaque.push({ mesh: brolly[k % brolly.length], obj: o, count: brolly[0].count }); }); T.open.length = 0; };
  // ---- lightning: far off it only lights the sky; now and then it means a place near the wayfarer, and says so first
  const thunder = (d) => Q.after(0.15 + d * 0.012, () => sound.sfx('thunder', d));
  function strike(x, z) {
    const y = Q.floorY(x, z); for (const d of [0, 0.4, 0.8]) Q.fxAdd('ring', { x, y: y + 0.08, z, delay: d, life: 0.6, r0: 2.6, r1: 0.4, col: [0.7, 1.3, 2.4], a: 0.9 }); Q.fxAdd('disc', { x, y: y + 0.06, z, life: 1.35, r0: 1.9, r1: 1.9, col: [0.4, 0.9, 2.0], a: 0.30 }); sound.sfx('spark');
    Q.after(1.3, () => { if (near3(x, z)) { x = H.x; z = H.z; } bolt(x, z, 5, false); });
  }
  const near3 = (x, z) => Q.storm?.drawing() && Math.hypot(H.x - x, H.z - z) < 4;      // (a staff held up draws it the last few paces)
  // down it comes. mine: called by the wayfarer himself, so it spares him
  function bolt(x, z, dmg, mine) {
    const near = !Q.room && Math.hypot(H.x - x, H.z - z) < 1.9, up = near && !mine && Q.storm?.raise, tip = up ? Q.storm.ends()?.sort((a, b) => b[1] - a[1])[0] : null, y = tip ? tip[1] : Q.floorY(x, z); if (tip) { x = tip[0]; z = tip[2]; }
    T.bolt = { x, y, z, t: 0.26, k: (Math.random() * bolts.length) | 0, yaw: Math.random() * 6 }; n.flash = 1; T.struck++; Q.shake = Math.max(Q.shake, 0.45); sound.sfx('thunder', 0); Q.burst(x, y + 0.3, z, 16, [1.4, 1.8, 2.6], 6);
    if (!mine && !Q.storm?.take(up ? H.x : x, up ? H.z : z) && near) { Q.cause = 'bolt'; Q.hurt(2, x, z, 7); Q.cause = null; }
    for (const e of Q.E) if (!e.dead && Math.hypot(e.x - x, e.z - z) < 2.6 + (e.rad || 0)) { e.stun = Math.max(e.stun || 0, 1.6); Q.harm(e, dmg, 6, { x, z }); if (mine) Q.storm.gain(0.6); }
  }
  T.bolt2 = bolt; T.strike = (x, z) => strike(x, z);
  function storm(dt) {
    { const d = !!Q.storm?.drawing(); if (d && !T.drawn && gap > 1.4 && Q.t - (T.drawnAt ?? -9) > 6) { gap = 1.4; T.drawnAt = Q.t; } T.drawn = d; }      // (a staff newly raised has not long to wait)
    if (n.storm < 0.5 || (gap -= dt) > 0) return; const drawn = Q.storm?.drawing(); gap = drawn ? 4.6 + Math.random() * 2.6 : 3.5 + Math.random() * 6; if (drawn && adv() && !Q.room) return strike(H.x, H.z); const near = adv() && !Q.room && !U.dlg && Q.cut <= 0 && !Q.story.safe(H.x, H.z) && Math.random() < 0.55;
    if (!near) { const d = 20 + Math.random() * 90; n.flash = Math.max(n.flash, 1 - d * 0.007); Q.after(0.12, () => { n.flash = Math.max(n.flash, 0.5 - d * 0.003); }); return thunder(d); }
    const foes = Q.E.filter(e => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 12), e = foes.length && Math.random() < 0.6 ? foes[(Math.random() * foes.length) | 0] : null, a = Math.random() * 6.28, r = 1 + Math.random() * 5; let x = e ? e.x : H.x + H.vx * 0.9 + Math.cos(a) * r, z = e ? e.z : H.z + H.vz * 0.9 + Math.sin(a) * r;
    if (S.villagers.some(v => !v.inn && Math.hypot(v.x - x, v.z - z) < 4) || S.buildings.some(b => Math.hypot(b.x - x, b.z - z) < 4.5)) return; strike(x, z);      // never on a neighbour or a roof
  }
  // ---- cold: in a blizzard, away from every fire, it creeps up; it bites, but it never kills
  T.warm = () => !!Q.room || homes() || H.lit > 0 || Q.sites.safe(H.x, H.z) || Q.story.safe(H.x, H.z) || H.chai > 0 || !!H.ginger || Q.gear.trait('warm') || Q.air.byFire();
  function cold(dt) {
    H.chai = Math.max(0, (H.chai || 0) - dt); const high = Q.air.frost(), bite = ((n.snow > 0.55 && n.rough > 0.4) || high > 0.05) && !T.warm(); T.chill = Math.max(0, Math.min(1, T.chill + dt * (bite ? (high > 0.05 ? 0.012 + 0.022 * high : 1 / 38) : -1 / 6)));      // (high up it is winter all the year)
    if (T.chill >= 1 && (chillT -= dt) <= 0 && !U.dlg) { chillT = 11; if (H.hp > 2) { H.hp -= 1; sound.sfx('hurt'); } toast(Q.air.high ? 'The cold bites. Light the hearth, drink something hot, or go down.' : Q.air.aloft ? 'The cold bites. It is warmer lower down.' : 'The cold bites. Get under a roof, by a lamp, or flare your lantern.'); }
  }
  T.step = (dt) => {
    storm(dt); if (T.bolt && (T.bolt.t -= dt) <= 0) T.bolt = null; if (!adv()) return; cold(dt);
    if (shown !== weather.season) { const first = shown === null; shown = weather.season; if (!first && !weather.glide && !U.dlg && !Q.room) toast(TURN[shown][Math.random() < 0.5 ? 0 : 1]); }
    if (news !== weather.kind) { const was = news; news = weather.kind; if (was !== null && NEWS[news] && !U.dlg && !Q.room) toast(NEWS[news]); }
    U.weather(weather.info.icon, weather.season, `${weather.season}. ${weather.info.name}. Next: ${weather.KINDS[weather.next].name.toLowerCase()}`, T.chill);
  };
  T.draw = (opaque) => { Q.storm?.draw(opaque, bolts, R); const b = T.bolt; if (!b) return; const f = b.t > 0.18 || b.t < 0.10 ? 1 : 0.35, c = Math.cos(b.yaw), s = Math.sin(b.yaw); objBolt.set([c * f * 0.62, 0, -s * f * 0.62, 0, 0, 1, 0, 0, s * f * 0.62, 0, c * f * 0.62, 0, b.x, b.y, b.z, 1], [2.4, 2.8, 3.6, 1]); opaque.push({ mesh: bolts[b.k], obj: objBolt, count: bolts[b.k].count, noShadow: true }); };
  T.sight = () => (1 - 0.5 * n.fog - 0.15 * n.snow) * (Q.path ? Q.path.quiet() : 1);                          // how much of its usual distance anything can see
  // ---- a woken shrine will turn the year to its own season, or change the sky, for the asking
  T.shrine = (i, rest) => {
    const name = weather.SEASONS[i], gone = weather.lock != null, sky = [['rain', 'Ask for soft rain'], ['clear', 'Ask for clear skies'], ['wind', 'Ask for the wind'], ['cloud', 'Ask for a quiet sky']][i], say = (a, then) => U.say([['', a]], then);
    const call = () => { weather.holdSeason = null; weather.toSeason(i, 0.12); sound.sfx('awake'); Q.shake = Math.max(Q.shake, 0.2); Q.fxAdd('ring', { x: H.x, y: H.y + 0.2, z: H.z, life: 1.6, r0: 1, r1: 14, col: [1.5, 1.4, 1.0], a: 0.5 }); say(['The blossom opens behind you as you turn.', 'The light lengthens. The day has no intention of ending.', 'A leaf comes down, and then the whole hill turns.', 'Your breath shows. Far up, the first flakes let go.'][i]); X.persist(); };
    U.say([['', `You rest at the ${name} Shrine. Your blossoms are restored. ${gone ? 'Winter holds until the bell is rung.' : 'It is listening.'}`]], null, [
      ...(gone ? [] : [{ label: weather.index === i ? `Bring ${name.toLowerCase()} back to its beginning` : `Call ${name.toLowerCase()}`, act: call }]),
      { label: sky[1], act: () => { weather.holdKind = null; weather.set(sky[0], 100); sound.sfx('bell'); say('The bell on the eave turns over once. The clouds have heard.'); X.persist(); } },
      { label: 'Only rest', pri: true, act: () => { rest?.(); } }]);
  };
  return T;
}
