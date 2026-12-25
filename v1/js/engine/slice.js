// Plane against triangles: closed outlines of every part the plane passes through. No DOM, no three.js.
// Meshes are not always perfect, and a cut must still show a filled face: corners on the same spot count as one (creases,
// flat shading), an edge shared by more than two triangles is paired off, and small gaps are bridged. A surface that really is
// an open sheet stays an open line. All outlines run the same way round, so holes and overlapping bodies can be told apart.
// To be fast, the triangles of a part are looked at in runs of 64 with a box around each: neighbours lie together in the files, so a
// plane meets few runs, and only their triangles are read. A part that is as it was at the last cut is taken over from there.
const RUN = 64 * 3;

// Boxes of the runs of a layer: at[k] is the first run of part k, box holds lowest and highest x, y, z of every run.
export function boxes(l, k){
  const r = l.ranges; let B = l.runs; if(!B){ const n = l.ids.length, at = new Uint32Array(n + 1); for(let i = 0; i < n; i++) at[i+1] = at[i] + Math.ceil(r[i*4+1] / RUN); B = l.runs = { runs: RUN, at, box: new Float32Array(at[n] * 6), ok: new Uint8Array(n) }; }
  if(B.ok[k]) return B; B.ok[k] = 1; const { pos, index } = l.g, s = r[k*4], e = s + r[k*4+1], X = B.box; let o = B.at[k] * 6;
  for(let a = s; a < e; a += RUN, o += 6){ const z = Math.min(e, a + RUN); let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity; for(let t = a; t < z; t++){ const p = index[t] * 3, x = pos[p], y = pos[p+1], w = pos[p+2]; if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; if(w < z0) z0 = w; if(w > z1) z1 = w; } X[o] = x0; X[o+1] = y0; X[o+2] = z0; X[o+3] = x1; X[o+4] = y1; X[o+5] = z1; }
  return B;
}
// first corner at the same place for every corner of a part, or null when no two corners share a place (nearly always); worked out once per part
let HT = new Int32Array(1 << 10);
const bits = l => l.bits ||= new Int32Array(l.g.pos.buffer, l.g.pos.byteOffset, l.g.pos.length), spot = (a, b, c) => { const h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791); return h ^ h >>> 15; };
function weld(l, k){
  const I = bits(l), vo = l.ranges[k*4+2], vn = l.ranges[k*4+3]; let s = 64; while(s < vn * 2) s <<= 1; if(HT.length < s) HT = new Int32Array(s); const T = HT.fill(-1, 0, s), q = s - 1; let map = null;
  for(let i = 0; i < vn; i++){ const p = (vo + i) * 3, a = I[p], b = I[p+1], c = I[p+2]; let h = spot(a, b, c) & q; for(;;){ const o = T[h]; if(o < 0){ T[h] = i; if(map) map[i] = i; break; } const r = (vo + o) * 3; if(I[r] === a && I[r+1] === b && I[r+2] === c){ if(!map){ map = new Int32Array(vn); for(let j = 0; j < i; j++) map[j] = j; } map[i] = o; break; } h = (h + 1) & q; } }
  return (l.weld ||= [])[k] = map;
}
// Works ahead until a time of performance.now(), so that no step of the plane has to; true when all is done.
export function ahead(m, until){
  for(const l of m.layers){ if(!l || !l.g) continue; for(let k = l.done || 0; k < l.ids.length; k++){ if(performance.now() > until) return false; boxes(l, k); if(!l.weld || l.weld[k] === undefined) weld(l, k); l.done = k + 1; } }
  return true;
}
// A part that has not been looked through yet: the first corner met at this place. Hardly any part has two there; if one has, it is looked through at once.
let TV = new Int32Array(1 << 12), TS = new Int32Array(1 << 12), stamp = 0, met = 0;
function same(I, a){
  if(met * 2 > TV.length){ const v = TV, s = TS, n = TV.length * 4; TV = new Int32Array(n); TS = new Int32Array(n); for(let i = 0; i < v.length; i++) if(s[i] === stamp){ let h = spot(I[v[i]*3], I[v[i]*3+1], I[v[i]*3+2]) & (n - 1); while(TS[h] === stamp) h = (h + 1) & (n - 1); TS[h] = stamp; TV[h] = v[i]; } }
  const x = I[a*3], y = I[a*3+1], z = I[a*3+2], q = TV.length - 1; let h = spot(x, y, z) & q; for(;;){ if(TS[h] !== stamp){ TS[h] = stamp; TV[h] = a; met++; return a; } const o = TV[h]; if(o === a) return a; const r = o * 3; if(I[r] === x && I[r+1] === y && I[r+2] === z) return o; h = (h + 1) & q; }
}

