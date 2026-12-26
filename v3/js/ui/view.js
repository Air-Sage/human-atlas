// What is on the table: which layers and parts are visible, what has been taken off, what is picked.
// One state object lives on every model, so a scene looks the same when the reader comes back to it.
import { hex2lin } from '../engine/tissues.js';
import { roundOf, byName, OWN, PEEL } from './data.js';

export const ON = 1, GHOST = 2, OFF = 0;
const SYSTEM = { skin: '#d9a98a', fascia: '#dfe2dd', muscle: '#b5635a', bursa: '#7fc0c8', ligament: '#e6dfc4', bone: '#e8d9b0', heart: '#8a2f3a', artery: '#c8372d', vein: '#3f5fb0', lymph: '#6ea877', cns: '#d59a94', pns: '#e0b93c', sense: '#a9cbd8', resp: '#8dbad2', digest: '#c9824f', urinary: '#a8934a', genital: '#c08daa', endocrine: '#9280b3', attach: '#b87a5e' };
export const systemColor = id => SYSTEM[id] || '#b9c7c2';
export const ACTION = { '屈': '#bd7d77', '伸': '#7195bc', '外展': '#d3b479', '内收': '#9280b3', '外旋': '#75ab9e', '内旋': '#c08daa', '上提': '#9eb37a', '下拉': '#998b77', '咀嚼': '#b38368', '表情': '#d6aba2', '吞咽': '#89b6c0', '发声': '#b8c388', '环形收缩': '#858eba', '吸气': '#8db895', '跨双关节': '#a7728b' };
// 每块一种颜色: twelve quiet colours. Two things that touch each other get colours as far apart as can be, the larger ones choose first
const DYE = ['#7f9fc6', '#5f9ea3', '#ab87ab', '#a5a46c', '#b67d70', '#7dab8c', '#cdb077', '#8d88b9', '#bf8f97', '#6a8ca6', '#96ab88', '#c1936f']; let near = null; import('./beside.js').then(x => { near = x.beside; }, () => {});
function dyes(def){
  if(def.dyes) return def.dyes; const C = def.concepts, R = C.map((c, i) => i * 5 % DYE.length); if(def.id !== 'body') return def.dyes = R; if(!near) return R;
  const N = C.map(() => new Set()), size = new Float32Array(C.length), rgb = DYE.map(h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16))), far = (a, b) => Math.hypot(...rgb[a].map((v, i) => v - rgb[b][i])); C.forEach((c, i) => near(i).forEach(j => { N[i].add(j); N[j].add(i); }));
  // the list of neighbours is short; large sheets also touch where it says nothing: muscles whose boxes meet
  const F = def.parts.filter(p => def.layers[p.L].id === 'muscle' && Math.max(...p.sz) > .09); F.forEach((a, i) => { for(let j = i + 1; j < F.length; j++){ const b = F[j]; if(a.c !== b.c && a.ce.every((v, k) => Math.abs(v - b.ce[k]) < (a.sz[k] + b.sz[k]) / 2 - .002)){ N[a.c].add(b.c); N[b.c].add(a.c); } } }); for(const p of def.parts) size[p.c] += p.ar || Math.hypot(...p.sz);
  const done = new Set(), used = DYE.map(() => 0); for(const i of C.map((c, i) => i).sort((a, b) => size[b] - size[a])){ let best = 0, top = -1e9; DYE.forEach((h, k) => { const v = Math.min(150, ...[...N[i]].filter(j => done.has(j)).map(j => far(k, R[j]) + (size[j] < size[i] * .25 || size[j] > size[i] * 4 ? 25 : 0))) - used[k] * 1.5 + (i * 7 + k * 5) % 12; if(v > top){ top = v; best = k; } }); R[i] = best; used[best]++; done.add(i); if(done.size % 12 === 0) used.fill(0); } return def.dyes = R;
}

