// What the hand does with the picture: it turns the figure, points at a part, picks it, holds its name still, and carries a held part out of the body and home again.
// A part that stands outside stands in the address (#out/…), so the browser's keys bring it back, too. The camera's own turning, wheel and two fingers are the engine's (stage.js, OrbitControls).
// hand.pull(list), hand.home(list), hand.out (key -> { list }), hand.on('pick' | 'pull' | 'home' | 'ground', f)
import * as THREE from 'three';
import { $, h, clamp, coarse, calm } from './dom.js';
import { db, nameOf, slug, bySlug, byName, below, children, roundOf, roundFor, WHOLE, wholeOf, wholeId, wholeAt, drawn } from './data.js';
import { app, shell, L, Spring, move } from './shell.js';
import { route } from './route.js';
import { bar } from './bar.js';
import { words, act } from './words.js';
import { shots, facing, extent, HOME, BACK, SOLE } from './shots.js';

const ls = {}, V3 = THREE.Vector3, F = new Map(), say = (k, a) => { for(const f of ls[k] || []) f(a); };

// ---- which parts an address means ---------------------------------------------------------------------------------------------
// The right side stands in the address without a letter: in the home picture it is the one that is nearer. The fields where muscles are attached are never meant
const M = () => app.body, layerOf = i => M().def.layers[M().def.parts[i].L].id;
export function partsOf(c, side = 'r'){ const P = M().def.parts, all = (app.view.body ? app.view.m : M()).byConcept[c].filter(i => layerOf(i) !== 'attach'), pair = all.some(i => P[i].s === 'l') && all.some(i => P[i].s === 'r'); return side === 'b' || !pair ? all : all.filter(i => !P[i].s || P[i].s === side); }
export const paired = c => { const P = M().def.parts, all = partsOf(c, 'b'); return all.some(i => P[i].s === 'l') && all.some(i => P[i].s === 'r'); };
export const token = list => { const w = wholeId(list); if(w) return w; const p = M().def.parts[list[0]]; return slug(p.c) + (p.s === 'l' && paired(p.c) ? (list.some(i => M().def.parts[i].s === 'r') ? '~b' : '~l') : ''); };
export const called1 = list => { const w = wholeId(list), d = M().def; return w ? WHOLE[w].zh : nameOf(d, d.parts[list[0]].c); };
const parse = t => { const [s, side = 'r'] = t.split('~'), c = bySlug(s); if(WHOLE[s]) return wholeOf(s); return c < 0 ? [] : partsOf(c, side); }, address = list => 'part/' + token(list).replace('~', '/');
// does this round layer show the part as something solid
const shows = (round, list) => { const r = roundOf(round); return !!r && r.on.includes(layerOf(list[0])); };
const pale = new Set(['bone', 'ligament', 'bursa', 'cns', 'pns', 'lymph', 'fascia', 'skin']);

// where a muscle is attached: its fields on the bones, on the same side
export const marksOf = list => { const P = M().def.parts, q = P[list[0]], s = new Set(list.map(i => P[i].s)); return M().byConcept[q.c].filter(i => layerOf(i) === 'attach' && (!P[i].s || s.has(P[i].s))); };

// where it begins and ends, as places to point at: the outermost of its fields on the bones. Where one end has no field (股直肌 ends in the tendon that four share), the far tip of a long part is that end
const tips = new Map();
function tip(i, from){
  const k = i + '/' + from.map(v => v.toFixed(2)); if(tips.has(k)) return tips.get(k); const m = M(), z = [0, 1, 2].map(k => m.def.parts[i].sz[k]).sort((a, b) => b - a), g = m.partGeometry(i); if(!g) return null; let r = null;
  if(z[0] > 2 * z[1]){ const P = g.pos, d = v => Math.hypot(P[v*3] - from[0], P[v*3+1] - from[1], P[v*3+2] - from[2]); let far = 0, n = 0; for(let v = g.v0; v < g.v0 + g.vn; v++) far = Math.max(far, d(v)); r = [0, 0, 0]; for(let v = g.v0; v < g.v0 + g.vn; v++) if(d(v) > far - .012){ n++; for(let q = 0; q < 3; q++) r[q] += P[v*3+q]; } r = r.map(v => v / n); }
  tips.set(k, r); return r;
}
const ends = list => { const m = M(), P = m.def.parts, b = m.bounds(list).center, far = i => Math.hypot(...[0, 1, 2].map(k => m.ce[i*3+k] - b[k])), A = marksOf(list.slice(0, 1)), end = o => { const i = A.filter(i => (P[i].role === 'o') === o).sort((a, b) => far(b) - far(a))[0]; return i === undefined ? null : [m.ce[i*3], m.ce[i*3+1], m.ce[i*3+2]]; };
  let o = end(true), i = end(false); if(o && !i) i = tip(list[0], o); else if(i && !o) o = tip(list[0], i); return [o && { text: '起点', cls: 'red', at: o }, i && { text: '止点', cls: 'blue', at: i }].filter(Boolean); };