// Room that is used again for every part. SA, SB: the two corners of the edge on which a start or an end of a crossing lies; NX: the end
// that meets it; WT: the one waiting before it on the same edge; PT: the number of the edge, which is the number of its point. TB finds
// edges, SF and SV: first and present end on one; X, Y, G: the points (G: share of the second colour); LP: outlines as lists of points.
let SA, SB, NX, WT, PT, SF, SV, LP, US, TB, X, Y, G, base = 1, room = 0;
function grow(n){ const a = SA, b = SB; let s = Math.max(1 << 13, room); while(s < n) s <<= 1; [SA, SB, NX, WT, PT, SF, SV, LP] = Array.from({ length: 8 }, () => new Int32Array(s)); if(a){ SA.set(a); SB.set(b); } US = new Uint8Array(s); TB = new Int32Array(s * 2); base = 1; X = new Float32Array(s); Y = new Float32Array(s); G = new Float32Array(s); room = s; }
grow(1);

// Every triangle of part k that the plane nx x + ny y + nz z = dd crosses, as a start and an end on two of its edges. Returns how many.
// at: tells for a corner on which side it lies, when a movement has shifted the corners one by one.
function crossings(l, k, nx, ny, nz, dd, slack, at){
  const { pos, index } = l.g, B = boxes(l, k), bx = B.box, s = l.ranges[k*4], end = s + l.ranges[k*4+1], vo = l.ranges[k*4+2], w = l.weld && l.weld[k], fresh = w === undefined, I = fresh ? bits(l) : null, ax = at ? -1 : nx === 1 && !ny && !nz ? 0 : ny === 1 && !nx && !nz ? 1 : nz === 1 && !nx && !ny ? 2 : -1, c0 = nx > 0 ? 0 : 3, c1 = ny > 0 ? 1 : 4, c2 = nz > 0 ? 2 : 5; let n = 0, P = SA, Q = SB; if(fresh){ stamp++; met = 0; }
  // the corner that is alone on its side (between p and r) decides the direction: a surface facing outward keeps its inside on one hand
  const put = (p, q, r, up) => { if(p === r) return; const i = up ? n : n + 1, j = up ? n + 1 : n; n += 2; if(p < q){ P[i] = p; Q[i] = q; } else { P[i] = q; Q[i] = p; } if(q < r){ P[j] = q; Q[j] = r; } else { P[j] = r; Q[j] = q; } };
  for(let a0 = s, o = B.at[k] * 6; a0 < end; a0 += RUN, o += 6){
    if(ax >= 0){ if(bx[o+ax] >= dd || bx[o+3+ax] < dd) continue; } else if(nx * bx[o+c0] + ny * bx[o+c1] + nz * bx[o+c2] > dd + slack || nx * bx[o+3-c0] + ny * bx[o+5-c1] + nz * bx[o+7-c2] < dd - slack) continue;
    if(n + RUN > room){ grow(n + RUN); P = SA; Q = SB; }
    for(let t = a0, z = Math.min(end, a0 + RUN); t < z; t += 3){
      let a = index[t], b = index[t+1], e = index[t+2], A, C, D;
      if(ax >= 0){ A = pos[a*3+ax] >= dd; C = pos[b*3+ax] >= dd; D = pos[e*3+ax] >= dd; } else if(at){ A = at(a); C = at(b); D = at(e); } else { A = pos[a*3] * nx + pos[a*3+1] * ny + pos[a*3+2] * nz >= dd; C = pos[b*3] * nx + pos[b*3+1] * ny + pos[b*3+2] * nz >= dd; D = pos[e*3] * nx + pos[e*3+1] * ny + pos[e*3+2] * nz >= dd; }
      if(A === C && C === D) continue; if(fresh){ if(same(I, a) !== a || same(I, b) !== b || same(I, e) !== e){ weld(l, k); return crossings(l, k, nx, ny, nz, dd, slack, at); } } else if(w){ a = vo + w[a-vo]; b = vo + w[b-vo]; e = vo + w[e-vo]; }
      if(A !== C && C !== D) put(a, b, e, C); else if(C !== D) put(b, e, a, D); else put(e, a, b, A);
    }
  }
  return n;
}
// An end meets a start on the same edge. Returns how many edges there are.
function join(n){
  const A = SA, B = SB, N = NX.fill(-1, 0, n), W = WT.fill(-1, 0, n), T = TB, F = SF, V = SV, E = PT; US.fill(0, 0, n >> 1); if(base > 2e9){ T.fill(0); base = 1; } let s = 256, k = 0; while(s < n * 2) s <<= 1; const q = s - 1, z = base;
  for(let e = 0; e < n; e++){ const a = A[e], b = B[e]; let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663), c; h = (h ^ h >>> 15) & q; while((c = T[h] - z) >= 0){ const f = F[c]; if(A[f] === a && B[f] === b) break; h = (h + 1) & q; }
    if(c < 0){ T[h] = z + k; F[k] = V[k] = e; E[e] = k++; continue; } E[e] = c; const o = V[c]; if(o === -1) V[c] = e; else if((o ^ e) & 1){ N[o] = e; N[e] = o; V[c] = W[o]; } else { W[e] = o; V[c] = e; } }
  for(let c = 0; c < k; c++){ let o = V[c]; while(o !== -1 && W[o] !== -1){ const p = W[o]; N[o] = p; N[p] = o; o = W[p]; } } base = z + k; return k;   // triangles that face the wrong way
}
const fr = Math.fround;
// Breathing and heartbeat of the body, as the shaders have them (DEFORM in shaders.js): where point x, y, z goes. F: { a: breath, v: ventricles,
// t: atria, c: centre and radius of the heart, x: its axis, key }; c: 1 breathes, 2 beats.
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function moved(F, c, x, y, z, D, o){
  if(c & 1 && F.a){ const l = Math.abs(x), ch = step(1.02, 1.16, y) * (1 - step(1.40, 1.50, y)), dome = step(.98, 1.12, y) * (1 - step(1.14, 1.30, y)) * (1 - step(.07, .15, l)), belly = step(.86, .98, y) * (1 - step(1.06, 1.14, y)), fr = step(-.06, .12, z); x += Math.sign(x) * step(0, .14, l) * .007 * ch * F.a; y += (.006 * ch - dome * .014 * (1 - fr * .55)) * F.a; z += (fr * .012 * ch + fr * .009 * belly) * F.a; }
  if(c & 2 && (F.v || F.t)){ const [cx, cy, cz, R] = F.c, [ux, uy, uz] = F.x, qx = x - cx, qy = y - cy, qz = z - cz, ax = qx * ux + qy * uy + qz * uz, ven = step(-.012, .018, ax), e = (F.t + (F.v - F.t) * ven) * (1 - step(R * .92, R * 1.35, Math.hypot(qx, qy, qz))), a = e * ven * .10 * step(0, .06, ax), s = 1 - .13 * e, C = Math.cos(a), S = Math.sin(a), rx = (qx - ux * ax) * s, ry = (qy - uy * ax) * s, rz = (qz - uz * ax) * s, g = ax * (1 - .07 * e * ven); x = cx + rx * C + (uy * rz - uz * ry) * S + ux * g; y = cy + ry * C + (uz * rx - ux * rz) * S + uy * g; z = cz + rz * C + (ux * ry - uy * rx) * S + uz * g; }
  D[o] = x; D[o+1] = y; D[o+2] = z;
}
const reach = (F, c) => (c & 1 ? .024 * F.a : 0) + (c & 2 ? F.c[3] * .3 * Math.max(F.v, F.t) : 0);   // farther than this nothing is moved
let DP = new Float32Array(3 << 12), DS = new Int32Array(1 << 12), ds = 0;
// where the plane meets those edges. ox, oy, oz: how far the part is shifted; or M and T, which take a point of the resting part to its place.
// D: the corners from number sh on, if a movement has shifted them one by one
function points(k, l, two, nx, ny, nz, dd, ox, oy, oz, M, T, u, v, D, sh){
  const pos = D || l.g.pos, wa = l.g.wa, A = SA, B = SB, F = SF, PX = X, PY = Y, PG = G, full = wa instanceof Uint8Array ? 255 : 65535, [u0, u1, u2] = u, [v0, v1, v2] = v;
  for(let c = 0; c < k; c++){ const e = F[c], a = A[e], b = B[e], p = (a - sh) * 3, q = (b - sh) * 3, px = pos[p], py = pos[p+1], pz = pos[p+2], qx = pos[q], qy = pos[q+1], qz = pos[q+2]; let da = px * nx + py * ny + pz * nz - dd, db = qx * nx + qy * ny + qz * nz - dd; da = fr(da === 0 ? 1e-9 : da); db = fr(db === 0 ? 1e-9 : db); const t = da / (da - db); let x = px + (qx - px) * t, y = py + (qy - py) * t, z = pz + (qz - pz) * t;
    if(M){ const a = x, b = y, c = z; x = M[0] * a + M[1] * b + M[2] * c + T[0]; y = M[3] * a + M[4] * b + M[5] * c + T[1]; z = M[6] * a + M[7] * b + M[8] * c + T[2]; } else { x += ox; y += oy; z += oz; } PX[c] = x * u0 + y * u1 + z * u2; PY[c] = x * v0 + y * v1 + z * v2; if(two) PG[c] = (wa[a*4] + (wa[b*4] - wa[a*4]) * t) / full; }
}
// follows a chain of crossings from one end and writes its points to LP from lp on; wn: how many more triangles were passed forwards than backwards
let wn = 0;
function walk(e, lp){ const U = US, N = NX, E = PT, L = LP; let fw = 0; for(;;){ const s = e >> 1; if(U[s]) break; U[s] = 1; fw += e & 1 ? -1 : 1; L[lp++] = E[e]; const nx = N[e ^ 1]; if(nx === -1){ L[lp++] = E[e ^ 1]; break; } e = nx; } wn = fw; return lp; }

