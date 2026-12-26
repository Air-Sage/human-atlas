// Atlas-style labels: names beside the figure (or above and below a wide one), with a leader line to a point that is really visible.
import { midline } from './midline.js';
const NS = 'http://www.w3.org/2000/svg', cross = (a, b) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), [p, q] = a, [r, s] = b; return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0; };
// Where the dot of a name sits. For everything that is named: the middle of the largest disc that fits into what is seen of it, for of a ring or a net the mean of its points lies beside it, and the nearest of them is a stray crumb.
// Among the places that are nearly as wide (85 %) the one nearest the mean. Taken from the picture of the numbers, so only at rest. Used by Labels here and by marks.seen of the page.
const RINGS = Array.from({ length: 16 }, (_, r) => { const l = []; for(let i = 0; i < 6 * (r + 1); i++){ const e = i / (6 * (r + 1)) * 2 * Math.PI; l.push(Math.round((r + 1) * Math.cos(e)), Math.round((r + 1) * Math.sin(e))); } return l; });
export class Seats {
  constructor(){ this.c = new Int32Array(0); this.d = new Float32Array(0); this.X = new Int32Array(0); this.m = null; this.kept = new Map(); }   // room that is used again; where the dots of this model sit
  // N: number in the picture -> what counts as one thing (-1: nothing); box: only inside it, in pixels of the picture; face(x, y, number): false where a place does not count.
  // A small copy, and how far every place of it is from the next other thing: two walks over it, one down, one up. Returns [{ c, n, x, y, d }]: how much of it is seen, its mean, the widest place, all in places of the copy
  lay(st, m, N, { box = null, face = null } = {}){
    const W = st.iw, H = st.ih, b = st.idBuf, s = Math.max(1, W / 208), w = Math.floor(W / s), n = Math.floor(H / s), u = this.u = new Uint32Array(b.buffer, b.byteOffset, W * H); Object.assign(this, { st, N, s, w, n, face }); if(this.m !== m){ this.m = m; this.kept.clear(); }
    const C = this.c.length >= w * n ? this.c : this.c = new Int32Array(w * n), d = this.d.length >= w * n ? this.d : this.d = new Float32Array(w * n), X = this.X.length >= w ? this.X : this.X = new Int32Array(w), A = new Map(), R2 = Math.SQRT2; for(let x = 0; x < w; x++) X[x] = (x + .5) * s | 0;
    for(let y = 0, o = 0; y < n; y++){ const Y = (y + .5) * s | 0, r = (H - 1 - Y) * W, out = box && (Y < box[1] || Y >= box[3]); for(let x = 0; x < w; x++, o++){ let c = N[u[r + X[x]] & 65535]; if(c >= 0 && (out || box && (X[x] < box[0] || X[x] >= box[2]) || face && !face(X[x], Y, u[r + X[x]]))) c = -1; C[o] = c; if(c < 0){ d[o] = 0; continue; } let m = x && y && x < w - 1 && y < n - 1 ? 9999 : .5; if(m > 1){ m = Math.min(C[o-1] === c ? d[o-1] + 1 : .5, C[o-w] === c ? d[o-w] + 1 : .5, C[o-w-1] === c ? d[o-w-1] + R2 : .7, C[o-w+1] === c ? d[o-w+1] + R2 : .7); } d[o] = m; } }
    for(let y = n - 1, o = w * n - 1; y >= 0; y--) for(let x = w - 1; x >= 0; x--, o--){ const c = C[o]; if(c < 0) continue; let m = d[o]; if(m > .5){ m = Math.min(m, C[o+1] === c ? d[o+1] + 1 : .5, C[o+w] === c ? d[o+w] + 1 : .5, C[o+w+1] === c ? d[o+w+1] + R2 : .7, C[o+w-1] === c ? d[o+w-1] + R2 : .7); d[o] = m; } let a = A.get(c); if(!a) A.set(c, a = { c, n: 0, x: 0, y: 0, d: 0, l: [] }); a.n++; a.x += x; a.y += y; if(m > a.d) a.d = m; }
    return [...A.values()];
  }
  // how much of the dot itself, 3 px round a place, lies on the thing (0 ... 1)
  cover(c, x, y){ let n = +(this.at(x, y) === c); for(let r = 0; r < 3; r++) for(let g = RINGS[r], i = 0; i < g.length; i += 2) if(this.at(x + g[i], y + g[i+1]) === c) n++; return n / 37; }
  at(x, y){ const W = this.st.iw, H = this.st.ih; if(x < 0 || y < 0 || x >= W || y >= H) return -1; const v = this.u[(H - 1 - y) * W + x]; return this.face && !this.face(x, y, v) ? -1 : this.N[v & 65535]; }
  // The places of those that are wanted, first come first served, at most so many: [{ c, part, x, y, r, cover }] in css pixels. Where no disc of 5 px fits there is none (of what has() says 2.5 will do); all: every one, the widest it has
  place(want, { most = 1e9, has = () => false, all = false } = {}){
    const { st, s, w, n, c: C, d, X, m, kept } = this, W = st.iw, H = st.ih, b = st.idBuf, k = st.cw / W, ky = st.ch / H, by = new Map(want.map(a => [a.c, a])); for(const a of want){ a.x /= a.n; a.y /= a.n; a.least = a.d < 3 ? .5 : a.d * .85; }
    for(let y = 0, o = 0; y < n; y++) for(let x = 0; x < w; x++, o++){ if(C[o] < 0) continue; const a = by.get(C[o]); if(a && d[o] >= a.least) a.l.push(x, y, d[o]); }
    // the free way round a place in the picture itself, in css pixels, up to 16: for what is thin the small copy is too coarse
    const free = (c, x, y) => { for(let r = 0; r < RINGS.length; r++){ const g = RINGS[r]; for(let i = 0; i < g.length; i += 2) if(this.at(x + g[i], y + g[i+1]) !== c) return (r + .5) * k; } return RINGS.length * k; };
    const L = [], spare = [], put = (c, q) => { const o = ((H - 1 - q.y) * W + q.x) * 4, part = (b[o] | b[o+1] << 8) - 1; if(!q.kept){ const h = st.pick((q.x + .5) * k, (q.y + .5) * ky, 0); if(h){ const j = h.part * 3, v = h.point; kept.set(c, [h.part, v.x - m.off[j], v.y - m.off[j+1], v.z - m.off[j+2]]); } } L.push({ c, part, x: (q.x + .5) * k, y: (q.y + .5) * ky, r: q.r, cover: all ? this.cover(c, q.x, q.y) : 1 }); };
    for(const a of want){ if(L.length >= most) break; const c = a.c, l = a.l, thin = a.d < 3; let T = [], step = 3, skip = -1; if(thin && l.length > 480){ let n = 0; for(let q = 2; q < l.length; q += 3) if(l[q] > a.d - .3) n++; skip = a.d - .3; step = Math.max(1, n / 160); }   // of what is thin a sample of its widest places is enough
      let turn = 0; for(let q = 0; q < l.length; q += 3) if(skip < 0 || l[q+2] > skip && (turn += 1) >= step && ((turn -= step), true)) T.push({ x: X[l[q]], y: (l[q+1] + .5) * s | 0, r: l[q+2] * s * k, f: (l[q] - a.x) ** 2 + (l[q+1] - a.y) ** 2 });
      if(thin){ for(const q of T) q.r = this.at(q.x, q.y) === c ? free(c, q.x, q.y) : 0; T.sort((p, q) => q.r - p.r);
        for(const q of T.slice(0, 4)) for(let go = 0; go < 4; go++){ let best = null; for(const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){ const r = this.at(q.x + i, q.y + j) === c ? free(c, q.x + i, q.y + j) : 0; if(r > (best ? best.r : q.r)) best = { x: q.x + i, y: q.y + j, r }; } if(!best) break; Object.assign(q, best); } }
      const best = T.reduce((m, q) => Math.max(m, q.r), 0); let q = null;
      if(best < (has(a) ? 2.5 : 5)){ if(!all){ if(best > .4) spare.push([c, T]); continue; } let top = 0; for(const t of T.slice(0, 24)){ const v = t.r > .4 ? this.cover(c, t.x, t.y) : 0; if(v > top){ top = v; q = t; } } if(!q) continue; }
      q ||= T.filter(q => q.r >= best * .85).sort((p, q) => p.f - q.f)[0];
      // a dot that has a good place already stays there, so nothing jumps while the figure turns: the place is one on the thing itself
      const was = kept.get(c); if(was){ const [i, X, Y, Z] = was, p = st.project([X + m.off[i*3], Y + m.off[i*3+1], Z + m.off[i*3+2]]), x = Math.round(p.x / k), y = Math.round(p.y / ky), h = this.at(x, y) === c ? a.d < 3 ? free(c, x, y) : d[Math.min(n - 1, y / s | 0) * w + Math.min(w - 1, x / s | 0)] * s * k : 0; if(h >= best * .6 && h >= 5) q = { x, y, r: h, kept: true }; }
      put(c, q); }
    // a picture of nothing but fine nets (the layers of the cortex) would stand there almost without a name: then a place counts of whose 6 px round it two thirds are the thing
    for(const [c, T] of spare){ if(L.length >= Math.min(6, most)) break; let q = null, top = .66; for(const t of T.slice(0, 60)){ let n = 0; for(const g of RINGS.slice(0, 6)) for(let i = 0; i < g.length; i += 2) if(this.at(t.x + g[i], t.y + g[i+1]) === c) n += 1; if(n / 126 > top){ top = n / 126; q = t; } } if(q) put(c, q); }
    return L;
  }
}
export class Labels {
  // u: how many times as large as on a common desk type and gaps are, a function (the page's L.u)
  constructor(stage, host, { name, onPick, onHover, group = null, weight = null, u = () => 1 }){ this.u = u;   // group(part): a word that several parts share, their areas count together and only the largest has the dot; weight(part): how much it matters here
    this.group = group; this.weight = weight;
    this.stage = stage; this.host = host; this.name = name; this.onPick = onPick; this.on = true; this.max = 14; this.items = [];
    this.svg = document.createElementNS(NS, 'svg'); this.svg.setAttribute('aria-hidden', 'true'); host.appendChild(this.svg);
    this.box = document.createElement('div'); this.box.className = 'lb-box'; host.appendChild(this.box);
    this.box.addEventListener('click', e => { const b = e.target.closest('button'); if(b) onPick(+b.dataset.p, e); });
    this.box.addEventListener('pointerover', e => { const b = e.target.closest('button'); if(b) onHover(+b.dataset.p); });
    this.box.addEventListener('pointerout', e => { if(e.target.closest('button')) onHover(-1); });
    stage.on('move', () => this.hide()); stage.on('settled', () => this.layout()); stage.on('drawn', () => this.follow());
  }
  hide(){ if(!this.hidden){ this.hidden = true; this.host.classList.add('off'); } }
  clear(){ this.was = ''; if(!this.items.length && !this.box.firstChild) return; this.svg.replaceChildren(); this.box.replaceChildren(); this.items = []; }
  // What is seen of every part, from the picture of the numbers: how much, where on the average, and how much of it lies on the cutting plane (then only that counts). Where its dot sits is said later, for those that get a name (Seats)
  anchors(side){
    const st = this.stage, W = st.iw, H = st.ih, b = this.whole(), i = st.inset, face = this.face(), step = 2, y0 = Math.max(4, i.t | 0), y1 = H - Math.max(4, i.b | 0), x0 = Math.max(4, i.l + side | 0), x1 = W - Math.max(4, i.r + side + (this.padR || 0) * .5 | 0), slot = this.slot ||= new Uint16Array(65536), L = [];
    for(let y = y0; y < y1; y += step){
      const row = (H - 1 - y) * W; let cur = -1, start = 0;
      for(let x = x0; x <= x1; x++){
        const id = x < x1 ? (b[row + x] & 65535) - 1 : -2;
        if(id !== cur){ if(cur >= 0){ const n = x - start, mid = start + (n >> 1), v = face ? b[row + mid] : 0; let r = slot[cur]; if(!r){ L.push({ part: cur, n: 0, sx: 0, sy: 0, nf: 0, fx: 0, fy: 0 }); r = slot[cur] = L.length; } r = L[r - 1]; r.n += n; r.sx += mid * n; r.sy += y * n; if(face && face(mid, y, (v >>> 16 & 255) << 8 | v >>> 24)){ r.nf += n; r.fx += mid * n; r.fy += y * n; } } cur = id; start = x; }
      }
    }
    const best = new Map(); for(const r of L){ slot[r.part] = 0; if(r.nf > 20){ r.on = true; r.n = r.nf; r.sx = r.fx; r.sy = r.fy; } r.x = r.sx / r.n; r.y = r.sy / r.n; r.n *= step; best.set(r.part, r); } this.free = [x0, y0, x1, y1]; return best;
  }
  // The dots of these names: each in the middle of the largest disc that fits into what is seen of its part. What is so thin that a dot would hang beside it (a nerve of one pixel) gives its place to the next that can, unless it is picked
  // or too few would be left; then the widest places count
  seats(list, sel){
    const st = this.stage, face = this.face(), on = new Set(list.filter(r => r.on).map(r => r.part)), S = this.seat ||= new Seats(), ID = this.own ||= Int32Array.from({ length: 65536 }, (_, i) => i - 1), A = new Map(S.lay(st, st.model, ID, { box: this.free, face: face && on.size ? (x, y, v) => !on.has((v & 65535) - 1) || face(x, y, (v >>> 16 & 255) << 8 | v >>> 24) : null }).map(a => [a.c, a]));
    const got = new Map(S.place(list.map(r => A.get(r.part)).filter(Boolean), { has: a => sel(a.c), all: true }).map(q => [q.c, q])), good = [], poor = [];
    for(const r of list){ const q = got.get(r.part); if(!q){ if(sel(r.part)) good.push(r); continue; } r.x = q.x; r.y = q.y; r.cover = q.cover; (q.cover >= .3 || sel(r.part) ? good : poor).push(r); }
    if(good.length < 10) good.push(...poor.sort((a, b) => b.cover - a.cover).filter(r => r.cover > .12).slice(0, 10 - good.length)); return good;
  }
  // the id picture, one number to a pixel: part + 1 in the lower half, depth in the upper one
  whole(){ const B = this.stage.idBuf; if(!this.b4 || this.b4.buffer !== B.buffer) this.b4 = new Uint32Array(B.buffer, B.byteOffset, B.length >> 2); return this.b4; }
  // a number for everything the names depend on: the id picture, the free space, what is picked, the cutting plane. Pointing at something draws a new picture with the same ids
  sum(){
    const st = this.stage, m = st.model, i = st.inset, s = st.section, b = this.whole(), W = st.iw; let h = 7; for(let o = 0; o < b.length; o += W * 2) for(let x = 0; x < W; x += 2) h = Math.imul(h ^ b[o + x], 16777619); for(let k = 0; k < m.N; k++) if(m.hi[k] & 2) h = Math.imul(h ^ k, 16777619); return [m.id, h, st.cw, st.ch, W, i.l, i.r, i.t, i.b, this.padR, this.max, s && s.on ? s.name + s.d + s.flip : ''].join();
  }
  // tells whether a point of the picture lies on the cutting plane: the depth of the plane there against the depth drawn
  face(){
    const st = this.stage, s = st.section; if(!s || !s.on || !s.quad.visible) return null; const c = st.camera, b = s.basis(), e = c.matrixWorldInverse.elements, P = c.projectionMatrix.elements, n = b.n, v = [0, 1, 2].map(r => e[r] * n[0] + e[4+r] * n[1] + e[8+r] * n[2]), p = c.position, d = b.d - (p.x * n[0] + p.y * n[1] + p.z * n[2]), z0 = st.U.uZ.value.x, k = (st.U.uZ.value.y - z0) / 65535, W = st.iw, H = st.ih;
    return (x, y, q) => { const rx = ((x + .5) / W * 2 - 1 + P[8]) / P[0], ry = (1 - (y + .5) / H * 2 + P[9]) / P[5], z = d / (v[0] * rx + v[1] * ry - v[2]); return z > 0 && Math.abs(z0 + q * k - z) < Math.max(k * 3, z * .0025); };
  }
  // how far the figure reaches inside the free picture
  extent(L, R, top, bot){
    const B = this.stage.idBuf, w = this.stage.iw, hh = this.stage.ih, on = (x, y) => { const o = ((hh - 1 - y) * w + x) * 4; return B[o] | B[o+1]; }; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; L |= 0; R = Math.min(w - 1, R | 0); top = Math.max(0, top | 0); bot = Math.min(hh - 1, bot | 0);
    for(let y = top; y < bot; y += 4){ let a = L; while(a < R && !on(a, y)) a += 3; if(a >= R) continue; let b = R; while(b > L && !on(b, y)) b -= 3; x0 = Math.min(x0, a); x1 = Math.max(x1, b); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return x0 > x1 ? null : [x0, y0, x1, y1];
  }
  layout(){
    const st = this.stage, m = st.model; if(!this.on || !m || !st.idValid) return this.clear(); const key = this.sum(); if(key === this.was){ if(this.hidden){ this.hidden = false; this.host.classList.remove('off'); } return; } this.clear(); this.was = key;
    const i = st.inset, W = st.cw, H = st.ch, u = this.k = Math.max(1, +this.u() || 1), narrow = st.freeW < 560, low = H < 500, colW = narrow ? 74 : 168 * u, L = i.l + 14 * u, R = W - i.r - 14 * u - (this.padR || 0), cx = (L + R) / 2, top = Math.max(i.t + 8, this.head ? this.head() : 0), bot = H - i.b - 8 - (this.foot ? this.foot() : 0), gap = matchMedia('(pointer: coarse)').matches ? 44 : low ? 28 : 34 * u;
    const ex = this.extent(L, R, top, bot), [bx0, by0, bx1, by1] = ex || [cx, (top + bot) / 2, cx, (top + bot) / 2], g2 = this.g2 ||= document.createElement('canvas').getContext('2d'); g2.font = `500 ${14 * u}px ` + (this.ff ||= getComputedStyle(document.body).fontFamily); const tw = t => g2.measureText(t).width + 9 * u;
    const wide = bx0 - 34 * u < L + colW && bx1 + 34 * u > R - colW, up = Math.max(0, Math.min(3, Math.floor((by0 - top - 16 * u) / 25 / u))), dn = Math.max(0, Math.min(3, Math.floor((bot - by1 - 16 * u) / 25 / u))), room = Math.min(bx0 - L, R - bx1), rows = wide && up + dn > 1 && ex && !(room > (narrow ? 74 : 98 * u) && by1 - by0 > 1.25 * (bx1 - bx0)), sel = i => m.hi[i] & 2;
    const best = this.anchors(rows ? 6 : narrow ? 60 : wide ? 100 * u : 194 * u), byC = new Map(), body = m.id === 'body', skin = body ? m.def.layers.findIndex(l => l.id === 'skin') : -1, note = body ? p => [1, 2.6, 1.5, 1][m.def.concepts[p.c][6] || 3] : () => 1, mid = ex ? Math.max(cx - (R - L) * .2, Math.min(cx + (R - L) * .2, (bx0 + bx1) / 2)) : cx;
    // picked parts are all named, but of many alike (seven bound hormones) one on each side is enough
    const alike = new Map(); for(const r of best.values()) if(r.part < m.N && sel(r.part)){ const c = m.parts[r.part].c; alike.set(c, (alike.get(c) || 0) + 1); }
    for(const r of best.values()){ if(r.part >= m.N) continue; const p = m.parts[r.part], w = r.n * (sel(r.part) ? 1e6 : r.on ? 6 : 1) * (p.lab || 1) * note(p) * (this.weight ? this.weight(r.part) : 1), k = (this.group && this.group(r.part) || p.c) + '|' + (sel(r.part) ? alike.get(p.c) > 2 ? 'x' + (p.s || '') : midline(m.def, r.part) ? 'm' : r.part : ''), q = byC.get(k); if(!q) byC.set(k, { ...r, w, top: w }); else { const sum = q.w + w; if(w > q.top) byC.set(k, { ...r, w: sum, top: w }); else q.w = sum; } }
    let list = [...byC.values()].filter(r => r.n > (narrow ? 90 : 60) || sel(r.part)).sort((a, b) => b.w - a.w); if(body){ const on = list.filter(r => r.on && m.parts[r.part].L !== skin || sel(r.part)); if(on.length > 5) list = on; }
    list = this.seats(list.slice(0, 56), sel);
    this.host.classList.toggle('many', list.reduce((n, r) => n + (sel(r.part) ? 1 : 0), 0) > 9); // where everything is picked, a box around every name says nothing
    if(rows) this.rows(list.slice(0, 26), { L, R, up, dn, y0: by0, y1: by1, tw, max: narrow ? 4 : up && dn ? 8 : 12 });
    else {
      const cap = Math.max(2, Math.min(narrow ? 9 : low ? 10 : body ? 10 : this.max, Math.floor((bot - top) / gap))), left = [], right = [];
      for(const r of list){ const s = r.x < mid ? left : right, o = s === left ? right : left; if(s.length < cap) s.push(r); else if(o.length < cap * .6 && Math.abs(r.x - mid) < Math.min(W * .08, (bx1 - bx0) * .14)) o.push(r); if(left.length >= cap && right.length >= cap) break; }
      // keep the columns close to the figure, not at the far screen edge
      const off = narrow ? 30 : 24 * u, lx = Math.max(L + colW, Math.min(cx - 60 * u, bx0 - off)), rx = Math.min(R - colW, Math.max(cx + 60 * u, bx1 + off)), hugL = bx0 - off < L + colW, hugR = bx1 + off > R - colW, knee = narrow || low ? 20 : 38 * u, edge = 10 * u;
      const place = (a, s) => {
        a.sort((p, q) => p.y - q.y); const n = a.length; if(!n) return; const y = a.map(r => r.y);
        for(let it = 0; it < 60; it++){ let mv = 0; for(let k = 1; k < n; k++){ const d = gap - (y[k] - y[k-1]); if(d > 0){ y[k] += d / 2; y[k-1] -= d / 2; mv += d; } } const lo = top + edge, hi = bot - edge; if(y[0] < lo){ y[0] = lo; } if(y[n-1] > hi){ y[n-1] = hi; } if(mv < .5) break; }
        y[0] = Math.round(y[0]); for(let k = 1; k < n; k++) y[k] = Math.max(Math.round(y[k]), y[k-1] + gap); if(y[n-1] > bot - edge){ const d = Math.ceil(y[n-1] - bot + edge); for(let k = 0; k < n; k++) y[k] -= d; }
        a.forEach((r, k) => { r.ly = y[k]; r.text = this.name(r.part); const a0 = L + tw(r.text) + 4, b0 = R - tw(r.text) - 4; r.lx = s < 0 ? (hugL ? a0 : Math.max(lx, a0)) : hugR ? b0 : Math.min(rx, b0); });
        // two lines that cross change places
        const E = r => [r.lx - s * knee, r.ly]; for(let it = 0; it < 40; it++){ let hit = false; for(let p = 0; p < n; p++) for(let q = p + 1; q < n; q++) if(cross([E(a[p]), [a[p].x, a[p].y]], [E(a[q]), [a[q].x, a[q].y]])){ const t = a[p].ly; a[p].ly = a[q].ly; a[q].ly = t; hit = true; } if(!hit) break; }
        for(const r of a) this.put(r, `M${r.lx - s * 0} ${r.ly}L${r.lx - s * Math.min(knee, Math.max(8, Math.abs(r.lx - r.x) - 6))} ${r.ly}`, s < 0 ? { right: W - r.lx + 8 * u } : { left: r.lx + 8 * u }, s < 0 ? r.lx - i.l : W - i.r - r.lx, s < 0 ? 'l' : 'r');
      };
      place(left, -1); place(right, 1);
    }
    if(m.id !== 'body') for(const q of this.items){ const p = st.worldAt(q.r.x, q.r.y); q.rest = m.resting(q.r.part, [p.x, p.y, p.z]); }
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`); this.hidden = false; this.host.classList.remove('off');
  }
  // names in one to three lines above and below a figure that fills the width
  rows(list, { L, R, up, dn, y0, y1, tw, max }){
    const u = this.k, mid = (y0 + y1) / 2, band = (n, s) => ({ n, s, a: [] }), T = band(up, -1), B = band(dn, 1), G = 12 * u;
    // order along the band, lines by turns; every line keeps clear of the names it passes and the names of each other
    const solve = b => {
      const a = b.a; a.sort((p, q) => p.key - q.key); const n = a.length, x = a.map(r => Math.min(R - r.tw / 2, Math.max(L + r.tw / 2, r.key))); a.forEach((r, k) => { r.row = b.n > 1 ? k % Math.min(b.n, n > 3 * b.n ? 3 : 2) : 0; });
      for(let it = 0; it < 90; it++){ let mv = 0; for(let row = 0; row < b.n; row++){ let was = -1; for(let k = 0; k < n; k++){ if(a[k].row < row) continue; if(was >= 0){ const w = (a[was].row === row ? a[was].tw / 2 : 4) + (a[k].row === row ? a[k].tw / 2 : 4) + (a[was].row === row && a[k].row === row ? G : 5), d = w - (x[k] - x[was]); if(d > .2){ x[k] += d / 2; x[was] -= d / 2; mv += d; } } was = k; } } for(let k = 0; k < n; k++){ const lo = L + a[k].tw / 2, hi = R - a[k].tw / 2; if(x[k] < lo){ x[k] = lo; } else if(x[k] > hi){ x[k] = hi; } } if(mv < .5){ a.forEach((r, k) => { r.lx = x[k]; }); return true; } } return false;
    };
    for(const r of list){
      r.text = this.name(r.part); r.tw = tw(r.text); r.key = r.x; const order = r.y < mid ? [T, B] : [B, T]; if(order[0].a.length > order[1].a.length + 2 && Math.abs(r.y - mid) < (y1 - y0) * .2) order.reverse();
      // a name whose own band is full does not send its line through the whole figure
      const far = b => up && dn && Math.abs(r.y - (b.s < 0 ? y0 : y1)) > (y1 - y0) * .64 && !(this.stage.model.hi[r.part] & 2);
      for(const b of order){ if(!b.n || b.a.length >= max || far(b)) continue; const keep = b.a.slice(); b.a.push(r); if(solve(b)) break; b.a = keep; solve(b); } if(T.a.length >= max && B.a.length >= max) break;
    }
    for(const b of [T, B]){
      const base = b.s < 0 ? y0 - 8 * u : y1 + 8 * u, at = r => base + b.s * (13 + r.row * 24) * u; const swap = (p, q) => { const t = p.key; p.key = q.key; q.key = t; }, stuck = new Set();
      // lines that cross change places; where the names then find no room, everything goes back to where it was
      for(let it = 0; it < 18; it++){ let hit = null; for(let p = 0; p < b.a.length && !hit; p++) for(let q = p + 1; q < b.a.length; q++){ const u = b.a[p], v = b.a[q]; if(cross([[u.lx, base], [u.x, u.y]], [[v.lx, base], [v.x, v.y]]) && !stuck.has(u.part + ' ' + v.part) && !stuck.has(v.part + ' ' + u.part)){ hit = [u, v]; break; } } if(!hit) break; swap(...hit); if(!solve(b)){ swap(...hit); solve(b); stuck.add(hit[0].part + ' ' + hit[1].part); } }
      for(const r of b.a){ r.ly = at(r); this.put(r, `M${r.lx} ${r.ly - b.s * 10 * u}L${r.lx} ${base}`, { left: r.lx - r.tw / 2 }, r.tw + 8, 'm'); }
    }
  }
  put(r, head, pos, max, cls){
    const on = this.stage.model.hi[r.part] & 2, el = document.createElement('button'); el.type = 'button'; el.dataset.p = r.part; el.className = 'lb ' + cls + (on ? ' sel' : ''); el.textContent = r.text; el.style.top = r.ly + 'px'; for(const k in pos) el.style[k] = pos[k] + 'px'; el.style.maxWidth = max + 'px'; this.box.appendChild(el);
    const g = document.createElementNS(NS, 'path'); g.setAttribute('d', `${head}L${r.x} ${r.y}`); if(on) g.setAttribute('class', 'sel'); this.svg.appendChild(g); const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', r.x); c.setAttribute('cy', r.y); c.setAttribute('r', (on ? 4 : 3) * this.k); if(on) c.setAttribute('class', 'sel'); this.svg.appendChild(c);
    this.items.push({ r, head, el, g, c, rest: null });
  }
  // while an animation runs the ends of the lines stay on their parts
  follow(){
    const st = this.stage, m = st.model; if(!st.play || this.hidden || !m || m.id === 'body' || !this.items.length){ return; }
    for(const q of this.items){ if(!q.rest) continue; const i = q.r.part, p = st.project(m.placed(i, q.rest)), seen = (m.fade ? m.fade[i] : 1) * m.al[i] > .1; if(Math.abs(p.x - q.r.x) + Math.abs(p.y - q.r.y) > .3){ this.was = ''; q.r.x = p.x; q.r.y = p.y; q.g.setAttribute('d', `${q.head}L${p.x.toFixed(1)} ${p.y.toFixed(1)}`); q.c.setAttribute('cx', p.x.toFixed(1)); q.c.setAttribute('cy', p.y.toFixed(1)); } if(seen !== q.seen){ this.was = ''; q.seen = seen; const o = seen ? '' : '0'; q.el.style.opacity = o; q.g.style.opacity = o; q.c.style.opacity = o; } }
  }
}