// ---- the picture of a held part: everything else porcelain, and what lies over it taken away as soon as less than eight tenths of it are seen -----
const seen = new Map(), MANY = 6, SMALL = .035, SIDE = { l: [1, .055, .3], r: [-1, .055, .3] }; let twins = [], glass = null;   // SMALL: a part shorter than this (metres) fills a window that shows a few centimetres of the body: there no hole is seen, however much goes, and its neighbours say more than glass
// a whole and its pieces (the liver and its segments) have one and the same surface: of the two only the held one is drawn
const twin = list => { const P = M().def.parts, c = new Set(list.map(i => P[i].c)), r = []; for(const [q, w] of twins) if(c.has(q) !== c.has(w)) r.push(...M().byConcept[c.has(q) ? w : q]); return r; };
// What lies under the foot is seen from below among the bones alone: from no other side does one see more of it than its edge
const soles = list => { const p = M().def.parts[list[0]]; return p.ce[1] + p.sz[1] / 2 < .12 && layerOf(list[0]) !== 'bone' && layerOf(list[0]) !== 'skin' && /plantar/i.test(M().def.concepts[p.c][2]); };
// What stands round a deep part as glass: the brain round what lies in it, the heart round its valves, else the bones
const brain = () => M().inBrain ||= M().def.parts.map((p, i) => i).filter(i => layerOf(i) === 'cns' && M().def.parts[i].r === 'head'), gland = list => layerOf(list[0]) === 'endocrine' && M().def.parts[list[0]].r === 'head';
const around = list => { const l = layerOf(list[0]); return l === 'cns' && M().def.parts[list[0]].r === 'head' || gland(list) ? 'cns' : l === 'heart' ? 'heart' : 'bone'; };
// view.js knows glass only for bones. For the brain and the heart the amounts are set here, every time after it has set its own
const veiled = why => { const v = app.view; if(why !== 'view' || !glass) return; if(!v.body || v.s.win !== glass.win) return void (glass = null); for(const i of glass.list) if(!v.s.cut.has(i) && !(v.s.solo)) v.m.setAlpha(i, layerOf(i) === 'bone' ? .3 : glass.a); };
export function hold(list, o){
  const all = list; list = drawn(list); const v = app.view, st = app.stage, m = v.m; if(!o.bones && !o.solid && !o.dir && !v.s.glass && !v.s.solo && soles(list)){ v.round('bone'); v.s.round = o.round; st.porcelain({ layer: 'bone', bright: true }); st.float(true); const on = new Set([...list, ...shots.foot(m.parts[list[0]].s)]); v.bare(list, m.parts.map((p, i) => i).filter(i => !on.has(i))); v.hold(list); return { dir: SOLE, off: [], clear: 'sole' }; }
  v.round(o.bones ? 'bone' : o.round); if(o.bones){ st.porcelain({ layer: 'bone' }); v.bare(list, [], marksOf(list)); v.hold(list); return { dir: o.dir || HOME, off: [] }; } st.porcelain({ layer: o.round, pale: pale.has(layerOf(list[0])) });
  const k = [list.join(), o.round, (o.dir || []).map(x => x.toFixed(1)), v.s.cut.size, v.s.glass ? 1 : 0].join('|'); let r = seen.get(k); const tw = [...new Set([...twin(list), ...all.filter(i => !list.includes(i))])]; for(const i of tw) m.alT[i] = 0;
  if(gland(list)){ v.s.also = new Set([...v.s.also, ...brain()]); v.bare(list, tw); }   // a gland of the brain is looked at in the brain: among the organs alone it would hang in the air before the forehead
  // from where: the front, unless from behind or from its own side clearly less lies over it
  if(!r){ const P = m.parts, b = m.bounds(list); for(const i of list) m.alT[i] = Math.max(m.alT[i], .51); const from = d => { const off = st.covers(list, b, d, 1.5, { enough: .8 }); return { dir: d, off, bad: off.length + (off.seen < .4 ? 20 : 0) }; }, size = Math.max(...list.flatMap(i => P[i].sz)); r = from(o.dir || HOME); if(!o.dir && r.bad > 2){ const q = from(BACK); if(q.bad < r.bad - 1) r = q; if(r.bad > MANY){ const s = P[list[0]].s, q = from(SIDE[s === 'l' ? 'l' : 'r']); if(q.bad < r.bad - 3) r = q; } } r.deep = r.bad > (size < SMALL ? 19 : MANY); if(m.done) seen.set(k, r); }
  if(r.deep && !o.solid && !o.covered && !v.s.glass && !v.s.solo){   // so much would have to go that a hole would be left: it stays, as glass
    const w = around(list), mine = new Set([...list, ...tw]), l = layerOf(list[0]); v.bare(list, [...tw, ...(w === 'bone' ? [] : m.byLayer[m.def.layers.findIndex(q => q.id === 'bone')])], null, l === 'cns' || l === 'pns' || l === 'lymph' ? .55 : pale.has(l) ? .85 : .6); glass = w === 'bone' ? null : { win: v.s.win, a: .5, list: (w === 'cns' ? brain() : m.parts.map((p, i) => i).filter(i => layerOf(i) === 'heart' || layerOf(i) === 'bone' && m.parts[i].r === 'trunk')).filter(i => !mine.has(i)) }; veiled('view'); v.hold(list); return { dir: r.dir, off: [], clear: 'deep' }; }
  v.bare(list, [...(o.covered || v.s.glass || v.s.solo ? [] : r.off), ...tw]); v.hold(list); return r;
}

