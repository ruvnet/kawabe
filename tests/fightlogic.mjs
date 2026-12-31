// The new fight rules, driven by hand (no drawing between steps): how many swing at once, balance breaking, the finishing stroke, turned blows, swordsmen's guard.
export default async (p, shot) => {
  await p.waitForFunction(() => window.__q && window.__k, null, { timeout: 120000 });
  const out = await p.evaluate(async () => {
    const q = window.__q, k = window.__k, H = q.H; await q.bodyReady; q.story.T.step = 's0'; q.spawnT = 1e9; q.U.dlg = null; window.__quality.choose(0, 1); document.querySelector('#dlg').hidden = true; document.body.classList.remove('talk');
    q.story.skip?.(); q.U.dlg = null;
    const W = [];  let best = null;
    for (let r = 0; r < 80 && !best; r += 2) for (let a = 0; a < 6.28 && !best; a += 0.3) { const x = H.x + Math.cos(a) * r, z = H.z + Math.sin(a) * r; let ok = true; for (let i = -7; i <= 7 && ok; i += 2) for (let j = -7; j <= 7 && ok; j += 2) if (!q.canStand(x + i, z + j, 0.5)) ok = false; if (ok && !q.things.some(t => !t.gone && t.r && Math.hypot(t.x - x, t.z - z) < 6)) best = [x, z]; }
    window.__arena = best || [H.x, H.z];
    const A = window.__arena, R = {};
    const clear = () => { for (const e of q.E) { e.dead = true; e.gone = true; } q.foes.shots.length = 0; q.update(1 / 30); };
    const reset = () => { q.U.dlg = null; document.querySelector('#dlg').hidden = true; document.body.classList.remove('talk'); q.cut = 0; q.U.paused = false; q.near = null; q.press1 = null; for (const v of window.__k.S.villagers) if (Math.hypot(v.x - A[0], v.z - A[1]) < 14) { v.x += 40; } clear(); q.place(A[0], A[1], 0); H.hp = H.max = 4000; H.st = 'free'; H.inv = 0; H.riposte = 0; q.stop = 0; q.slow = 0; };
    const spawn = (kind, dx, dz, o = {}) => { const e = q.foes.spawn(kind, A[0] + dx, A[1] + dz, { quiet: true, tier: 1, aggro: 40, ...o }); e.born = 1; return e; };
    // 1. three at once: how many ever swing together
    reset(); const three = [spawn('blade', -3, 4), spawn('spear', 3, 4), spawn('glaive', 0, 6)];
    let most = 0, starts = 0, hist = {}, prev = new Map(), spread = 0, n = 0;
    for (let i = 0; i < 900; i++) { H.inv = 1; q.update(1 / 30); const busy = three.filter(e => e.st === 'wind' || e.st === 'strike').length; most = Math.max(most, busy); hist[busy] = (hist[busy] || 0) + 1;
      for (const e of three) { if (e.st === 'wind' && prev.get(e) !== 'wind') starts++; prev.set(e, e.st); }
      if (i > 150 && i % 10 === 0) { const a = three.map(e => Math.atan2(e.x - H.x, e.z - H.z)).sort((x, y) => x - y); const gaps = a.map((v, j) => ((a[(j + 1) % 3] - v) + 6.2832) % 6.2832); spread += Math.min(...gaps); n++; } }
    R.group = { most, starts, hist, meanSmallestGapDeg: Math.round(spread / n * 57.3) };
    // 2. strike a blade until its balance breaks, then finish it
    reset(); H.dmg = 1; const e = spawn('blade', 0, 2); let presses = 0, broke = -1, guarded = 0; const h0 = e.hp; let lastBlock = 0;
    for (let i = 0; i < 1500 && !e.dead; i++) { H.inv = 1; if (e.broken > 0 && broke < 0) broke = presses; if (H.st === 'free') { H.yaw = Math.atan2(e.x - H.x, e.z - H.z); if (Math.hypot(e.x - H.x, e.z - H.z) < 2.6 || e.broken > 0) { if (e.broken > 0) break; q.press('a'); presses++; } else { e.x += (H.x - e.x) * 0.1; e.z += (H.z - e.z) * 0.1; } } q.update(1 / 30); if (e.block > lastBlock) guarded++; lastBlock = e.block || 0; }
    R.balance = { hp0: h0, hpAtBreak: e.hp, presses, broke, guarded, broken: +(e.broken || 0).toFixed(2), prompt: null };
    q.update(1 / 30); R.balance.prompt = document.querySelector('#hud') && [...document.querySelectorAll('button')].map(b => b.textContent.trim()).filter(t => /Finish|Strike/.test(t));
    const lv = JSON.stringify(q.path.xp ?? q.path.lv); q.press('a'); R.finish = { st: H.st, fin: !!H.w?.fin, slow: q.slow > 0 };
    for (let i = 0; i < 90 && !e.dead; i++) q.update(1 / 30); R.finish.dead = e.dead; R.finish.after = H.st; for (let i = 0; i < 90; i++) q.update(1 / 30); R.finish.end = [H.st, document.body.classList.contains('finishing')];
    // 3. a turned blow: guard raised at the glint
    let turned = 0, hurt = 0, glints = 0;
    for (let t = 0; t < 6; t++) { reset(); H.max = H.hp = 4000; const s = spawn('glaive', 0, 2.5); let raised = false, since = 0;
      for (let i = 0; i < 240; i++) { since = s.glint && (s.st === 'wind' || s.st === 'strike') ? since + 1 / 30 : 0; q.U.held.g = since > 0.22;      /* a quick human */ if (s.glint && !raised) { raised = true; glints++; } const hp = H.hp, sw = s.sway || 0; H.yaw = Math.atan2(s.x - H.x, s.z - H.z); q.update(1 / 30); if (H.hp < hp) { hurt++; break; } if ((s.sway || 0) > sw + 0.3 || s.broken > 0) { turned++; break; } } q.U.held.g = false; }
    R.parry = { glints, turned, hurt }; { const s = spawn('glaive', 0, 2.5); const tr = []; for (let i = 0; i < 90; i++) { H.inv = 1; q.update(1 / 30); if (i % 10 === 0) tr.push([s.st, +Math.hypot(s.x - H.x, s.z - H.z).toFixed(1), +s.cd.toFixed(1), !!q.U.dlg, q.cut > 0, q.U.paused, q.mode, H.st, !!s.homing, q.E.filter(e => !e.dead).length, !!q.room]); } R.why = tr; R.arena = A.map(v => Math.round(v)); }
    // 4. a brute's slam warns in red and a guard does not stop it
    reset(); const b = spawn('brute', 0, 2.2); let slam = 0; for (let i = 0; i < 200 && !slam; i++) { q.U.held.g = !!b.glint; H.yaw = Math.atan2(b.x - H.x, b.z - H.z); const hp = H.hp; q.update(1 / 30); if (H.hp < hp) slam = hp - H.hp; } q.U.held.g = false; R.slamThroughGuard = slam;
    // 5. a boss is wounded, not ended
    R.state = [!!q.U.dlg, q.U.paused, q.cut, H.st];
    reset(); const m = spawn('blade', 0, 2, { boss: true }); m.sway = 0.99; const trace = []; H.yaw = Math.atan2(m.x - H.x, m.z - H.z); q.press('a'); trace.push([H.st, !!q.U.dlg, document.querySelector('#dlg').textContent.slice(0, 60)]); for (let i = 0; i < 40; i++) { q.update(1 / 30); if (i % 4 === 0) trace.push([i, H.st, +(H.t || 0).toFixed(2), m.st, m.hp, +Math.hypot(m.x - H.x, m.z - H.z).toFixed(1), +(m.broken || 0).toFixed(1), m.block > 0, !!q.U.dlg]); } R.trace = trace; const bk = m.broken > 0, hpb = m.hp; q.press('a'); for (let i = 0; i < 60; i++) q.update(1 / 30); R.boss = { st: [!!q.U.dlg, q.cut > 0, H.st],  broke: bk, hpBefore: hpb, hpAfter: m.hp, max: m.maxHp, dead: m.dead };
    // 6. the old still one still swings
    reset(); const o = q.foes.spirit('still', A[0], A[1] + 4, {}); let sw = 0, pst = ''; for (let i = 0; i < 400; i++) { H.inv = 1; q.update(1 / 30); if (o.st === 'wind' && pst !== 'wind') sw++; pst = o.st; } R.stillSwings = sw;
    clear(); return R;
  });
  console.log(JSON.stringify(out));
};
