// The address says what is shown, and nothing else does: every step of the reader is an entry in the history, so the browser's keys walk through all of them.
// A module says which first word is its own: route.on('part', (args, state) => Page). A question is never written into the address, it may be about somebody's illness: it travels in the state.
import { db } from './data.js';
import { app, shell } from './shell.js';

const makers = new Map(); let here = { address: '', word: 'body', args: [], state: {} };
// how deep a state lies, to know whether the entry before is a way out of it (spec, section 12)
const LV = ['body', 'organ', 'tissue', 'cell', 'organelle', 'molecule'], TOP = new Set(['ask', 'index', 'tour', 'quiz']), ROW = new Set([...TOP, 'joint', 'move']);   // ROW: one stands beside the other. Whoever has gone through five joints wants out of the joints with one step, not back through all five
const depth = a => { const [w, ...r] = parse(a); if(w === 'body' || !w) return 0; if(TOP.has(w)) return 0; if(w === 'surgery') return r[0] ? 21 : 20; const d = { layer: 1, view: 1, names: 1, tint: 1, apart: 1, cut: 1, half: 1, move: 1, joint: 1, layers: 2, group: 3, part: 4, out: 5 }[w]; if(d) return d + (w === 'apart' && r[0] ? .5 : w === 'layer' && r[1] ? r[2] ? .7 : .5 : 0); const s = db.byId.get(w); return s ? 10 + LV.indexOf(s.level) + ({ parts: .2, apart: .2, cut: .2, move: .2, part: .5 }[r[0]] || 0) : 0; };
// one section and the next: another height, plane or film is no step of its own, so one step back leads out of 剖切. The same for a system that stands open: 按部位 or 向四周, one step back closes it
const cutting = a => { const [w, k, way, block] = parse(a); return w === 'cut' ? w : k === 'cut' ? w + '/cut' : w === 'layer' && way && !block ? k + '/open' : ''; };
const parse = a => { try { a = decodeURIComponent(a); } catch {} return a.replace(/^#/, '').split('/').filter((x, i) => x || !i); };
// without 3D (app.dead) only the first page, questions, 目录 and the scenes as a picture with words work
const make = (address, state) => { const [w, ...args] = parse(address), word = w || 'body'; if(app.dead && !/^(body|ask|index)$/.test(word) && (makers.has(word) || !db.byId.has(word))) return null; const f = makers.get(word) || (db.byId.has(word) && makers.get('scene')), p = f && (makers.has(word) ? f(args, state) : f([word, ...args], state)); return typeof p === 'string' ? p : p ? Object.assign(p, { word: makers.has(word) ? word : 'scene', address }, app.dead && { dead: true, flat: p.lay !== 'index', scene: null }) : null; };

// a link that was passed on: what stands behind the address (share.js) goes into the state of the entry, and out of the address bar
let extra = null; const arrive = (a, state) => { const i = a.indexOf('?'); if(i < 0) return [a, state]; const s = { ...state, ...(extra ? extra(a.slice(i + 1), a.slice(0, i)) : {}) }; a = a.slice(0, i); history.replaceState(s, '', a ? '#' + a : location.pathname + location.search); return [a, s]; };

export const route = {
  extra(f){ extra = f; },
  on(word, f){ makers.set(word, f); return route; },
  here: () => here,
  // state: what belongs to the entry but not into the address (a question, the side one looks from); how: 'now' without a movement
  go(address = '', { replace, state = {}, how } = {}){
    address = String(address).replace(/^#/, ''); const S = history.state || { i: 0 }, w = parse(address)[0], again = address === here.address && !state.ask, r = replace || again || cutting(address) && cutting(address) === cutting(here.address) || TOP.has(w) && w === here.word && w === 'index';   // chapters of 目录 are one place
    const s = r ? { ...S, ...state } : { i: S.i + 1, from: here.address, open: ROW.has(w) && w === here.word ? S.open : S.i, ...state };
    history[r ? 'replaceState' : 'pushState'](s, '', address ? '#' + address : location.pathname + location.search); return show(address, s, how);
  },
  // one step out: where the reader came from if that is not deeper than here, else what lies around it. A page that was itself reached by such a step outwards (rose) leads further out, never back in
  out(){
    if(shell.now && shell.now.close) return shell.now.close(); const S = history.state || { i: 0 }, p = shell.now || {}, up = () => route.go(p.up || '', { state: { rose: true } }); if(S.rose) return here.address || p.up ? up() : undefined; if(ROW.has(here.word)) return S.i > 0 && S.open !== undefined ? history.go(S.open - S.i || -1) : up();
    if(S.i > 0 && S.from !== undefined && S.from !== here.address && depth(S.from) <= depth(here.address)) return history.back(); if(here.address || p.up) up();
  },
  // the same state made anew: its words or numbers changed
  again(how){ const p = make(here.address, here.state); return typeof p === 'string' ? show(here.address, here.state, how) : p && shell.show(p, how); },
  start(){ const s = history.state; if(!s || s.i === undefined) history.replaceState({ i: 0 }, ''); addEventListener('popstate', () => { let st = history.state; if(!st || st.i === undefined){ st = { i: (last || 0) + 1, from: here.address, open: last }; history.replaceState(st, ''); } const [a, x] = arrive(location.hash.slice(1), st); show(a, x, x === st ? undefined : 'now'); }); const [a, x] = arrive(location.hash.slice(1), history.state); return show(a, x, 'now'); },
};
let last = 0;
function show(address, state, how){
  let p = make(address, state || {}); if(typeof p === 'string'){ history.replaceState(state, '', '#' + p); return show(p, state, how); }   // a maker may point to another address
  if(!p){ address = ''; history.replaceState(state, '', location.pathname + location.search); p = make('', {}); }   // an address that names nothing opens home, without a message
  const w = parse(address); last = (state && state.i) || 0; here = { address: address.replace(/^body$/, ''), word: p.word, args: w.slice(1), state: state || {} }; return shell.show(p, how);
}
