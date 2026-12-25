// Word vectors learned from our own questions (tools/ask/vec.mjs): each character and each frequent pair has a few dozen small numbers, a text is their
// sum, and texts that ask the same lie close together even if they share no word. The finder uses the closeness as further features of its ranking.
const isHan = c => c >= 0x3400 && c <= 0x9fff, isLat = c => c >= 48 && c <= 57 || c >= 97 && c <= 122;
// the pieces of a text, each once: characters, pairs, latin words and numbers. A pair never reaches over a gap (the finder's core has | there)
export function pieces(s){ const S = new Set(); for(let i = 0, n = s.length; i < n; i++){ const c = s.charCodeAt(i); if(isHan(c)){ S.add(s[i]); if(i + 1 < n && isHan(s.charCodeAt(i + 1))) S.add(s.slice(i, i + 2)); } else if(isLat(c)){ let j = i + 1; while(j < n && isLat(s.charCodeAt(j))) j++; S.add(s.slice(i, j)); i = j - 1; } } return [...S]; }
// the file, as tools/ask/vec.mjs packs it: length of the head, head as JSON { dim, words }, one scale per piece (Uint8, steps of 2 ** (1/8)), then the numbers (Int8)
export function unpack(buf){ const B = new Uint8Array(buf), n = new DataView(B.buffer, B.byteOffset).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(B.subarray(4, 4 + n))), W = H.words.split(' '), D = H.dim, X = new Float32Array(W.length * D); let o = 4 + n; for(let i = 0; i < W.length; i++){ const s = 2 ** ((B[o + i] - 160) / 8) / 127, a = o + W.length + i * D; for(let d = 0; d < D; d++) X[i * D + d] = (B[a + d] << 24 >> 24) * s; } return { dim: D, words: W, X }; }

