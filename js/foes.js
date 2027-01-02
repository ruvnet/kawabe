// Adversaries. Beside the three old still things (wisp, hopper, still one) there are their stronger cousins, and the
// Unquiet: masked remnants of old warriors who kept their weapons. Each kind fights its own way, hits its own weight,
// and has one thing to learn about it. They come in tiers (1 to 5) that grow with how far the wayfarer has gone.
//
// A menace is one of the Unquiet with a name, an old grudge and words of its own. Who it is, what keeps it here and
// what it says are written by Claude when the page may ask (js/talk.js, write()), as a small JSON card that is checked
// field by field; otherwise a card is made here. It waits at a lair under its banner. It can be fought, or talked into
// resting: in its own words through Claude, or by choosing what to say when Claude cannot be had.
import { N, M, MB, heightAt, LAND } from './geo.js';
import { buildPerson, FIG } from './people.js';
import { createPlayer } from './anim.js';
import { WEAPONS, TEMPERS } from './weapons.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (a) => a[(Math.random() * a.length) | 0];
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
// text from outside: one line of ordinary words, cut to length. Anything that looks like markup or code is not words, and is refused whole.
const text = (v, max, fallback) => { if (typeof v !== 'string' || /[<>{}\[\]\\`]/.test(v)) return fallback; const s = v.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^["\u201c\s]+|["\u201d\s]+$/g, '').trim().slice(0, max); return s.length >= 2 ? s : fallback; };

// ---------------------------------------------------------------- the kinds
// pace: how fast it comes; near: how close before it strikes; keep: the distance it likes; wind: the warning before the blow (seconds);
// harm: what the blow costs in half-blossoms at tier 1; rest: how long it is open afterwards.
// (the last of them, oni, is one person: js/shura.js. Nothing else ever sends for him)
export const KINDS = {
  blade:  { name: 'Ash-blade', plain: 'a long sword', arm: 'katana', hp: 12, pace: 3.1, strike: 'dash', near: 4.4, wind: 0.44, harm: 2, rest: 0.8, len: 0.26, trick: 'Runs you through in a straight line. Step aside at the last moment, then strike its back.' },
  spear:  { name: 'Reed-spear', plain: 'a spear', arm: 'yari', hp: 14, pace: 2.5, strike: 'thrust', near: 3.8, keep: 3.0, wind: 0.56, harm: 2, rest: 0.95, len: 0.24, trick: 'Keeps you at the point of its spear. Go round the point, never at it.' },
  glaive: { name: 'Grey glaive', plain: 'a glaive', arm: 'naginata', hp: 17, pace: 2.2, strike: 'sweep', near: 3.0, wind: 0.72, harm: 2, rest: 1.05, len: 0.30, trick: 'One wide sweep. Roll through it, or be well out of reach.' },
  brute:  { name: 'Stone-club', plain: 'a great studded club', arm: 'kanabo', hp: 24, pace: 1.7, strike: 'slam', near: 2.3, wind: 0.95, harm: 3, rest: 1.35, len: 0.35, guard: true, kbScale: 0.2, size: 1.22, trick: 'Turns every blow from the front. Its slam shakes the ground: get behind it while it recovers, or bring something that crushes.' },
  fan:    { name: 'Fan-dancer', plain: 'a war fan', arm: 'tessen', hp: 10, pace: 3.7, strike: 'flurry', near: 1.8, wind: 0.28, harm: 1, rest: 0.5, len: 0.36, dodge: true, trick: 'Slips aside as you swing, then cuts twice. Strike after its flurry, or stun it with the bell.' },
  archer: { name: 'Pale archer', plain: 'a bow', arm: 'yumi', hp: 8, pace: 2.6, strike: 'shoot', near: 13, keep: 9, wind: 0.85, harm: 1, rest: 1.1, len: 0.2, trick: 'Shoots from far off, and shoves you away with its bow if you crowd it. A blow timed well knocks its arrow from the air.' },
  shade:  { name: 'Shade', plain: 'a short blade and thrown stars', arm: 'tanto', loot: ['tanto', 'shuriken', 'kama', 'sai'], hp: 11, pace: 4.3, strike: 'flurry', near: 1.8, wind: 0.30, harm: 1, rest: 0.6, len: 0.36, dodge: true, vanish: true, trick: 'Comes out of the trees after dark, and never alone. Struck, it is gone in smoke, and then it is behind you: turn round.' },
  oni:    { name: 'Gokuen Shura', plain: 'an iron club taller than a man', arm: 'kanabo', hp: 44, pace: 2.05, strike: 'slam', near: 2.9, wind: 0.86, harm: 3, rest: 1.2, len: 0.42, kbScale: 0.12, size: 1.35, trick: 'His club breaks the ground for three paces round: leap it, or be behind him when it lands. He never hurries, and after each third of him is gone he is quicker.' },
};
// the old three and their cousins (the cousins are the old kinds with more to them: see spirit() below)
export const BEASTS = {
  wisp:    { name: 'Wisp', harm: 1, trick: 'A cold light that drifts at you. The lantern snuffs it.' },
  ember:   { name: 'Ember wisp', harm: 1, trick: 'Quick, and it bursts where it falls. Snuff it with the lantern, or step back after the blow.' },
  frost:   { name: 'Frost wisp', harm: 1, trick: 'Its touch puts frost in your legs for a while.' },
  greater: { name: 'Greater wisp', harm: 2, trick: 'Struck down, it comes apart into two. The lantern takes all of it at once.' },
  hopper:  { name: 'Stillstone', harm: 1, trick: 'A boulder that has learned to jump. Do not be where it lands.' },
  boulder: { name: 'Great stillstone', harm: 2, trick: 'Where it lands, the ground jumps for two paces round.' },
  still:   { name: 'Still one', harm: 2, trick: 'It raises its staff before it strikes. The bell holds it fast.' },
  thorn:   { name: 'Briar', harm: 2, trick: 'Bramble that has wound itself into a body, with an ember for a heart. Fast, and it burns well: use the lantern or an ember blade.' },
  elder:   { name: 'Elder still one', harm: 3, trick: 'An older, harder still one. Its blow costs more, and it does not tire.' },
};
export const TRAITS = { swift: 'swift', ironhide: 'iron-skinned', warded: 'warded', summoner: 'calls wisps to it', frost: 'frost-handed', volley: 'looses three at once', enraged: 'fiercer when hurt', mending: 'mends if left alone' };
const TIER = { hp: [1, 1.35, 1.75, 2.2, 2.7], harm: [0, 0, 1, 1, 2], pace: [1, 1.05, 1.1, 1.15, 1.2] };
const HUES = [[0.36, 0.37, 0.42], [0.22, 0.26, 0.44], [0.50, 0.18, 0.18], [0.26, 0.36, 0.26], [0.40, 0.24, 0.42], [0.52, 0.40, 0.20]], EYES = [[0.8, 0.95, 1.4], [0.7, 0.9, 1.6], [1.6, 0.6, 0.4], [0.8, 1.5, 0.8], [1.4, 0.8, 1.6], [1.6, 1.3, 0.5]];
const HUE_INK = ['#c9ccd6', '#9fb0ff', '#ff9a8a', '#a8e0a0', '#e0a8ff', '#ffd98a'];
const STRIKE_T = { dash: 0.26, thrust: 0.24, sweep: 0.30, slam: 0.36, flurry: 0.36, shoot: 0.2 };
// where each striking clip stands: [arm raised, the blow lands, seconds into the strike that it lands, where the strike leaves it]
const CLIP = { dash: [0.18, 0.32, 0.16, 0.45], thrust: [0.1, 0.22, 0.08, 0.6], sweep: [0.18, 0.32, 0.1, 0.5], slam: [0.2, 0.4, 0.12, 0.5], flurry: [0.15, 0.35, 0.06, 0.9], shoot: [0.6, 0.7, 0.03, 0.85] };
const mix = (a, b, t) => a + (b - a) * clamp(t, 0, 1);

// ---------------------------------------------------------------- a menace's card: checked, or written here
const NAMES = ['Kurozane', 'Sabigane', 'Yoiyami', 'Tsuyukusa', 'Fuyukaze', 'Tomoshibi', 'Usuzumi', 'Kusakage', 'Shimobashira', 'Yukiakari', 'Asatsuyu', 'Namioto', 'Oborozuki', 'Kareno', 'Minasoko', 'Usurai', 'Mizunowa', 'Kumoma', 'Michishiba', 'Shigarami',
  'Nagori', 'Ishidatami', 'Tsuchikure', 'Yuzutsu', 'Kiriame', 'Akigiri', 'Kawagiri', 'Shimoyo', 'Okibi'];
const ARMNAMES = ['Long Patience', 'Lamp at Dusk', 'Rain on Slate', 'the Ninth Winter', 'Quiet Thunder', 'Ford-Keeper', 'Rust and Honour', 'Moth-Wing', 'Evening Bell', 'Reed-Whisper', 'Hollow Moon', 'Second Frost', 'the Long Road', 'Ember-Petal', 'Still Water', 'Crane-Feather'];
const TALES = [
  { title: 'the Unrelieved', grudge: 'It was set to guard this road and never relieved. Its lord, and the war, are long gone.', rest: 'It needs to be told plainly that the watch is over, and that it kept faith.', hail: 'Halt. None pass without the word. Do you carry the word?', taunt: 'I have held this ground longer than you have lived.', low: 'Still standing. Still my post.', end: 'Relieved, at last. The watch is yours now.', calm: 'Your watch is over. You kept faith to the end.', spurn: ['Stand aside, old rust.', 'There is no word, and no lord either.'] },
  { title: 'who Ran', grudge: 'It fled a battle its friends did not, and has been ashamed for an age.', rest: 'It needs to hear that fear is no crime, and that it has come back at last.', hail: 'Do not look at me. I know what I am.', taunt: 'I will not run again!', low: 'Was it like this for them?', end: 'Tell them I came back. In the end, I came back.', calm: 'Fear is no crime. You came back, and that is what counts.', spurn: ['A coward then, and a coward now.', 'Run again, why not?'] },
  { title: 'the Unnamed', grudge: 'It was promised a grave at home and left where it fell. Nobody has said its name since.', rest: 'It needs a promise that a stone will be raised here, with its name on it.', hail: 'You walk on my grave and do not even know it.', taunt: 'Nobody said my name. Nobody!', low: 'Say it. Say my name.', end: 'A stone, with my name. That will do.', calm: 'I will raise a stone here, with your name cut deep.', spurn: ['The dead need no names.', 'Nobody remembers you. Nobody will.'] },
  { title: 'of the One Duel', grudge: 'It lived for a single duel, and its rival never came.', rest: 'It needs a bout fairly fought, or to hear that its rival waited too, on another road.', hail: 'At last. I have been ready since the plum blossomed. Draw.', taunt: 'Better! Again!', low: 'Good. Good! Finish it properly.', end: 'That was worth the wait.', calm: 'Your rival waited too, on the wrong road, and thought the same of you.', spurn: ['Nobody was ever coming.', 'You are not worth my staff.'] },
  { title: 'the Maker', grudge: 'It forged this weapon for a cruel master, and cannot forgive its own hands.', rest: 'It needs to hear that what it made may yet do some good, in kinder hands.', hail: 'Do you know what this has done? I do. I made it.', taunt: 'My hands made this. My hands!', low: 'Take it from me. Somebody take it.', end: 'Take it. Do better with it than I did.', calm: 'Give it to me. In kinder hands it may yet do some good.', spurn: ['Then you are as guilty as your master.', 'A fine weapon. Shame about the smith.'] },
  { title: 'who Watched the Water', grudge: 'It kept the flood watch, and slept, and the river came.', rest: 'It needs to be told that the valley lives, and that children play by the river again.', hail: 'The water is coming. Why will no one listen?', taunt: 'Run! All of you, run!', low: 'Too late. Always too late.', end: 'They are safe? Then let the river have me.', calm: 'The valley lives. Children play by the river again.', spurn: ['You slept. They drowned.', 'The river took them all, thanks to you.'] },
  { title: 'the Late', grudge: 'It carried a pardon to this valley, and came a day too late.', rest: 'It needs to hear that no one could have run faster, and that the one it failed bore it no grudge.', hail: 'I have a message. I have had it a very long time.', taunt: 'Let me pass. I am late!', low: 'Too slow. Again, too slow.', end: 'Delivered, then. At last I may sit down.', calm: 'No one could have run faster. You were forgiven long ago.', spurn: ['You were slow, and someone paid for it.', 'Nobody wants your message now.'] },
  { title: 'who Kept the Gate', grudge: 'It opened the gate to a friend, and the friend brought an army.', rest: 'It needs to hear that trusting a friend was not the wrong; the betrayal was.', hail: 'Friend or foe? No. Do not answer. They all say friend.', taunt: 'I will not open it again!', low: 'Was I a fool to trust?', end: 'Not my wrong. His. Then I can put down the key.', calm: 'Trusting a friend was no wrong. The betrayal was his, not yours.', spurn: ['You let them in. It is on you.', 'Only a fool opens a gate.'] },
  { title: 'the Last Teacher', grudge: 'It was the last master of its school, and fell before it could teach the final lesson.', rest: 'It needs a pupil: someone to watch the last form through, once, and remember it.', hail: 'Sit. Watch. No? Then you are like the rest.', taunt: 'Watch my feet! Does no one watch?', low: 'Did you see it? Tell me you saw.', end: 'You saw it. Then it is not lost.', calm: 'Show me the last form. I will watch, and I will remember.', spurn: ['Your school is dust, old one.', 'I have nothing to learn from you.'] },
  { title: 'who Missed the Harvest', grudge: 'It promised to be home for the harvest, and the war kept it forty autumns.', rest: 'It needs to hear that the harvest came in, and that a place was kept for it at the table.', hail: 'Is the rice in? Tell me. Is the rice in?', taunt: 'I am going home. Stand aside!', low: 'So far. It is so far.', end: 'They kept my place? Then I am home.', calm: 'The rice is in, and they kept your place at the table.', spurn: ['Your home forgot you long ago.', 'There is no harvest for the dead.'] },
];
// Turns whatever came back into a card the game can stage. Returns null if it is not usable at all.
export function checkMenace(raw, taken = []) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = KINDS[raw.kind] ? raw.kind : null, name = text(raw.name, 12, ''); if (!kind || !/^\p{L}[\p{L}\- ']{1,11}$/u.test(name) || taken.includes(name)) return null;      // a name is letters, and new
  const traits = [...new Set(Array.isArray(raw.traits) ? raw.traits : [])].filter(t => TRAITS[t] && (t !== 'volley' || kind === 'archer')).slice(0, 2);
  const grudge = text(raw.grudge, 170, ''), hail = text(raw.hail, 150, ''); if (!grudge || !hail) return null;
  const spurn = (Array.isArray(raw.spurn) ? raw.spurn : []).map(s => text(s, 90, '')).filter(Boolean).slice(0, 2), calm = text(raw.calm, 110, '');
  return { name, title: text(raw.title, 34, 'the Unquiet'), kind, traits, hue: Number.isFinite(+raw.hue) ? clamp(Math.round(+raw.hue), 0, 5) : 0, tier: Number.isFinite(+raw.tier) ? clamp(Math.round(+raw.tier), 1, 5) : 1,
    grudge, rest: text(raw.rest, 170, 'It needs to be told, kindly, that it may stop.'), hail, taunt: text(raw.taunt, 100, 'I do not yield.'), low: text(raw.low, 100, 'Not yet. Not yet.'), end: text(raw.end, 130, 'Then it is done.'),
    calm: calm && spurn.length === 2 ? calm : '', spurn: calm && spurn.length === 2 ? spurn : [], arm: text(raw.arm, 26, ''), temper: TEMPERS[raw.temper] ? raw.temper : pick(Object.keys(TEMPERS)), by: raw.by === 'claude' ? 'claude' : 'here' };
}
function builtin(n, tier, taken) {
  const t = TALES[(n * 7 + 2) % TALES.length], kind = Object.keys(KINDS)[(n * 7 + 3) % 6], free = NAMES.filter(x => !taken.includes(x));
  const traits = tier >= 2 ? [Object.keys(TRAITS).filter(x => x !== 'volley' || kind === 'archer')[(n * 3 + tier) % 7]] : [];
  return checkMenace({ ...t, name: free.length ? free[(n * 11 + 5) % free.length] : NAMES[n % NAMES.length], kind, traits, hue: (n * 2 + 1) % 6, tier, arm: ARMNAMES[(n * 3 + 1) % ARMNAMES.length], temper: Object.keys(TEMPERS)[(n * 5 + 1) % 6] }, []);
}
function buildBanner(col) {                                             // a war banner on its pole: where a menace has made its stand
  const mb = new MB(), W = [0.26, 0.19, 0.14], S = [0.42, 0.42, 0.40];
  mb.sw = -4; for (const [x, z, s] of [[0.3, 0.1, 0.3], [-0.25, 0.2, 0.24], [0.05, -0.3, 0.26]]) mb.box(x, 0.02, z, s, 0.3, s, S, mul(S, 1.1));
  mb.sw = -3; mb.limb([0, -0.3, 0], [0, 3.7, 0], 0.045, 0.035, W, 5); mb.limb([-0.03, 3.5, 0], [0.74, 3.5, 0], 0.025, 0.02, W, 4);
  mb.sw = 0.3; mb.box(0.4, 2.42, 0, 0.62, 2.1, 0.02, col); mb.box(0.4, 1.3, 0, 0.62, 0.1, 0.025, mul(col, 0.55));
  for (const zf of [0.013, -0.013]) for (let i = 0; i < 12; i++) {       // a plain pale disc on either face
    const a0 = i / 12 * 6.2832, a1 = (i + 1) / 12 * 6.2832, c0 = [0.4, 2.72, zf], p0 = [0.4 + Math.cos(a0) * 0.2, 2.72 + Math.sin(a0) * 0.2, zf], p1 = [0.4 + Math.cos(a1) * 0.2, 2.72 + Math.sin(a1) * 0.2, zf];
    if (zf > 0) mb.tri(c0, p0, p1, [0.93, 0.91, 0.85]); else mb.tri(c0, p1, p0, [0.93, 0.91, 0.85]);
  }
  mb.sw = 0;
  return mb.finish();
}

export function createFoes(Q) {
  const { X, H, U, sound } = Q, { S, R, toast } = X;
  const F = { KINDS, BEASTS, TRAITS, shots: [] };
  const meshes = {}, pool = [];
  const NIGHT = [2, 5, 1].map(h => ({ on: { head: { set: 4, hue: h }, body: { set: 4, hue: h }, arms: { set: 4, hue: h }, legs: { set: 4, hue: h } }, nohat: true, nocape: true }));
  const figure = (kind, hue, steel) => { if (kind === 'shade') return meshes['shade' + hue % 3] || (meshes['shade' + hue % 3] = X.cast.dress(R.mesh(buildPerson({ robe: [0.10, 0.10, 0.14], trim: [0.2, 0.2, 0.26], sash: [0.3, 0.1, 0.1], legs: [0.08, 0.08, 0.11], weapon: 'katana' })), 'hero', { hold: { weapon: 'katana', wlen: 0.72 }, outfit: () => NIGHT[hue % 3], style: { idle: 'guard' } })); const key = `${kind}/${hue}/${steel ? steel.join() : ''}`, c = HUES[hue]; const as = { blade: 'ash', spear: 'spear', glaive: 'glaive', brute: 'brute', fan: 'dancer', archer: 'archer', oni: 'oni' }[kind], hold = { weapon: KINDS[kind].arm, steel: steel || undefined }; return meshes[key] || (meshes[key] = X.cast.dress(R.mesh(buildPerson({ robe: c, trim: mul(c, 0.62), sash: mul(c, 0.5), legs: mul(c, 0.55), long: true, mask: [0.93, 0.93, 0.89], eyes: EYES[hue], weapon: KINDS[kind].arm, steel: steel || undefined })), as, { hold, dye: hue ? hue * 0.8 - 2 : 0, style: { ...(kind === 'fan' ? { way: 'dancer' } : {}), idle: 'guard', walk: kind === 'brute' || kind === 'oni' ? 'walk_heavy' : kind === 'fan' ? 'walk_f' : 'walk', heavy: kind === 'brute' || kind === 'oni' } })); };
  const led = () => Q.sites.ledger;
  // how dangerous the road has become: it grows with every menace laid to rest, and is a step higher beyond the pass
  F.danger = () => clamp(1 + Math.floor(((led().foes | 0) + (led().calm | 0)) / 2) + (LAND ? 1 : 0) + (Q.path && Q.path.lv >= 14 ? 1 : 0), 1, 5);

  // ---------------------------------------------------------------- the Unquiet: one of them, stepping and striking
  const fxRing = (e, r, col, life = 0.45) => Q.fxAdd('ring', { x: e.x, y: e.y + 0.15, z: e.z, life, r0: 0.3, r1: r, col });
  function hitHero(e, reach, arc, kb) { if (!e.alt && (e.K.strike === 'slam' || e.K.strike === 'sweep') && Q.over()) return false;                                 // does this blow find the wayfarer? (a roll, a ward or a fan in mid-stroke may still turn it)
    const ax = H.x - e.x, az = H.z - e.z; if (Math.hypot(ax, az) > reach || (arc < 3.1 && Math.abs(Q.angDiff(Math.atan2(ax, az), e.yaw)) > arc)) return false;
    if (Q.hurt(e.harm, e.x, e.z, kb) && e.traits.includes('frost')) { H.slow = 2.6; Q.burst(H.x, H.y + 0.8, H.z, 6, [0.7, 1.0, 1.6], 2); } return true;
  }
  // the shades: gone in a puff of smoke, and out of another one behind you
  const smoke = (x, y, z) => { for (let i = 0; i < 8; i++) Q.fxAdd('puff', { x: x + (Math.random() - 0.5) * 0.9, y: y + 0.3 + Math.random() * 1.3, z: z + (Math.random() - 0.5) * 0.9, vx: (Math.random() - 0.5) * 1.6, vy: 0.7, vz: (Math.random() - 0.5) * 1.6, g: 0, life: 0.8, s: 0.46, col: [0.34, 0.34, 0.42] }); };
  const vanish = (e) => { e.hid = 0.75; e.vanT = 6 + Math.random() * 2; e.st = 'idle'; e.st_t = 0; sound.sfx('burn'); smoke(e.x, e.y, e.z); };
  function shadeStep(e, dt, d, dx, dz) {                                  // true while it does something the others do not
    e.vanT = Math.max(0, (e.vanT || 0) - dt); e.tossT = (e.tossT ?? 0.3) - dt; const want = Math.atan2(dx, dz);
    if (e.hid > 0) { if ((e.hid -= dt) <= 0) { for (const [b, r] of [[Math.PI, 1.9], [2.5, 2.1], [-2.5, 2.1], [1.6, 2.2], [-1.6, 2.2]]) { const a = H.yaw + b, x = H.x + Math.sin(a) * r, z = H.z + Math.cos(a) * r; if (Q.canStand(x, z, 0.4)) { e.x = x; e.z = z; break; } } e.y = Q.floorY(e.x, e.z); e.yaw = Math.atan2(H.x - e.x, H.z - e.z); e.cd = 0.5; sound.sfx('swing', 0); smoke(e.x, e.y, e.z); } return true; }
    if (e.st === 'toss') { e.st_t += dt; e.amp *= Math.max(0, 1 - dt * 9); e.yaw += Q.angDiff(want, e.yaw) * Math.min(1, dt * 9); if (!e.did && e.st_t > 0.42) { e.did = 1; sound.sfx('swing', 2); for (const o of e.tier >= 3 ? [-0.16, 0, 0.16] : [-0.07, 0.07]) loose(e, o, true); } if (e.st_t > 0.8) { e.st = 'idle'; e.cd = 0.5; } return true; }
    if (e.st === 'idle' && e.tossT <= 0 && d > 3.6 && d < 12 && !(e.stun > 0) && H.st !== 'dead' && Math.abs(Q.angDiff(want, e.yaw)) < 0.5) { e.st = 'toss'; e.st_t = 0; e.did = 0; e.tossT = 3 + Math.random() * 2; return true; }
    return false;
  }
  // after dark, once the wayfarer is somebody worth sending them after: two or three, out of the trees and not from in front
  let nightT = 40; function night(dt) {
    if (S.nightF < 0.7 || Q.path.lv < 4 || Q.room || Q.duels.on || H.st === 'dead' || Q.story.tr?.on || F.bossBar()) return; if (Q.story.safe(H.x, H.z) || (nightT -= dt) > 0) return; if (Q.E.some(e => !e.dead && Math.hypot(e.x - H.x, e.z - H.z) < 14)) { nightT = 6; return; }
    const n = Q.path.lv < 7 ? 1 : Q.path.lv < 13 ? 2 : 3, t = clamp(1 + Math.floor(Q.path.lv / 6), 1, 5); let k = 0; for (let i = 0; i < 30 && k < n; i++) { const a = H.yaw + Math.PI + (Math.random() - 0.5) * 3.4, r = 6 + Math.random() * 3, x = H.x + Math.sin(a) * r, z = H.z + Math.cos(a) * r; if (!Q.canStand(x, z, 0.5)) continue; const e = F.spawn('shade', x, z, { tier: t, hue: k, amb: 1, aggro: 24, quiet: true }); e.born = 1; e.cd = 0.8 + k * 0.7; smoke(x, Q.floorY(x, z), z); k++; }
    nightT = k ? 150 + Math.random() * 120 : 8; if (k) { sound.sfx('burn'); sound.sfx('dull'); toast(k > 1 ? 'Shapes drop out of the trees.' : 'A shape drops out of the trees.'); }
  }
  function loose(e, off = 0, star = false) {
    const yaw = e.yaw + off, sx = Math.sin(yaw), sz = Math.cos(yaw);
    F.shots.push({ x: e.x + sx * 0.6, y: e.y + 1.4, z: e.z + sz * 0.6, vx: sx * 13, vz: sz * 13, yaw, t: 0, harm: e.harm, frost: e.traits.includes('frost'), star, ally: e.ally ? e : null, obj: pool.pop() || R.object() });
  }
  // Following somebody: straight at them while the way is clear; round a tree, a wall or a rock by whichever side is open; and by a found path when that does not do either
  const free = (x, z, by) => { if (!Q.heroStand(x, z, 0.38)) return false; if (by) for (const t of by) if (Math.hypot(x - t.x, z - t.z) < t.r + 0.36) return false; for (const c of Q.stonesNear(x, z)) if (Math.hypot(x - c.x, z - c.z) < c.rr + 0.2) return false; return true; };
  const open = (e, a, r = 0.9) => free(e.x + Math.sin(a) * r, e.z + Math.cos(a) * r, e.by) && free(e.x + Math.sin(a) * r * 0.5, e.z + Math.cos(a) * r * 0.5, e.by);
  // it means to go at v and hardly moves: something is in the way that the look ahead did not see. Try to one side, then the other, wider each time
  const stall = (e, v, m, dt) => { if (m > v * 0.45) { e.stallT = Math.max(0, (e.stallT || 0) - dt * 2); if (!(e.sideT > 0)) e.tries = 0; return; } if ((e.stallT = (e.stallT || 0) + dt) < 0.22) return; e.stallT = 0; e.tries = ((e.tries || 0) + 1) % 7; e.bend = (e.tries % 2 ? 1 : -1) * (0.7 + 0.32 * e.tries); e.sideT = 0.5 + e.tries * 0.08; if (e.tries > 4) e.way = null; e.jam = Math.max(e.jam || 0, 0.8); };
  function heading(e, tx, tz, dt) {
    e.wayT = (e.wayT || 0) - dt; e.askT = (e.askT || 0) - dt; e.sideT = (e.sideT || 0) - dt; let a = Math.atan2(tx - e.x, tz - e.z), on = false;
    if ((e.scanT = (e.scanT || 0) - dt) <= 0) { e.scanT = 0.5; e.by = Q.things.filter(t => t.r && !t.gone && !t.hide && t.own !== e && Math.abs(t.x - e.x) < 3.5 && Math.abs(t.z - e.z) < 3.5); }
    if (e.way) { let w = e.way[e.wi]; while (w && e.by.some(t => Math.hypot(w.x - t.x, w.z - t.z) < t.r + 0.42)) w = e.way[++e.wi]; if (!w || e.wayT <= 0) e.way = null; else { if (Math.hypot(w.x - e.x, w.z - e.z) < 0.55) e.wi++; const u = e.way[e.wi]; if (u) { a = Math.atan2(u.x - e.x, u.z - e.z); on = true; } else e.way = null; } }
    if (e.sideT > 0 && open(e, a + e.bend, 0.6)) return a + e.bend; if (open(e, a, on ? 0.6 : 0.9)) return a;
    if ((e.jam = (e.jam || 0) + dt) > 0.7 && e.askT <= 0) { e.askT = 1.4; e.jam = 0; const f = X.findPath(e.x, e.z, tx, tz); if (f && f.pts.length > 2 && Math.hypot(f.pts[f.pts.length - 1].x - tx, f.pts[f.pts.length - 1].z - tz) < 4) { e.way = f.pts; e.wi = 1; e.wayT = Math.min(9, 2.5 + f.pts.length * 0.3); } }
    const s = e.bend < 0 ? -1 : 1; for (const k of [0.6, 1.1, 1.6, 2.1]) for (const q of [s, -s]) if (open(e, a + k * q)) { e.bend = k * q; e.sideT = 0.35; return a + k * q; } return a;
  }
  // How far one of them will follow: past these, for a few breaths together, it lets you go and walks home
  F.heading = heading; F.stall = stall;
  const LET = { far: 21, home: 38, bossFar: 27, bossHome: 64 };
  function tire(e, d, dt) {
    const out = Math.hypot(e.x - e.ax, e.z - e.az), past = d > (e.boss ? LET.bossFar : LET.far) || out > (e.boss ? LET.bossHome : LET.home); e.tiredT = past ? (e.tiredT || 0) + dt : Math.max(0, (e.tiredT || 0) - dt * 2);
    if (e.tiredT < 2.2 || e.homing) return; e.homing = true; e.hot = false; e.tiredT = 0; e.way = null; e.st = 'idle'; if (e.boss) e.quit?.(e);
  }
  function step(e, dt, d, dx, dz) {
    const K = e.K, has = (t) => e.traits.includes(t); if (K.vanish && shadeStep(e, dt, d, dx, dz)) return;
    if (e.wardT > 0 && (e.wardT -= dt) <= 0) { e.ward = 1; fxRing(e, 1.4, [1.6, 1.4, 0.8], 0.6); }
    if (has('mending') && (e.calmT += dt) > 4 && e.hp < e.maxHp && (e.mendT = (e.mendT || 0) + dt) > 2.2) { e.mendT = 0; e.hp = Math.min(e.maxHp, e.hp + 1); Q.burst(e.x, e.y + 1.2, e.z, 3, [0.7, 1.6, 0.8], 1.4); }
    e.y = Q.floorY(e.x, e.z); if (e.amb && d > 42) { e.dead = true; e.gone = true; return; }      // wandered off
    if (e.stun > 0) { e.stun -= dt; e.amp = 0; if (e.st === 'wind') { e.st = 'idle'; e.cd = 0.4; } return; }      // held fast: whatever it was about to do is forgotten
    const fury = has('enraged') && e.hp < e.maxHp * 0.4, sp = e.pace * (e.slow > 0 ? 0.55 : 1) * (fury ? 1.3 : 1), near = d < (e.aggro || 17) * Q.hazards.sight() * (Q.gates.has('wood') && !e.boss ? 0.55 : 1) && H.st !== 'dead', aggro = !e.homing && (near || (e.hot && H.st !== 'dead')); if (aggro) e.hot = true; if (H.st === 'dead') { if (e.hot && e.boss && !e.homing) { e.homing = true; e.way = null; e.st = 'idle'; } e.hot = false; } if (e.hot && !e.duel) tire(e, d, dt);
    const want = Math.atan2(dx, dz), turn = (rate) => { e.yaw += Q.angDiff(want, e.yaw) * Math.min(1, dt * rate); }, facing = () => Math.abs(Q.angDiff(want, e.yaw)) < 0.4;      // it squares up to you before it raises its arm
    const go = (ang, v) => { const x0 = e.x, z0 = e.z; Q.moveBody(e, Math.sin(ang) * v * dt, Math.cos(ang) * v * dt, 0.38); const m = Math.hypot(e.x - x0, e.z - z0) / Math.max(dt, 1e-4); e.amp += (Math.min(1.3, m / 3.4) - e.amp) * Math.min(1, dt * 8); e.ph += dt * (6 + m * 1.9); return m; }, chase = (v) => { stall(e, v, go(heading(e, H.x, H.z, dt) + (K.dodge && d < 9 ? Math.sin(e.t * 2.2) * 0.5 : 0), v), dt); };
    const still = () => { e.amp *= Math.max(0, 1 - dt * 9); }, rest = () => { e.st = 'rest'; e.st_t = 0; };
    e.cd = Math.max(0, e.cd - dt); e.slipT = Math.max(0, e.slipT - dt);
    if (e.boss) {                                                       // a menace does not stand and be beaten: after a few blows it breaks away, and answers at once
      if ((e.poiseT -= dt) <= 0) e.poise = 0;
      const crowded = K.strike === 'shoot' && d < 4.5 && e.slipT <= 0 && e.st === 'idle' && Math.hypot(e.x - e.ax, e.z - e.az) < 9;      // (an archer gives ground only so far from where it made its stand)
      if ((e.poise >= 4 || crowded) && e.st !== 'strike' && e.st !== 'slip') { e.poise = 0; e.st = 'slip'; e.st_t = 0; e.side = Math.random() < 0.5 ? 1 : -1; e.cd = 0; e.slipT = crowded ? 4 : 1.2; sound.sfx('roll'); }
    }
    if (e.burn > 0.4 && !e.boss && !e.duel && e.st === 'idle') {                      // on fire: nobody fights like that. To the river if it is near, or anywhere
      if ((e.madT = (e.madT || 0) - dt) <= 0) { e.madT = 0.5 + Math.random() * 0.5; let a = Math.random() * 6.28; for (let r = 2; r < 15; r += 2) for (let k = 0; k < 10; k++) { const q = k * 0.628; if (Q.floorY(e.x + Math.sin(q) * r, e.z + Math.cos(q) * r) < -0.5) { a = q; r = 99; break; } } e.madA = a; } e.yaw += Q.angDiff(e.madA, e.yaw) * Math.min(1, dt * 10); go(e.madA, e.pace * 1.7); return;
    }
    if (e.st === 'idle') {
      if (e.homing) {                                                    // on its way back to where it stood, mending as it goes; close in on it, or strike it, and it turns
        if (d < (e.boss ? 8 : 6) && H.st !== 'dead' && Math.hypot(e.x - e.ax, e.z - e.az) < 30) { e.homing = false; return; } const at = e.post || { x: e.ax, z: e.az }, left = Math.hypot(at.x - e.x, at.z - e.z); if (left < 1.0) { e.homing = false; e.hp = e.maxHp; e.home?.(e); return; }
        const a = heading(e, at.x, at.z, dt); e.yaw += Q.angDiff(a, e.yaw) * Math.min(1, dt * 7); stall(e, sp * 0.62, go(a, sp * 0.62), dt); if ((e.mendT = (e.mendT || 0) + dt) > 1.5 && e.hp < e.maxHp) { e.mendT = 0; e.hp = Math.min(e.maxHp, e.hp + 1); } return;
      }
      if (!aggro) { if (e.post && Math.hypot(e.post.x - e.x, e.post.z - e.z) > 0.8) { const a = Math.atan2(e.post.x - e.x, e.post.z - e.z); e.yaw += Q.angDiff(a, e.yaw) * Math.min(1, dt * 7); go(a, sp * 0.7); } else still(); return; }      // one of a retinue goes back to its post
      turn(7);
      if (K.dodge && e.slipT <= 0 && H.st === 'attack' && d < 3.3 && H.t < H.dur * 0.35) { e.st = 'slip'; e.st_t = 0; e.side = Math.random() < 0.5 ? 1 : -1; e.slipT = 1.9; }      // it sees the blow coming
      else if (K.strike === 'shoot') {
        if (d < K.keep - 2.5 && Math.hypot(e.x - e.ax, e.z - e.az) < 9) go(want + Math.PI, sp * 0.9); else if (d > K.near) chase(sp); else { go(want + 1.5708 * (e.side || (e.side = 1)), sp * 0.5); if (Math.random() < dt * 0.5) e.side = -e.side; }
        if (e.cd <= 0 && d <= K.near + 1 && facing() && Q.combat.may(e)) { e.st = 'wind'; e.st_t = 0; e.glint = false; e.alt = d < 2.8; Q.combat.took(e); }      // too close to shoot: it shoves you off with the bow instead
      } else {
        const reach = K.near * (K.size || 1), mine = e.cd <= 0.3 && Q.combat.may(e);
        if (!mine && d < reach + 3 && Q.combat.crowd(e)) { const [tx, tz] = Q.combat.ring(e, reach); if (Math.hypot(tx - e.x, tz - e.z) > 0.4) go(heading(e, tx, tz, dt), sp * 0.6); else still(); }      // not its turn: it stands round and waits
        else if (d > reach) chase(sp * (d > 12 ? 1.5 : d > 7 ? 1.2 : 1)); else if (K.keep && d < K.keep - 0.9) go(want + Math.PI, sp * 0.7); else still();
        if (mine && e.cd <= 0 && d <= reach + 0.4 && facing()) { e.st = 'wind'; e.st_t = 0; e.glint = false; Q.combat.took(e); if (K.strike === 'slam') Q.fxAdd('disc', { x: e.x, y: e.y + 0.08, z: e.z, life: e.windT, r0: 3.0 * (K.size || 1), r1: 3.0 * (K.size || 1), col: [1.6, 0.4, 0.3], a: 0.2 }); }
      }
    } else if (e.st === 'slip') { e.st_t += dt; turn(12); go(want + (K.strike === 'shoot' ? Math.PI + 0.6 * e.side : 2.0 * e.side), (K.strike === 'shoot' ? 17 : 11) * (1 - e.st_t / 0.3 * 0.6)); if (e.st_t >= 0.3) e.st = 'idle'; }      // aside and a little back; nothing lands on it while it moves (evade, below)
    else if (e.st === 'wind') {
      const wT = e.alt ? 0.34 : e.windT;
      e.st_t += dt; still(); if (e.st_t < wT * 0.7) turn(5);             // it commits before it strikes: the last moment is yours
      if (K.strike === 'shoot' && !e.alt) turn(9);                         // an archer follows you to the last
      if (!e.glint && e.st_t >= wT / (fury ? 1.25 : 1) - 0.3) { e.glint = true; Q.combat.glint(e, e.alt || K.strike !== 'slam'); }
      if (e.st_t >= wT / (fury ? 1.25 : 1)) {
        e.st = 'strike'; e.st_t = 0; e.did = 0; sound.sfx('swing', K.strike === 'slam' ? 0 : 2); if (e.alt) return;
        if (K.strike === 'sweep' || K.strike === 'flurry') Q.fxAdd('arc', { x: e.x, y: e.y + 1.3, z: e.z, yaw: e.yaw, life: 0.24, s: K.strike === 'sweep' ? 1.45 : 0.85, col: [1.2, 0.7, 1.6] });
        if (K.strike === 'shoot') { if (has('volley')) for (const o of [-0.22, 0, 0.22]) loose(e, o); else loose(e); }
      }
    } else if (e.st === 'strike') {
      e.st_t += dt; const t = e.st_t;
      if (e.alt) { if (!e.did && t >= 0.06) { e.did = 1; hitHero(e, 2.7, 1.3, 14); } if (t >= STRIKE_T.thrust) rest(); return; }
      if (K.strike === 'dash') { go(e.yaw, 14 * (1 - t / 0.26 * 0.5)); if (!e.did && hitHero(e, 1.25, 1.2, 5)) e.did = 1; }
      else if (K.strike === 'thrust') { if (t < 0.14) go(e.yaw, 7); if (!e.did && t >= 0.08) { e.did = 1; hitHero(e, 4.0, 0.34, 5); } }
      else if (K.strike === 'sweep') { if (!e.did && t >= 0.1) { e.did = 1; hitHero(e, 3.3, 1.9, 5.5); } }
      else if (K.strike === 'slam') { if (!e.did && t >= 0.12) { e.did = 1; sound.sfx('slam'); Q.shake = Math.max(Q.shake, 0.26); fxRing(e, 3.0 * (K.size || 1), [1.7, 0.9, 0.5]); hitHero(e, 3.0 * (K.size || 1), 3.2, 7); } }
      else if (K.strike === 'flurry') { if (t < 0.3) go(e.yaw, 2.5); if (e.did < 1 && t >= 0.06) { e.did = 1; hitHero(e, 2.0, 1.3, 3); } if (e.did < 2 && t >= 0.24) { e.did = 2; Q.fxAdd('arc', { x: e.x, y: e.y + 1.1, z: e.z, yaw: e.yaw, life: 0.2, s: 0.85, flip: true, col: [1.2, 0.7, 1.6] }); hitHero(e, 2.0, 1.3, 3); } }
      if (t >= STRIKE_T[K.strike]) rest();
    } else { e.st_t += dt; still(); if (e.st_t >= (e.alt ? 0.3 : K.rest * (fury ? 0.7 : 1))) { e.st = 'idle'; e.cd = e.alt ? 0.1 : 0.25 + Math.random() * 0.6; e.alt = false; } }
  }
  function draw(e, opaque) {
    if (e.hid > 0) return; const K = e.K, sk = e.alt ? 'thrust' : K.strike, A = e.alt ? 'thrust' : WEAPONS[K.arm].acts[2], dt = Q.dt || 0, s = FIG * 1.06 * (K.size || 1) * (e.boss ? 1.16 : 1) * e.born;
    const C = CLIP[sk], T = STRIKE_T[sk], t = e.st_t, wT = e.alt ? 0.34 : e.windT;      // the arm is up for the whole of the warning, and comes down as the blow counts
    e.reelT = e.flash > 0.1 ? 0.26 : Math.max(0, (e.reelT || 0) - dt);
    const pose = e.lie != null ? { act: 'down', u: e.lie } : e.say ? { act: 'talk' } : e.poseU != null ? { act: A, u: e.poseU } : e.stun > 0 ? { act: 'still_stun' } : e.block > 0 ? { act: 'mf_guard', fade: 0.04 } : e.reelT > 0 && e.st !== 'wind' && e.st !== 'strike' ? { act: 'hurt', fade: 0.04 } : e.st === 'toss' ? { act: 'swing1', u: Math.min(1, t / 0.8), fade: 0.08 } : e.st === 'wind' ? { act: A, u: C[0] * (1 - (1 - Math.min(1, t / (wT * 0.6))) ** 2), fade: 0.1 }
      : e.st === 'strike' ? { act: A, u: t < C[2] ? mix(C[0], C[1], t / C[2]) : mix(C[1], C[3], (t - C[2]) / (T - C[2])), fade: 0.02 } : e.st === 'rest' && t < 0.3 ? { act: A, u: mix(C[3], 1, t / 0.3), fade: 0.05 } : { amp: e.amp, phase: e.ph, stoop: e.st === 'rest' ? 0.22 : 0 };
    if (e.bumping) pose.bump = e.bump; const j = e.anim.pose(dt, pose), fury = e.traits.includes('enraged') && e.hp < e.maxHp * 0.4;
    const tint = e.flash > 0 ? [1.7, 1.7, 1.7, 0.7] : e.stun > 0 ? [0.55, 0.62, 0.95, 0.35 + 0.15 * Math.sin(Q.t * 20)] : e.st === 'wind' && !e.ally ? [1, 0.25, 0.25, 0.25 + 0.2 * Math.sin(Q.t * 30)] : e.burn > 0 ? [1.9, 0.8, 0.25, 0.35]
      : e.ward > 0 ? [1.6, 1.4, 0.8, 0.16 + 0.07 * Math.sin(Q.t * 4)] : e.slow > 0 ? [0.55, 0.8, 1.25, 0.3] : fury ? [1.4, 0.35, 0.3, 0.2] : null;
    e.obj.set(Q.scaled(M.trs(e.x, e.y, e.z, e.yaw), s, s, s), tint, 0, 4, e.amp, 0, j); opaque.push({ mesh: e.mesh, obj: e.obj, count: e.mesh.count });
  }
  const armor = (e, w) => {
    if (e.ward > 0 && !(w && w.temper === 'spirit')) { e.ward = 0; e.wardT = 7; fxRing(e, 1.8, [1.6, 1.4, 0.8]); return true; }      // a paper ward takes the blow, and is spent for a while
    if (w && Q.combat.parries(e, w)) return true;
    return !!e.K.guard && !(e.stun > 0) && (e.st === 'idle' || e.st === 'wind') && Math.abs(Q.angDiff(Math.atan2(H.x - e.x, H.z - e.z), e.yaw)) < 1.6;      // a stone-club's guard: only from behind, or while it recovers
  };
  // one of the Unquiet stands here. o: { tier, traits, hue, steel, boss, name ... }
  F.loose = loose;
  F.spawn = (kind, x, z, o = {}) => {
    const K = KINDS[kind] || KINDS.blade, tier = clamp(o.tier | 0 || 1, 1, 5), traits = (o.traits || []).filter(t => TRAITS[t]), swift = traits.includes('swift'), hp = Math.round(K.hp * TIER.hp[tier - 1] * (o.boss ? (K.guard ? 1.7 : K.strike === 'shoot' ? 4 : 3) : 1));
    const hue = o.hue ?? [0, 0, 1, 2, 4][tier - 1];
    return Q.spawn('foe', x, z, { bold: true, kind, K, tier, traits, hp, maxHp: hp, ax: x, az: z, rad: 0.5 * (K.size || 1), kbScale: (K.kbScale ?? 0.6) * (o.boss ? 0.5 : 1), faces: true, noDrop: true, st: 'idle', st_t: 0, cd: 0.7 + Math.random() * 0.8, slipT: 0, amp: 0, ph: 0, calmT: 0, wardT: 0,
      harm: K.harm + TIER.harm[tier - 1], pace: K.pace * TIER.pace[tier - 1] * (swift ? 1.3 : 1), windT: K.wind * (swift ? 0.85 : 1) * (o.boss && K.strike === 'shoot' ? 0.75 : 1), poise: 0, poiseT: 0, ward: traits.includes('warded') ? 1 : 0, calls: traits.includes('summoner') ? 2 : 0,
      anim: createPlayer({ idle: 'hero_idle', walk: 'hero_walk', run: 'hero_run' }), mesh: figure(kind, hue, o.steel), step, draw, armor, evade: (e) => e.st === 'slip' || e.hid > 0,
      onRing: (e) => { if (e.ward > 0) { e.ward = 0; e.wardT = 9; sound.sfx('shatter'); fxRing(e, 1.8, [1.6, 1.4, 0.8]); } e.stun = Math.max(e.stun || 0, e.boss ? 1.3 : 2.3); },
      onHurt: (e, dmg) => { e.calmT = 0; e.homing = false; e.hot = true; e.tiredT = 0; if (K.vanish && e.hp > 0 && !(e.vanT > 0) && !(e.stun > 0)) vanish(e); if (e.boss) { e.poise = (e.poise || 0) + 1; e.poiseT = 1.4; } if (traits.includes('ironhide') && dmg >= 2 && e.hp > 0) e.hp += 1;      // iron skin takes the edge off every heavy blow
        if (e.calls > 0 && e.hp > 0 && e.hp < e.maxHp * (e.calls === 2 ? 0.66 : 0.33)) { e.calls--; sound.sfx('chime', 6); for (const a of [1.2, 4.2]) F.spirit('wisp', e.x + Math.cos(a) * 2.2, e.z + Math.sin(a) * 2.2); }
        o.hurt?.(e, dmg); },
      onDead: (e) => { if (e.hp > 0.01) return; if (!e.boss) { for (let i = 0; i < 2 + tier * 2; i++) Q.drop('coin', e.x, e.z); if (tier >= 2 || Math.random() < 0.5) Q.drop('shard', e.x, e.z); if (H.hp < H.max && Math.random() < 0.4) Q.drop('blossom', e.x, e.z); } o.dead?.(e); },
      ...Object.fromEntries(Object.entries(o).filter(([k]) => !['tier', 'traits', 'hue', 'steel', 'hurt', 'dead'].includes(k))) });
  };
  // the old kinds and their cousins. variant: wisp | ember | frost | greater | hopper | boulder | still | elder
  F.spirit = (variant, x, z, o = {}) => {
    const t = clamp(o.tier | 0 || 1, 1, 5), more = TIER.harm[t - 1], tough = TIER.hp[t - 1];
    const V = {
      wisp: ['wisp', {}], hopper: ['hopper', {}], still: ['still', {}],
      ember: ['wisp', { speed: 3.3, tint: [1.9, 0.8, 0.3, 0.55], onDead: (e) => { if (e.snuffed) return; const at = { x: e.x, y: e.y, z: e.z }; Q.fxAdd('disc', { x: at.x, y: Q.floorY(at.x, at.z) + 0.08, z: at.z, life: 0.5, r0: 2.1, r1: 2.1, col: [1.9, 0.8, 0.3], a: 0.25 }); Q.after(0.5, () => { sound.sfx('burn'); Q.fxAdd('ring', { x: at.x, y: Q.floorY(at.x, at.z) + 0.2, z: at.z, life: 0.4, r0: 0.3, r1: 2.1, col: [2.0, 1.0, 0.3] }); if (Math.hypot(H.x - at.x, H.z - at.z) < 2.1) Q.hurt(1 + more, at.x, at.z, 4); }); } }],
      frost: ['wisp', { hp: 3, speed: 2.2, tint: [0.6, 0.9, 1.7, 0.5], onTouch: () => { H.slow = 3; } }],
      greater: ['wisp', { hp: 7, scale: 1.7, rad: 0.7, speed: 2.0, dmg: 2, onDead: (e) => { if (e.snuffed) return; for (const a of [0.6, 3.7]) F.spirit('wisp', e.x + Math.cos(a) * 0.9, e.z + Math.sin(a) * 0.9, { amb: e.amb ? 1 : 0 }); } }],
      boulder: ['hopper', { hp: 9, scale: 1.6, rad: 0.85, dmg: 2, slam: 2.6, leap: 3.6, kbScale: 0.4, onLand: (e) => { sound.sfx('dull'); Q.shake = Math.max(Q.shake, 0.12); Q.fxAdd('ring', { x: e.x, y: e.y + 0.12, z: e.z, life: 0.35, r0: 0.4, r1: 2.6, col: [0.9, 0.85, 0.8], a: 0.6 }); } }],
      thorn: ['still', { briar: true, hp: 9, scale: 1.12, rad: 0.45, speed: 3.1, dmg: 1, kbScale: 0.7, noStaff: true }],
      elder: ['still', { hp: 26, dmg: 3, speed: 2.6, tint: [1.2, 0.9, 0.4, 0.28] }],
    }[variant] || ['wisp', {}];
    const e = Q.spawn(V[0], x, z, { variant, ...V[1], ...o }); if (t > 1) { e.hp = Math.round(e.hp * tough); e.dmg = (e.dmg || (V[0] === 'still' ? 2 : 1)) + more; } return e;
  };
  // something for the valley between its trials. st: how many voices are awake; room: how much more unrest the valley will bear just now
  // (a wisp or a stillstone counts 1, their greater cousins and the Unquiet 2, a stone-club or an elder 3). Returns true if anything came.
  const WEIGHT = { wisp: 1, ember: 1, frost: 1, greater: 2, hopper: 1, thorn: 2, boulder: 2, still: 3, elder: 3, blade: 2, spear: 2, glaive: 2, fan: 2, archer: 2, brute: 3, shade: 2 };
  F.ambient = (x, z, st, night, room = 9) => {
    const D = F.danger(), u = Math.random(), ground = Q.canStand(x, z, 0.5), tier = clamp(Math.round(D - 0.9 + Math.random() * 1.2), 1, 5);
    let id;
    if (!Q.story.done) {                                                // while the tale is being told: the old two, with a cousin now and then as the year wakes
      const wisp = st >= 1 && Math.random() < (night ? 0.75 : 0.35);
      id = st >= 3 && night && u < 0.06 ? 'blade' : wisp ? (st >= 2 && u < 0.2 ? 'ember' : st >= 3 && u < 0.34 ? 'frost' : 'wisp') : st >= 3 && u < 0.16 ? 'boulder' : st >= 1 && u > 0.8 ? 'thorn' : 'hopper';
    } else id = u < 0.3 ? pick(D >= 3 ? ['ember', 'frost', 'greater', 'wisp'] : D >= 2 ? ['wisp', 'ember', 'frost'] : ['wisp', 'wisp', 'ember'])
      : u < 0.38 ? 'thorn' : u < 0.54 ? (D >= 2 && Math.random() < 0.5 ? 'boulder' : D >= 4 && Math.random() < 0.4 ? 'elder' : 'hopper')
      : night && Q.path.lv >= 5 && Math.random() < 0.25 ? 'shade' : pick(D >= 3 ? ['blade', 'spear', 'glaive', 'brute', 'fan', 'archer'] : D >= 2 ? ['blade', 'spear', 'archer', 'fan', 'glaive'] : ['blade', 'spear', 'archer']);
    if (WEIGHT[id] > room) id = WEIGHT[id] === 3 && room >= 2 && KINDS[id] ? 'blade' : Math.random() < 0.5 ? 'wisp' : 'hopper';      // too much for now: something lighter comes instead
    if (!ground && !['wisp', 'ember', 'frost', 'greater'].includes(id)) { if (Q.story.done) id = 'wisp'; else return false; }      // only what floats can come over water or rock
    const amb = WEIGHT[id];
    if (KINDS[id]) F.spawn(id, x, z, { amb, tier: Q.story.done ? tier : 1, traits: Q.story.done && tier >= 3 && Math.random() < 0.4 ? [pick(['swift', 'ironhide', 'warded', 'enraged'])] : [] });
    else F.spirit(id, x, z, { amb, tier: Q.story.done ? tier : 1 });
    return true;
  };
  // every adversary laid to rest is one the wayfarer now knows: the journal keeps what was learned
  F.fell = (e) => { const id = e.kind || e.variant || e.type; if ((KINDS[id] || BEASTS[id]) && !led().known.includes(id)) { led().known.push(id); Q.after(0.8, () => toast(`${(KINDS[id] || BEASTS[id]).name}: now in your journal, under Finds.`)); } };

  // ---------------------------------------------------------------- arrows in the air
  function stepShots(dt) {
    for (const s of F.shots) {                                          // (only the moving part of a swing knocks one down: it has to be timed)
      s.t += dt; s.x += s.vx * dt; s.z += s.vz * dt; s.y = Math.max(s.y, heightAt(s.x, s.z) + 0.9); if (s.ally) { if (!Q.band.shots(s, dt) && (s.t > 1.7 || X.solid(Math.floor(s.x), Math.floor(s.z)))) s.gone = true; continue; } const dd = Math.hypot(H.x - s.x, H.z - s.z);
      if (dd < 1.7 && H.st === 'attack' && H.t > H.dur * 0.1 && H.t < H.dur * 0.6 && Math.abs(Q.angDiff(Math.atan2(s.x - H.x, s.z - H.z), H.yaw)) < 1.3) { s.gone = true; F.cut = (F.cut | 0) + 1; sound.sfx('clank'); Q.burst(s.x, s.y, s.z, 4, [1.5, 1.5, 1.7], 2.5); }      // struck from the air
      else if (dd < 0.6) { s.gone = true; if (Q.hurt(s.harm, s.x - s.vx, s.z - s.vz, 3) && s.frost) H.slow = 2.6; }
      else if (s.t > 1.7 || X.solid(Math.floor(s.x), Math.floor(s.z))) { s.gone = true; Q.burst(s.x, s.y, s.z, 3, [0.9, 0.8, 0.6], 1.5); }
    }
    F.shots = F.shots.filter(s => { if (s.gone) pool.push(s.obj); return !s.gone; });
  }

  // ---------------------------------------------------------------- menaces: named, with a grudge and words of their own
  const fresh = () => ({ cur: null, n: 0, next: LAND ? 30 : 100, log: [] });
  let ms = fresh(), lair = null, asked = false;
  const allowed = () => !!LAND || Q.story.done;                           // at home, not until the year turns again: the tale has trials enough of its own
  const taken = () => [...ms.log.map(l => l.name), ...(led().fallen || []).map(l => l[0])];
  function lairSpot() {
    const sy = Q.story;
    for (let k = 0; k < 90; k++) {
      const a = Math.random() * 6.2832, r = 30 + Math.random() * 42, x = Math.floor(clamp(H.x + Math.cos(a) * r, 8, N - 8)) + 0.5, z = Math.floor(clamp(H.z + Math.sin(a) * r, 8, N - 8)) + 0.5;
      if (!Q.canStand(x, z, 1.3) || X.kept(Math.floor(x), Math.floor(z)) || sy.safe(x, z) || Q.sites.safe(x, z) || Math.hypot(H.x - x, H.z - z) < 24) continue;
      { let open = 0; for (let a2 = 0; a2 < 6.2; a2 += 0.785) if (Q.canStand(x + Math.sin(a2) * 3.4, z + Math.cos(a2) * 3.4, 0.45)) open++; if (open < 5 && k < 60) continue; }      // room for a camp
      if (S.buildings.some(b => Math.hypot(b.x - x, b.z - z) < 12) || Object.values(Q.sites.st.at).some(p => Math.hypot(p[0] - x, p[1] - z) < 11) || Q.things.some(t => !t.gone && Math.hypot(t.x - x, t.z - z) < 4)) continue;
      if (X.findPath(H.x, H.z, x, z)) return { x, z };
    }
    return null;
  }
  // the banner and the one who waits under it
  function raise() {
    const m = ms.cur, c = m.card, K = KINDS[c.kind], col = mul(HUES[c.hue], 1.5), steel = TEMPERS[c.temper].steel;
    const yaw = Math.atan2(X.road.x - m.x, X.road.z - m.z), anim = createPlayer({ idle: 'hero_idle', walk: 'hero_walk' }), mesh = figure(c.kind, c.hue, steel);
    const banner = Q.add({ x: m.x - Math.cos(yaw) * 1.5, z: m.z + Math.sin(yaw) * 1.5, yaw, mesh: meshes['banner' + c.hue] || (meshes['banner' + c.hue] = R.mesh(buildBanner(col))), r: 0.3 });
    const fig = Q.add({ x: m.x, z: m.z, yaw, draw: (t, opaque) => { if (m.st !== 'waiting') return; const want = Math.atan2(H.x - t.x, H.z - t.z), d = Math.hypot(H.x - t.x, H.z - t.z); if (d < 14) t.yaw += Q.angDiff(want, t.yaw) * 0.05;
      const s = FIG * 1.06 * (K.size || 1) * 1.16, j = anim.pose(Q.dt || 0, { amp: 0, phase: 0, look: d < 12 ? clamp(Q.angDiff(want, t.yaw), -1, 1) : null }); t.obj.set(Q.scaled(M.trs(t.x, t.y, t.z, t.yaw), s, s, s), null, 0, 4, 0, 0, j); opaque.push({ mesh, obj: t.obj, count: mesh.count }); } });
    lair = { banner, fig }; X.keepClear(m.x, m.z, 4);
  }
  const strike = () => { if (lair) { lair.banner.gone = true; lair.fig.gone = true; lair = null; } };
  // its retinue: one or two lesser Unquiet at their posts beside the banner. Until they are laid to rest it will neither speak nor fight.
  const dismiss = (m) => { for (const e of m.guards || []) if (!e.dead) { e.dead = true; e.gone = true; } m.guards = []; };
  function muster(m) {
    const c = m.card, yaw = lair ? lair.fig.yaw : 0, kinds = ['blade', 'spear', 'glaive', 'fan', 'archer'].filter(k => k !== c.kind); m.guards = [];
    const posts = [];                                                   // beside the banner and a little forward, wherever there is ground to stand on
    for (const r of [3.4, 4.4, 2.6]) for (const da of [1.0, -1.0, 0.45, -0.45, 1.6, -1.6, 2.3, -2.3, 0, 3.1]) { const x = m.x + Math.sin(yaw + da) * r, z = m.z + Math.cos(yaw + da) * r; if (posts.length < m.left && Q.canStand(x, z, 0.45) && !posts.some(p => Math.hypot(p.x - x, p.z - z) < 2.4)) posts.push({ x, z }); }
    m.left = Math.min(m.left, posts.length);
    for (let i = 0; i < m.left; i++) {
      const at = posts[i];
      const e = F.spawn(kinds[(c.name.charCodeAt(0) + i * 2) % kinds.length], at.x, at.z, { tier: Math.max(1, c.tier - 1), hue: c.hue, aggro: 11, post: at, quiet: true, yaw,
        dead: () => { m.left = Math.max(0, m.left - 1); if (!m.left && ms.cur === m) Q.after(2.6, () => { if (ms.cur === m && m.st === 'waiting') toast(`${c.name} stands alone under its banner now.`); }); X.persist(); } });
      e.born = 1; m.guards.push(e);
    }
  }
  function arrive() {
    const at = lairSpot(); if (!at) { ms.next = 45; return; }
    const tier = clamp(F.danger() + (ms.n % 3 === 2 ? 1 : 0) - (Q.story.done || LAND ? 0 : 1), 1, 5), n = ms.n + (LAND ? LAND.seed % 97 : 0) + (led().foes | 0) + (led().calm | 0);
    ms.cur = { card: (LAND && LAND.menace && !ms.n && checkMenace({ ...LAND.menace, tier }, taken())) || builtin(n, tier, taken()), x: at.x, z: at.z, st: 'waiting', left: tier >= 3 ? 2 : 1 }; ms.n++; raise();
    toast(`Word comes of a menace in the valley: ${ms.cur.card.name} ${ms.cur.card.title}.`); sound.sfx('toll'); X.persist(); compose(ms.cur, tier);
  }
  // ask Claude for this menace's card; it replaces the one made here only if it arrives, passes the check, and the wayfarer has not yet met it
  async function compose(m, tier) {
    if (!Q.talk?.write || m.card.by === 'claude') return;
    const shape = '{"name":"","title":"","kind":"","traits":[],"hue":0,"grudge":"","rest":"","hail":"","taunt":"","low":"","end":"","calm":"","spurn":["",""],"arm":"","temper":""}';
    const out = await Q.talk.write([`You are writing one small piece of a gentle adventure game set in a Japanese river valley called ${LAND ? LAND.name : 'Kawabe'}, in an old Japan that never was: a "menace". It is one of the Unquiet, the masked remnant of an old warrior, who has come to haunt the valley. The player (the wayfarer) may fight it, or talk it into resting.`,
      'Reply with JSON only: no prose before or after, no code fence. Exactly this shape: ' + shape,
      `name: one original Japanese-style name, at most 10 letters, not one of: ${[...NAMES.slice(0, 5), ...taken()].join(', ')}. No real people, and no one from existing stories, films or games.`,
      'title: an epithet of at most 5 words, such as "the Unrelieved" (do not reuse that one).',
      'kind: what it fights with, one of: blade (a katana, it dashes), spear (keeps its distance), glaive (one wide sweep), brute (a great club, guards from the front), fan (a war fan, slips aside), archer (a bow).',
      `traits: none, one or two of: ${Object.keys(TRAITS).join(', ')} (volley is for archers only). hue: 0 to 5, the colour of its robe.`,
      'grudge: one sentence, at most 24 words: the old wrong or sorrow that keeps it here. Sad rather than wicked. rest: one sentence, at most 24 words: what it would need to hear, or be promised, to let go.',
      'hail: what it says as the wayfarer comes near, at most 22 words. taunt: said in the middle of the fight, at most 14 words. low: said when nearly beaten, at most 14 words. end: its last words as it comes to rest, at most 20 words.',
      'calm: one thing the wayfarer could say that would give it what it needs, at most 16 words. spurn: two things the wayfarer might say that would only anger it, each at most 12 words.',
      `arm: a name for its weapon, at most 3 words. temper: one of ${Object.keys(TEMPERS).join(', ')}.`,
      'Keep it gentle: no gore, no cruelty, nothing frightening for a child. Plain words, no modern slang.',
      LAND ? `About this valley: ${LAND.intro}` : `In the valley now: ${Q.story.done ? 'the seasons turn freely again' : 'the valley is still under a hush, though some of its shrines are awake'}; it is ${X.weather.say()}; ${S.villagers.length} villagers.`].join('\n'), 45000);
    if (!out || ms.cur !== m || m.met || m.st !== 'waiting') return;
    let raw = null; try { raw = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)); } catch { return; }
    const card = checkMenace({ ...raw, tier, by: 'claude' }, taken()); if (!card) return;
    m.card = card; dismiss(m); strike(); raise(); X.persist();
  }
  const bark = (m, line) => toast(`${m.card.name}: \u201c${line}\u201d`), eye = (m) => { Q.eye = { x: m.x, z: m.z }; };
  function reward(m, how) {                                             // what it leaves: its weapon, and something for the road
    const c = m.card, K = KINDS[c.kind], tier = c.tier, mon = (how === 'fought' ? 30 : 15) + tier * 20, grade = [0, 1, 1, 2, 3][tier - 1];
    const full = Q.pack.found.length >= 8, id = Q.pack.addArm({ base: K.arm, temper: c.temper, name: c.arm, lore: `${c.name} ${c.title} carried this.`, from: c.name, grade }); H.mon += mon; Q.pack.add('shard', 2 + tier, true);
    if (full) Q.after(4, () => toast('Your pack could hold no more old arms: the least of them is left behind.'));
    ms.log.unshift({ name: c.name, title: c.title, how }); ms.log.length = Math.min(ms.log.length, 8); Q.sites.menace(c.name, c.title, how, c.kind);
    dismiss(m); ms.cur = null; ms.next = 150 + Math.random() * 120; strike(); X.persist();
    const scrap = Q.sites.curios?.reveal?.();
    return [`${mon} mon, ${2 + tier} hush shards, and what it carried: ${Q.pack.title(id)}. ${TEMPERS[c.temper].word}${scrap ? ' ' + scrap : ''}`, () => { U.card(Q.pack.title(id), how === 'fought' ? `${c.name} is laid to rest` : `${c.name} is at rest`, how === 'fought' ? 'Won' : 'Given'); sound.sfx('item'); if (how === 'fought') Q.after(2.4, () => { const L = Q.gear.roll({ tier, boss: true, hue: c.hue }).filter(l => l.piece); if (L.length && !U.dlg) Q.gear.offer(L, c.name, { text: `What ${c.name} wore lies in the ash, still whole: ${L.map(Q.gear.line).join(' and ')}.` }); }); }];
  }
  function yielded() { const m = ms.cur; if (!m) return; eye(m); m.st = 'gone'; sound.sfx('heal'); Q.burst(m.x, heightAt(m.x, m.z) + 1.2, m.z, 16, [1.3, 1.5, 1.9], 3); const [line, then] = reward(m, 'talked'); U.say([[m.card.name, m.card.end], ['', `It lays its weapon at your feet, and is gone like breath off a mirror. ${line}`]], then); }
  function duel() {
    const m = ms.cur; if (!m || m.st !== 'waiting') return; const c = m.card; m.st = 'fight'; m.said = 0; sound.sfx('dull');
    m.e = F.spawn(c.kind, m.x, m.z, { tier: c.tier, traits: c.traits, hue: c.hue, steel: TEMPERS[c.temper].steel, boss: true, quiet: true, yaw: lair ? lair.fig.yaw : 0, aggro: 30,
      hurt: (e) => { const f = e.hp / e.maxHp; if (m.said < 1 && f < 0.62) { m.said = 1; bark(m, c.taunt); } else if (m.said < 2 && f < 0.28) { m.said = 2; bark(m, c.low); } },
      dead: () => { m.won = true; m.st = 'gone'; sound.sfx('kill'); Q.burst(m.e.x, m.e.y + 1, m.e.z, 18, [1.3, 1.5, 1.9], 4.5); const [line, then] = reward(m, 'fought'); Q.after(0.9, () => U.say([[c.name, c.end], ['', `It comes apart into ash and petals. ${line}`]], then)); } });
    m.e.born = 1; m.e.quit = () => { bark(m, m.said > 1 ? 'Go, then. I need my breath.' : 'Run, if you like. You know where I stand.'); toast(`${c.name} lets you go, and walks back to its banner.`); }; m.e.home = () => { if (ms.cur !== m || m.st !== 'fight') return; m.e.dead = true; m.e.gone = true; m.e = null; m.st = 'waiting'; m.away = true; };
  }
  // choosing what to say, when Claude cannot be asked: one of three things will let it rest
  function hear() {
    const m = ms.cur, c = m.card; eye(m); if (!c.calm) return U.say([['', c.grudge], [c.name, 'Enough talk.']], duel);
    const opts = [{ label: c.calm, act: yielded }, ...c.spurn.map(s => ({ label: s, act: () => U.say([[c.name, 'So. That is all you have for me.']], duel) }))].sort(() => Math.random() - 0.5);
    U.say([['', c.grudge], [c.name, c.hail]], null, [...opts, { label: 'Say nothing, and go', act: () => { m.away = true; } }]);
  }
  function parley() {
    const m = ms.cur, c = m.card; let out = ''; eye(m);
    Q.talk.menace({ id: `menace-${LAND ? LAND.id : 'home'}-${ms.n}`, name: c.name, title: c.title, grudge: c.grudge, rest: c.rest, hail: c.hail, arm: KINDS[c.kind].plain.replace(/^a /, ''), yield: () => { out = out || 'yield'; }, duel: () => { out = out || 'duel'; }, over: () => !!out },
      hear, () => { if (ms.cur !== m) return; if (out === 'yield') yielded(); else if (out === 'duel') duel(); else m.away = true; });
  }
  function encounter() {
    const m = ms.cur, c = m.card; m.met = true; m.away = false; eye(m); H.yaw = Math.atan2(m.x - H.x, m.z - H.z); H.vx = H.vz = 0; sound.sfx('dull'); U.card(c.name, c.title, 'A menace');
    U.say([[c.name, c.hail]], null, [{ label: 'Stand and fight', pri: true, act: duel }, { label: Q.talk.can() ? 'Speak with it' : 'Hear it out', act: () => (Q.talk.can() ? parley() : hear()) }, { label: 'Walk away', act: () => { m.away = true; } }]);
  }
  F.step = (dt) => {
    stepShots(dt); night(dt); const m = ms.cur;
    if (!m) { if (allowed() && !Q.story.tr?.on && (ms.next -= dt) <= 0) arrive(); return; }
    const d = Math.hypot(H.x - m.x, H.z - m.z);
    if (m.st === 'waiting') {
      const up = (m.guards || []).some(e => !e.dead);
      if (m.left > 0 && !up && d < 34 && H.st !== 'dead') muster(m); else if (up && d > 50) dismiss(m);      // the retinue is only there while there is someone to see it
      if (d > 13) m.away = m.warned = false;
      else if (!m.away && d < 7.5 && !U.dlg && Q.cut <= 0 && H.st !== 'dead') { if (m.left > 0) { if (!m.warned) { m.warned = true; toast(`${m.card.name} will not turn to you while its retinue stands.`); } } else encounter(); }
    }
    else if (m.st === 'fight' && !m.won && (!m.e || m.e.dead || Math.hypot(H.x - m.e.x, H.z - m.e.z) > (m.e.homing ? 40 : 46))) { if (m.e && !m.e.dead) { m.e.dead = true; m.e.gone = true; } m.e = null; m.st = 'waiting'; m.away = true; }      // the wayfarer fell, or fled: it goes back to its banner
  };
  F.draw = (opaque) => { for (const s of F.shots) { const a = s.star ? Q.mesh.star : Q.mesh.arrow; s.obj.set(M.trs(s.x, s.y, s.z, s.star ? Q.t * 22 : s.yaw), null); opaque.push({ mesh: a, obj: s.obj, count: a.count, noShadow: true }); } };
  F.waiting = () => !!(ms.cur && ms.cur.st === 'waiting');
  // what the Keeper has heard: where it stands, what keeps it, and what might let it rest
  F.keeperKnows = () => { const m = ms.cur, c = m.card; return [`${c.name} ${c.title}, they are calling it. It has raised its banner ${Q.story.bearing(m)}, and it carries ${KINDS[c.kind].plain}.`, `${c.grudge} I would not cross arms with it if words would do. ${c.rest}`]; };
  F.bossBar = () => { const m = ms.cur; return m && m.st === 'fight' && m.e && !m.e.dead && !m.e.homing ? [`${m.card.name} ${m.card.title}`, Math.max(0, m.e.hp / m.e.maxHp)] : null; };
  F.marks = () => { const m = ms.cur; return m && m.st !== 'gone' ? [{ id: 'menace', kind: 'menace', x: m.x, z: m.z, c: HUE_INK[m.card.hue], always: true, label: m.card.name, name: `${m.card.name} ${m.card.title}`, note: `A menace. ${m.card.grudge}` }] : []; };
  F.brief = (deep) => { const m = ms.cur; if (!m) return ''; const c = m.card; return `A menace has come into the valley and people are afraid of it: ${c.name} ${c.title}, one of the Unquiet (the masked remnant of an old warrior, with ${KINDS[c.kind].plain}). It waits under a banner ${Q.story.bearing(m)}. What is told of it: ${c.grudge}${deep ? ` What old people say would let it rest: ${c.rest}` : ''}`; };
  F.journalHTML = () => { const m = ms.cur; if (!m) return ms.log.length ? `<h3>Menaces</h3><p>${ms.log.map(l => `${esc(l.name)} ${esc(l.title)}, ${l.how === 'talked' ? 'talked into rest' : 'laid to rest'}`).join('. ')}.</p>` : ''; const c = m.card;
    return `<h3>A menace in the valley</h3><p><b>${esc(c.name)} ${esc(c.title)}</b>, ${esc(KINDS[c.kind].name.toLowerCase())}${c.traits.length ? ' (' + c.traits.map(t => TRAITS[t]).join(', ') + ')' : ''}. ${esc(c.grudge)} It waits under its banner, ${esc(Q.story.bearing(m))}${m.left > 0 ? ', with ' + (m.left > 1 ? 'two' : 'one') + ' of its retinue' : ''}. Fight it, or find the words that let it rest.</p>`; };
  F.save = () => ({ n: ms.n, next: Math.round(ms.next), log: ms.log, cur: ms.cur && ms.cur.st !== 'gone' ? { card: ms.cur.card, x: ms.cur.x, z: ms.cur.z, met: ms.cur.met ? 1 : undefined, left: ms.cur.left | 0 } : undefined });
  F.load = (d) => {
    if (ms.cur) dismiss(ms.cur); strike(); ms = fresh(); if (!d || typeof d !== 'object') return;
    ms.n = Number.isFinite(+d.n) ? Math.max(0, d.n | 0) : 0; ms.next = Number.isFinite(+d.next) ? clamp(+d.next, 5, 600) : ms.next;
    ms.log = (Array.isArray(d.log) ? d.log : []).filter(l => l && typeof l === 'object' && text(l.name, 12, '')).slice(0, 8).map(l => ({ name: text(l.name, 12, ''), title: text(l.title, 34, ''), how: l.how === 'talked' ? 'talked' : 'fought' }));
    const c = d.cur && checkMenace(d.cur.card, []); if (c && Number.isFinite(d.cur.x) && Number.isFinite(d.cur.z) && Q.canStand(d.cur.x, d.cur.z)) { ms.cur = { card: { ...c, by: d.cur.card.by === 'claude' ? 'claude' : 'here' }, x: d.cur.x, z: d.cur.z, st: 'waiting', met: !!d.cur.met, away: true, left: clamp(d.cur.left | 0, 0, 2) }; raise(); }
  };
  F.debug = { arrive, duel, encounter, hear, yielded, muster, get ms() { return ms; }, checkMenace, builtin };
  return F;
}
