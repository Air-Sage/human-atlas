// 会动的: five movements of the body, nine joints, and the films of the scenes. What moves keeps its colour, the rest is porcelain.
// app.films(scene) lists the films of an open scene, app.film(scene, film, base) is their page (address #<scene>/move/<film>, asked for by way.js).
import { h, $, calm } from './dom.js';
import { db, nameOf } from './data.js';
import { ON } from './view.js';
import { app, shell, L } from './shell.js';
import { route } from './route.js';
import { act, h1, h2, la, lead, note, shut, seg, near } from './words.js';
import { shots, axes, facing } from './shots.js';
import { token } from './hand.js';
import { MOVES } from '../engine/body-motion.js';
import { JOINTS } from '../engine/joints.js';
import { Shots } from '../engine/shots.js';
import { home, groundOf } from '../engine/scene-loader.js';

const B = () => app.body && app.body.motion, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; let eng = null; const T = () => eng ||= new Shots(app.stage);
const stop = () => h('button', { class: 'second', data: { act: 'pause' } }, '停住');
const joints = () => JOINTS.map(x => ({ id: x.id, zh: x.zh, pic: 'j-' + x.id, go: 'joint/' + x.id })), moves = () => MOVES.map(x => ({ id: x.id, zh: x.zh, pic: 'm-' + x.id, go: 'move/' + x.id }));

// ---- what the reader has taken off, made glass or pulled out is laid aside while a page needs the whole body; it is his again on the next page of his own ------------------------
let mine = null; const NEED = /^(move|joint|tour|quiz)$/;
export const lend = {
  take(v){ if(mine || !v.body) return; const s = v.s, m = v.m; mine = { cut: s.cut, order: s.order, soft: s.soft, solo: s.solo, glass: s.glass, drag: m.drag.slice() }; Object.assign(s, { cut: new Set(), order: [], soft: new Set(), solo: null, glass: null }); if(mine.drag.some(x => x)){ m.drag.fill(0); m.targets(); } },
  back(next){ if(!mine || next && NEED.test(next.word)) return; const { drag, ...s } = mine, m = app.body; mine = null; Object.assign(m.view, s); if(drag.some(x => x)){ m.drag.set(drag); m.targets(); } },
};

// ---- the body while it moves: the round layer whose picture it stands in, and of that only what the movement is about ---------------------------------------------------------
let veiled = [], past = -1;   // the stretch the meal has come to, while it goes: what stands before it turns into glass
const glass = () => { const m = B(), v = app.view; if(past < 0 || !m || !m.on || !v.body || (m.stretch || 0) === past) return; past = m.stretch || 0; const c = m.clear(), dark = app.stage.mode.dark; v.s.win.hide = new Set(dark ? [...veiled, ...c] : veiled); v.s.soft = new Set(dark ? [] : c); v.apply(); };   // on a dark page glass over porcelain is a dark hole: there they go altogether
export function dress(l, v = app.view){
  v.round(l.round); const s = v.s, d = v.def, also = new Set(l.also), off = new Set(l.hide), own = [];
  d.parts.forEach((p, i) => { if(also.has(i)) return own.push(i); if(s.layer[p.L] !== ON && !s.also.has(i)) return; l.layers[d.layers[p.L].id] === 1 && !off.has(i) ? own.push(i) : off.add(i); });
  s.soft = new Set(l.soft); s.mist = l.clear ? 0 : .42; past = l.clear ? 0 : -1;   // the lungs keep their pink, and one still sees the airways in them
   v.bare(l.also, veiled = [...off]); v.hold(also.size || l.clear ? own : null); s.sel = []; app.stage.porcelain({ layer: l.round });
}
// where it stands: near (view, in units of the design) or the whole figure, on a phone above the round pictures
export function stand(l, how){
  const t = T(); if(l.view){ const [x, y, s] = l.view; return shots.go(t.shot({ x, y, s: L.ph ? s * .52 * L.k : s * Math.max(.5, L.H / 900), ax: L.ph ? L.W / 2 : L.axis, ay: L.ph ? L.V(206) : L.H * .46, sink: L.ph ? [L.cl - 156, L.cl - 112] : t.sinks(L) }), how); }
  if(!L.ph) return shots.home(null, how); const y0 = 60, y1 = L.cl - 118; shots.go({ ...t.shot({ x: 314, y: 1236, s: (y1 - y0) / 1125, ax: L.W / 2, ay: y1 }), sink: [y1 + 8, y1 + 30] }, how);
}

