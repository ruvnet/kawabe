// Blender without a window: one job at a time, each in a process of its own that starts from an empty file.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { MCP, ROOT, WORK } from './paths.mjs'; import { run } from './run.mjs';
let found = null, line = Promise.resolve(), n = 0; const SCRIPT = path.join(MCP, 'blender/run.py'), venv = path.join(MCP, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const isPython = (p) => /python[\d.]*(\.exe)?$/i.test(path.basename(p)), HELP = 'Blender was not found. Run `npm run setup` in the mcp folder (it downloads the bpy package, about 430 MB), or set KAWABE_BLENDER to your Blender program.';
export async function where() {
  if (found) return found; const tries = [process.env.KAWABE_BLENDER, fs.existsSync(venv) && venv, 'blender', ...(process.platform === 'darwin' ? ['/Applications/Blender.app/Contents/MacOS/Blender'] : []), 'python3'].filter(Boolean);
  for (const t of tries) { try { const r = isPython(t) ? await run(t, ['-c', 'import bpy;print("ver",bpy.app.version_string)'], { secs: 60 }) : await run(t, ['--version'], { secs: 60 }), v = /(?:ver|Blender) (\d+\.\d+\.\d+)/.exec(r.out); if (r.code === 0 && v) return found = { program: t, version: v[1], python: isPython(t) }; } catch { /* the next one */ } } throw new Error(HELP);
}
export const pythonWithBake = () => process.env.KAWABE_PYTHON || (fs.existsSync(venv) ? venv : 'python3');
export const job = (op, args, { secs = 300, signal } = {}) => { const go = async () => {
  signal?.throwIfAborted(); const b = await where(), base = path.join(WORK, `.job-${process.pid}-${++n}`), q = base + '.json', out = base + '.out'; fs.writeFileSync(q, JSON.stringify({ op, args, out }));
  try { const r = await run(b.program, b.python ? [SCRIPT, q] : ['-b', '--factory-startup', '-P', SCRIPT, '--', q], { secs, signal, cwd: WORK }); if (!fs.existsSync(out)) throw new Error('Blender stopped without an answer: ' + r.out.trim().split('\n').slice(-4).join(' | ')); const o = JSON.parse(fs.readFileSync(out, 'utf8')); if (!o.ok) throw new Error(o.error + (o.where && !/^(Value|Permission)Error/.test(o.error) ? ` (${o.where.join(' ').slice(0, 300)})` : '')); delete o.ok; return o; }
  finally { for (const f of [q, out, out + '.part']) fs.rmSync(f, { force: true }); } }; const p = line.then(go, go); line = p.catch(() => {}); return p; };

// ---- a finished model in the form the game draws (js/models3d.js): three times over, for near, further off and far
export async function forGame(name, glb, out, { near, middle, far, sheet, facing = '+z' }, { signal, onLine } = {}) {
  fs.mkdirSync(out, { recursive: true }); const r = await run(pythonWithBake(), [path.join(ROOT, 'tools/props/bake.py'), out, name, glb, facing, `${near}:${sheet},${middle}:${sheet / 2},${far}:${sheet / 4}`, 'emit=1'], { secs: 900, signal, onLine });
  if (r.code || !fs.existsSync(path.join(out, name + '.json'))) throw new Error('The three levels could not be made: ' + r.out.trim().split('\n').slice(-3).join(' | ')); const d = JSON.parse(fs.readFileSync(path.join(out, name + '.json'), 'utf8')), bytes = fs.readdirSync(out).filter(f => f.startsWith(name + '-')).reduce((a, f) => a + fs.statSync(path.join(out, f)).size, 0);
  return { proportions: d.size, levels: d.levels.map(l => ({ points: l.points, triangles: Math.round(l.faces / 3) })), KiB: Math.round(bytes / 1024) };
}
// packed small (tools/props/pack.py), as the game keeps them: two scripts and three pictures a model
const FILES = ['-0.js', '-f.js', '-0.webp', '-1.webp', '-2.webp'];
export function packed(out, name, { sheet = 2048, quality = 78 } = {}) {
  const dir = path.join(out, 'packed'), done = path.join(dir, name + '.json'); if (fs.existsSync(done) && fs.statSync(done).mtimeMs > fs.statSync(path.join(out, name + '.json')).mtimeMs && !arguments[2]) return dir; fs.mkdirSync(dir, { recursive: true });
  const r = spawnSync(pythonWithBake(), [path.join(ROOT, 'tools/props/pack.py'), out, name, dir, String(sheet), String(quality)], { encoding: 'utf8' }); if (r.status) throw new Error('The model could not be packed: ' + String(r.stderr || r.error).trim().split('\n').pop()); return dir;
}
export const piece = (out, name) => fs.readFileSync(path.join(packed(out, name), name + '.json'), 'utf8').trim();
// puts a model among the game's own files (or takes it out again)
export function install(name, out, remove, o) {
  const dir = path.join(ROOT, 'props'), pd = path.join(ROOT, 'js/propdata.js'), L = fs.readFileSync(pd, 'utf8').split('\n'), mine = (l) => l.startsWith(`  ${name}: `), had = L.some(mine), changed = [], keep = L.filter(l => !mine(l));
  if (remove) { if (!had) throw new Error(`The game has no model called ${name}`); for (const e of FILES) { const f = path.join(dir, name + e); if (fs.existsSync(f)) { fs.rmSync(f); changed.push('props/' + name + e); } } }
  else { const from = packed(out, name, o); keep.splice(keep.lastIndexOf('};'), 0, `  ${name}: ${fs.readFileSync(path.join(from, name + '.json'), 'utf8').trim()},`); for (const e of FILES) { fs.copyFileSync(path.join(from, name + e), path.join(dir, name + e)); changed.push('props/' + name + e); } }
  fs.writeFileSync(pd + '.part', keep.join('\n')); fs.renameSync(pd + '.part', pd); changed.push('js/propdata.js'); return { replaced: had && !remove, changed };
}
export const own = (name) => { const s = fs.readFileSync(path.join(ROOT, 'js/propdata.js'), 'utf8'); return s.split('\n').some(l => l.startsWith(`  ${name}: `)); };
