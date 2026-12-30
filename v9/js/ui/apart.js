// 拆开. Six systems stand side by side (stage.row: one model, drawn once for each); one organ or a scene is spread over the window with its names. One system by itself opens where it stands: open.js.
// One spring says how far everything is apart; the slider sets where it goes. The camera stands still meanwhile: it is reckoned for the widest state, so nothing changes its size under the hand.
import { $, h, fill, pic, clamp, calm } from './dom.js';
import { db, ORGANS, ROUNDS, roundOf, byName, count, slug, standing } from './data.js';
import { app, shell, L, Spring, move } from './shell.js';
import { route } from './route.js';
import { bar } from './bar.js';
import { shots, HOME, axes } from './shots.js';
import { marks } from './marks.js';
import { husk } from './husk.js';
import { ways as open_, last } from './open.js';
import { Shots } from '../engine/shots.js';
import { MID, FAR, TAN } from '../engine/camera.js';

// the group of the body, or the single structures, an organ is made of
const REGION = { hand: /^hand/, foot: /^foot/ };
export function organParts(id){
  const d = db.body, P = d.parts, zh = ORGANS.find(o => o[0] === id)[1], g = d.groups.findIndex(x => x[2] === zh && d.layers[x[0]].id !== 'attach'), inG = q => { while(q >= 0){ if(q === g) return true; q = d.groups[q][1]; } return false; }, solid = i => !['attach', 'skin', 'fascia'].includes(d.layers[P[i].L].id); let r = [];
  if(id === 'heart') r = P.map((p, i) => i).filter(i => d.layers[P[i].L].id === 'heart'); else if(REGION[id]) r = P.map((p, i) => i).filter(i => d.layers[P[i].L].id === 'bone' && REGION[id].test(P[i].r || '') && P[i].s === 'r'); else if(g >= 0) r = P.map((p, i) => i).filter(i => (inG(P[i].G) || id === 'skull' && d.concepts[P[i].c][2] === 'Mandible') && solid(i) && !/窦/.test(d.concepts[P[i].c][1]));   // the 22 bones of the skull: without the hollows in them, with the lower jaw
  if(!r.length) r = P.map((p, i) => i).filter(i => solid(i) && (d.concepts[P[i].c][1] || '').includes(zh)); return r;
}
const mix = (a, b, t) => a + (b - a) * t, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; let E = null; const eng = () => E ||= new Shots(app.stage);

// ---- the widest state in its room ---------------------------------------------------------------------------------------
// The camera from which the parts, as they stand now, fill the zone; with it the place of their outline in the window
function room(list, dir, z){
  const m = app.view.m, late = list.filter(i => !m.ready[i]), P = app.view.def.parts, body = app.view.body, b = m.bounds(list, false), look = body ? MID : b.center, A = eng().axes(dir, look, 1), n = Math.hypot(...dir), d = dir.map(v => v / n), lens = L.H / 2 / TAN, most = clamp(60000 / list.length, 16, 900) | 0; let D = body ? FAR : b.radius * 8, q, foc = lens;
  for(let k = 0; k < (body ? 1 : 4); k++){ const put = (x, y) => { if(x < q[0]) q[0] = x; if(x > q[2]) q[2] = x; if(y < q[1]) q[1] = y; if(y > q[3]) q[3] = y; }, B = { ...A, e: d.map((v, i) => look[i] + v * D) }; q = [1e9, 1e9, -1e9, -1e9]; eng().walk(m, list, dir, most, put, B); for(const i of late) for(let n = 0; n < 8; n++) put(...eng().seen([0, 1, 2].map(j => P[i].ce[j] + m.offT[i*3+j] + (n >> j & 1 ? .4 : -.4) * P[i].sz[j]), dir, B)); q = [(q[0] - 310), (q[1] - 650), (q[2] - 310), (q[3] - 650)].map(v => v / 650 * TAN); foc = Math.min((z.x1 - z.x0) / (q[2] - q[0]), (z.y1 - z.y0) / (q[3] - q[1])); if(!body){ D *= lens / foc; if(Math.abs(foc / lens - 1) < .004) break; foc = lens; } }
  const w = (q[2] - q[0]) * foc, e = (q[3] - q[1]) * foc, x = (z.x0 + z.x1 - w) / 2, y = (z.y0 + z.y1 - e) / 2; return { shot: { p: [...look], at: [x - q[0] * foc, y - q[1] * foc], ppm: foc / D, dir }, far: D, box: { x, y, w, h: e } };
}

