// 往里看: the scenes, the way down to them, and the flight from one scale into the next. The words of a scene: words.js, its films: moves.js, cut and taken apart: cut.js, apart.js.
import { $, h, clamp, calm, url } from './dom.js';
import { db, LEVELS, ROUNDS, levelName, bySlug, byName, slug, children, below, expand } from './data.js';
import { app, shell, L } from './shell.js';
import { route } from './route.js';
import { bar } from './bar.js';
import { words, size } from './words.js';
import { shots } from './shots.js';
import { slabOf } from './cut.js';
import { whole, beside } from './apart.js';
import { marks } from './marks.js';
import { token } from './hand.js';
import { Shots } from '../engine/shots.js';
import { groundOf } from '../engine/scene-loader.js';

const lv = id => !id || id === 'body' ? 0 : LEVELS.findIndex(l => l[0] === db.byId.get(id).level), S = id => db.byId.get(id), isIn = (a, b) => S(b) && S(b).up.some(u => u[0] === a);
// Where the reader came through: the way remembers it. Else one sensible way from the body down
const came = new Map(), path = id => { const p = [id]; for(let k = id, g = 0; g < 8 && k !== 'body'; g++){ const c = came.get(k), s = S(k), up = c && !p.includes(c) ? c : s && (s.up.find(u => u[0] === 'body') || s.up.find(u => u[0] !== k && !p.includes(u[0])) || [])[0]; if(!up) break; p.unshift(k = up); } if(p[0] !== 'body') p.unshift('body'); return p; };
// the next scale in: smaller than this one, and never one that lies on the way already
const next = (id, on = []) => children(id).find(s => s.id !== id && !on.includes(s.id) && (lv(s.id) > lv(id) || lv(s.id) === lv(id) && s.size < S(id).size)) || null;
export const way = {
  path, next: id => next(id, path(id)), below: c => below('body', c),
  column(id, part){
    const up = path(id), list = [...up], organ = up[1] && S(up[1]).level !== 'organ' ? standsFor(up[1], part) : null, most = L.ph || L.low ? 6 : 7; for(let k = id, i = 0; i < 5; i++){ const n = next(k, list); if(!n) break; list.push(k = n.id); }
    let rows = list.map(k => { const s = S(k); return s ? { zh: levelName(s.level), sub: size(s.size), pic: 'k-' + k, go: k, cover: true, title: s.zh, here: k === id } : { zh: '人体', sub: '1.7 米', pic: 'o-body', go: '', title: '整个身体' }; }); if(organ) rows.splice(1, 0, organ);
    while(rows.findIndex(r => r.here) > most - 2 && rows.length > most) rows.splice(1, 1); rows = rows.slice(0, most); return { kind: 'way', at: rows.findIndex(r => r.here), way: rows };
  },
};
// Tissue lies in an organ: the part the reader came from stands for it, else one that everybody knows, else the largest
const partsOf = c => app.body.byConcept[c].filter(i => { const p = db.body.parts[i]; return db.body.layers[p.L].id !== 'attach' && p.s !== 'l'; });
function organOf(id, part){
  const s = S(id), u = s && (s.up.find(x => x[0] === 'body') || [])[1]; if(!Array.isArray(u)) return -1; const B = db.body, can = expand(u), known = ROUNDS.flatMap(r => r.first || []).map(n => byName(n)), big = c => partsOf(c).reduce((s, i) => s + (B.parts[i].vol || 0), 0), from = part ? bySlug(part.split('~')[0]) : -1;
  const c = can.includes(from) ? from : known.find(k => can.includes(k)) ?? [...can].sort((a, b) => big(b) - big(a))[0]; return partsOf(c).length ? c : -1;
}
function standsFor(id, part){ const c = organOf(id, part), B = db.body; if(c < 0) return null; const l = partsOf(c); return { zh: '器官', sub: size(Math.max(...app.body.bounds(l).size)), pic: 'l-' + B.layers[B.parts[l[0]].L].id, go: 'part/' + slug(c), title: B.concepts[c][1] }; }

