// Makes the coarser copies of parts (see lod.js) off the main thread. It gets the shapes of a pack in portions, and answers every portion, so
// that a pack which is no longer wanted can be left half done. A copy uses the points of the full mesh: all that comes back is index lists.
import { MeshoptSimplifier as S } from '../vendor/meshopt_simplifier.js';

const jobs = new Map(), F = ['ErrorAbsolute'];
const oct = (a, b, o, k) => { let x = a / 127, y = b / 127; const z = 1 - Math.abs(x) - Math.abs(y); if(z < 0){ const t = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1), u = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = t; y = u; } const l = Math.hypot(x, y, z) || 1; o[k] = x / l; o[k+1] = y / l; o[k+2] = z / l; };
// how much a turned normal, a shifted border between two tissues, a darker crevice and a turned fibre count against a shifted surface
export const WEIGHTS = [.6, 1, .5, .12];

// Bodies that are thick for the size of the picture may be a little further off than vessels, nerves and thin sheets, whose edges are all one sees
// of them. px: size of a pixel in the opening view; thickness is 3 volume / area: the radius of a ball, 1.5 radii of a tube, next to nothing for a sheet
export const BULK = [1.2, 4, 1.4];
function bulk(pos, idx, px, [lo, hi, more]){
  let V = 0, A = 0, x0 = 0, y0 = 0, z0 = 0; for(let t = 0; t < idx.length; t += 3){ const a = idx[t] * 3, b = idx[t+1] * 3, c = idx[t+2] * 3; if(!t){ x0 = pos[a]; y0 = pos[a+1]; z0 = pos[a+2]; } const ax = pos[a] - x0, ay = pos[a+1] - y0, az = pos[a+2] - z0, bx = pos[b] - x0, by = pos[b+1] - y0, bz = pos[b+2] - z0, cx = pos[c] - x0, cy = pos[c+1] - y0, cz = pos[c+2] - z0; const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx; V += ax * nx + ay * ny + az * nz; const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az; A += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); }
  const t = Math.min(1, Math.max(0, (A > 0 ? Math.abs(V) / A / px : 0) - lo) / (hi - lo)); return 1 + more * t * t * (3 - 2 * t);
}

// What the simplifier takes for the error of a copy is an estimate. Now and then it folds up a branch of a nerve, a small ball or a thin spot that lies
// ten times further off. So the copy is measured: how far does a point that was given up lie from the triangles around the kept point next to it along
// the mesh? The largest of these distances counts. A loose piece that is gone altogether counts with half its size.
export function ruler(pos, idx){
  const n = pos.length / 3, U = new Uint32Array(pos.buffer, pos.byteOffset, n * 3), id = new Int32Array(n), H = new Int32Array(2 << Math.ceil(Math.log2(n + 1))).fill(-1), mask = H.length - 1, m = Math.imul;
  for(let i = 0; i < n; i++){ const a = U[i*3], b = U[i*3+1], c = U[i*3+2]; let h = m(m(a, 73856093) ^ m(b, 19349663) ^ m(c, 83492791), 2654435761); h = (h ^ h >>> 15) & mask; let j; while((j = H[h]) >= 0 && (U[j*3] !== a || U[j*3+1] !== b || U[j*3+2] !== c)) h = h + 1 & mask; if(j < 0) H[h] = j = i; id[i] = j; }   // points at one place are one point
  // around every point: the triangles of a list, as places in it
  const fan = x => { const at = new Int32Array(n + 1), to = new Int32Array(x.length); for(let q = 0; q < x.length; q++) at[id[x[q]] + 1]++; for(let i = 0; i < n; i++) at[i+1] += at[i]; const f = at.slice(0, n); for(let q = 0; q < x.length; q++) to[f[id[x[q]]]++] = q - q % 3; return { at, to }; };
  const M = fan(idx), Q = new Int32Array(n), tag = new Int32Array(n);
  return r => {
    const F = fan(r), to2 = (p, t) => { const A = r[t] * 3, B = r[t+1] * 3, C = r[t+2] * 3, ax = pos[A], ay = pos[A+1], az = pos[A+2], ux = pos[B] - ax, uy = pos[B+1] - ay, uz = pos[B+2] - az, vx = pos[C] - ax, vy = pos[C+1] - ay, vz = pos[C+2] - az, wx = pos[p*3] - ax, wy = pos[p*3+1] - ay, wz = pos[p*3+2] - az;
      const uu = ux*ux + uy*uy + uz*uz, uv = ux*vx + uy*vy + uz*vz, vv = vx*vx + vy*vy + vz*vz, d1 = ux*wx + uy*wy + uz*wz, d2 = vx*wx + vy*wy + vz*wz, D = uu * vv - uv * uv, far = (b, g) => (wx - b*ux - g*vx) ** 2 + (wy - b*uy - g*vy) ** 2 + (wz - b*uz - g*vz) ** 2, cl = x => x > 0 ? x < 1 ? x : 1 : 0;
      if(D > 1e-9 * uu * vv){ const b = (vv * d1 - uv * d2) / D, g = (uu * d2 - uv * d1) / D; if(b >= 0 && g >= 0 && b + g <= 1) return far(b, g); } const e = cl((uu - uv - d1 + d2) / (uu - 2 * uv + vv || 1)); return Math.min(far(cl(d1 / (uu || 1)), 0), far(0, cl(d2 / (vv || 1))), far(1 - e, e)); };
    tag.fill(-1); let a = 0, e = 0, worst = 0; for(let q = 0; q < r.length; q++){ const i = id[r[q]]; if(tag[i] < 0){ tag[i] = i; Q[e++] = i; } }
    const spread = () => { while(a < e){ const i = Q[a++]; for(let q = M.at[i]; q < M.at[i+1]; q++) for(let k = 0; k < 3; k++){ const j = id[idx[M.to[q] + k]]; if(tag[j] < 0){ tag[j] = tag[i]; Q[e++] = j; } } } }; spread(); const kept = e;
    for(let o = 0; o < kept; o++){ const i = Q[o]; if(tag[i] === i) continue; let d = Infinity; const look = v => { for(let q = F.at[v]; d > worst && q < F.at[v+1]; q++) d = Math.min(d, to2(i, F.to[q])); }; look(tag[i]); for(let q = M.at[i]; d > worst && q < M.at[i+1]; q++) for(let k = 0; k < 3; k++) look(tag[id[idx[M.to[q] + k]]]); if(d > worst) worst = d; }
    for(let q = 0; q < idx.length; q++){ const i = id[idx[q]]; if(tag[i] >= 0) continue; const s = e; tag[i] = i; Q[e++] = i; spread(); let size = 0; for(let k = 0; k < 3; k++){ let lo = Infinity, hi = -Infinity; for(let o = s; o < e; o++){ const v = pos[Q[o]*3+k]; if(v < lo) lo = v; if(v > hi) hi = v; } size += (hi - lo) ** 2; } worst = Math.max(worst, size / 4); }
    return Math.sqrt(worst);
  };
}
export const SLACK = 1.5;   // the largest distance is about this many times the estimate where the estimate is good