route.on('move', ([id]) => {
  const x = B() && MOVES.find(m => m.id === id); if(!x) return null;
  return { tool: 'whole', lay: 'words', scene: 'body', column: { kind: 'moves', at: id, list: moves() }, up: 'index/moves', key: 'move ' + id, fixed: true, live: `${x.zh}。`, on: () => B().on && !B().still, now: () => B().text,
    words: () => h('div', null, shut('停下来'), h1(x.zh), h('p', { class: id === 'meal' ? 'la two' : 'la', data: { now: '' } }), lead(x.note), h('div', { class: 'acts' }, stop()), id === 'beat' && db.byId.has('heart') && [h2('走近看'), near([{ zh: db.byId.get('heart').zh, go: 'heart/move/beat', pic: 'k-heart', sub: '四个腔和瓣膜怎样配合' }], true)], h2('关节也会动'), near(joints())),
    stage(S, v, how){ const m = B(), l = m.look(id); lend.take(v); dress(l, v); if(!m.on || m.solo !== id) m.play(true, id, { still: calm() }); stand(l, how); cloak(); },
    leave(next){ B().play(false); lend.back(next); } };
});

// ---- joints: all bones, the muscles that shorten in red, those that are stretched pale ---------------------------------------------------------------------------------------------
const J = () => B().joint, turned = id => id === 'neck' || id === 'ankle';
route.on('joint', ([id, side = 'r']) => {
  const x = B() && JOINTS.find(m => m.id === id); if(!x) return null; if(x.both || side !== 'l') side = 'r'; let way = null;
  // which muscles, by the way it turns just now (only the neck and the ankle work in both)
  const gang = k => { const d = app.body.def, m = new Map(); for(const [i, s] of J().movers(id, side)) if(s === k) m.has(d.parts[i].c + (x.id === 'neck' ? d.parts[i].s : '')) || m.set(d.parts[i].c + (x.id === 'neck' ? d.parts[i].s : ''), i); return [...m.values()]; };
  const names = l => l.map((i, n) => { const p = app.body.def.parts[i]; return h('span', { class: 'nb' }, h('button', { class: 'lit', data: { go: 'part/' + token([i]) }, onpointerenter: () => app.view.hover(app.view.mates(i)), onpointerleave: () => app.view.hover([]) }, (id === 'neck' ? (p.s === 'l' ? '左侧' : '右侧') : '') + nameOf(app.body.def, p.c)), n < l.length - 1 && '、'); });
  const lists = back => { const a = gang(back ? -1 : 1), b = gang(back ? 1 : -1); return [a.length > 0 && [h2('缩短出力的'), h('p', { class: 'body tight' }, names(a))], b.length > 0 && [h2('被拉长的'), h('p', { class: 'body tight' }, names(b))]]; };
  const back = () => turned(id) && J().A && J().x.id === id && J().A[0] < -.5;
  return { tool: 'whole', lay: 'words', scene: 'body', column: { kind: 'joints', at: id, list: joints().map(q => side === 'l' ? { ...q, go: q.go + '/l' } : q) }, up: 'index/moves', key: `joint ${id} ${side}`, fixed: true, live: `${x.zh}。`, on: () => J().run, idle: '自己动', now: () => J().text,
    words: () => { way = back(); return h('div', null, shut('停下来'), h1(x.zh), h('p', { class: 'la', data: { now: '' } }, J().on && J().x.id === id ? J().text : ''),
      h('label', { class: 'range' }, x.ends[0], h('input', { type: 'range', min: 0, max: 1, step: .002, value: J().t || 0, 'aria-label': x.zh + '的角度', oninput: e => { J().go(false); J().set(+e.target.value); } }), x.ends[1]),
      h('div', { class: 'both' }, stop(), !x.both && seg([['右侧', { go: `joint/${id}` }, side === 'r'], ['左侧', { go: `joint/${id}/l` }, side === 'l']])), lead(x.note), h('div', { data: { gang: '' } }, lists(way))); },
    tick(){ const j = J(), r = $('#text input[type=range]'); if(!r || !j.on || !j.I) return; if(!(document.activeElement === r && r.matches(':active'))) r.value = j.t; r.style.setProperty('--v', j.t * 100 + '%'); if(turned(id) && way !== back()){ way = back(); const g = $('#text [data-gang]'); g && g.replaceChildren(h('div', null, lists(way))); } },
    stage(S, v, how){ const m = B(), l = m.look(id, side); lend.take(v); v.round('bone'); v.bare(l.also, l.hide); v.hold(l.gang); v.s.sel = []; S.porcelain({ layer: 'bone', bright: true }); if(!m.on || !J().x || J().x.id !== id || J().side !== side) m.play(true, id, { side, to: .75 });
      const X = axes(l.dir), c = l.box.center, f = l.frame, u = dot(c, X.r), w = dot(c, X.u), z = L.ph ? { x0: 0, x1: L.W, y0: 60, y1: L.cl - 112 } : L.low ? { x0: L.left + 10, x1: L.right - 20, y0: 52, y1: L.H - 76 } : { x0: L.left + 60, x1: L.right - 24, y0: 84 * L.u, y1: L.H - 104 * L.u }; shots.fit([[u + f[0], u + f[1]], [w + f[2], w + f[3]]], z, l.dir, how, dot(c, X.d), [z.y1 - (L.ph ? 44 : 90 * L.u), z.y1]); cloak(); },
    leave(next){ B().play(false); lend.back(next); } };
});

