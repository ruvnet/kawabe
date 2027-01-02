// Where things are, and what may be touched.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const MCP = fileURLToPath(new URL('..', import.meta.url)), ROOT = path.resolve(process.env.KAWABE_ROOT || path.join(MCP, '..'));
export const WORK = path.resolve(process.env.KAWABE_MCP_WORK || path.join(MCP, 'work'));
fs.mkdirSync(WORK, { recursive: true });
export const inside = (p, dir) => { const r = path.relative(dir, p); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
// a file to read: in the game's folder, in the work folder, or in a folder the person who set this up has named (KAWABE_MCP_FILES, several with the system's separator)
export function readable(p) {
  const full = path.resolve(ROOT, p); if (!fs.existsSync(full)) throw new Error(`There is no file at ${p}`); const real = fs.realpathSync(full), may = [ROOT, WORK, ...(process.env.KAWABE_MCP_FILES || '').split(path.delimiter).filter(Boolean)].map(d => fs.realpathSync(path.resolve(d)));
  if (!may.some(d => inside(real, d))) throw new Error(`${p} is outside the folders this server may read. Copy it into mcp/work, or name its folder in KAWABE_MCP_FILES.`); return real;
}
export const NAME = /^[a-z][a-z0-9]{0,23}$/; export function room(name) { if (!NAME.test(name)) throw new Error('A model\'s name is 1 to 24 small letters and digits, and starts with a letter'); return path.join(WORK, name); }
export const rel = (p) => inside(p, ROOT) ? path.relative(ROOT, p) : p;