// ---- parts outside the body -----------------------------------------------------------------------------------------------------
// One entry for everything that is away from its place or on its way: three springs for where it is, one for its size, two for its tilt. The hand sets them, letting go frees them
function away(list){
  let f = F.get(list[0]); if(f && f.list.length !== list.length) f.c = M().bounds(list).center.map((v, k) => v - M().drag[list[0]*3+k]); if(!f){ const c = M().bounds(list).center, i = list[0] * 3, D = M().drag, s = v => new Spring(v, 150, .7); f = { list, c, x: s(D[i]), y: s(D[i+1]), z: s(D[i+2]), k: new Spring(1, 150, .8), a: new Spring(0, 120, .5), b: new Spring(0, 120, .5), held: false, home: false }; F.set(list[0], f); } f.list = list; return f;
}
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), R = new V3(), U = new V3(), B = new V3(), T = new V3();
function put(f){
  const m = M(), D = [f.x.v, f.y.v, f.z.v], s = f.k.v; app.stage.camera.matrixWorld.extractBasis(R, U, B);
  // on its way it flies an arc towards the reader: past the hand that hangs there and not through it
  if(f.way && !f.held){ const t = 1 - Math.hypot(D[0] - f.x.t, D[1] - f.y.t, D[2] - f.z.t) / f.way; if(t > 0 && t < 1){ const e = Math.min(.2, f.way * .6) * Math.sin(Math.PI * Math.sqrt(t)); D[0] += B.x * e; D[1] += B.y * e; D[2] += B.z * e; } }
  q1.setFromAxisAngle(U, f.a.v).multiply(q2.setFromAxisAngle(R, f.b.v)); const q = [q1.x, q1.y, q1.z, q1.w];
  for(const i of f.list) for(let k = 0; k < 3; k++) m.drag[i*3+k] = D[k]; m.targets(); for(const i of f.list){ const j = i * 3; for(let k = 0; k < 3; k++) m.off[j+k] = m.offT[j+k]; T.set(m.ce[j] - f.c[0], m.ce[j+1] - f.c[1], m.ce[j+2] - f.c[2]); const x = T.x, y = T.y, z = T.z; T.multiplyScalar(s).applyQuaternion(q1); m.setPose(i, q, s, [T.x - x, T.y - y, T.z - z]); }
  m.dirty = true; app.stage.invalidate();
}
function run(){
  move('hand', dt => { let live = false; for(const [key, f] of F){ let on = f.held; for(const s of [f.k, f.a, f.b]) on = s.step(dt) || on; if(!f.held) for(const s of [f.x, f.y, f.z]) on = s.step(dt) || on; const near = !on || !f.held && Math.hypot(f.x.v - f.x.t, f.y.v - f.y.t, f.z.v - f.z.t) < 2e-4 && Math.abs(f.k.v - f.k.t) < 1e-3 && Math.abs(f.x.s) + Math.abs(f.y.s) + Math.abs(f.z.s) < 2e-3; if(near && !f.held) for(const s of [f.x, f.y, f.z, f.k, f.a, f.b]) s.set(s.t); put(f); if(near && f.home && !f.held){ F.delete(key); bed(); } else live = live || !near; } return live; });
}
// the engine draws the empty place and the shadow of what stands outside
const bed = () => { const p = shell.now, l = [...F.values()].flatMap(f => f.list), cut = !l.length && p && p.word === 'part' && app.view.body && app.view.s.cut, none = cut && p.list.every(i => cut.has(i)); app.stage.homeOf(none ? p.list : l, { all: !!(p && p.many), away: none }); };
function send(list, d, how){ const f = away(list); f.home = !d; d ||= [0, 0, 0]; f.held = false; const big = f.home || L.ph ? 1 : 1.08; f.k.to(big); f.a.to(0); f.b.to(0); [f.x, f.y, f.z].forEach((s, i) => how === 'now' || calm() ? s.set(d[i]) : s.to(d[i])); f.way = Math.hypot(f.x.v - d[0], f.y.v - d[1], f.z.v - d[2]); if(how === 'now' || calm()){ f.k.set(big); f.a.set(0); f.b.set(0); put(f); if(f.home) F.delete(list[0]); } else run(); bed(); }

// a layer has arrived: what it brings may lie over the held part, and only now are its true outlines known. The camera takes the better place, unless a hand has moved the figure
const fresh = () => { const p = shell.now; if(!p || !p.lay0 || !app.view.body) return; const r = p.lay0(); if(p.word === 'part' && shots.mine) r.clear === 'sole' ? shots.sole(p.list, 'move') : shots.part(p.eye || p.list, 'move', r.dir); else if(p.word === 'out' && !p.many && shots.mine && !hand.held()) p.stage(app.stage, app.view, 'move'); };

