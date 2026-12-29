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

const len = q => { let s = 0; for(let i = 1; i < q.length; i++) s += hy(X[q[i]] - X[q[i-1]], Y[q[i]] - Y[q[i-1]]); return s; };
// Tissues that are sheets: their outline is a line, however small its gap may be.
const SHEET = /^(fascia|pleura|capsule|dura|skin|omentum|bursa)$/, GAP = .08;
// Bridges the small gaps between open chains [{ pts, fw }], nearest ends first. Returns what closed and what stays open. In a solid part a gap of
// up to GAP of the length of what it closes is closed as well, however wide it is (the way in to a lung is 25 mm wide, its outline 380 mm long).
function bridge(open, tol, solid){
  const n = open.length, S = [], loops = [], rest = [], C = [], near = tol; for(let i = 0; i < n; i++){ const p = open[i].pts, a = p[0], b = p[p.length-1]; open[i].len = len(p); if(solid) tol = Math.max(tol, open[i].len * GAP); S.push([X[a], Y[a], i, 0], [X[b], Y[b], i, 1]); }
  S.sort((a, b) => a[0] - b[0]); for(let a = 0; a < S.length; a++) for(let b = a + 1; b < S.length && S[b][0] - S[a][0] <= tol; b++){ const d = Math.hypot(S[a][0] - S[b][0], S[a][1] - S[b][1]); if(d > tol) continue; const L = open[S[a][2]].len + (S[a][2] === S[b][2] ? 0 : open[S[b][2]].len); if(d <= L * (d > near ? GAP : .22)) C.push([d, S[a], S[b]]); }
  C.sort((a, b) => a[0] - b[0]); const to = new Map(), id = e => e[2] * 2 + e[3]; for(const [, a, b] of C){ if(to.has(id(a)) || to.has(id(b))) continue; to.set(id(a), id(b)); to.set(id(b), id(a)); }
  const used = new Uint8Array(n), run = at => { let pts = [], fw = 0, i = at; for(;;){ const c = i >> 1; if(used[c]) return { pts, fw, closed: true }; used[c] = 1; pts = pts.concat(i & 1 ? open[c].pts.slice().reverse() : open[c].pts); fw += i & 1 ? -open[c].fw : open[c].fw; const nx = to.get(i ^ 1); if(nx === undefined) return { pts, fw, closed: false }; i = nx; } };
  for(let i = 0; i < n * 2; i++) if(!used[i >> 1] && !to.has(i)) rest.push(run(i)); for(let c = 0; c < n; c++) if(!used[c]) loops.push(run(c * 2));
  return { loops, rest };
}