export class Vec {
  constructor(T, F){
    if(!T.words) T = unpack(T); const D = this.D = T.dim, n = F.ph.length, m = F.E.length; this.X = T.X; this.F = F; this.one = new Int32Array(65536).fill(-1); this.two = new Map(); this.lat = new Map(); this.seen = new Int32Array(T.words.length); this.now = 0; this.found = new Int32Array(4096);
    T.words.forEach((w, i) => { if(!isHan(w.charCodeAt(0))) this.lat.set(w, i); else if(w.length < 2) this.one[w.charCodeAt(0)] = i; else this.two.set(w.charCodeAt(0) * 65536 + w.charCodeAt(1), i); });
    // every phrasing, and every entry as the sum of its phrasings, so that one of them can be taken out again
    const P = this.P = new Float32Array(n * D), E = this.E = new Float32Array(m * D), L = this.L = new Float32Array(m); for(let i = 0; i < n; i++){ const p = F.ph[i], a = i * D, o = p.e.i * D; this.put(p.core, P, a); for(let d = 0; d < D; d++) E[o + d] += P[a + d]; }
    for(let i = 0; i < m; i++){ let s = 0; for(let d = 0; d < D; d++) s += E[i * D + d] ** 2; L[i] = s ? 1 / Math.sqrt(s) : 0; }
    // the sentences of a structure's card; its vectors are made when it is first in question
    this.tx = new Map(); for(const t of F.tx){ const a = this.tx.get(t.r.ref); a ? a.push(t.z) : this.tx.set(t.r.ref, [t.z]); } this.refs = new Map(); this.q = new Float32Array(D); this.S = new Float32Array(m);
  }
  // a text as a vector of length 1: each piece counts once
  put(s, out, o){
    const { D, X, one, two, lat, seen, found } = this, now = ++this.now, n = s.length; let k = 0; const add = i => { if(i >= 0 && seen[i] !== now){ seen[i] = now; if(k < 4096) found[k++] = i; } };
    for(let i = 0; i < n; i++){ const c = s.charCodeAt(i); if(isHan(c)){ add(one[c]); if(i + 1 < n){ const d = s.charCodeAt(i + 1); if(isHan(d)){ const j = two.get(c * 65536 + d); if(j !== undefined) add(j); } } } else if(isLat(c)){ let j = i + 1; while(j < n && isLat(s.charCodeAt(j))) j++; const a = lat.get(s.slice(i, j)); if(a !== undefined) add(a); i = j - 1; } }
    for(let j = 0; j < k; j++){ const a = found[j] * D; for(let d = 0; d < D; d++) out[o + d] += X[a + d]; } let l = 0; for(let d = 0; d < D; d++) l += out[o + d] ** 2; l = l ? 1 / Math.sqrt(l) : 0; for(let d = 0; d < D; d++) out[o + d] *= l; return k;
  }
  // the question beside every entry; hide: a stored question that must not vouch for itself
  ask(core, hide = -1){
    const { D, E, L, S, P, q } = this, n = S.length; this.hide = hide; this.Q = this.signs(core); q.fill(0); this.put(core, q, 0); let max = -1; for(let i = 0, o = 0; i < n; i++, o += D){ let s = 0; for(let d = 0; d < D; d++) s += E[o + d] * q[d]; S[i] = s * L[i]; }
    if(hide >= 0){ const e = this.F.ph[hide].e.i, o = e * D, h = hide * D; let s = 0, m = 0; for(let d = 0; d < D; d++){ const v = E[o + d] - P[h + d]; s += v * q[d]; m += v * v; } S[e] = m > 1e-6 ? s / Math.sqrt(m) : 0; }
    for(let i = 0; i < n; i++) if(S[i] > max) max = S[i]; this.max = max; return this;
  }
  // the k closest entries
  top(k){ const { S } = this, B = []; let lo = -2; for(let i = 0; i < S.length; i++){ const s = S[i]; if(s <= lo) continue; let j = B.length; while(j && S[B[j - 1]] < s) j--; B.splice(j, 0, i); if(B.length > k){ B.pop(); lo = S[B[k - 1]]; } } return B; }
  // the number of the closest phrasing of an entry
  best(e){ const { D, P, q, F, hide } = this; let b = -1, k = -1; for(let j = e.from; F.ph[j] && F.ph[j].e === e; j++){ if(j === hide) continue; let s = 0; const o = j * D; for(let d = 0; d < D; d++) s += P[o + d] * q[d]; if(s > b){ b = s; k = j; } } return k; }
  // a text sign by sign: every sign together with the pairs it stands in, as a vector of length 1, and its weight: how rare the sign is among the entries
  signs(s){
    const { D, X, one, two, lat, F } = this, w = [], n = s.length, at = []; for(let i = 0; i < n; i++){ const c = s.charCodeAt(i); if(isHan(c)) at.push(i); else if(isLat(c)){ let j = i + 1; while(j < n && isLat(s.charCodeAt(j))) j++; at.push(i); i = j - 1; } }
    const Y = new Float32Array(at.length * D); at.forEach((i, k) => { const c = s.charCodeAt(i), o = k * D, add = (j, v) => { if(j >= 0) for(let d = 0, a = j * D; d < D; d++) Y[o + d] += X[a + d] * v; }; let t = s[i]; if(isHan(c)){ add(one[c], 1); if(i){ const b = s.charCodeAt(i - 1); if(isHan(b)) add(two.get(b * 65536 + c) ?? -1, 1); } if(i + 1 < n){ const b = s.charCodeAt(i + 1); if(isHan(b)) add(two.get(c * 65536 + b) ?? -1, 1); } } else { t = s.slice(i).match(/^[a-z0-9]+/)[0]; add(lat.get(t) ?? -1, 1); }
      let l = 0; for(let d = 0; d < D; d++) l += Y[o + d] ** 2; l = l ? 1 / Math.sqrt(l) : 0; for(let d = 0; d < D; d++) Y[o + d] *= l; w.push(F.idf(t) || F.top); }); return { n: at.length, Y, w, all: w.reduce((a, b) => a + b, 0) };
  }
  // the question and an entry laid beside each other sign by sign: each sign of the one looks for its closest counterpart in the other. How much of the question one phrasing covers
  // and how much of that phrasing the question covers, the best phrasing by both, all phrasings together, the heaviest sign without counterpart: of the question in the whole entry,
  // of the entry in the phrasing that comes off best (what every phrasing of the entry speaks of and the question does not: 跑步 in 跑步想拉肚子)
  beside(e){
    const { D, F, hide } = this, Q = this.Q, n = Q.n; if(!n) return [0, 0, 0, 0, 1, 1]; const all = new Float32Array(n).fill(-1); let a1 = 0, a3 = 0, a4 = 9, a6 = 0;
    for(let j = e.from, h; (h = F.ph[j]) && h.e === e; j++){ if(j === hide) continue; const P = h.sg && h.sg.of === this ? h.sg : Object.assign(this.signs(h.core), { of: this }); h.sg = this.F.vec === this ? P : null; if(!P.n) continue; const best = new Float32Array(P.n).fill(-1), PY = P.Y, QY = Q.Y; let c = 0;
      for(let i = 0; i < n; i++){ let m = -1; for(let k = 0; k < P.n; k++){ let s = 0; for(let a = i * D, b = k * D, z = a + D; a < z; a += 4, b += 4) s += QY[a] * PY[b] + QY[a + 1] * PY[b + 1] + QY[a + 2] * PY[b + 2] + QY[a + 3] * PY[b + 3]; if(s > m) m = s; if(s > best[k]) best[k] = s; } if(m > all[i]) all[i] = m; if(m > 0) c += m * Q.w[i]; } c /= Q.all;
      let r = 0, worst = 0; for(let k = 0; k < P.n; k++){ const s = Math.max(0, best[k]); r += s * P.w[k]; const v = P.w[k] * (1 - s); if(v > worst) worst = v; } r /= P.all; if(c > a1) a1 = c; if(r > a3) a3 = r; if(worst < a4) a4 = worst; if(c * r > a6) a6 = c * r; }
    let a2 = 0, a5 = 0; for(let i = 0; i < n; i++){ const s = Math.max(0, all[i]), v = Q.w[i] * (1 - s); a2 += s * Q.w[i]; if(v > a5) a5 = v; } return [a1, a2 / Q.all, a3, a6, Math.min(1, a4 / F.top), a5 / F.top];
  }
  // how close the closest other entry about the same structure comes
  kin(e){ if(!this.same){ this.same = new Map(); for(const x of this.F.E) (this.same.get(x.to[0]) || this.same.set(x.to[0], []).get(x.to[0])).push(x.i); } let b = 0; for(const i of this.same.get(e.to[0])) if(i !== e.i && this.S[i] > b) b = this.S[i]; return b; }
  // a structure beside the question: its names and the sentences of its card, all together; made when it is first in question
  ref(r){
    const { D, q } = this; let v = this.refs.get(r); if(!v){ const x = this.F.refs.get(r), y = new Float32Array(D); v = new Float32Array(D); for(const s of [...(x ? [x.zh, ...x.al].map(n => this.F.norm(n)) : []), ...(this.tx.get(r) || [])]){ y.fill(0); this.put(s, y, 0); for(let d = 0; d < D; d++) v[d] += y[d]; } let l = 0; for(let d = 0; d < D; d++) l += v[d] ** 2; l = l ? 1 / Math.sqrt(l) : 0; for(let d = 0; d < D; d++) v[d] *= l; this.refs.set(r, v); }
    let s = 0; for(let d = 0; d < D; d++) s += v[d] * q[d]; return s;
  }
}
