import { Path } from './op-play.js';
import { blocks } from './blocks.js';
const STEP = .25, open = (F, k, o, i) => { let x = F[k] / 127, y = F[k+1] / 127; const z = 1 - Math.abs(x) - Math.abs(y); if(z < 0){ const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a; } o[i] = x; o[i+1] = y; o[i+2] = z; };
export function laid(op, p, g, looks, points){
const n = g.ranges[3], c = g.ranges[1], K = p.shapes, P = g.pos, way = new Path(points), M = Math.ceil(way.length / STEP) + 1, W = new Float32Array(M * 12), ranges = new Uint32Array([0, c, 0, n]), index = g.index.slice(0, c), pos = new Float32Array(n * 3), nf = g.nf.slice(0, n * 4), Q = new Float32Array(K * n * 3);
{ const a = new Float64Array(3), t = new Float64Array(3), u = new Float64Array(3); for(let i = 0; i < M; i++){ way.at(Math.min(way.length, i * STEP), a, t, u); let l = Math.hypot(t[0], t[1], t[2]) || 1; const o = i * 12; for(let k = 0; k < 3; k++){ W[o+k] = a[k]; W[o+3+k] = t[k] / l; } const d = u[0]*W[o+3] + u[1]*W[o+4] + u[2]*W[o+5]; for(let k = 0; k < 3; k++) W[o+6+k] = u[k] - W[o+3+k] * d; l = Math.hypot(W[o+6], W[o+7], W[o+8]) || 1; for(let k = 6; k < 9; k++) W[o+k] /= l; W[o+9] = W[o+4]*W[o+8] - W[o+5]*W[o+7]; W[o+10] = W[o+5]*W[o+6] - W[o+3]*W[o+8]; W[o+11] = W[o+3]*W[o+7] - W[o+4]*W[o+6]; } }
for(let i = 0; i < K * n; i++) open(g.nf, i * 4, Q, i * 3);
const L = op.alive({ parts: [p], looks }, { pos, nf, wa: g.wa.slice(0, n * 4), index, ranges, rest: P.slice(0, n * 3), ...blocks(index, ranges) }), w = new Float64Array(12); let shape = 0, at = 0;
const lay = () => { const k = Math.min(Math.max(K - 2, 0), Math.floor(shape)), f = K > 1 ? shape - k : 0, a = k * n * 3, b = K > 1 ? a + n * 3 : a;
for(let i = 0; i < n * 3; i += 3){ const x = P[a+i] + (P[b+i] - P[a+i]) * f, y = P[a+i+1] + (P[b+i+1] - P[a+i+1]) * f, s = ((P[a+i+2] + (P[b+i+2] - P[a+i+2]) * f) * 1000 + at) / STEP, u = Q[a+i] + (Q[b+i] - Q[a+i]) * f, v = Q[a+i+1] + (Q[b+i+1] - Q[a+i+1]) * f, z = Q[a+i+2] + (Q[b+i+2] - Q[a+i+2]) * f, j = Math.min(M - 2, Math.max(0, Math.floor(s))), e = Math.min(1, Math.max(0, s - j)), far = (s - j - e) * STEP / 1000, o = j * 12;
for(let q = 0; q < 12; q++) w[q] = W[o+q] + (W[o+12+q] - W[o+q]) * e; for(let q = 0; q < 3; q++) pos[i+q] = w[q] + w[3+q] * far + w[6+q] * x + w[9+q] * y;
let X = w[6]*u + w[9]*v + w[3]*z, Y = w[7]*u + w[10]*v + w[4]*z; const Z = w[8]*u + w[11]*v + w[5]*z, l = Math.abs(X) + Math.abs(Y) + Math.abs(Z) || 1; X /= l; Y /= l; if(Z < 0){ const A = (1 - Math.abs(Y)) * (X >= 0 ? 1 : -1); Y = (1 - Math.abs(X)) * (Y >= 0 ? 1 : -1); X = A; } const h = i / 3 * 4; nf[h] = Math.round(X * 127); nf[h+1] = Math.round(Y * 127); }
L.touch(); op.m.dirty = true; };
lay(); return { ids: L.ids, set(v){ v = Math.min(K - 1, Math.max(0, v)); if(v !== shape){ shape = v; lay(); } }, ride(v){ if(v !== at){ at = v; lay(); } } };
}
