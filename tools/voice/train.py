# Teaches the small model our villagers' lessons.   train.py <model in> <train.jsonl> <model out> [steps] [batch]
import torch, json, sys, time, math, random
from transformers import AutoTokenizer, AutoModelForCausalLM
torch.set_num_threads(int(__import__("os").environ.get("THREADS", 2))); random.seed(1); torch.manual_seed(1)
src, data, out = sys.argv[1:4]; steps = int(sys.argv[4]) if len(sys.argv) > 4 else 3000; B = int(sys.argv[5]) if len(sys.argv) > 5 else 8
tk = AutoTokenizer.from_pretrained(src); m = AutoModelForCausalLM.from_pretrained(src, dtype=torch.float32); m.train(); END = '<|im_end|>'
low = int(sys.argv[sys.argv.index('--keep')+1]) if '--keep' in sys.argv else 0                    # the lowest layers are left as they came: a third less memory, and they only learn to read anyway
for l in m.model.layers[:low]: l.requires_grad_(False)
rows = [json.loads(l) for l in open(data)]; ex = []
for r in rows:
    p = tk(r['p'], add_special_tokens=False)['input_ids']; a = tk(r['a']+END, add_special_tokens=False)['input_ids']; ex.append((p, a))
print(len(ex), 'lessons, mean length', sum(len(p)+len(a) for p, a in ex)/len(ex), flush=True)
opt = torch.optim.AdamW([q for q in m.parameters() if q.requires_grad], lr=3e-4, betas=(.9, .98), weight_decay=.01); order = []; t0 = time.time(); run = None; amp = '--bf16' in sys.argv
for s in range(steps):
    if len(order) < B*16: o = list(range(len(ex))); random.shuffle(o); order += o
    if s % 16 == 0: pool = sorted([order.pop() for _ in range(B*16)], key=lambda i: len(ex[i][0])+len(ex[i][1])); groups = [pool[k*B:(k+1)*B] for k in range(16)]; random.shuffle(groups)
    g = groups[s % 16]; L = max(len(ex[i][0])+len(ex[i][1]) for i in g); ids = torch.zeros(B, L, dtype=torch.long); lab = torch.full((B, L), -100); att = torch.zeros(B, L, dtype=torch.long)
    for k, i in enumerate(g): p, a = ex[i]; n = len(p)+len(a); ids[k, :n] = torch.tensor(p+a); lab[k, len(p):n] = torch.tensor(a); att[k, :n] = 1
    for q in opt.param_groups: q['lr'] = 3e-4*min(1, (s+1)/80)*(.5+.5*math.cos(math.pi*s/steps))+4e-6
    with torch.autocast('cpu', dtype=torch.bfloat16, enabled=amp): h = m.model(inputs_embeds=m.model.embed_tokens(ids).detach() if low else m.model.embed_tokens(ids), attention_mask=att).last_hidden_state; keep = lab[:, 1:] != -100; lg = m.lm_head(h[:, :-1][keep]); loss = torch.nn.functional.cross_entropy(lg.float(), lab[:, 1:][keep])
    loss.backward(); torch.nn.utils.clip_grad_norm_(m.parameters(), 1.0); opt.step(); opt.zero_grad(set_to_none=True); run = loss.item() if run is None else run*.97+loss.item()*.03
    if s % 20 == 0: print(s, round(run, 3), round((time.time()-t0)/(s+1), 2), 's/step', flush=True)
    if s % 250 == 249: m.save_pretrained(out); tk.save_pretrained(out)
m.save_pretrained(out); tk.save_pretrained(out); print('done', flush=True)
