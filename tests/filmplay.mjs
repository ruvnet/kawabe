// The opening film in the page: offered, played over the join of its two parts to the end, and skipped.
export default async (p) => {
  const H = process.env.TAG || 'w', at = () => p.evaluate(() => { const v = document.querySelector('#film video'); return v ? { t: +v.currentTime.toFixed(2), w: v.videoWidth, h: v.videoHeight, buf: v.buffered.length ? +v.buffered.end(0).toFixed(1) : 0, paused: v.paused, err: v.error?.message } : null; });
  await p.evaluate(() => window.__opening.offer({ welcome: true })); await p.waitForTimeout(500); await p.screenshot({ path: `out/film-${H}-card.png` });
  await p.click('#film .f-go'); await p.waitForTimeout(4000); console.log('T: playing', JSON.stringify(await at()));
  for (let i = 0; i < 40 && (await at()).buf < 95; i++) await p.waitForTimeout(500);
  for (const t of [26, 47.5, 78, 92]) { await p.evaluate((t) => { document.querySelector('#film video').currentTime = t; }, t); await p.waitForTimeout(2500); const a = await at(); console.log('T: at', t, JSON.stringify(a)); await p.screenshot({ path: `out/film-${H}-${t}.png` }); }
  await p.waitForTimeout(3500); console.log('T: ended and closed', await p.evaluate(() => document.querySelector('#film').hidden));
  await p.evaluate(() => window.__opening.offer()); await p.waitForTimeout(400); console.log('T: menu card', await p.evaluate(() => [...document.querySelectorAll('#film .f-box button')].filter(b => !b.hidden).map(b => b.textContent.trim()).join(' | ')));
  await p.click('#film .f-go'); await p.waitForTimeout(1500); await p.click('#film .f-skip'); await p.waitForTimeout(300); console.log('T: skipped', await p.evaluate(() => document.querySelector('#film').hidden));
  await p.evaluate(() => window.__opening.offer()); await p.waitForTimeout(300); await p.click('#film [data-b="flight"]'); await p.waitForTimeout(300); await p.click('#film .f-go'); await p.waitForTimeout(2500); console.log('T: long flight', JSON.stringify(await at())); await p.click('#film .f-skip');
};
