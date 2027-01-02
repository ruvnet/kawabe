// Measure this device: each graphics level is drawn for a moment, frame by frame, waiting every time until the graphics chip has really finished. The numbers are this
// phone's or computer's own, for the view that is on the screen, and the best level that leaves room to spare is chosen from them.
export function createBench({ R, quality, cpu, toast }) {
  let on = false, box = null; const next = () => new Promise(r => requestAnimationFrame(r)), done = () => R.device.queue.onSubmittedWorkDone(), mid = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  // The same frame drawn over and over without waiting for the screen: what a frame really costs, code and drawing together. (The world stands still meanwhile: main.js looks at `on`.)
  async function one(level, scale) {
    const as = { quality: level, scale, blur: 0.3 }; R.again(1, as); await done(); await next(); let a = performance.now(); R.again(1, as); await done(); const first = performance.now() - a, n = Math.max(1, Math.min(10, Math.round(220 / first))), t = [first];
    for (let i = 0; i < (first > 400 ? 1 : 4); i++) { await next(); a = performance.now(); R.again(n, as); await done(); t.push((performance.now() - a) / n); } return Math.min(...t.slice(1), mid(t));
  }
  function panel() {
    if (box) return box; box = document.createElement('section'); box.className = 'glass panel'; box.id = 'bench'; box.setAttribute('aria-live', 'polite'); box.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(92vw,360px);padding:16px 18px;z-index:60;max-height:80vh;overflow:auto'; document.body.append(box); return box;
  }
  const show = (rows, note, end) => { const b = panel(); b.hidden = false; b.innerHTML = '<h2 style="margin:0 0 8px;font-size:17px">This device</h2>'; const t = document.createElement('table'); t.style.cssText = 'width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:14px'; for (const r of rows) { const tr = document.createElement('tr'); r.forEach((c, i) => { const td = document.createElement('td'); td.textContent = c; td.style.cssText = 'padding:4px 0;' + (i ? 'text-align:right' : ''); tr.append(td); }); t.append(tr); } const p = document.createElement('p'); p.style.cssText = 'margin:10px 0 0;font-size:13px;line-height:1.4;user-select:text;-webkit-user-select:text'; p.textContent = note; b.append(t, p); if (end) { const c = document.createElement('button'); c.textContent = 'Close'; c.className = 'btn'; c.style.cssText = 'margin-top:12px;min-height:40px;width:100%'; c.onclick = () => { b.hidden = true; }; b.append(c); } };
  async function run(opts = {}) {
    if (on) return null; await next(); on = true;                    // (a frame has just been drawn; from here the world stands still)
    const out = [], rows = [['Level', 'One frame', 'Could draw']];
    try {
      for (const level of opts.levels || [3, 2, 1, 0]) { if (opts.step) { opts.step(level, out); await next(); } else show([...rows, [quality.names[level], '…', '']], 'Measuring. Hold still for a few seconds.'); const ms = await one(level, 1); out.push({ level, ms: +ms.toFixed(2), ...(R.stats.cull || {}), verts: R.stats.verts }); rows.push([quality.names[level], ms.toFixed(1) + ' ms', Math.min(999, Math.round(1000 / ms)) + ' a second']); }
      // time for one frame in sixty a second, with a fifth to spare. Most of the cost goes by the pixel, so a smaller picture is reckoned from the full one
      let pick = null; for (const o of out) { const s = (quality.dense ? quality.steps : [1, 0.88, 0.77]).find(k => o.ms * (0.25 + 0.75 * k * k) <= 13.3);      /* (a screen with small pixels may give up more of them: js/look.js) */ if (s) { pick = { level: o.level, scale: s }; break; } }
      if (!pick) pick = { level: 0, scale: 0.77 }; if (!opts.dry) quality.choose(pick.level, pick.scale);
      const [w, h] = R.full; if (!opts.step) show(rows, `Chosen: ${quality.names[pick.level]}${pick.scale < 1 ? ` at ${Math.round(pick.scale * 100)}% size, sharpened` : ''}. Screen ${w} × ${h}, game code ${cpu().toFixed(1)} ms a frame. ${R.chip ? R.chip.name + '. ' : ''}You can change it under Graphics.`, true); return { out, pick, cpu: cpu(), size: [w, h] };
    } catch (e) { toast('Could not measure: ' + (e?.message || e)); return null; } finally { on = false; }
  }
  return { run, get on() { return on; } };
}
