// The cast: painted bodies given the game's skeleton (tools/skeleton): the wayfarer, the foes, the beasts, the Keeper, the old and the children made in Higgsfield (Tripo H3.5), and everybody
// else in the valley, who are the six of the player's Takenomori Collection 02 (koharu, suzu, chiyo, isamu, ren, gen; docs/adr/0038). Each comes in its own file, fetched when somebody who looks like that
// is first needed; until then (or if it cannot be read) the plain figure from js/people.js stands in. Nothing else in the game knows the difference: a plain figure's mesh is
// `dressed` in a body, and the renderer (js/gfx.js) then draws that body, bent by the person's puppet (js/puppet.js), and puts in its hands what the plain figure held. (docs/adr/0012, 0013)
import { buildPerson, splitHeld } from './people.js';
import { loadMoves, TOOL, LAN_R, LAN_L, BELL } from './puppet.js';
import { ACT } from './actions.js';
import { piecesOf, wayOf } from './armory.js';
import { importAgain } from './again.js';
import { suitFor, bare } from './suits.js';
import { paintHorse, BUILDS } from './coats.js';

const bytes = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
// Far off, a body is drawn with fewer corners, and a corner that is gone took its place on the paint with it. So every point also carries the colour the paint has round about it
// (as roots, the first of them negative: js/gfx.js), and the coarser bodies are coloured by that.
function tone(points, tri, skin) {
  const W = 256, c = document.createElement('canvas'); c.width = c.height = W; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(skin, 0, 0, W, W); const px = x.getImageData(0, 0, W, W).data, n = points.length / 32, sum = new Float32Array(n * 4), u16 = new Uint16Array(points.buffer), i16 = new Int16Array(points.buffer), i8 = new Int8Array(points.buffer);
  for (let k = 0; k < tri.length; k += 3) { const a = tri[k], b = tri[k + 1], d = tri[k + 2], u = (u16[a * 16 + 6] + u16[b * 16 + 6] + u16[d * 16 + 6]) / 196608, v = (u16[a * 16 + 7] + u16[b * 16 + 7] + u16[d * 16 + 7]) / 196608, o = (Math.min(W - 1, v * W | 0) * W + Math.min(W - 1, u * W | 0)) * 4; for (const q of [a, b, d]) { sum[q * 4] += px[o]; sum[q * 4 + 1] += px[o + 1]; sum[q * 4 + 2] += px[o + 2]; sum[q * 4 + 3]++; } }
  const root = (s, m) => Math.sqrt(Math.min(1, s / m / 255)); for (let i = 0; i < n; i++) { const m = sum[i * 4 + 3]; if (!m || i16[i * 16 + 3] || i8[i * 32 + 11] || i16[i * 16 + 15]) continue;      /* (an eye or an ember has its own) */ i16[i * 16 + 3] = -Math.max(0.01, root(sum[i * 4], m)) * 32767; i8[i * 32 + 11] = root(sum[i * 4 + 1], m) * 127; i16[i * 16 + 15] = root(sum[i * 4 + 2], m) * 32767; }
}
/* o: { paint: makes another skin of the one in the file;  shape: moves a point, and the bones with it } */
export async function readBody(R, BODY, o = {}) {
  const raw = new Uint8Array(await new Response(new Blob([bytes(BODY.mesh)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), cut = BODY.v * BODY.stride, total = BODY.i.reduce((a, b) => a + b, 0);
  if (raw.length !== cut + total * 2) throw new Error('the model is not the expected size');
  let skin = await createImageBitmap(new Blob([bytes(BODY.skin)], { type: 'image/webp' })); if (o.paint) skin = await o.paint(skin); const points = raw.slice(0, cut), joints = Float32Array.from(BODY.joints);
  if (o.shape) { const i16 = new Int16Array(points.buffer), S = 32767 / 2; for (let i = 0; i < BODY.v; i++) for (const k of [0, 12]) { const q = o.shape(i16[i * 16 + k] / S, i16[i * 16 + k + 1] / S, i16[i * 16 + k + 2] / S); for (let c = 0; c < 3; c++) i16[i * 16 + k + c] = Math.round(q[c] * S); } for (let j = 0; j < joints.length; j += 3) joints.set(o.shape(joints[j], joints[j + 1], joints[j + 2]), j); }
  tone(points, new Uint16Array(raw.slice(cut, cut + BODY.i[0] * 2).buffer), skin); const body = R.skinned(points, raw.slice(cut), BODY.i[0], BODY.stride, skin); let at = 0; body.lods = BODY.i.map(n => { const o = [at, n]; at += n; return o; }); body.painted = BODY.painted || 1; body.heavy = BODY.heavy || 1; body.parts = BODY.parts || null; body.joints = joints; body.grip = BODY.grip; body.tall = BODY.tall; body.rig = BODY.rig || null; if (o.keep) { const u16 = new Uint16Array(points.buffer), uv = new Float32Array(BODY.v * 2), jt = new Uint8Array(BODY.v); for (let i = 0; i < BODY.v; i++) { uv[i * 2] = u16[i * 16 + 6] / 65535; uv[i * 2 + 1] = u16[i * 16 + 7] / 65535; jt[i] = points[i * 32 + 16]; } body.own = { skin, uv, jt, idx: new Uint16Array(raw.slice(cut, cut + BODY.i[0] * 2).buffer) }; } else skin.close?.(); return body;
}
// how each arm is held: its shaft is where the other hand may take hold of it (metres from the grip, + towards the point);  carry: up, stood on end at the side; low, the point let down
const HELD = { staff: { shaft: [-0.55, 0.75], carry: 'up' }, naginata: { shaft: [-0.55, 0.70], carry: 'up' }, yari: { shaft: [-0.55, 0.70], carry: 'up' }, kanabo: { shaft: [-0.16, 0.16], carry: 'low' }, katana: { shaft: [-0.15, -0.09], carry: 'low' }, tessen: { shaft: null, carry: 'low' }, yumi: { shaft: null, carry: null, side: 'L' }, nito: { shaft: null, carry: 'low' } };
const SHOWN = { tool: TOOL, lanternR: LAN_R, lanternL: LAN_L, bell: BELL };
export function createCast(R) {
  // how the villagers of Collection 02 walk: a kimono allows a short step, a hakama or a monk's robe a longer one (stride, js/puppet.js)
  const GAIT = { koharu: { walk: 'walk_f', stride: 0.5 }, chiyo: { walk: 'walk_f', stride: 0.56 }, suzu: { walk: 'walk_f', stride: 0.8 }, isamu: { stride: 0.86 }, ren: { stride: 0.72 } };
  const all = {}, st = { loaded: 0, failed: 0, moves: false }; loadMoves().then(() => { st.moves = true; }).catch(e => { st.failed++; console.warn('the movements could not be read; the plain figures stand in:', e?.message || e); });
  // A body that does not arrive (a phone between two masts) is asked for again for as long as the game is open: after twenty seconds, then forty, and so on up to five
  // minutes apart, each time under another name, because a module that failed is remembered as failed. The plain figure stands in only until it comes.
  const bring = (name, b, o) => { let round = 0; const go = () => importAgain(`../cast/${name}.js${round ? `?round=${round}` : ''}`).then(m => readBody(R, m.BODY, o)).then(m => { b.mesh = m; st.loaded++; if (round) st.failed = Math.max(0, st.failed - 1); return m; }), later = () => { round++; setTimeout(() => go().catch(later), Math.min(300, 20 * 2 ** (round - 1)) * 1000); };
    return go().catch(e => { st.failed++; console.warn(`the body "${name}" could not be read yet; the plain figure stands in, and it is asked for again:`, e?.message || e); later(); return null; }); };
  // The dye turns a body's cloth round the colour wheel and cannot make it darker or duller, so each of the six has its own six turns, chosen by eye from a sheet of thirteen:
  // teal, russet, brown, olive and green for working clothes, no purple or pink. No turn is nought or near it: the colours each of the six was made in are kept for the six themselves (js/folk.js). tint(name, i) gives the i-th.
  const TINT = { gen: [2.6, -0.9, 3.0, -2.0, -2.6, -1.4], chiyo: [-1.6, -3.0, -2.5, -2.0, -1.2, 0.6], suzu: [-2.5, 3.0, 2.5, -2.6, 0.5, -2.4], koharu: [-1.6, -2.5, -3.0, -0.4, -2.7, -2.9], isamu: [-0.9, -3.0, -2.0, -1.2, -2.5, -1.6] };
  const tint = (name, i = 0) => (TINT[WAS[name] || name] || [0, 0.9, -1.2, 2.1, -0.5, 3.0])[(((i | 0) % 6) + 6) % 6];
  // the names the first villagers' bodies went by, kept for any stray caller: each now stands for one of the six
  const WAS = { farmer: 'gen', gate: 'gen', merchant: 'gen', wife: 'chiyo', woman: 'suzu' };
  const want = (name) => { name = WAS[name] || name; return all[name] || (all[name] = (() => { const b = { mesh: null }; b.ready = bring(name, b); return b; })()); };
  // a body for one person alone, whose paint may be changed (js/wardrobe.js)
  const own = (name) => { const b = { mesh: null }; b.ready = bring(name, b, { keep: true }); return b; };
  // a horse of a given coat and build, saddled or bare (js/coats.js). spec: { coat, build, bare, cloth, key }
  const horses = new Map(); function horse(spec) {
    const key = `${spec.key}/${spec.build || 'sturdy'}/${spec.bare ? 'bare' : 'tack'}/${spec.cloth || 0}`; let b = horses.get(key); if (b) return b; b = { mesh: null }; horses.set(key, b); const shape = BUILDS[spec.build]?.f || null;
    b.ready = importAgain('../cast/horse.js').then(m => readBody(R, m.BODY, { shape, paint: (skin) => paintHorse(skin, spec.coat, spec.bare, spec.cloth || 0) })).then(m => { const [T] = m.parts; m.lods = m.lods.map(([at, n], i) => { const [t, , u] = m.parts[i]; return spec.bare ? [at + t, n - t] : [at, n - u]; }); void T; if (shape && m.rig.seat) m.rig = { ...m.rig, seat: shape(...m.rig.seat) }; b.mesh = m; st.loaded++; return m; }).catch(e => { st.failed++; horses.delete(key); console.warn('a horse could not be read:', e?.message || e); return null; }); return b;
  }
  /* mesh: the plain figure.  o: { hold: the plain figure's own description, of which only what is in the hands is kept;  dye: how far round the wheel the cloth is turned;  style: { idle, walk, heavy };  outfit: a function that says what is worn just now, { on, nohat, nocape } (js/suits.js) } */
  function dress(mesh, name, o = {}) {
    name = WAS[name] || name; const b = o.body || want(name), h = o.hold || null, way = o.made ? wayOf(o.made) : !h ? null : h.weapon || (h.staff ? 'staff' : null), H = HELD[way] || {}, style = { idle: 'idle', walk: 'walk', way, carry: way ? H.carry : h?.cane ? 'cane' : null, ...(GAIT[name] || {}), ...(o.style || {}) }; let items, wore = false;
    mesh.as = { dye: o.dye || 0, style, get body() { const m = st.moves ? b.mesh : null, f = m && o.outfit && o.outfit(); return f ? bare(m, f.nohat, f.nocape) : m; }, get suit() { const f = o.outfit && b.mesh && o.outfit(); return f ? suitFor(R, f.on) : null; }, get more() { return o.more && b.mesh ? o.more() : null; }, get items() {
      if (items === undefined) { items = null; if (h) { const parts = splitHeld(buildPerson({ robe: [0.4, 0.4, 0.4], ...h, held: true })); items = { list: [], main: null, other: null }; for (const [kind, p] of Object.entries(parts)) { const it = { ...p, mesh: R.mesh(p.mesh), flag: SHOWN[kind] || 0, kind }; if (kind === 'main') { it.side = H.side || 'R'; it.shaft = H.shaft; items.main = it; } if (kind === 'tool') { it.shaft = [-0.2, 0.3]; items.other = it; } items.list.push(it); } } if (o.made) { items = items || { list: [], main: null, other: null }; for (const p of piecesOf(o.made)) { const it = { ...p, mesh: R.mesh(p.mesh), flag: 0 }; if (p.kind === 'main') items.main = it; items.list.push(it); } } }
      if (o.wear && b.mesh && !wore) { wore = true; items = items || { list: [], main: null, other: null }; for (const p of o.wear(b.mesh)) items.list.push({ ...p, mesh: R.mesh(p.mesh), flag: 0 }); }      // (what is worn is cut to the body's own size, so it waits for the body)
      return items;
    } }; return mesh;
  }
  // a drawn figure with a face that changes (js/toon.js). mood(): 'talk', 'grin' or nothing; he blinks by himself
  function toon(mesh, build, mood, style = {}) { let B = null, next = 2; mesh.as = { dye: 0, items: null, style: { idle: 'idle', walk: 'walk', way: null, carry: null, ...style }, get body() { if (!st.moves) return null; B = B || build(R); const t = performance.now() / 1000, m = mood(); if (t > next + 0.13) next = t + 1.6 + Math.random() * 3.4; return B.face(!B.seen ? (B.seen = 1, 0) : t > next && m !== 'grin' ? 1 : m === 'talk' ? (Math.sin(t * 21) + Math.sin(t * 13.3) > 0.15 ? 2 : 0) : m === 'grin' ? 3 : 0); } }; return mesh; }
  return { own, dress, toon, want, horse, st, tint };
}
