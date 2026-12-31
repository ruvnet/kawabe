// What becomes of the wayfarer: deeds give experience, experience gives levels, a level gives a point to spend on one of twenty skills in four branches,
// and the road gives names to those who have come far enough along it, the last of them samurai. (docs/adr/0028)
export const BRANCHES = [['blade', 'Blade'], ['guard', 'Guard'], ['shadow', 'Shadow'], ['road', 'Road']];
// each branch is a ladder: a skill needs the one before it. cost: points
export const SKILLS = {
  grip:    { b: 'blade', n: 0, cost: 1, icon: 'katana', name: 'Firm grip', desc: 'The third blow of every run lands one harder.' },
  reach:   { b: 'blade', n: 1, cost: 1, icon: 'yari', name: 'Long arm', desc: 'Every blow reaches a hand\u2019s breadth further.' },
  draw:    { b: 'blade', n: 2, cost: 2, icon: 'fist', name: 'Drawing cut', desc: 'After a breath without striking, the first blow lands twice as hard.' },
  breach:  { b: 'blade', n: 3, cost: 2, icon: 'kanabo', name: 'Through the guard', desc: 'The third blow of a run goes through any guard.' },
  one:     { b: 'blade', n: 4, cost: 3, icon: 'nodachi', name: 'One stroke', desc: 'A foe with little left in it falls at once. Menaces are too proud for this.' },
  heart:   { b: 'guard', n: 0, cost: 1, icon: 'blossom', name: 'Strong heart', desc: 'One more blossom of health.' },
  eye:     { b: 'guard', n: 1, cost: 1, icon: 'guard', name: 'Quick eye', desc: 'You have half as long again to turn a blow aside.' },
  mend:    { b: 'guard', n: 2, cost: 2, icon: 'tea', name: 'Quick mending', desc: 'Left in peace, you mend twice as fast.' },
  answer:  { b: 'guard', n: 3, cost: 2, icon: 'sai', name: 'The answer', desc: 'A blow struck after turning one aside lands far harder still.' },
  second:  { b: 'guard', n: 4, cost: 3, icon: 'sun', name: 'Second wind', desc: 'Once a day, the blow that would have felled you leaves you standing with two blossoms.' },
  soft:    { b: 'shadow', n: 0, cost: 1, icon: 'foot', name: 'Soft feet', desc: 'Foes notice you from a third less far.' },
  tumble:  { b: 'shadow', n: 1, cost: 1, icon: 'roll', name: 'Long tumble', desc: 'You roll further, and are ready to roll again sooner.' },
  back:    { b: 'shadow', n: 2, cost: 2, icon: 'tanto', name: 'From behind', desc: 'Any blow that finds a back lands two harder.' },
  stars:   { b: 'shadow', n: 3, cost: 2, icon: 'shuriken', name: 'Star hand', desc: 'As you come up from a roll, three stars leave your hand for whoever is nearest.' },
  smoke:   { b: 'shadow', n: 4, cost: 3, icon: 'horoku', name: 'Smoke', desc: 'Struck hard, you are gone in a puff of smoke, and everyone near loses you for a moment.' },
  nose:    { b: 'road', n: 0, cost: 1, icon: 'pack', name: 'Good nose', desc: 'You find one thing more on whoever you search.' },
  friend:  { b: 'road', n: 1, cost: 1, icon: 'horse', name: 'Horse friend', desc: 'Your horse tires half as fast, and its charge hits harder.' },
  tongue:  { b: 'road', n: 2, cost: 2, icon: 'mon', name: 'Silver tongue', desc: 'You pay a sixth less, and are paid a sixth more.' },
  call:    { b: 'road', n: 3, cost: 2, icon: 'bell', name: 'Ready hand', desc: 'The lantern and the bell are ready again a third sooner.' },
  known:   { b: 'road', n: 4, cost: 3, icon: 'flag', name: 'Known on every road', desc: 'Everything you do teaches you a fifth more.' },
};
export const RANKS = [
  { at: 1, name: 'Wayfarer', word: 'A straw hat, a staff, and the road.' }, { at: 3, name: 'Sword-hand', word: 'You know which end to hold.' }, { at: 6, name: 'Foot soldier', word: 'Lacquered armour sits on you as if it were yours.' },
  { at: 9, name: 'Ronin', word: 'Nobody\u2019s man, and nobody\u2019s fool.' }, { at: 12, name: 'Retainer', word: 'A lord\u2019s armour would not laugh at you now.' }, { at: 15, name: 'Samurai', word: 'Two swords at your side, and the whole road knows why.' }];
