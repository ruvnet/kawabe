// The seasons and the weather (docs/adr/0019). Two clocks turn here.
//   the seasons   a season is three days, by the same sun that everybody else goes by. Only in the time-lapse seen from above, where days are not shown at all, does one year make one round
//   the weather   spells of a few minutes, drawn by lot, and the lots differ by season. Everything the eye, the ear and the village feel of it is one of the eased numbers in `now`
// Nothing here draws. main.js puts `now` into the frame's light, gfx.js and rain.js draw it, sound.js plays it, and `hazards` below is what it does to whoever is out in it.
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'], SEASON_DAYS = 3;
//            how much of the sky is cloud, what falls, wind, fog, how dark
export const KINDS = {
  clear: { name: 'Clear', icon: 'sun', cover: 0.30, fall: 0, wind: 0.7, fog: 0, dark: 0 },
  cloud: { name: 'Cloudy', icon: 'w-cloud', cover: 0.80, fall: 0, wind: 0.9, fog: 0, dark: 0.26 },
  wind: { name: 'High wind', icon: 'w-wind', cover: 0.55, fall: 0, wind: 2.1, fog: 0, dark: 0.08 },
  fog: { name: 'Fog', icon: 'w-fog', cover: 0.70, fall: 0, wind: 0.2, fog: 1, dark: 0.22 },
  rain: { name: 'Rain', icon: 'w-rain', cover: 0.95, fall: 0.6, wind: 1.1, fog: 0.10, dark: 0.36 },
  storm: { name: 'Thunderstorm', icon: 'w-storm', cover: 1, fall: 1, wind: 2.2, fog: 0.16, dark: 0.54 },
  snow: { name: 'Snow', icon: 'w-snow', cover: 0.92, fall: 0.6, wind: 0.5, fog: 0.12, dark: 0.26, cold: true },
  blizzard: { name: 'Blizzard', icon: 'w-snow', cover: 1, fall: 1, wind: 2.3, fog: 0.50, dark: 0.42, cold: true } };
const LOTS = [
  { clear: 34, cloud: 16, rain: 26, wind: 10, fog: 9, storm: 5 }, { clear: 44, cloud: 12, rain: 14, wind: 6, fog: 3, storm: 21 },
  { clear: 26, cloud: 17, rain: 20, wind: 18, fog: 14, storm: 5 }, { clear: 24, cloud: 12, snow: 38, wind: 6, fog: 7, blizzard: 13 }];
const LASTS = { clear: [110, 220], cloud: [60, 120], wind: [70, 120], fog: [80, 140], rain: [100, 180], storm: [75, 120], snow: [120, 200], blizzard: [60, 95] };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (a, b, k) => a + (b - a) * Math.min(1, k);
const bump = (p, c, w = 0.17) => { let x = Math.abs(p - c); x = Math.min(x, 1 - x); return Math.max(0, 1 - (x / w) ** 2); };

