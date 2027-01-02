// Two functions given to one name of one object in one file: the second silently takes the first one's place. node tools/check/names.mjs
import fs from 'fs';
const dir = new URL('../../js/', import.meta.url).pathname; let bad = 0;
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.js')) continue; const s = fs.readFileSync(dir + f, 'utf8'), seen = new Map();
  for (const m of s.matchAll(/(^|[;{}]) *([A-Z][A-Za-z]{0,2})\.([A-Za-z]\w*) = (?:async )?(\([^()]*(?:\([^()]*\)[^()]*)*\)|[a-z]\w*) =>/gm)) {
    const line = s.slice(0, m.index).split('\n').length, indent = s.slice(s.lastIndexOf('\n', m.index + m[1].length - 1) + 1).match(/^ */)[0].length; if (indent > 2) continue;
    const key = m[2] + '.' + m[3], at = s.includes(`= ${key}; ${key} = `) ? null : seen.get(key);      // (kept and wrapped: meant)
    if (at != null && !(at === line)) { bad++; console.log(`${f}: ${key} at line ${at} and again at line ${line}`); } else if (at === line) { bad++; console.log(`${f}: ${key} twice at line ${line}`); } seen.set(key, line);
  }
}
console.log(bad ? `${bad} names given twice` : 'every name once'); process.exit(bad ? 1 : 0);
