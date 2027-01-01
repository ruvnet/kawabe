// Gokuen Shura, the Last Mercy (docs/adr/0037). The valley's great adversary, and the player's own character: his history and every line he speaks in
// quotation marks below are theirs, set down as they wrote them.
//   Before he was an Oni he was Akihiro, a samurai respected for the lives he spared. One winter a sickness spread, and the court ordered his village burned.
//   He begged the emperor for healers and was jailed for it. He came home to ash, and to the wooden fox he had carved for his daughter. On a forbidden mountain a
//   spirit gave him the strength to make a world where nobody would suffer so again, and took his mortality, his humanity and his power to forget.
// He waits under a burnt gate at the valley's edge. On the way to it lie the things he still leaves at old shrines. He can be spoken with, and fought.
// Nothing here is shown as gore; no child is ever in it; and when he falls the flame goes out and he is a man again.
import { M as MAT, MB, LAND } from './geo.js';
import { buildPerson, FIG } from './people.js';
import { createPlayer } from './anim.js';

const NAME = 'Gokuen Shura', MAN = 'Akihiro', made = (fn) => { const mb = new MB(); fn(mb); return mb.finish(); }, pick = (a) => a[Math.floor(Math.random() * a.length)];
const SAID = {
  gods: 'The gods did not abandon humanity. They watched it suffer and called it balance.', creed: 'If peace demands a monster, then I shall be that monster.',
  graves: 'Tell me, samurai. How many graves must be filled before you realise that freedom is merely another word for permission to be cruel?',
  kind: 'I once believed kindness could change this world. I buried that belief alongside my family.',
  leave: 'You fight to save humanity. So do I. The difference is that I no longer require its permission.', last: 'I wonder\u2026 would she have been proud of me?' };
const AGAIN = ['You came back. Good. Most people only come once.', 'Still free, I see. How has it served you?', 'Sit, if you have questions. Stand, if you have an answer.'];
// what he leaves by the way: each is one of the things that are still left of the man
const GIFTS = [
  ['Rice cakes and winter camellias, set on a flat stone the way one leaves them at a shrine. The footprints beside them are twice the size of yours.', 'He leaves food and flowers outside abandoned shrines.'],
  ['A bowl of millet, still warm, and a child\u2019s straw sandal set carefully beside it, mended. Whoever came here walked a long way round the place where the children play.', 'He will not harm a child. He will not even frighten one.'],
  ['Flowers, and no prayer slip. Someone has scratched the shrine\u2019s name off the post with one thumbnail, deep enough to split the wood.', 'He despises being worshipped: he holds that gods are unworthy of devotion.']];
const STORY = [['', 'Long before the horns he was Akihiro: a samurai of a mountain village, with a wife and a small daughter. He held that drawing a blade was a failure of words, and he was honoured for the lives he spared.'],
  ['', 'One winter a sickness of the spirit crossed the country. The court called his village cursed and ordered it burned. He walked to the capital to beg the emperor for healers, and was jailed for questioning him.'],
  ['', 'When he got out, there was only ash. In it he found the wooden fox he had carved for his daughter\u2019s birthday. He never found her.'],
  ['', 'He climbed a forbidden mountain. Under a ruined shrine something old offered him the strength to make a world where nobody would suffer as he had. It took his death, his humanity, and his power to forget.'],
  [NAME, 'I remember every scream. Every betrayal. Every one I did not save. That was the price, and I paid it. ' + SAID.creed]];

// rice cakes, a bowl and camellias on a stone
const gift = (mb) => { mb.blob(0, 0.05, 0, 0.36, 0.07, 0.27, [0.45, 0.44, 0.43], () => 0.5, 0.2); mb.cyl(-0.09, 0.10, 0.02, 0.10, 0.13, 0.05, 10, [0.13, 0.12, 0.12]); for (const [x, z] of [[-0.12, 0.0], [-0.06, 0.05], [-0.09, -0.03]]) mb.blob(x, 0.165, z, 0.04, 0.028, 0.04, [0.95, 0.93, 0.88], () => 0.5, 0.1);
  for (let i = 0; i < 4; i++) { const a = 0.4 + i * 0.5, x = 0.13 + i * 0.035, z = -0.07 + i * 0.045, tx = x + Math.cos(a) * 0.05, tz = z + Math.sin(a) * 0.05, ty = 0.29 + 0.03 * (i % 2); mb.sw = 0.3; mb.limb([x, 0.08, z], [tx, ty, tz], 0.008, 0.005, [0.24, 0.40, 0.22], 4); mb.blob(tx, ty + 0.02, tz, 0.036, 0.03, 0.036, [0.80, 0.14, 0.18], () => 0.5, 0.1); } mb.sw = 0; };
