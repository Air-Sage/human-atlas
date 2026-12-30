// How the page fills: first a light copy of what the opening picture shows (first.pack, one file of 1.1 MB, made by tools/node/first.mjs), so that the body stands there in porcelain and can be
// turned after a second or two; then the texts about it; then every layer in full, with its colour, those in sight first and one that the reader asks for before all others;
// last, when nobody does anything, the finder. While a scene is on its way all of this stands still. What fails is tried again, then said, with a way to repeat it.
import { $, h, light, coarse, mb, store } from './dom.js';
import { db, loadIndex, loadBody, cards, below, into, roundOf } from './data.js';
import { fetchBytes, decode, again, json, net, instances } from '../engine/loader.js';
import { fetchScene, isHere } from '../engine/scene-loader.js';
import { app, shell, L } from './shell.js';
import { route } from './route.js';
import { column } from './column.js';
import { words, act } from './words.js';
import { search } from './search.js';
import { ask } from './ask.js';
import { shots } from './shots.js';
import { hand } from './hand.js';

const ORDER = ['muscle', 'skin', 'bone', 'ligament', 'artery', 'vein', 'heart', 'pns', 'digest', 'sense', 'resp', 'genital', 'urinary', 'endocrine', 'cns', 'lymph', 'bursa', 'fascia', 'attach'], nap = ms => new Promise(r => setTimeout(r, ms));
export const offline = () => navigator.onLine === false;
app.loading = true;
// bytes of the body that are not here yet
export const left = () => db.body.layers.reduce((s, l) => s + l.bytes * (1 - column.share(l.id)), 0);

// ---- the first page, also while it fills, and when it cannot ----------------------------------------------------------------
route.on('body', () => ({ tool: 'whole', lay: 'home', scene: 'body', base: true, column: { kind: 'layers', at: 'muscle' }, up: '', key: 'home',
  words: () => app.loading && !app.lookAtHome ? words.opening(left()) : words.home(), stage(st, v, how){ v.round('muscle'); v.hold(null); st.porcelain(); shots.home(null, how); } }));
// the number of megabytes that are missing, where it stands, a few times a second; when all is there the words of home come without a movement of the headline
let lt = 0;
function tellLeft(){ const n = performance.now(); if(n - lt < 160 && app.loading) return; lt = n; const t = `还差 ${mb(left())}`; for(const e of document.querySelectorAll('#text [data-left]')) if(e.textContent !== t) e.textContent = t; }

