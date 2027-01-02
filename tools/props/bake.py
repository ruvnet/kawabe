# A model as it comes has thousands of scraps of picture, half of the sheet wasted, and its faces cannot be made fewer without tearing at every cut. Here its points are joined again, its faces made fewer,
# its surface laid out afresh in large pieces, and the old pictures carried over, texel by texel, from the nearest place on the old surface. That is done three times: for near, for the middle distance and
# for far, each with fewer faces and a smaller picture of its own.   python3 -I bake.py <props> <name> <model.glb> <front> <faces:size,faces:size,faces:size> [key=value ...]
#   glow: how strongly what is lit shines (1)   pale: 1 if pale paper is lit too (0)   lift: brightness (1)   floor: keep the underside (0)   crease: the angle from which an edge is hard (38)   hi, sat: how bright and how strong a warm colour must be to count as lit (.42 .4)   metal: 1 if what is metal is not lit (0)   front: how much larger the front is on the sheet (1)
#   emit: 1 if the model says itself what shines (a picture of its own for it, as the Blender tools in mcp/ write): then nothing is guessed from colour
#   bands: heights (0 to 1, a:b:c) at which the dark openings in upright walls are windows with a light behind them   tint: how warm they must be (1.1)   paper: how bright pale paper must be to count as lit (.72)   red: 1 if bright red paper is lit (0)
#   zones: where the front is paper or an open door with a light behind it: left:right:low:high in shares of the front seen from the street, more of them after a comma
import sys, os, time
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from look import load, shining
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, median_filter, distance_transform_edt
import xatlas, fast_simplification
out, name, glb, front = sys.argv[1:5]; levels = [tuple(map(int, l.split(':'))) for l in sys.argv[5].split(',')]; opt = dict(glow=1., pale=0., lift=1., floor=0., crease=38., bottom=.004, hi=.42, sat=.4, metal=0., front=1., paper=.72, tint=1.1, red=0., emit=0.); opt.update({k: v if k in ('bands', 'zones') else float(v) for k, v in (a.split('=') for a in sys.argv[6:])}); t0 = time.time()
P, N, UV, F, col, orm, nrm = load(glb); P, N, F = P.astype(np.float64), N.astype(np.float64), F.astype(np.int64); turn = {'+z': lambda x, z: (x, z), '-z': lambda x, z: (-x, -z), '-x': lambda x, z: (z, -x), '+x': lambda x, z: (-z, x)}[front]
for A in (P, N): A[:, 0], A[:, 2] = turn(A[:, 0].copy(), A[:, 2].copy())
P -= (P.max(0)+P.min(0))/2; unit = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
# joined again, without its underside
_, idx, inv = np.unique(np.round(P*2e4).astype(np.int64), axis=0, return_index=True, return_inverse=True); W = P[idx]; G = inv.reshape(-1)[F]; G = G[(G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 2] != G[:, 0])]
if not opt['floor']: fn = unit(np.cross(W[G[:, 1]]-W[G[:, 0]], W[G[:, 2]]-W[G[:, 0]])); G = G[~((fn[:, 1] < -.8) & (W[G][:, :, 1].max(1) < W[:, 1].min()+opt['bottom']))]
def spread(U, T, S, *att):      # every texel inside a face: where it is, and what its corners carry, blended
    X = U*S-.5; ids, B = [], []
    for f, tri in enumerate(T):
        x, y = X[tri, 0], X[tri, 1]; d = (x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0])
        if abs(d) < 1e-9: continue
        x0, x1, y0, y1 = max(0, int(np.floor(x.min()))), min(S-1, int(np.ceil(x.max()))), max(0, int(np.floor(y.min()))), min(S-1, int(np.ceil(y.max())))
        if x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1+1), np.arange(y0, y1+1)); b1 = ((gx-x[0])*(y[2]-y[0])-(x[2]-x[0])*(gy-y[0]))/d; b2 = ((x[1]-x[0])*(gy-y[0])-(gx-x[0])*(y[1]-y[0]))/d; b0 = 1-b1-b2; s = .5*(abs(x).max()*0+1)*(abs(x[1]-x[0])+abs(y[1]-y[0])+abs(x[2]-x[0])+abs(y[2]-y[0]))/max(abs(d), 1e-9); e = -min(.7*s, .6); m = (b0 >= e) & (b1 >= e) & (b2 >= e)
        if m.any(): n = int(m.sum()); ids.append(np.stack([gy[m], gx[m], np.full(n, f)], 1)); B.append(np.stack([b0[m], b1[m], b2[m]], 1))
    ids, B = np.concatenate(ids), np.concatenate(B).astype(np.float32); return ids, [np.einsum('ij,ijk->ik', B, a[T[ids[:, 2]]].astype(np.float32)) for a in att]
