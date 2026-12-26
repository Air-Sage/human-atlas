// Names beside the picture, never on it. A page gives single ones as points: () => [{ text, at: [x, y, z], cls: 'red' | 'blue' | '' }]: a dot at the place, a hair line, the name at the right edge; names.all(on) lets the engine name what is seen (#names, scenes).
// Here, too: how long a part is that stands outside.
import { Labels } from '../engine/labels.js';
import { $, h, len } from './dom.js';
import { nameOf } from './data.js';
import { app, shell, L } from './shell.js';
import { hand, called1 } from './hand.js';

let labels = null;
// From as far as the whole body the parts of one muscle go by its name (三角肌肩峰部 → 三角肌); from nearer each has its own
const nearer = () => app.stage.eye.foc / app.stage.camera.position.distanceTo(app.stage.controls.target) > L.H * .85, short = i => { const v = app.view, n = nameOf(v.def, v.def.parts[i].c); if(!v.body || nearer()) return n; const m = n.match(/^(.{1,7}?肌)[^肌]*(部|头|腹|束)$/); return m ? m[1] : n; };
export const names = {
  start(){
    // portraits of single parts for lists and neighbours: fetched when the first one is asked for
    let P = null; app.portrait = (list, dir, px = 96, m = app.body) => (P ||= import('../engine/portrait.js').then(x => new x.Portrait(app.stage)).catch(e => { P = null; throw e; })).then(p => p.make(list, dir, px, m));
    const st = app.stage, host = h('div', { class: 'auto' }); $('#stage').append(host); labels = app.labels = new Labels(st, host, { u: () => L.u, name: i => short(i), group: i => app.view.body && short(i), weight: i => { const v = app.view; return v.body && v.s.round === 'muscle' && v.def.layers[v.def.parts[i].L].id === 'muscle' ? 2.5 : 1; }, onPick: i => { const v = app.view; import('./data.js').then(d => app.route.go(v.body ? 'part/' + d.slug(v.def.parts[i].c) : `${v.def.id}/part/${d.slug(v.def.parts[i].c, v.def)}`)); }, onHover: i => app.view.hover(i < 0 ? [] : app.view.mates(i)) }); labels.on = false; labels.head = () => L.ph ? $('#ask').getBoundingClientRect().bottom + 8 : 0; labels.foot = () => L.ph && app.view.def && !app.view.body ? 88 : 0;   // on phones the row of steps stands over the lower part of a scene
    st.on('drawn', measure); st.on('settled', beneath); shell.on('show', p => { names.all(!!p.names); }); shell.on('shown', () => measure());
  },
  all(on){ if(!labels || labels.on === on) return; labels.on = on; on ? app.stage.invalidate() : labels.clear(); },
};
// the measuring line of a part outside: left of a tall one, under a wide one, on a phone over it. Away while the part or the camera is on its way.
// Its ends are those of the outline in the picture, so the points of the part itself are asked, not its box
let was = '', at = '', box4 = null;
function outline(f, list){
  const st = app.stage, m = app.view.m, M = st.camera.matrixWorldInverse.elements, Q = st.camera.projectionMatrix.elements, c = f.c, D = [f.x.v, f.y.v, f.z.v], k = f.k.v, W = st.cw / 2, H = st.ch / 2; let a = 1e9, b = 1e9, e = -1e9, g = -1e9;
  for(const i of list){ const q = m.partGeometry(i); if(!q) continue; const j = i * 3, x0 = m.off[j] - D[0], y0 = m.off[j+1] - D[1], z0 = m.off[j+2] - D[2], n = Math.max(1, Math.floor(q.vn / 4000)) * 3, P = q.pos; for(let o = q.v0 * 3, E = o + q.vn * 3; o < E; o += n){ const x = c[0] + D[0] + (P[o] + x0 - c[0]) * k, y = c[1] + D[1] + (P[o+1] + y0 - c[1]) * k, z = c[2] + D[2] + (P[o+2] + z0 - c[2]) * k, X = M[0] * x + M[4] * y + M[8] * z + M[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13], Z = M[2] * x + M[6] * y + M[10] * z + M[14], w = -Z, u = ((Q[0] * X + Q[8] * Z) / w + 1) * W, v = (1 - (Q[5] * Y + Q[9] * Z) / w) * H; if(u < a) a = u; if(u > e) e = u; if(v < b) b = v; if(v > g) g = v; } }
  return e > a ? [a, b, e, g] : null;
}
// What comes to light where a muscle has been taken away: the picture of the numbers is asked at the places of its own points. One name, or two where both take a good share.
let low = null, lowKey = '';
function beneath(){
  const p = shell.now, v = app.view, m = v.m, st = app.stage, f = p && p.word === 'out' && !p.many && !L.ph && v.body && hand.out.get(p.list[0]); if(low && (!f || low.of !== p.list[0])) low = null, lowKey = ''; if(p && p.word === 'out') at = '', measure(); if(!f || f.home || f.held || st.eye.on || !st.idValid || m.def.layers[m.parts[p.list[0]].L].id !== 'muscle'){ low = null; lowKey = ''; return; }
  const key = p.list.join() + [...st.camera.matrixWorldInverse.elements].map(x => x.toFixed(3)).join() + st.eye.x + L.W; if(key === lowKey) return; lowKey = key; low = null; const M = new Map(), mine = new Set(p.list), e = st.camera.position; let all = 0;
  for(const i of p.list){ const q = m.partGeometry(i); if(!q) continue; const n = Math.max(1, Math.floor(q.vn * p.list.length / 500)) * 3; for(let o = q.v0 * 3, E = o + q.vn * 3; o < E; o += n){ const a = [q.pos[o], q.pos[o+1], q.pos[o+2]], s = st.project(a), h = st.pick(s.x, s.y, 0); all++; if(!h || mine.has(h.part) || m.al[h.part] < .99 || h.point.distanceTo(e) < Math.hypot(a[0] - e.x, a[1] - e.y, a[2] - e.z) - .012) continue; const c = m.parts[h.part].c, r = M.get(c) || M.set(c, []).get(c); r.push([s.x, s.y, h.point.toArray()]); } }
  const T = [...M].sort((x, y) => y[1].length - x[1].length).filter(x => x[1].length > all * .16).slice(0, 2); if(!T.length) return; if(T[1] && T[1][1].length < T[0][1].length * .7) T.pop(); const P = T[0][1], cx = P.reduce((s, x) => s + x[0], 0) / P.length, cy = P.reduce((s, x) => s + x[1], 0) / P.length; P.sort((x, y) => Math.hypot(x[0] - cx, x[1] - cy) - Math.hypot(y[0] - cx, y[1] - cy)); low = { of: p.list[0], at: P[0][2], text: '底下是' + T.map(x => nameOf(m.def, x[0])).join('和') }; at = ''; measure();
}
function points(list){
  const st = app.stage, svg = $('#lines'), host = $('#names'), u = L.u, X = L.ph ? L.W - 56 : L.right - Math.max(72, ...list.map(n => Math.min(9, n.text.length) * 14 + 18)) * u, q = list.map(n => ({ ...n, ...st.project(n.at) })).filter(n => n.x > 8 && n.x < X - 30 && n.y > (L.low ? 24 : 60 * u) && n.y < (L.ph ? L.cl - 30 : L.H - 110 * u)).sort((a, b) => a.y - b.y); let y = -99; for(const n of q){ n.Y = Math.max(n.y, y + 28 * u); y = n.Y; n.ring = n.ring && !q.some(o => o !== n && o.ring && q.indexOf(o) < q.indexOf(n) && Math.hypot(o.x - n.x, o.y - n.y) < 34); } const now = 'points' + (st.idValid ? 'v' : '') + q.map(n => [n.text, n.x.toFixed(1), n.Y.toFixed(1)]).join(); if(now === at) return; at = was = now;
  svg.replaceChildren(...q.flatMap(n => [h('path', { d: `M${n.x + (n.ring ? 22 : 0)} ${n.y}${n.Y - n.y > 1 ? `L${X - 40} ${n.Y}` : ''}H${X - 8}` }), n.ring ? h('circle', { cx: n.x, cy: n.y, r: 22, class: 'ring' }) : h('circle', { cx: n.x, cy: n.y, r: 5, class: n.cls || null })])); host.replaceChildren(...q.map(n => { const e = h('span', { class: n.dim ? 'dim' : null }, n.text); e.style.transform = `translate(${X}px, ${Math.round(n.Y - 10 * u)}px)`; return e; }));
  // over the body it needs a ground of its own; the pale skin round an organ is not in the picture of the numbers, so on small windows every name has one as soon as the body is larger than the window
  const near = L.W < 1181 && nearer(); [...host.children].forEach((e, i) => { const y = q[i].Y, w = e.offsetWidth; if(near || st.idValid && [4, w / 2, w - 4].some(d => st.pick(X + d, y, 2))) e.classList.add('chip'); const c = e.classList.contains('chip'); if(c || L.ph) e.style.transform = `translate(${Math.min(X - (c ? 10 : 0), (L.ph ? L.W : L.right) - 8 - e.offsetWidth)}px, ${Math.round(y - 10 * u)}px)`; });
}
// several parts outside: each has its name on the side away from the body, where there is room for it (spec 8.8)
function several(p){
  const st = app.stage, svg = $('#lines'), host = $('#names'), all = p.lists.map(l => hand.out.get(l[0])).filter(f => f && !f.home), key = [...st.camera.matrixWorldInverse.elements, ...st.camera.projectionMatrix.elements, ...all.flatMap(f => [f.x.v, f.y.v, f.z.v]), L.W, L.H].map(x => x.toFixed(4)).join(); if(key === at) return; at = was = key; svg.replaceChildren(); host.replaceChildren(); const used = [];
  for(const f of all){ const b = outline(f, f.list); if(!b) continue; const e = h('span', null, called1(f.list)); host.append(e); const w = e.offsetWidth, left = (b[0] + b[2]) / 2 < L.axis, x = left ? b[0] - 14 * L.u - w : b[2] + 14 * L.u, y = Math.round((b[1] + b[3]) / 2 - 10 * L.u); if(x < L.left + 12 || x + w > L.right - 12 || y < (x > L.right - 340 * L.u ? 60 * L.u : 12) || used.some(u => Math.abs(u[1] - y) < 22 * L.u && x < u[0] + u[2] + 8 && u[0] < x + w + 8)){ e.remove(); continue; } used.push([x, y, w]); e.style.transform = `translate(${Math.round(x)}px, ${y}px)`; }
}
function measure(){
  if(shell.now && shell.now.many && !L.ph && app.view.body && hand.out.size && !(app.stage.eye && app.stage.eye.on) && ![...hand.out.values()].some(f => f.held || Math.abs(f.x.s) + Math.abs(f.y.s) + Math.abs(f.z.s) > .05)) return several(shell.now);
  const p = shell.now, svg = $('#lines'), host = $('#names'), v = app.view, st = app.stage, f = p && p.word === 'out' && !p.many && hand.out.get(p.list[0]), clear = () => { if(was){ was = at = ''; svg.replaceChildren(); host.replaceChildren(); } }, P = p && p.points && v.body && !(st.eye && st.eye.on) && p.points(); if(L.feet - L.head < 200) return clear(); if(P && P.length) return points(P); if(!f || !v.body || f.home || f.held || st.eye && st.eye.on || Math.abs(f.x.s) + Math.abs(f.y.s) + Math.abs(f.z.s) > .12) return clear();
  if(low && low.of !== p.list[0]) low = null, lowKey = ''; const spot = st.idValid; const now = (spot ? 'v' : '') + [...st.camera.matrixWorldInverse.elements, ...st.camera.projectionMatrix.elements, f.x.v, f.y.v, f.z.v, f.k.v, L.W].map(x => x.toFixed(4)).join() + (low ? low.text : ''); if(now === at) return; at = now; box4 = outline(f, p.list); if(!box4 || !box4.every(Number.isFinite)) return clear();
  const u = L.u, [a, b, e, g] = box4, w = e - a, t = g - b, long = Math.max(...v.m.bounds(p.list).size) * v.def.unit, tall = t > w * 1.2, text = '约 ' + (long >= .1 ? `${Math.round(long * 100)} 厘米` : len(long)), el = h('span', { class: L.W < 1181 ? 'dim chip' : 'dim' }, text); host.replaceChildren(el); const tw = el.offsetWidth; let d, x, y;
  if(tall){ const X = Math.round(a - 16) + .5; d = `M${X - 4} ${b}h8M${X} ${b}V${g}M${X - 4} ${g}h8`; if(L.ph){ x = Math.max(12, X - 4); y = Math.max(16, b - 28); if(y < 64 && x + tw > L.W - 168){ x = X - 10 - tw < 12 ? X + 10 : X - 10 - tw; y = Math.max(68, (b + g) / 2 - 10); } }   /* not under the round buttons */ else if(X - 12 * u - tw > L.left + 16){ x = X - 12 * u - tw; y = (b + g) / 2 - 10 * u; } else { x = X - 4; y = Math.max(L.low && x > 180 ? 10 : 84 * u, b - 30 * u); } }
  else { const Y = Math.round(L.ph ? b - 16 : g + 18) + .5; d = `M${a} ${Y - 4}v8M${a} ${Y}H${e}M${e} ${Y - 4}v8`; x = Math.max(12, (a + e - tw) / 2); y = L.ph ? Math.max(12, Y - 38) : Y + 10; }
  if(spot && st.pick(x + tw / 2, y + 10 * u, 2)) el.className = 'dim chip';   // over the body it needs a ground of its own
  was = d + text; svg.replaceChildren(h('path', { d })); el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; if(!low) return;
  const o = st.project(low.at), s = h('span', null, low.text), Y = Math.round(o.y) + .5; host.append(s); if(spot && [2, s.offsetWidth / 2].some(d => st.pick(L.right - 14 - s.offsetWidth + d, o.y, 2))) s.className = 'chip'; const X = L.right - 14 - s.offsetWidth; if(X < o.x + 40) return s.remove(); s.style.transform = `translate(${Math.round(X)}px, ${Math.round(o.y - 10 * u)}px)`; svg.append(h('path', { d: `M${o.x} ${Y}H${X - 8}` }), h('circle', { cx: o.x, cy: Y, r: 5 }));
}