// ---- the pages: #<scene>, #<scene>/parts, /part/<slug>, /cut/<plane>, /apart, /move/<film> ------------------------------------------------
route.on('scene', ([id, sub, a, b], st) => {
  const P = shell.now, from = P && P.scene; if(!st.part && from === 'body' && P.list && P.list.length && app.view.body) history.replaceState(Object.assign(st, { part: token(P.list) }), '');   // the tool 往里看 pressed while a part is held: the part is found in the scene, too
  if(from && from !== 'body' && from !== id && isIn(from, id) && !path(from).includes(id)) came.set(id, from); else if(from === 'body' && P.lay !== 'index' && isIn('body', id)) came.delete(id);
  const col = way.column(id, st.part), nx = way.next(id), up = path(id).at(-2), base = { tool: 'micro', lay: 'words', scene: id, column: col, up: up === 'body' || !up ? '' : up, key: 'scene ' + id + (sub || '') };
  if(sub === 'cut') return Object.assign(slabOf(a || null, b === undefined ? null : +b, id), { up: id }); if(sub === 'apart') return a === 'layers' ? beside(id) : whole(id); if(sub === 'move'){ const f = app.film && app.film(id, a, base); if(f) return f; }
  if(sub === 'part') return { ...base, up: id, key: `scene ${id} part`, slug: a, words: () => words.scenePart(id, a), marks: true, stage(st, v, how){ const c = bySlug(a, v.def), l = c < 0 ? [] : v.lit(v.m.byConcept[c]); rest(v); st.porcelain({ bright: true }, how === 'now' ? 0 : 340); v.hold(l.length ? l : null); tone(); view(l, how); }, leave(){ app.stage.porcelain(); } };
  if(sub === 'parts') return { ...base, up: id, words: () => words.sceneParts(id), marks: true, stage(st, v, how){ rest(v); v.hold(null); shots.scene(how); } };
  return { ...base, base: true, words: () => words.scene(id, nx && nx.id), marks: true, from: st.part, stage(st, v, how){ rest(v); v.hold(null); shots.scene(how); close(id); const s = v.def.open && v.def.open.section; if(s && s.on !== false) app.section.set({ on: true, name: s.name, d: s.d || 0, flip: !!s.flip }); }, leave(n){ if(app.section.on && !(n && n.tool === 'cut')) app.section.set({ on: false }); } };
});
// a part that has been taken off leaves the others in their colours; put back, it stands in porcelain again. 只看它 in a scene: nothing else at all
// what stands as glass round a part gets a hair of shadow along its outline, or it would be lost on the light ground
const tone = () => { const p = shell.now, v = app.view, s = v && v.s; if(!p || !p.scene || p.scene === 'body' || !v.def || p.scene !== v.def.id) return; const g = s.glass && groundOf(p.scene) !== 'thin' ? 'rim' : groundOf(p.scene); if(g !== lying) app.stage.ground(lying = g); if(!p.slug || !s.sel.length) return; const off = s.sel.every(i => s.cut.has(i)); if(off === !s.held) return; s.held = off ? null : new Set(s.sel); v.m.marks ? v.apply() : v.chalk(); app.stage.invalidate(); };
let lying = null; const rest = v => { v.s.ctx = false; if(v.s.ex.k) v.explode('radial', 0); lying = null; tone(); if(lying === null) app.stage.ground(lying = groundOf(v.def.id)); };
// Where there is a smaller scale to go on to, twenty times the opening view is the end of the wheel, and the next notch leads into it (hand.js). It used to be a hundred notches to there
const close = id => { const C = app.stage.controls; if(nextOf(id)) C.minDistance = Math.max(C.minDistance, Math.exp(eye().t[9]) / 20); }, nextOf = id => children(id)[0];
// A part is shown where it lies, in the whole scene. One that would be a speck there is brought nearer, but never so near that nobody sees any more where it is
let eng = null; const T = () => eng ||= new Shots(app.stage);
function view(l, how){
  shots.scene(how); if(!l.length) return; const m = app.view.m, e = app.stage.eye, o = shots.last; if(!o || !o.ppm) return; const b = m.bounds(l), px = Math.max(...b.size) * o.ppm; if(px > 90) return; const k = Math.min(3, 90 / px), z = T().zone(L, 'way');
  shots.go({ ...o, p: b.center, at: [(z[0] + z[2]) / 2, (z[1] + z[3]) / 2], ppm: o.ppm * k }, how);
}