export const TOP = 30, need = (lv) => Math.round(24 + 10 * Math.pow(lv - 1, 1.2));
import { LAND } from './geo.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createGrowth(Q) {
  const { X, H, U, sound } = Q, { S, toast } = X, P = { SKILLS, BRANCHES, RANKS, lv: 1, xp: 0, points: 0, got: {}, rank: 0, spent: -1, total: 0 }; let said = 0, sum = 0, sumT = 0;
  const k = P.has = (id) => !!P.got[id];
  // a blow's worth, before it is known who it lands on; and what it does to this one
  P.might = () => (P.lv >= 8 ? 1 : 0) + (P.lv >= 16 ? 1 : 0) + (P.lv >= 24 ? 1 : 0);
  P.blow = (dmg, beat) => { let d = dmg + P.might(); if (beat === 2 && k('grip')) d += 1; if (k('draw') && Q.t - (H.struckAt ?? -9) > 2.4) d *= 2; H.struckAt = Q.t; return d; };
  P.reach = () => (k('reach') ? 0.35 : 0);
  P.on = (e, dmg, w) => { if (!w) return dmg; if (k('back') && e.faces && Math.abs(Q.angDiff(Math.atan2(H.x - e.x, H.z - e.z), e.yaw)) > 1.9) dmg += 2; if (k('one') && !e.boss && !e.duel && e.type !== 'bell' && e.hp - dmg <= (e.maxHp || 4) * 0.18) dmg = Math.max(dmg, e.hp); return dmg; };
  P.breaks = () => k('breach') && H.combo === 2;
  P.parry = () => (k('eye') ? 0.36 : 0.24); P.answer = () => (k('answer') ? 3.6 : 2.5);
  P.mend = () => (k('mend') ? 2 : 1) * (Q.gear.trait('mending') ? 1.5 : 1);
  P.quiet = () => (k('soft') ? 0.67 : 1) * (1 - 0.06 * Q.gear.count(4)) * (Q.gear.trait('silent') ? 0.72 : 1); P.ready = () => (k('call') ? 0.67 : 1);
  P.pay = (n) => Math.max(1, Math.round(n * (k('tongue') ? 5 / 6 : 1))); P.paid = (n) => Math.round(n * (k('tongue') ? 7 / 6 : 1));
  P.saved = () => { if (!k('second') || P.spent === S.day) return false; P.spent = S.day; sound.sfx('bellish'); Q.burst(H.x, H.y + 1.1, H.z, 16, [2.0, 1.6, 0.7], 4); Q.fxAdd('ring', { x: H.x, y: H.y + 0.2, z: H.z, life: 0.6, r0: 0.3, r1: 3, col: [2, 1.6, 0.7] }); toast('Not today. You are still standing.', 'good'); return true; };
  P.rolled = () => { if (!k('stars')) return; let b = null, bd = 9; for (const e of Q.E) if (!e.dead) { const d = Math.hypot(e.x - H.x, e.z - H.z); if (d < bd) { bd = d; b = e; } } if (!b) return; const a = Math.atan2(b.x - H.x, b.z - H.z), o0 = Math.max(0, Math.min(0.5, bd - 0.4)); sound.sfx('swing', 2); for (const o of [-0.13, 0, 0.13]) Q.fxAdd('arrow', { x: H.x + Math.sin(a) * o0, y: H.y + 1.1, z: H.z + Math.cos(a) * o0, yaw: a + o, vx: Math.sin(a + o) * 21, vz: Math.cos(a + o) * 21, life: 0.5, dmg: 1 + P.might(), kb: 1, w: { add: [0] }, star: true }); };
  P.struck = (dmg) => { if (!k('smoke') || dmg < 2 || P.gone > Q.t - 9) return; P.gone = Q.t; H.inv = Math.max(H.inv, 1.8); for (let i = 0; i < 9; i++) Q.fxAdd('puff', { x: H.x + (Math.random() - 0.5), y: H.y + 0.4 + Math.random(), z: H.z + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 2, vy: 0.8, vz: (Math.random() - 0.5) * 2, g: 0, life: 0.9, s: 0.5, col: [0.5, 0.5, 0.56] }); sound.sfx('burn'); for (const e of Q.E) if (!e.dead && !e.boss && Math.hypot(e.x - H.x, e.z - H.z) < 7) e.stun = Math.max(e.stun || 0, 1.3); };

  // ---------------------------------------------------------------- experience
  P.worth = (e) => (e.type === 'foe' ? Math.round((7 + e.tier * 4) * (e.boss ? 5 : 1) * (e.K.guard ? 1.4 : 1)) : ({ wisp: 3, ember: 4, frost: 4, greater: 7, hopper: 4, boulder: 8, thorn: 8, still: 14, elder: 22, bell: 80 }[e.variant || e.type] || 4));
  P.gain = (n, why) => { if (n > 0 && H.rested >= S.day) n = Math.round(n * 1.25);      /* (after a night at the inn) */
    if (!(n > 0) || P.lv >= TOP) return; n = Math.round(n * (k('known') ? 1.2 : 1)); P.xp += n; P.total += n; if (why) toast(`${why}: +${n} experience`, 'xp'); else { sum += n; sumT = 1.1; }
    let up = 0; while (P.lv < TOP && P.xp >= need(P.lv)) { P.xp -= need(P.lv); P.lv++; P.points++; up++; if (P.lv % 5 === 0 && H.max < 32) H.max += 2; } if (P.lv >= TOP) P.xp = 0; if (up) risen(up);
  };
  function risen(up) {
    H.hp = H.max; sound.sfx('find'); Q.after(0.15, () => sound.sfx('chime', 5)); Q.burst(H.x, H.y + 1.0, H.z, 22, [2.0, 1.7, 0.8], 4.5); Q.fxAdd('ring', { x: H.x, y: H.y + 0.15, z: H.z, life: 0.8, r0: 0.3, r1: 3.4, col: [2.0, 1.7, 0.7] });
    U.card(`Level ${P.lv}`, P.points === 1 ? 'One point to spend in your journal, under Path' : `${P.points} points to spend in your journal, under Path`, 'You have grown', true); name(); X.persist();
  }
  // the names the road gives. The last has to be earned: three duels won, and armour on your back
  P.wants = () => { const r = RANKS[P.rank + 1]; if (!r) return null; const L = [{ t: `Level ${r.at}`, ok: P.lv >= r.at }]; if (r.name === 'Samurai') L.push({ t: 'Three duels won', ok: (Q.duels?.won | 0) >= 3 }, { t: 'Lacquered armour or better, head to foot', ok: Q.gear.full() }); return { ...r, list: L, ok: L.every(x => x.ok) }; };
  function name() { const w = P.wants(); if (!w || !w.ok) return; P.rank++; if (P.rank === RANKS.length - 1) return Q.after(3.8, crowned); Q.after(0.5, () => U.card(w.name, w.word, 'They have a new name for you', true)); if (P.wants()?.ok) name(); }
  P.check = () => name();
  function crowned() {
    const keeper = Q.story.keeperName || 'The Keeper'; if (U.dlg || Q.room || H.st === 'dead') return Q.after(3, crowned); Q.gear.outfit(); sound.sfx('toll'); Q.fadeOut = 0.6;
    U.say([['', 'Word goes round the valley before you do. By evening there are lamps along the road, and everybody who can walk is standing beside it.'], [keeper, 'You came here with a hat full of holes. Look at you now.'], [keeper, 'There was a lord once who gave out swords for this. There is no lord tonight. So the valley does it.'], ['', 'Two swords, one long and one short, laid across both her hands. The road goes quiet, and then everyone bows.']], () => {
      if (Q.gear.room() > 0) Q.gear.add({ slot: 'body', set: 3, hue: 4, grade: 2, trait: 'steady', name: 'The Valley\u2019s Thanks', lore: 'Every house along the river laced one row of it.', from: 'the valley' }); const id = Q.pack.addArm({ base: 'nito', temper: 'moon', name: 'River and Reed', lore: 'Given by the valley, to the one who stood in front of it.', from: 'the valley', grade: 2 }); H.mon += 100; H.max = Math.min(32, H.max + 2); H.hp = H.max;
      U.card('Samurai', 'Two swords, and the whole road knows why', 'You are named'); sound.sfx('item'); for (const v of S.villagers) { X.civic?.feel(v, 'love', 0.3, 'the wayfarer was named samurai'); if (v.id) Q.street.law.sore[v.id] = 0; } if (id) toast('In your pack: River and Reed, two swords, and armour laced by the whole valley.'); X.persist(); });
  }
  P.samurai = () => P.rank >= RANKS.length - 1;
  // ---------------------------------------------------------------- skills
  P.state = (id) => { const s = SKILLS[id]; if (k(id)) return 'got'; const before = Object.values(SKILLS).find(o => o.b === s.b && o.n === s.n - 1), b4 = before && Object.keys(SKILLS).find(x => SKILLS[x] === before); return before && !k(b4) ? 'shut' : P.points >= s.cost ? 'open' : 'dear'; };
  P.learn = (id) => { if (P.state(id) !== 'open') return false; P.points -= SKILLS[id].cost; P.got[id] = 1; if (id === 'heart' && H.max < 32) { H.max += 2; H.hp = Math.min(H.max, H.hp + 2); } sound.sfx('item'); Q.after(0.12, () => sound.sfx('chime', 4)); return true; };
  P.reset = () => { let n = 0; for (const id in P.got) n += SKILLS[id].cost; if (P.got.heart) { H.max = Math.max(6, H.max - 2); H.hp = Math.min(H.hp, H.max); } P.got = {}; P.points += n; return n; };
  // what counts beside fighting: it is read off what the rest of the game already keeps
  const DEEDS = { finds: [12, 'Something found'], calm: [90, 'A menace talked into resting'], wake: [110, 'A shrine wakes'], pearl: [10, 'A river pearl'], knot: [6, ''], errand: [45, 'An errand done'], ginger: [60, 'The Ginger Challenge'], beast: [2, ''] }; let kept = null, keptT = 0;
  const deeds = () => { const T = Q.story.T; return { finds: Q.sites.renown() | 0, calm: Q.sites.ledger.calm | 0, wake: LAND ? 0 : T.awake.reduce((a, b) => a + b, 0), pearl: T.pearls.length, knot: T.knots.length, errand: Q.missions.done | 0, ginger: Q.ginger.wins | 0 }; };
  P.step = (dt) => {
    if ((keptT -= dt) <= 0) { keptT = 0.6; const now = deeds(); if (kept) for (const id in now) { const d = Math.min(3, now[id] - kept[id]); if (d > 0) P.gain(DEEDS[id][0] * d, DEEDS[id][1]); } kept = now; }
    if (sum && (sumT -= dt) <= 0) { if (P.lv < 4 || sum >= 12) toast(`+${sum} experience`, 'xp'); sum = 0; }
    if (P.points > 0 && !said && !U.dlg && Q.fightT <= 0) { said = 1; toast('You have a point to spend. Open your journal and choose Path.'); }
    if (P.samurai() && !Q.room && (P.bowT = (P.bowT || 0) - dt) <= 0) { P.bowT = 1.2; for (const v of S.villagers) if (!v.fall && !v.chat && !v.flee && !(v.bowed > Q.t) && Math.hypot(v.x - H.x, v.z - H.z) < 3.4 && !Q.street.indoors(v) && !((Q.street.law.sore[v.id] || 0) > 0.5)) { v.bowed = Q.t + 70; Q.street.bark(v, ['Good day, honoured one.', 'We sleep better for you.', 'My lord.', 'Safe road, samurai.'][(Math.random() * 4) | 0]); break; } }
  };
  P.view = () => ({ lv: P.lv, xp: P.xp, need: P.lv >= TOP ? 0 : need(P.lv), points: P.points, rank: RANKS[P.rank], next: P.wants(), top: P.lv >= TOP });
  P.save = () => ({ lv: P.lv, xp: P.xp, p: P.points, r: P.rank, t: P.total, g: Object.keys(P.got).join(' ') || undefined, s: P.spent });
  // a game from before there was any of this: what has been done already counts
  P.load = (d, done) => { kept = null; keptT = 1.5; said = 0;
    P.lv = 1; P.xp = P.points = P.total = P.rank = 0; P.got = {}; P.spent = -1;
    if (d && d.lv) { P.lv = clamp(d.lv | 0, 1, TOP); P.xp = Math.max(0, d.xp | 0); P.points = clamp(d.p | 0, 0, 60); P.rank = clamp(d.r | 0, 0, RANKS.length - 1); P.total = d.t | 0; P.spent = d.s ?? -1; for (const id of String(d.g || '').split(' ')) if (SKILLS[id]) P.got[id] = 1; return; }
    let n = done | 0; while (P.lv < 12 && n >= need(P.lv)) { n -= need(P.lv); P.lv++; P.points++; } P.xp = n; while (P.rank < RANKS.length - 2 && RANKS[P.rank + 1].at <= P.lv) P.rank++;
  };
  return P;
}
