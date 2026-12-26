// Puts the page together: the stage and its models, what a press on anything with data-go or data-act leads to, the keys. What a state looks like and says stands in the modules that own its address.
import { Stage } from '../engine/stage.js';
import { Model } from '../engine/model.js';
import { Section } from '../engine/section.js';
import { loadScene, groundOf } from '../engine/scene-loader.js';
import { BodyMotion } from '../engine/body-motion.js';
import { net } from '../engine/loader.js';
import { $, store, coarse, calm, mb } from './dom.js';
import { db } from './data.js';
import { View } from './view.js';
import { app, shell, frame, L } from './shell.js';
import { route } from './route.js';
import { bar } from './bar.js';
import { words, act } from './words.js';
import { begin, stream, soon, offline } from './start.js';
import { tidy } from './room.js';
import { hand, token } from './hand.js';
import { names } from './names.js';
import { search } from './search.js';
import { shots } from './shots.js';
import './share.js'; import './column.js'; import './layers.js'; import './open.js'; import './apart.js'; import './cut.js'; import './way.js'; import './contents.js'; import './moves.js'; import './tours.js'; import './quiz.js';

Object.assign(app, {
  route, shell, bar, hand, shots, words, act, search, L,   // for the tools that measure the page
  async boot(){
    app.theme(store.get('theme') === 'dark' ? 'dark' : 'light', true); document.documentElement.classList.toggle('calm', store.get('motion') === 'less'); frame();
    let st; try { st = app.stage = new Stage($('#gl')); } catch(e){ console.warn(e); return app.flat(); }
    if(coarse()) st.maxPR = 1.75; app.view = new View(st); app.section = new Section(st); st.dark(document.documentElement.classList.contains('dark')); st.resize(); place(); hand.start(); names.start();
    st.on('settled', reach); st.on('lost', gone); st.on('restored', () => { clearTimeout(goneT); shell.tell('', { stay: true }); st.buildTargets(st.fullW, st.fullH); route.again('now'); }); addEventListener('resize', () => { st.resize(); place(); });
    app.view.on(() => { if(app.section.on) recut(); }); st.on('settled', () => { const s = app.section; if(s.on && s.stale2){ s.stale2 = false; s.apply(); } });
    return begin();
  },
  // without WebGL 2 questions and 目录 still work, with pictures
  async flat(){ app.dead = true; const { loadIndex, loadBody } = await import('./data.js'); await Promise.all([loadIndex(), loadBody()]).catch(() => {}); route.on('body', () => ({ tool: 'whole', lay: 'words', column: db.body && { kind: 'layers', at: 'muscle' }, words: words.lost('webgl'), up: '', key: 'lost' })).on('scene', ([id]) => ({ tool: 'micro', lay: 'words', column: null, still: id, words: words.scene(id), up: 'index/' + db.byId.get(id).level, key: 'still ' + id }));
    shell.on('show', p => { const s = $('#stage').style; p.still ? (s.setProperty('--still', `url("${new URL(`./pic/k-${p.still}.webp`, document.baseURI)}")`), s.setProperty('--fit', 'min(72%, 560px) auto')) : (s.removeProperty('--still'), s.removeProperty('--fit')); }); await route.start(); document.documentElement.classList.add('ready'); },

  // ---- the body; how it comes in is told in start.js -------------------------------------------------------------
  makeBody(def){
    def.radius = 1; def.zh = '人体'; def.level = 'body'; def.cam = { dir: [-.5, .055, 1], margin: 1.03, box: { center: [0, .885, 0], size: [.74, 1.78, .3], radius: .98 } }; def.layers.find(l => l.id === 'attach').off = true; def.layers.find(l => l.id === 'fascia').off = true;
    const m = new Model(def); m.speed = 5; m.byConcept = def.concepts.map(() => []); def.parts.forEach((p, i) => m.byConcept[p.c].push(i)); app.models.set('body', m); m.loaded = new Set(); m.motion = new BodyMotion(app.stage, m);
    def.parts.forEach((p, i) => { const id = def.layers[p.L].id, breath = p.r === 'trunk' && !/^(attach)$/.test(id) || ['armL', 'armR', 'neck'].includes(p.r) && p.ce[1] > 1.16 && Math.abs(p.ce[0]) < .2; m.cls[i] = (breath ? 1 : 0) | (id === 'heart' || /coronary|cardiac vein|Coronary sinus|Aorta|Pulmonary trunk|interventricular|vena cava/i.test(def.concepts[p.c][2]) && Math.hypot(p.ce[0] - .015, p.ce[1] - 1.24, p.ce[2] - .04) < .09 ? 2 : 0); });
    return m;
  },
  stream(){ return app.streaming ||= stream(); },

  // ---- models ------------------------------------------------------------------------------------------------------
  // asked for twice (the button goes down, then it is clicked) it is made once; onBytes counts what has come, also what was fetched ahead
  async model(id, onBytes){
    if(app.models.has(id)) return app.models.get(id); const C = app.coming ||= new Map(); let j = C.get(id);
    if(!j){ C.set(id, j = { n: 0, ls: new Set() }); j.p = app.make(id, n => { j.n = n; for(const f of j.ls) f(n); }).finally(() => C.delete(id)); } if(onBytes){ j.n && onBytes(j.n); j.ls.add(onBytes); } return j.p;
  },
  async make(id, onBytes){ const m = await loadScene(app.stage, './data/', `scenes/${id}.json`, { onBytes }); m.done = true; app.models.set(id, m); tidy(app, id); return m; },
  // the model that is drawn and that everything asks: view, section, names
  stand(m){ const st = app.stage, old = app.view.m; if(old === m) return m; m.seen = performance.now(); if(old && old.motion && old.motion.on) old.motion.play(false); if(app.section.on) app.section.set({ on: false }); st.setModel(m); app.section.attach(m); app.view.attach(m); st.ground(m.def.id === 'body' ? '' : groundOf(m.def.id), 0); st.porcelain(); document.documentElement.dataset.level = m.def.level; shell.emit('model', m); return m; },
  // shell.show calls this when the page needs another model than the one that stands there. While it is on its way everything else that loads waits, and after a moment the page says so
  async open(id, p, here){
    const st = app.stage, known = app.models.has(id), S = db.byId.get(id), all = S && S.bytes || 1; let f = 0, said = 0; if(!known) net.hold();
    const say = () => { said = 1; p.waiting = true; shell.words(words.wait(id, f)); app.fly.wait(id, f); }, T = known ? 0 : setTimeout(() => here() && say(), soon(id) ? 700 : 260), tick = n => { f = Math.min(1, n / all); if(said && here()){ const e = $('#text [data-left]'); if(e) e.textContent = `正在取，还差 ${mb(all * (1 - f))}`; app.fly.wait(id, f); } };
    try { const m = await app.model(id, tick); clearTimeout(T); if(!here()) return null; p.waiting = false; const first = !st.model; const fl = !first && await app.fly.out(id); if(!here()){ fl && app.fly.lost(fl); return null; }
      app.stand(m); if(p.stage) p.stage(st, app.view, 'now'); m.snap(); if(!first) app.fly.in(); else { st.fade = st.fadeT = 1; app.fly.rest(); } return m; }   // the flight through the scales: way.js
    catch(e){ clearTimeout(T); console.warn(e); app.fly.failed(id); if(here()){ const again = () => { removeEventListener('online', again); if(here()) route.again(); }; act.again = () => route.again(); addEventListener('online', again); shell.words(words.sceneLost(id, offline())); } return null; } finally { if(!known) net.free(); }
  },
  // one sensible way from the body down to a scene, used when a scene is opened directly
  pathTo(id){ const path = [id]; let k = id; for(let g = 0; g < 8 && k !== 'body'; g++){ const s = db.byId.get(k), up = s && (s.up.find(u => u[0] === 'body') || s.up.find(u => u[0] !== k && !path.includes(u[0]))); if(!up) break; k = up[0]; path.unshift(k); } if(path[0] !== 'body') path.unshift('body'); return path; },
  get trail(){ return app.view && app.view.def ? app.pathTo(app.view.def.id) : ['body']; },
  theme(t, first){ const dark = t === 'dark'; document.documentElement.classList.toggle('dark', dark); $('meta[name="theme-color"]').content = dark ? '#17191e' : '#f5f6f8'; if(!first){ store.set('theme', dark ? 'dark' : 'light'); app.stage && app.stage.dark(dark, 300); } },
});
// the graphics card has been taken away (another program, a computer that slept): it is said until it is back; words, lists and addresses go on without it. After a while there is a way to start anew at the same place
let goneT = 0; function gone(){ const t = '显卡暂停了画面，正在恢复。'; shell.tell(t, { stay: true }); clearTimeout(goneT); goneT = setTimeout(() => app.stage.lost && shell.tell('显卡暂停了画面，文字和列表照样能用。', { stay: true, act: () => location.reload(), label: '重新载入' }), 5000); }
// the cut face follows parts that fade or move
let rt = 0; function recut(){ const s = app.section; s.stale2 = true; if(rt) return; const t0 = performance.now(), f = () => { s.on && s.apply(); rt = performance.now() - t0 < 900 ? setTimeout(f, 140) : 0; }; rt = setTimeout(f, 90); }
// where the light falls, the point the hand turns the figure round, and the room the names have
function place(){ const st = app.stage; if(!st) return; const p = shell.now, full = p && p.lay === 'full', x = L.ph ? (p && p.lay !== 'home' ? L.W / 2 : (L.W - 52) / 2) : full ? L.W / 2 : L.axis; st.axis(x); st.centre = [x, L.ph && p && p.lay !== 'home' ? L.V(236) : L.low ? 158 : (L.H - 104 * L.u) / 2 + 12 * L.u]; st.setInset({ l: full ? 0 : L.left, r: full ? 0 : L.W - L.right, t: L.ph ? 60 : L.low ? 8 : 72 * L.u, b: L.H - (L.ph && p && p.lay !== 'home' ? L.cl - 20 : L.feet) }, false); }
shell.on('show', place).on('layout', place);
// the picture stands: does the figure reach under the words or under the column? The pick picture tells it, whatever the hand has done
function reach(){ const st = app.stage, p = shell.now, b = st.idBuf, W = st.iw, H = st.ih; if(L.ph || !p || !b || !['home', 'words'].includes(p.lay)) return; const any = (x0, x1, y0, y1) => { for(let y = y0; y < y1; y += 5) for(let x = Math.max(0, x0); x < Math.min(W, x1); x += 5){ const o = ((H - 1 - y) * W + x) * 4; if(b[o] | b[o+1]) return true; } return pale(x0, x1, y0, y1); }, pale = (x0, x1, y0, y1) => { const v = app.view, m = v.m; if(!v.body || !v.s.shell) return false; for(let i = 0; i < m.N; i++){ if(m.alT[i] < .1 || !v.shelled(m.parts[i].L)) continue; const g = m.partGeometry(i); if(!g) continue; for(let k = g.v0 * 3, e = k + g.vn * 3, n = Math.max(1, g.vn / 24 | 0) * 3; k < e; k += n){ const q = st.project([g.pos[k] + m.off[i*3], g.pos[k+1] + m.off[i*3+1], g.pos[k+2] + m.off[i*3+2]]); if(q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1) return true; } } return false; };   /* the pale body round organs and vessels is not in the picture of the numbers */ shell.over(any(Math.round(L.right) + 6, W, 0, H)); if(L.W < 1181 || L.short || !app.view.body) shell.under(any(0, Math.round(L.left) - 6, 0, H - 90)); }