// The heart of the body is a skin: every chamber has an inner and an outer face, and both end where the valves and the great vessels begin. So
// that the cut shows rooms with blood and walls of muscle, the pieces of a chamber's outline are told apart by the way they run round its middle;
// those that face inward are joined across the openings, nearest ends first, and are its room. Around it lies the wall (metres), as far as there is
// place inside the outline of the whole heart; what is left between the rooms is muscle too (bed, carried by the largest chamber).
// A chamber then has loops: room and wall as one body, room: the outlines of the blood.
const hy = (a, b) => Math.sqrt(a * a + b * b);
const ROOM = /^(left|right) (ventricle|atrium)$/i, WALL = { 'left ventricle': .010, 'right ventricle': .004, 'left atrium': .002, 'right atrium': .002 }, BINS = 180;
const chamber = (m, i) => { const C = m.def.concepts && m.def.concepts[m.parts[i].c]; return C && ROOM.test(C[0]) ? WALL[C[0].toLowerCase()] : 0; };
const size = q => { let a = 0; for(let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) a += q[j] * q[i+1] - q[i] * q[j+1]; return a / 2; }, long = q => { let s = 0; for(let i = 2; i < q.length; i += 2) s += hy(q[i] - q[i-2], q[i+1] - q[i-1]); return s; }, frame = L => { const b = [1e9, 1e9, -1e9, -1e9]; for(const q of L) for(let i = 0; i < q.length; i += 2){ if(q[i] < b[0]) b[0] = q[i]; if(q[i] > b[2]) b[2] = q[i]; if(q[i+1] < b[1]) b[1] = q[i+1]; if(q[i+1] > b[3]) b[3] = q[i+1]; } return b; };
// cuts an outline into pieces that run round x, y in one way: [{ q, way: 1 | -1, shut }]; stretches shorter than 6 mm belong to what is around them
function pieces(q, shut, x, y, hand){
  const n = q.length >> 1, N = shut ? n : n - 1, W = new Int8Array(N), E = new Float64Array(N); for(let i = 0; i < N; i++){ const a = i * 2, b = (i + 1) % n * 2; W[i] = ((q[a] - x) * (q[b+1] - y) - (q[b] - x) * (q[a+1] - y)) * hand > 0 ? 1 : -1; E[i] = hy(q[b] - q[a], q[b+1] - q[a+1]); }
  let R; for(;;){ R = []; let s = 0; if(shut){ while(s < N && W[s] === W[(s + N - 1) % N]) s++; if(s === N) return [{ q, way: W[0], shut: true }]; } for(let k = 0; k < N; k++){ const i = (s + k) % N, r = R[R.length-1]; if(r && r.way === W[i]){ r.n++; r.l += E[i]; } else R.push({ at: i, n: 1, l: E[i], way: W[i] }); } if(R.length < 2) break; let k = 0; for(let i = 1; i < R.length; i++) if(R[i].l < R[k].l) k = i; if(R[k].l > .006) break; for(let j = 0; j < R[k].n; j++) W[(R[k].at + j) % N] *= -1; }
  return R.map(r => { const p = new Float32Array(r.n * 2 + 2); for(let j = 0; j <= r.n; j++){ const o = (r.at + j) % n * 2; p[j*2] = q[o]; p[j*2+1] = q[o+1]; } return { q: p, way: r.way, shut: false }; });
}
// joins open pieces to rings with straight lines, nearest ends first
function rings(P){
  const n = P.length, C = [], to = new Int32Array(n * 2).fill(-1), X = e => { const q = P[e >> 1]; return e & 1 ? [q[q.length-2], q[q.length-1]] : [q[0], q[1]]; }, L = P.map(long); for(let a = 0; a < n * 2; a++) for(let b = a + 1; b < n * 2; b++){ if((a & 1) === (b & 1)) continue; const p = X(a), q = X(b); C.push([hy(p[0] - q[0], p[1] - q[1]), a, b]); }
  C.sort((a, b) => a[0] - b[0]); for(const [, a, b] of C) if(to[a] < 0 && to[b] < 0){ to[a] = b; to[b] = a; } const used = new Uint8Array(n), out = []; for(let c = 0; c < n; c++){ if(used[c]) continue; const r = []; for(let i = c; !used[i]; i = to[i*2+1] >> 1){ used[i] = 1; r.push(...P[i]); } if(r.length > 5) out.push(Float32Array.from(r)); } return out;
}
// an outline w farther out, running the other way round; to: where a point may lie at most
function wider(q, w, sign, to){
  const n = q.length >> 1, l = q.length, A = []; for(let i = 0; i < n; i++){ const a = (i + n - 1) % n * 2, b = i * 2, c = (i + 1) % n * 2; if(hy(q[b] - q[a], q[b+1] - q[a+1]) < 5e-4 && n > 12 && i % 3) continue; let ex = q[c] - q[a], ey = q[c+1] - q[a+1]; const e = hy(ex, ey) || 1; A.push([q[b] - ey / e * w * sign, q[b+1] + ex / e * w * sign]); } A.reverse();
  const r = new Float32Array(A.length * 2); A.forEach((p, i) => { const z = to ? to(p[0], p[1]) : p; r[i*2] = z[0]; r[i*2+1] = z[1]; }); return r;
}
const pressed = (q, to) => { if(!q || !to) return q; const r = q.pressed ||= new Float32Array(q.length); for(let i = 0; i < q.length; i += 2){ const p = to(q[i], q[i+1]); r[i] = p[0]; r[i+1] = p[1]; } return r; };   // no farther out than the edge
function heart(m, raw, hand){
  let ox = 0, oy = 0, ol = 0; const made = raw.map(c => {
    const part = c.open.length || chamber(m, c.part) > .003, L = [...c.loops.map(q => [q, true]), ...c.open.map(q => [q, false])]; let x = 0, y = 0, P = null; const mid = Q => { let sx = 0, sy = 0, s = 0; for(const [q, shut] of Q) for(let i = shut ? 0 : 2; i < q.length; i += 2){ const j = i ? i - 2 : q.length - 2, e = hy(q[i] - q[j], q[i+1] - q[j+1]); sx += e * (q[i] + q[j]) / 2; sy += e * (q[i+1] + q[j+1]) / 2; s += e; } return s ? [sx / s, sy / s, s] : [x, y, 0]; };
    const a = mid(L); [x, y] = a; ox += a[0] * a[2]; oy += a[1] * a[2]; ol += a[2]; for(let k = 0; k < 2; k++){ P = L.flatMap(([q, shut]) => pieces(q, shut, x, y, hand)); const I = P.filter(p => p.way < 0); if(!I.length || k) break; const b = mid(I.map(p => [p.q, p.shut])); if(hy(b[0] - x, b[1] - y) < .004) break; [x, y] = b; }
    const inn = P.filter(p => p.way < 0), room = [...inn.filter(p => p.shut).map(p => p.q), ...rings(inn.filter(p => !p.shut).map(p => p.q))].filter(q => -size(q) * hand > 2e-5), out = P.filter(p => p.way > 0); return { c, room, out, L, part };
  });
  ox /= ol; oy /= ol; let rim = null; const left = made.some(p => p.room.length && chamber(m, p.c.part) > .003), out = new Float64Array(BINS), far = new Float64Array(BINS), bin = (x, y) => (Math.atan2(y - oy, x - ox) / (2 * Math.PI) + 1) * BINS;
  // the outline of the whole heart, seen from its middle; its outermost 2 mm are fat, less where the wall is thin
  if(left){ rim = new Float64Array(BINS); for(const { L, room, part } of made) if(part) for(const [q, shut, far] of [...L.map(l => [...l, out]), ...room.map(q => [q, true, rim])]) for(let i = shut ? 0 : 2; i < q.length; i += 2){ const j = i ? i - 2 : q.length - 2, k = Math.max(1, Math.ceil(hy(q[i] - q[j], q[i+1] - q[j+1]) / 1e-3)); for(let t = 0; t < k; t++){ const x = q[j] + (q[i] - q[j]) * t / k, y = q[j+1] + (q[i+1] - q[j+1]) * t / k, b = Math.floor(bin(x, y)) % BINS, r = hy(x - ox, y - oy); if(r > far[b]) far[b] = r; } }
    const has = Array.from(out, v => v > 0); for(let b = 0; b < BINS; b++) if(!has[b]){ let a = 1, c = 1; while(a < BINS && !has[(b - a + BINS) % BINS]) a++; while(c < BINS && !has[(b + c) % BINS]) c++; out[b] = (out[(b - a + BINS) % BINS] * c + out[(b + c) % BINS] * a) / (a + c); }
    for(let b = 0; b < BINS; b++) far[b] = Math.max(rim[b], out[b] - Math.min(.002, Math.max(0, out[b] - rim[b]) * .35)); }
  const edge = (x, y) => { const f = bin(x, y) - .5 + BINS, b = Math.floor(f), t = f - b; return far[b % BINS] * (1 - t) + far[(b + 1) % BINS] * t; }, to = left ? (x, y) => { const r = hy(x - ox, y - oy), e = edge(x, y); return r > e ? [ox + (x - ox) * e / r, oy + (y - oy) * e / r] : [x, y]; } : null;
  const list = made.map(({ c, room, out, part }) => { if(!room.length) return c; const w = chamber(m, c.part), at = part ? to : null, whole = out.filter(p => p.shut && size(p.q) * hand > 0 && room.some(r => turns([p.q], r[0], r[1]))).map(p => p.q), loops = room.map(q => pressed(whole.find(p => turns([p], q[0], q[1])), at) || wider(q, w, hand, at)).filter((q, i, A) => A.indexOf(q) === i);
    for(const p of out) if(p.shut && !whole.includes(p.q)) loops.push(p.q); return { part: c.part, loops, room, open: [], mix: null, area: loops.reduce((s, q) => s + Math.abs(size(q)), 0), box: frame([...loops, ...room]) }; });
  const big = list.filter(c => c.room).sort((a, b) => b.area - a.area)[0]; if(big){ big.bed = list.filter(c => c.room).flatMap(c => c.loops); if(left){ const q = new Float32Array(BINS * 2); for(let b = 0; b < BINS; b++){ const a = (b + .5) / BINS * 2 * Math.PI; q[b*2] = ox + Math.cos(a) * far[b]; q[b*2+1] = oy + Math.sin(a) * far[b]; } if(hand < 0){ const r = new Float32Array(q.length); for(let i = 0; i < BINS; i++){ r[i*2] = q[(BINS-1-i)*2]; r[i*2+1] = q[(BINS-1-i)*2+1]; } big.edge = r; } else big.edge = q; big.bed.push(big.edge); big.box = frame(big.bed); big.over = Math.max(big.area, Math.abs(size(big.edge))); } }
  return list;
}
const still = (S, o) => S[o+16] === 0 && S[o+17] === 0 && S[o+18] === 0 && S[o+20] === 1 && S[o+21] === 1 && S[o+22] === 1;
// m: Model; plane n·p = d; u,v: in-plane axes. Returns [{part, loops:[[u,v,...]], open:[...], mix:[[0..1,...]] | null, area, box}]
// Parts that an animation turns, stretches, shifts or fades are cut as they are at this moment; m.field: breath and heartbeat, if there are any.
export function slicePlane(m, n, d, u, v, minAlpha = .5){
  const body = m.def && m.def.id === 'body', out = [], hand = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0 ? 1 : -1, tiny = m.def && m.def.level === 'molecule' ? .015 : 0, S = m.S, H = m.pose, Q = m.field, way = n.join() + u.join() + v.join(), was = m.sliced && m.sliced.way === way ? m.sliced.of : null, now = new Map(); m.sliced = { way, of: now };
  for(const l of m.layers){
    if(!l || !l.g) continue;
    for(let k = 0; k < l.ids.length; k++){
      const i = l.ids[k]; if((m.fade ? m.al[i] * m.fade[i] : m.al[i]) < Math.min(minAlpha, m.op[i] * .9) || m.whole && m.whole[i]) continue;
      const j = i * 3, o = i * 24, ox = m.off[j] + (H ? H[j] : 0), oy = m.off[j+1] + (H ? H[j+1] : 0), oz = m.off[j+2] + (H ? H[j+2] : 0), sway = Q ? m.cls[i] & 3 : 0, turned = !sway && S && !still(S, o), R = (turned ? m.rad[i] * Math.max(Math.abs(S[o+20]), Math.abs(S[o+21]), Math.abs(S[o+22])) : m.rad[i]) + (sway ? reach(Q, sway) : 0), key = sway ? Q.key : turned ? S.subarray(o + 16, o + 23) : null;
      const c = (m.ce[j] + ox) * n[0] + (m.ce[j+1] + oy) * n[1] + (m.ce[j+2] + oz) * n[2] - d; if(Math.abs(c) > R || !(R > 0)) continue;
      const old = was && was.get(i); if(old && old.g === l.g && old.d === d && old.x === ox && old.y === oy && old.z === oz && (key ? old.q && old.q.length === key.length && old.q.every((a, b) => a === key[b]) : !old.q)){ now.set(i, old); old.cut && out.push(old.cut); continue; }
      const cut = one(m, l, k, i, n, d, u, v, hand, tiny, ox, oy, oz, turned, sway); if(cut && body && cut.open.length && PIPE.test(m.def.tissues[m.parts[i].t[0]])) cut.again = e => one(m, l, k, i, n, d + e, u, v, hand, tiny, ox, oy, oz, turned, sway); now.set(i, { g: l.g, d, x: ox, y: oy, z: oz, q: key && key.slice(), cut }); if(cut) out.push(cut);
    }
  }
  return body ? mend(m, out, way, -hand) : out;
}
const PIPE = /^(artery|vein|pulmA|pulmV|airway)$/, far2 = (a, i, b, j) => hy(a[i] - b[j], a[i+1] - b[j+1]);
// A large vessel that ends or parts at this height is an open line here; it is taken as it is at the nearest height, up to 4 mm away, where it closes.
function nearby(cut){ let o = 0, z = 0; for(const q of cut.open) o += long(q); if(o < .03) return cut; for(const q of cut.loops) z += long(q); for(let k = 1; k < 5; k++) for(const s of [k, -k]){ const c = cut.again(s * 1e-3); if(!c || c.open.length) continue; let r = 0; for(const q of c.loops) r += long(q); if(r > (o + z) * .7) return c; } return cut; }
// The mouth of a vessel is closed with a straight line, if it is less than MOUTH of the length of its walls; if it is wider, the nearest height has to help.
const MOUTH = .4;
function mouths(c){ const P = c.open.filter(q => long(q) > .01), R = [], S = new Set(); for(const q of P) if(far2(q, 0, q, q.length - 2) <= long(q) * MOUTH){ R.push(q); S.add(q); }
  const T = P.filter(q => !S.has(q)); if(T.length === 2){ const [a, b] = T, g = far2(a, a.length - 2, b, 0), h = far2(b, b.length - 2, a, 0); if(g + h <= (long(a) + long(b)) * MOUTH){ R.push(Float32Array.from([...a, ...b])); S.add(a); S.add(b); } }
  if(!R.length) return nearby(c); const loops = [...c.loops, ...R]; return { ...c, loops, open: c.open.filter(q => !S.has(q)), mix: null, area: loops.reduce((s, q) => s + Math.abs(size(q)), 0) }; }