// ---- one thing opens ---------------------------------------------------------------------------------------------------------
const out = new Spring(0, 60, .9); let on = null, listening = false;   // the page that is open
function pose(p, v){ const m = app.view.m; app.view.explode(p.by, v * p.max, true); m.off.set(m.offT); m.moving = m.dirty = true; if(p.cols) cols(); if(p.floor === false) app.stage.floorAt = false; app.stage.invalidate(); }
function open(p, now){ if(now){ out.set(p.k); pose(p, out.v); return names(); } out.to(p.k); move('apart', dt => { if(on !== p) return false; const go = out.step(dt); pose(p, out.v); if(p.link && out.v < .93) marks.clear(); return go; }); }
// parts that arrive while the page stands: the picture is reckoned anew, once
let wait = 0; const came = why => { if(why !== 'loaded' || !on || on.scene !== 'body') return; clearTimeout(wait); wait = setTimeout(() => { if(on && shell.now === on) on.stage(app.stage, app.view, 'now'); }, 120); };
// Every page that opens the model: by radial | region | system, max: what 1 means, ways: { part: [x, y, z] } instead of the directions of the data, dir, zone, all() of what is seen, floor
function spread(o){
  let k = 1, was = null, wide = 0; const p = { tool: 'apart', lay: 'full', scene: 'body', options: true, column: null, words: null, up: 'apart', max: 1, by: 'radial', live: o.title.replace(/<wbr>/g, ''), slider: { a: '合拢', b: '拆开', v: k, on(v){ p.slider.v = p.k = k = v; calm() ? open(p, true) : open(p); } }, k, ...o,
    stage(S, v, how){
      const m = v.m, P = v.def.parts, first = on !== p, still = how === 'now'; on = p; if(!listening){ listening = true; v.on(came); S.on('settled', names); S.on('move', () => { if(on && on.link && !S.eye.on) marks.clear(); if(on && on.cols) cols(); }); }
      p.set(v, S); if(p.ways && first){ const w = [...p.ways()].map(([i, e]) => { const w = P[i].ex; P[i].ex = e; return [i, w]; }); was ||= w; } if(first){ if(!still || !out.v) out.set(0); }
      const at = out.v; v.explode(p.by, p.max, true); const r = room(p.all(v), typeof p.dir === 'function' ? p.dir() : p.dir || HOME, p.zone()); p.box = r.box; pose(p, at); shots.go(r.shot, how); const C = S.controls; wide = C.maxDistance; if(r.far) C.maxDistance = Math.max(wide, r.far * 1.3); open(p, still); },
    leave(next){ on = null; marks.clear(); const v = app.view, m = v.m, P = v.def.parts; app.stage.floorAt = undefined; if(wide) app.stage.controls.maxDistance = wide; wide = 0; if(was) for(const [i, w] of was) P[i].ex = w; was = null; v.explode('radial', 0, true); v.s.ctx = true; v.s.solo = null; out.set(0); $('#organs').classList.remove('on'); app.stage.invalidate(); if(o.leave) o.leave(next); } };
  return p;
}
// what stands still and is open gets its names
function names(){ const p = on; if(p && p.cols && shell.now === p) return cols(); if(!p || !p.link || out.v < .93 || shell.now !== p || app.stage.eye.on || !p.box) return; const n = L.ph ? 5 : L.low ? 9 : 12, b = p.box; marks.names(marks.seen(n).map(q => ({ ...q, go: p.link(q.c) })), { ...b, lo: L.ph ? 10 : 40, hi: L.ph ? L.W - 10 : L.low ? L.right - 12 : L.W - 40, row: L.ph, side: L.low, per: L.low ? 5 : 7, y0: L.low ? 78 : 0, y1: L.low ? p.zone().y1 - 2 : 0, top: !L.ph && !L.low && L.W < 1181 ? 125 : 0 }); }   // top: in a narrow window the slider stands over the picture, its lower edge at 121