export class View {
  constructor(stage){ this.stage = stage; this.ls = []; }
  on(f){ this.ls.push(f); return this; }
  emit(why){ for(const f of this.ls) f(why); }
  attach(m){
    this.m = m; this.def = m.def; this.body = m.def.id === 'body'; const d = m.def;
    if(!m.view) m.view = { layer: Uint8Array.from(d.layers, l => l.off ? OFF : l.ghost ? GHOST : ON), cut: new Set(), order: [], soft: new Set(), solo: null, also: new Set(), asked: new Set(), thin: null, strip: null, win: null, ctx: true, peel: 0, half: false, ex: { mode: 'radial', k: 0 }, sel: [], color: 'natural', undo: [], glass: null, held: null, round: 'muscle' };
    this.s = m.view; this.attachL = d.layers.findIndex(l => l.id === 'attach');
    if(!m.byConcept){ m.byConcept = d.concepts.map(() => []); d.parts.forEach((p, i) => m.byConcept[p.c].push(i)); }
    if(this.attachL >= 0 && !m.marks){ m.marks = new Map(); d.parts.forEach((p, i) => { if(p.on !== undefined) (m.marks.get(p.on) || m.marks.set(p.on, []).get(p.on)).push(i); }); }
    this.apply();
  }
  // ---- undo ----------------------------------------------------------------------------------------------------
  // what the reader has done, and the layers. Not the window of a page, not what is out of the body or pulled apart: the page says that again itself (route.again)
  now(){ const s = this.s; return { round: s.round, layer: s.layer.slice(), shell: s.shell, clay: s.clay, less: s.less, also: new Set(s.also), thin: s.thin, asked: new Set(s.asked), strip: s.strip, cut: new Set(s.cut), order: s.order.slice(), soft: new Set(s.soft), solo: s.solo && new Set(s.solo), glass: s.glass && new Set(s.glass) }; }
  keep(){ const s = this.s; s.undo.push(this.now()); if(s.undo.length > 60) s.undo.shift(); }
  // a step that changed layers means nothing on a page that shows a round layer: it is passed over, so that one press always changes something one can see
  undo(){ const U = this.s.undo; let u; while((u = U.pop()) && !this.differs(u)); if(!u) return false; this.restore(u); return true; }
  get can(){ return this.s.undo.some(u => this.differs(u)); }
  differs(u){ const s = this.s, same = (a, b) => (a ? a.size : 0) === (b ? b.size : 0) && (!a || [...a].every(x => b.has(x))); return !['cut', 'soft', 'solo', 'glass'].every(k => same(s[k], u[k])) || (s.free || s.round === 'own' || !this.body) && (u.layer.some((v, i) => v !== s.layer[i]) || !same(s.thin, u.thin)); }
  restore(u){ const s = this.s; Object.assign(s, u); if(s.round === 'own') this.mine(); this.apply(); this.emit('undo'); }
  reset(){ const s = this.s, d = this.def; this.keep(); s.layer = Uint8Array.from(d.layers, l => l.off ? OFF : l.ghost ? GHOST : ON); s.cut = new Set(); s.order = []; s.soft = new Set(); s.solo = null; s.also = new Set(); s.win = null; s.glass = null; s.peel = 0; s.half = false; this.m.drag.fill(0); this.explode('radial', 0, true); this.apply(); this.emit('reset'); }
  changed(){ const s = this.s; if(s.win || s.cut.size || s.soft.size || s.glass || s.solo || s.peel || s.half || s.ex.k) return true; const D = this.m.drag; for(let i = 0; i < D.length; i++) if(D[i]) return true; return this.def.layers.some((l, i) => s.layer[i] !== (l.off ? OFF : l.ghost ? GHOST : ON)); }

  // the whole state in one go, for tours and the quiz; nothing of it goes into undo
  states(L){ return Uint8Array.from(this.def.layers, l => L && l.id in L ? L[l.id] : L && '*' in L && l.id !== 'attach' ? L['*'] : l.off ? OFF : l.ghost ? GHOST : ON); }
  staged(o){ const s = this.s; s.less = s.shell = s.thin = null; s.asked = new Set(); s.clay = false; s.layer = this.states(o.layers); s.cut = new Set(o.hide || []); s.order = []; s.soft = new Set(o.soft || []); s.also = new Set(o.also || []); s.win = null; s.solo = o.solo && o.solo.length ? new Set(o.solo) : null; s.peel = o.peel || 0; s.half = !!o.half; this.m.drag.fill(0); this.explode(o.ex ? o.ex.mode : 'radial', o.ex ? o.ex.k : 0, true); this.apply(); this.emit('view'); }
  stage0(){ this.staged({ half: this.body }); this.s.undo = []; this.emit('view'); }