export const hand = {
  out: F, held: () => [...F.values()].some(f => f.held), on(k, f){ (ls[k] ||= []).push(f); return hand; },
  // out of the body: the address says so, the page moves it
  pull(list, at, o = {}){ const now = shell.now.word === 'out' ? shell.now.lists.filter(l => l[0] !== list[0]) : [], ats = { ...(route.here().state.at || {}) }; if(at) ats[token(list)] = at; say('pull', list); return route.go('out/' + [...now, list].map(token).join(','), { state: { at: at || o.many ? ats : now.length ? ats : {}, layer: app.view.s.round, ...(at ? { dir: facing() } : {}) } }); },
  home(list, how){ send(list, null, how); say('home', list); },
  // everything that stands outside and is not in the list flies home
  only(lists, how){ const keep = new Set(lists.map(l => l[0])); for(const f of [...F.values()]) if(!keep.has(f.list[0]) && !f.home) send(f.list, null, how); },
  near(){ const s = shots.last; if(s) shots.go({ ...s, ppm: Math.min(s.ppm * 1.8, 60000) }, 'move'); },
  start(){ bind(); app.view.on(why => { veiled(why); (why === 'loaded' || why === 'light') && fresh(); (why === 'take' || why === 'undo') && bed(); }); },
};
shell.on('shown', p => { if(p.scene === 'body' && p.word !== 'out') hand.only([], app.stage.model && p.now ? 'now' : 'move'); if(app.stage && app.stage.model && app.view && app.view.m) bed(); }).on('model', m => { if(m.def.id !== 'body') for(const f of [...F.values()]) send(f.list, null, 'now'); });