// ---- films of the scenes ---------------------------------------------------------------------------------------------------------------------------------------------------------
const M = id => { const m = app.models.get(id); return m && m.motion; };
app.films = id => M(id) ? M(id).list().map(x => ({ id: x.id, zh: x.zh, go: `${id}/move/${x.id}` })) : [];
app.film = (id, a, base) => {
  const s = db.byId.get(id), here = () => M(id).list().find(x => x.id === a) || M(id).list()[0]; if(M(id) && !here()) return null;
  return { ...base, up: id, names: false, key: `scene ${id} move ${a}`, fixed: true, on: () => { const m = M(id); return !!m && m.on && !m.still; },
    words(){ const x = here(), n = (x && x.note || '').match(/[^。！？]+[。！？]?/g) || [], cut = n.length < 3 || n.slice(0, 2).join('').length > 70 ? 1 : 2, more = x ? app.films(id).filter(q => q.id !== x.id) : []; if(!x) return h('div', null, shut('退一步'), h1(s.zh), lead(s.intro));
      return h('div', null, shut('停下来'), h1(x.zh), la(s.zh), lead(n.slice(0, cut).join('')), h('div', { class: 'both' }, stop(), seg([['照常', { act: 'pace', side: '1' }, M(id).speed === 1], ['放慢', { act: 'pace', side: '.4' }, M(id).speed !== 1]])), note(n.slice(cut).join('')), more.length > 0 && [h2('还会动的'), h('div', { class: 'asks' }, more.map(q => h('button', { data: { go: q.go } }, q.zh)))]); },
    stage(S, v, how){ const x = here(), mo = v.m.motion; if(!x) return shots.scene(how); if(v.s.ex.k) v.explode('radial', 0); S.ground(groundOf(id)); v.hold(null); open(v); film(mo, x.id, how); },
    leave(){ M(id).speed = 1; M(id).play(false); app.section.on && app.section.set({ on: false }); } };
};
// a scene that is shown cut open stays so while it moves
const open = v => { const s = v.def.open && v.def.open.section; if(s && s.on !== false && !app.section.on) app.section.set({ on: true, name: s.name, d: s.d || 0, flip: !!s.flip }); };
// some films happen beside the view the scene opens with: they bring their own box
// true: this one happens wholly outside the opening view (the platelet that wakes up lies below its scene), so that view would show bare ground
export const away = (def, id) => { const x = [...(def.motions || []), ...(def.flows || [])].find(x => x.id === id && x.cam && x.cam.box); if(!x) return false; const h = home(def); return Math.hypot(...x.cam.box.center.map((c, k) => c - h.center[k])) > h.radius; };
export function film(mo, id, how, stay){
  if(!mo.on || mo.solo !== id){ mo.play(true, id); if(calm()){ mo.step(1.2); mo.pause(true); } } if(stay) return; const v = app.view, p = shell.now; if(p.look === undefined){ if(how === 'now') shots.scene('now'); p.look = mo.look && mo.look(home(v.def)) || null; if(p.look) p.look.dir ||= facing(); } const l = p.look; if(!l) return shots.scene(how);   // decided once, from the opening view of a scene that has only just come: the page is staged twice then, and before the first picture the camera stands nowhere
  const z = T().zone(L, 'way'), all = T().scene(v.m, L, home(v.def), { kind: 'way', dir: l.dir }).ppm; shots.box(l.b, how, l.dir, { x0: z[0], y0: z[1], x1: z[2], y1: z[3] }, l.margin || 1.1);
  if(shots.last.ppm > all * 1.6) shots.go({ ...shots.last, ppm: all * 1.6 }, how); cloak();   // near enough to be seen, and not more
}
// Where the scene reaches under the words or the column, the ground stands behind them. While something moves nobody else measures that (reach() in app.js waits until the picture stands)
export function cloak(){
  if(L.ph) return; const o = shots.last, m = app.view.m, { r, u } = axes(o.dir); let a = 0, b = 0; app.view.def.parts.forEach((p, i) => { if(m.alT[i] < .05) return; const q = p.ce.map((v, k) => v - o.p[k]), w = (Math.abs(r[0]) * p.sz[0] + Math.abs(r[1]) * p.sz[1] + Math.abs(r[2]) * p.sz[2]) * .4 * o.ppm, x = o.at[0] + dot(q, r) * o.ppm, y = o.at[1] - dot(q, u) * o.ppm; if(y < -40 || y > L.H + 40) return; a = Math.max(a, x + w); b = Math.max(b, L.left - x + w); }); shell.over(a > L.right + 10); shell.under(b > 10);
}

