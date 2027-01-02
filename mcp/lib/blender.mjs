// Blender without a window: one job at a time, each in a process of its own that starts from an empty file.
import fs from 'node:fs'; import path from 'node:path'; import { MCP, ROOT, WORK } from './paths.mjs'; import { run } from './run.mjs';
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
const b64 = (out, name, k) => fs.readFileSync(path.join(out, `${name}-${k}.bin`)).toString('base64');
export const pieces = (out, name) => ({ data: fs.readFileSync(path.join(out, name + '.json'), 'utf8').trim(), near: `export default '${b64(out, name, 0)}';\n`, far: { [`${name}-1`]: b64(out, name, 1), [`${name}-2`]: b64(out, name, 2) } });
// puts a model among the game's own files (or takes it out again)
export function install(name, out, remove) {
  const dir = path.join(ROOT, 'props'), pd = path.join(ROOT, 'js/propdata.js'), fj = path.join(dir, 'far.js'), L = fs.readFileSync(pd, 'utf8').split('\n'), mine = (l) => l.startsWith(`  ${name}: `), had = L.some(mine), far = JSON.parse(fs.readFileSync(fj, 'utf8').replace(/^export default /, '').replace(/;\s*$/, '')), changed = []; const keep = L.filter(l => !mine(l)); for (const k of [1, 2]) delete far[`${name}-${k}`];
  const write = (p, s) => { fs.writeFileSync(p + '.part', s); fs.renameSync(p + '.part', p); changed.push(path.relative(ROOT, p)); };
  if (remove) { if (!had) throw new Error(`The game has no model called ${name}`); for (const f of fs.readdirSync(dir)) if (f.startsWith(name + '-') && /^-\d(\.js|[cng]\.webp)$/.test(f.slice(name.length))) { fs.rmSync(path.join(dir, f)); changed.push('props/' + f); } }
  else { const p = pieces(out, name); keep.splice(keep.lastIndexOf('};'), 0, `  ${name}: ${p.data},`); Object.assign(far, p.far); for (const k of [0, 1, 2]) for (const e of 'cng') { const f = `${name}-${k}${e}.webp`; fs.copyFileSync(path.join(out, f), path.join(dir, f)); changed.push('props/' + f); } write(path.join(dir, name + '-0.js'), p.near); }
  write(pd, keep.join('\n')); write(fj, 'export default ' + JSON.stringify(far) + ';\n'); return { replaced: had && !remove, changed };
}
export const own = (name) => { const s = fs.readFileSync(path.join(ROOT, 'js/propdata.js'), 'utf8'); return s.split('\n').some(l => l.startsWith(`  ${name}: `)); };