// ---- the pages of a part --------------------------------------------------------------------------------------------------------
const joints = i => { const mo = M().motion, d = M().def, l = layerOf(i), n = d.concepts[d.parts[i].c][0], J = mo && mo.joints && mo.joints().find(x => l === 'muscle' ? x.mus.some(m => m[0].test(n)) : l === 'bone' && x.own && x.own.test(n)); return J ? { id: J.id, zh: J.zh, own: l === 'bone' } : null; };
let near = null; import('./beside.js').then(x => { near = x.beside; twins = x.PIECES; const p = shell.now; if(p && p.lay0){ p.lay0(); shell.words(p.words()); } }, () => {});
function part([s, side = 'r'], st = {}, out){
  const W = WHOLE[s], c = bySlug(s); if(c < 0 && !W) return null; const list = W ? wholeOf(s) : partsOf(c, side); if(!list.length) return null; const lay = layerOf(list[0]), round = st.layer && shows(st.layer, list) ? st.layer : roundFor(lay), pair = !W && paired(c), sd = pair ? side : '';
  const p = { tool: 'whole', lay: 'words', scene: 'body', column: { kind: 'layers', at: round }, up: out ? address(list) : round === 'muscle' ? '' : 'layer/' + round, key: 'part ' + s + sd, whole: !!W, list, lists: [list], eye: sd === 'b' ? partsOf(c) : list,   // eye: what the camera looks at; both sides are looked at from where the one was, the figure stays
    gone: 0, behind: false, clear: '',
    points: () => st.bones && !out ? ends(list) : null,
    words: () => words.part(s, { side: sd, pair, out, list, gone: p.gone, behind: p.behind, clear: p.clear, near: W && W.by ? W.by.map(n => byName(n)).filter(q => q >= 0) : near && near(c), joint: joints(list[0]), ends: marksOf(list).length > 0, bones: !!st.bones }),
    lay0(){ const r = hold(list, { round, dir: st.dir || (WHOLE[s] && WHOLE[s].front ? HOME : undefined), covered: st.covered, bones: st.bones && !out, solid: st.solid || out }); const n = app.view.s.glass || app.view.s.solo || st.covered ? 0 : r.off.length; const back = !st.dir && r.dir === BACK; if(n !== p.gone || back !== p.behind || (r.clear || '') !== p.clear){ p.gone = n; p.behind = back; p.clear = r.clear || ''; shell.words(p.words()); } return r; },
    stage(S, v, how){ const { dir } = p.lay0(); if(p.clear === 'sole') return shots.sole(list, how); if(!out) return shots.part(p.eye, how, dir); hand.only([list], how); const at = (st.at || {})[token(list)], o = shots.pulled(drawn(list), dir); at ? shots.part(list, how, dir) : shots.go(o, how); send(list, at || o.d, how); } };
  return p;
}
route.on('part', (a, st) => part(a, st)).on('out', ([t = ''], st) => {
  const lists = t.split(',').map(parse).filter(l => l.length); if(!lists.length) return null; if(lists.length === 1){ const [s, side] = t.split(',')[0].split('~'); return part([s, side || 'r'], st, true); } const all = lists.flat(), round = st.layer && roundOf(st.layer) ? st.layer : roundFor(layerOf(all[0]));
  return { tool: 'whole', lay: 'words', scene: 'body', column: { kind: 'layers', at: round }, up: '', key: 'outs', lists, many: true, words: () => words.outs(lists.map(l => ({ id: token(l), zh: called1(l), go: address(l), face: l })), all.length, lists.reduce((n, l) => n + (/~b$/.test(token(l)) ? 2 : 1), 0)),
    stage(S, v, how){ v.round(round); S.porcelain({ layer: round }); { const on = lists.flatMap(drawn), s = new Set(on); v.bare(on, all.filter(i => !s.has(i))); } v.hold(null); hand.only(lists, how); const d = st.dir || HOME, x = [d[2], 0, -d[0]], l = Math.hypot(...x), y0 = L.head + 20; shots.home(d, how);
      // Those that no hand has placed stand in two rows beside the body, near their own height, none over another: the narrow ones first and on their own side, what no longer fits there on the other
      const row = { 1: [], [-1]: [] }, m = M(), D = m.drag, k = (L.feet - L.head) / 1.729, tall = s => row[s].reduce((n, r) => n + r.h + .05, 0); for(const r of lists.filter(q => !(st.at || {})[token(q)]).map(q => { const b = m.bounds(q), i = q[0] * 3, c = b.center.map((v, n) => v - D[i+n]); return { q, c, w: b.size[0], h: b.size[1], u: (c[0] * x[0] + c[2] * x[2]) / l }; }).sort((a, b) => a.w - b.w)){ const s = r.u < 0 ? -1 : 1, full = tall(s) + r.h > 1.72; row[full && tall(-s) < tall(s) ? -s : s].push(r); }
      for(const s of [-1, 1]){ const R = row[s].sort((a, b) => b.c[1] - a.c[1]), n = R.length, gap = Math.min(.05, (1.74 - R.reduce((a, r) => a + r.h, 0)) / Math.max(1, n - 1)), at = R.map(r => r.c[1]);   // pushed down and pushed up, both with room for all: what lies in the middle of the two has it, too
        const down = Y => { let top = 1.74; R.forEach((r, i) => { Y[i] = Math.min(Y[i], top - r.h / 2); top = Y[i] - r.h / 2 - gap; }); return Y; }, up = Y => { let low = 0; for(let i = n - 1; i >= 0; i--){ Y[i] = Math.max(Y[i], low + R[i].h / 2); low = Y[i] + R[i].h / 2 + gap; } return Y; }, A = up(down([...at])), B = down(up([...at])); R.forEach((r, i) => { const far = s * Math.min(.42 + r.w / 2, ((L.ph ? L.W : L.right) - L.axis - 40) / k) - r.u; send(r.q, [x[0] / l * far, (A[i] + B[i]) / 2 - r.c[1], x[2] / l * far], how); }); }
      for(const q of lists){ const at = (st.at || {})[token(q)]; if(at) send(q, at, how); } } };
});
// what a deed is done to: the parts of the page. A group is taken away or looked at as a whole, but not pulled out
const held = () => shell.now.list || (shell.now.word === 'out' ? shell.now.lists.flat() : app.view.s.sel), called = l => shell.now.word === 'group' ? $('#text h1').textContent : shell.now.word === 'out' && shell.now.many ? `${shell.now.lists.length} 件` : called1(l), same = (o = {}) => { Object.assign(route.here().state, o); history.replaceState({ ...history.state, ...o }, ''); return route.again(); };
Object.assign(act, {
  pull(){ const l = held(); if(!l.length || !shell.now.list) return; if(l.some(i => app.view.s.cut.has(i))) app.view.back(l); hand.pull(l); shell.live(`${called1(l)}已拉出来。`); },
  home(){ if(shell.now.many) return act.homeall(); const l = held(), n = called(l); if(l.some(i => app.view.s.cut.has(i))){ app.view.back(l); route.again(); } if(shell.now.word === 'out') homeOne(l); shell.live(`${n}已放回去。`); },
  gone(){ const l = held(), v = app.view; if(!l.length || shell.now.many) return; const n = called(l); if(l.every(i => v.s.cut.has(i))){ v.back(l); route.again(); return shell.tell(`已放回${n}`); } if(shell.now.word === 'out') send(l, null, 'move'); v.gone(l); shell.words(shell.now.words()); shell.tell(`已拿掉${n}`, { undo: () => act.undo() }); },
  solo(){ const v = app.view, l = held(), on = !!v.s.solo; v.only(on ? null : drawn(l)); if(v.s.glass){ v.s.glass = null; v.apply(); } route.again(); if(!on) shell.tell(`只看${called(l)}`, { undo: () => { v.only(null); route.again(); } }); },
  glass(){ const v = app.view; if(shell.now.clear) return same({ solid: true }); if(route.here().state.solid) return same({ solid: false }); v.glass(v.s.glass ? null : held()); if(v.s.solo){ v.s.solo = null; v.apply(); } route.again(); },   // one way to look at it at a time
  side(b){ const [s] = route.here().args; route.go(`part/${s.split('~')[0]}${b.dataset.side === 'r' ? '' : '/' + b.dataset.side}`, { state: { layer: app.view.s.round } }); },
  cover(){ same({ covered: true }); }, bones(){ same({ bones: !route.here().state.bones }); }, more(){ shell.tell('按住身上任何一块往外拖，它就加进来。', { ms: 5000 }); },
  homeall(){ route.go(''); shell.tell('都放回去了', { undo: () => history.back() }); }, homeone(b){ const l = parse(b.dataset.id); l.length && homeOne(l); },
});
// one part goes home: with others outside the address loses its name, alone the page of the part comes back
function homeOne(list){ const rest = shell.now.word === 'out' ? shell.now.lists.filter(l => l[0] !== list[0]) : []; send(list, null, 'move'); say('home', list); if(rest.length) return route.go('out/' + rest.map(token).join(','), { replace: true, state: { at: route.here().state.at || {} } }); if(shell.now.word === 'out') route.out(); }