// what fire left of a shrine gate: one post whole, one broken, the lintel fallen at one end
const gate = (mb) => { const C = [0.10, 0.09, 0.09], D = [0.14, 0.13, 0.13]; mb.limb([-1.55, 0, 0], [-1.46, 3.2, 0], 0.18, 0.15, C, 8); mb.limb([1.55, 0, 0], [1.48, 2.2, 0], 0.18, 0.14, C, 8); mb.limb([-2.05, 3.12, 0], [1.3, 2.3, 0.1], 0.14, 0.11, D, 6); mb.limb([-1.7, 2.55, 0], [0.4, 2.2, 0.05], 0.09, 0.07, C, 6); mb.limb([1.2, 0.1, 0.6], [2.5, 0.15, 1.0], 0.12, 0.09, C, 6); for (let i = 0; i < 7; i++) { const a = i * 0.9; mb.blob(Math.cos(a) * (1.1 + 0.25 * (i % 3)), 0.05, 0.5 + Math.sin(a) * 0.7, 0.2, 0.07, 0.16, [0.20, 0.19, 0.19], () => 0.5, 0.2); } };

export function createShura(Q) {
  const { X, H, U, sound } = Q, { S, R, toast } = X, trs = MAT.trs, Z = { st: 'far', at: null, found: [], heard: false, met: false, fallen: false };
  if (LAND) return Object.assign(Z, { step() {}, marks: () => [], save: () => undefined, load() {}, journalHTML: () => '', bar: () => null });
  const size = FIG * 1.06 * 1.35 * 1.16; let thing = null, fig = null, man = null, anim = null, bowed = null, boss = null, tryT = 2.5, gifts = [], emberT = 0, last = 0, said = 0;
  const free = (x, z, r = 0.5) => Q.heroStand(x, z, r) && !X.solid(Math.floor(x), Math.floor(z)) && X.groundY(x, z) > 0.4;
  // What is drawn is made now, while the valley is still loading: a mesh made in the middle of play costs a frame (many, where the graphics chip is slow).
  // His body is a large file: it is asked for when the wayfarer first comes within sixty metres, and a plain red figure stands in until then.
  let near = false; const his = { get mesh() { return near ? X.cast.want('oni').mesh : null; } }, gateM = R.mesh(made(gate)), giftM = R.mesh(made(gift));
  const figM = X.cast.dress(R.mesh(buildPerson({ robe: [0.58, 0.14, 0.10], trim: [0.16, 0.18, 0.26], sash: [0.62, 0.52, 0.34], legs: [0.16, 0.16, 0.18], skin: [0.72, 0.20, 0.14], long: true, weapon: 'kanabo' })), 'oni', { body: his, hold: { weapon: 'kanabo' }, dye: 0, style: { idle: 'guard', walk: 'walk_heavy', heavy: true } });
  const clear = (x, z, far) => !S.buildings.some(b => Math.hypot(b.x - x, b.z - z) < far) && !Q.things.some(t => t.use && !t.gone && Math.hypot(t.x - x, t.z - z) < 5);
  const bark = (line) => toast(`${NAME}: \u201c${line}\u201d`);

  // a wide, level place a long way from anybody's door
  function ground() {
    const all = []; for (let i = 0; i < 500; i++) { const x = 10 + Math.random() * 100, z = 10 + Math.random() * 100, y = X.groundY(x, z); if (!clear(x, z, 16)) continue; let ok = true, slope = 0; for (let a = 0; a < 6.2 && ok; a += 0.52) for (const r of [1.4, 3, 4.6]) { const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!free(px, pz)) { ok = false; break; } slope = Math.max(slope, Math.abs(X.groundY(px, pz) - y)); }
      if (!ok || slope > 0.9) continue; const edge = Math.min(x - 10, 110 - x, z - 10, 110 - z); all.push({ x, z, far: Math.min(...S.buildings.map(b => Math.hypot(b.x - x, b.z - z)), 60) - slope * 8 + (50 - edge) * 0.5 }); }
    // Out at the rim of the valley for choice: under the first rule his gate often took the one wide level place in the middle, which is the land an inn or a bath house needs.
    // And he must be walked to: the best ground that the road leads to, on this side of the river, or failing any such, the best there is.
    all.sort((a, b) => b.far - a.far); return all.slice(0, 40).find(p => X.findPath(X.road.x, X.road.z, p.x, p.z)) || all[0] || null;
  }
  function settle(at) {
    at = at || ground(); if (!at) return false; Z.at = { x: +at.x.toFixed(1), z: +at.z.toFixed(1) }; if (Z.st === 'far') Z.st = Z.fallen ? 'done' : 'waits'; X.keepClear(at.x, at.z, 5.5);
    const yaw = Math.atan2(60 - at.x, 60 - at.z), bx = at.x - Math.sin(yaw) * 2.6, bz = at.z - Math.cos(yaw) * 2.6;
    fig = figM; anim = createPlayer();
    Q.add({ x: bx, z: bz, mesh: gateM, yaw, r: 0 });
    thing = Q.add({ x: at.x, z: at.z, r: 0.95, yaw, use: { label: 'Face him', icon: 'talk', r: 3.6, when: () => Z.st === 'waits', act: () => meet() }, draw: (t, opaque) => {
      const dt = Q.dt || 0, dx = H.x - t.x, dz = H.z - t.z, d = Math.hypot(dx, dz);
      if (Z.st === 'waits') { if (d < 60) near = true; if (d < 16) t.yaw += Q.angDiff(Math.atan2(dx, dz), t.yaw) * 0.04; const j = anim.pose(dt, { amp: 0, phase: 0, act: U.dlg && Q.near === t ? 'talk' : null, look: d < 12 ? Math.max(-0.9, Math.min(0.9, Q.angDiff(Math.atan2(dx, dz), t.yaw))) : null });
        t.obj.set(Q.scaled(trs(t.x, t.y, t.z, t.yaw), size, size, size), null, 0, 4, 0, 0, j); opaque.push({ mesh: fig, obj: t.obj, count: fig.count }); flame(t.x, t.y, t.z, dt, d < 60); }
      else if (bowed) { const j = bowed.anim.pose(dt, { amp: 0, phase: 0, act: 'bow', stoop: 0.3 }), s = FIG * 1.04; t.obj.set(Q.scaled(trs(t.x, t.y, t.z, t.yaw), s, s, s), null, 0, 4, 0, 0, j); opaque.push({ mesh: man, obj: t.obj, count: man.count }); } } });
    thing.y = X.groundY(at.x, at.z);
    // three places on the way in where he has left something
    for (let k = 0; k < 3; k++) { let p = null; for (let i = 0; i < 240 && !p; i++) { const wide = 0.5 + i / 60, a = yaw + (k - 1) * 0.5 + (Math.random() - 0.5) * wide, r = 9 + k * 7 + Math.random() * (4 + i / 20), x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r; if (x > 6 && z > 6 && x < 114 && z < 114 && free(x, z) && clear(x, z, 4)) p = { x, z }; }
      if (!p) continue; const g = Q.add({ x: p.x, z: p.z, mesh: giftM, yaw: k * 2.1, r: 0.3, use: { label: 'Look', icon: 'eye', r: 1.7, act: () => look(k) } }); gifts.push(g); }
    return true;
  }
  // the crimson flame he cannot put down: motes rising off him, and a breath of it at his feet
  function flame(x, y, z, dt, near) { if (!near) return; emberT -= dt; if (emberT > 0) return; emberT = 0.035; const a = Math.random() * 6.283, r = 0.25 + Math.random() * 0.5;
    Q.fxAdd('puff', { x: x + Math.cos(a) * r, y: y + 0.4 + Math.random() * 2.6, z: z + Math.sin(a) * r, vx: (Math.random() - 0.5) * 0.3, vy: 0.9 + Math.random() * 0.9, vz: (Math.random() - 0.5) * 0.3, g: -0.2, life: 0.5 + Math.random() * 0.5, s: 0.05 + Math.random() * 0.07, col: Math.random() < 0.25 ? [1.9, 0.7, 0.16] : [1.6, 0.2, 0.1] }); }

  function look(k) { const first = !Z.found.includes(k); if (first) { Z.found.push(k); Q.path.gain?.(6, 'found'); } U.say([['', GIFTS[k][0]], ...(first && Z.found.length === 3 ? [['', 'Three of them now, all on the one line. It leads to a gate that has burned.']] : [])]); }
  const who = () => { Z.heard = true; U.say(STORY, null, opts()); };
  const chat = () => Q.talk.person({ id: 'shura', name: NAME, what: 'an immortal Oni wreathed in a crimson flame that never goes out: once a compassionate samurai named Akihiro. Calm, intelligent, philosophical; he rarely raises his voice',
    facts: 'True things about Gokuen Shura, which must not be contradicted: he was a samurai named Akihiro who believed drawing a blade was a failure of diplomacy. The imperial court burned his village during a sickness while he was jailed for begging the emperor for healers; he lost his wife and young daughter, and found only the wooden fox he had carved for her. He made a pact with a spirit under a ruined shrine and gave up his mortality, his humanity and his ability to forget. He now believes freedom is the root of all suffering and means to overthrow the gods and rule a single eternal kingdom where nobody can disobey. He protects the innocent and feeds starving villages, and destroys those who resist. He does not enjoy killing. He will never harm a child. He leaves food and flowers at abandoned shrines, despises being worshipped, visits the ruins of his village every winter, still carries the wooden fox under his armour, and sometimes forgets himself and calls himself Akihiro. He does not think he is evil. Things he has said: \u201c' + [SAID.gods, SAID.creed, SAID.kind].join('\u201d \u201c') + '\u201d He speaks to the wayfarer as to someone worth persuading. He never describes violence in detail.',
    lore: Q.sites?.lore?.() || '', hints: ['Who were you?', 'Why must nobody be free?', 'What do you carry under your armour?'] }, () => U.say([[NAME, SAID.kind]]));
  const opts = () => [{ label: 'Stand against him', pri: true, act: fight }, ...(Z.heard ? [] : [{ label: 'Ask who he was', act: who }]), ...(Q.talk?.can?.() ? [{ label: 'Speak with him', act: chat }] : []), { label: 'Not yet' }];
  function meet(back) {
    if (Z.st !== 'waits') return; const first = !Z.met; Z.met = true;
    U.say(back ? [[NAME, 'Think on it. I have time. It is the one thing I was left.']] : first ? [['', 'He is taller than the gate\u2019s one whole post, and the fire on him gives no smoke. He does not reach for the club.'], [NAME, SAID.gods], [NAME, SAID.creed], ...(Q.path.lv < 6 ? [['', 'He looks you over, without unkindness. You are a long way from his match, and both of you know it.']] : [])] : [[NAME, pick(AGAIN)]], null, opts());
  }
  // the fight: three stages, each opened by words of his own
  function fight() {
    if (Z.st !== 'waits' || !thing) return; U.say([[NAME, SAID.graves]], () => { if (Z.st !== 'waits') return; Z.st = 'fight'; said = 0; sound.sfx('dull'); Q.shake = Math.max(Q.shake || 0, 0.2);
      boss = Q.foes.spawn('oni', thing.x, thing.z, { tier: Math.max(2, Math.min(5, 1 + Math.ceil(Q.path.lv / 3))), boss: true, quiet: true, hue: 0, yaw: thing.yaw, aggro: 40, name: NAME,
        hurt: (e) => { const f = e.hp / e.maxHp; if (said < 1 && f < 0.66) { said = 1; bark(SAID.kind); rage(e); } else if (said < 2 && f < 0.33) { said = 2; bark(SAID.leave); rage(e); } },
        dead: (e) => fell(e) });
      boss.born = 1; boss.quit = () => bark('Go. Nobody is kept here. That was always the trouble with the world.'); boss.home = () => { if (Z.st !== 'fight') return; boss.dead = true; boss.gone = true; boss = null; Z.st = 'waits'; }; });
  }
  // the flame rises: he is quicker, and the ground breaks further from his club
  function rage(e) { e.pace *= 1.16; e.windT *= 0.86; e.harm += 1; e.stun = 0; sound.sfx('slam'); Q.shake = Math.max(Q.shake || 0, 0.3); Q.fxAdd('ring', { x: e.x, y: e.y + 0.2, z: e.z, life: 0.6, r0: 0.5, r1: 5.5, col: [2.4, 0.4, 0.2] }); Q.burst(e.x, e.y + 1.8, e.z, 22, [2.4, 0.5, 0.2], 5); }
  function fell(e) {
    Z.st = 'done'; Z.fallen = true; boss = null; last = 1; sound.sfx('kill'); Q.burst(e.x, e.y + 1.6, e.z, 30, [2.3, 0.5, 0.2], 5.5); if (thing) { thing.x = e.x; thing.z = e.z; thing.y = X.groundY(e.x, e.z); thing.yaw = Math.PI / 2; }      // (east, where the sun comes up)
    man = man || X.cast.dress(R.mesh(buildPerson({ robe: [0.30, 0.31, 0.36], sash: [0.2, 0.2, 0.24], legs: [0.2, 0.2, 0.22], hair: [0.42, 0.42, 0.44] })), 'isamu', { dye: -2.5 }); bowed = { anim: createPlayer() };
    Q.after(1.1, () => U.say([['', 'The flame about him gutters, and is gone. For the first time in centuries there is no Oni in the ash: only a man, grey at the temples, breathing hard.'],
      ['', 'From beneath the armour he takes a small wooden fox, worn smooth by a thumb, and turns his face to where the sun is coming up.'], [MAN, SAID.last], ['', 'Nothing answers him. He is still looking east when the light reaches the place where he knelt, and then there is only the fox.']],
    () => { bowed = null; last = 0; Q.legends?.deed('oni', {}); Q.pack.add('fox', 1, true); H.mon += 400; Q.path.gain?.(180, 'shura'); sound.sfx('heal'); Q.gear.offer?.([{ piece: { slot: 'body', set: 7, hue: 0, grade: 4, trait: 'ember', name: 'The Last Mercy', lore: 'What he wore under the flame. It was a samurai\u2019s once, and it has been mended by someone with very large hands.' } }]);
      toast('The wooden fox is yours to keep. 400 mon, and a long way up your path.'); Q.X.persist?.(); }));
  }
  Z.step = (dt) => { if (Z.st === 'fight' && !Z.fallen && (!boss || boss.dead || boss.gone)) { boss = null; Z.st = 'waits'; }      // however else it ended, he is back under his gate
    if (!thing && Q.loaded !== false && (tryT -= dt) <= 0) { tryT = 4; settle(Z.at); } if (boss && !boss.dead && Z.st === 'fight') flame(boss.x, boss.y, boss.z, dt, true); };
  Z.bar = () => (boss && !boss.dead && Z.st === 'fight' ? [NAME, Math.max(0, boss.hp / boss.maxHp)] : null);
  Z.marks = () => (!Z.at || Z.st === 'done' ? [] : [{ id: 'shura', kind: 'menace', x: Z.at.x, z: Z.at.z, c: '#c8432a', always: Z.met || Z.found.length > 0, name: Z.met ? NAME : 'A burnt gate', label: Z.met ? NAME : 'A burnt gate', note: Z.met ? 'He waits under what is left of a shrine gate. He will speak, and he will fight.' : 'Somebody has been leaving offerings along the way to it.' }]);
  Z.journalHTML = () => (!Z.found.length && !Z.met ? '' : `<h3>The Last Mercy</h3>${Z.found.length ? `<p>${Z.found.length} of 3 offerings found by the way.</p><ul class="jl">${Z.found.map(k => `<li class="d">${GIFTS[k][1]}</li>`).join('')}</ul>` : ''}${Z.heard ? '<p class="tale">He was Akihiro, a samurai honoured for the lives he spared. The court burned his village; he found only the wooden fox he had carved for his daughter. What he became, he chose, and he remembers all of it.</p>' : Z.met ? '<p>An Oni in a crimson flame waits under the burnt gate. He has not said who he was.</p>' : ''}${Z.fallen ? `<p class="tale">\u201c${SAID.last}\u201d He was a man again at the end, and he was looking east.</p>` : ''}`);
  Z.save = () => (Z.at ? { x: Z.at.x, z: Z.at.z, f: Z.found, h: Z.heard ? 1 : 0, m: Z.met ? 1 : 0, d: Z.fallen ? 1 : 0 } : undefined);
  Z.load = (d) => { if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.z)) return; Z.at = { x: d.x, z: d.z }; Z.found = Array.isArray(d.f) ? d.f.filter(k => k === 0 || k === 1 || k === 2) : []; Z.heard = !!d.h; Z.met = !!d.m; Z.fallen = !!d.d; };
  return Z;
}
