// The opening film as a video file (docs/adr/0058). The game draws the film one frame at a time at the size asked for, the letters are laid over, the browser's
// own video coder presses each frame into H.264, and js/mp4.js puts them in one file beside the song. It takes as long as it takes: nothing has to keep up with a clock.
import { readADTS, writeMP4 } from './mp4.js';
import { FILM_SECS } from './film.js';

// two shapes. Wide: the picture is 2.39:1 inside a 16:9 frame. Tall: it fills a 9:16 frame and is framed and lettered as the film plays on a phone held upright
//            name, width, height, bits a second, what it is for
export const SHAPES = {
  desktop: { label: 'Desktop', note: 'wide, 16:9', sizes: [['4K', 3840, 2160, 22e6, 'for a Mac or a fast PC'], ['1440p', 2560, 1440, 14e6, 'sharp, and quicker'], ['1080p', 1920, 1080, 9e6, 'smaller file, quicker']] },
  mobile: { label: 'Mobile', note: 'tall, 9:16', sizes: [['4K', 2160, 3840, 22e6, 'for a Mac or a fast PC'], ['1080p', 1080, 1920, 9e6, 'phones and sharing'], ['720p', 720, 1280, 5e6, 'smaller file, quicker']] },
};
const FPS = 24, CODECS = ['640034', '640033', '640032', '64002a', '640028', '4d0034', '4d002a', '42e034', '42e02a', '420028', '42001f'].map(c => 'avc1.' + c);
const even = (v) => Math.round(v / 2) * 2;
const breathe = () => new Promise((res) => { const c = new MessageChannel(); c.port1.onmessage = () => res(); c.port2.postMessage(0); });      // (a timer is held back in a tab out of sight; a message is not)

