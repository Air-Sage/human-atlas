// The field: names, questions, orders. search.open(text), search.close(). The list opens when the field is pressed, at "/" and with the first letter; the Tab key only passes through the field.
import { $, h, icon, pic, fill, many, len } from './dom.js';
import { db, FIRST, slug, roundFor } from './data.js';
import { app, shell, L } from './shell.js';
import { route } from './route.js';
import { ask, inside } from './ask.js';
import { act, groupParts } from './words.js';
import { hits as sewn, goTo, label } from './ops.js';

const F = $('#ask'), I = $('#q'), D = $('#find'), B = document.body, HAN = /[\u3400-\u9fff]/; let rows = [], at = -1, turn = 0, late = null;
const full = () => F.classList.toggle('full', !!I.value), isOpen = () => B.classList.contains('asking'), show = on => { D.classList.toggle('on', on); I.setAttribute('aria-expanded', String(on)); if(!on) I.removeAttribute('aria-activedescendant'); };
const mark = () => rows.forEach((r, i) => { r.el.classList.toggle('sel', i === at); r.el.setAttribute('aria-selected', String(i === at)); if(i === at){ I.setAttribute('aria-activedescendant', r.el.id); r.el.scrollIntoView({ block: 'nearest' }); } });
const row = (f, ...kids) => { const el = h('button', { type: 'button', role: 'option', id: 'hit' + rows.length, tabindex: '-1', onclick: () => take(f) }, kids); rows.push({ el, act: f }); return el; };
const head = (t, more) => h('h2', null, t, more), quest = (t, q, r) => row(() => ask.go(typeof q === 'string' ? q : t, r), icon('say'), h('span', null, t));
function put(kids, first){ fill(D, kids); at = first && rows.length ? 0 : -1; mark(); show(true); D.scrollTop = 0; }
function take(f){ search.close(); f(); }
const ops = L => L.map(o => row(() => goTo(o), ...label(o)));   // operations
// nothing typed: what one can ask, what was asked
function idle(){ rows = []; const old = ask.asked().filter(q => !FIRST.includes(q)).slice(0, 3); put([head('可以这样问'), FIRST.map(q => quest(q)), old.length > 0 && [head('刚才问过', h('button', { type: 'button', class: 'tiny-word', data: { act: 'unasked' } }, '清除')), old.map(q => quest(q))]]); }
act.unasked = () => { ask.forget(); I.focus({ preventScroll: true }); idle(); };
const partOf = c => db.body.parts.find(q => q.c === c && db.body.layers[q.L].id !== 'attach'), known = x => x && (x.kind === 'group' || (x.s ? db.byId.has(x.s) : x.kind === 'part' && partOf(x.c)));   // the finder also knows fields on bones, which have no page of their own
// a name: picture, name, and at the right the layer, the number of parts or the size. Who types English reads the English name first
const name = (x, en) => {
  const S = x.s && db.byId.get(x.s), P = x.kind === 'part' && !x.s && partOf(x.c), lay = P && db.body.layers[P.L];
  const go = P ? 'part/' + slug(x.c) : x.kind === 'group' ? 'group/' + x.g : x.kind === 'scene' ? x.s : `${x.s}/part/${inside(x)}`, p = P ? 'l-' + lay.id : x.kind === 'group' ? 'r-' + roundFor(x.lay) : 'k-' + x.s, at = P ? lay.zh : x.kind === 'group' ? many(groupParts(x.g).length) + ' 件' : x.kind === 'scene' ? len(S.size) : S.zh.split('：')[0], two = en && x.en;
  return row(() => app.dead ? ask.go(x.zh) : route.go(go), pic(p), h('span', null, two ? x.en : x.zh, two && h('small', null, x.zh)), h('em', null, at));
};
// the finder is still on its way (1.4 MB at the first question): the names that are here already answer at once, the shorter the nearer
let names0 = null; const quick = q => {
  if(!names0){ names0 = new Map(); const d = db.body, at = d.layers.findIndex(l => l.id === 'attach'); for(const p of d.parts){ const c = d.concepts[p.c]; if(p.L !== at && c[1] && !names0.has(c[1])) names0.set(c[1], { kind: 'part', c: p.c, zh: c[1] }); } for(const s of db.index.scenes) names0.set(s.zh + ' ', { kind: 'scene', s: s.id, zh: s.zh }); }
  const t = q.toLowerCase(); return [...names0.values()].filter(x => x.zh.toLowerCase().includes(t)).sort((a, b) => a.zh.length - b.zh.length || a.zh.indexOf(t) - b.zh.indexOf(t)).slice(0, 5);
};
const claude = q => ask.helper && ask.helper.can && row(() => ask.helper.run(q), icon('spark'), h('span', null, '让 Claude 在图谱里找'), h('em', null, '约半分钟'));
// six rows at most: an order as it was understood, or a name that is meant as it stands, then the question, then names that contain the word, then questions near to it
async function run(){
  const q = I.value.trim(), my = ++turn; full(); late = null; if(!q) return idle(); if(!ask.ready){ rows = []; const O = sewn(q).list, N = quick(q); put([ops(O), N.length ? N.map(x => name(x)) : O.length ? null : h('p', null, '正在翻资料')], true); } const c = ask.ctx(), job = late = ask.find(q, undefined, c), r = await job; if(my !== turn) return; late = null; rows = []; const best = h => h.raw + (h.raw < 94 ? 0 : (r.to || [])[0] === h.ref ? 9 : 0);   // of things with one and the same name the one the finder means
  if(!r) return put(h('p', null, '资料没有取回来。检查网络后再试一次。')); const N = r.n || {}, T = r.type, en = !HAN.test(q), hits = (r.names || []).filter(x => known(N[x.ref])).sort((a, b) => best(b) - best(a)), ans = T === 'answer' || T === 'maybe' || T === 'part' || T === 'no', order = T === 'order',
    plain = hits[0] && (hits[0].raw >= 94 || q.length < 2) && !r.care && !r.sign && !(T === 'answer' && r.by === 'ask' && (hits[0].raw < 100 || N[hits[0].ref].s && N[hits[0].ref].kind !== 'scene')), room = 5 - (ans || order ? 1 : 0), kids = [], names = k => kids.push(hits.slice(0, k).map(x => name(N[x.ref], en))), seen = new Set([q, r.full, r.as, hits[0] && N[hits[0].ref].zh]), exact = plain && (N[hits[0].ref].zh === q || (N[hits[0].ref].en || '').toLowerCase() === q.toLowerCase());
  const O = sewn(q); if(O.first && !order) kids.push(ops(O.list));
  if(order) kids.push(row(() => ask.go(q, r), icon('yes'), h('span', null, r.say.replace(/。$/, '')), h('em', null, '照做'))); if(plain && !order) names(room); if(ans && !exact) kids.push(quest(q, q, r)); if(!plain && !order) names(room);
  if(ans || order) for(const m of r.more || []) if(rows.length < 5 && !seen.has(m.q)){ seen.add(m.q); kids.push(quest(m.q)); }
  if(!O.first || order) kids.push(ops(O.list));
  if(T === 'none'){ const M = (r.more || []).filter(m => !seen.has(m.q)).slice(0, 3); kids.push(rows.length ? null : h('p', null, '没有对得上的名称。按回车，把它当一句话来问。'), claude(q), M.length > 0 && [head('也许你想问'), M.map(m => quest(m.q))]); if(!hits.length && !O.list.length) return put(kids); }
  put(kids, true);
}
const open = () => { if(!isOpen()){ B.classList.add('asking'); run(); } };
export const search = {
  open(text){ B.classList.add('asking'); if(text !== undefined) I.value = text; I.focus({ preventScroll: true }); I.select(); run(); },
  // stay: the focus goes on by itself (Tab)
  close(stay){ turn++; late = null; rows = []; at = -1; show(false); B.classList.remove('asking'); if(!stay) I.blur(); I.value = shell.now && shell.now.question || ''; full(); }, wipe(){ if(!isOpen() && shell.now.word === 'ask') return route.out(); I.value = ''; I.focus(); open(); run(); },
};
I.addEventListener('focus', () => ask.start()); I.addEventListener('click', open);   // not at the touch: on a phone the field moves up, and the end of the same touch would press the first line of the list
 I.addEventListener('input', () => { B.classList.add('asking'); run(); });