// one shape: { pos, nf, wa, idx } with its own point numbers, errs: errors allowed, finest first -> an index list per level, null where a level saves too little; list.er: its error
export function levels({ pos, nf, wa, idx }, errs, W = WEIGHTS, px = 0, B = BULK){
  const more = px ? bulk(pos, idx, px, B) : 1, n = pos.length / 3, A = new Float32Array(n * 8), out = []; for(let i = 0; i < n; i++){ const o = i * 8, q = i * 4; oct(nf[q], nf[q+1], A, o); A[o+3] = wa[q] / 255; A[o+4] = wa[q+1] / 255; if(nf[q+2] | nf[q+3]) oct(nf[q+2], nf[q+3], A, o + 5); }
  const w = [W[0], W[0], W[0], W[1], W[2], W[3], W[3], W[3]]; let cur = idx, far = null;
  for(const e of errs){ const r = cur.length > 36 ? S.simplifyWithAttributes(cur, pos, 3, A, 8, w, null, 0, e * more, F)[0] : cur; if(r.length && r.length < cur.length * .82){ far ||= ruler(pos, idx); r.er = Math.max(e, far(r) / SLACK / more); out.push(r); cur = r; } else out.push(null); }
  return out;
}

if(typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope){
  self.onmessage = async e => {
    const { id, open, shapes, drop } = e.data;
    try {
      await S.ready; if(drop) return void jobs.delete(id); if(open){ jobs.set(id, { ...open, done: [], ms: 0 }); return; }
      const J = jobs.get(id); if(!J) return; const t0 = performance.now(); for(const s of shapes) J.done[s.k] = levels(s, s.errs, J.weights, J.px, J.bulk); J.ms += performance.now() - t0; if(J.done.length < J.shapes || J.done.includes(undefined)) return self.postMessage({ id });
      // all there: level after level, the parts in their order, so neighbours on the same level join into one draw. parts: shape, first point (within its block), mirrored or not
      const { parts, wide, K } = J, N = parts.length / 3; let n = 0; for(let i = 0; i < N; i++) for(const l of J.done[parts[i*3]]) if(l) n += l.length;
      const ix = new (wide ? Uint32Array : Uint16Array)(n), lv = new Int32Array(N * K * 2), er = new Float32Array(N * K); let o = 0;
      for(let k = 0; k < K; k++) for(let i = 0; i < N; i++){ const l = J.done[parts[i*3]][k], v = parts[i*3+1], q = (i * K + k) * 2; if(!l){ lv[q] = k ? lv[q-2] : 0; lv[q+1] = k ? lv[q-1] : 0; er[q/2] = k ? er[q/2-1] : 0; continue; } er[q/2] = l.er; const a = parts[i*3+2] ? 2 : 1, b = 3 - a; lv[q] = o; lv[q+1] = l.length; for(let t = 0; t < l.length; t += 3){ ix[o+t] = l[t] + v; ix[o+t+1] = l[t+a] + v; ix[o+t+2] = l[t+b] + v; } o += l.length; }
      jobs.delete(id); self.postMessage({ id, ix, lv, er, ms: J.ms }, [ix.buffer, lv.buffer, er.buffer]);
    } catch(err){ jobs.delete(id); self.postMessage({ id, error: String(err && err.stack || err) }); }
  };
  S.ready.then(() => self.postMessage({ ready: true }), () => self.postMessage({ ready: false }));
}
