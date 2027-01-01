# pack.py <model folder> <out folder>: the trained model in four bits, wrapped so that a plain web page may fetch it (two .wasm files whose only content is one custom section), and its word table.
import sys, json, struct, numpy as np, torch
from safetensors.torch import load_file
src, out = sys.argv[1:3]; W = load_file(f'{src}/model.safetensors'); c = json.load(open(f'{src}/config.json')); N = c['num_hidden_layers']
def q4(w):                                                       # runs of 32, each with the scale that loses least
    r, n = w.shape; b = w.reshape(-1, 32).astype(np.float32); i = np.abs(b).argmax(1); top = b[np.arange(len(b)), i]; best = None; err = np.full(len(b), np.inf, np.float32); S = np.zeros(len(b), np.float32)
    for k in np.linspace(0.72, 1.06, 18):
        for s in (-top/8*k, np.abs(top)/7*k):
            s = np.where(s == 0, 1e-9, s).astype(np.float16).astype(np.float32); s = np.where(s == 0, 1e-7, s); q = np.clip(np.rint(b/s[:, None]), -8, 7); e = ((q*s[:, None]-b)**2).sum(1); m = e < err; S[m] = s[m]; err[m] = e[m]
    q = (np.clip(np.rint(b/S[:, None]), -8, 7)+8).astype(np.uint8); p = (q[:, :16] | (q[:, 16:] << 4)); return p.tobytes(), S.astype(np.float16).tobytes(), float(np.sqrt(err.sum()/(b**2).sum()))
parts = []; loss = []
P = ['self_attn.q_proj', 'self_attn.k_proj', 'self_attn.v_proj', 'self_attn.o_proj', 'mlp.gate_proj', 'mlp.up_proj', 'mlp.down_proj']
g = lambda k: W[k].float().numpy()
e = g('model.embed_tokens.weight'); es = np.abs(e).max(1)/127; es[es == 0] = 1e-9; head = np.rint(e/es[:, None]).astype(np.int8).tobytes()+es.astype(np.float32).tobytes()+g('model.norm.weight').astype(np.float32).tobytes()
body = [bytearray(head), bytearray()]
for l in range(N):
    f = body[0 if l < N//2-2 else 1]; f += g(f'model.layers.{l}.input_layernorm.weight').astype(np.float32).tobytes()+g(f'model.layers.{l}.post_attention_layernorm.weight').astype(np.float32).tobytes()
    for p in P: a, s, x = q4(g(f'model.layers.{l}.{p}.weight')); f += a+s; loss.append(x)
def leb(n):
    o = bytearray()
    while True:
        b = n & 127; n >>= 7; o.append(b | (128 if n else 0))
        if not n: return bytes(o)
for i, b in enumerate(body):
    name = b'voice'; sec = leb(len(name))+name+bytes(b); open(f'{out}/mind-{i}.wasm', 'wb').write(b'\0asm\1\0\0\0'+b'\0'+leb(len(sec))+sec); print(i, len(b)/2**20, 'MiB')
t = json.load(open(f'{src}/tokenizer.json'))['model']; v = [None]*len(t['vocab'])
for k, i in t['vocab'].items(): v[i] = k
json.dump({'v': v, 'm': [' '.join(m) if isinstance(m, list) else m for m in t['merges']], 'first': N//2-2}, open(f'{out}/words.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('lost in the packing, mean', np.mean(loss), 'worst', max(loss))