// a held part keeps 只看它 and 周围变透明 only as long as it is held
shell.on('show', p => { const v = app.view; if(!v || !v.s || !v.body) return; const l = p.list && p.list[0], w = v.s.solo || v.s.glass; if(w && !(l !== undefined && w.has(l))){ v.s.solo = null; v.s.glass = null; } });

// ---- pointer ---------------------------------------------------------------------------------------------------------------------
function bind(){
  const st = app.stage, cv = st.canvas, C = st.controls, xy = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, fingers = new Map(); let D = null, mouse = null, rest = null, raf = 0, press = 0, push = 0;
  // the point under the pointer on the plane that lies through p and faces the camera
  const onPlane = (x, y, p) => { const c = st.camera, n = c.getWorldDirection(new V3()), r = new V3(x / st.cw * 2 - 1, 1 - y / st.ch * 2, .5).unproject(c).sub(c.position).normalize(); return r.multiplyScalar(p.clone().sub(c.position).dot(n) / r.dot(n)).add(c.position); };
  const nameAt = i => { const l = meant(i); return wholeId(l) ? called1(l) : nameOf(app.view.def, app.view.def.parts[i].c); }, blind = () => shell.now && shell.now.blind;   // blind: the page asks for a name, so no name is shown (quiz)
  const canCarry = i => { const p = shell.now, v = app.view; if(!v.body || !p || p.fixed) return null; const f = [...F.values()].find(f => f.list.includes(i) && !f.home); if(f) return f.list; if(p.list && p.list.includes(i) && !v.s.cut.has(i)) return p.list; return p.many ? meant(i) : null; };
  cv.addEventListener('pointerdown', e => {
    fingers.set(e.pointerId, xy(e)); clearTimeout(press); shell.tag(''); if(fingers.size > 1){ if(D && D.f) drop(true); D = null; return; } if(e.button !== 0 || !app.view.m) return; const [x, y] = xy(e); if(e.pointerType === 'touch' && x < 16) return;
    const hit = st.pickNow(x, y, coarse() ? 10 : 4), list = hit && canCarry(hit.part); if(!hit) app.view.hover([]); D = { id: e.pointerId, x, y, x1: x, y1: y, t: performance.now(), t1: performance.now(), hit, list, moved: false, flew: st.eye && st.eye.on, vx: 0, vy: 0, add: e.shiftKey || e.metaKey, touch: e.pointerType === 'touch' };
    if(hit && D.touch && !blind()) press = setTimeout(() => { if(D && !D.moved){ D.long = true; shell.tag(nameAt(hit.part), x, y, true); } }, 450);
  }, true);
  cv.addEventListener('pointermove', e => {
    const [x, y] = xy(e); if(fingers.has(e.pointerId)) fingers.set(e.pointerId, [x, y]); if(!D || e.pointerId !== D.id){ if(e.pointerType !== 'touch' && !e.buttons){ if(rest && Math.hypot(x - rest[0], y - rest[1]) < 5) return; rest = null; mouse = [x, y]; raf ||= requestAnimationFrame(() => { raf = 0; hover(); }); } return; }
    if(!D.moved){ if(Math.hypot(x - D.x, y - D.y) < 6) return e.stopPropagation(); D.moved = true; clearTimeout(press); shell.tag(''); document.body.classList.add('hush'); app.view.hover([]); if(D.list) lift(); else C._rotateStart && C._rotateStart.set(e.clientX, e.clientY); }
    if(!D.f) return; e.stopPropagation(); const n = performance.now(), dt = Math.max(4, n - D.t1), q = onPlane(x, y, D.p), f = D.f; if(D.up < 1){ D.up = Math.min(1, Math.max(D.up, Math.hypot(x - D.x, y - D.y) / 40)); } D.vx += ((x - D.x1) / dt - D.vx) * .4; D.vy += ((y - D.y1) / dt - D.vy) * .4; D.x1 = x; D.y1 = y; D.t1 = n;
    { const e = D.up * D.up * (3 - 2 * D.up) * D.lift, n = new V3().copy(st.camera.position).sub(q).normalize(); f.x.set(D.d0[0] + q.x - D.p.x + n.x * e); f.y.set(D.d0[1] + q.y - D.p.y + n.y * e); f.z.set(D.d0[2] + q.z - D.p.z + n.z * e); }   // it comes a little towards the reader while it leaves, along the line to the eye, so the place that was taken hold of stays under the finger: else the hand of the figure would lie over it
    const lim = v => clamp(v * .5, -.122, .122); f.a.to(lim(D.vx * .16)); f.b.to(lim(D.vy * .16)); clearTimeout(D.rest); D.rest = setTimeout(() => { f.a.to(0); f.b.to(0); run(); }, 70); run();
  }, true);
  function lift(){ const f = D.f = away(D.list); f.held = true; f.home = false; f.k.to(L.ph || calm() ? 1 : 1.08); D.p = D.hit.point.clone(); D.d0 = [f.x.v, f.y.v, f.z.v]; D.lift = Math.max(0, .12 - Math.hypot(...D.d0)); D.up = 0; bed(); cv.classList.add('carry'); if(!shell.now.many && (!shell.now.list || shell.now.list[0] !== D.list[0])) app.view.hold([...(app.view.s.held || []), ...D.list]); run(); }
  // let go: near its place, or thrown towards it, it flies home; else it stays where it is
  function drop(cancel){
    const f = D.f, list = f.list, c = f.c, a = st.project(c), b = st.project([c[0] + f.x.v, c[1] + f.y.v, c[2] + f.z.v]), dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy), fast = Math.hypot(D.vx, D.vy), back = performance.now() - D.t1 < 80 && fast > .5 && -(D.vx * dx + D.vy * dy) > .7 * fast * far; clearTimeout(D.rest); cv.classList.remove('carry'); f.held = false;
    if(cancel || far < 64 || back){ const was = shell.now.word === 'out' && shell.now.lists.some(l => l[0] === list[0]); if(was) homeOne(list); else send(list, null, 'move'); if(!was) say('home', list); return; }
    // never lost: its middle stays inside the free picture
    const lo = L.ph ? 24 : L.left + 24, hi = L.ph ? L.W - 24 : L.right - 24, X = clamp(b.x, lo, hi), Y = clamp(b.y, 60, (L.ph && shell.now.lay !== 'home' ? L.cl : L.H - 90 * L.u) - 20), at = X === b.x && Y === b.y ? null : onPlane(X, Y, new V3(c[0] + f.x.v, c[1] + f.y.v, c[2] + f.z.v)); hand.pull(list, at ? [at.x - c[0], at.y - c[1], at.z - c[2]] : [f.x.v, f.y.v, f.z.v]);
  }
  const up = e => {
    fingers.delete(e.pointerId); clearTimeout(press); if(!fingers.size) setTimeout(() => document.body.classList.remove('hush'), 240); if(!D || e.pointerId !== D.id) return; const d = D; if(d.f){ drop(e.type === 'pointercancel'); D = null; still(xy(e)); return; } D = null; if(d.long) return setTimeout(() => shell.tag(''), 700); if(d.moved || e.type === 'pointercancel') return;
    const came = pick(d.hit, d); if(came) still([d.x, d.y]);   // the picture moves away under the pointer: what comes to lie there has not been pointed at
    if(!came && d.flew && shots.last) shots.go(shots.last, 'move');   // a press that means nothing must not leave the camera half way
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', e => { if(e.pointerType !== 'touch'){ mouse = null; app.view.m && app.view.hover([]); shell.tag(''); } });
  cv.addEventListener('dblclick', e => { const [x, y] = xy(e), h = st.pickNow(x, y, 4), p = shell.now; if(!h || p.pick || young(p)) return; p.list ? hand.near() : shots.nearer(h.point, [x, y]); });
  function still(at){ mouse = null; rest = at; app.view.m && app.view.hover([]); shell.tag(''); }
  shell.on('show', () => mouse && still(mouse));   // another page by a key or a press elsewhere: the same
  function hover(){ if(!mouse || !app.view.m || st.interacting || D || !st.idValid) return; const h = st.pick(...mouse, 4), v = app.view, p = shell.now; if(p && p.over){ const t = h || p.spots ? p.over(h, ...mouse) : ''; t && !coarse() ? shell.tag(t, ...mouse) : shell.tag(''); cv.style.cursor = t ? 'pointer' : ''; return; } v.hover(h ? meant(h.part) : []); cv.style.cursor = h ? canCarry(h.part) ? 'grab' : 'pointer' : ''; h && !coarse() && !blind() ? shell.tag(nameAt(h.part), ...mouse) : shell.tag(''); }
  st.on('settled', hover).on('move', () => { if(st.interacting) shots.mine = false; });
  // The wheel goes on where the picture ends: once the held part is 1.6 times as large as the free ground allows, the next 120 px lead into what lies below it; a scene goes on into the next one at four
  // times its opening view, so that what is small in it can be looked at before. Outwards the same way back. A line says it a little earlier. A push that is still rolling when the new picture comes does nothing more
  const near = h('button', { id: 'inner', tabindex: '-1', 'aria-hidden': 'true' }), IN = 1.6, SAY = 1.2; let to = '', rolls = 0, roll = 0; $('#stage').append(near); near.addEventListener('click', () => go(to)); near.addEventListener('pointerdown', e => e.stopPropagation());
  const scale = () => st.eye.foc / Math.max(1e-9, st.camera.position.distanceTo(C.target)), side = () => Math.min(L.right - L.left, L.feet - L.head), fills = (l, d, k) => { const e = extent(l, d); return Math.max(e[1] - e[0], e[3] - e[2]) * k / side(); };
  // how far in: 1 where the next push leads inside, and how far out: 1 where it leads back
  function depth(){ const p = shell.now, v = app.view, o = shots.last; if(L.ph || !p || p.fixed || !v || !v.m || !v.def || p.scene !== v.def.id || !o || !o.ppm || !/^(part|out|scene)$/.test(p.word) || p.tool === 'cut' || p.tool === 'apart') return null; const s = bar.inner && bar.inner(), k = scale(), l = v.body ? p.list : below(v.def.id, (v.def.parts[v.s.sel[0]] || {}).c).length ? v.s.sel : null; return { s, in: l && l.length ? fills(l, facing(), k) / Math.max(IN, start * IN) : k / o.ppm / 4, out: v.body ? 0 : o.ppm / k / IN }; }
  const go = d => { roll = performance.now(); rolls = 1; push = 0; line(null); if(d === 'out') return route.out(); const s = bar.inner(); if(s) route.go(s.id); };
  function line(d){ const S = history.state || {}, t = !d || shots.mine ? '' : d.s && d.in >= SAY / IN ? '再往里：' + d.s.zh.split('：')[0] : d.out >= SAY / IN ? '再往外：' + (from(S.from) || from(shell.now.up) || '人体').split('：')[0] : ''; to = t.startsWith('再往外') ? 'out' : 'in'; if(t) near.textContent = t; near.classList.toggle('on', !!t); }
  const from = a => { const [w, s = ''] = (a || '').split('/'), t = s.split(/[~,]/)[0], c = w === 'part' ? bySlug(t) : -1; return w === 'part' ? WHOLE[t] ? WHOLE[t].zh : c < 0 ? '' : nameOf(db.body, c) : (db.byId.get(w) || {}).zh || ''; };
  let start = 0; st.on('move', () => { if(!shots.mine || near.classList.contains('on')) line(depth()); });
  // a small part stands far from filling the ground: there the wheel takes larger steps, so that every part is some thirteen notches from what lies in it
  shell.on('shown', p => { line(null); push = 0; C.zoomSpeed = 1.1; start = 0; const v = app.view, o = shots.last; if(!v || !v.body || !v.m || !/^(part|out)$/.test(p.word) || p.many || !o || !o.ppm) return; start = fills(p.list, o.dir, o.ppm); C.zoomSpeed = 1.1 * clamp(Math.log(IN / Math.max(.02, Math.min(1, start))) / .846, 1, 2.6); });
  $('#stage').addEventListener('wheel', e => { const n = performance.now(); if(rolls && n - roll < 220){ roll = n; e.preventDefault(); e.stopPropagation(); } else rolls = 0; }, { capture: true, passive: false });
  cv.addEventListener('wheel', e => {
    shell.tag(''); shots.mine = false; const p = shell.now, d = depth(), y = e.deltaY * (e.deltaMode ? 16 : 1), D = st.camera.position.distanceTo(C.target); if(!d) return;
    if(y < 0 && d.s && (d.in >= 1 || D <= C.minDistance * 1.03)){ push = Math.max(0, push) - y; if(push >= 120) go('in'); } else if(y > 0 && !app.view.body && (d.out >= 1 || D >= C.maxDistance * .97)){ push = Math.min(0, push) - y; if(push <= -120) go('out'); } else push = 0;
  }, { passive: true });
  // the arrows turn the figure when the picture has the focus
  $('#stage').addEventListener('keydown', e => { const t = { ArrowLeft: [-.262, 0], ArrowRight: [.262, 0], ArrowUp: [0, .262], ArrowDown: [0, -.262] }[e.key]; if(!t || e.target.id !== 'stage') return; e.preventDefault(); shots.turn(...t); });
}
// What a hand means that points at this place: the thing with this name, and of the heart, the lungs and the liver first the whole of it. Only who holds the heart, or something in it, points at a chamber
// a page that a press on the figure has just opened: the second of two quick presses was meant for the page before
const young = p => performance.now() - (p.since || -1e4) < 400;
function meant(i){ const v = app.view, p = shell.now, k = v.body && p.scene === 'body' && !p.pick && p.word !== 'group' ? wholeAt(i) : ''; return !k || !(WHOLE[k].skin && i === wholeOf(k)[0]) && (p.whole && p.word === 'part' || (p.list || []).some(q => wholeAt(q) === k) && !p.whole) ? v.mates(i) : wholeOf(k); }
// a press on a part, or on the ground. True: something came of it
function pick(hit, d){
  const p = shell.now, v = app.view; if(young(p)) return true; if(p.pick) return p.pick(hit, d) !== false; if(!hit){ say('ground'); if(bar.isOpen && p.base){ bar.open(false); return true; } if(p.word === 'part' || p.word === 'out' || p.block){ route.out(); return true; } return false; }
  let i = hit.part; const P = v.def.parts; if(P[i].on !== undefined && v.body) i = P[i].on; if(!v.body){ route.go(`${v.def.id}/part/${slug(P[i].c, v.def)}`); return true; } const list = d.add ? v.mates(i) : meant(i); if(d.add && v.s.held){ const h = v.s.held.has(i) ? [...v.s.held].filter(q => !list.includes(q)) : [...v.s.held, ...list]; return act.picks(h), true; }
  if(p.list && p.list.includes(i) && !(p.whole && p.word === 'part' && !wholeId(list))) return false; const f = facing(), n = Math.hypot(...HOME), turned = Math.acos(clamp((f[0] * HOME[0] + f[1] * HOME[1] + f[2] * HOME[2]) / n, -1, 1)) > .03; say('pick', list); route.go(address(list), { state: { layer: v.s.round, ...(turned ? { dir: f.map(x => +x.toFixed(4)) } : {}) } }); return true;
}