export function createWeather({ start = 0.06, rnd = Math.random } = {}) {
  const now = { cover: 0.3, wind: 0.7, fog: 0, dark: 0, rain: 0, snow: 0, wet: 0, lie: 0, flash: 0, bloom: 1, autumn: 0, cold: 0, drift: 0, fallen: 0, storm: 0, rough: 0, ice: 0 };
  const W = { now, p: start, kind: 'clear', next: 'cloud', left: 45, holdSeason: null, holdKind: null, lock: null, glide: null, secs: 1800, rained: 0, dry: 0, SEASONS, KINDS };
  const index = () => Math.floor(((W.p % 1) + 1) % 1 * 4) % 4;
  Object.defineProperties(W, { season: { get: () => SEASONS[index()] }, index: { get: index }, info: { get: () => KINDS[W.kind] } });
  const draw = (i, but) => { const L = LOTS[i]; let sum = 0; for (const k in L) if (k !== but) sum += L[k]; let r = rnd() * sum; for (const k in L) if (k !== but && (r -= L[k]) <= 0) return k; return 'clear'; };
  // what falls is snow when it is cold and rain when it is not
  // (here: how cold it is where the wayfarer stands, whatever the season: js/mountain.js)
  W.here = 0; const suit = (k) => { const cold = Math.max(now.cold, W.here) > 0.4; return cold ? ({ rain: 'snow', storm: 'blizzard' }[k] || k) : ({ snow: 'rain', blizzard: 'storm' }[k] || k); };
  W.suit = suit; const begin = (k, secs) => { W.kind = suit(k); const [a, b] = LASTS[W.kind]; W.left = secs || a + rnd() * (b - a); let soon = index(); if ((W.p * 4) % 1 * W.secs + W.left > W.secs) soon = (soon + 1) % 4; W.next = W.kind === 'storm' && rnd() < 0.5 ? 'rain' : draw(soon, W.kind); };
  // ask for a season (0..3) or a kind of weather. The year does not leap: it hurries there, forwards, in a few seconds
  W.toSeason = (i, at = 0.40) => { const want = (i + at) / 4; let d = want - W.p % 1; if (d < -0.001) d += 1; W.glide = { left: d, rate: Math.max(0.10, d / 5) }; };
  W.pass = (days) => { if (W.lock == null && W.holdSeason == null) W.p = (W.p + days / (SEASON_DAYS * 4)) % 1; W.left -= days * 200; };      // slept through, or sat out
  W.set = (k, secs) => begin(k, secs); W.has = (k) => Object.hasOwn(KINDS, k);
  W.hold = (what, v) => { if (what === 'season') { W.holdSeason = v; if (v != null) W.toSeason(v, 0.5); } else { W.holdKind = v; if (v) begin(v, 1e9); else begin(draw(index()), 40); } };
  // dt: seconds.  o: { rate: how many rounds of the seasons a second, lapse: the years fly past: no weather, only seasons, calm: 0..1, and in the end hardly those }
  W.step = (dt, o = {}) => {
    const lock = W.lock ?? W.holdSeason;
    if (W.glide) { const s = Math.min(W.glide.left, W.glide.rate * dt); W.p = (W.p + s) % 1; W.glide.left -= s; if (W.glide.left <= 1e-6) W.glide = null; }
    else if (lock != null) { const at = (lock + 0.5) / 4; if (Math.abs(W.p % 1 - at) > 0.10) W.toSeason(lock, 0.5); }
    else W.p = (W.p + dt * (o.rate ?? 1 / (W.secs * 4))) % 1; if (o.rate && !o.lapse) W.secs = 0.25 / o.rate;
    const p = W.p, calm = 1 - (o.calm || 0);
    now.bloom = bump(p, 0.125) * calm + 0.45 * (1 - calm); now.autumn = bump(p, 0.625) * calm; now.cold = bump(p, 0.875) * calm;
    if ((W.left -= dt) <= 0 && !W.holdKind) begin(W.next);
    const fits = suit(W.kind); if (fits !== W.kind) W.kind = fits;
    const K = KINDS[W.kind], k = dt * 0.28, fall = o.lapse ? 0 : K.fall;
    now.cover = ease(now.cover, o.lapse ? 0.35 : K.cover, k); now.wind = ease(now.wind, o.lapse ? 0.7 : K.wind, k * 1.4); now.fog = ease(now.fog, o.lapse ? 0 : K.fog, k * 0.8); now.dark = ease(now.dark, o.lapse ? 0 : K.dark, k);
    // the cloud comes first, then what is in it
    const open = clamp((now.cover - 0.62) / 0.22); now.rain = ease(now.rain, K.cold ? 0 : fall * open, dt * 0.45); now.snow = ease(now.snow, K.cold ? fall * open : 0, dt * 0.45); if (now.rain < 0.004) now.rain = 0; if (now.snow < 0.004) now.snow = 0;
    now.wet = clamp(now.wet + dt * (now.rain * 0.09 - (now.rain > 0.05 ? 0 : 0.013 + 0.010 * (1 - now.cover))));
    // snow lies where it is cold: a dusting by itself in midwinter, deep where it has fallen, and gone in half a minute once the thaw is here
    const base = clamp((now.cold - 0.2) / 0.6) * 0.56, to = now.cold > 0.25 ? Math.max(base, now.snow > 0.05 ? 1 : base) : 0; now.lie += clamp(to - now.lie, -dt * (now.cold > 0.25 ? 0.006 : 0.05), dt * (now.snow > 0.05 ? 0.012 + now.snow * 0.030 : 0.03)); if (o.lapse) now.lie = now.cold * 0.8;
    now.storm = ease(now.storm, W.kind === 'storm' ? now.rain : 0, dt * 0.6); now.rough = Math.max(now.storm, W.kind === 'blizzard' ? now.snow : 0);      // rough: weather nobody stays out in
    now.ice = ease(now.ice, now.cold > 0.55 && now.lie > 0.5 && calm > 0.5 ? 1 : 0, dt * (now.cold > 0.55 ? 0.06 : 0.25));
    now.drift += now.wind * dt; now.fallen += dt; now.flash = Math.max(0, now.flash - dt * 3.4);
    if (now.rain > 0.1) W.rained += dt; else W.dry += dt;
  };
  // how the year's rain was for the fields: 1 as it should be, less after nothing but sun or nothing but storm. Asked once a year; the tally starts again
  W.harvest = () => { const t = W.rained + W.dry; if (t < 30) return 1; const f = W.rained / t; W.rained = W.dry = 0; return f < 0.04 ? 0.88 : f > 0.75 ? 0.90 : 1.06; };
  W.save = () => ({ p: +W.p.toFixed(4), k: W.kind, n: W.next, l: Math.round(Math.min(W.left, 200)), w: +now.wet.toFixed(2), s: +now.lie.toFixed(2), hs: W.holdSeason ?? undefined, hk: W.holdKind || undefined });
  W.load = (d) => { if (!d || !Number.isFinite(d.p)) return; W.p = clamp(d.p, 0, 0.9999); if (KINDS[d.k]) W.kind = d.k; if (KINDS[d.n]) W.next = d.n; W.left = clamp(+d.l || 40, 5, 200); W.holdSeason = [0, 1, 2, 3].includes(d.hs) ? d.hs : null; W.holdKind = KINDS[d.hk] ? d.hk : null; if (W.holdKind) W.left = 1e9; W.settle(); now.wet = clamp(+d.w || 0); now.lie = clamp(+d.s || 0); };
  W.settle = () => { const L = W.left; W.left = 1e9; const g = W.glide; W.glide = null; const lk = W.lock, hs = W.holdSeason; W.lock = W.holdSeason = null; const p = W.p; for (let i = 0; i < 120; i++) { W.step(0.25, { rate: 0 }); } W.p = p; W.left = L; W.glide = g; W.lock = lk; W.holdSeason = hs; W.rained = W.dry = 0; };      // as if it had been like this for a while
  W.say = () => { const s = W.season.toLowerCase(), k = W.kind; return `${s}; ${{ clear: 'the sky is clear', cloud: 'it is overcast', wind: 'a high wind is blowing', fog: 'fog lies on the valley', rain: 'it is raining', storm: 'a thunderstorm is overhead', snow: 'it is snowing', blizzard: 'a blizzard is blowing' }[k]}${now.lie > 0.4 && k !== 'snow' ? ', and snow lies on the ground' : ''}`; };
  return W;
}