// ---- names and the scale bar, as soon as the picture stands -------------------------------------------------------------------------
function names(){
  const p = shell.now, v = app.view, s = app.stage; if(!s || !p || !p.marks || !v.def || p.scene !== v.def.id || s.eye.on || flying || p.waiting) return; const def = v.def, held = v.s.sel.length ? def.parts[v.s.sel[0]].c : -1, twin = held < 0 && p.from ? same(def, p.from) : -1, b = marks.box(); if(!b) return marks.clear();
  const all = marks.seen(held >= 0 && !v.s.glass ? 1 : L.ph ? 5 : L.low ? 6 : 8, 3, held >= 0 ? [held] : twin >= 0 ? [twin] : null);
  if(held >= 0 && p.slug && !p.laid && !all.some(q => q.c === held) && !v.s.solo && !v.s.glass && !v.s.sel.every(i => v.s.cut.has(i))){ p.laid = true; v.glass([...v.s.sel]); shell.words(p.words()); return; }   // it lies behind others: they turn to glass by themselves
  if(app.labels && app.labels.on) marks.clear();   // 名称 is on: the engine names more of what is seen (names.js), two sets of names would lie on each other
  else marks.names(all.map(q => ({ ...q, pick: q.c === held || q.c === twin, go: `${def.id}/part/${slug(q.c, def)}` })), { ...b, lo: L.ph ? 12 : L.low ? L.left + 52 : L.left + 20, hi: L.ph ? L.W - 12 : L.right - (L.low ? 16 : 26), max: 5, per: L.low ? 4 : 5, y0: L.ph ? 0 : L.low ? 70 : 118, y1: L.ph ? 0 : L.H - (L.low ? 110 : 130), top: L.ph ? 66 : L.low ? 62 : 104, foot: L.ph ? L.cl - 112 : L.H - (L.low ? 108 : 160) });
  if(!L.ph && !L.low) marks.rule(s.eye.foc / s.camera.position.distanceTo(s.controls.target) / (def.unit || 1), clamp(b.x + b.w / 2, L.left + 80, L.right - 80), L.H - 100);
}
// the part of the body the reader comes from, when the scene has it, too
const same = (def, token) => { const c = bySlug(token.split('~')[0]); if(c < 0) return -1; const x = db.body.concepts[c]; return def.concepts.findIndex(y => y[2].toLowerCase() === x[2].toLowerCase() || y[1] && y[1] === x[1]); };