// 按图层: every row has its name under it, or over it where two would touch
function cols(){
  const v = app.view, D = v.def, m = v.m, S = app.stage, c = clamp((out.v - .7) / .3, 0, 1), B = new Map(); if(!c || D.id === 'body') return marks.clear();
  D.parts.forEach((p, i) => { if(m.alT[i] < .02) return; const b = B.get(p.L) || B.set(p.L, [1e9, 1e9, -1e9, -1e9]).get(p.L); for(let n = 0; n < 8; n++){ const q = S.project([0, 1, 2].map(j => p.ce[j] + m.off[i*3+j] + (n >> j & 1 ? .4 : -.4) * p.sz[j])); if(q.x < b[0]) b[0] = q.x; if(q.x > b[2]) b[2] = q.x; if(q.y < b[1]) b[1] = q.y; if(q.y > b[3]) b[3] = q.y; } });
  let end = -99; marks.plain([...B].sort((a, b) => a[1][0] - b[1][0]).map(([l, b]) => { const zh = D.layers[l].zh, text = !L.ph ? zh : PER() < 3 ? zh.replace(/（.*|：.*/, '') : zh.replace(/（.*|：.*/, '').replace(/、.*/, '等'), x = (b[0] + b[2]) / 2, w = (text.length * 14 + 14) * L.u, under = L.ph || x - w / 2 > end; if(under) end = x + w / 2; return { text, x, y: under ? b[3] + 14 * L.u : b[1] - 32 * L.u, mid: true }; }), c);
}
// ---- one organ --------------------------------------------------------------------------------------------------------------
// What has a scene of its own with more in it is opened there. The others step away from their own middle: to the right, upwards and towards the reader, so many times as far as they are from it
const OWN = { heart: 'heart', brain: 'brain', liver: 'liver', kidney: 'kidney' }, WAYS = { skull: [2.15, 1.35, 1.1], hand: [.9, .55, .3], foot: [.8, 1, .4], spine: [0, .55, 0] }, FROM = { foot: [-1, .42, .3], hand: [-.1, .05, 1] };
const COLS = [/^(Atlas|Axis|Vertebra C)/, /^Vertebra T/, /./];   // the spine in three pieces beside each other, or it would be a thread: neck, chest, loins
const SKULL = { 蝶骨: [0, 0, -.02], 犁骨: [0, -.045, 0], 筛骨: [0, .05, 0], 枕骨: [-.13, -.05, 0], 额骨: [0, .03, 0] };   // these would stand before one another
function ways(id, list, dir){
  const P = db.body.parts, C = db.body.concepts, K = WAYS[id], { r, u, d } = axes(dir), c = [0, 1, 2].map(q => list.reduce((a, i) => a + P[i].ce[q], 0) / list.length), M = new Map(), col = i => COLS.findIndex(x => x.test(C[P[i].c][0])), mid = COLS.map((x, k) => { const l = list.filter(i => col(i) === k).map(i => P[i].ce[1]); return (Math.min(...l) + Math.max(...l)) / 2; });
  for(const i of list){ const e = P[i].ce.map((v, q) => v - c[q]), n = [dot(e, r), dot(e, u), dot(e, d)], zh = C[P[i].c][1]; let x; if(id === 'skull'){ x = [e[0] * K[0] + (Math.abs(e[0]) < .004 ? 0 : Math.sign(e[0]) * .012), (e[1] - .012) * K[1], e[2] * K[2]]; const t = SKULL[zh]; if(t) x = x.map((v, q) => v + t[q]); if(zh === '顶骨' && e[0] > 0){ x[0] += .05; x[1] -= .02; } } else if(id === 'spine'){ const k = col(i), y = (P[i].ce[1] - mid[k]) * K[1] + c[1] - mid[k]; x = [0, 1, 2].map(q => r[q] * (k - 1) * .19 + u[q] * y); } else x = [0, 1, 2].map(q => r[q] * n[0] * K[0] + u[q] * n[1] * K[1] + d[q] * n[2] * K[2]); M.set(i, x); }
  if(id === 'skull') for(const i of teeth()){ const low = /下/.test(C[P[i].c][1]), j = list.find(k => { const z = C[P[k].c][1]; return low ? z === '下颌骨' : z === '上颌骨' && P[k].ce[0] > 0 === P[i].ce[0] > 0; }); if(j !== undefined) M.set(i, M.get(j)); } return M;   // the teeth go with their jaw
}
const teeth = () => { const d = db.body; return d.parts.map((p, i) => i).filter(i => /牙$/.test(d.concepts[d.parts[i].c][1]) && d.layers[d.parts[i].L].id === 'bone'); };
const zone = row => () => L.ph ? { x0: 6, x1: L.W - 6, y0: 150, y1: L.H - (row ? 312 : 236) } : L.low ? { x0: 240, x1: 500, y0: 88, y1: L.H - (row ? 136 : 88) } : { x0: 60, x1: L.W - 60, y0: 158 * L.u, y1: L.H - (row ? 250 : 146) * L.u };
function organ(id){
  const o = ORGANS.find(x => x[0] === id); if(!o) return null; const s = OWN[id] && db.byId.get(OWN[id]); let p;
  if(s) p = whole(s.id, id === 'brain' ? o[1] : s.zh.replace(/的?内部$/, ''), zone(true)); else { const list = organParts(id), all = id === 'skull' ? [...list, ...teeth()] : list, dir = FROM[id] || HOME; if(!list.length) return null; p = spread({ title: `${o[1]}，<wbr>拆成 ${list.length} 件`, dir, all: () => all, zone: zone(true), floor: false, ways: () => ways(id, list, dir), link: c => 'part/' + slug(c), set(v, S){ v.round('muscle'); S.porcelain({ bright: true }); S.float(true); v.bare(all, []); v.s.solo = new Set(all); v.s.ctx = false; v.hold(null); }, leave(){ app.stage.float(false); } }); }
  const st = p.stage; p.key = 'apart organ ' + id; p.options = true; p.up = 'apart'; p.stage = (S, v, how) => { row(id); st(S, v, how); }; return p;
}
// a scene, spread over the window
export function whole(id, zh, z = zone(false)){ const s = db.byId.get(id), sees = v => v.m.shown(.05); return spread({ key: `apart ${id}`, scene: id, options: false, up: id, title: `${zh || s.zh}，<wbr>拆成 ${s.parts} 件`, dir: () => app.view.def.cam && app.view.def.cam.dir || HOME, all: sees, zone: z, link: c => `${id}/part/${slug(c, app.view.def)}`, set(v){ v.hold(null); } }); }
// 按图层: its layers one beside the other
export function beside(id){ const s = db.byId.get(id), p = whole(id); Object.assign(p, { key: `apart ${id} layers`, by: 'system', title: `${s.zh}，<wbr>一层一层排开`, link: null, cols: true, dir: [0, .06, 1] }); if(L.ph) Object.assign(p, { zone: () => ({ x0: 28, x1: L.W - 28, y0: 116, y1: L.H - 182 }), by: 'radial', max: 1, ways: () => pairs(p.dir) }); return p; }
// on a standing phone the layers lie two by two (a low one: three by three): in one row they would be specks
const PER = () => L.H < 760 ? 3 : 2;
function pairs(dir){
  const D = app.view.def, m = app.view.m, { r, u } = axes(dir), B = new Map(), M = new Map(); D.parts.forEach((p, i) => { if(m.alT[i] < .02) return; const b = B.get(p.L) || B.set(p.L, [1e9, 1e9, -1e9, -1e9]).get(p.L), x = dot(p.ce, r), y = dot(p.ce, u), a = r.reduce((s, v, j) => s + Math.abs(v) * p.sz[j] / 2, 0), c = u.reduce((s, v, j) => s + Math.abs(v) * p.sz[j] / 2, 0); b[0] = Math.min(b[0], x - a); b[1] = Math.min(b[1], y - c); b[2] = Math.max(b[2], x + a); b[3] = Math.max(b[3], y + c); });
  const l = [...B], w = Math.max(...l.map(([, b]) => b[2] - b[0])) * 1.12, at = new Map(); let y = 0; const n = PER(); for(let i = 0; i < l.length; i += n){ const R = l.slice(i, i + n), h = Math.max(...R.map(([, b]) => b[3] - b[1])); R.forEach(([k, b], j) => at.set(k, [(j - (R.length - 1) / 2) * w - (b[0] + b[2]) / 2, -y - h / 2 - (b[1] + b[3]) / 2])); y += h + w * .4; }
  D.parts.forEach((p, i) => { const q = at.get(p.L); if(q) M.set(i, r.map((v, j) => v * q[0] + u[j] * q[1])); }); return M;
}