// The same light under another sky. G: what main.js is about to hand the renderer. Kept in one place so that rooms and the valley dim alike
export function weatherLight(G, W, reduce) {
  const n = W.now, d = n.dark, f = n.flash * (reduce ? 0.25 : 1), grey = (c, k) => { const m = c[0] * 0.32 + c[1] * 0.52 + c[2] * 0.16; for (let i = 0; i < 3; i++) c[i] += (m * [0.94, 1.0, 1.07][i] - c[i]) * k; };
  grey(G.sunCol, d * 0.8); for (let i = 0; i < 3; i++) G.sunCol[i] *= 1 - 0.86 * d - 0.35 * n.fog; grey(G.sky, d * 0.75); grey(G.ground, d * 0.5); for (let i = 0; i < 3; i++) { G.sky[i] = G.sky[i] * (1 + 0.10 * d) + f * [0.9, 1.0, 1.25][i]; G.ground[i] = G.ground[i] * (1 - 0.05 * d) + f * 0.3; }
  grey(G.fog, d); for (let i = 0; i < 3; i++) G.fog[i] *= 1 - 0.30 * d; G.fog[3] += n.fog * 0.0095 + n.rain * 0.0013 + n.snow * 0.0019; G.airHigh = 170 - 105 * n.fog;
  if (!G.indoor) { const up = n.lie * 0.5; for (let i = 0; i < 3; i++) G.ground[i] += Math.max(0, G.sky[i] * 0.80 + G.sunCol[i] * 0.20 - G.ground[i]) * up; }      // snow on the ground throws the sky's light back up: everything is lit from below as well
  G.cover = n.cover; G.mist = clamp(G.mist * (1 - 0.6 * n.rain) + n.fog * 0.62 + n.snow * 0.08 + Math.max(0, n.wet - n.rain) * 0.22); /* falling snow hangs in the air: lamps and the low sun show in it */ G.wx = [n.rain, n.wet, n.snow, n.flash]; G.drift = [n.drift, n.fallen, n.wind, d];
}