  // ---- the states of a page -------------------------------------------------------------------------------------------
  // One picture of the body is: a round layer, what is held in it, and what the reader has taken away or made glass. Pages say the first two again every time they are shown; the third stays until it is put back.
  // on: other layers than its own, for a page that shows the body by systems
  round(id, on){ const s = this.s, r = roundOf(id) || roundOf('muscle'); s.round = r.id; s.mist = 0; if(this.body) this.stage.float(false); s.win = null; s.marks = null; s.peel = 0; s.half = false; if(r === OWN){ for(const k of ['shell', 'also', 'less', 'thin', 'strip']) s[k] = r[k]; s.asked = new Set(r.asked); s.layer = r.layer.slice(); s.clay = false; return this.apply(); }
    s.thin = null; s.asked = new Set(); s.strip = null; s.layer = this.states({ '*': OFF, attach: OFF, ...Object.fromEntries((on || r.on).map(l => [l, ON])) }); s.shell = r.shell && !on ? new Set(this.def.layers.map((l, i) => r.shell.includes(l.id) ? i : -1)) : null; s.clay = r.id === 'fascia'; const of = l => new Set((l || []).flatMap(n => { const c = byName(n, this.def); return c < 0 ? [] : this.m.byConcept[c]; })); s.also = of(!on && r.also); s.less = of(on ? ['Greater omentum', ...(r.less || [])] : r.less); this.apply(); }
  // ---- the reader's own layers: 全部 19 层, and the orders of the field ("去掉皮肤", "只看骨头") ------------------------------------
  // f changes the state; from then on the round layer is 'own' and stays, whatever is held or opened, until a round layer is pressed. live: in the middle of a drag, the step into undo was taken when it began
  own(f, live){ const s = this.s; if(!live) this.keep(); s.win = s.solo = s.glass = null; s.peel = 0; s.half = s.clay = false; s.strip = null; f(s); if(!s.layer.some(v => v)) s.shell = null; this.mine(); this.apply(); this.emit('own'); }
  mine(){ const s = this.s, id = k => this.def.layers[k].id, on = [...s.layer.keys()]; if(s.round !== 'own') OWN.from = s.round; s.round = 'own'; Object.assign(OWN, { layer: s.layer.slice(), shell: s.shell, also: s.also, less: s.less, thin: s.thin, asked: new Set(s.asked), strip: s.strip, on: on.filter(k => s.layer[k]).map(id), half: on.filter(k => s.layer[k] === GHOST).map(id) }); }
  at(id){ return this.def.layers.findIndex(l => l.id === id); }
  // one layer there, as glass, or gone. Said by its name, skin and reproductive organs are there without reserve
  see(id, v){ this.own(s => { const k = this.at(id), P = this.def.parts; s.layer[k] = v; v ? s.asked.add(id) : s.asked.delete(id); if(s.thin) s.thin = new Set([...s.thin].filter(i => P[i].L !== k)); if(s.less) s.less = new Set([...s.less].filter(i => P[i].L !== k)); if(!v && s.also) s.also = new Set([...s.also].filter(i => P[i].L !== k)); }); }
  // these layers and no other. The same once more: what was there before
  just(...ids){ const s = this.s, one = this.def.layers.every((l, i) => !!s.layer[i] === ids.includes(l.id)), was = one && OWN.rest; this.own(s => { s.shell = s.less = s.thin = null; s.also = new Set(); if(was) Object.assign(s, was, { asked: new Set(was.asked), layer: was.layer.slice() }); else { OWN.rest = { layer: s.layer.slice(), asked: new Set(s.asked), shell: OWN.shell }; s.layer = Uint8Array.from(this.def.layers, l => ids.includes(l.id) ? ON : OFF); s.asked = new Set(ids); } }); return !one; }
  // every layer, down to the fields where muscles are attached: all 3,872 parts
  every(){ this.own(s => { s.shell = s.less = s.thin = null; s.also = new Set(); s.layer.fill(ON); s.asked = new Set(this.def.layers.map(l => l.id)); }); }
  // 由表及里: t = 0 all there … 6 only the bones. Between two stations the parts of the uppermost layer leave one after the other, the outermost first: the calf shows its deep muscles
  strip(t, live){ const D = this.def.layers, P = this.def.parts, k = Math.floor(t + 1e-6), f = t - k; this.own(s => { s.shell = s.less = null; s.also = new Set(); const gen = s.asked.has('genital'); D.forEach((l, i) => { const at = PEEL.findIndex(g => g.includes(l.id)); s.layer[i] = l.id === 'attach' ? OFF : l.id === 'genital' && !gen ? OFF : at >= k ? ON : OFF; }); s.asked.delete('skin'); s.thin = null; if(f > .01){ const L = this.queue(k); s.thin = new Set(L.slice(0, Math.round(L.length * f))); } if(k > 2 && k < 6) s.thin = new Set([...(s.thin || []), ...this.apron]); s.strip = t; }, live); }
  // the greater omentum hangs before the bowels and hides them all: it goes with the last of the muscles
  get apron(){ const c = byName('Greater omentum', this.def); return c < 0 ? [] : this.m.byConcept[c]; }
  queue(k){ const Q = this.m.queue ||= []; if(!Q[k]){ const on = new Set(PEEL[k].map(id => this.at(id))), P = this.def.parts, d = new Map(); P.forEach((p, i) => { if(on.has(p.L)) d.set(p.c, Math.min(d.get(p.c) ?? 9, p.pl ?? 1)); }); Q[k] = P.map((p, i) => i).filter(i => on.has(P[i].L)).sort((a, b) => d.get(P[a].c) - d.get(P[b].c) || P[a].c - P[b].c); if(k === 2) Q[k].push(...this.apron); } return Q[k]; }
  // back to the round layer all of it began with; what was taken off comes back, too
  un(){ const s = this.s, id = s.round === 'own' ? OWN.from : s.round; this.keep(); s.cut = new Set(); s.order = []; s.soft = new Set(); s.solo = s.glass = null; this.round(id); this.emit('own'); }
  // the uppermost station that is seen, and the round layer whose picture gets the ring
  get top(){ const s = this.s, on = id => s.layer[this.at(id)] !== OFF, of = few => PEEL.findIndex(g => g.some(id => !few.includes(id) && on(id))), k = of(['heart', 'genital', 'sense']); return k < 0 ? of([]) : k; }   // the eyes are there with the muscles and with the bones: they alone make no layer of nerves
  // how many parts of every layer are meant to be seen: the pale shell round vessels and nerves is no part of the answer
  tally(){ const m = this.m, s = this.s, n = new Uint16Array(this.def.layers.length); this.def.parts.forEach((p, i) => { if(m.alT[i] > .03 && !this.shelled(p.L) && !(s.under && s.under.has(i))) n[p.L]++; }); return n; }
  // the parts that keep their colour while everything else turns to porcelain; null: everything has its colour
  // clay: nothing keeps its colour
  hold(list, clay){ const s = this.s; s.sel = list ? [...list] : []; s.held = list && list.length ? new Set(list) : clay ? new Set() : null; if(this.m.marks) this.apply(); else this.chalk(); this.emit('hold'); }
  // what stands around the list turns to glass, all over the same; null: solid again
  glass(list){ const s = this.s; if(!list === !s.glass) return; this.keep(); s.glass = list ? new Set(list) : null; this.apply(); this.emit('glass'); }
  gone(list){ this.keep(); for(const i of list) if(!this.s.cut.has(i)){ this.s.cut.add(i); this.s.order.push(i); } this.apply(); this.emit('take'); }
  back(list){ this.putBack(list); }
  // what lies over the held parts goes, they themselves are there even if their layer is off; nothing of it is kept for 撤销, the page says it again every time
  // clear: round it only the bones are left, as glass that is this much there (0..1), without the reader having asked for it
  bare(list, off, marks, clear){ const s = this.s; s.win = { show: new Set(list), hide: new Set(off), faint: false, clear: clear || 0 }; s.marks = marks || null; this.apply(); }
  // everything the reader has changed on the body is put back in one step
  allBack(){ const s = this.s; this.keep(); s.cut = new Set(); s.order = []; s.soft = new Set(); s.solo = null; s.glass = null; this.m.drag.fill(0); this.m.targets(); this.apply(); this.emit('take'); }
  // the first light copy is porcelain, a layer brings its colour with it (start.js)
  pale(f){ this.unready = f; this.chalk(); }
  // is this layer only there as the shell round vessels, nerves or organs?
  shelled(k){ const s = this.s; return !!s.shell && s.shell.has(k) && s.layer[k] === OFF; }
  chalk(now){ if(!this.m) return; const m = this.m, s = this.s, h = s.held, u = this.body && this.unready, P = this.def.parts, f = i => h ? h.has(i) || this.marked && this.marked.has(i) ? 0 : 1 : s.clay || u && u(i) || this.shelled(P[i].L) || s.under && s.under.has(i) ? 1 : 0; if(m.setChalk) m.setChalk(f, now); else this.dim(f); if(h && h.size) this.stage.through(true); else if(u || !this.body) this.stage.through(false); this.stage.invalidate(); }   // (left on after a held part: while it goes back everything has its colour again, and then it means nothing)
  // until the engine has its porcelain: the same grey for everything that is not held
  dim(f){ const m = this.m; m.grey ||= new Uint8Array(m.N); const g = hex2lin('#c9ccd1'); for(let i = 0; i < m.N; i++){ const v = f(i) ? 1 : 0; if(v === m.grey[i]) continue; m.grey[i] = v; const c = !v && m.customColor && m.customColor(i); v ? m.setColor(i, g) : c ? m.setColor(i, hex2lin(c)) : m.setColor(i); } m.moving = true; }