// Vessels that lie in several parts (trunk, fork and branches of the lung artery) are open where the parts meet: ends that touch are joined, and
// what closes belongs to the part with the longest piece of it. L: cuts of one tissue; put(cut, instead) hands over what has changed.
function knit(L, put){
  const P = L.flatMap(c => c.open.filter(q => long(q) > .004).map(q => ({ c, q, l: long(q) }))), n = P.length, C = [], to = new Int32Array(n * 2).fill(-1), X = e => e & 1 ? P[e >> 1].q.length - 2 : 0; if(n < 2) return;
  for(let a = 0; a < n * 2; a++) for(let b = a + 1; b < n * 2; b++){ if((a & 1) === (b & 1)) continue; const d = far2(P[a >> 1].q, X(a), P[b >> 1].q, X(b)); if(d < .0025) C.push([d, a, b]); } C.sort((a, b) => a[0] - b[0]); for(const [, a, b] of C) if(to[a] < 0 && to[b] < 0){ to[a] = b; to[b] = a; }
  const used = new Uint8Array(n), new2 = new Map(), of = c => { let x = new2.get(c); if(!x) new2.set(c, x = { ...c, loops: [...c.loops], open: [...c.open], mix: null }); return x; }; for(let c = 0; c < n; c++){ if(used[c]) continue; const run = []; let i = c, shut = false; for(;;){ used[i] = 1; run.push(i); const e = to[i*2+1]; if(e < 0) break; i = e >> 1; if(used[i]){ shut = i === c; break; } } if(!shut) continue; const r = [], big = run.reduce((a, b) => P[b].l > P[a].l ? b : a); for(const k of run){ for(const v of P[k].q) r.push(v); const x = of(P[k].c); x.open = x.open.filter(q => q !== P[k].q); } const x = of(P[big].c); x.loops.push(Float32Array.from(r)); }
  for(const [c, x] of new2){ x.area = x.loops.reduce((s, q) => s + Math.abs(size(q)), 0); x.box = frame([...x.loops, ...x.open]); put(c, x); }
}
// What the parts of the body cannot show each by itself: vessels in several parts, and the heart. Kept as long as no part has changed.
function mend(m, raw, way, hand){
  const o = m.mended; if(o && o.way === way && o.raw.length === raw.length && o.raw.every((c, k) => c === raw[k])) return o.made; const made = raw.slice(), by = new Map(), rooms = [], put = (c, x) => { made[made.indexOf(c)] = x; };
  for(const c of raw){ if(c.again){ const t = m.parts[c.part].t[0]; by.has(t) ? by.get(t).push(c) : by.set(t, [c]); } else if(chamber(m, c.part)) rooms.push(c); } for(const L of by.values()) knit(L, put);
  for(let k = 0; k < made.length; k++) if(made[k].again && made[k].open.length) made[k] = mouths(made[k]);
  if(rooms.length){ const H = heart(m, rooms, hand); rooms.forEach((c, k) => put(c, H[k])); }
  const full = made.filter(c => c.loops.length || c.open.length); m.mended = { way, raw: raw.slice(), made: full }; return full;   // what gave its outline to a neighbour is not in this plane any more: an empty frame would spoil every measure of the whole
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
  if(chains.length){ const b = bridge(chains, m.rad[i] * .06, m.def && m.def.id === 'body' && P && !SHEET.test(m.def.tissues[P.t[0]])); for(const q of b.loops) ring(q.pts, 0, q.pts.length, q.fw); chains = b.rest; }
  if(tiny && list.length > 1) list = list.filter(q => q[3] * big > 0 || Math.abs(q[3]) > Math.abs(big) * tiny);   // specks of nothing inside a molecule are not worth a hole
  if(!list.length && !chains.length) return null; let np2 = 0; for(const q of list) np2 += q[2] - q[1]; for(const q of chains) np2 += q.pts.length; const F = new Float32Array(np2 * 2); let f = 0;
  const K = two ? new Float32Array(np2) : null, flat = (Q, a, b) => { const s = f; for(let i = a; i < b; i++){ const p = Q[i], x = X[p], y = Y[p]; if(K) K[f >> 1] = G[p]; F[f++] = x; F[f++] = y; if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; } return F.subarray(s, f); };
  const loops = list.map(q => flat(q[0], q[1], q[2])), open = chains.map(q => flat(q.fw < 0 ? q.pts.reverse() : q.pts, 0, q.pts.length)); let c = 0; return { part: i, loops, open, mix: K ? loops.map(q => K.subarray(c, c += q.length >> 1)) : null, area: sum, box: [x0, y0, x1, y1] };
}
// how often the outlines run round a point: 0 is outside
export function turns(loops, x, y){ let w = 0; for(const q of loops) for(let i = 0, j = q.length - 2; i < q.length; j = i, i += 2){ const a = q[j+1], b = q[i+1]; if((b > y) !== (a > y) && x < (q[j] - q[i]) * (y - b) / (a - b) + q[i]) w += b > a ? 1 : -1; } return w; }