const len = q => { let s = 0; for(let i = 1; i < q.length; i++) s += Math.hypot(X[q[i]] - X[q[i-1]], Y[q[i]] - Y[q[i-1]]); return s; };
// Bridges the small gaps between open chains [{ pts, fw }], nearest ends first. Returns what closed and what stays open.
function bridge(open, tol){
  const n = open.length, S = [], loops = [], rest = [], C = []; for(let i = 0; i < n; i++){ const p = open[i].pts, a = p[0], b = p[p.length-1]; open[i].len = len(p); S.push([X[a], Y[a], i, 0], [X[b], Y[b], i, 1]); }
  S.sort((a, b) => a[0] - b[0]); for(let a = 0; a < S.length; a++) for(let b = a + 1; b < S.length && S[b][0] - S[a][0] <= tol; b++){ const d = Math.hypot(S[a][0] - S[b][0], S[a][1] - S[b][1]); if(d > tol) continue; const L = open[S[a][2]].len + (S[a][2] === S[b][2] ? 0 : open[S[b][2]].len); if(d <= L * .22) C.push([d, S[a], S[b]]); }
  C.sort((a, b) => a[0] - b[0]); const to = new Map(), id = e => e[2] * 2 + e[3]; for(const [, a, b] of C){ if(to.has(id(a)) || to.has(id(b))) continue; to.set(id(a), id(b)); to.set(id(b), id(a)); }
  const used = new Uint8Array(n), run = at => { let pts = [], fw = 0, i = at; for(;;){ const c = i >> 1; if(used[c]) return { pts, fw, closed: true }; used[c] = 1; pts = pts.concat(i & 1 ? open[c].pts.slice().reverse() : open[c].pts); fw += i & 1 ? -open[c].fw : open[c].fw; const nx = to.get(i ^ 1); if(nx === undefined) return { pts, fw, closed: false }; i = nx; } };
  for(let i = 0; i < n * 2; i++) if(!used[i >> 1] && !to.has(i)) rest.push(run(i)); for(let c = 0; c < n; c++) if(!used[c]) loops.push(run(c * 2));
  return { loops, rest };
}

