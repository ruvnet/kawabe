// go to the town and a castle: look from the gate, from above and at night; go in at a door and into the keep
export default async (p, shot) => {
  await p.waitForTimeout(3000);
  await p.evaluate(async () => { localStorage.setItem('kawabe-wild', JSON.stringify({ seed: 794244, w: {} })); });
  await p.reload(); await p.waitForTimeout(4000); await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 }); await p.waitForTimeout(3000);
  await p.evaluate(async () => { const q = window.__q; await q.bodyReady; q.story.T.step = 's0'; q.spawnT = 1e9; window.__quality.choose(2, 1); const S = window.__k.S; S.hv = 11; S.min = 640; S.speed = 0; });
  const goto = async (i, j, lx, lz, look) => p.evaluate(async ([i, j, lx, lz, look]) => { const q = window.__q; const g = await import('./js/geo.js'); if (!window.__B) { const m = await import('./js/beyond.js'); window.__B = m.createBeyond(794244, { WATER_Y: g.WATER_Y, riverDist: g.riverDist, homeHeight: g.homeHeight }); } const s = window.__B.greatAt(i, j); const [x, z] = s.at(lx, lz), [tx, tz] = s.at(look[0], look[1]); q.place(x, z, Math.atan2(tx - x, tz - z)); window.__site = s; return [s.key, s.kind, Math.round(x), Math.round(z)]; }, [i, j, lx, lz, look]);
  const cam = async (name, lx, lz, dist, pitch, yawOff, ty = 2) => { await p.evaluate(([lx, lz, dist, pitch, yawOff, ty]) => { const q = window.__q, c = window.__k.cam, s = window.__site; q.U.dlg = null; document.querySelector('#dlg').hidden = true; document.body.classList.remove('talk'); window.__camHold = true; const [x, z] = s.at(lx, lz); c.tx = x; c.tz = z; c.ty = s.y + ty; c.pitch = pitch; c.dist = dist; c.yaw = s.turn * Math.PI / 2 + yawOff; c.rise = 0; c.pull = 1; c.gaze = 0; }, [lx, lz, dist, pitch, yawOff, ty]); await p.waitForTimeout(3500); await shot(name); };
  console.log(JSON.stringify(await goto(0, 0, 0, 30, [0, 0]))); await p.waitForTimeout(9000);
  await cam('t_street', 0, 12, 30, 0.3, 0); await cam('t_above', 0, 0, 100, 0.85, 0.5);
  console.log(JSON.stringify(await p.evaluate(() => { const q = window.__q, E = [...q.towns.live.values()]; return { live: E.map((e) => [e.L.p.key, e.meshes.length, e.meshes.reduce((s, m) => s + m.count, 0), e.L.things.length, e.L.folk.length, e.L.blocks.length]) }; })));
  await p.evaluate(() => { window.__camHold = false; const q = window.__q; const E = [...q.towns.live.values()][0]; const t = E.L.things.find((t) => t.use?.label === 'Enter'); q.place(t.x, t.z, 0); }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const q = window.__q; const E = [...q.towns.live.values()][0]; const t = E.L.things.find((t) => t.use?.label === 'Enter'); t.use.act(); }); await p.waitForTimeout(5000); await shot('t_inside');
  console.log('room', await p.evaluate(() => window.__q.room && [window.__q.room.kind, window.__q.room.guests.map((g) => g.name)]));
  await p.evaluate(() => { const q = window.__q; q.rooms.leave(true); q.U.dlg = null; });
  console.log(JSON.stringify(await goto(-1, 0, 0, 50, [0, 0]))); await p.waitForTimeout(10000);
  await cam('c_court', 0, -2, 46, 0.62, 0.7); await cam('c_gate', 0, 24, 38, 0.22, 0, 5); await cam('c_above', 0, 0, 120, 0.7, 0.6); await cam('c_far', 0, 0, 165, 0.16, 0.4, 8);
  await p.evaluate(() => { window.__camHold = false; const q = window.__q, s = window.__site; const E = q.towns.live.get(s.key); const t = E.L.things.find((t) => t.use?.label === 'The keep'); q.place(t.x, t.z, s.turn * Math.PI / 2 + Math.PI); }); await p.waitForTimeout(3000); await shot('c_door');
  await p.evaluate(() => { const q = window.__q, s = window.__site; const t = q.towns.live.get(s.key).L.things.find((t) => t.use?.label === 'The keep'); t.use.act(); }); await p.waitForTimeout(5000); await shot('c_hall');
  console.log('hall', await p.evaluate(() => window.__q.room && window.__q.room.guests.map((g) => g.name)));
  await p.evaluate(() => { const q = window.__q; q.rooms.leave(true); q.U.dlg = null; document.querySelector('#mini').click(); }); await p.waitForTimeout(3000); await shot('c_map');
};
