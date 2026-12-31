# Measures and draws what tools/pulse/lab.mjs rendered.   python3 -I tools/pulse/see.py <dir> [sheet.png]
# For each note: how loud, what pitch is heard, how bright, how long it rings, and how much of it a small speaker
# (nothing under about 300 Hz) would give. The sheet is one spectrogram per note.
import sys, json, numpy as np
d = sys.argv[1]; sheet = sys.argv[2] if len(sys.argv) > 2 else None
ix = json.load(open(d + '/index.json')); sr = ix['sr']
def band(a, lo, hi):
    n = len(a); S = np.abs(np.fft.rfft(a * np.hanning(n))) ** 2; f = np.fft.rfftfreq(n, 1 / sr); return float(S[(f >= lo) & (f < hi)].sum())
def pitch(a):
    n = min(len(a), 16384); o = min(len(a) - n, int(sr * 0.08)); x = a[o:o + n] * np.hanning(n); S = np.abs(np.fft.rfft(x, 4 * n)); f = np.fft.rfftfreq(4 * n, 1 / sr)
    # the heard pitch: the spacing that best explains the strong partials (harmonic product over the first few)
    best, bf = 0, 0
    for f0 in np.arange(40, 2000, 0.5):
        idx = (np.arange(1, 6) * f0 / (sr / (4 * n))).astype(int); idx = idx[idx < len(S)]; v = float(np.sum(np.log1p(S[idx])))
        if v > best * 1.002: best, bf = v, f0
    return bf
rows = []
for nt in ix['notes']:
    a = np.fromfile(f"{d}/{nt['name']}.f32", dtype=np.float32).astype(np.float64); w = int(sr * 0.02); env = np.array([np.sqrt(np.mean(a[i:i + w] ** 2)) for i in range(0, len(a) - w, w)])
    pk = env.max(); i0 = int(env.argmax()); below = np.where(env[i0:] < pk * 0.1)[0]; t20 = below[0] * 0.02 if len(below) else float('nan')
    S = np.abs(np.fft.rfft(a[:min(len(a), sr)] * np.hanning(min(len(a), sr)))); f = np.fft.rfftfreq(min(len(a), sr), 1 / sr); cen = float((S * f).sum() / S.sum())
    tot = band(a, 20, 16000); small = band(a, 300, 16000) / tot
    from scipy.signal import butter, sosfilt
    hp = sosfilt(butter(4, 350, 'hp', fs=sr, output='sos'), a); henv = np.array([np.abs(hp[i:i + w]).max() for i in range(0, len(hp) - w, w)]); hpk = henv.max(); hb = np.where(henv[int(henv.argmax()):] < hpk * 0.1)[0]; small = (20 * np.log10(hpk + 1e-9), hb[0] * 0.02 if len(hb) else float('nan'))
    rows.append((nt['name'], np.abs(a).max(), np.sqrt(np.mean(a ** 2)), nt['hz'], 0 if nt['drum'] else pitch(a), cen, t20, small, i0 * 0.02))
print(f"{'note':14} {'peak':>5} {'rms':>6} {'asked':>7} {'heard':>7} {'cents':>6} {'bright':>7} {'-20dB in':>8} {'small speaker: peak, -20dB in':>30}")
for r in rows:
    cents = 1200 * np.log2(r[4] / r[3]) if r[4] else float('nan')
    print(f"{r[0]:14} {r[1]:5.2f} {r[2]:6.3f} {r[3]:7.1f} {r[4]:7.1f} {cents:6.0f} {r[5]:6.0f}Hz {r[6]:7.2f}s {r[7][0]:12.1f} dB {r[7][1]:8.2f}s")
if sheet:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    n = len(ix['notes']); cols = 4; rws = (n + cols - 1) // cols; fig, ax = plt.subplots(rws, cols, figsize=(cols * 3.6, rws * 2.3), squeeze=False)
    for i, nt in enumerate(ix['notes']):
        a = np.fromfile(f"{d}/{nt['name']}.f32", dtype=np.float32); x = ax[i // cols][i % cols]; x.specgram(a, NFFT=1024, Fs=sr, noverlap=768, cmap='magma', vmin=-110, vmax=-30); x.set_ylim(0, 6000); x.set_title(nt['name'], fontsize=9); x.tick_params(labelsize=6)
    for j in range(n, rws * cols): ax[j // cols][j % cols].axis('off')
    plt.tight_layout(); plt.savefig(sheet, dpi=70); print('sheet', sheet)
