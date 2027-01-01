// The look of the game from fixed places: TAG=name VIEWS=a,b LEVELQ=2
export default async (p, shot) => {
  const TAG = process.env.TAG || 'a', want = (process.env.VIEWS || '').split(',').filter(Boolean), lq = +(process.env.LQ || 2), sc = +(process.env.SC || 1);
  await p.evaluate(() => { localStorage.setItem('kawabe-wild', JSON.stringify({ seed: 794244, w: {} })); });
  await p.reload(); await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 }); await p.waitForTimeout(3000);
  await p.evaluate(async ([lq, sc]) => { const q = window.__q; await q.bodyReady; q.story.T.step = 's0'; q.spawnT = 1e9; window.__quality.choose(lq, sc); const S = window.__k.S; S.speed = 0; }, [lq, sc]);
  const V = {
    home_dusk: { min: 1085, home: 1, at: [0, 0], dist: 34, pitch: 0.25, yaw: 0.6 }, home_day: { min: 760, home: 1, at: [0, 0], dist: 34, pitch: 0.3, yaw: 0.6 }, home_night: { min: 1260, home: 1, at: [0, 0], dist: 34, pitch: 0.25, yaw: 0.6 },
    town_dusk: { g: [0, 0], min: 1100, stand: [0, 22], at: [0, 12], dist: 17, pitch: 0.12, yaw: 0 }, town_night: { g: [0, 0], min: 1230, wet: 0.9, stand: [0, 22], at: [0, 12], dist: 17, pitch: 0.12, yaw: 0 },
    castle_dusk: { g: [-1, 0], min: 1090, stand: [0, 44], at: [0, 34], dist: 22, pitch: 0.1, yaw: 0, ty: 4 }, castle_day: { g: [-1, 0], min: 760, stand: [0, 44], at: [0, 34], dist: 22, pitch: 0.1, yaw: 0, ty: 4 }, castle_high: { g: [-1, 0], min: 1090, stand: [0, 44], at: [0, 10], dist: 110, pitch: 0.5, yaw: 0.5 },
    ...(globalThis.VX || {}) };
  for (const [name, v] of Object.entries(V)) {
    if (want.length && !want.includes(name)) continue;
    await p.evaluate(async (v) => { const q = window.__q, k = window.__k, S = k.S; S.min = v.min; const W = q.X.weather; W.hold('kind', v.wx || 'clear'); if (v.se != null) { W.p = (v.se + 0.5) / 4; W.holdSeason = v.se; } W.settle(); W.now.wet = v.wet || 0; if (v.hv != null) S.hv = v.hv; if (v.day != null) S.day = v.day;
      if (v.g) { const g = await import('./js/geo.js'); if (!window.__B) { const m = await import('./js/beyond.js'); window.__B = m.createBeyond(794244, { WATER_Y: g.WATER_Y, riverDist: g.riverDist, homeHeight: g.homeHeight }); } const s = window.__B.greatAt(...v.g); window.__site = s; const [x, z] = s.at(...v.stand), [tx, tz] = s.at(...v.at); q.place(x, z, Math.atan2(tx - x, tz - z)); } }, v);
    await p.waitForTimeout(v.g ? 11000 : 1500);
    await p.evaluate((v) => { const q = window.__q, c = window.__k.cam, s = v.home ? null : window.__site; q.U.dlg = null; document.querySelector('#dlg').hidden = true; document.body.classList.remove('talk'); if (v.home) { window.__camHold = true; c.dist = v.dist; c.pitch = v.pitch; c.yaw = v.yaw; return; }
      window.__camHold = true; const [x, z] = s.at(...v.at); c.tx = x; c.tz = z; c.ty = s.y + (v.ty ?? 2); c.pitch = v.pitch; c.dist = v.dist; c.yaw = s.turn * Math.PI / 2 + v.yaw; c.rise = 0; c.pull = 1; c.gaze = 0; }, v);
    await p.waitForTimeout(3500); await p.evaluate(() => { if (!document.querySelector('#snapcss')) { const s = document.createElement('style'); s.id = 'snapcss'; s.textContent = 'body.snap > :not(#gl):not(#snapimg) { visibility: hidden !important }'; document.head.append(s); } document.body.classList.add('snap'); }); await shot(`${TAG}_${name}`); await p.evaluate(() => { document.body.classList.remove('snap'); document.querySelector('#snapimg')?.remove(); });
  }
};
