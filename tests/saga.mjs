// the great places and the long story: visit one of each kind, read a record, hear a lord
export default async (p, shot) => {
  await p.waitForTimeout(2500);
  await p.evaluate(() => { localStorage.setItem('kawabe-wild', JSON.stringify({ seed: 794244, w: {} })); localStorage.removeItem('kawabe-saga'); localStorage.removeItem('kawabe-holds'); });
  await p.reload(); await p.waitForTimeout(6000); await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 });
  await p.evaluate(async () => { const q = window.__q; await q.bodyReady; q.story.T.step = 's0'; q.spawnT = 1e9; q.U.dlg = null; window.__quality.choose(2, 1); document.querySelector('#dlg').hidden = true; document.body.classList.remove('talk'); });
  const picks = await p.evaluate(() => { const B = window.__q.X.beyond, seen = {}; for (const m of B.marksNear(60, 60, 2600).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))) if (!seen[m.kind]) seen[m.kind] = { key: m.key, x: m.x, z: m.z, sx: m.sx, sz: m.sz, turn: m.turn }; return seen; });
  console.log(JSON.stringify(Object.fromEntries(Object.entries(picks).map(([k, m]) => [k, [Math.round(m.x), Math.round(m.z)]]))));
  for (const [kind, m] of Object.entries(picks)) {
    await p.evaluate(([m]) => { const q = window.__q, cam = window.__k.cam, a = m.turn * Math.PI / 4; q.U.dlg = null; document.querySelector('#dlg').hidden = true; document.body.classList.remove('talk'); q.place(m.x + Math.sin(a) * 15, m.z + Math.cos(a) * 15, a + Math.PI); cam.tyaw = cam.yaw = a + 0.35; cam.tdist = cam.dist = 30; cam.tpitch = cam.pitch = 0.3; }, [m]);
    await p.waitForTimeout(9000); await shot('m_' + kind);
  }
  const first = Object.values(picks)[0];
  console.log('read', await p.evaluate(async ([m]) => { const q = window.__q, a = m.turn * Math.PI / 4; q.place(m.sx + Math.sin(a) * 1.2, m.sz + Math.cos(a) * 1.2, a + Math.PI); await new Promise((r) => setTimeout(r, 6000));
    const t = q.things.filter((t) => t.use?.label === 'Read' && !t.gone).sort((a, b) => Math.hypot(a.x - q.H.x, a.z - q.H.z) - Math.hypot(b.x - q.H.x, b.z - q.H.z))[0]; if (!t) return 'no stone'; const d = Math.hypot(t.x - q.H.x, t.z - q.H.z); t.use.act(); return d.toFixed(1); }, [first]));
  await p.waitForTimeout(3000); await shot('s_read');
  for (let i = 0; i < 8; i++) { await p.evaluate(() => { const b = document.querySelector('#dopt button'); if (b) b.click(); else document.querySelector('#dlg').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }); await p.waitForTimeout(1200); if (await p.evaluate(() => document.querySelectorAll('#dopt button').length > 0)) break; }
  await shot('s_choice');
  await p.evaluate(() => { document.querySelector('#dopt button')?.click(); }); await p.waitForTimeout(2500);
  console.log('after', await p.evaluate(() => { const q = window.__q; return JSON.stringify({ state: q.saga.state, goal: q.goal?.text, html: q.saga.journalHTML().slice(0, 200) }); }));
  await p.evaluate(() => { document.querySelector('#mini').click(); }); await p.waitForTimeout(3500); await shot('s_map'); await p.evaluate(() => window.__q.U.journal(false));
  console.log('lord', await p.evaluate(async () => { const q = window.__q; q.U.dlg = null; q.saga.state.read = ['a', 'b', 'c', 'd', 'e', 'f']; q.saga.state.picks = [1, 1, 1, 1, 0, 0]; q.trade.meet({ id: 'x', name: 'Lord Test', saga: 1 }); await new Promise((r) => setTimeout(r, 1500)); return document.querySelector('#dlg').textContent.slice(0, 200); }));
  await p.reload(); await p.waitForTimeout(5000); await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 }); await p.waitForTimeout(3000);
  console.log('after reload', await p.evaluate(() => JSON.stringify(window.__q.saga.state)));
};
