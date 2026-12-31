// What is worn, and what is taken from the fallen. Armour comes in four sets of four pieces, each with a colour, a grade, and now and then a trait and a name of its own (which Claude writes,
// where the page may ask). It is drawn on the wayfarer by js/suits.js. The better the foe, the better what it leaves. (docs/adr/0027)
import { HUES, suitFor, bare } from './suits.js';
import { WEAPONS } from './weapons.js';
export const SLOTS = [['head', 'Head', 'helm'], ['body', 'Body', 'cuirass'], ['arms', 'Arms', 'sleeve'], ['legs', 'Legs', 'shin']];
export const SETS = {
  1: { name: 'Foot soldier\u2019s', lv: 1, guard: [1, 2, 1, 1], slow: 0.004, piece: ['war hat', 'plain cuirass', 'padded sleeves', 'shin guards'] },
  2: { name: 'Lacquered', lv: 6, guard: [2, 4, 2, 2], slow: 0.012, piece: ['helmet', 'riveted cuirass', 'armoured sleeves', 'splinted shins'] },
  3: { name: 'Lord\u2019s', lv: 12, guard: [3, 6, 3, 3], slow: 0.022, piece: ['horned helmet', 'great armour', 'gilded sleeves', 'lord\u2019s shins'] },
  4: { name: 'Shade\u2019s', lv: 4, guard: [1, 2, 1, 1], slow: -0.012, piece: ['hood', 'night jacket', 'bound sleeves', 'soft leggings'] },
  5: { name: 'River raider\u2019s', lv: 5, guard: [1, 3, 2, 1], slow: 0.004, piece: ['iron brow', 'mail coat', 'mail sleeves', 'strapped shins'] },
  6: { name: 'Captain\u2019s', lv: 9, guard: [2, 5, 3, 2], slow: 0.016, piece: ['crescent helmet', 'banded armour', 'broad sleeves', 'banded shins'] },
  7: { name: 'Storm lord\u2019s', lv: 16, guard: [4, 8, 4, 4], slow: 0.024, piece: ['storm helm', 'storm armour', 'storm sleeves', 'storm shins'] } };