F.addEventListener('focusout', e => { if(isOpen() && e.relatedTarget && !F.contains(e.relatedTarget)) search.close(true); });
I.addEventListener('keydown', async e => {
  if(e.key === 'Tab'){ if(isOpen()) search.close(true); }   // before the focus goes on: the words must be there again to receive it
  else if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); if(!isOpen()) return open(); const n = rows.length, d = e.key === 'ArrowDown' ? 1 : -1; if(n){ at = at < 0 ? d > 0 ? 0 : n - 1 : (at + d + n) % n; mark(); } }
  else if(e.key === 'Enter' && !e.isComposing && e.keyCode !== 229){ e.preventDefault(); if(!isOpen()) return open(); if(late && !ask.ready){ const q = I.value.trim(), r = at >= 0 && rows[at]; return take(r ? r.act : () => ask.go(q)); }   // the finder is still coming: the marked name, else the page of the question, which waits for it
     if(late){ const my = turn; await late; await 0; if(my !== turn) return; } const r = at >= 0 && rows[at]; if(r) take(r.act); else if(I.value.trim()){ const q = I.value.trim(); take(() => ask.go(q)); } }
  else if(e.key === 'Escape' && isOpen()){ e.preventDefault(); e.stopPropagation(); search.close(); }
});
// another address while the list is open (a link from outside, the back key): the list lay over the new page. Before route.js, which shows that page; #ask opens the list again by itself
addEventListener('popstate', () => { if(isOpen()) search.close(); });
F.addEventListener('submit', e => e.preventDefault()); document.addEventListener('pointerdown', e => { if(isOpen() && !F.contains(e.target)) search.close(); }, true);
// the question stays in the field as long as its answer stands there
shell.on('show', p => { if(!isOpen()){ I.value = p.question || ''; full(); } const w = $('#wipe'), t = p.word === 'ask' ? '回到刚才看的' : '清空'; w.setAttribute('aria-label', t); w.title = t; });
