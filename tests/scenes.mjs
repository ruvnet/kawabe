// The five scenes, played by a plain hand: each is begun from the page, driven, and has to come to its end.   ONLY=roofs,flight
export default async (p, shot) => {
  const only = (process.env.ONLY || 'roofs,flight,bamboo,fair,top').split(',');
  await p.evaluate(() => { localStorage.setItem('kawabe-wild', JSON.stringify({ seed: 794244, w: {} })); }); await p.reload(); await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 }); await p.waitForTimeout(2500);
  await p.evaluate(async () => { const q = window.__q; await q.bodyReady; q.story.T.step = 's0'; q.spawnT = 1e9; const m0 = q.U.move; q.U.move = () => window.__move || m0(); window.__quality.choose(+(window.__lq ?? 1), 1); });
  await p.evaluate(() => window.__q.scenes.panel(true)); await p.waitForTimeout(900); await p.screenshot({ path: 'out/sc_page.png' });
  for (const id of only) {
    await p.evaluate((id) => window.__q.scenes.start(id), id); await p.waitForFunction(() => window.__q.scenes.on, null, { timeout: 90000 }); await p.waitForTimeout(1200);
    const r = await p.evaluate(async (id) => { const q = window.__q, H = q.H, C = q.city, Z = q.scenes, log = [], t0 = performance.now(); let snap = 0;
      window.__bot = setInterval(() => { const U = q.U, run = Z.on; if (!run) return; U.dlg = null;
        const press = (k, v) => { U.held[k] = v; }, go = (x, z) => { const a = Math.atan2(x - H.x, z - H.z) - q.X.cam.yaw; window.__move = [Math.sin(a) * 1 * 1, -Math.cos(a)]; const c = Math.cos(q.X.cam.yaw), s = Math.sin(q.X.cam.yaw), dx = x - H.x, dz = z - H.z, l = Math.hypot(dx, dz) || 1; window.__move = [(c * dx - s * dz) / l, (-s * dx - c * dz) / l]; };
        if (id === 'roofs') { const [lx, lz] = C.into(H.x, H.z), P = C.site.city.houses.filter((h) => (h.row === 'west' || h.row === 'avenue') && h.x < 0), h = P.find((h) => h.z < lz - h.w * 0.35) || P[P.length - 1], [x, z] = C.at(h.x, h.z - h.w * 0.2); go(x, z); const a = C.floor(H.x, H.z), b = C.floor(H.x + Math.sin(H.yaw) * 1.3, H.z + Math.cos(H.yaw) * 1.3, H.y + 2); if (!H.hop && (b == null || Math.abs(b - a) > 0.35)) { press('j', true); q.leap(); } }
        else if (id === 'flight') { const l = Z.marks()[0]; if (l) go(l.x, l.z); else { const [x, z] = C.at(0, -67); go(x, z); } }
        else if (id === 'bamboo') { const e = q.E.filter((e) => !e.dead).sort((a, b) => Math.hypot(a.x - H.x, a.z - H.z) - Math.hypot(b.x - H.x, b.z - H.z))[0]; H.hp = H.max; if (e) { go(e.x, e.z); if (Math.hypot(e.x - H.x, e.z - H.z) < 2.6) q.harm(e, 3, 1, H); } else window.__move = [0, 0]; }
        else if (id === 'fair') { const t = q.things.find((t) => t.use?.label === 'Light' && !t.gone); if (t) t.use.act(); }
        else if (id === 'top') { if (!q.air.aloft && run.t > 3 && !run.flew) { q.air.wing(); } if (q.air.aloft) window.__move = [0, -1]; }
      }, 40);
      return new Promise((res) => { const tick = setInterval(() => { const [lx, lz] = C.into(H.x, H.z); log.push([+(Z.on?.t || 0).toFixed(1), +lx.toFixed(1), +lz.toFixed(1), +(H.y - C.y).toFixed(1), Z.on?.n ?? -1]); if (!Z.on || performance.now() - t0 > 150000) { clearInterval(tick); clearInterval(window.__bot); window.__move = null; res({ done: !Z.on, best: JSON.parse(localStorage.getItem('kawabe-scenes') || '{}')[id], log: log.filter((_, i) => i % Math.ceil(log.length / 14) === 0), hp: H.hp, own: q.air.own, scene: window.__k.S.scene }); } }, 500); }); }, id);
    console.log('T:', id, JSON.stringify(r)); await p.evaluate(() => { const q = window.__q; if (q.scenes.on) q.scenes.stop(true); q.air.mode = null; }); await p.waitForTimeout(600);
  }
};
