// Duels: now and then somebody with a sword and a reputation comes up the road, stands in an open place, and waits to be asked. Nobody dies of it: whoever is beaten yields. The winner may take what the
// other staked, which is what they are wearing and what is in their hand. Who they are and what they say is written by Claude where the page may ask, and here otherwise. (docs/adr/0028)
import { N, M, LAND } from './geo.js';
import { buildPerson, FIG } from './people.js';
import { createPlayer } from './anim.js';
import { TEMPERS } from './weapons.js';
import { HUES } from './suits.js';
const pick = (a) => a[(Math.random() * a.length) | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), KIND = ['blade', 'spear', 'glaive', 'blade', 'fan'], RING = 15;
const word = (v, max) => { if (typeof v !== 'string' || /[<>{}\[\]\\`]/.test(v)) return ''; const s = v.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^["\u201c\s]+|["\u201d\s]+$/g, '').trim().slice(0, max); return s.length > 1 ? s : ''; };
const BOOK = [
  { name: 'Ibuki', title: 'of the Morning School', hail: 'I have walked eleven days to lose to somebody. Nobody will oblige me.', mid: 'Better. Again!', beaten: 'Eleven days. Worth every one of them.', wins: 'You telegraph the third blow. Think on it, and find me again.' },
  { name: 'Suzu', title: 'who Counts Steps', hail: 'You take nine paces where seven would do. Shall I show you?', mid: 'Six paces. You are learning.', beaten: 'I lost count. That has not happened before.', wins: 'Seven paces, as I said. Practise.' },
  { name: 'Genba', title: 'the Late', hail: 'I was meant to be here yesterday. Shall we pretend I was, and you have been waiting?', mid: 'Wait, I was not ready! No, go on.', beaten: 'Beaten on time, for once.', wins: 'Early, even. My mother would weep.' },
  { name: 'Orie', title: 'of the Quiet Blade', hail: 'I do not talk much. I came to hear what your sword says.', mid: 'It is louder than I thought.', beaten: 'It says you have been looking after people. Good.', wins: 'It says you are tired. Rest, then come back.' },
  { name: 'Tokusa', title: 'Nine Times Runner-up', hail: 'Nine times second. I have a feeling about today.', mid: 'I still have the feeling!', beaten: 'Ten. Well. It is a rounder number.', wins: 'I won? I won! I do not know what one does now.' },
  { name: 'Mizuho', title: 'who Owes Nobody', hail: 'I settle everything at once. Debts, quarrels, supper. Draw.', mid: 'This is going on the bill.', beaten: 'Paid in full, then. Take it.', wins: 'We are even. We were not, but we are now.' },
  { name: 'Raizo', title: 'the Retired', hail: 'I gave this up years ago. I give it up most years.', mid: 'Oh, my knees. Oh, that was good!', beaten: 'That is it. I retire. Until spring.', wins: 'See? It never leaves you. The hair does.' },
  { name: 'Chidori', title: 'of Two Rivers', hail: 'Every valley says it has one good sword. I go round and check.', mid: 'So it was not just talk.', beaten: 'This valley has one good sword. I shall write it down.', wins: 'Not this valley, not yet. I will look in again.' }];

export function createDuels(Q) {
  const { X, H, U, sound } = Q, { S, R, toast } = X, D = { won: 0, lost: 0, n: 0, next: 95, cur: null, on: false }, met = [];
  const tier = () => clamp(1 + Math.floor((Q.path.lv + D.won) / 4) + (LAND ? 1 : 0), 1, 5);
  function spot() {
    for (let k = 0; k < 120; k++) { const a = Math.random() * 6.283, r = 10 + Math.random() * 30, x = Math.floor(clamp(X.road.x + Math.cos(a) * r, 6, N - 6)) + 0.5, z = Math.floor(clamp(X.road.z + Math.sin(a) * r, 6, N - 6)) + 0.5; if (!Q.canStand(x, z, 1.2) || X.kept(Math.floor(x), Math.floor(z)) || Q.story.safe(x, z) || Q.sites.safe(x, z) || Math.hypot(x - H.x, z - H.z) < 14) continue;
      let open = 0; for (let b = 0; b < 6.2; b += 0.52) if (Q.canStand(x + Math.sin(b) * 4, z + Math.cos(b) * 4, 0.45)) open++; if (open < (k < 70 ? 10 : 7) || S.buildings.some(b => Math.hypot(b.x - x, b.z - z) < 9) || Q.things.some(t => !t.gone && !t.hide && Math.hypot(t.x - x, t.z - z) < 4)) continue; if (X.findPath(X.road.x, X.road.z, x, z)) return { x, z }; } return null;
  }
  // who has come: what they wear is what they stake
  function make() {
    const t = tier(), set = t >= 5 ? 3 : t >= 3 ? 2 : t === 2 ? pick([1, 2]) : 1, hue = (Math.random() * HUES.length) | 0, free = BOOK.filter(b => !met.includes(b.name)), who = pick(free.length ? free : BOOK), kind = pick(KIND);
    return { ...who, kind, tier: t, set, hue, temper: Math.random() < 0.10 + 0.10 * t ? pick(Object.keys(TEMPERS)) : null, grade: clamp(Math.floor(Math.random() * (0.6 + t * 0.5)), 0, 3), mon: 14 + t * 14 + ((Math.random() * 12) | 0) };
  }
  const figure = (c) => X.cast.dress(R.mesh(buildPerson({ robe: HUES[c.hue].lace.map(v => v / 300), trim: [0.7, 0.6, 0.35], sash: [0.2, 0.2, 0.22], legs: [0.15, 0.15, 0.2], long: true, weapon: Q.foes.KINDS[c.kind].arm })), 'hero', { hold: { weapon: Q.foes.KINDS[c.kind].arm, steel: c.temper ? TEMPERS[c.temper].steel : undefined }, dye: c.hue * 0.7 + 0.5, style: { idle: 'guard' }, outfit: () => c.fit || (c.fit = { on: { head: { set: c.set, hue: c.hue }, body: { set: c.set, hue: c.hue }, arms: { set: c.set, hue: c.hue }, legs: { set: c.set, hue: c.hue }, hip: { set: 1, hue: c.hue } }, nohat: true, nocape: true }) });
  function arrive() {
    const at = spot(); if (!at) { D.next = 30; return; } const c = make(); D.n++; D.cur = { c, ...at, st: 'waiting', left: 420, yaw: Math.atan2(X.road.x - at.x, X.road.z - at.z) }; stand(); met.push(c.name); if (met.length > 5) met.shift();
    toast(`${c.name} ${c.title} is standing by the road, waiting to be asked for a duel.`); compose(D.cur);
  }
  function stand() {
    const m = D.cur, c = m.c, anim = createPlayer({ idle: 'hero_idle', walk: 'hero_walk', run: 'hero_run' }); m.mesh = figure(c); m.st = 'waiting';
    m.thing = Q.add({ x: m.x, z: m.z, r: 0.35, yaw: m.yaw, alive: true, use: { label: 'Speak', icon: 'katana', r: 1.9, when: () => D.cur === m && m.st !== 'fight', act: () => meet(m) }, draw: (t, opaque) => { if (D.cur !== m || m.st === 'fight') return; const want = Math.atan2(H.x - t.x, H.z - t.z), d = Math.hypot(H.x - t.x, H.z - t.z); if (d > 55) return; if (d < 12) t.yaw += Q.angDiff(want, t.yaw) * 0.05; const s = FIG * 1.04, j = anim.pose(Q.dt || 0, { amp: 0, phase: 0, act: m.st === 'beaten' ? 'brace' : null, stoop: m.st === 'beaten' ? 0.5 : 0, look: d < 10 ? clamp(Q.angDiff(want, t.yaw), -1, 1) : null }); t.obj.set(Q.scaled(M.trs(t.x, t.y, t.z, t.yaw), s, s, s), null, 0, 4, 0, 0, j); opaque.push({ mesh: m.mesh, obj: t.obj, count: m.mesh.count }); } });
  }
  const leave = (t) => { const m = D.cur; if (!m) return; if (m.thing) { m.thing.gone = true; Q.burst(m.thing.x, Q.floorY(m.thing.x, m.thing.z) + 0.6, m.thing.z, 8, [0.8, 0.76, 0.66], 2); } D.cur = null; D.next = t; };
  const stake = (c) => { const L = [{ mon: c.mon }, { arm: { base: Q.foes.KINDS[c.kind].arm, temper: c.temper, grade: c.grade, name: c.temper && c.armName ? c.armName : '' } }], slots = ['body', 'head', 'arms', 'legs'], want = slots.slice().sort((a, b) => Q.gear.guardOf(Q.gear.worn(a)) / (a === 'body' ? 2 : 1) - Q.gear.guardOf(Q.gear.worn(b)) / (b === 'body' ? 2 : 1)); for (const s of want.slice(0, c.tier >= 3 ? 2 : 1)) L.push({ piece: { slot: s, set: c.set, hue: c.hue, grade: c.grade, trait: c.trait || null, name: '', lore: `Won from ${c.name} ${c.title}.` } }); return L; };      // (what you have least of is what they are readiest to lose)
  function meet(m) {
    const c = m.c, name = c.name; H.vx = H.vz = 0; Q.eye = { x: m.x, z: m.z }; if (m.st === 'beaten') return U.say([[name, pick(['Go on. I am admiring the view.', 'My arms have stopped shaking. My pride has not.'])]], () => {}); m.L = m.L || stake(c);
    U.say([[name, c.hail], ['', `${name} ${c.title}. At stake: ${m.L.map(Q.gear.line).join(', ')}. Against it, a third of your purse.`]], null, [{ label: 'Draw', pri: true, act: () => begin(m) }, { label: 'Ask about the road', act: () => { Q.path.gain(m.talked ? 0 : 4); m.talked = true; U.say([[name, pick(['Shades have been seen after dark. They come out of the trees. Mind your back, it is all they want.', 'There is an old man with hair like a bonfire who will set you a test with roots. Take it.', 'They say a lord\u2019s armour turns three blows in five. They also say it is murder in summer.', 'If you are ever outmatched, get on a horse. I say this as a purist.'])]], () => {}); } }, { label: 'Not today' }]);
  }
  function begin(m) {
    const c = m.c, K = Q.foes.KINDS[c.kind]; D.on = true; m.st = 'fight'; m.hp0 = H.hp; m.thing.hide = true; if (H.ride) Q.horse.down(true); sound.sfx('bellish'); U.card(c.name, c.title, 'A duel'); let half = false;
    m.e = Q.foes.spawn(c.kind, m.x, m.z, { tier: c.tier, traits: c.tier >= 4 ? ['swift'] : [], hue: 0, duel: true, name: c.name, quiet: true, yaw: m.thing.yaw, aggro: 60, mesh: m.mesh, hurt: (e) => { if (!half && e.hp < e.maxHp * 0.55) { half = true; toast(`${c.name}: \u201c${c.mid}\u201d`); } if (e.hp <= e.maxHp * 0.12) { e.hp = Math.max(1, e.hp); if (!m.over) { m.over = true; Q.after(0.02, () => finish(m, true)); } } } });
    m.e.hp = m.e.maxHp = Math.round(m.e.maxHp * 1.5); m.e.born = 1;
  }
  function finish(m, won) {
    if (!D.on || D.cur !== m) return; const c = m.c, e = m.e; D.on = false; m.over = true; m.x = e.x; m.z = e.z; e.dead = e.gone = true; m.thing.x = e.x; m.thing.z = e.z; m.thing.y = Q.floorY(e.x, e.z); m.thing.yaw = e.yaw; m.thing.hide = false; m.st = won ? 'beaten' : 'waiting'; Q.eye = { x: m.x, z: m.z }; H.vx = H.vz = 0; Q.stop = 0.12;
    if (won) {
      D.won++; m.left = 30; sound.sfx('kill'); sound.sfx('bellish'); const xp = 40 + c.tier * 20; H.hp = Math.max(H.hp, 2); Q.path.check(); const go = () => { X.persist(); };
      Q.after(0.7, () => Q.gear.offer(m.L, c.name, { who: c.name, text: `${c.beaten} ${m.L.length ? 'It is yours: ' + m.L.map(Q.gear.line).join(', ') + '.' : ''}`, done: () => { Q.path.gain(xp, `A duel won against ${c.name}`); go(); }, more: [{ label: 'Bow, and leave them their sword', act: () => { H.mon += c.mon; Q.pose(1.0); Q.path.gain(xp * 2, `A duel won, and ${c.name}\u2019s respect`); m.left = 12; toast(`${c.name} bows lower than you did, and presses ${c.mon} mon on you.`); go(); } }] }));
    } else { D.lost++; m.over = false; const pay = Math.round(H.mon / 3); H.mon -= pay; H.hp = Math.max(2, Math.min(H.max, 4)); H.st = 'free'; H.inv = 2; m.c.mon += pay; m.L = null; Q.path.gain(8 + c.tier * 3); sound.sfx('fall'); Q.after(0.5, () => U.say([['', `You are on one knee, with the point of it a hand\u2019s breadth away. Then it is lowered.${pay ? ` ${pay} mon change hands.` : ''}`], [c.name, c.wins]], () => X.persist())); }
  }
  // the blow that would fell you, in a duel, ends the duel
  D.spare = () => { if (!D.on) return false; const m = D.cur; if (!m.over) { m.over = true; Q.after(0.02, () => finish(m, false)); } H.hp = 1; H.inv = 3; return true; };
  async function compose(m) {
    if (!Q.talk?.can?.()) return; const c = m.c, out = await Q.talk.write([`You are writing one small character for a gentle adventure game set in a Japanese river valley called ${LAND ? LAND.name : 'Kawabe'}, in an old Japan that never was: a wandering fighter who stands by the road and offers friendly duels. Nobody is killed; whoever loses yields.`, 'Reply with JSON only, no code fence: {"name":"","title":"","hail":"","mid":"","beaten":"","wins":"","arm":""}',
      `name: one original Japanese-style given name, at most 9 letters, not one of: ${BOOK.map(b => b.name).join(', ')}. No real people, and no one from existing stories, films or games. title: an epithet of at most 4 words, such as "who Counts Steps" (do not reuse that one).`, 'Give them one clear, likeable quirk, and let every line show it. hail: what they say as the wayfarer comes up, at most 22 words. mid: said in the middle of the bout, at most 9 words. beaten: said on losing, with good grace, at most 16 words. wins: said on winning, kindly, at most 16 words. arm: a name for their weapon, 2 or 3 plain words.',
      `They fight with ${Q.foes.KINDS[c.kind].plain}. Plain words, dry humour, no modern slang, no gore.`].join('\n'), 40000);
    if (!out || D.cur !== m || m.st !== 'waiting' || U.dlg) return; let r = null; try { r = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)); } catch { return; } const o = { name: word(r.name, 12), title: word(r.title, 34), hail: word(r.hail, 170), mid: word(r.mid, 80), beaten: word(r.beaten, 130), wins: word(r.wins, 130) }; if (Object.values(o).some(v => !v) || !/^[A-Za-z\u00c0-\u024f' -]+$/.test(o.name)) return; Object.assign(c, o, { armName: word(r.arm, 26) });
  }
  D.step = (dt) => {
    const m = D.cur; if (!m) { if (Q.path.lv >= 2 && !Q.story.tr?.on && !(S.nightF > 0.6) && Q.ginger.st !== 'stand' && (D.next -= dt) <= 0) arrive(); return; }
    if (m.st === 'fight') { if (m.e.dead && !m.over) finish(m, true); else if (Math.hypot(H.x - m.thing.x, H.z - m.thing.z) > RING * 2) { toast(`You have left the ring. ${m.c.name} counts it as a win.`); finish(m, false); } return; }
    m.left -= dt; if (m.left <= 0 && Math.hypot(H.x - m.x, H.z - m.z) > (m.st === 'beaten' ? 5 : 20) && !U.dlg) leave(140 + Math.random() * 120);
  };
  D.bar = () => (D.on && D.cur?.e ? [`${D.cur.c.name} ${D.cur.c.title}`, D.cur.e.hp / D.cur.e.maxHp] : null);
  D.marks = () => (D.cur ? [{ id: 'duel', kind: 'person', x: D.cur.x, z: D.cur.z, c: '#e0584a', always: true, name: D.cur.c.name, label: D.cur.c.name, note: 'Waiting to be asked for a duel.' }] : []);
  D.save = () => (D.won || D.lost ? { w: D.won, l: D.lost } : undefined); D.load = (d) => { D.won = d ? d.w | 0 : 0; D.lost = d ? d.l | 0 : 0; D.cur = null; D.on = false; D.next = 60; };
  D.debug = { arrive, finish }; return D;
}
