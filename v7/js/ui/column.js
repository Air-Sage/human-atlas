// The column of round pictures: seven layers of the body, or the way down the scales, or joints, movements, chapters. A page says which one it wants: column: { kind, at, … }.
// column.load(layer of the body, 0..1 | 'failed') draws how far a layer has come as a ring round its picture.
import { $, h, icon, pic, fill, calm } from './dom.js';
import { db, ROUNDS, LEVELS, levelName, count, standing } from './data.js';
import { shell, app, L } from './shell.js';
import { edge } from './bar.js';
import { size } from './words.js';

const C = $('#col'), prog = new Map(), broken = new Set(); let was = '';
const LABEL = { layers: '身体的层', way: '从人体到分子', joints: '关节', moves: '会动的', chapters: '目录' };
// one row: { id, zh, sub, pic, go, on, act, cls }
const row = x => h('button', { 'aria-current': String(!!x.on), data: { go: x.go, ...(x.id ? { id: x.id } : {}) }, class: x.cls || null, title: x.title || null }, x.ic ? h('span', { class: 'pic ic' }, icon(x.ic)) : pic(x.pic, { letter: x.zh[0], class: x.cover ? 'cvr' : '' }), h('span', null, x.zh, x.sub && h('small', null, x.sub)), x.more && icon('next'));
const lists = {
  layers: p => { const at = column.ring(p); return ROUNDS.map(r => ({ id: r.id, zh: r.zh, pic: 'r-' + r.id, go: at === r.id && p.told ? 'layers' : standing(r.id, p.way, p.block), on: at === r.id, title: at === r.id && p.told ? `再按一次：全部 ${count.layers} 层` : null, more: at === r.id && p.told && !L.ph })); },
  // the scales on the way: { way: [{ zh, sub, pic, go }], at: number }
  way: p => p.way.map((x, i) => ({ ...x, on: i === p.at })),
  joints: p => p.list.map(x => ({ ...x, on: x.id === p.at })), moves: p => p.list.map(x => ({ ...x, on: x.id === p.at })),
  chapters: p => p.list.map(x => ({ ...x, on: x.id === p.at })),
};
const ls = [];
export const column = {
  // the round layer that gets the ring; when the reader has put layers together himself: the uppermost he sees
  ring: p => p.at === 'own' ? (ROUNDS[app.view.top] || {}).id : p.at,
  on(f){ ls.push(f); },   // f() after every step of a layer on its way
  show(p){
    if(!p || !lists[p.kind]){ C.className = 'none'; was = ''; C.replaceChildren(); return; } const list = lists[p.kind](p), key = p.kind + '|' + list.map(x => x.zh + (x.pic || '')).join(), strip = L.ph && (p.kind === 'joints' || p.kind === 'moves'), cls = p.kind === 'layers' ? '' : p.kind === 'way' ? 'way' + (list.length < 5 ? ' few' : '') : strip ? 'strip' : p.kind === 'chapters' ? 'chapters' : 'small';
    if(key === was && C.className === cls){ [...C.querySelectorAll('button:not(.all)')].forEach((b, i) => { const x = list[i]; b.setAttribute('aria-current', String(!!x.on)); b.dataset.go = x.go; x.title ? b.title = x.title : b.removeAttribute('title'); const c = b.querySelector(':scope > svg'); if(!!c !== !!x.more) c ? c.remove() : b.append(icon('next')); }); }
    else { const first = !was; was = key; C.className = cls; C.setAttribute('aria-label', LABEL[p.kind]); fill(C, list.map(row), p.kind === 'layers' && h('button', { class: 'all', data: { go: 'layers' } }, `全部 ${count.layers} 层`, icon('next'))); if(!first && !calm()) C.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }); }
    if(p.kind === 'layers'){ rings(); const a = C.querySelector('.all'); a && a.setAttribute('aria-current', String(!!shell.now && shell.now.word === 'layers')); } if(strip || p.kind === 'chapters' && L.ph) requestAnimationFrame(() => { const b = C.querySelector('[aria-current=true]'); if(b) C.scrollLeft = b.offsetLeft - (C.clientWidth - b.offsetWidth) / 2; edge(C); });
    // on a phone that lies the column is longer than the window: what is chosen comes into it, and nothing moves if it is there already
    if(L.H < 500 && p.kind !== 'way') requestAnimationFrame(() => { const b = C.querySelector('button:not(.all)[aria-current=true]'); if(!b) return; const now = C.scrollTop, max = C.scrollHeight - C.clientHeight, S = [0, ...[...C.children].map(q => q.offsetTop - 20).filter(v => v > 0 && v <= max + 1)], sees = v => b.offsetTop - v >= 8 && b.offsetTop + b.offsetHeight - v <= C.clientHeight, to = sees(now) ? now : b.offsetTop - (C.clientHeight - b.offsetHeight) / 2, R = S.filter(sees).sort((x, y) => Math.abs(x - to) - Math.abs(y - to)); C.scrollTop = R.length ? R[0] : b.offsetTop - 20; });   // a whole row stands uppermost: none is cut under the name of the page
  },
  // share of a layer of the body that is here; 'failed': it did not come, 0 after that: it is tried again
  load(layer, p){ if(p === 'failed') broken.add(layer); else { broken.delete(layer); prog.set(layer, p); } if(was.startsWith('layers')) rings(); for(const f of ls) f(layer, p); },
  share: layer => prog.get(layer) || 0, failed: () => [...broken],
};
// the ring of a round is the share of its bytes that are here
function rings(){ for(const r of ROUNDS){ const b = C.querySelector(`[data-id="${r.id}"]`), D = db.body.layers.filter(l => r.of.includes(l.id)); if(!b) continue; const all = D.reduce((s, l) => s + l.bytes, 0), n = D.reduce((s, l) => s + l.bytes * (prog.get(l.id) || 0), 0) / all, bad = D.some(l => broken.has(l.id)), e = b.firstChild; b.classList.toggle('failed', bad); e.classList.toggle('load', !bad && n < 1 && app.loading); e.style.setProperty('--p', n.toFixed(3)); } }
C.addEventListener('scroll', () => edge(C), { passive: true });
shell.on('show', p => column.show(p.column)); shell.on('layout', () => shell.now && column.show(shell.now.column));
