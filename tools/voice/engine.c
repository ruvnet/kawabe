// The villagers' voice, run on the processor with 128-bit SIMD and nothing else: a Llama of 64 thin layers, weights in four bits (docs/adr/0081).
// Built by build.sh to voice/engine.wasm (a few kilobytes). No library: memory is laid out by init() in one piece and never grows afterwards.
//   weights   four bits, in runs of 32 with one scale each. Packed so that the low halves of 16 bytes are values 0 to 15 and the high halves 16 to 31
//   activity  sixteen-bit whole numbers, twelve bits used, one scale for each vector: the dots are exact, and the loss is all in the weights
#include <wasm_simd128.h>
#include <stdint.h>
#define L 64
#define D 256
#define HEADS 4
#define HD 64
#define FF 768
#define V 8192
#define CTX 448
#define TB 16
typedef v128_t v;
extern unsigned char __heap_base;
static uint8_t *w4[L][7]; static float *sc[L][7], *n1, *n2, *nf; static int8_t *emb; static float *embs;      // q k v o gate up down; two norms a layer and a last one; the word table in eight bits
static float *KC, *VC, *logits, *X, *Q, *K, *VV, *G, *U, *O, *cs, *sn; static int16_t *A; static float ascale[TB]; static int32_t *toks;
static int16_t row[FF] __attribute__((aligned(16)));
static uint32_t top; static void *take(uint32_t n) { uint32_t p = (top + 63) & ~63u; top = p + n; uint32_t have = __builtin_wasm_memory_size(0) * 65536u; if (top > have) __builtin_wasm_memory_grow(0, (top - have + 65535) / 65536); return (void *)p; }
static const int ROWS[7] = { D, D, D, D, FF, FF, D }, COLS[7] = { D, D, D, D, D, D, FF };
// where the caller is to put things: which = layer * 8 + matrix for nibbles, +7 unused; scales the same in at_scale
__attribute__((export_name("init"))) uint32_t init(void) {
  top = (uint32_t)&__heap_base; for (int l = 0; l < L; l++) for (int m = 0; m < 7; m++) { w4[l][m] = take(ROWS[m] * COLS[m] / 2); sc[l][m] = take(ROWS[m] * COLS[m] / 32 * 4); }
  n1 = take(L * D * 4); n2 = take(L * D * 4); nf = take(D * 4); emb = take(V * D); embs = take(V * 4); KC = take(L * CTX * D * 4); VC = take(L * CTX * D * 4); logits = take(V * 4);
  X = take(TB * D * 4); Q = take(TB * D * 4); K = take(TB * D * 4); VV = take(TB * D * 4); G = take(TB * FF * 4); U = take(TB * FF * 4); O = take(TB * FF * 4); A = take(TB * FF * 2); cs = take(CTX * HD / 2 * 4); sn = take(CTX * HD / 2 * 4); toks = take(TB * 4); return top;
}
__attribute__((export_name("at"))) uint32_t at(int what, int l, int m) { switch (what) { case 0: return (uint32_t)w4[l][m]; case 1: return (uint32_t)sc[l][m]; case 2: return (uint32_t)(n1 + l * D); case 3: return (uint32_t)(n2 + l * D); case 4: return (uint32_t)nf; case 5: return (uint32_t)emb; case 6: return (uint32_t)embs; case 7: return (uint32_t)logits; case 8: return (uint32_t)toks; case 9: return (uint32_t)cs; default: return (uint32_t)sn; } }
// e to the x, four at a time: 2^n by the exponent bits, the rest by a short polynomial
static inline v vexp(v x) { x = wasm_f32x4_max(wasm_f32x4_min(x, wasm_f32x4_splat(87.f)), wasm_f32x4_splat(-87.f)); v n = wasm_f32x4_nearest(wasm_f32x4_mul(x, wasm_f32x4_splat(1.44269504f))), r = wasm_f32x4_sub(wasm_f32x4_sub(x, wasm_f32x4_mul(n, wasm_f32x4_splat(0.693359375f))), wasm_f32x4_mul(n, wasm_f32x4_splat(-2.12194440e-4f)));
  v p = wasm_f32x4_splat(1.f / 720); p = wasm_f32x4_add(wasm_f32x4_mul(p, r), wasm_f32x4_splat(1.f / 120)); p = wasm_f32x4_add(wasm_f32x4_mul(p, r), wasm_f32x4_splat(1.f / 24)); p = wasm_f32x4_add(wasm_f32x4_mul(p, r), wasm_f32x4_splat(1.f / 6)); p = wasm_f32x4_add(wasm_f32x4_mul(p, r), wasm_f32x4_splat(.5f)); p = wasm_f32x4_add(wasm_f32x4_mul(p, r), wasm_f32x4_splat(1.f)); p = wasm_f32x4_add(wasm_f32x4_mul(p, r), wasm_f32x4_splat(1.f));
  return wasm_f32x4_mul(p, wasm_i32x4_shl(wasm_i32x4_add(wasm_i32x4_trunc_sat_f32x4(n), wasm_i32x4_splat(127)), 23)); }
