// The game as it lies in its folder: what there is, what uses what, what is written about it.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { ROOT, rel, inside } from './paths.mjs'; import { run } from './run.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8'); export const module_ = (n) => import(pathToFileURL(path.join(ROOT, 'js', n + '.js')).href);
const walk = (d) => fs.existsSync(path.join(ROOT, d)) ? fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(f => f.name.startsWith('.') || ['node_modules', 'target', 'out', '__pycache__'].includes(f.name) ? [] : f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]) : [];
const SERVED = ['index.html', 'LICENSE-kit.txt', 'js', 'css', 'cast', 'tex', 'ui', 'audio', 'vendor', 'video', 'voice', 'props'];
export const adrs = () => fs.readdirSync(path.join(ROOT, 'docs/adr')).filter(f => /^\d{4}-.*\.md$/.test(f)).sort().map(f => ({ number: f.slice(0, 4), title: read('docs/adr/' + f).split('\n')[0].replace(/^#\s*(\d+\.\s*)?/, ''), file: 'docs/adr/' + f }));
export const adr = (n) => { const a = adrs().find(a => +a.number === +n); if (!a) throw new Error(`There is no record ${n}. They run to ${adrs().at(-1).number}.`); return read(a.file); };
export const modules = () => fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort();
export function moduleMap(name) {
  if (!modules().includes(name)) throw new Error(`There is no js/${name}.js`); const s = read(`js/${name}.js`), lines = s.split('\n'), say = []; for (const l of lines) { if (l.startsWith('//')) say.push(l.slice(2).trim()); else if (say.length || l.trim()) break; }
  const uses = [...s.matchAll(/(?:import|export)\s[^'"`;]*?from\s*['"]\.\/([\w-]+)\.js['"]|import\(['"]\.\/([\w-]+)\.js['"]\)/g)].map(m => m[1] || m[2]), gives = [...s.matchAll(/^export\s+(?:async\s+)?(const|let|function\*?|class)\s+([\w$]+)(\([^)]*\))?/gm)].map(m => ({ kind: m[1].replace('let', 'const'), name: m[2], ...(m[3] && { takes: m[3].slice(0, 160) }), line: s.slice(0, m.index).split('\n').length }));
  const usedBy = modules().filter(m => m !== name && new RegExp(`['"]\\./${name}\\.js['"]`).test(read(`js/${m}.js`))), records = adrs().filter(a => read(a.file).includes(`js/${name}.js`)).map(a => `${a.number} ${a.title}`);
  return { file: `js/${name}.js`, about: say.join(' '), lines: lines.length, bytes: s.length, exports: gives, uses: [...new Set(uses)], used_by: usedBy, records };
}
export function overview() {
  const files = SERVED.flatMap(d => fs.existsSync(path.join(ROOT, d)) && fs.statSync(path.join(ROOT, d)).isFile() ? [d] : walk(d)), by = {}; let all = 0; for (const f of files) { const n = fs.statSync(path.join(ROOT, f)).size, k = f.includes(path.sep) ? f.split(path.sep)[0] : 'page'; by[k] ??= { files: 0, MiB: 0 }; by[k].files++; by[k].MiB += n / 1048576; all += n; } for (const k in by) by[k].MiB = +by[k].MiB.toFixed(2);
  const big = files.map(f => [f, fs.statSync(path.join(ROOT, f)).size]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([f, n]) => `${f} ${(n / 1048576).toFixed(1)} MiB`);
  return { root: ROOT, served: { files: files.length, MiB: +(all / 1048576).toFixed(1) }, limits_of_the_artifact_page: { files: 512, MiB: 256, MiB_for_one_file: 32, left: { files: 512 - files.length, MiB: +(256 - all / 1048576).toFixed(1) } }, folders: by, largest: big, modules: modules().length, records: adrs().length, tests: fs.readdirSync(path.join(ROOT, 'tests')).filter(f => f.endsWith('.mjs') && f !== 'run.mjs').map(f => f.slice(0, -4)) };
}
export function search({ pattern, where = 'js', context = 0, most = 40, plain = false }) {
  const dir = path.resolve(ROOT, where); if (!inside(dir, ROOT)) throw new Error('Only inside the game\'s folder'); if (pattern.length > 200) throw new Error('That pattern is too long'); let re; try { re = new RegExp(plain ? pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : pattern); } catch (e) { throw new Error('Not a regular expression: ' + e.message); }
  const files = (fs.statSync(dir).isFile() ? [path.relative(ROOT, dir)] : walk(path.relative(ROOT, dir) || '.')).filter(f => /\.(m?js|py|sh|html|css|md|json|rs|toml)$/.test(f) && fs.statSync(path.join(ROOT, f)).size < 3e6), hits = []; let more = 0;
  const cut = (l, at) => l.length <= 260 ? l : (at > 110 ? '…' : '') + l.slice(Math.max(0, at - 110), at + 150) + '…';      // (many lines of the game are very long: only the part round the find is given)
  for (const f of files) { const L = read(f).split('\n'); L.forEach((l, i) => { if (l.length > 60000) return; const m = re.exec(l); if (!m) return; if (hits.length >= most) { more++; return; } hits.push({ file: f, line: i + 1, text: cut(l.trim(), Math.max(0, m.index - (l.length - l.trimStart().length))), ...(context && { around: L.slice(Math.max(0, i - context), i + context + 1).map(s => cut(s, 0)) }) }); }); }
  return { hits, not_shown: more, files_looked_at: files.length };
}
// (plain `node --check file.js` lets broken modules pass: each is fed in as a module instead)
export async function syntax(signal) { const bad = []; for (const m of modules()) { const r = await run(process.execPath, ['--input-type=module', '--check'], { secs: 30, signal, input: read(`js/${m}.js`) }); if (r.code) bad.push({ file: `js/${m}.js`, error: r.out.split('\n').slice(0, 5).join('\n') }); } return { modules: modules().length, broken: bad }; }

// ---- what the game is made of, read from its own modules
const pairs = (o, f) => Object.entries(o).map(([id, v]) => ({ id, ...f(v) }));
export const CATALOGUES = {
  weapons: ['Every weapon, with its reach, speed and blows', async () => pairs((await module_('weapons')).WEAPONS, v => ({ name: v.name, reach: v.reach, seconds_a_blow: v.dur, blows: v.acts, adds: v.add }))],
  items: ['Everything that can be carried', async () => pairs((await module_('items')).ITEMS, v => ({ name: v.name, kind: v.cat, about: v.desc }))],
  places: ['Kinds of place in open country', async () => pairs((await module_('beyond')).KINDS_OF_PLACE, v => ({ name: v.name, paces_across: v.r * 2 }))],
  lands: ['Kinds of country', async () => { const r = await module_('regions'); return r.KINDS_OF_LAND.map((id, i) => ({ id, name: r.SAID[i][0], about: r.SAID[i][1] })); }],
  skills: ['The skill tree', async () => pairs((await module_('growth')).SKILLS, v => ({ name: v.name, branch: v.b, cost: v.cost, about: v.desc }))],
  knacks: ['What villagers can know and hand down', async () => (await module_('ways')).WAYS.map(w => ({ id: w.id, name: w.name, helps: w.dom, gain: w.gain, how_hard: w.hard, trades: w.from }))],
  customs: ['Customs, and the forms each can take', async () => pairs((await module_('ways')).CUSTOMS, v => ({ forms: v }))],
  discoveries: ['What a village can discover', async () => (await module_('society')).DISCOVERIES.map(d => ({ id: d.id, name: d.name, cost: d.cost, needs: d.needs, about: d.gives }))],
  weather: ['Kinds of weather', async () => pairs((await module_('weather')).KINDS, v => ({ name: v.name, cloud: v.cover, falls: v.fall, wind: v.wind, fog: v.fog }))],
  songs: ['Songs and instruments of the music house', async () => (await module_('songs')).SONGS.map(s => ({ id: s.id, title: s.title, instrument: s.inst, beats_a_minute: s.bpm, about: s.about }))],
  scenes: ['Playable scenes in the castle city', async () => (await module_('scenes')).LIST.map(s => ({ id: s.id, name: s.name, about: s.text }))],
  models: ['Modelled buildings and objects', async () => pairs((await fresh('propdata')).PROPDATA, v => ({ proportions: v.size, points: v.levels.map(l => l.points), triangles: v.levels.map(l => Math.round(l.faces / 3)) }))],
  sliders: ['Sliders of the character builder', async () => (await module_('kit')).SLIDERS.map(s => ({ id: s[0], name: s[1], tab: s[2] }))],
  hair: ['Ways of wearing hair in the character builder', async () => (await module_('kit')).STYLES.map((s, i) => ({ id: i, name: s[0] }))],
  bodies: ['Figures and animals with bodies of their own', async () => fs.readdirSync(path.join(ROOT, 'cast')).filter(f => f.endsWith('.js') && !/^(kit|hair|ez|sea|moves|gen)/.test(f)).map(f => ({ id: f.slice(0, -3), KiB: Math.round(fs.statSync(path.join(ROOT, 'cast', f)).size / 1024) }))] };
const fresh = (n) => import(pathToFileURL(path.join(ROOT, 'js', n + '.js')).href + '?' + fs.statSync(path.join(ROOT, 'js', n + '.js')).mtimeMs);
export async function catalogue(kind, find) { const q = CATALOGUES[kind]; if (!q) throw new Error(`No such list: ${kind}`); let L = await q[1](); if (find) { const f = find.toLowerCase(); L = L.filter(o => JSON.stringify(o).toLowerCase().includes(f)); } return { kind, about: q[0], count: L.length, entries: L }; }
export const text = (p) => read(p); export const has = (p) => fs.existsSync(path.join(ROOT, p));
export const licences = () => ['LICENSE-kit.txt', 'cast/kit-LICENSE.txt', 'cast/kit-NOTICE.txt', 'cast/sea-LICENSE.txt', 'cast/ez-LICENSE.txt', 'cast/hair-LICENSE.txt', 'voice/LICENSE.txt', 'docs/waveworks-LICENSE.txt'].filter(has).map(f => `## ${f}\n\n${read(f).split('\n').slice(0, 6).join('\n')}\n`).join('\n');
