// Atlas-style labels: names beside the figure (or above and below a wide one), with a leader line to a point that is really visible.
import { midline } from './midline.js';
const NS = 'http://www.w3.org/2000/svg', cross = (a, b) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), [p, q] = a, [r, s] = b; return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0; };
export class Labels {
  constructor(stage, host, { name, onPick, onHover, group = null, weight = null }){   // group(part): a word that several parts share, their areas count together and only the largest has the dot; weight(part): how much it matters here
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
  // longest horizontal run of a part gives an anchor in its widest visible area. All runs of the picture go into one flat list (part, length, middle,
  // twice the row plus one on the cutting plane), which is used again every time: some ten thousand of them, and nothing for the garbage collector
  anchors(side){
    const st = this.stage, W = st.iw, H = st.ih, b = this.whole(), i = st.inset, face = this.face(), step = 2, y0 = Math.max(4, i.t | 0), y1 = H - Math.max(4, i.b | 0), x0 = Math.max(4, (i.l | 0) + side), x1 = W - Math.max(4, (i.r | 0) + side + (this.padR || 0) * .5), slot = this.slot ||= new Uint16Array(65536), L = []; let R = this.runs ||= new Int32Array(1 << 17), k = 0;
    for(let y = y0; y < y1; y += step){
      const row = (H - 1 - y) * W; let cur = -1, start = 0; if(k + W * 4 > R.length){ const q = new Int32Array(R.length * 2 + W * 4); q.set(R); R = this.runs = q; }
      for(let x = x0; x <= x1; x++){
        const id = x < x1 ? (b[row + x] & 65535) - 1 : -2;
        if(id !== cur){ if(cur >= 0){ const n = x - start, mid = start + (n >> 1), v = face ? b[row + mid] : 0, on = face && face(mid, y, (v >>> 16 & 255) << 8 | v >>> 24) ? 1 : 0; let r = slot[cur]; if(!r){ L.push({ part: cur, n: 0, x: 0, y: 0, sy: 0, nf: 0, sf: 0, m: 0, mf: 0, cy: 0, s: -1 }); r = slot[cur] = L.length; } r = L[r - 1]; r.n += n; r.sy += y * n; if(n > r.m) r.m = n; if(on){ r.nf += n; r.sf += y * n; if(n > r.mf) r.mf = n; } R[k++] = cur; R[k++] = n; R[k++] = mid; R[k++] = y * 2 + on; } cur = id; start = x; }
      }
    }
    for(const r of L){ if(r.nf > 20){ r.on = true; r.n = r.nf; r.sy = r.sf; r.m = r.mf; } r.cy = r.sy / r.n; }
    for(let q = 0; q < k; q += 4){ const r = L[slot[R[q]] - 1], on = R[q+3] & 1; if(r.on && !on) continue; const y = R[q+3] >> 1, s = R[q+1] / r.m - Math.abs(y - r.cy) / (H * .5); if(s > r.s){ r.s = s; r.x = R[q+2]; r.y = y; } }
    const best = new Map(); for(const r of L){ slot[r.part] = 0; r.n *= step; best.set(r.part, r); } return best;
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
    const i = st.inset, W = st.cw, H = st.ch, narrow = st.freeW < 560, low = H < 500, colW = narrow ? 74 : 168, L = i.l + 14, R = W - i.r - 14 - (this.padR || 0), cx = (L + R) / 2, top = Math.max(i.t + 8, this.head ? this.head() : 0), bot = H - i.b - 8 - (this.foot ? this.foot() : 0), gap = matchMedia('(pointer: coarse)').matches ? 44 : low ? 28 : 34;
    const ex = this.extent(L, R, top, bot), [bx0, by0, bx1, by1] = ex || [cx, (top + bot) / 2, cx, (top + bot) / 2], g2 = this.g2 ||= document.createElement('canvas').getContext('2d'); g2.font = '500 14px ' + (this.ff ||= getComputedStyle(document.body).fontFamily); const tw = t => g2.measureText(t).width + 9;
    const wide = bx0 - 34 < L + colW && bx1 + 34 > R - colW, up = Math.max(0, Math.min(3, Math.floor((by0 - top - 16) / 25))), dn = Math.max(0, Math.min(3, Math.floor((bot - by1 - 16) / 25))), room = Math.min(bx0 - L, R - bx1), rows = wide && up + dn > 1 && ex && !(room > (narrow ? 74 : 98) && by1 - by0 > 1.25 * (bx1 - bx0)), sel = i => m.hi[i] & 2;
    const best = this.anchors(rows ? 6 : narrow ? 60 : wide ? 100 : 194), byC = new Map(), body = m.id === 'body', skin = body ? m.def.layers.findIndex(l => l.id === 'skin') : -1, note = body ? p => [1, 2.6, 1.5, 1][m.def.concepts[p.c][6] || 3] : () => 1, mid = ex ? Math.max(cx - (R - L) * .2, Math.min(cx + (R - L) * .2, (bx0 + bx1) / 2)) : cx;
    // picked parts are all named, but of many alike (seven bound hormones) one on each side is enough
    const alike = new Map(); for(const r of best.values()) if(r.part < m.N && sel(r.part)){ const c = m.parts[r.part].c; alike.set(c, (alike.get(c) || 0) + 1); }
    for(const r of best.values()){ if(r.part >= m.N) continue; const p = m.parts[r.part], w = r.n * (sel(r.part) ? 1e6 : r.on ? 6 : 1) * (p.lab || 1) * note(p) * (this.weight ? this.weight(r.part) : 1), k = (this.group && this.group(r.part) || p.c) + '|' + (sel(r.part) ? alike.get(p.c) > 2 ? 'x' + (p.s || '') : midline(m.def, r.part) ? 'm' : r.part : ''), q = byC.get(k); if(!q) byC.set(k, { ...r, w, top: w }); else { const sum = q.w + w; if(w > q.top) byC.set(k, { ...r, w: sum, top: w }); else q.w = sum; } }
    let list = [...byC.values()].filter(r => r.n > (narrow ? 90 : 60) || sel(r.part)).sort((a, b) => b.w - a.w); if(body){ const on = list.filter(r => r.on && m.parts[r.part].L !== skin || sel(r.part)); if(on.length > 5) list = on; }
    this.host.classList.toggle('many', list.reduce((n, r) => n + (sel(r.part) ? 1 : 0), 0) > 9); // where everything is picked, a box around every name says nothing
    if(rows) this.rows(list.slice(0, 26), { L, R, up, dn, y0: by0, y1: by1, tw, max: narrow ? 4 : up && dn ? 8 : 12 });
    else {
      const cap = Math.max(2, Math.min(narrow ? 9 : low ? 10 : body ? 10 : this.max, Math.floor((bot - top) / gap))), left = [], right = [];
      for(const r of list){ const s = r.x < mid ? left : right, o = s === left ? right : left; if(s.length < cap) s.push(r); else if(o.length < cap * .6 && Math.abs(r.x - mid) < Math.min(W * .08, (bx1 - bx0) * .14)) o.push(r); if(left.length >= cap && right.length >= cap) break; }
      // keep the columns close to the figure, not at the far screen edge
      const off = narrow ? 30 : 24, lx = Math.max(L + colW, Math.min(cx - 60, bx0 - off)), rx = Math.min(R - colW, Math.max(cx + 60, bx1 + off)), hugL = bx0 - off < L + colW, hugR = bx1 + off > R - colW, knee = narrow || low ? 20 : 38;
      const place = (a, s) => {
        a.sort((p, q) => p.y - q.y); const n = a.length; if(!n) return; const y = a.map(r => r.y);
        for(let it = 0; it < 60; it++){ let mv = 0; for(let k = 1; k < n; k++){ const d = gap - (y[k] - y[k-1]); if(d > 0){ y[k] += d / 2; y[k-1] -= d / 2; mv += d; } } const lo = top + 10, hi = bot - 10; if(y[0] < lo){ y[0] = lo; } if(y[n-1] > hi){ y[n-1] = hi; } if(mv < .5) break; }
        y[0] = Math.round(y[0]); for(let k = 1; k < n; k++) y[k] = Math.max(Math.round(y[k]), y[k-1] + gap); if(y[n-1] > bot - 10){ const d = Math.ceil(y[n-1] - bot + 10); for(let k = 0; k < n; k++) y[k] -= d; }
        a.forEach((r, k) => { r.ly = y[k]; r.text = this.name(r.part); const a0 = L + tw(r.text) + 4, b0 = R - tw(r.text) - 4; r.lx = s < 0 ? (hugL ? a0 : Math.max(lx, a0)) : hugR ? b0 : Math.min(rx, b0); });
        // two lines that cross change places
        const E = r => [r.lx - s * knee, r.ly]; for(let it = 0; it < 40; it++){ let hit = false; for(let p = 0; p < n; p++) for(let q = p + 1; q < n; q++) if(cross([E(a[p]), [a[p].x, a[p].y]], [E(a[q]), [a[q].x, a[q].y]])){ const t = a[p].ly; a[p].ly = a[q].ly; a[q].ly = t; hit = true; } if(!hit) break; }
        for(const r of a) this.put(r, `M${r.lx - s * 0} ${r.ly}L${r.lx - s * Math.min(knee, Math.max(8, Math.abs(r.lx - r.x) - 6))} ${r.ly}`, s < 0 ? { right: W - r.lx + 8 } : { left: r.lx + 8 }, s < 0 ? r.lx - i.l : W - i.r - r.lx, s < 0 ? 'l' : 'r');
      };
      place(left, -1); place(right, 1);
    }
    if(m.id !== 'body') for(const q of this.items){ const p = st.worldAt(q.r.x, q.r.y); q.rest = m.resting(q.r.part, [p.x, p.y, p.z]); }
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`); this.hidden = false; this.host.classList.remove('off');
  }
  // names in one to three lines above and below a figure that fills the width
  rows(list, { L, R, up, dn, y0, y1, tw, max }){
    const mid = (y0 + y1) / 2, band = (n, s) => ({ n, s, a: [] }), T = band(up, -1), B = band(dn, 1), G = 12;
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
      const base = b.s < 0 ? y0 - 8 : y1 + 8, at = r => base + b.s * (13 + r.row * 24); const swap = (p, q) => { const t = p.key; p.key = q.key; q.key = t; }, stuck = new Set();
      // lines that cross change places; where the names then find no room, everything goes back to where it was
      for(let it = 0; it < 18; it++){ let hit = null; for(let p = 0; p < b.a.length && !hit; p++) for(let q = p + 1; q < b.a.length; q++){ const u = b.a[p], v = b.a[q]; if(cross([[u.lx, base], [u.x, u.y]], [[v.lx, base], [v.x, v.y]]) && !stuck.has(u.part + ' ' + v.part) && !stuck.has(v.part + ' ' + u.part)){ hit = [u, v]; break; } } if(!hit) break; swap(...hit); if(!solve(b)){ swap(...hit); solve(b); stuck.add(hit[0].part + ' ' + hit[1].part); } }
      for(const r of b.a){ r.ly = at(r); this.put(r, `M${r.lx} ${r.ly - b.s * 10}L${r.lx} ${base}`, { left: r.lx - r.tw / 2 }, r.tw + 8, 'm'); }
    }
  }
  put(r, head, pos, max, cls){
    const on = this.stage.model.hi[r.part] & 2, el = document.createElement('button'); el.type = 'button'; el.dataset.p = r.part; el.className = 'lb ' + cls + (on ? ' sel' : ''); el.textContent = r.text; el.style.top = r.ly + 'px'; for(const k in pos) el.style[k] = pos[k] + 'px'; el.style.maxWidth = max + 'px'; this.box.appendChild(el);
    const g = document.createElementNS(NS, 'path'); g.setAttribute('d', `${head}L${r.x} ${r.y}`); if(on) g.setAttribute('class', 'sel'); this.svg.appendChild(g); const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', r.x); c.setAttribute('cy', r.y); c.setAttribute('r', on ? 4 : 3); if(on) c.setAttribute('class', 'sel'); this.svg.appendChild(c);
    this.items.push({ r, head, el, g, c, rest: null });
  }
  // while an animation runs the ends of the lines stay on their parts
  follow(){
    const st = this.stage, m = st.model; if(!st.play || this.hidden || !m || m.id === 'body' || !this.items.length){ return; }
    for(const q of this.items){ if(!q.rest) continue; const i = q.r.part, p = st.project(m.placed(i, q.rest)), seen = (m.fade ? m.fade[i] : 1) * m.al[i] > .1; if(Math.abs(p.x - q.r.x) + Math.abs(p.y - q.r.y) > .3){ this.was = ''; q.r.x = p.x; q.r.y = p.y; q.g.setAttribute('d', `${q.head}L${p.x.toFixed(1)} ${p.y.toFixed(1)}`); q.c.setAttribute('cx', p.x.toFixed(1)); q.c.setAttribute('cy', p.y.toFixed(1)); } if(seen !== q.seen){ this.was = ''; q.seen = seen; const o = seen ? '' : '0'; q.el.style.opacity = o; q.g.style.opacity = o; q.c.style.opacity = o; } }
  }
}