  // ---- visibility ----------------------------------------------------------------------------------------------
  apply(){
    const { m, s, def } = this, P = def.parts, solo = s.solo, marked = new Set();
    // Skin that nobody has asked for by its eye, or picked, gives way from the waist to the thigh (stage.modest). What then shows is muscle, ligament and bone; where they are off they stand there in porcelain and count as nothing
    const skin = this.body && s.layer[this.at('skin')] !== OFF && !s.half, veil = this.body && !(skin && s.asked.has('skin')) && (skin || s.win), under = skin && veil ? new Set() : null, flesh = under && new Set(['muscle', 'ligament', 'bone'].map(id => this.at(id)));
    if(this.body && this.stage.modest && this.stage.model === m) this.stage.modest(veil ? new Set(s.win ? s.win.show : []) : null);
    if(s.marks) for(const q of s.marks) marked.add(q);   // the fields where a muscle is attached, only when a page asks for them (在骨头上看)
    for(let i = 0; i < m.N; i++){
      const p = P[i], ls = s.layer[p.L], l = def.layers[p.L]; let a = ls === ON ? 1 : ls === GHOST ? (l.ghost && !p.op ? l.ghost : .16) : 0;
      if(p.L === this.attachL && ls !== ON) a = marked.has(i) ? 1 : 0; if(!a && this.shelled(p.L)) a = .8; const low = under && a < .5 && flesh.has(p.L) && /^(trunk|leg)/.test(p.r) && p.ce[1] - p.sz[1] / 2 < 1.1 && p.ce[1] + p.sz[1] / 2 > .54; if(low) a = 1;
      if(s.half && this.body) a = Math.min(a, this.halfOf(p));
      if(s.peel > 0 && p.pl < s.peel && p.L !== this.attachL) a = 0;
      if(s.also.size && s.also.has(i)) a = 1; if(s.less && s.less.has(i) || s.thin && s.thin.has(i)) a = 0;
      if(s.win) a = s.win.show.has(i) ? 1 : s.win.hide.has(i) ? 0 : s.win.faint ? Math.min(a, this.context(p)) : a;
      if(s.soft.has(i)) a = Math.min(a, s.mist || .2); if(s.glass && !s.glass.has(i)) a = Math.min(a, .3); if(s.win && s.win.clear && !s.win.show.has(i)) a = l.id === 'bone' && !s.win.hide.has(i) ? s.win.clear : 0;
      if(solo){ if(solo.has(i) || marked.has(i)) a = 1; else a = s.ctx ? Math.min(a, this.context(p)) : 0; }
      if(s.cut.has(i)) a = 0; if(low && a > 0) under.add(i);
      m.setAlpha(i, a);
    }
    m.mist = this.body && s.mist ? s.soft : null; this.marked = marked; s.under = under; if(m.marks) this.paintMarks(marked);
    this.chalk(); this.emit('view');
  }
  // faint surroundings while one structure is looked at on its own
  context(p){ if(!this.body) return .07; const id = this.def.layers[p.L].id; return id === 'bone' ? .13 : 0; }
  // opening picture: one side in its skin and muscles, the other opened down to bones, vessels, nerves and organs
  halfOf(p){ const id = this.def.layers[p.L].id; if(/omentum/.test(this.def.concepts[p.c][2])) return 0;   // it hangs before the bowels like an apron
    const left = p.s ? p.s === 'l' : p.ce[0] > .004, y = p.ce[1]; if(id === 'skin') return p.s === 'r' && (y > 1.47 || y < .56 || p.r === 'handR') ? 1 : 0; if(id === 'fascia' || id === 'bursa') return 0; if(id === 'muscle') return left ? 0 : 1; return 1; }
  // a window: the wanted parts on, and only what lies in front of them off; everything else stays as the reader left it
  // with `faint` the rest is only hinted at: for something that runs through the whole body
  window(show, hide, faint){ const s = this.s; if(s.solo && !show.every(i => s.solo.has(i))) s.solo = null; for(const i of show){ if(s.cut.has(i)) this.put(i); s.soft.delete(i); } s.win = { show: new Set(show), hide: new Set(hide), faint: !!faint }; this.m.targets(); this.apply(); }
  unwindow(quiet){ if(!this.s.win) return; this.s.win = null; if(!quiet) this.apply(); }
  layer(L, v){ this.keep(); this.s.win = null; this.s.also.clear(); this.s.layer[L] = v; if(this.s.half) this.s.half = false; this.apply(); }
  layers(map){ this.keep(); this.s.win = this.s.less = null; this.s.also.clear(); this.def.layers.forEach((l, i) => { if(l.id in map) this.s.layer[i] = map[l.id]; else if('*' in map && l.id !== 'attach') this.s.layer[i] = map['*']; }); this.s.half = false; this.apply(); }
  // one structure on its own, everything else gone; null: the others come back
  only(list){ const s = this.s; if(!list === !s.solo) return; this.isolate(list); }
  lone(L){ const s = this.s, one = s.layer[L] === ON && s.layer.every((v, i) => i === L || v === OFF); this.keep(); s.win = null; s.also.clear(); s.layer = Uint8Array.from(this.def.layers, (l, i) => one ? (l.off ? OFF : ON) : i === L ? ON : OFF); s.half = false; this.apply(); }
  peel(v, live){ if(!live) this.keep(); this.s.win = null; this.s.peel = v; this.s.half = false; this.apply(); }
  isolate(list){ this.keep(); this.s.solo = list && list.length ? new Set(list) : null; if(list) for(const i of list) this.put(i); this.apply(); this.emit('solo'); }
  soften(list){ this.keep(); const all = list.every(i => this.s.soft.has(i)); for(const i of list) all ? this.s.soft.delete(i) : this.s.soft.add(i); this.apply(); }
  // take a part off the body: it lifts away along its own direction and fades
  take(list){ this.keep(); const m = this.m, u = m.unitScale(); for(const i of list){ if(this.s.cut.has(i)) continue; this.s.cut.add(i); this.s.order.push(i); const e = this.def.parts[i].ex || [0, 0, 1], l = Math.hypot(...e) || 1, k = Math.min(l * .5, u * .16) / l; for(let q = 0; q < 3; q++) m.drag[i*3+q] += e[q] * k; } m.targets(); this.apply(); this.emit('take'); }
  // lay parts beside the body, in front of it, where they stay: c = from the model to the camera, right = to the right in the picture. Returns where to look: the gap and the part together
  aside(list, c, right){
    this.keep(); const m = this.m; for(const i of list){ this.s.cut.delete(i); this.s.soft.delete(i); } this.s.order = this.s.order.filter(i => !list.includes(i)); m.targets(); const b = m.bounds(list), r = b.radius, p = b.center, dot = (a, q) => a[0] * q[0] + a[1] * q[1] + a[2] * q[2], P = [p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]];
    const s = dot(P, right) < -r * .15 ? -1 : 1, out = this.body ? Math.max(0, .17 + r - dot([P[0], 0, P[2]], c)) : r * .5, d = [0, 1, 2].map(q => c[q] * out + right[q] * s * r * 2.3); for(const i of list) for(let q = 0; q < 3; q++) m.drag[i*3+q] += d[q];
    m.targets(); this.apply(); this.emit('take'); return { was: P, d, r };
  }
  put(i){ this.s.cut.delete(i); this.s.order = this.s.order.filter(x => x !== i); for(let q = 0; q < 3; q++) this.m.drag[i*3+q] = 0; }
  putBack(list){ this.keep(); if(!list){ list = [...this.s.cut]; for(let i = 0; i < this.m.N; i++) if(this.moved([i])) list.push(i); } for(const i of list) this.put(i); this.m.targets(); this.apply(); this.emit('take'); }
  moved(list){ return list.some(i => this.m.drag[i*3] || this.m.drag[i*3+1] || this.m.drag[i*3+2]); }
  // bring a hidden structure into view: its layer on, and everything lying over it peeled off
  reveal(list, peel = true){
    const s = this.s, P = this.def.parts; this.keep(); s.win = null; let d = 1; for(const i of list){ if(s.layer[P[i].L] !== ON) s.layer[P[i].L] = ON; if(s.cut.has(i)) this.put(i); s.soft.delete(i); if(P[i].pl !== undefined && P[i].pl < 90) d = Math.min(d, P[i].pl); }
    if(s.solo && !list.every(i => s.solo.has(i))) s.solo = null; s.half = false; if(peel) s.peel = d <= .02 ? 0 : Math.max(0, d - .004); else if(s.peel > d) s.peel = d - .004; this.m.targets(); this.apply(); this.emit('reveal');
  }
  visible(i){ return this.m.alT[i] > .03; }

  // ---- taking the whole thing apart ----------------------------------------------------------------------------
  explode(mode, k, quiet){
    const m = this.m, s = this.s; s.ex = { mode, k }; if(mode === 'system') this.columns(); m.setExplode({ radial: mode === 'radial' ? k : 0, system: mode === 'system' ? k : 0, region: mode === 'region' ? k : 0 }); if(!quiet){ this.stage.invalidate(); this.emit('explode'); }
  }
  // visible layers next to each other
  columns(){
    const m = this.m, d = this.def, on = d.layers.map((l, i) => i).filter(i => this.s.layer[i] !== OFF && d.layers[i].id !== 'attach'), w = on.map(i => { let a = 1e9, b = -1e9; for(const q of m.byLayer[i]){ const p = d.parts[q]; if(m.alT[q] < .01) continue; a = Math.min(a, p.ce[0] - p.sz[0] / 2); b = Math.max(b, p.ce[0] + p.sz[0] / 2); } return b > a ? [a, b] : null; });
    const gap = m.unitScale() * .12, total = w.reduce((s, x) => s + (x ? x[1] - x[0] + gap : 0), -gap); let x = -total / 2; d.columns = {}; on.forEach((L, k) => { if(!w[k]) return; d.columns[L] = { x: x - w[k][0] }; x += w[k][1] - w[k][0] + gap; });
  }
  shift(list, d){ const D = this.m.drag; for(const i of list) for(let q = 0; q < 3; q++) D[i*3+q] += d[q]; this.m.targets(); for(const i of list) for(let q = 0; q < 3; q++) this.m.off[i*3+q] = this.m.offT[i*3+q]; this.m.dirty = true; this.stage.invalidate(); }
  home(list){ this.keep(); for(const i of list) for(let q = 0; q < 3; q++) this.m.drag[i*3+q] = 0; this.m.targets(); this.stage.invalidate(); this.emit('view'); }

  // a group taken apart where it stands: its parts step away from each other, the body round them stays
  // level: a whole limb only spreads sideways, or the feet would stand under the floor
  spread(list, now, level){ const s = this.s, m = this.m, D = m.drag; if(!list && !s.apart) return; for(const i of s.apart || []) for(let q = 0; q < 3; q++) D[i*3+q] = 0; s.apart = list ? [...list] : null; if(list) for(const i of list){ const e = this.def.parts[i].ex || [0, 0, 0]; for(let q = 0; q < 3; q++) D[i*3+q] = level && q === 1 ? 0 : e[q] * .45; } m.targets(); if(now) for(const i of s.apart || []) for(let q = 0; q < 3; q++) m.off[i*3+q] = m.offT[i*3+q]; this.stage.invalidate(); }

  // ---- picking -------------------------------------------------------------------------------------------------
  select(list, why, group){ const s = this.s; s.sel = list || []; s.group = group ?? null; s.held = s.sel.length ? new Set(s.sel) : null; if(this.m.marks) this.apply(); else this.chalk(); this.stage.invalidate(); this.emit(why || 'select'); }
  hover(list){ if(this.m.setHi(list, 1)) this.stage.invalidate('hi'); }
  // a scene can keep the closed front half, or something that comes only later, in layers that are off: of a name that is also drawn in a layer that is on, only those parts are meant
  lit(list, layer = this.s.layer, own = -1){ const on = i => this.def.parts[i].L === own || layer[this.def.parts[i].L] !== OFF; return this.body || !list.some(on) ? list : list.filter(on); }
  // everything that belongs to the picked name; on the body one side at a time
  mates(i, side = true){ const p = this.def.parts[i], all = this.lit(this.m.byConcept[p.c].filter(q => this.def.parts[q].L === p.L || p.L !== this.attachL && this.def.parts[q].L !== this.attachL), undefined, p.L); return side && this.body && p.s ? all.filter(q => this.def.parts[q].s === p.s) : all; }

  // ---- colours -------------------------------------------------------------------------------------------------
  colors(mode){
    const m = this.m, d = this.def, s = this.s, r = this.body && roundOf(s.round), of = r && r.of.length ? new Set(r.of) : null; s.color = mode; s.dyed = mode + s.round; const f =   // every part its own colour: only what the round layer is about, tendons and bones stay white
      mode === 'system' ? i => systemColor(d.layers[d.parts[i].L].id) : mode === 'action' ? i => d.layers[d.parts[i].L].id === 'muscle' ? ACTION[d.parts[i].act] || '#b9b3a8' : null : mode === 'part' ? i => of && !of.has(d.layers[d.parts[i].L].id) ? null : DYE[dyes(d)[d.parts[i].c]] : null;
    m.customColor = f; for(let i = 0; i < m.N; i++){ const c = f && f(i); c ? m.setColor(i, hex2lin(c), mode !== 'system' && this.body ? hex2lin(d.parts[i].colB || m.tissue[d.parts[i].t[1]].hex) : null) : m.setColor(i); } if(m.marks) this.paintMarks(new Set()); m.moving = true; this.stage.invalidate(); this.emit('color');
  }
  // origin red, insertion blue: the convention of every anatomy plate
  paintMarks(on){ for(const i of on) this.m.setColor(i, hex2lin(this.def.parts[i].role === 'o' ? '#e5392f' : '#2f6fe0')); }
}