function row(at){ const e = $('#organs'), had = e.classList.contains('on') && e.children.length; if(had) for(const b of e.children) b.setAttribute('aria-pressed', String(b.dataset.go === 'apart/organ/' + at)); else fill(e, ORGANS.map(([id, zh]) => h('button', { 'aria-pressed': String(id === at), data: { go: 'apart/organ/' + id } }, pic('o-' + id), zh))); e.classList.add('on'); const b = e.querySelector('[aria-pressed=true]'); if(b && e.scrollWidth > e.clientWidth) e.scrollTo({ left: b.offsetLeft - L.W / 2 + 32, behavior: had && !calm() ? 'smooth' : 'instant' }); }

// ---- six systems ---------------------------------------------------------------------------------------------------
// They come out from behind the one the reader has just seen, each on its own spring, and go back behind it. The lens is a longer one meanwhile, so that all six are seen from the same side
const SIX = ROUNDS.slice(1), LONG = FAR * TAN / Math.tan(4 * Math.PI / 180), six = { on: false, figs: null, v: SIX.map((r, i) => new Spring(0, 52 - 3 * i, .86)), wait: 0, p: null, to: null };
function cast(v){   // for every figure a number for every part: 1 there, 2 as pale shell, 3 there in the colour of the fascia. What the reader has taken off is missing here, too
  const d = db.body, P = d.parts, out = husk(P), ids = l => new Set((l || []).flatMap(n => { const c = byName(n, d); return c < 0 ? [] : v.m.byConcept[c]; }));
  six.base ||= SIX.map(r => { const has = new Set(r.on), pale = new Set(r.shell || []), also = ids(r.also), less = ids(r.less), sheath = r.id === 'fascia'; return Uint8Array.from(P, (p, i) => { const l = d.layers[p.L].id, seen = l === 'fascia' || !out || out.has(i); return less.has(i) ? 0 : also.has(i) || has.has(l) ? sheath ? seen ? 3 : 0 : 1 : pale.has(l) && seen ? 2 : 0; }); });   // of a shell, and of the body under its fascia, only what shows from outside: the rest is four fifths of the weight
  six.figs = six.base.map(b => { const on = b.slice(); for(const i of v.s.cut) on[i] = 0; return { on, x: 0, y: 0, z: 0 }; });
}
// where the feet of the six stand, and how large they are (px to a unit of the design)
function places(){
  const { W, H, ph, low } = L, rows = ph ? 2 : 1, per = 6 / rows, m = ph ? 8 : W < 1181 ? 20 : 36, cell = Math.min((W - 2 * m) / per, 250 * L.u), top = ph ? 104 : low ? 96 : 140 * L.u, foot = ph ? 56 : low ? 50 : 74 * L.u, end = H - (ph ? L.grown ? 184 : 136 : low ? 72 : 92 * L.u), t = (end - top) / rows - foot, s = Math.min(t / 1125, cell * (ph ? 1 : .94) / 397);
  return { s, mid: top + (rows * (t + foot) - foot) / 2 + 1125 * s / 2, at: SIX.map((r, i) => [W / 2 + (i % per - (per - 1) / 2) * cell - 12 * s, top + (i / per | 0) * (t + foot) + (t + 1125 * s) / 2]) };
}
function lay(){
  const b = app.stage.project(six.p), P = six.at, up = L.ph ? 4 : 12 * L.u; six.figs.forEach((f, i) => { const t = six.v[i].v, [X, Y] = P[i], e = six.feet.children[i], c = clamp((t - .72) / .28, 0, 1); f.x = mix(b.x, X, t); f.y = mix(b.y, Y, t); e.style.opacity = c; e.style.visibility = c > .5 ? 'visible' : c ? '' : 'hidden'; e.style.transform = `translate(${(f.x - e.offsetWidth / 2).toFixed(1)}px, ${(f.y + up).toFixed(1)}px)`; }); app.stage.invalidate();
}
function glide(){ move('six', dt => { if(!six.on) return false; six.wait += dt; let go = false; six.v.forEach((s, i) => { if(six.to || six.wait > .06 + .04 * i) go = s.step(dt) || go; else go = true; }); lay(); if(six.to && Math.max(...six.v.map(s => s.v)) < .012){ end(); return false; } return go || app.stage.eye.on; }); }
function end(){ if(!six.on) return; six.on = false; six.to = null; six.feet.style.display = 'none'; app.stage.row(null); const m = app.body; if(m && app.view.m === m) m.land(); app.stage.invalidate(); }
const front = id => six.figs.forEach((f, i) => { f.z = SIX[i].id === id || id === 'skin' && i === 1 ? 1 : i * .16; });   // on their way they pass before one another, not through one another
function system(){
  const p = { tool: 'apart', lay: 'full', side: 'six', six: true, scene: 'body', options: true, fixed: true, column: null, words: null, up: '', key: 'apart', title: '揭开皮肤，<wbr>里面还有六层', live: '揭开皮肤，里面还有六层', slider: { a: '合拢', b: '拆开', v: 1, on(v){ p.slider.v = v; six.v.forEach(s => calm() ? s.set(v) : s.to(v)); six.wait = 9; glide(); } },
    over: hit => SIX[hit.fig] && SIX[hit.fig].zh, pick(hit){ if(hit && SIX[hit.fig]) route.go('layer/' + SIX[hit.fig].id); return true; },
    stage(S, v, how){
      const first = !six.on || six.to, now = how === 'now'; if(!six.feet){ six.feet = h('div', { id: 'feet', role: 'group', 'aria-label': '六层' }, SIX.map(r => h('button', { class: 'foot', data: { go: 'layer/' + r.id } }, r.zh, h('small', null, `${count.ofRound(r.id)} 件`)))); $('#lines').before(six.feet); }
      if(first){ cast(v); v.round(v.s.round); S.porcelain(); v.hold(null); front(v.s.round); six.v.forEach(s => { if(!six.to) s.set(0); s.to(p.slider.v); }); six.wait = six.to ? 9 : 0; six.on = true; six.to = null; six.feet.style.display = ''; S.row(six.figs); }
      const P = places(), o = eng().shot({ x: 314, y: 1236, s: P.s, ax: L.axis, ay: P.mid }, HOME); o.dist = LONG; o.at = [L.W / 2, P.mid]; six.p = o.p; six.at = P.at; shots.go(o, how); if(now) six.v.forEach(s => s.set(p.slider.v)); glide();
    },
    leave(next){ const m = /^(?:layer\/(\w+))?$/.exec(next.address || ''); if(calm() || !m || next.scene !== 'body') { end(); if(next.scene === 'body') app.view.m.turned = true; return; } six.to = next; six.feet.style.display = 'none'; front(m[1] || app.view.s.round); six.v.forEach(s => s.to(0)); glide(); } };
  return p;
}
shell.on('show', p => { if(six.on && six.to && p !== six.to && p.key !== 'apart') end(); });
shell.on('options', () => { if(six.on && !six.to && L.ph) shell.now.stage(app.stage, app.view, 'move'); });

