#!/usr/bin/env python3
# From strands to cards (docs/adr/0077). In: what tools/hair/conv.mts made of a sculpted head with mesh-2-hair: some twenty thousand strands on a stranger's head. Out: a few
# hundred ribbons on ours. Each ribbon is the truest strand of a bundle that runs together, as broad as the bundle, tied to one point of our skin.
#   bake.py <root of the game> <strands.json> <name> [hair|face|all] [picture.jpg]
import sys, json, os, gzip, base64
import numpy as np
from scipy.spatial import cKDTree
from sklearn.cluster import MiniBatchKMeans
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import head
root, src, name = sys.argv[1:4]; what = sys.argv[4] if len(sys.argv) > 4 else 'all'; rng = np.random.default_rng(5)
SP, SN, SF, M, shells = head.load(root); d = json.load(open(src)); n, k = d['n'], d['k']; P = np.array(d['p'], float).reshape(n, k, 3); Z = np.array(d['g']); s = d['sem']
norm = lambda a: a/(np.linalg.norm(a, axis=-1, keepdims=True)+1e-9)
# ---- from their measure to ours, by places every face has
nose, chin, brow, ear = np.array(s['noseTip']), s['chinY'], s['browY'], np.array(s['earCenter']); mouth = s['mouthCleftY']
Y0 = [chin, mouth, nose[1], brow]; Y1 = [M['CHIN'][1], M['MOUTH'][1], M['TIP'][1], M['EYE'][1]+.0185]; sy = (Y1[3]-Y1[0])/(Y0[3]-Y0[0])
def ymap(y): return np.where(y < Y0[0], Y1[0]+(y-Y0[0])*sy, np.where(y > Y0[3], Y1[3]+(y-Y0[3])*sy, np.interp(y, Y0, Y1)))
sz = (M['TIP'][2]-M['EAR'][2])/(nose[2]-ear[2]); sx = M['EAR'][0]/abs(ear[0]-nose[0]); sz, sx = np.clip([sz, sx], sy*.82, sy*1.22)
Q = np.stack([(P[..., 0]-nose[0])*sx, ymap(P[..., 1]), M['TIP'][2]+(P[..., 2]-nose[2])*sz], -1); print(name, 'scale', round(sx, 4), round(sy, 4), round(sz, 4))
L = np.linalg.norm(np.diff(Q, axis=1), axis=2).sum(1)
# ---- hair or beard: by where it is rooted
r0 = Q[:, 0]; mid = np.array([0, 1.578, .018]); face = (Z == 1) | (Z == 2) | ((r0[:, 1] < M['EAR'][1]-.004) & (r0[:, 2] > M['EAR'][2]+.014)) | ((r0[:, 1] < M['TIP'][1]-.008) & (r0[:, 2] > M['EAR'][2]+.004)); ismo = (Z == 1) | (face & (abs(r0[:, 0]) < .034) & (r0[:, 1] > M['MOUTH'][1]-.002) & (r0[:, 2] > .085))
if what == 'hair': face[:] = False; ismo[:] = False; Z = np.where(r0[:, 1] < M['CHIN'][1], 9, 0)      # (no beard here: what hangs by the cheeks is hair, and what grows on the stand is nothing)
# ---- our scalp, looked at from the middle of the head
hm = (SP[:, 1] > 1.46); HP, HN, HI = SP[hm], SN[hm], np.nonzero(hm)[0]; hd = HP-mid; hr = np.linalg.norm(hd, axis=1); hu = hd/hr[:, None]; out = (HN*hu).sum(1) > .25; dirs = cKDTree(hu[out]); skin = cKDTree(HP[out]); HIo, HPo, HNo, hro = HI[out], HP[out], HN[out], hr[out]
def scalp(u): dd, ii = dirs.query(u, 6); w = 1/(dd+.01); return (hro[ii]*w).sum(-1)/w.sum(-1)
def conform(X, tied):                       # the whole strand goes with its root, and its root with its neighbours' roots, to where our skin is
    r = X[:, 0]
    if tied == 'hair':
        v = r-mid; l = np.linalg.norm(v, axis=1); u = v/l[:, None]; R = scalp(u); ok = (l < R*1.28) & (l > R*.75); D = u*(R-l)[:, None]; t = cKDTree(r[ok]); w = .016
    else: dd, ii = skin.query(r); D = HPo[ii]-r; ok = dd < .022; t = cKDTree(r[ok]); w = .009
    dd, ii = t.query(r, min(60, ok.sum())); g = np.exp(-(dd/w)**2)+1e-6; S = (D[ok][ii]*g[..., None]).sum(1)/g.sum(1)[:, None]; fl = np.linspace(0, 1, X.shape[1])[None, :, None]; rest = np.where(ok[:, None], D-S, 0)      # (what is left over is let go of along the strand)
    return X+S[:, None]+rest[:, None]*np.maximum(0, 1-fl*3)