// what a whole suit of one kind does besides
export const WHOLE = { 1: 'a foot soldier\u2019s whole kit: your guard holds longer', 2: 'a whole lacquered suit: you mend faster', 3: 'a lord\u2019s whole suit: you strike harder', 4: 'a shade\u2019s whole dress: they notice you late', 5: 'a raider\u2019s whole kit: water does not slow you', 6: 'a captain\u2019s whole suit: you strike harder, and shorter guards hold', 7: 'the whole storm: every fifth blow brings the thunder' };
export const TRAITS = { warm: 'the cold does not get through it', swift: 'it weighs nothing', lucky: 'the fallen carry more for you', mending: 'you mend faster in it', thorned: 'whoever strikes you is struck back', steady: 'you are not thrown about', leaping: 'you jump higher', silent: 'they notice you late', fierce: 'you strike harder', ember: 'what you strike burns', drinking: 'a foe laid to rest gives you half a blossom', fleet: 'you run faster' };
const GRADE = ['', 'Fine', 'Masterwork', 'Storied'], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (a) => a[(Math.random() * a.length) | 0], IDX = { head: 0, body: 1, arms: 2, legs: 3 }, CAP = 24;
const words = (v, max, fb = '') => { if (typeof v !== 'string' || /[<>{}\[\]\\`]/.test(v)) return fb; const s = v.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^["\u201c\s]+|["\u201d\s]+$/g, '').trim().slice(0, max); return s.length > 1 ? s : fb; };

export function createGear(Q) {
  const { X, H, U, sound } = Q, { toast } = X, G = { SLOTS, SETS, TRAITS, HUES, own: [], on: {}, news: new Set(), bodies: [] }; let fit = null, soaked = 0, dreamT = 0;
  const get = G.get = (id) => G.own.find(p => p.id === id) || null, worn = G.worn = (slot) => get(G.on[slot]);
  G.room = () => CAP - G.own.length; G.guardOf = (p) => (p ? +(SETS[p.set].guard[IDX[p.slot]] * (1 + 0.2 * (p.grade | 0))).toFixed(1) : 0);
  G.total = () => +SLOTS.reduce((a, [s]) => a + G.guardOf(worn(s)), 0).toFixed(1); G.count = (set) => SLOTS.reduce((a, [s]) => a + (worn(s)?.set === set ? 1 : 0), 0); G.whole = () => { const a = worn('body')?.set; return a && SLOTS.every(([s]) => worn(s)?.set === a) ? a : 0; }; G.WHOLE = WHOLE; const ALSO = { mending: 2, fierce: 3, silent: 4 }; G.trait = (t) => SLOTS.some(([s]) => worn(s)?.trait === t) || (ALSO[t] && G.whole() === ALSO[t]) || (t === 'fierce' && G.whole() === 6);
  G.full = () => SLOTS.every(([s]) => { const p = worn(s); return p && [2, 3, 6, 7].includes(p.set); });
  G.pace = () => clamp(1 - SLOTS.reduce((a, [s]) => { const p = worn(s); return a + (p && p.trait !== 'swift' ? SETS[p.set].slow : p ? -0.01 : 0); }, 0) + (G.trait('fleet') ? 0.07 : 0), 0.9, 1.12);
  G.title = (p) => p.name || [GRADE[p.grade | 0], HUES[p.hue | 0].name, SETS[p.set].piece[IDX[p.slot]]].filter(Boolean).join(' ').replace(/^./, m => m.toUpperCase());
  G.kind = (p) => `${SETS[p.set].name} ${SETS[p.set].piece[IDX[p.slot]]}, ${HUES[p.hue | 0].name}${p.grade ? ', ' + GRADE[p.grade].toLowerCase() : ''}`;
  G.describe = (p) => { const o = worn(p.slot), d = +(G.guardOf(p) - G.guardOf(o)).toFixed(1), on = o === p; return `${p.lore ? p.lore + ' ' : ''}${p.name ? G.kind(p) + '. ' : ''}Guard ${G.guardOf(p)}${on ? '' : o ? `, ${d > 0 ? d + ' more than' : d < 0 ? -d + ' less than' : 'the same as'} what you wear` : ''}.${p.trait ? ' ' + TRAITS[p.trait].replace(/^./, m => m.toUpperCase()) + '.' : ''}${SETS[p.set].slow > 0.02 ? ' Heavy.' : p.set === 4 ? ' Light, and quiet.' : ''}${G.whole() === p.set && on ? ` Worn whole: ${WHOLE[p.set].split(': ')[1]}.` : ''}`; };
  G.ink = (p) => `rgb(${HUES[p.hue | 0].lace.map(v => Math.round(v + (255 - v) * 0.42)).join(',')})`; G.icon = (slot) => SLOTS[IDX[slot]][2]; G.may = (p) => Q.path.lv >= SETS[p.set].lv; G.value = (p) => Q.path.paid(Math.round([0, 7, 18, 40, 14, 12, 28, 66][p.set] * SETS[p.set].guard[IDX[p.slot]] / 2 * (1 + 0.5 * (p.grade | 0)) * (p.trait ? 1.4 : 1)));
  const clean = (p) => ({ slot: IDX[p.slot] != null ? p.slot : 'body', set: SETS[p.set] ? p.set | 0 : 1, hue: clamp(p.hue | 0, 0, HUES.length - 1), grade: clamp(p.grade | 0, 0, 3), trait: TRAITS[p.trait] ? p.trait : null, name: words(p.name, 34), lore: words(p.lore, 170), from: words(p.from, 40) });
  G.add = (p, quiet) => { if (G.own.length >= CAP) { if (!quiet) toast('You can carry no more armour. Leave some behind, or sell it.'); return null; } const id = 'g' + (G.own.reduce((m, q) => Math.max(m, +q.id.slice(1) || 0), 0) + 1), one = { id, ...clean(p) }; G.own.push(one); G.news.add(id); return one; };
  G.wear = (id) => { const p = get(id); if (!p) return false; if (!G.may(p)) { toast(`That is for a stronger back: level ${SETS[p.set].lv}.`); return false; } G.on[p.slot] = id; G.news.delete(id); fit = null; sound.sfx('clank'); Q.path.check(); return true; };
  G.off = (slot) => { if (!G.on[slot]) return false; delete G.on[slot]; fit = null; sound.sfx('step'); return true; };
  G.drop = (id) => { const p = get(id); if (!p) return false; if (G.on[p.slot] === id) G.off(p.slot); G.own = G.own.filter(q => q !== p); G.news.delete(id); return true; };
  G.sell = (id) => { const p = get(id); if (!p) return 0; const v = G.value(p); G.drop(id); H.mon += v; sound.sfx('coin'); return v; };
  G.best = () => { let n = 0; for (const [s] of SLOTS) { let b = worn(s); for (const p of G.own) if (p.slot === s && G.may(p) && G.guardOf(p) > G.guardOf(b)) b = p; if (b && b !== worn(s)) { G.on[s] = b.id; G.news.delete(b.id); n++; } } if (n) { fit = null; sound.sfx('clank'); Q.path.check(); } return n; };
  // ---------------------------------------------------------------- how it looks: said to the figure each time it is drawn (js/cast.js)
  G.outfit = () => { const daisho = Q.path.samurai(); const W = Q.look2; if (fit && fit.d === daisho && fit.v === W.rev) return fit; const on = {}; for (const [s] of SLOTS) { const p = worn(s); if (p && !(s === 'head' && W.L.helm === 0)) on[s] = { set: p.set, hue: p.hue }; } if (daisho) on.hip = { set: 1, hue: worn('body')?.hue | 0 }; return fit = { on: W.dress(on), d: daisho, v: W.rev, nohat: !!on.head || W.L.hat > 0, nocape: !!on.body || W.L.cape > 0 }; };
  // ---------------------------------------------------------------- what it does: a part of every blow is kept out, and the parts add up, so no luck comes into it
  G.keep = () => { const g = G.total(); return Math.min(0.62, g / (g + 11)); };
  G.soak = (dmg, fx, fz) => {
    if (!G.total()) return dmg; soaked += dmg * G.keep(); const off = Math.min(dmg, Math.floor(soaked + 1e-6)); soaked -= off;
    if (G.trait('thorned')) { let b = null, bd = 2.4; for (const e of Q.E) if (!e.dead && !e.fly) { const d = Math.hypot(e.x - fx, e.z - fz); if (d < bd) { bd = d; b = e; } } if (b) Q.after(0.02, () => { if (!b.dead) Q.harm(b, 1, 2, H); }); } return dmg - off;
  };
  // ---------------------------------------------------------------- what the fallen carry
  const slotOf = () => pick(['head', 'body', 'arms', 'arms', 'legs', 'legs']);
  G.roll = (o) => {                                                        // o: { tier, kind, boss, hue, arm, shade, purse }
    const t = clamp(o.tier | 0 || 1, 1, 5), luck = (Q.path.has('nose') ? 1 : 0) + (G.trait('lucky') ? 1 : 0), L = [], mon = Math.round((3 + Math.random() * 5) * t * (o.boss ? 4 : 1)); L.push({ mon });
    const gradeAt = () => clamp(Math.floor(Math.random() * (0.8 + t * 0.42 + (o.boss ? 1.1 : 0))), 0, 3), food = pick(['rice', 'rice', 'fish', 'mushroom', 'tea', 'ginger']);
    if (Math.random() < 0.5 + 0.2 * luck) L.push({ item: food, n: 1 + (Math.random() < 0.3 ? 1 : 0) });
    // what it had on: the harder it was to bring down, the better, and the more of it. t: 1 a footpad .. 5 somebody with a name
    const RANK = [[1, 1, 1, 5], [1, 5, 5, 2], [2, 2, 5, 6], [6, 6, 2, 3], [3, 3, 6, 7]], n = (Math.random() < 0.34 + 0.09 * t + 0.10 * luck ? 1 : 0) + (Math.random() < 0.05 * t ? 1 : 0) + (o.boss ? 1 : 0), had = [];
    for (let k = 0; k < n; k++) { let slot = slotOf(); for (let q = 0; q < 6 && had.includes(slot); q++) slot = slotOf(); had.push(slot); const up = o.boss && t < 5 && Math.random() < 0.5 ? 1 : 0; L.push({ piece: { slot, set: o.shade && k === 0 ? 4 : pick(RANK[clamp(t - 1 + up, 0, 4)]), hue: o.hue ?? (Math.random() * HUES.length) | 0, grade: gradeAt(), trait: Math.random() < 0.12 + 0.07 * t + (o.boss ? 0.5 : 0) ? pick(Object.keys(TRAITS)) : null } }); }
    if (o.arm && WEAPONS[o.arm] && Math.random() < 0.14 + 0.08 * t + 0.06 * luck + (o.boss ? 0.4 : 0)) L.push({ arm: { base: o.arm, grade: gradeAt(), temper: Math.random() < 0.10 * t ? pick(['ember', 'frost', 'gale', 'thunder', 'moon', 'spirit']) : null } });
    if (Math.random() < 0.18 + 0.14 * luck) L.push({ item: pick(['ward', 'oil', 'tea', 'timber', 'stone', 'shard', 'shard']), n: 1 }); return L;
  };
  const line = G.line = (l) => (l.mon ? `${l.mon} mon` : l.item ? (l.n > 1 ? `${l.n} ${Q.pack.plural(l.item)}` : Q.pack.ITEMS[l.item].name.toLowerCase()) : l.piece ? `${G.title(clean(l.piece))} (guard ${G.guardOf(clean(l.piece))})` : Q.pack.armTitle(l.arm));
  // take one thing: true if there was room for it
  G.take = (l, from) => {
    if (l.mon) { H.mon += l.mon; sound.sfx('coin'); return true; } if (l.item) return Q.pack.add(l.item, l.n || 1, true) > 0;
    if (l.arm) { const plain = !l.arm.temper && !l.arm.name; if (plain && !(Q.pack.count(l.arm.base) > 0)) { Q.pack.bag[l.arm.base] = 1; if (l.arm.grade) Q.pack.grades[l.arm.base] = l.arm.grade; Q.pack.news.add(l.arm.base); return true; } if (plain && (Q.pack.grades[l.arm.base] | 0) >= (l.arm.grade | 0)) { H.mon += 12 + 8 * (l.arm.grade | 0); return true; } return !!Q.pack.addArm({ ...l.arm, from }); }
    const p = G.add({ ...l.piece, from }, true); if (p) { if (!worn(p.slot) && G.may(p)) { G.on[p.slot] = p.id; fit = null; Q.after(0.4, () => { toast(`You put it on: ${G.title(p)}.`); Q.path.check(); }); } dream(p, from); } return !!p;
  };
  // the loot as it is offered: all of it, or one thing at a time
  G.offer = (list, from, o = {}) => {
    const done = () => { X.persist(); o.done?.(list); }, all = () => { const left = list.filter(l => !G.take(l, from)); list.length = 0; list.push(...left); sound.sfx('item'); if (left.length) toast(`No room for ${left.map(line).join(', ')}.`); done(); };
    const better = () => list.filter(l => l.piece).filter(l => { const p = clean(l.piece); return G.may(p) && G.guardOf(p) > G.guardOf(worn(p.slot)); }), don = () => { const L = better(), had = new Set(G.own.map(p => p.id)); all(); let n = 0; for (const p of G.own.filter(p => !had.has(p.id))) if (G.may(p) && G.guardOf(p) > G.guardOf(worn(p.slot)) && G.wear(p.id)) n++; if (n || L.length) toast(`You put it on. Guard ${G.total()} now.${G.whole() ? ' ' + WHOLE[G.whole()].replace(/^./, m => m.toUpperCase()) + '.' : ''}`); };
    const one = () => { if (!list.length) return done(); U.say([[o.who || '', 'What will you take?']], null, [...list.slice(0, 5).map(l => ({ label: line(l), act: () => { if (G.take(l, from)) { list.splice(list.indexOf(l), 1); sound.sfx('item'); } else toast('There is no room for it.'); if (list.length) one(); else done(); } })), { label: 'Leave the rest', act: done }]); };
    U.say([[o.who || '', o.text || (list.length ? `You find ${list.length > 1 ? list.slice(0, -1).map(line).join(', ') + ' and ' + line(list[list.length - 1]) : line(list[0])}.` : 'Nothing. Somebody was here before you.')]], null, list.length ? [...(better().length ? [{ label: list.length > 1 ? 'Take it all, and wear the armour' : 'Take it, and put it on', pri: true, act: don }] : []), { label: list.length > 1 ? 'Take it all' : 'Take it', pri: !better().length, act: all }, ...(list.length > 1 ? [{ label: 'Choose', act: one }] : []), ...(o.more || []), { label: 'Leave it', act: done }] : [{ label: 'Let it lie', act: done }]);
  };
  // ---------------------------------------------------------------- bodies: the armed fallen lie where they fell for a while, and can be searched
  G.fell = (e, f) => {                                                     // f: the body as quest.js draws it
    if (e.type !== 'foe' || e.boss || e.duel) return; f = f || { x: e.x, z: e.z };      /* (its body may still be on its way down the wire) */ const list = G.roll({ tier: e.tier, kind: e.kind, hue: e.kind === 'shade' ? 2 : null, arm: e.K.loot ? pick(e.K.loot) : e.K.arm, shade: e.kind === 'shade' }); f.wait = 45; const t0 = Q.t;
    f.thing = Q.add({ x: f.x, z: f.z, alive: true, r: 0, use: { label: 'Search', icon: 'hand', r: 1.7, when: () => Q.t - t0 > 1.0 && H.st === 'free' && !H.ride && !Q.E.some(q => !q.dead && Math.hypot(q.x - H.x, q.z - H.z) < 8), act: () => { H.yaw = Math.atan2(f.x - H.x, f.z - H.z); H.vx = H.vz = 0; Q.pose(0.4); sound.sfx('step'); G.offer(list, e.name || e.K.name, { done: () => { f.thing.gone = true; f.wait = Math.min(f.wait, f.t + 1.2); } }); } } });
    if (!G.told) { G.told = true; Q.after(1.4, () => toast('The fallen may carry something. Stand over them and press Search.')); }
  };
  // ---------------------------------------------------------------- a name and a story for a piece that deserves one, in Claude's words
  async function dream(p, from) {
    if (p.name || !(p.grade >= 2 || p.trait) || !Q.talk?.can?.() || Q.t < dreamT) return; dreamT = Q.t + 40;
    const out = await Q.talk.write(['You are naming one piece of old armour for a gentle adventure game set in a Japanese river valley, in an old Japan that never was.', 'Reply with JSON only, no code fence: {"name":"","lore":""}', 'name: 2 to 4 plain English words, evocative and quiet, such as "Rain at the Gate" (do not reuse that one). No real people, and nothing from existing stories, films or games.', 'lore: one sentence of at most 22 words about who wore it or how it was made. Gentle: no gore, nothing cruel.', `The piece: ${G.kind(p)}. ${p.trait ? 'Its virtue: ' + TRAITS[p.trait] + '.' : ''} It was taken from: ${from || 'a fallen warrior'}.`].join('\n'), 40000);
    if (!out || !get(p.id)) return; let r = null; try { r = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)); } catch { return; } const n = words(r.name, 34), l = words(r.lore, 170); if (!n || !l) return; p.name = n; p.lore = l; toast(`It has a name: ${n}.`); U.refreshPack?.(); X.persist();
  }
  G.preview = (R, on) => suitFor(R, on); G.bare = bare;
  // the shrine's trade: a plain piece for every place that has none better
  G.wares = () => SLOTS.map(([s], i) => ({ slot: s, set: Q.path.lv >= 6 ? 2 : 1, hue: 1, grade: 0, price: Q.path.pay([0, 12, 38][Q.path.lv >= 6 ? 2 : 1] * SETS[Q.path.lv >= 6 ? 2 : 1].guard[i]) })).filter(w => G.guardOf(worn(w.slot)) < G.guardOf(w));
  G.buy = (w) => { if (H.mon < w.price) { toast('Not enough mon.'); return false; } const p = G.add(w); if (!p) return false; H.mon -= w.price; sound.sfx('coin'); if (!worn(p.slot) && G.may(p)) G.wear(p.id); return true; };
  G.save = () => (G.own.length ? { own: G.own.map(p => ({ ...p })), on: { ...G.on } } : undefined);
  G.load = (d) => { G.own = []; G.on = {}; G.news.clear(); fit = null; if (!d || !Array.isArray(d.own)) return; for (const p of d.own.slice(0, CAP)) if (p && /^g\d+$/.test(p.id) && !get(p.id)) G.own.push({ id: p.id, ...clean(p) }); for (const [s] of SLOTS) { const p = d.on && get(d.on[s]); if (p && p.slot === s) G.on[s] = p.id; } };
  return G;
}
