// two players at once: two browsers with nothing in common but a pretend `room` and `db`, kept here
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const args = ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--ignore-gpu-blocklist'];
export async function pair(names = ['Isla', 'Sam'], o = {}) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args }), rooms = new Map(), docs = o.docs || new Map(), pages = []; let errs = 0;
  const spread = (r) => { const L = [...(rooms.get(r) || new Map()).values()]; for (const q of pages) if (rooms.get(r)?.has(q.peer) || r === '') q.p.evaluate(([r, L]) => window.__roomIn?.(r, L), [r, L]).catch(() => {}); };
  for (const [i, name] of names.entries()) {
    const ctx = await b.newContext({ viewport: { width: o.w || 900, height: o.h || 560 }, ...(o.touch ? { hasTouch: true, isMobile: true } : {}) }), p = await ctx.newPage(), peer = 'peer' + i, by = 'user' + i, me = { p, peer, by, name, ctx }; pages.push(me);
    p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/404|favicon/.test(t)) { errs++; console.log(name, '[error]', t.slice(0, 400)); } }); p.on('pageerror', e => { errs++; console.log(name, '[pageerror]', String(e).slice(0, 300), String(e.stack).split('\n').slice(1, 4).join('|').slice(0, 300)); });
    await p.exposeFunction('__net', (op, a, c) => {
      if (op === 'set') { const r = rooms.get(a) || rooms.set(a, new Map()).get(a), was = r.get(peer)?.presence || {}, now = { ...was, ...c }; for (const k in now) if (now[k] == null) delete now[k]; const n = Buffer.byteLength(JSON.stringify(now)); me.big = Math.max(me.big || 0, n); if (n > 4096) { errs++; console.log(name, 'TOO BIG', n); } r.set(peer, { peer, by, kind: 'viewer', guest: i > 0, presence: now, at: Date.now() }); spread(a); return true; }
      if (op === 'leave') { rooms.get(a)?.delete(peer); spread(a); return true; }
      if (op === 'get') return docs.get(a) || null; if (op === 'put') { docs.set(a, c); return true; } if (op === 'list') return [...docs].filter(([k]) => k.startsWith(a + '/') && !k.slice(a.length + 1).includes('/')).map(([k, v]) => ({ id: k.split('/').pop(), d: v }));
    });
    await p.addInitScript(([peer, by, lvl]) => {
      localStorage.getItem('kawabe-gfx') || localStorage.setItem('kawabe-gfx', lvl); window.__hold = true; const R = new Map(), wrap = (L) => Object.freeze(L.map(q => ({ ...q, isMe: q.peer === peer, sameTab: q.peer === peer, updatedAt: q.at })));
      window.__roomIn = (r, L) => { const o = R.get(r); if (!o) return; const old = new Map(o.L.map(q => [q.peer, q])); o.L = wrap(L).map(q => { const w = old.get(q.peer); return w && JSON.stringify(w.presence) === JSON.stringify(q.presence) ? w : q; }); for (const f of o.on) f({ peers: o.L, joined: [], left: [], updated: [] }); };
      const make = (r) => { const o = { L: [], on: [] }; R.set(r, o); window.__net('set', r, {}); return { name: r, peers: () => o.L, onPeers: (f) => { o.on.push(f); return () => {}; }, presence: async (d) => { await window.__net('set', r, JSON.parse(JSON.stringify(d))); }, connected: () => true, leave: async () => { R.delete(r); await window.__net('leave', r); } }; };
      const snap = (d, id) => ({ id, exists: !!d, data: () => d || undefined }), db = { doc: (k) => ({ get: async () => snap(await window.__net('get', k), k), set: async (d) => { await window.__net('put', k, JSON.parse(JSON.stringify(d))); } }), collection: (k) => { const q = { limit: () => q, get: async () => ({ docs: (await window.__net('list', k)).map(e => snap(e.d, e.id)) }) }; return q; } };
      if (peer !== 'peer9') window.claude = { use: async (n) => (n === 'room' ? window.__lob || (window.__lob = { ...make(''), join: async (c) => make(c) }) : n === 'db' ? db : n === 'user' ? { id: async () => by } : null) };
    }, [peer, by, o.level || '0']);
    p.on('framenavigated', (f) => { if (f === p.mainFrame()) for (const r of rooms.values()) r.delete(peer); }); await p.goto('http://localhost:8765/index.html?g=6000'); await p.waitForFunction(() => window.__k && window.__q, null, { timeout: 120000 }); await p.evaluate((n) => { const q = window.__q; q.look2.name(n); q.spawnT = 1e9; }, name);
  }
  const land = async (me) => { await me.p.waitForFunction(() => window.__q && window.__q.company?.code && window.__q.loaded, null, { timeout: 150000 }); await me.p.waitForTimeout(2500); await me.p.evaluate(async () => { const q = window.__q; q.spawnT = 1e9; for (let i = 0; i < 12 && q.U.dlg; i++) { document.querySelector('#dlg').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await new Promise(r => setTimeout(r, 120)); } document.querySelector('#card')?.classList.remove('on'); }); };
  const shot = async (me, n) => { await me.p.evaluate(() => new Promise(res => { window.__snap = (u) => { let im = document.querySelector('#snapimg'); if (!im) { im = document.createElement('img'); im.id = 'snapimg'; im.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; document.body.insertBefore(im, document.querySelector('#foebars') || document.querySelector('#hud')); } im.onload = () => res(); im.src = u; }; })); await me.p.screenshot({ path: `./${n}.png` }); };
  return { b, pages, docs, rooms, land, shot, errs: () => errs };
}