// ---- the flight ------------------------------------------------------------------------------------------------------------------------
// Inwards the old picture grows round the place that is meant, and the new scene opens out of it; outwards the old one shrinks into the place in the larger scene where it lies.
// Three times larger and gone in .26 s, then from a third to the whole in .5 s: the eye sees one movement
const IN = 260, OUT = 500, GROW = Math.log(3), smooth = t => t * t * (3 - 2 * t), land = t => 1 - (1 - t) ** 4; let flying = null, last = null, press = null, coming = null, skip = null, hushed = null;
addEventListener('pointerdown', e => { press = e.target.id === 'gl' ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; }, true); addEventListener('wheel', e => { if(e.target.id === 'gl') press = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true, capture: true });
const eye = () => { const e = app.stage.eye; if(e.stale) e.read(); return e; };
// what shows the smaller scene in the larger one: what is held, else the parts the data name, for tissue of the body its best known organ
function spot(big, small){
  const m = app.view.m, body = big === 'body', P = m.def.parts, seen = l => { const s = l.filter(i => m.al[i] > .3); return s.length ? s : l; }, u = (S(small).up.find(x => x[0] === big) || [])[1], sel = app.view.s.sel; let l = sel.length ? sel : [];
  if(!l.length && body && S(small).level !== 'organ'){ const c = organOf(small, route.here().state.part); if(c >= 0) l = partsOf(c); } if(!l.length && Array.isArray(u)) l = seen(expand(u).flatMap(c => m.byConcept[c] || [])); if(!l.length) return null;
  const w = l.map(i => Math.max(1e-9, P[i].sz[0] * P[i].sz[1] * P[i].sz[2]) ** .5), n = w.reduce((a, b) => a + b, 0); return [0, 1, 2].map(k => l.reduce((s, i, j) => s + (P[i].ce[k] + m.off[i * 3 + k]) * w[j], 0) / n);
}
const inside = q => ({ x: clamp(q.x, L.ph ? 40 : L.left + 40, (L.ph ? L.W : L.right) - 40), y: clamp(q.y, 70, L.ph ? L.cl - 40 : L.H - 120) });
app.fly = {
  // the way from what stands there to the scene id; resolves when the old picture is gone
  out(id){
    const s = app.stage, was = app.view.def.id, e = eye(), dir = last && (last.lay === 'index' || last.flat) || coming ? 0 : isIn(was, id) ? 1 : isIn(id, was) ? -1 : Math.sign(lv(id) - lv(was)); const me = flying = { id, was, dir }; if(skip) skip(); if(coming) return Promise.resolve(me); const w = $('#text > :not(.gone)'); if(hushed) hushed.cancel(); if(w) hushed = w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' });   // the old words go with the old picture
    s.stop('fade'); if(!dir) return new Promise(ok => { const go = skip = () => { if(skip === go) skip = null; ok(me); }; s.fadeTo(0, 160).then(go); });   // whoever waits for this must be freed even when it is stopped half way
    const v = [...e.v], now = press && performance.now() - press.t < 500 ? press : null; let p = dir > 0 ? now && (s.pickNow(now.x, now.y, 4) || {}).point : null; p = p ? p.toArray ? p.toArray() : p : dir > 0 ? spot(was, id) : null; if(!p) p = v.slice(0, 3);
    const q0 = s.project(p), q = dir > 0 ? inside(q0) : q0, l = v[5]; flying.at = [q.x, q.y]; flying.spot = p; app.fly.goal = { p, at: [q.x, q.y] }; s.stop('move'); return new Promise(ok => { const go = skip = () => { if(skip === go) skip = null; ok(me); }; s.run('fly', IN, t => { e.to({ p, at: [q0.x + (q.x - q0.x) * smooth(t), q0.y + (q.y - q0.y) * smooth(t)], ppm: Math.exp(l + dir * GROW * t * (.55 + .45 * t)) }, true); s.fade = s.fadeT = 1 - smooth(clamp((t - .2) / .8, 0, 1)); }, go); });
  },
  // the reader has changed his mind on the way. f: the flight that came to nothing. A second one to the same place may be under way already: that one is left alone
  lost(f){ if(flying && flying !== f) return; if(hushed) hushed.cancel(); if(flying === f){ flying = null; app.stage.fadeTo(1, 200); } },
  // the new one stands in its place already; it comes there from where the old one went
  in(){
    const s = app.stage, f = flying || { dir: 0 }, e = eye(), c = coming; let g = [...e.t], pic = { p: g.slice(0, 3), at: g.slice(3, 5), l: g[5] }; app.fly.rest(); if(!f.dir){ s.run('fly', 300, t => { s.fade = s.fadeT = smooth(t); if(c) return; if(e.on) g = [...e.t]; e.to({ p: g.slice(0, 3), at: g.slice(3, 5), ppm: Math.exp(g[5] + Math.log(.98) * (1 - land(t))) }, true); }, done); flying = f; return; }
    if(f.dir < 0){ const p = spot(f.id, f.was); if(p){ s.camera.updateMatrixWorld(); const q = s.project(p); pic = { p, at: [q.x, q.y], l: g[5] }; } } const from = f.at || pic.at, k = f.dir > 0 ? -GROW * 1.1 : Math.log(2.4); flying = f;
    const step = t => { if(e.on){ g = [...e.t]; pic.l = g[5]; if(f.dir > 0){ pic.p = g.slice(0, 3); pic.at = g.slice(3, 5); } } const a = land(t); e.to({ p: pic.p, at: [from[0] + (pic.at[0] - from[0]) * a, from[1] + (pic.at[1] - from[1]) * a], ppm: Math.exp(pic.l + k * (1 - a)) }, true); s.fade = s.fadeT = smooth(Math.min(1, t * 2.2)); }; step(0); s.run('fly', OUT, step, () => { e.to({ p: g.slice(0, 3), at: g.slice(3, 5), ppm: Math.exp(g[5]) }, true); done(); });
  },
  // Nothing to see yet: the cover of what comes stands pale in the very place, and the picture in the way fills like a clock
  wait(id, f){
    const s = S(id); if(!s) return; if(!coming || coming.id !== id){ app.fly.rest(); const e = h('div', { class: 'coming', 'aria-hidden': 'true' }, h('img', { alt: '', src: `./pic/k-${id}.webp` })); coming = { id, e }; $('#stage').append(e); const i = e.firstChild; i.onload = place; place(); if(app.stage.model) app.stage.fadeTo(0, calm() ? 1 : 200); marks.clear(); }
    const b = $('#col [aria-current=true] .pic'); if(b){ b.classList.toggle('load', f < 1); b.style.setProperty('--p', Math.max(.02, f).toFixed(3)); }
  },
  // it did not come: its cover stays with the words that say so; where there is none, the old picture comes back
  failed(id){ const b = $('#col [aria-current=true] .pic.load'); b && b.classList.remove('load'); if(!coming || coming.id !== id) app.stage.fade < 1 && app.stage.fadeTo(1, 200); flying = null; },
  rest(){ if(!coming) return; const { e } = coming; coming = null; const b = $('#col [aria-current=true] .pic.load'); b && b.classList.remove('load'); if(calm()) return e.remove(); e.classList.add('gone'); setTimeout(() => e.remove(), 320); },
};
function place(){ if(!coming) return; const i = coming.e.firstChild, w = i.naturalWidth, hh = i.naturalHeight; if(!w) return; const z = T().zone(L, 'way', hh > 1.6 * w), k = Math.min((z[2] - z[0]) / w, (z[3] - z[1]) / hh); Object.assign(i.style, { width: w * k + 'px', height: hh * k + 'px', left: (z[0] + z[2] - w * k) / 2 + 'px', top: (z[1] + z[3] - hh * k) / 2 + 'px' }); }
const done = () => { flying = null; app.stage.invalidate('cam'); };
// another page is wanted before the flight has come to its end: it stops here, or it would lead that page's camera away
const halt = () => { const s = app.stage; s.stop('fly'); flying = null; if(hushed) hushed.cancel(); hushed = null; if(skip) skip(); if(!coming) s.fadeTo(1, calm() ? 1 : 200); };
shell.on('show', p => { if(flying && p.scene !== flying.id) halt(); if(coming && !(p.scene === coming.id && app.view.def.id !== p.scene)){ app.fly.rest(); if(p.scene === app.view.def.id) app.stage.fadeTo(1, calm() ? 1 : 200); } marks.clear(); }).on('shown', p => { last = p; if(!app.stage) return; if(!heard){ heard = true; app.view.on(tone); app.stage.on('settled', names); app.stage.on('move', () => { if(shell.now && shell.now.marks) marks.clear(); }); app.stage.on('grab', () => { if(!flying) return; app.stage.stop('fly'); app.stage.fade = app.stage.fadeT = 1; flying = null; if(skip) skip(); }); } if(p.marks && app.stage.idValid) names(); }).on('layout', place); let heard = false;

// what 往里看 offers on the body: six good ways in, then the list
const WAYS = [['肌肉', 'muscle'], ['心脏', 'heart'], ['脑', 'brain'], ['眼', 'eye'], ['肺', 'lung'], ['血', 'blood']];
bar.options('micro', () => { const p = shell.now, at = p.scene; return [...WAYS.filter(([, id]) => S(id)).map(([t, id]) => ({ text: t, go: id, on: at === id || at !== 'body' && !!S(at) && path(at).includes(id), group: 1 })), { text: L.ph ? '全部' : `全部 ${db.index.scenes.length} 个`, go: 'index/all', group: 2 }]; }, () => { const l = shell.now.list, s = l && below('body', db.body.parts[l[0]].c)[0]; return s ? s.id : 'muscle'; });