// the system the reader has seen last; one block of the body belongs to one that has blocks of the body
export const present = b => { const s = app.view && app.view.body && app.view.s, r = s && roundOf(s.round), id = r && r.id !== 'own' ? r.id : 'muscle'; return b && standing(id, 'region', b).split('/').length < 4 ? 'muscle' : id; };
// #apart/region, #apart/region/<block> and #apart/far were pages of their own once: they lead to the system seen last, standing open
route.on('apart', ([by = '', id]) => by === 'organ' ? organ(id || 'heart') : by === 'region' || by === 'far' ? standing(present(id), by, id) : system());
bar.options('apart', () => {
  const p = shell.now, [a = '', b] = route.here().args; if(p.scene && p.scene !== 'body') return p.word === 'apart' ? body(a, b) : [['散开', ''], ['按图层', '/layers']].map(([text, k]) => ({ text, go: p.scene + '/apart' + k, on: (b || '') === k.slice(1) })); return p.sys ? body() : body(a, b);
}, id => { if(id) return id + '/apart'; const p = shell.now, k = p.sys || p.word === 'part' && p.column && p.column.kind === 'layers' && p.column.at || (/^layer\/(\w+)/.exec(route.here().state.kept || '') || [])[1]; if(k && k !== 'own' && roundOf(k)) return standing(k, last(k)); if(p.word !== 'group') return 'apart'; const b = $('#text .main[data-go^="apart/"]'); if(b) return b.dataset.go; history.replaceState({ ...history.state, spread: true }, ''); return route.here().address; });   // a group that is held is taken apart itself
// a tool acts on what the page shows: here on the system that stands on it, or on the one seen last; then the two ways to something else
const body = (a, b) => [...open_(shell.now.sys ? shell.now : { sys: present() }), ...[['六个系统', ''], [a === 'organ' && b && b !== 'heart' ? ORGANS.find(o => o[0] === b)[1] : '一个器官', 'organ', 'organ/' + (b && a === 'organ' ? b : 'heart')]].map(([text, k, go]) => ({ text, go: 'apart' + (k ? '/' + (go || k) : ''), on: shell.now.word === 'apart' && a === k, group: 'else' }))];