def along(X, m):                            # the same strand in m evenly spaced points
    seg = np.linalg.norm(np.diff(X, axis=1), axis=2); c = np.concatenate([np.zeros((len(X), 1)), np.cumsum(seg, 1)], 1); o = np.empty((len(X), m, 3)); T = np.linspace(0, 1, m)
    for i in range(len(X)):
        for a in range(3): o[i, :, a] = np.interp(T*c[i, -1], c[i], X[i, :, a])
    return o
def cards(X, count, m, wmin, wmax, zone):
    X = X[np.isfinite(X).all((1, 2))]; l = np.linalg.norm(np.diff(X, axis=1), axis=2).sum(1); F = along(X, 6)*np.array([1.4, 1.8, 1.8, 1.5, 1.2, 1.1])[None, :, None]; km = MiniBatchKMeans(min(count, len(X)//3), n_init=2, random_state=3, batch_size=4096).fit(F.reshape(len(X), -1)); lab = km.labels_; A = along(X, m); al = A.reshape(-1, 3); near = cKDTree(al[::max(1, len(al)//60000)]); pts = near.data; C = []
    for c in range(lab.max()+1):
        q = np.nonzero(lab == c)[0]
        if len(q) < 2: continue
        G = A[q]; mean = G.mean(0); e = np.linalg.norm(G-mean, axis=2).mean(1); best = G[np.argmin(e)]; line = best*.7+mean*.3; LL = np.linalg.norm(np.diff(line, axis=0), axis=1).sum()
        for _ in range(5 if LL < .05 else 3 if LL < .09 else 1): line[1:-1] = (line[:-2]+2*line[1:-1]+line[2:])/4
        t = norm(np.gradient(line, axis=0)); off = G-line; off = off-(off*t).sum(-1, keepdims=True)*t; hd = norm(line-np.array([0, max(1.50, 0), .02]))
        # the way out: square to the sheet of hair round about, away from the middle of the hair there
        idx = near.query_ball_point(line, .020); nr = np.empty_like(line)
        for j in range(m):
            N = pts[idx[j]] if len(idx[j]) > 12 else pts[near.query(line[j], 12)[1]]; c0 = N.mean(0); w, v = np.linalg.eigh(np.cov((N-c0).T)); a = v[:, 0]; lo = np.array([0, line[j, 1]*.6+1.55*.4, .012]) if zone == 'hair' else np.array([0, line[j, 1], .03]); g = norm(line[j]-lo); a = a*np.sign((a*g).sum() or 1); nr[j] = norm(a*.55+g*.75)
        nr = nr-(nr*t).sum(-1, keepdims=True)*t; nr = norm(nr); nr[1:-1] = norm(nr[:-2]+2*nr[1:-1]+nr[2:]); keep = np.clip(LL/.16, .12, 1); nr = norm(nr*keep+nr.mean(0)*(1-keep)); nr = norm(nr-(nr*t).sum(-1, keepdims=True)*t); side = norm(np.cross(t, nr)); sp = np.abs((off*side).sum(-1)); wd = np.percentile(sp, 82, axis=0)*2.1; dep = (off*nr).sum(-1)
        C.append(dict(p=line, n=nr, w=np.minimum(np.clip(np.convolve(np.pad(wd, 1, 'edge'), [.25, .5, .25], 'valid')*.5+wd.mean()*.5, wmin, wmax), max(LL*.34, .0022))*np.interp(np.linspace(0, 1, m), [0, .3, .7, 1], [.75, 1, 1, .72]), q=len(q), L=float(np.linalg.norm(np.diff(line, axis=0), axis=1).sum())))
    if zone != 'stache' and len(C) > 20: mp = np.array([c['p'][m//2] for c in C]); dd, _ = cKDTree(mp).query(mp, 4); C = [c for c, v in zip(C, dd[:, 1:].mean(1)) if v < (.0135 if zone == 'hair' else .010) or c['L'] > .07]      # (a wisp all by itself on a cheek is a mistake)
    # how deep each lies: what part of the hair near it is further out than it is
    for c in C:
        o = 0
        for j in range(1, m): ii = near.query_ball_point(c['p'][j], .016); o += np.mean(((pts[ii]-c['p'][j])*c['n'][j]).sum(1) > .0025) if ii else 0
        c['deep'] = o/(m-1)
    C.sort(key=lambda c: -c['deep']); K = len(C)
    for i, c in enumerate(C): c['kind'] = 0 if i < K*.42 else 1 if i < K*.80 else 2
    for c in C: _, i = skin.query(c['p'][0]); c['a'] = int(HIo[i])
    return C
def fill(X, have, count, m, r):             # short strands where the long ones leave the head bare
    t = cKDTree(np.concatenate([along(have, 24).reshape(-1, 3)])); dd, _ = t.query(X[:, X.shape[1]//2]); return X[dd > r]
S16 = 32767/2; E = {}
def pack(C, m):
    h = np.array([[c['kind'], c['a'] & 255, c['a'] >> 8, int(min(1, c['deep']*1.25)*255)] for c in C], np.uint8); p = np.array([c['p'] for c in C]); nn = np.array([c['n'] for c in C]); w = np.array([c['w'] for c in C]); pi = np.round(p*S16).astype(np.int16); ni = np.round(nn*127).astype(np.int8); wi = np.clip(np.round(w*6000), 1, 255).astype(np.uint8); dp = np.diff(pi, axis=0, prepend=0)
    return np.concatenate([h.ravel(), pi.reshape(-1).view(np.uint8), ni.reshape(-1).view(np.uint8), wi.ravel()]).tobytes()
def write(zone, X, big, small, wmin, wmax, mb, ms):
    a = cards(X, big, mb, wmin, wmax, zone); b = cards(X, small, ms, wmin*1.25, wmax*1.3, zone); raw = pack(a, mb)+pack(b, ms); E[zone] = dict(fine=[len(a), mb], small=[len(b), ms], data=base64.b64encode(gzip.compress(raw, 9)).decode()); print(zone, len(X), 'strands ->', len(a), len(b), 'cards', len(E[zone]['data'])//1024, 'KB', 'len', round(np.mean([c['L'] for c in a]), 3), 'width', round(float(np.mean([c['w'].mean() for c in a])), 4)); return a
made = []
ear1 = (abs(r0[:, 0]) > .066) & (abs(r0[:, 1]-M['EAR'][1]) < .030) & (r0[:, 2] > -.004) & (r0[:, 2] < .038); hx = np.nonzero(~face & (Z == 0) & ~(ear1 & (L < .05)))[0]      # (nothing grows out of an ear)
if what in ('hair', 'all') and len(hx):
    X = conform(Q[hx], 'hair'); l = L[hx]; lim = .012 if np.percentile(l, 90) < .09 else .030; long = X[l > lim]; short = X[(l <= lim) & (l > .006)]; extra = fill(short, long, 0, 0, .0030); print('long', len(long), 'bare places filled by', len(extra)); X = np.concatenate([long, extra]); made += write('hair', X, 540, 330, .0050, .020, 11, 7)
if what in ('face', 'all'):
    for z, m in (('stache', ismo), ('beard', face & ~ismo)):
        q = np.nonzero(m)[0]
        if len(q) < 300: continue
        X = conform(Q[q], 'face'); l = L[q]; np.save(src.replace('.json', f'-{z}.npy'), X[:, 0].astype(np.float32)); big = np.percentile(l, 90) > .06; X = X[l > (.020 if big else .004)]
        made += write(z, X, *((90, 48) if z == 'stache' else (300, 170)), .0022, .012 if big else .0052, *((9, 6) if big else (5, 4)))
# ---- the cord it is tied with (cyan on the sculpture): where, how thick, which way
glb = src.replace('.json', '.glb'); sys.path.insert(0, os.path.join(root, 'tools/props')); import look
GP, GN, GU, GF, gc, _, _ = look.load(glb); gt = np.asarray(gc.resize((1024, 1024)), float)[np.clip((GU[:, 1]*1024).astype(int), 0, 1023), np.clip((GU[:, 0]*1024).astype(int), 0, 1023)]; cy = (gt[:, 2] > 90) & (gt[:, 2] > gt[:, 0]*1.7) & (gt[:, 2] > gt[:, 1]*.95)
if cy.sum() > 60:
    H = np.array(d['head']).reshape(-1, 3); GR = np.stack([-GP[:, 2], GP[:, 1], GP[:, 0]], 1); sc = np.ptp(H[:, 1])/np.ptp(GR[:, 1]); GR = (GR-(GR.max(0)+GR.min(0))/2)*sc+(H.max(0)+H.min(0))/2; T = GR[cy]; T = np.stack([(T[:, 0]-nose[0])*sx, ymap(T[:, 1]), M['TIP'][2]+(T[:, 2]-nose[2])*sz], 1)
    T = conform(np.concatenate([np.repeat(T[:, None], P.shape[1], 1), Q[hx]]), 'hair')[:len(T), 0]; c = np.median(T, 0); T = T[np.linalg.norm(T-c, axis=1) < .05]; c = T.mean(0); w, v = np.linalg.eigh(np.cov((T-c).T)); ax = v[:, 0]*np.sign(v[1, 0] or 1); h = (T-c)@ax; rad = np.median(np.linalg.norm((T-c)-h[:, None]*ax, axis=1)); _, i = skin.query(c); E['tie'] = [round(float(x), 4) for x in [*c, *ax, rad, np.percentile(abs(h), 92)]]+[int(HIo[i])]; print('tie', E['tie'])
out = os.path.join(root, 'cast', f'hair-{name}.js'); open(out, 'w').write('// A way of wearing hair for the kit of js/kit.js: ribbons laid by tools/hair/bake.py along strands that mesh-2-hair (MIT, VibeGameEngine) drew over a sculpture of our own. MIT: LICENSE-kit.txt.\nexport const HAIR = '+json.dumps(E, separators=(',', ':'))+';\n'); print(out, os.path.getsize(out)//1024, 'KB')
if len(sys.argv) > 5:                       # a look at it, on our head
    import cv2; S = 560; row = []; c0 = np.array([0, 1.50, .0]); kk = S/.50
    for yaw in (0, -.8, -1.57, 3.14):
        cs, sn = np.cos(yaw), np.sin(yaw); R = np.array([[cs, 0, sn], [0, 1, 0], [-sn, 0, cs]]); im = np.full((S, S, 3), 235, np.uint8); A = (SP-c0)@R.T; it = []; B = A[SF]; nn = norm(np.cross(B[:, 1]-B[:, 0], B[:, 2]-B[:, 0])); keep = (nn[:, 2] > 0) & (SP[SF][:, :, 1].mean(1) > 1.2)
        for t in np.nonzero(keep)[0]: l = 90+130*max(0, nn[t, 2]*.7+nn[t, 1]*.3); it.append((B[t, :, 2].mean(), B[t], (l*.75, l*.85, l)))
        for i, c in enumerate(made):
            p, nr = c['p'], c['n']; t = norm(np.gradient(p, axis=0)); sd = norm(np.cross(t, nr))*c['w'][:, None]/2; a, b = (p-sd-c0)@R.T, (p+sd-c0)@R.T; nz = (nr@R.T); g = 30+12*((i*37) % 7)
            for j in range(len(p)-1): f = .55+.6*abs(nz[j, 1])+.25*max(0, nz[j, 2]); it.append((max(a[j, 2], b[j, 2]), np.array([a[j], b[j], b[j+1], a[j+1]]), (g*f*.7, g*f*.85, g*f*1.1)))
        it.sort(key=lambda e: e[0])
        for z, q, col in it: cv2.fillConvexPoly(im, np.int32(np.stack([S/2+q[:, 0]*kk, S/2-q[:, 1]*kk], 1)), tuple(float(v) for v in col), cv2.LINE_AA)
        row.append(im)
    cv2.imwrite(sys.argv[5], np.hstack(row))