# the old surface as a cloud of texels
S0 = 3072; oi, (op, on, ou) = spread(UV.astype(np.float64), F, S0, P, N, UV); on = unit(on); Ta = {}; 
def grads(Pf, Uf): d1, d2, u1, u2 = Pf[:, 1]-Pf[:, 0], Pf[:, 2]-Pf[:, 0], Uf[:, 1]-Uf[:, 0], Uf[:, 2]-Uf[:, 0]; d = u1[:, 0]*u2[:, 1]-u2[:, 0]*u1[:, 1]; d = np.where(abs(d) < 1e-14, 1e-14, d)[:, None]; return (d1*u2[:, 1:]-d2*u1[:, 1:])/d, (d2*u1[:, :1]-d1*u2[:, :1])/d
def sheet(im): return np.asarray(im.resize((S0, S0), Image.LANCZOS) if im.size[0] != S0 else im, np.float32)/255
C, O, M = (sheet(i)[oi[:, 0], oi[:, 1]] for i in (col, orm, nrm)); E = sheet(shining(glb))[oi[:, 0], oi[:, 1]].max(-1) if opt['emit'] else np.zeros(len(C), np.float32); tu, tv = grads(P[F], UV[F].astype(np.float64)); tu, tv = unit(tu).astype(np.float32)[oi[:, 2]], unit(tv).astype(np.float32)[oi[:, 2]]; m = M*2-1; on = unit(on*np.maximum(m[:, 2:], .15)+tu*m[:, :1]-tv*m[:, 1:2]); geo = unit(np.cross(P[F][:, 1]-P[F][:, 0], P[F][:, 2]-P[F][:, 0])).astype(np.float32)[oi[:, 2]]
keep = P[F][oi[:, 2]][:, :, 1].max(1) > P[:, 1].min()+(0 if opt['floor'] else opt['bottom']); op, on, geo, C, O, E = (a[keep] for a in (op, on, geo, C, O, E)); print('   ', len(op), 'old texels', round(time.time()-t0), 's', flush=True)
NK = .03; tree = cKDTree(np.concatenate([op, geo*NK], 1).astype(np.float32), leafsize=24, balanced_tree=False, compact_nodes=False)
def parted(V, T, want):
    """Fewer faces for a model put together out of many closed parts (emit=1): each part is made simpler by itself and keeps its area, so that a thin roof is never folded away to nothing;
    what is smallest to the eye is left out when that is not enough."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    n = len(V); _, lab = connected_components(coo_matrix((np.ones(len(T)*2), (np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]])), (n, n)), directed=False); lab = lab[T[:, 0]]; order = np.argsort(lab, kind='stable'); T = T[order]; lab = lab[order]; cuts = np.r_[0, np.nonzero(np.diff(lab))[0]+1, len(T)]
    def area(v, t): return np.linalg.norm(np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]), axis=1).sum()/2
    parts = []
    for a, b in zip(cuts, cuts[1:]): used, t = np.unique(T[a:b], return_inverse=True); t = t.reshape(-1, 3); v = V[used]; parts.append([v, t, area(v, t), np.ptp(v, 0).max()])
    def less(v, t, full, to):
        if len(t) <= 16 or to >= len(t): return v, t
        for k in range(7):
            m = int(min(len(t), max(8, to)*1.45**k))
            if m >= len(t)*.93: return v, t
            v2, t2 = fast_simplification.simplify(v.astype(np.float32), t.astype(np.int32), target_count=m, agg=3)
            if len(t2) and abs(area(np.asarray(v2, np.float64), t2)/full-1) < .09 and (np.abs(v2.max(0)-v.max(0)).max()+np.abs(v2.min(0)-v.min(0)).max()) < .04*np.ptp(v, 0).max(): return np.asarray(v2, np.float64), np.asarray(t2, np.int64)
        return v, t
    total = sum(len(p[1]) for p in parts); ratio = want/total; best = parts
    for turn in range(6):
        if total <= want: break
        best = [[*less(v, t, ar, len(t)*min(1, ratio*(ar/max(1e-9, len(t))*total/sum(q[2] for q in parts))**.25)), ar, sz] for v, t, ar, sz in parts]; got = sum(len(p[1]) for p in best)
        if got <= want*1.06 or ratio < .02: break
        ratio *= max(.5, want/got)
    got = sum(len(p[1]) for p in best)
    if got > want*1.06:      # the least of them, for their faces, go first
        rank = np.argsort([p[2]/len(p[1])*p[3] for p in best]); drop = set()
        for i in rank:
            if got <= want: break
            got -= len(best[i][1]); drop.add(int(i))
        best = [p for i, p in enumerate(best) if i not in drop]; print(len(drop), 'small parts left out of', len(parts), flush=True)
    at, VV, TT = 0, [], []
    for v, t, *_ in best: VV.append(v); TT.append(t+at); at += len(v)
    return np.concatenate(VV), np.concatenate(TT)
def bake(lv, want, size):
    V, T = W, G
    V, T = W.astype(np.float32), G.astype(np.int32)
    if opt['emit']: V, T = parted(W, G, want)
    else:
     for agg in (2, 3, 4, 5, 7, 9):      # gently first, and harder only as far as it takes
         if len(T) > want*1.04: V, T = fast_simplification.simplify(np.asarray(V, np.float32), np.asarray(T, np.int32), target_count=want, agg=agg)
    V = np.asarray(V, np.float64); T = np.asarray(T, np.int64)
    e1, e2 = V[T[:, 1]]-V[T[:, 0]], V[T[:, 2]]-V[T[:, 0]]; area = np.cross(e1, e2); ok = np.linalg.norm(area, axis=1) > 1e-10; T, area = T[ok], area[ok]; fn = unit(area)
    # a direction for every corner: that of the faces round it which do not turn away from its own by more than the crease
    near = [[] for _ in range(len(V))]; [near[v].append(f) for f, tri in enumerate(T) for v in tri]; lim = np.cos(np.radians(opt['crease'])); corner = np.zeros((len(T), 3, 3))
    for f, tri in enumerate(T):
        for k, v in enumerate(tri): L = np.array(near[v]); corner[f, k] = area[L[fn[L] @ fn[f] > lim]].sum(0)
    corner = unit(corner); key = np.concatenate([T.reshape(-1, 1), np.round(corner.reshape(-1, 3)*200).astype(np.int64)], 1); _, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); V2, N2, T2 = V[T.reshape(-1)[idx]], corner.reshape(-1, 3)[idx], inv.reshape(-1, 3)
    print(name, len(F), '->', len(T2), 'faces', round(time.time()-t0), 's', flush=True)
    # laid out afresh
    A = xatlas.Atlas(); cen = V[T].mean(1)/np.ptp(V, 0); part = np.zeros(len(T), int)      # what is looked at from near is given more of the sheet
    if opt['front'] != 1: part[(fn[:, 2] > .3) & (cen[:, 2] > .05)] = 1; part[(fn[:, 2] < -.3) & (cen[:, 2] < -.05)] = 2; part[(abs(fn[:, 0]) > .8) | (fn[:, 1] < -.5)] = 2; part[(fn[:, 1] > .5)] = 0; part[(cen[:, 2] > .22) & (fn[:, 1] < .5) & (cen[:, 1] < .0)] = 1
    groups = [(np.nonzero(part == k)[0], w) for k, w in ((0, 1.), (1, opt['front']), (2, .7)) if (part == k).any()]; cut = []
    for gi, w in groups: used, ti = np.unique(T[gi], return_inverse=True); cut.append(used); A.add_mesh((V[used]*w).astype(np.float32), ti.reshape(-1, 3).astype(np.uint32))
    co = xatlas.ChartOptions(); co.max_cost = 10; co.normal_deviation_weight = .7; co.max_iterations = 2; po = xatlas.PackOptions(); po.resolution = size; po.padding = 3; po.bilinear = True; A.generate(co, po); vm, T3, uv, at_ = [], [], [], 0
    for k in range(len(groups)): a, t, u = A[k]; vm.append(cut[k][a]); T3.append(t.astype(np.int64)+at_); uv.append(u); at_ += len(a)
    vm, T3, uv = np.concatenate(vm), np.concatenate(T3), np.concatenate(uv); corner = corner[np.concatenate([g[0] for g in groups])]
    # its points are cut both where the picture is and where an edge is hard
    ck = np.concatenate([T3.reshape(-1, 1), np.round(corner.reshape(-1, 3)*200).astype(np.int64)], 1); _, idx, inv = np.unique(ck, axis=0, return_index=True, return_inverse=True); src = T3.reshape(-1)[idx]; VP, VN, VU, VT = V[vm[src]], corner.reshape(-1, 3)[idx], uv[src].astype(np.float64), inv.reshape(-1, 3)
    print('   ', A.chart_count, 'pieces', len(VP), 'points, sheet filled', round(float(A.utilization)*100), '%', round(time.time()-t0), 's', flush=True)
    ni, (np_, nn) = spread(VU, VT, size, VP, VN); nn = unit(nn); face = unit(np.cross(VP[VT][:, 1]-VP[VT][:, 0], VP[VT][:, 2]-VP[VT][:, 0])).astype(np.float32)[ni[:, 2]]
    D, J = tree.query(np.concatenate([np_, face*NK], 1).astype(np.float32), k=3, workers=-1, eps=.1); w = 1/(D+1e-4)**2; w /= w.sum(1, keepdims=True); w = w[..., None].astype(np.float32); mix = lambda a: (a[J]*w).sum(1); c, o, n = mix(C), mix(O), unit(mix(on)); 
    extra = (E[J]*w[..., 0]).sum(1).astype(np.float32)
    if 'bands' in opt:
        y = (np_[:, 1]-V[:, 1].min())/np.ptp(V[:, 1]); hb = np.zeros(len(c), bool)
        for h in str(opt['bands']).split(':'): a, _, d = h.partition('~'); hb |= abs(y-float(a)) < float(d or .02)
        top_ = c.max(1); dark = hb & (abs(face[:, 1]) < .5) & (top_ < .52) & (c[:, 0] > c[:, 2]*opt['tint']); bar = np.clip((top_-.16)/.26, 0, 1)[:, None]; c = np.where(dark[:, None], np.array([1., .66, .30], np.float32)*(.30+.66*bar), c).astype(np.float32); extra = dark*(.25+.75*bar[:, 0])
    if 'zones' in opt:
        u_, y_ = (np_[:, 0]-V[:, 0].min())/np.ptp(V[:, 0]), (np_[:, 1]-V[:, 1].min())/np.ptp(V[:, 1]); inz = np.zeros(len(c), bool)
        for z in opt['zones'].split(','): a, b_, l, h = map(float, z.split(':')); inz |= (u_ > a) & (u_ < b_) & (y_ > l) & (y_ < h)
        inz &= (face[:, 2] > .3) & (np_[:, 2] > 0); hh = c.max(1); redd = (c[:, 1] < c[:, 0]*.5); extra = np.maximum(extra, inz*~redd*(c[:, 0] >= c[:, 2])*np.clip((hh-.30)/.26, 0, 1)*.95)
    # how it leans, told in the frame js/models3d.js works out for itself: along the way the picture runs, square to the surface
    gu, gv = grads(VP[VT], VU[VT]); E1, E2 = VP[VT][:, 1]-VP[VT][:, 0], VP[VT][:, 2]-VP[VT][:, 0]; U1, U2 = VU[VT][:, 1]-VU[VT][:, 0], VU[VT][:, 2]-VU[VT][:, 0]; f = ni[:, 2]; cr = np.cross; R1, R2 = cr(E2[f], nn), cr(nn, E1[f]); tt, bb = R1*U1[f, :1]+R2*U2[f, :1], R1*U1[f, 1:]+R2*U2[f, 1:]; sg = np.sign((E1[f]*R1).sum(1))[:, None]; L = np.sqrt(np.maximum((tt**2).sum(1), (bb**2).sum(1)))[:, None]; tt, bb = tt*sg/np.maximum(L, 1e-20), bb*sg/np.maximum(L, 1e-20)
    dn = (n*nn).sum(1, keepdims=True); n = unit(n+nn*np.clip(.45-dn, 0, 1.5)*2.2); q = n/np.maximum((n*nn).sum(1, keepdims=True), .3); a11, a12, a22, r1, r2 = (tt*tt).sum(1), (tt*bb).sum(1), (bb*bb).sum(1), (q*tt).sum(1), (q*bb).sum(1); d = np.maximum(a11*a22-a12**2, 1e-4); mx, my = (r1*a22-r2*a12)/d, (r2*a11-r1*a12)/d; mm = np.clip(np.stack([mx, my], 1), -1, 1)*.5+.5
    # on to the sheet, and what lies between the pieces filled from their rims
    full = np.zeros((size, size, 9), np.float32); full[..., 3:5] = .5; hit = np.zeros((size, size), bool); full[ni[:, 0], ni[:, 1]] = np.concatenate([c, mm, o, extra[:, None]], 1); hit[ni[:, 0], ni[:, 1]] = True; ii = distance_transform_edt(~hit, return_distances=False, return_indices=True); full = full[ii[0], ii[1]]
    c = full[..., :3]; r, g, b = c[..., 0], c[..., 1], c[..., 2]; ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1)); hi, lo = c.max(-1), c.min(-1); sat = (hi-lo)/np.maximum(hi, .02); hue = (g-b)/np.maximum(r-b, .02); warm = ss(.22, .36, hue)*(1-ss(.80, .95, hue))*(r >= g)*(g >= b); lit = warm*ss(opt['sat'], opt['sat']+.18, sat)*ss(opt['hi'], opt['hi']+.2, hi)
    if opt['pale']: lit = np.maximum(lit, opt['pale']*warm*ss(.10, .2, sat)*ss(opt['paper'], opt['paper']+.12, hi))
    if opt['emit']: lit = lit*0
    lit = np.maximum(lit, full[..., 8]); lit = np.maximum(lit, opt['red']*ss(.60, .78, hi)*ss(.5, .66, sat)*(1-ss(.34, .5, hue))*(r >= np.maximum(g, b))); lit = np.clip(gaussian_filter(median_filter(lit, 3)*(1-opt['metal']*ss(.3, .6, full[..., 7])), .7*size/1024)*opt['glow'], 0, 1); rough, ao = np.clip(full[..., 6], .18, 1), np.clip(full[..., 5], 0, 1)
    def put(a, tag, ql): Image.fromarray((np.clip(a, 0, 1)*255+.5).astype(np.uint8)).save(f'{out}/{name}-{lv}{tag}.webp', quality=ql, method=6)
    put(c*opt['lift'], 'c', 88 if lv < 2 else 90); put(np.dstack([full[..., 3], full[..., 4], rough]), 'n', 86); put(np.dstack([lit, ao, ao*0]), 'g', 78)
    # its points, sixteen bytes each, and its faces
    half = np.ptp(P, 0)/2; order = np.full(len(VP), -1, np.int64); flat = VT.reshape(-1); u, first = np.unique(flat, return_index=True); seq = u[np.argsort(first)]; order[seq] = np.arange(len(seq)); A_ = np.zeros(len(seq), np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('u', '<u2', 2)])); A_['p'][:, :3] = np.round(np.clip(VP[seq]/half, -1, 1)*32767); m_ = unit(VN[seq]*half); A_['n'][:, :3] = np.round(m_*127); A_['u'] = np.round(np.clip(VU[seq], 0, 1)*65535); wide = len(seq) > 65535
    open(f'{out}/{name}-{lv}.bin', 'wb').write(A_.tobytes()+order[flat].astype('<u4' if wide else '<u2').tobytes()); print('   ', lv, 'lit', round(float((lit > .5).mean())*100, 1), '%', 'rough', round(float(rough.mean()), 2), sum(os.path.getsize(f'{out}/{f}') for f in os.listdir(out) if f.startswith(f'{name}-{lv}')) >> 10, 'KB', round(time.time()-t0), 's', flush=True)
    return dict(points=len(seq), faces=len(flat), **(dict(wide=1) if wide else {})), (V, T)
made = [bake(i, *l) for i, l in enumerate(levels)]
# how high its top is over every place of its foot (40 by 40), for whoever stands or climbs on it
V, T = made[0][1]; lo, hi = P.min(0), P.max(0); G_ = 40; top = np.full((G_, G_), -1.); Q = (V-lo)/(hi-lo)
for tri in T:
    a, b, c = Q[tri]; x, y = np.array([a[0], b[0], c[0]])*G_, np.array([a[2], b[2], c[2]])*G_; d = (x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0])
    if abs(d) < 1e-9: continue
    x0, x1, y0, y1 = max(0, int(x.min())), min(G_-1, int(x.max()+.5)), max(0, int(y.min())), min(G_-1, int(y.max()+.5))
    if x1 < x0 or y1 < y0: continue
    gx, gy = np.meshgrid(np.arange(x0, x1+1)+.5, np.arange(y0, y1+1)+.5); b1 = ((gx-x[0])*(y[2]-y[0])-(x[2]-x[0])*(gy-y[0]))/d; b2 = ((x[1]-x[0])*(gy-y[0])-(gx-x[0])*(y[1]-y[0]))/d; m = (b1 >= -1e-6) & (b2 >= -1e-6) & (b1+b2 <= 1+1e-6); h = a[1]*(1-b1-b2)+b[1]*b1+c[1]*b2; w = top[y0:y1+1, x0:x1+1]; w[m] = np.maximum(w[m], h[m])
import json; AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'; json.dump(dict(size=[round(float(v), 4) for v in hi-lo], levels=[m[0] for m in made], top=''.join(AB[0 if v < 0 else 1+int(round(v*62))] for v in top.reshape(-1))), open(f'{out}/{name}.json', 'w'))