export function createSaver(F, host, R, canvas) {
  let stopped = false, busy = false, made = null;

  async function coder(width, height, bitrate) {
    if (!window.VideoEncoder || !window.VideoFrame) return null;
    for (const codec of CODECS) for (const hardwareAcceleration of ['prefer-hardware', 'no-preference']) {
      const cfg = { codec, width, height, bitrate, framerate: FPS, hardwareAcceleration, latencyMode: 'quality', avc: { format: 'avc' } };
      try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch { /* try the next */ }
    }
    return null;
  }

  // o: { width, height, bitrate, from, secs, readback }. readback: the picture is read back from the graphics chip instead of taken off the screen (for the checks)
  async function render(o, progress) {
    const { width, height } = o, from = o.from || 0, secs = o.secs || FILM_SECS - from, frames = Math.floor(secs * FPS);
    const cfg = await coder(width, height, o.bitrate); if (!cfg) throw new Error('This browser cannot make a video file at this size. Try Chrome or Safari on a computer, or a smaller size.');
    const [sound] = await Promise.all([F.song(), F.ready()]);
    const rw = width, rh = height > width ? height : even(width / 2.39), top = (height - rh) / 2;
    const sheet = (w, h, opts) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', opts)]; };
    const [comp, g] = sheet(width, height, { alpha: false }), [over, og] = sheet(width, height);
    const samples = []; let avcC = null, broke = null;
    const enc = new VideoEncoder({
      output: (chunk, meta) => { const d = meta?.decoderConfig?.description; if (d) avcC = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0)); const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); samples.push({ data, key: chunk.type === 'key', at: Math.round(chunk.timestamp * FPS / 1e6) }); },
      error: (e) => { broke = e; },
    });
    enc.configure(cfg);
    // the picture is taken off the screen's canvas; a browser that hands over an empty one gets it read back from the graphics chip instead
    const [dot, dg] = sheet(8, 8, { willReadFrequently: true }); let readback = !!o.readback, looked = false;
    const shoot = async (dt) => {
      if (!readback) {
        host.step(dt); g.drawImage(canvas, 0, top, rw, rh); if (looked) return; looked = true;      // (taken at once, while the frame is still there to take)
        dg.drawImage(canvas, 0, 0, 8, 8); if (dg.getImageData(0, 0, 8, 8).data.some((v, i) => (i & 3) !== 3 && v > 3)) return; readback = true; dt = 0;
      }
      let timer; const im = await new Promise((res, rej) => { F.grab = Object.assign(res, { raw: true }); timer = setTimeout(() => rej(new Error('The graphics chip stopped answering.')), 120000); host.step(dt); }); clearTimeout(timer);
      g.putImageData(im, 0, top);
    };
    host.idle(true); F.aspect = rw / rh; R.fix(rw, rh); F.begin('save');
    try {
      let shot = -1, t0 = 0;
      for (let i = 0; i < frames; i++) {
        if (stopped) throw new Error('stopped');
        if (broke) throw broke;
        F.t = from + i / FPS;
        const now = F.shotAt(F.t);
        if (now !== shot) { shot = now; F.cut = true; for (let k = 0; k < 14; k++) { host.step(0); await R.done(); } F.cut = false; }      // (a new place: the grass and the undergrowth are grown before it is looked at)
        if (!i) t0 = performance.now();
        await shoot(1 / FPS);
        F.paint(og, width, height, F.t); g.drawImage(over, 0, 0);
        const frame = new VideoFrame(comp, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(frame, { keyFrame: i % (FPS * 2) === 0 }); frame.close();
        await R.done(); while (enc.encodeQueueSize > 6 && !broke) await breathe();
        if (!(i & 7) || i === frames - 1) { progress?.((i + 1) / frames, i < 24 && i < frames - 1 ? null : (performance.now() - t0) / 1000 / (i + 1) * (frames - i - 1), comp); await breathe(); }
      }
      await enc.flush(); if (broke) throw broke;
    } finally { try { enc.close(); } catch { /* already closed */ } R.fix(null); F.aspect = 0; F.end(); host.idle(false); }
    if (!avcC || samples.length !== frames) throw new Error('The video coder lost some of the frames.');
    const song = readADTS(sound), first = Math.round(from * song.rate / 1024), count = Math.ceil(secs * song.rate / 1024) + 1;
    song.frames = song.frames.slice(first, first + count);
    return writeMP4({ width, height, fps: FPS, avcC, samples }, song);
  }
  F.render = render;

  // ---------------------------------------------------------------- the card
  const NO_SAVE = 'This view cannot save files. Saving works for the page’s owner, signed in to Claude; the film itself plays for everybody.';
  const REFUSED = { too_large: 'This app cannot save a file that big. Make a smaller size, or save it on a computer.', host_unavailable: 'This app cannot save files. Open Kawabe in a browser or on a computer to save the video.' };
  async function offerFile(name, blob, giver) {
    const downloads = await giver;
    if (downloads) return downloads.save({ filename: name, data: blob });
    if (window.claude?.use) throw new Error(NO_SAVE);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const mins = (s) => (s < 90 ? `${Math.max(1, Math.round(s))} seconds` : `${Math.round(s / 60)} minutes`);

  F.cancel = () => { stopped = true; };
  F.saver = () => {
    let shape = window.innerHeight > window.innerWidth ? 'mobile' : 'desktop';      // (a screen held upright is offered the tall one first; either can be chosen)
    const c = F.card(`<div class="f-box" role="dialog" aria-label="Save the film as a video"><h2>Save as video</h2><p class="f-note">Every frame is drawn at Ultra on this device, then saved as an MP4 with the song. A computer is best; keep this page open.</p>${made ? '<button type="button" class="f-again">Save the finished video</button>' : ''}<div class="f-shapes" role="group" aria-label="Shape of the video">${Object.entries(SHAPES).map(([k, v]) => `<button type="button" class="f-shape" data-shape="${k}"><b>${v.label}</b><small>${v.note}</small></button>`).join('')}</div><div class="f-sizes"></div><p class="f-state" role="status" aria-live="polite"></p><button type="button" class="f-no">Close</button></div>`);
    F.screen().root.hidden = false; F.screen().skip.hidden = true;
    const list = c.querySelector('.f-sizes'), choosing = (on) => { for (const x of c.querySelectorAll('.f-shapes, .f-sizes, .f-again')) x.hidden = !on; };
    const show = () => { for (const b of c.querySelectorAll('.f-shape')) b.setAttribute('aria-pressed', String(b.dataset.shape === shape)); list.innerHTML = SHAPES[shape].sizes.map(([n, w, h, , why], i) => `<button type="button" class="f-size" data-i="${i}"><b>${n}</b> <small>${w} × ${h}, ${why}</small></button>`).join(''); };
    for (const b of c.querySelectorAll('.f-shape')) b.addEventListener('click', () => { if (busy) return; shape = b.dataset.shape; show(); });
    show();
    const state = c.querySelector('.f-state'), no = c.querySelector('.f-no'), say = (t) => { state.textContent = t; };
    const giver = window.claude?.use ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null);
    const save = async () => { try { await offerFile(made.name, made.blob, giver); say(`Saved: ${made.name}`); } catch (e) { say(e?.code === 'declined' ? 'Not saved. The video is kept here: press “Save the finished video”.' : REFUSED[e?.code] || e?.message || 'It could not be saved.'); if (!c.querySelector('.f-again')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'f-again'; b.textContent = 'Save the finished video'; b.addEventListener('click', save); state.before(b); } } };
    no.addEventListener('click', () => { if (busy) { F.cancel(); say('Stopping…'); } else F.close(); });
    c.querySelector('.f-again')?.addEventListener('click', save);
    list.addEventListener('click', async (ev) => {
      const b = ev.target.closest('.f-size'); if (!b || busy) return; const kind = shape, [n, width, height, bitrate] = SHAPES[kind].sizes[+b.dataset.i], tall = height > width; busy = true; stopped = false; made = null; no.textContent = 'Stop';
      choosing(false);
      say('Making ready…');
      if (window.claude?.use && (await Promise.race([giver, new Promise(r => setTimeout(() => r('slow'), 15000))])) === null) { say(NO_SAVE); busy = false; no.textContent = 'Close'; choosing(true); return; }
      const bar = document.createElement('progress'), view = document.createElement('canvas'); bar.max = 1; view.width = tall ? 270 : 480; view.height = tall ? 480 : 270; view.className = tall ? 'f-view tall' : 'f-view'; state.before(view, bar); say('Making ready…');
      let lock = null; try { lock = await navigator.wakeLock?.request('screen'); } catch { /* the screen may sleep */ }
      try {
        const blob = await render({ width, height, bitrate }, (k, left, pic) => { bar.value = k; view.getContext('2d').drawImage(pic, 0, 0, view.width, view.height); say(left == null ? 'Drawing the first pictures…' : `${Math.round(k * 100)}% · about ${mins(left)} left`); F.screen().root.hidden = false; });
        made = { name: `kawabe-opening-${kind}-${n}.mp4`, blob }; say(`Ready: ${Math.round(blob.size / 1e6)} MB.`); await save();
      } catch (e) { say(e?.message === 'stopped' ? 'Stopped.' : e?.message || 'The video could not be made.'); if (e?.message !== 'stopped') console.warn('film:', e); }
      finally { busy = false; no.textContent = 'Close'; bar.remove(); view.remove(); try { lock?.release(); } catch { /* gone already */ } choosing(true); }
    });
  };
  return F;
}