export async function begin(){
  const B = document.body; try { const [, body, small] = await Promise.all([loadIndex(), loadBody(), light() ? json('./data/lite.json').catch(() => null) : null]); if(small) for(const l of body.layers) Object.assign(l, small[l.id]); app.makeBody(body); }
  catch(e){ console.warn(e); return none(); }
  app.ready = true; const id = location.hash.slice(1).replace(/^scene\//, '').split(/[/?]/)[0], far = db.byId.has(id); if(!far) app.stand(app.body); await route.start(); document.documentElement.classList.add('ready'); app.stream(); foresee(); asked(); hint();
}
// the phone has no pointer that turns into a hand over the figure: one line says what can be done, until it has been done once
function hint(){ if(store.get('touched')) return; const e = h('p', { id: 'hint' }, '点一块看看，按住能拖出来。'), off = () => { store.set('touched', '1'); e.remove(); }; $('#stage').append(e); hand.on('pick', off).on('pull', off); }
// nothing came: said in place of the words, tried again by hand or as soon as the line is back
function none(){
  const go = () => { removeEventListener('online', go); act.again = null; begin(); }; act.again = go; addEventListener('online', go);
  shell.show({ tool: 'whole', lay: 'words', word: 'lost', dead: true, flat: true, column: null, words: words.lost('start', { off: offline() }), up: '' });
}

// ---- the body ----------------------------------------------------------------------------------------------------------
// a layer takes its place on the model, and the light copy that stood there goes
// parts that lie so close in a socket that the light worked out beforehand finds no way to them: held, they would stand there black. They get the light of an open place
const DIM = ['Acetabular labrum', 'Glenoid labrum', 'Vestibule and semicircular ducts'];
function lighten(m, k, g){ m.byPack[k].forEach((i, n) => { const c = m.def.concepts[m.parts[i].c]; if(!DIM.includes(c[0]) && c[1] !== '前庭和半规管') return; const a = g.ranges[n*4+2], e = a + g.ranges[n*4+3]; for(let v = a * 4 + 1; v < e * 4; v += 4) g.wa[v] = 190 + g.wa[v] / 4; }); }
function put(m, k, g, thin){
  lighten(m, k, g);
  const old = m.layers[k], late = m.byPack[k].filter(i => !m.ready[i]); if(old){ for(const x of old.blocks ? old.blocks.flatMap(b => [b.full, b.fine]) : [old.mesh]) if(x){ m.scene.remove(x); x.geometry.dispose(); } old.g = null; } m.addLayer(k, g); const l = m.layers[k];   // what comes for the first time comes in the colour it is to have, porcelain: ivory first, then grey, then ivory again would be three pictures for one
  if(thin){ l.lodOff = true; l.ids.forEach((i, n) => { if(!l.ranges[n*4+1]) m.ready[i] = 0; else m.al[i] = Math.max(m.al[i], .5 * m.aim(i)); }); }   // parts that nobody can see yet are not in the light copy; the others begin half there, the reader has waited enough
  else { m.loaded.add(k); if(old) for(const i of late) m.al[i] = m.aim(i); }   // they lie inside: no use in fading them in
  if(m.motion && m.motion.done){ m.motion.done.delete(k); setTimeout(() => m.motion.rest(), 0); } if(app.view.m === m){ app.view.chalk(); if(!old) for(const i of l.ids) m.ch[i] = m.chT[i]; app.stage.invalidate(); if(!thin) app.view.emit('loaded'); if(app.section.on) app.section.apply(); }
}
// the light copy: its layers are drawn one by one while the file is still coming, from the skeleton outwards
async function first(m){
  let buf = new Uint8Array(2 << 20), n = 0, at = 0, L = null; const jobs = [], speed = m.speed; m.speed = 9;
  try {
    await fetchBytes('./data/first.pack', (len, part) => {
      if(n + len > buf.length){ const b = new Uint8Array((n + len) * 2); b.set(buf); buf = b; } buf.set(part, n); n += len;
      if(!L){ if(n < 8) return; const v = new DataView(buf.buffer), q = v.getUint32(4, true); if(v.getUint32(0) !== 0x48415053) throw new Error('not a first pack'); if(n < 8 + q) return; L = JSON.parse(new TextDecoder().decode(buf.subarray(8, 8 + q))).layers; at = 8 + q; }
      for(; L.length && n >= at + L[0][1]; ){ const [id, size] = L.shift(), k = m.def.layers.findIndex(l => l.id === id), b = buf.slice(at, at + size); at += size; if(k < 0 || m.loaded.has(k)) continue; jobs.push(decode(b.buffer, instances(m, k)).then(g => { if(!m.loaded.has(k)) put(m, k, g, true); })); }
    }, { pause: () => net.held > 0 });
    await Promise.all(jobs);
  } catch(e){ console.warn('the light copy did not come, the full one follows', e); } finally { setTimeout(() => { m.speed = speed; }, 600); }
}
// the change from light to full is one long upload to the graphics card: not in the middle of a movement, if that ends soon
const still = async st => { for(let t = 0; t < 1500 && (st.interacting || st.fly); t += 50) await nap(50); };

export async function stream(){
  const m = app.body, D = m.def.layers, here = () => app.view.m === m, todo = ORDER.map(id => D.findIndex(l => l.id === id)).filter(k => k >= 0), live = new Set(), miss = []; D.forEach((l, k) => todo.includes(k) || todo.push(k));
  app.view.pale(i => !m.loaded.has(m.def.parts[i].L)); const talk = p => { if(!db.cards && p && (p.word === 'part' || p.word === 'out')) cards().then(() => shell.now === p && shell.words(p.words())); }; talk(shell.now); shell.on('show', talk);   // the texts about the parts (317 KB) come behind the light copy, unless a part is looked at already
  if(!net.thrifty){ await first(m); if(here()) app.view.emit('light'); } cards();   // what is loaded twice costs a reader who pays for it more than the wait is worth
  // in sight, or asked for: at least one part of the layer is meant to be seen
  const want = k => m.byPack[k].some(i => m.alT[i] > .03), waits = j => net.held > 0 || !want(j.k) && (todo.some(want) || [...live].some(x => want(x.k)));
  return new Promise(ok => {
    const pump = () => { while(!net.held && todo.length && [...live].filter(j => !waits(j)).length < 3){ const n = todo.findIndex(want); if(n < 0 && [...live].some(j => want(j.k))) return; run(todo.splice(Math.max(0, n), 1)[0]); } };
    const run = async k => {
      const l = D[k], j = { k }, show = f => { column.load(l.id, f); tellLeft(); }; live.add(j);
      try { await again(async t => { let n = 0; const buf = await fetchBytes('./data/' + l.file, b => { n += b; show(Math.min(.98, n / l.bytes)); }, { pause: () => waits(j), fresh: t > 0 }), g = await decode(buf, instances(m, k)); if(m.layers[k] && here()) await still(app.stage); put(m, k, g); }); show(1); if(back.has(l.id)){ back.delete(l.id); shell.tell(`${l.zh}已取到`); shell.now && shell.now.word === 'layer' && route.again(); } }
      catch(e){ console.warn(e); miss.push(k); show(0); column.load(l.id, 'failed'); if(offline()) for(const q of todo.splice(0)){ miss.push(q); column.load(D[q].id, 'failed'); } }   // without a line there is no use in trying the others one by one
      live.delete(j); if(todo.length || live.size) pump(); else end();
    };
    const back = new Set(), end = () => { if(!miss.length){ m.done = true; app.loading = false; app.view.emit('loaded'); net.ls.delete(pump); tellLeft(); if(shell.now && shell.now.word === 'body') shell.words(words.home()); column.show(shell.now && shell.now.column); finder(); } else tell(); ok(); };
    // what is still missing after three tries: said once, repeated by hand or as soon as the line is back
    const tell = () => { const N = [...new Set(miss.map(k => D[k].zh))], more = () => { removeEventListener('online', more); act.again = null; if(!miss.length) return; for(const k of miss.splice(0)){ back.add(D[k].id); todo.push(k); column.load(D[k].id, 0); } pump(); }; act.again = more; app.missing = () => miss.map(k => D[k].id); shell.tell(`${offline() ? '网络断了，' : ''}“${N.slice(0, 3).join('、')}${N.length > 3 ? `等 ${N.length} 层` : ''}”没有取回来。`, { act: more, label: '再试一次', ms: 30000 }); addEventListener('online', more); if(shell.now && shell.now.word === 'layer') route.again(); };
    net.ls.add(pump); app.view.on(() => { todo.length && pump(); }); pump();
  });
}

// ---- what may be wanted next -----------------------------------------------------------------------------------------
// the finder needs 1.4 MB (packed) of questions and answers: when the reader goes to its box, before everything that is still coming, or when everything is here and nobody does anything
// for a moment (on a phone, where it takes a good part of the memory, for five seconds). It needs a second to get ready, on an old machine several, so not only when it is asked
function asked(){ const go = () => { net.hold(); Promise.race([ask.start(), nap(15000)]).finally(() => net.free()); }; for(const e of ['pointerenter', 'focusin']) $('#ask').addEventListener(e, go, { once: true }); $('#askb').addEventListener('pointerdown', go, { once: true }); }
function finder(){
  if(coarse() && Math.min(screen.width, screen.height) < 700) return;   // on a phone it would take more memory than the whole body: it comes when the field is touched, and goes again when it has not been needed for a while (ask.js)
  let quiet = 0; const wait = light() ? 5 : 1, busy = () => { quiet = 0; }; for(const e of ['pointermove', 'pointerdown', 'wheel', 'keydown']) addEventListener(e, busy, { passive: true });
  const t = setInterval(() => { if(ask.up) return clearInterval(t); if(document.hidden || net.held || !net.good()) return; if(++quiet >= wait){ clearInterval(t); ask.start(); } }, 1000);
}
// a scene fetched before it is asked for
export function ahead(id){ if(id && id !== 'body' && db.byId.has(id) && !app.models.has(id) && net.good()) fetchScene('./data/', `scenes/${id}.json`, true); }
// will it be here within the first moments of the way there?
export const soon = id => app.models.has(id) || isHere('./data/', `scenes/${id}.json`) || net.time(db.byId.get(id)?.bytes || 1e9) < 170;
// the pointer rests on something that leads to a scene
function foresee(){
  let t = 0; const of = e => { const b = e.target.closest && e.target.closest('[data-go]'), id = b && b.dataset.go.split('/')[0]; return id && db.byId.has(id) ? id : ''; };
  // the mouse button goes down some 80 ms before the click: time enough to unpack it as well. A finger that goes down may only want to scroll
  const at = e => { clearTimeout(t); const id = of(e); if(!id) return; if(e.type === 'pointerdown' && e.pointerType === 'mouse' && e.button === 0){ app.model(id).catch(() => {}); return; } t = setTimeout(() => ahead(id), 80); };
  // a finger does not hover: who holds a structure and stays with it may go into it next, so the first scene behind it comes along; a few at most, and not by the mobile network
  let u = 0, few = 4; if(coarse()) shell.on('shown', p => { clearTimeout(u); const v = app.view, s = p.word === 'part' && v.s.sel.length && (v.body ? into(p.list) : below(v.def.id, v.def.parts[v.s.sel[0]].c)[0]); if(s) u = setTimeout(() => { if(few && !app.models.has(s.id) && !isHere('./data/', `scenes/${s.id}.json`) && net.cheap() && net.time(s.bytes || 1e9) < 1500){ few--; ahead(s.id); } }, 1200); });
  for(const k of ['pointerover', 'pointerdown', 'focusin']) document.addEventListener(k, at, { passive: true }); for(const k of ['pointercancel', 'pointerout']) document.addEventListener(k, () => clearTimeout(t), { passive: true });
}