// ---- stop and go, the words that change, the space bar -------------------------------------------------------------------------------------------------------------------------
const now = () => { const p = shell.now; return p && p.scene && p.scene !== 'body' ? M(p.scene) : B(); };
Object.assign(act, {
  pause(){ const p = shell.now, m = now(); if(!m) return; if(!m.on){ p.begun = true; return route.again('now'); } if(p.word === 'joint') J().go(!J().run); else { p.begun = true; m.pause(!m.still); } tick(); },
  pace(b){ const m = now(); m.speed = +b.dataset.side; shell.words(shell.now.words()); tick(); },
});
function tick(){
  const p = shell.now; if(!p || !p.on || !app.view || !app.view.m) return; glass(); const e = $('#text [data-now]'), t = p.now && p.now(), b = $('#text [data-act=pause]'); if(e && t !== undefined && e.textContent !== t) e.textContent = t; if(p.tick) p.tick();
  if(b){ const w = p.on() ? '停住' : p.idle || (calm() && !p.begun ? '动起来' : '继续'); if(b.textContent !== w) b.textContent = w; }
}
let tied = false; shell.on('shown', () => { if(!tied && app.stage){ tied = true; app.stage.on('drawn', tick); } tick(); });
addEventListener('keydown', e => {
  const p = shell.now, t = e.target; if(e.key !== ' ' || e.defaultPrevented || e.metaKey || e.ctrlKey || !p || app.dead || p.word === 'surgery' || t.matches && t.matches('button, a, input, textarea, [contenteditable]')) return; e.preventDefault(); if(p.on) return act.pause(); if(p.lay !== 'home' && p.lay !== 'words') return;
  if(p.scene && p.scene !== 'body'){ const f = app.films(p.scene)[0]; return f && p.word === 'scene' && route.go(f.go); } if(p.word === 'body' || p.word === 'layer') route.go('move/' + ({ nerve: 'nerve', organ: 'breath' }[p.round || app.view.s.round] || 'blood'));
});