static inline float hsum(v a) { a = wasm_f32x4_add(a, wasm_i32x4_shuffle(a, a, 2, 3, 0, 1)); a = wasm_f32x4_add(a, wasm_i32x4_shuffle(a, a, 1, 0, 3, 2)); return wasm_f32x4_extract_lane(a, 0); }
static void rms(const float *x, const float *g, float *o) { v s = wasm_f32x4_splat(0); for (int i = 0; i < D; i += 4) { v a = wasm_v128_load(x + i); s = wasm_f32x4_add(s, wasm_f32x4_mul(a, a)); } v k = wasm_f32x4_splat(1.f / __builtin_sqrtf(hsum(s) / D + 1e-5f)); for (int i = 0; i < D; i += 4) wasm_v128_store(o + i, wasm_f32x4_mul(wasm_f32x4_mul(wasm_v128_load(x + i), k), wasm_v128_load(g + i))); }
// T vectors of n numbers to sixteen-bit whole ones
static void whole(const float *x, int T, int n) { for (int t = 0; t < T; t++) { const float *p = x + t * n; v m = wasm_f32x4_splat(1e-9f); for (int i = 0; i < n; i += 4) m = wasm_f32x4_max(m, wasm_f32x4_abs(wasm_v128_load(p + i))); float b = 0; float q[4]; wasm_v128_store(q, m); for (int i = 0; i < 4; i++) if (q[i] > b) b = q[i]; ascale[t] = b / 4095.f; v k = wasm_f32x4_splat(4095.f / b); int16_t *o = A + t * n; for (int i = 0; i < n; i += 8) wasm_v128_store(o + i, wasm_i16x8_narrow_i32x4(wasm_i32x4_trunc_sat_f32x4(wasm_f32x4_nearest(wasm_f32x4_mul(wasm_v128_load(p + i), k))), wasm_i32x4_trunc_sat_f32x4(wasm_f32x4_nearest(wasm_f32x4_mul(wasm_v128_load(p + i + 4), k))))); } }
// out[t] = W a[t]. A row of weights is opened once and met by every vector
static void mul(const uint8_t *w, const float *s, int rows, int n, int T, float *out) {
  const v low = wasm_i8x16_splat(15), eight = wasm_i8x16_splat(8);
  for (int r = 0; r < rows; r++, w += n / 2, s += n / 32) {
    for (int i = 0, k = 0; i < n; i += 32, k += 16) { v b = wasm_v128_load(w + k), lo = wasm_i8x16_sub(wasm_v128_and(b, low), eight), hi = wasm_i8x16_sub(wasm_u8x16_shr(b, 4), eight); wasm_v128_store(row + i, wasm_i16x8_extend_low_i8x16(lo)); wasm_v128_store(row + i + 8, wasm_i16x8_extend_high_i8x16(lo)); wasm_v128_store(row + i + 16, wasm_i16x8_extend_low_i8x16(hi)); wasm_v128_store(row + i + 24, wasm_i16x8_extend_high_i8x16(hi)); }
    for (int t = 0; t < T; t++) { const int16_t *a = A + t * n; v f = wasm_f32x4_splat(0);
      for (int i = 0, k = 0; i < n; i += 32, k++) { v d = wasm_i32x4_add(wasm_i32x4_add(wasm_i32x4_dot_i16x8(wasm_v128_load(a + i), wasm_v128_load(row + i)), wasm_i32x4_dot_i16x8(wasm_v128_load(a + i + 8), wasm_v128_load(row + i + 8))), wasm_i32x4_add(wasm_i32x4_dot_i16x8(wasm_v128_load(a + i + 16), wasm_v128_load(row + i + 16)), wasm_i32x4_dot_i16x8(wasm_v128_load(a + i + 24), wasm_v128_load(row + i + 24)))); f = wasm_f32x4_add(f, wasm_f32x4_mul(wasm_f32x4_convert_i32x4(d), wasm_f32x4_splat(s[k]))); }
      out[t * rows + r] = hsum(f) * ascale[t]; }
  }
}
static void turn(float *x, int pos) { const float *c = cs + pos * 32, *s = sn + pos * 32; for (int h = 0; h < HEADS; h++, x += HD) for (int i = 0; i < 32; i += 4) { v a = wasm_v128_load(x + i), b = wasm_v128_load(x + 32 + i), C = wasm_v128_load(c + i), S = wasm_v128_load(s + i); wasm_v128_store(x + i, wasm_f32x4_sub(wasm_f32x4_mul(a, C), wasm_f32x4_mul(b, S))); wasm_v128_store(x + 32 + i, wasm_f32x4_add(wasm_f32x4_mul(b, C), wasm_f32x4_mul(a, S))); } }
static void add(float *x, const float *y, int n) { for (int i = 0; i < n; i += 4) wasm_v128_store(x + i, wasm_f32x4_add(wasm_v128_load(x + i), wasm_v128_load(y + i))); }
// T words (in toks) standing from pos on; layers from a to b only, so that a caller who must not hold up a frame can take it in pieces. After the last layer, the odds of every word after the last one given are in logits
__attribute__((export_name("run"))) void run(int T, int pos, int a, int b) {
  static float att[CTX + 4] __attribute__((aligned(16)));
  if (a == 0) for (int t = 0; t < T; t++) { const int8_t *e = emb + toks[t] * D; float k = embs[toks[t]]; for (int i = 0; i < D; i++) X[t * D + i] = e[i] * k; }
  for (int l = a; l < b; l++) {
    for (int t = 0; t < T; t++) rms(X + t * D, n1 + l * D, O + t * D); whole(O, T, D); mul(w4[l][0], sc[l][0], D, D, T, Q); mul(w4[l][1], sc[l][1], D, D, T, K); mul(w4[l][2], sc[l][2], D, D, T, VV);
    float *kc = KC + l * CTX * D, *vc = VC + l * CTX * D; for (int t = 0; t < T; t++) { turn(Q + t * D, pos + t); turn(K + t * D, pos + t); __builtin_memcpy(kc + (pos + t) * D, K + t * D, D * 4); __builtin_memcpy(vc + (pos + t) * D, VV + t * D, D * 4); }
    for (int t = 0; t < T; t++) { int n = pos + t + 1; for (int h = 0; h < HEADS; h++) { const float *q = Q + t * D + h * HD; float mx = -1e30f; for (int j = 0; j < n; j++) { const float *k = kc + j * D + h * HD; v s = wasm_f32x4_splat(0); for (int i = 0; i < HD; i += 4) s = wasm_f32x4_add(s, wasm_f32x4_mul(wasm_v128_load(q + i), wasm_v128_load(k + i))); att[j] = hsum(s) * 0.125f; if (att[j] > mx) mx = att[j]; }
        v M = wasm_f32x4_splat(mx), S = wasm_f32x4_splat(0); for (int j = n; j < n + 3; j++) att[j] = -1e30f; for (int j = 0; j < n; j += 4) { v e = vexp(wasm_f32x4_sub(wasm_v128_load(att + j), M)); wasm_v128_store(att + j, e); S = wasm_f32x4_add(S, e); } float in = 1.f / hsum(S); v o[HD / 4]; for (int i = 0; i < HD / 4; i++) o[i] = wasm_f32x4_splat(0);
        for (int j = 0; j < n; j++) { float aj = att[j] * in; if (aj < 1e-6f) continue; v w = wasm_f32x4_splat(aj); const float *p = vc + j * D + h * HD; for (int i = 0; i < HD / 4; i++) o[i] = wasm_f32x4_add(o[i], wasm_f32x4_mul(w, wasm_v128_load(p + i * 4))); } for (int i = 0; i < HD / 4; i++) wasm_v128_store(O + t * D + h * HD + i * 4, o[i]); } }
    whole(O, T, D); mul(w4[l][3], sc[l][3], D, D, T, Q); add(X, Q, T * D);
    for (int t = 0; t < T; t++) rms(X + t * D, n2 + l * D, O + t * D); whole(O, T, D); mul(w4[l][4], sc[l][4], FF, D, T, G); mul(w4[l][5], sc[l][5], FF, D, T, U); v one = wasm_f32x4_splat(1);
    for (int i = 0; i < T * FF; i += 4) { v g = wasm_v128_load(G + i); wasm_v128_store(O + i, wasm_f32x4_mul(wasm_v128_load(U + i), wasm_f32x4_div(g, wasm_f32x4_add(one, vexp(wasm_f32x4_neg(g)))))); } whole(O, T, FF); mul(w4[l][6], sc[l][6], D, FF, T, Q); add(X, Q, T * D);
  }
  if (b == L) { rms(X + (T - 1) * D, nf, O); whole(O, 1, D); const int8_t *e = emb; for (int r = 0; r < V; r++, e += D) { v s = wasm_i32x4_splat(0); for (int i = 0; i < D; i += 16) { v x = wasm_v128_load(e + i); s = wasm_i32x4_add(s, wasm_i32x4_add(wasm_i32x4_dot_i16x8(wasm_i16x8_extend_low_i8x16(x), wasm_v128_load(A + i)), wasm_i32x4_dot_i16x8(wasm_i16x8_extend_high_i8x16(x), wasm_v128_load(A + i + 8)))); } logits[r] = hsum(wasm_f32x4_convert_i32x4(s)) * embs[r] * ascale[0]; } }
}