const still = (S, o) => S[o+16] === 0 && S[o+17] === 0 && S[o+18] === 0 && S[o+20] === 1 && S[o+21] === 1 && S[o+22] === 1;
// m: Model; plane n·p = d; u,v: in-plane axes. Returns [{part, loops:[[u,v,...]], open:[...], mix:[[0..1,...]] | null, area, box}]
// Parts that an animation turns, stretches, shifts or fades are cut as they are at this moment; m.field: breath and heartbeat, if there are any.
export function slicePlane(m, n, d, u, v, minAlpha = .5){
  const out = [], hand = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0 ? 1 : -1, tiny = m.def && m.def.level === 'molecule' ? .015 : 0, S = m.S, H = m.pose, Q = m.field, way = n.join() + u.join() + v.join(), was = m.sliced && m.sliced.way === way ? m.sliced.of : null, now = new Map(); m.sliced = { way, of: now };
  for(const l of m.layers){
    if(!l || !l.g) continue;
    for(let k = 0; k < l.ids.length; k++){
      const i = l.ids[k]; if((m.fade ? m.al[i] * m.fade[i] : m.al[i]) < Math.min(minAlpha, m.op[i] * .9) || m.whole && m.whole[i]) continue;
      const j = i * 3, o = i * 24, ox = m.off[j] + (H ? H[j] : 0), oy = m.off[j+1] + (H ? H[j+1] : 0), oz = m.off[j+2] + (H ? H[j+2] : 0), sway = Q ? m.cls[i] & 3 : 0, turned = !sway && S && !still(S, o), R = (turned ? m.rad[i] * Math.max(Math.abs(S[o+20]), Math.abs(S[o+21]), Math.abs(S[o+22])) : m.rad[i]) + (sway ? reach(Q, sway) : 0), key = sway ? Q.key : turned ? S.subarray(o + 16, o + 23) : null;
      const c = (m.ce[j] + ox) * n[0] + (m.ce[j+1] + oy) * n[1] + (m.ce[j+2] + oz) * n[2] - d; if(Math.abs(c) > R || !(R > 0)) continue;
      const old = was && was.get(i); if(old && old.g === l.g && old.d === d && old.x === ox && old.y === oy && old.z === oz && (key ? old.q && old.q.length === key.length && old.q.every((a, b) => a === key[b]) : !old.q)){ now.set(i, old); old.cut && out.push(old.cut); continue; }
      const cut = one(m, l, k, i, n, d, u, v, hand, tiny, ox, oy, oz, turned, sway); now.set(i, { g: l.g, d, x: ox, y: oy, z: oz, q: key && key.slice(), cut }); if(cut) out.push(cut);
    }
  }
  return out;
}
function one(m, l, k, i, n, d, u, v, hand, tiny, ox, oy, oz, turned, sway){
  // the plane as the resting part sees it; M and T take a point of the resting part to its place
  let nx = n[0], ny = n[1], nz = n[2], dd = d - (ox * n[0] + oy * n[1] + oz * n[2]), slack = 0, M = null, T = null; const j = i * 3;
  if(turned){ const S = m.S, o = i * 24, a = S[o+16], b = S[o+17], c = S[o+18], w = S[o+19], sx = S[o+20], sy = S[o+21], sz = S[o+22], C = m.ce; M = [(1 - 2 * (b * b + c * c)) * sx, 2 * (a * b - c * w) * sy, 2 * (a * c + b * w) * sz, 2 * (a * b + c * w) * sx, (1 - 2 * (a * a + c * c)) * sy, 2 * (b * c - a * w) * sz, 2 * (a * c - b * w) * sx, 2 * (b * c + a * w) * sy, (1 - 2 * (a * a + b * b)) * sz];
    T = [0, 1, 2].map(r => C[j+r] + (r ? r > 1 ? oz : oy : ox) - M[r*3] * C[j] - M[r*3+1] * C[j+1] - M[r*3+2] * C[j+2]); nx = M[0] * n[0] + M[3] * n[1] + M[6] * n[2]; ny = M[1] * n[0] + M[4] * n[1] + M[7] * n[2]; nz = M[2] * n[0] + M[5] * n[1] + M[8] * n[2]; dd = d - (T[0] * n[0] + T[1] * n[1] + T[2] * n[2]); slack = (Math.abs(dd) + m.rad[i]) * 1e-6; }
  let at = null, vo = 0; if(sway){ const F = m.field, vn = l.ranges[k*4+3], pos = l.g.pos; vo = l.ranges[k*4+2]; slack = reach(F, sway); if(!l.weld || l.weld[k] === undefined) weld(l, k); if(DS.length < vn){ DS = new Int32Array(vn * 1.4 | 0); DP = new Float32Array(DS.length * 3); ds = 0; } const q = ++ds, s = DS, D = DP; at = a => { const e = a - vo, o = e * 3; if(s[e] !== q){ s[e] = q; moved(F, sway, pos[a*3], pos[a*3+1], pos[a*3+2], D, o); } return D[o] * nx + D[o+1] * ny + D[o+2] * nz >= dd; }; }
  const ne = crossings(l, k, nx, ny, nz, dd, slack, at), ns = ne >> 1; if(ns < 2) return null; const P = m.parts && m.parts[i], two = !!(l.g.wa && P && P.t && P.t[0] !== P.t[1]), N = NX, U = US, L = LP; points(join(ne), l, two, nx, ny, nz, dd, ox, oy, oz, M, T, u, v, at && DP, vo);
  let chains = [], list = [], sum = 0, big = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const ring = (Q, a, b, fw) => { if(b - a < 3) return; let s = 0; if(fw < 0) for(let i = a, j = b - 1; i < j; i++, j--){ const t = Q[i]; Q[i] = Q[j]; Q[j] = t; } for(let i = a, j = Q[b-1]; i < b; i++){ const p = Q[i]; s += X[j] * Y[p] - X[p] * Y[j]; j = p; } s *= hand / 2; if(Math.abs(s) > Math.abs(big)) big = s; sum += Math.abs(s); list.push([Q, a, b, s]); };
  for(let e = 0; e < ne; e++) if(N[e] === -1 && !U[e >> 1]) chains.push({ pts: Array.from(L.subarray(0, walk(e, 0))), fw: wn }); for(let g = 0, a = 0; g < ns; g++) if(!U[g]){ const b = walk(g * 2, a); ring(L, a, b, wn); a = b; }
  if(chains.length){ const b = bridge(chains, m.rad[i] * .06); for(const q of b.loops) ring(q.pts, 0, q.pts.length, q.fw); chains = b.rest; }
  if(tiny && list.length > 1) list = list.filter(q => q[3] * big > 0 || Math.abs(q[3]) > Math.abs(big) * tiny);   // specks of nothing inside a molecule are not worth a hole
  if(!list.length && !chains.length) return null; let np2 = 0; for(const q of list) np2 += q[2] - q[1]; for(const q of chains) np2 += q.pts.length; const F = new Float32Array(np2 * 2); let f = 0;
  const K = two ? new Float32Array(np2) : null, flat = (Q, a, b) => { const s = f; for(let i = a; i < b; i++){ const p = Q[i], x = X[p], y = Y[p]; if(K) K[f >> 1] = G[p]; F[f++] = x; F[f++] = y; if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; } return F.subarray(s, f); };
  const loops = list.map(q => flat(q[0], q[1], q[2])), open = chains.map(q => flat(q.pts, 0, q.pts.length)); let c = 0; return { part: i, loops, open, mix: K ? loops.map(q => K.subarray(c, c += q.length >> 1)) : null, area: sum, box: [x0, y0, x1, y1] };
}
// how often the outlines run round a point: 0 is outside
export function turns(loops, x, y){ let w = 0; for(const q of loops) for(let i = 0, j = q.length - 2; i < q.length; j = i, i += 2){ const a = q[j+1], b = q[i+1]; if((b > y) !== (a > y) && x < (q[j] - q[i]) * (y - b) / (a - b) + q[i]) w += b > a ? 1 : -1; } return w; }