// ---- presses -----------------------------------------------------------------------------------------------------------
// data-go: an address. What is looked at now goes with it, so a part picked in one layer stays in that layer. data-act: a deed of words.js act{}
addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-go], [data-act], #home, #list, #askb, #shutb, #wipe'); if(!b || b.disabled) return; const v = app.view;
  if(b.dataset.act){ const f = act[b.dataset.act]; return f ? f(b, e) : undefined; } if('go' in b.dataset) return route.go(b.dataset.go, { state: v && v.s && v.body ? { layer: v.s.round, ...(shell.now.list ? { part: token(shell.now.list) } : {}) } : route.here().state.part ? { part: route.here().state.part } : {} });
  if(b.id === 'home') return route.go(''); if(b.id === 'list') return shell.now.lay === 'index' ? route.out() : route.go('index/organ'); if(b.id === 'shutb') return route.out(); if(b.id === 'askb') return search.open(); if(b.id === 'wipe') return search.wipe();
});
Object.assign(act, {
  undo(){ if(app.view.undo()){ shell.tell(''); route.again(); } }, restore(){ app.view.allBack(); route.again(); shell.tell('都放回去了', { undo: () => act.undo() }); },
});
// ---- keys (spec, section 10); arrows, wheel and fingers over the picture: hand.js -------------------------------------------
addEventListener('keydown', e => {
  const t = e.target, typing = t.matches && t.matches('input:not([type=range]), textarea'), P = shell.now, v = app.view; if(e.defaultPrevented || !P) return;
  if((e.metaKey || e.ctrlKey) && !e.altKey){ if(e.key === 'k'){ e.preventDefault(); search.open(); } else if(e.key === 'z' && !typing){ e.preventDefault(); act.undo(); } return; } if(typing || e.altKey) return;
  if(P.press && P.press(e) === true) return e.preventDefault(); const held = v && v.s && v.s.sel.length, k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if(k === '/'){ e.preventDefault(); search.open(); } else if(k === 'Escape'){ if(bar.isOpen && P.base) bar.open(false); else route.out(); }
  else if(k === 'r'){ v && v.body && act.restore(); route.go(''); } else if(k === 'n') act.names && act.names();
  else if(held && k === 'e') act[P.word === 'out' ? 'home' : 'pull'] && act[P.word === 'out' ? 'home' : 'pull'](); else if(held && (k === 'x' || k === 'Delete' || k === 'Backspace')) act.gone && act.gone(); else if(held && k === 'i') act.solo && act.solo(); else if(held && k === 'g') act.glass && act.glass(); else if(k === 'f' && held) hand.near();
  else if((k === '[' || k === ']') && act.layer) act.layer(k === ']' ? 1 : -1); else if(k === '+' || k === '=') shots.nearer(null, null, 1.35); else if(k === '-') shots.nearer(null, null, 1 / 1.35); else return;
});
window.atlas = app; app.boot();
