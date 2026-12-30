// Names round a picture that lies flat in the window (a section, one organ taken apart, a scene cut open), and the scale bar under it. names.js does the names of the whole body and of the scenes.
// marks.names(list, box): list = [{ text, x, y, pick, go, on }] in css pixels, box = { x, y, w, h, lo, hi, side, right, row, max } of the picture. A press goes to the address, or calls on(text).
import { $, h, len, clamp } from './dom.js';
import { nameOf } from './data.js';
import { app, L } from './shell.js';
import { Seats } from '../engine/labels.js';

let mine = false;
// 第3腰椎 → 第 3 腰椎
export const airy = t => t.replace(/([\u4e00-\u9fff])(\d)/g, '$1 $2').replace(/(\d)([\u4e00-\u9fff])/g, '$1 $2');
const mix = (a, b, t) => a + (b - a) * t, r1 = v => Math.round(v * 10) / 10;
const AID = /^放大(位置|的位置|约)|^圆框/;   // what only shows that something is drawn larger has no name in the picture
export const marks = {
  clear(){ if(!mine) return; mine = false; $('#lines').replaceChildren(); $('#names').replaceChildren(); marks.rule(0); },
  // returns the texts that found a place
  names(list, b){
    mine = true; list = list.filter(real); if(![b.x, b.y, b.w, b.h].every(Number.isFinite)) list = [];   // nothing that is not a number may reach a line
    const u = L.u, up = L.ph ? 32 : 40 * u; let side = b.side || !b.row && (L.ph ? b.w <= 210 : b.w / b.h < 1.12); if(L.ph){ const room = b.right ? L.W - 16 - b.x - b.w - 12 : side ? Math.min(b.x, L.W - b.x - b.w) - 28 : 999; const fit = list.filter(n => n.text.length * 14 <= room && (n.pick || n.text.length < 7)); if(!fit.length && !b.side && !b.right) side = false; list = (fit.length || side ? fit : list.filter(n => n.text.length * 14 < L.W - 40).sort((a, c) => a.text.length - c.text.length).slice(0, 2)).slice(0, b.max || 5); b = { lo: 16, hi: L.W - 16, ...b }; }
    const lo = b.lo ?? 12, hi = b.hi ?? L.W - 12, host = $('#names'), M = list.map(n => ({ n, x: n.x, y: n.y, e: h('button', { class: 'tap' + (n.pick ? ' pick' : ''), 'aria-pressed': n.on ? String(!!n.pick) : null, 'data-go': n.go ?? null, onclick: n.on ? () => n.on(n.text) : null }, n.text) })); host.replaceChildren(...M.map(m => m.e)); for(const m of M) m.w = m.e.offsetWidth;   // all are written first, then measured
    if(side && !b.side && !L.ph && b.w){ const room = Math.min(b.x - lo, hi - b.x - b.w) - 14 * u; if(M.filter(m => m.w > room).length > 1) side = false; }   // long names that would lie on the picture stand above and below it
    if(side){   // tall things carry their names at the sides
      const per = b.per || 7, all = [...M].sort((a, c) => a.x - c.x), mid = b.x + b.w / 2, half = b.right ? 0 : clamp(all.filter(q => q.x < mid - 6).length + Math.floor(all.filter(q => Math.abs(q.x - mid) <= 6).length / 2), all.length - per, per), out = L.ph ? 12 : 34 * u, gap = 44 * u;
      [all.slice(0, half), all.slice(half)].forEach((R, right) => { R.sort((a, c) => a.y - c.y); for(const q of R) q.l = q.y; for(let k = 0; k < 60; k++) for(let i = 1; i < R.length; i++){ const d = R[i-1].l + gap - R[i].l; if(d > 0){ R[i-1].l -= d / 2; R[i].l += d / 2; } } const push = R.length && b.y1 ? Math.max(0, R.at(-1).l - b.y1) : 0, pull = R.length && b.y0 ? Math.max(0, b.y0 - R[0].l) : 0;
        for(const q of R){ q.l += pull - push; q.lx = right ? Math.min(b.x + b.w + out, hi - q.w) : Math.max(lo, b.x - out - q.w); q.ly = q.l - 10 * u; const e = right ? q.lx - 7 * u : q.lx + q.w + 7 * u, f = right ? Math.min(e - 2, b.x + b.w) : Math.max(e + 2, b.x); q.d = Math.abs(q.l - q.y) < 1 ? `M${r1(e)} ${r1(q.y)}H${r1(q.x)}` : `M${r1(e)} ${r1(q.l)}H${r1(mix(e, f, .4))}L${r1(q.x)} ${r1(q.y)}`; } });
    } else {   // wide ones above and below: every split is tried, the one with the straightest and shortest lines wins
      const pad = q => Math.max(8, 22 - q.w / 2), gap = (p, q) => L.ph ? Math.max(20, Math.ceil(pad(p) + pad(q))) : 44 * u, row = R => { R.sort((a, c) => a.x - c.x); for(const q of R) q.l = q.x - q.w / 2; for(let k = 0; k < 60; k++){ for(let i = 1; i < R.length; i++){ const d = R[i-1].l + R[i-1].w + gap(R[i-1], R[i]) - R[i].l; if(d > .1){ R[i-1].l -= d / 2; R[i].l += d / 2; } } if(R.length){ R[0].l = Math.max(R[0].l, lo); R.at(-1).l = Math.min(R.at(-1).l, hi - R.at(-1).w); } } let bad = 0; for(let i = 0; i < R.length; i++){ const q = R[i]; if(q.l < lo - 1 || q.l + q.w > hi + 1) bad += 900; if(i && R[i-1].l + R[i-1].w + gap(R[i-1], q) - q.l > 1) bad += 900; bad += Math.max(0, Math.abs(q.x - q.l - q.w / 2) - q.w / 2 + 6) * 5; } return bad; };
      // where the names of a row have no room side by side (a tablet held upright), the least of them stays away: list comes with the largest first
      let best = 0; const tight = R => R.some((q, i) => i && q.l - R[i-1].l - R[i-1].w < 8);
      for(;;){ let cost = 1e9; for(let s = 0; s < 1 << M.length; s++){ const T = M.filter((_, i) => s >> i & 1), B = M.filter((_, i) => !(s >> i & 1)); let c = Math.abs(T.length - B.length) * 8; for(const q of T) c += (q.y - b.y) * 1.1; for(const q of B) c += (b.y + b.h - q.y) * 1.1; for(const R of [T, B]) for(const p of R) for(const q of M) if(p !== q && Math.abs(p.x - q.x) < 12 && (R === T ? q.y < p.y : q.y > p.y)) c += 160; if(c < cost) c += row(T) + row(B); if(c < cost){ cost = c; best = s; } }
        const crowd = [true, false].some(top => { const R = M.filter((_, i) => !!(best >> i & 1) === top); row(R); return tight(R); }), q = crowd && M.length > 1 && M.findLast(m => !m.n.pick); if(!q) break; M.splice(M.indexOf(q), 1); q.e.remove(); }
      for(const top of [true, false]){ const R = M.filter((_, i) => !!(best >> i & 1) === top); row(R); const Y = top ? Math.max(b.y - up, b.top || -99) : Math.min(b.y + b.h + up - 20 * u, b.foot || 9999); for(const q of R){ const c = clamp(q.x, q.l + 6, q.l + q.w - 6), y = top ? Y + 24 * u : Y - 4 * u; q.lx = q.l; q.ly = Y; q.d = Math.abs(c - q.x) < 1 ? `M${r1(q.x)} ${r1(y)}V${r1(q.y)}` : `M${r1(c)} ${r1(y)}V${r1(top ? y + 8 : y - 8)}L${r1(q.x)} ${r1(q.y)}`; } }
    }
    $('#lines').replaceChildren(...M.map(q => h('path', { d: q.d })), ...M.map(q => dot(q.x, q.y, q.n.pick))); for(const q of M) q.e.style.transform = `translate(${Math.round(q.lx)}px, ${Math.round(q.ly)}px)`; return new Set(M.map(q => q.n.text));
  },
  // What is seen in the picture as it stands, the largest first: { c: concept, part, text, x, y } at the middle of the largest disc that fits into what is seen of it: of a ring or a net the mean of its points lies
  // beside it, and the nearest of them is a stray crumb. Taken from the picture of the numbers, so only at rest. Where no disc of 5 px fits it gets no name.
  // own: concepts that come first however small they are
  seen(most = 12, own){
    const st = app.stage, D = app.view.def; if(!st.idValid || !st.iw) return []; const all = seats.lay(st, app.view.m, names4(D)), has = a => own && own.includes(a.c); all.sort((a, c) => has(c) - has(a) || c.n - a.n); const top = (all.find(a => !has(a)) || { n: 0 }).n;
    return seats.place(all.filter(a => has(a) || a.n > top * .035 && !AID.test(nameOf(D, a.c))).slice(0, most + 8), { most, has }).map(q => ({ ...q, text: airy(nameOf(D, q.c)) }));
  },
  // how far the figure reaches in the window, from the same picture
  box(step = 3){ const st = app.stage, W = st.iw, H = st.ih, b = st.idBuf, k = st.cw / W; if(!st.idValid) return null; let x0 = W, y0 = H, x1 = -1, y1 = -1; for(let y = 0; y < H; y += step) for(let x = 0; x < W; x += step){ const o = ((H - 1 - y) * W + x) * 4; if(b[o] | b[o+1]){ if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; } } return x1 < 0 ? null : { x: x0 * k, y: y0 * k, w: (x1 - x0) * k, h: (y1 - y0) * k }; },
  // words without a line that stand beside what they name: { text, x, y, end (the word ends there), mid }, a: how strong
  plain(list, a = 1){ mine = true; const host = $('#names'), l = list.filter(Boolean); $('#lines').replaceChildren(); if(host.children.length !== l.length || l.some((q, i) => host.children[i].textContent !== q.text)) host.replaceChildren(...l.map(q => q.go ? h('button', { class: 'tap', data: { go: q.go } }, q.text) : h('span', null, q.text))), [...host.children].forEach(e => { e.style.opacity = 0; }); l.forEach((q, i) => { const e = host.children[i], w = e.offsetWidth, x = q.x - (q.end ? w : q.mid ? w / 2 : 0); e.style.opacity = a; e.style.transform = `translate(${r1(L.ph ? clamp(x, 12, L.W - w - 12) : x)}px, ${r1(q.y)}px)`; }); },
  // more points without a name (the same places on the photograph)
  dots(list){ mine = true; $('#lines').append(...list.filter(real).map(q => dot(q.x, q.y, q.pick))); },
  // the bar is the longest of 1, 2, 5 · 10ⁿ under most pixels; ppm: css pixels to the metre; 0 takes it away
  rule(ppm, x, y, most = 130 * L.u){ const e = $('#rule'); if(!(ppm > 0 && ppm < 1e12 && Number.isFinite(x + y))) ppm = 0; e.classList.toggle('on', !!ppm); if(!ppm) return; let v = 10 ** Math.floor(Math.log10(most / ppm)); v *= [5, 2, 1].find(k => k * v * ppm <= most); e.replaceChildren(len(v, 1), h('i')); e.style.width = v * ppm + 'px'; e.style.transform = `translate(${r1(x - v * ppm / 2)}px, ${Math.round(y - 28 * L.u)}px)`; e.dataset.m = v; },
};
const seats = new Seats();
const names4 = D => { let N = names4.memo.get(D); if(!N){ N = new Int32Array(65536).fill(-1); D.parts.forEach((p, i) => { N[i+1] = p.c; }); names4.memo = new WeakMap([[D, N]]); } return N; }; names4.memo = new WeakMap();   // number in the picture -> concept
const real = q => Number.isFinite(q.x) && Number.isFinite(q.y);
const dot = (x, y, pick) => h('circle', { cx: r1(x), cy: r1(y), r: pick ? 5 : 4, class: pick ? 'pick' : null });
