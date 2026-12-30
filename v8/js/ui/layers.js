// The body as a whole: the seven round layers, the views, names, colours, all nineteen layers with their eyes and the slider from the skin to the bones, a layer and a group as a list of what they hold;
// and what 整体 offers in the bar. The reader's own choice of layers is the state 'own' of view.js: it stays while parts are held and lists are opened, until a round layer is pressed.
import { $, h, many, icon, pic, calm, coarse } from './dom.js';
import { db, count, ROUNDS, OWN, PEEL, ORGANS, SIDE, roundOf, roundFor, tree, both, slug, bySlug, info, K, standing } from './data.js';
import { ON, OFF, GHOST, ACTION, systemColor } from './view.js';
import { app, shell, L } from './shell.js';
import { route } from './route.js';
import { bar } from './bar.js';
import { words, act, h1, h2, la, lead, note, link, seg, acts, shut, backRow, behindNote } from './words.js';
import { column } from './column.js';
import { shots, VIEW, HOME, BACK, extent } from './shots.js';
import { hold, partsOf, token, paired } from './hand.js';
import * as apart from './apart.js';
import { opened, ways } from './open.js';

// the skin closes over the body when the camera has reached the chest, not on the way
let later = 0; const dress = (id, v, how) => { clearTimeout(later); if(id !== 'skin' || how !== 'move' || v.s.round === 'skin') return v.round(id); later = setTimeout(() => app.view === v && v.body && shell.now.round === 'skin' && v.round('skin'), 260); };
const clay = layer => layer === 'own' ? {} : { layer }, layer = st => st.layer && roundOf(st.layer) ? st.layer : 'muscle', from = id => id === 'own' ? OWN.from : id, home = id => id === 'muscle' ? '' : id === 'own' ? 'layers' : 'layer/' + id;
// what belongs to this entry of the history but not into the address
const same = o => { Object.assign(route.here().state, o); history.replaceState({ ...history.state, ...o }, ''); };
route.on('layer', ([id, way, block], st) => { if(id === 'own') return OWN.on ? 'layers' : ''; const r = roundOf(id); if(!r) return null; const bad = () => app.missing && column.failed().find(l => r.of.includes(l));
  const lack = !!bad();   // it did not come: the page of a fault, before the body in porcelain
  if(way){ const a = lack ? 'layer/' + id : standing(id, way, block); return a === ['layer', id, way, block].filter(Boolean).join('/') ? opened(id, way, block, st) : a; }   // taken apart where it stands: open.js
  return { tool: 'whole', lay: lack ? 'words' : 'home', scene: 'body', base: !lack, sys: lack ? '' : id, always: !lack, column: { kind: 'layers', at: id, told: !lack }, up: '', key: 'layer ' + id + lack, round: id,
    words: () => { const l = bad(); if(!l) return words.layer(id); const D = db.body.layers.filter(x => r.of.includes(x.id)); return words.lost('layer', { id, bytes: D.reduce((s, x) => s + x.bytes * (1 - column.share(x.id)), 0), other: (ROUNDS.find(q => q.id !== id && q.id === 'muscle' && q.of.every(x => column.share(x) === 1)) || ROUNDS.find(q => q.id !== id && q.of.every(x => column.share(x) === 1)) || {}).id }); },
    stage(S, v, how){ if(lack){ shell.tell(''); v.round('muscle'); S.porcelain({}); v.hold(null, true); return shots.home(null, how); } dress(id, v, how); S.porcelain(clay(id)); v.hold(null); shots.layer(id, how, st.dir); }, live: shell.now && shell.now.way && shell.now.sys === id ? `${r.zh}合拢了。` : `现在看的是${r.zh}。` }; });

// ---- 前 后 左 右 上 下 ------------------------------------------------------------------------------------------------------
const POLE = { top: ['从头顶往下看', '上面是身体的前面，左右和你自己的一致。'], bottom: ['从脚底往上看', '上面是身体的前面，左边是身体的右侧。横切面都是这个方向。'] };
const see = (id, d, how) => POLE[d] ? shots.pole(d === 'top', how) : shots.layer(from(id), how, VIEW[d]);
route.on('view', ([d], st) => { if(!VIEW[d]) return null; const id = layer(st), pole = POLE[d], first = !st.layer || id === 'muscle' || id === 'own';
  return { tool: 'whole', lay: 'home', scene: 'body', base: true, options: true, side: d, round: id, sys: first ? '' : id, always: !first, column: { kind: 'layers', at: id, told: !first }, up: '', key: pole ? 'pole ' + d : first ? 'home' : 'layer ' + id, words: () => pole ? h('div', null, h1(pole[0]), h('div', { class: 'more' }, lead(pole[1]))) : first ? words.home() : words.layer(id),
    stage(S, v, how){ dress(id, v, how); S.porcelain(clay(id)); v.hold(null); see(id, d, how); } }; });

// ---- 名称, 配色 -----------------------------------------------------------------------------------------------------------------
const TINT = { action: ['按肌肉作用', '同一种颜色，做同一种事。'], system: ['按系统', '骨头、血管、神经、内脏各用自己的颜色。'], part: ['每块一种颜色', '相邻的两块一眼分得开。'] };
// the systems, inside out: name, layers. Skin, fascia and muscles are off, or one would see nothing else
const SYS = [['骨骼', 'bone', 'ligament'], ['动脉', 'artery'], ['静脉', 'vein'], ['心脏', 'heart'], ['淋巴', 'lymph'], ['脑', 'cns'], ['神经', 'pns'], ['呼吸', 'resp'], ['消化', 'digest'], ['泌尿', 'urinary'], ['内分泌', 'endocrine'], ['眼与耳', 'sense']];
const legend = k => k === 'action' ? Object.entries(ACTION).map(([n, c]) => [n, c, n]) : k === 'system' ? SYS.map(([n, ...l]) => [n, systemColor(l[0]), n]) : [];
const toned = (k, n) => { const P = db.body.parts, D = db.body.layers, of = k === 'system' && SYS.find(s => s[0] === n).slice(1), l = P.map((p, i) => i); return k === 'action' ? l.filter(i => P[i].act === n && D[P[i].L].id === 'muscle') : l.filter(i => of.includes(D[P[i].L].id)); };
const whole = (id, o) => ({ tool: 'whole', lay: 'home', scene: 'body', base: true, options: true, round: id, column: { kind: 'layers', at: id }, up: home(id), stage(S, v, how){ dress(id, v, how); S.porcelain(clay(id)); v.hold(null); see(id, this.side || 'front', how); }, ...o });
route.on('names', (a, st) => whole(layer(st), { names: true, key: 'names', words: () => h('div', null, h1(`人体，拆成 ${many(count.parts)} 件`), h('div', { class: 'more' }, lead('名字跟着身体走：转过去，背后的名字换上来；走近一点，小块的名字也出现。'))) }))
  .on('tint', ([k], st) => { if(!TINT[k]) return null; const id = k === 'part' && layer(st) || 'muscle', to = home(layer(st)); return whole(id, { tint: k, lay: 'words', key: 'tint', up: to, ...(k === 'system' && { column: { kind: 'layers', at: '' } }),
    stage(S, v, how){ if(k === 'system'){ v.round('muscle', SYS.flatMap(s => s.slice(1))); S.porcelain(); } else { dress(id, v, how); S.porcelain(clay(id)); } v.hold(null); see(id, this.side || 'front', how); },
    words: () => h('div', null, shut('回到天然颜色'), h1(TINT[k][0]), lead(TINT[k][1]), seg([['天然', { go: to }], ['按系统', { go: 'tint/system' }, k === 'system'], ['按作用', { go: 'tint/action' }, k === 'action'], ['每块', { go: 'tint/part' }, k === 'part']]), k !== 'part' && h('div', { class: 'legend' }, legend(k).map(([n, c, i]) => h('button', { data: { act: 'tone', id: i }, 'aria-pressed': 'false', title: `只留${n}的颜色` }, h('i', { style: { background: c } }), n))), k === 'action' && note('腱和骨头不参与，保持白色。')) }); });
shell.on('shown', p => { const v = app.view; if(!v || !v.s || !v.def) return; const k = v.body ? p.tint || 'natural' : v.s.color; if(v.s.color !== k || k === 'part' && v.s.dyed !== k + v.s.round) v.colors(k); });

const VIEWS = [['front', '前'], ['back', '后'], ['left', '左'], ['right', '右'], ['top', '上'], ['bottom', '下']];
// names and colours stay while the figure is turned; in a scene everything stays
const turn = d => () => { const p = shell.now; p.side = d; if(p.scene === 'body') see(p.round, d, calm() ? 'now' : 'move'); else app.stage.view(VIEW[d]); bar.open(true); shell.live(`从${VIEWS.find(x => x[0] === d)[1]}面看。`); };
bar.options('whole', all => {   // on the page of a system its two ways stand first, and alone until 整体 is pressed again
  const p = shell.now, id = p.scene && p.scene !== 'body' ? p.scene : '', keep = id || p.word === 'names' || p.word === 'tint', at = p.side || (p.word === 'body' || p.word === 'layer' ? 'front' : ''), look = id ? [{ text: '名称', act: () => act.names(), on: app.labels && app.labels.on, group: 'look' }, { text: '配色', act: () => act.tint(), on: app.view.s && app.view.s.color === 'part', group: 'look' }] : [{ text: '名称', go: p.word === 'names' ? home(p.round) : 'names', on: p.word === 'names', group: 'look' }, { text: '配色', go: p.word === 'tint' ? home(p.round) : 'tint/action', on: p.word === 'tint', group: 'look' }];
  const views = VIEWS.map(([d, t]) => ({ text: t, on: at === d, group: 'view', ...(keep ? { act: turn(d) } : { go: d === 'front' ? home(p.round || 'muscle') : 'view/' + d }) })); return [...ways(p), ...(!all ? [] : L.ph ? [...look, ...views] : [...views, ...look])];
});
act.names = () => { const p = shell.now; if(p.scene !== 'body'){ app.labels.on ? app.labels.clear() : 0; app.labels.on = !app.labels.on; app.stage.invalidate(); return bar.open(bar.isOpen); } route.go(p.word === 'names' ? home(p.round) : 'names', { state: { layer: app.view.s.round } }); };
// a scene has its own colours, and every thing in it one of its own
act.tint = () => { const v = app.view, on = v.s.color === 'part', set = k => { v.colors(k); bar.open(bar.isOpen); }; set(on ? 'natural' : 'part'); shell.tell(on ? '回到天然颜色' : '每样一种颜色', { undo: () => set(on ? 'part' : 'natural') }); };
// a colour of the legend pressed: only what has it keeps it, the rest turns to porcelain
act.tone = b => { const v = app.view, on = b.getAttribute('aria-pressed') === 'true'; for(const e of b.parentNode.children) e.setAttribute('aria-pressed', String(e === b && !on)); const l = on ? null : toned(shell.now.tint, b.dataset.id); v.hold(l); v.s.sel = []; shell.live(on ? '所有颜色都在。' : `${b.dataset.id}，${l.length} 件。`); };
// [ and ]: one round layer out, one in; in 全部 19 层 the slider one station
act.layer = by => { const c = shell.now.column; if(shell.now.word === 'layers' && !route.here().args[0]) return slide(Math.min(6, Math.max(0, Math.round(app.view.s.strip ?? app.view.top) + by))); if(!c || c.kind !== 'layers') return; const i = ROUNDS.findIndex(r => r.id === column.ring(c)) + by; if(ROUNDS[i]) route.go(standing(ROUNDS[i].id, c.way, c.block)); };

// ---- 全部 19 层: takes over what is shown, every row with its eye -------------------------------------------------------------
const ROWS = ['skin', 'fascia', 'muscle', 'bursa', 'attach', 'heart', 'artery', 'vein', 'lymph', 'cns', 'pns', 'sense', 'resp', 'digest', 'urinary', 'genital', 'endocrine', 'bone', 'ligament'], GAP = ['fascia', 'muscle', 'heart', 'cns', 'resp', 'bone'], STOP = 20;   // STOP: steps of the slider between two stations
const idx = id => db.body.layers.findIndex(l => l.id === id), zhOf = id => db.body.layers[idx(id)].zh, thumb = id => pic('l-' + id);
const sign = (k, a, id) => h('button', { class: 'tiny', data: { act: a, id } }, icon(k)), say = (b, on, text) => { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', text); b.title = text; }, draw = (b, k) => { const u = b.querySelector('use'); if(u.getAttribute('href') !== '#i-' + k) u.setAttribute('href', '#i-' + k); };
let open = '';   // the row whose three signs are out: a finger has no hovering
const line = id => [GAP.includes(id) && h('i', { 'aria-hidden': 'true' }), h('div', { data: { row: id } }, h('button', { class: 'name', data: { go: 'layers/' + id } }, thumb(id), h('b', null, zhOf(id), h('small', null, many(count.ofLayer(id))))), sign('half', 'halfl', id), sign('only', 'only', id), sign('eye', 'eye', id))];
function sheet(){
  const rail = h('input', { type: 'range', min: 0, max: 6 * STOP, step: 1, 'aria-label': '由表及里', oninput: drag, onchange: drop, onkeydown: e => { const k = { PageUp: 1, PageDown: -1 }[e.key]; if(k){ e.preventDefault(); act.layer(k); } } });
  const e = h('div', { class: 'layers' }, backRow(), shut(), h('div', { class: 'redo' }, h('button', { data: { act: 'undo' } }, '撤销'), h('button', { data: { act: 'layers0' } }, '恢复')), h1(`全部 ${count.layers} 层`), h('p', { class: 'la' }), h('div', { class: 'range peel' }, h('span', null, ROUNDS[0].zh), h('div', null, h('span', { class: 'ticks', 'aria-hidden': 'true' }, PEEL.map(() => h('i'))), rail, h('output', { 'aria-hidden': 'true' }, OWN.zh)), h('span', null, ROUNDS[6].zh)),
    h('div', { class: 'rows' }, ROWS.map(line)), acts([['恢复', { act: 'layers0' }], ['全部打开', { act: 'layersall' }]])); fresh(e); return e;
}
// Numbers, eyes and slider as they are now, in the rows that stand there: nothing jumps under the pointer, and a drag costs no new words
function fresh(e = $('#text > .layers:not(.gone)')){
  const v = app.view, s = v && v.s; if(!e || !v.body) return; const n = v.tally(), lost = app.missing ? column.failed() : []; for(const id of lost) n[idx(id)] = 0; const all = n.reduce((a, b) => a + b, 0), own = s.round === 'own', t = s.strip, k = t ?? v.top;
  e.querySelector('.la').textContent = all ? t && t % 1 > .01 ? `${many(all)} 件，${where(t)}` : `${many(all)} 件正在显示` : '都藏起来了，下面可以全部打开'; e.querySelector('.redo').hidden = !own;
  for(const r of e.querySelectorAll('[data-row]')){ const id = r.dataset.row, i = idx(id), on = s.layer[i], full = count.ofLayer(id), zh = zhOf(id), [half, only, eye] = r.querySelectorAll('.tiny'), alone = on !== OFF && s.layer.every((x, q) => q === i || x === OFF), left = on !== OFF && n[i] < full;
    // a layer that did not come: its eye fetches it again
    const gone = lost.includes(id); r.className = (gone ? 'is-off lost' : on === OFF ? 'is-off' : on === GHOST ? 'is-half' : '') + (open === id ? ' open' : ''); const c = gone ? '没有取到' : left ? `${n[i]}/${full}` : many(full), m = r.querySelector('small'); if(m.textContent !== c) m.textContent = c;
    say(half, on === GHOST, on === GHOST ? `${zh}不再透明` : `${zh}变透明`); say(only, alone, alone ? '其余的也回来' : `只看${zh}`); say(eye, on !== OFF, (on === OFF ? '显示' : '藏起') + zh); draw(eye, gone ? 'undo' : on === OFF ? 'closed' : 'eye'); eye.dataset.act = gone ? 'again' : 'eye'; if(gone){ eye.removeAttribute('aria-pressed'); eye.title = '再取一次'; eye.setAttribute('aria-label', '再取一次' + zh); } const f = column.share(id), p = r.querySelector('.pic'); p.classList.toggle('load', f < 1 && !!app.loading); p.style.setProperty('--p', f.toFixed(3)); }
  const R = e.querySelector('.peel'), i = R.querySelector('input'), free = t === null || t === undefined; R.classList.toggle('own', free); R.hidden = false; if(document.activeElement !== i || !i.matches(':active')) i.value = Math.max(0, k) * STOP; R.style.setProperty('--at', i.value / (6 * STOP)); i.style.setProperty('--v', free ? '0%' : i.value / (6 * STOP) * 100 + '%'); i.setAttribute('aria-valuetext', free ? OWN.zh : where(t)); R.querySelectorAll('.ticks i').forEach((x, q) => x.classList.toggle('did', !free && q <= t + .01));
  const c = shell.now && shell.now.column; if(c && shell.now.word === 'layers' && !route.here().args[0] && c.at !== s.round){ c.at = s.round; } if(c && shell.now.word === 'layers') column.show(c);
}
const where = t => { const k = Math.floor(t + 1e-6), f = t - k; return f > .01 ? `${ROUNDS[k].zh}揭开 ${Math.round(f * 100)}%` : ROUNDS[k].zh; };
// a station holds the thumb a little: between two of them the upper layer leaves part by part
const at = x => { const t = x / STOP, k = Math.round(t), f = t - Math.floor(t); return Math.abs(t - k) < .13 ? k : Math.floor(t) + (f - .13) / .74; };
let held = false;   // a drag is one step of 撤销
function drag(){ const i = this, t = at(+i.value), v = app.view; if(t !== v.s.strip){ v.strip(t, held); held || shell.tell(''); held = true; keep(); fresh(); } i.parentNode.parentNode.style.setProperty('--at', i.value / (6 * STOP)); i.style.setProperty('--v', i.value / (6 * STOP) * 100 + '%'); }
function drop(){ held = false; const t = app.view.s.strip; if(t !== null && Number.isInteger(t)) this.value = t * STOP; fresh(); shell.live(`${Number.isInteger(t) ? where(t) + '，' : ''}${$('#text .layers:not(.gone) .la').textContent}。`); }
const slide = t => { app.view.strip(t); done(`${where(t)}。`); };
const keep = () => { if(route.here().state.layer !== app.view.s.round) same({ layer: app.view.s.round }); }, done = text => { shell.tell(''); keep(); fresh(); text && shell.live(text); };   // a notice of the step before would take back this one
// the list begins with what is seen, so the round layer comes first and then the words. true: only now did the body come back from a scene
const take = st => { const v = app.view, s = v.s; if(!v.body || s.free && s.round === layer(st)) return false; v.round(layer(st)); return v.s.free = true; };
const all19 = st => { const id = layer(st); return { tool: 'whole', lay: 'words', scene: 'body', column: { kind: 'layers', at: id }, up: home(from(id)), key: 'layers', round: id, words: () => (take(st), sheet()), stage(S, v, how){ if(take(st)) shell.words(sheet()); S.porcelain(clay(from(id))); v.hold(null); shots.layer(from(id), how); }, leave(){ open = ''; held = false; shell.tell(''); } }; };
shell.on('show', p => { if((p.word !== 'layers' || route.here().args[0]) && app.view && app.view.s) app.view.s.free = false; }).on('shown', p => { const v = app.view; if(v && v.on && !v.heard){ v.heard = true; v.on(why => { if(why === 'undo' && v.body) same({ layer: v.s.round }); else if((why === 'loaded' || why === 'light') && shell.now.key === 'layers') fresh(); }); } });
column.on(() => shell.now && shell.now.key === 'layers' && fresh());
Object.assign(act, {
  eye(b){ const id = b.dataset.id, v = app.view, on = v.s.layer[idx(id)] === OFF; if(coarse()) open = id; v.see(id, on ? ON : OFF); done(`${zhOf(id)}${on ? '已显示' : '已藏起'}。`); },
  halfl(b){ const id = b.dataset.id, v = app.view, on = v.s.layer[idx(id)] !== GHOST; v.see(id, on ? GHOST : ON); done(`${zhOf(id)}${on ? '变透明了' : '不再透明'}。`); },
  only(b){ const id = b.dataset.id, on = app.view.just(id); done(''); shell.tell(on ? `只看${zhOf(id)}` : '其余的也回来了', { undo: () => act.undo() }); },
  layers0(){ app.view.un(); same({ layer: app.view.s.round }); app.view.s.free = true; route.again(); shell.tell('恢复了', { undo: () => act.undo() }); },
  layersall(){ app.view.every(); done(''); shell.tell(`${count.layers} 层都打开了`, { undo: () => act.undo() }); },
});

// ---- a layer or a group as a list: groups from the head down, then single parts, every line with its eye ---------------------------
const nameOf = c => db.body.concepts[c][1] || db.body.concepts[c][2], PALE = ['bone', 'ligament', 'bursa', 'cns', 'pns', 'lymph', 'fascia', 'skin'];
const item = (id, zh, go, list, small) => { const cut = app.view.s.cut, n = list.filter(i => cut.has(i)).length, off = n === list.length, t = (off ? '放回' : '拿掉') + zh; return h('div', { class: off ? 'is-off' : null, data: { see: id } }, h('button', { class: 'name', data: { go } }, h('b', null, zh, h('small', null, n && !off ? list.length === 2 && both(list) ? `只剩${SIDE[db.body.parts[list.find(i => !cut.has(i))].s]}` : `${list.length - n}/${list.length}` : small)), icon('next')), h('button', { class: 'tiny', data: { act: 'see', id, name: zh }, 'aria-pressed': String(!off), 'aria-label': t, title: t }, icon(off ? 'closed' : 'eye'))); };
// a pair is one line: 左右各一
const single = list => { const P = db.body.parts, C = db.body.concepts, m = new Map(); for(const i of list) (m.get(P[i].c) || m.set(P[i].c, []).get(P[i].c)).push(i); const y = l => Math.max(...l.map(i => P[i].ce[1])), z = l => Math.max(...l.map(i => P[i].ar || Math.hypot(...P[i].sz))), row = list.some(i => /第|椎|肋/.test(C[P[i].c][1])); /* the largest first; what is counted from the head down stays in that order */ return [...m].sort((a, b) => row ? y(b[1]) - y(a[1]) : z(b[1]) - z(a[1])).map(([c, l]) => item('c' + c, nameOf(c), 'part/' + slug(c), l, l.length === 2 && both(l) ? '左右各一' : l.length > 1 ? `${l.length} 件` : '')); };
const lines = ({ groups, parts }) => { const P = db.body.parts; return [...groups.map(n => { const l = tree.all(n); return l.every(i => P[i].c === P[l[0]].c) ? single(l) : item('g' + n, tree.name(n), 'group/' + n, l, many(l.length)); }), ...single(parts)]; };
// a whole region is not laid bare, but turned: the muscles of the back are seen from behind
const sides = new Map(), side = (key, P) => { if(sides.has(key)) return sides.get(key); const m = app.view.m, b = m.bounds(P), q = d => app.stage.covers(P, b, d, 1.5, { max: 1 }).seen, d = q(BACK) > q(HOME) + .25 ? BACK : HOME; if(m.done) sides.set(key, d); return d; };
function leaf({ key, k, zh, P, rest = [], more = [], has, up, back, all, organ }, st){   // rest: parts of the group that are listed for themselves; more: what is held with it without being counted
  const d = db.body, id = d.layers[k].id, own = st.layer === 'own' && OWN.on && OWN.on.includes(id), R = own ? 'own' : !all && st.layer && roundOf(st.layer) && roundOf(st.layer).on.includes(id) ? st.layer : roundFor(id), plain = all && !own && ['skin', 'fascia', 'muscle'].includes(id), c = d.concepts.findIndex(x => x[1] === zh), I = !all && c >= 0 && info(d, c), text = organ && organ[2] || I && I.s, area = ['muscle', 'skin', 'fascia', 'bone', 'ligament', 'bursa', 'attach'].includes(id) ? '个部位' : '组';
  const E = extent(P, HOME, true), wide = E[3] - E[2] > .62, Q = [...P, ...more], p = { tool: 'whole', lay: 'words', scene: 'body', column: { kind: 'layers', at: id === 'skin' ? 'skin' : R }, up, key, parts: [...P, ...rest], gone: 0, clear: '', behind: false,
    words: () => h('div', { class: text ? 'leaf told' : 'leaf' }, backRow(), link(back, { back: true, go: up }), shut(), h1(zh, { big: !!text }), la(all ? `${many(P.length)} 件${has.groups.length > 1 ? `，分 ${has.groups.length} ${area}` : ''}` : `${organ && organ[2] ? d.groups[+key.split(' ')[1]][3].replace(/^Bones of (\w)/, (x, a) => a.toUpperCase()) + '，' : tree.twice(+key.split(' ')[1]) && id !== 'muscle' ? d.layers[k].zh + '，' : ''}${many(P.length)} 件`), lead(text),
      !all && acts([[st.spread ? '合拢' : '拆开', organ ? { go: 'apart/organ/' + organ[0], main: true } : { act: 'spread', main: true }]], 'first'), p.clear === 'deep' ? note(`它藏得很深，${p.behind ? '所以从背后看，' : ''}周围自动变透明。`) : p.behind ? behindNote(P) : null,
      text && h2('由这些组成'), h('div', { class: 'rows tree' }, lines(has)), rest.length > 0 && [h2('里面的空腔'), h('div', { class: 'rows tree' }, single(rest))], !all && [h2('换个看法'), seg([['只看它', { act: 'solo' }, !!st.solo], ['周围变透明', { act: 'glass' }, !!st.glass], ['拿掉它', { act: 'gone' }, P.every(i => app.view.s.cut.has(i))]])]),
    // what lies over a small group goes, as over a single part; a limb is seen whole anyway
    lay0(){ const v = app.view, s = v.s; s.solo = st.solo ? new Set(Q) : null; s.glass = st.glass ? new Set(Q) : null; let r = { dir: HOME, off: [] }; if(id === 'skin' || wide){ v.round(id === 'skin' ? 'muscle' : R); app.stage.porcelain({ ...clay(R), pale: PALE.includes(id) }); v.bare(Q, []); v.hold(Q); if(id !== 'skin') r.dir = side(key, P); } else r = hold(Q, { round: R, solid: st.spread }); const b = r.dir !== HOME, z = r.clear || ''; if(b !== p.behind || z !== p.clear){ p.behind = b; p.clear = z; shell.words(p.words()); } return r; },
    stage(S, v, how){ if(plain){ v.round(R); S.porcelain(clay(R)); v.hold(null); return shots.layer(R, how); } v.spread(st.spread ? P : null, how === 'now', wide); const r = p.lay0(); st.spread && !wide ? shots.box(v.m.bounds(P), how, r.dir) : r.clear === 'sole' ? shots.sole(P, how) : wide ? shots.home(r.dir, how) : nearer(P, E, how, r.dir); }, leave(){ shell.tell(''); app.view.body && app.view.spread(null); } };
  return p;
}
// several parts together may stand a fifth larger than a single one: what they are is read from the whole, not from what lies round it
function nearer(P, E, how, dir){ shots.part(P, how, dir); const o = shots.last, k = Math.min(1.22, ((L.ph ? L.W : L.right - L.left) - 72) / ((E[1] - E[0]) * o.ppm), (L.ph ? L.cl - 130 : L.H - 240) / ((E[3] - E[2]) * o.ppm)); if(k > 1) shots.go({ ...o, ppm: o.ppm * k }, how); else if(k < .92) shots.box(app.view.m.bounds(P), how, dir); }   // and all of them are seen, where of one long part the middle would do
route.on('layers', ([id], st) => { if(!id) return all19(st); const k = idx(id); if(k < 0) return 'layers'; return leaf({ key: 'layers ' + id, k, zh: zhOf(id), P: app.body.byLayer[k], has: tree.layer(k), up: 'layers', back: `全部 ${count.layers} 层`, all: true }, st); })
  .on('group', ([n], st) => { if(!/^\d+$/.test(n)) return picks(n || '', st); n = +n; const G = db.body.groups, g = G[n]; if(!g || !tree.all(n).length) return null; const id = db.body.layers[g[0]].id; if(tree.root(n)) return 'layers/' + id; const u = tree.up(n), zh = tree.name(n), organ = id !== 'attach' && ORGANS.find(o => o[1] === zh || o[1] + '骨' === zh), all = tree.all(n);
    // the skull taken apart is 22 bones: the hollows in them stand below as what they are, and the lower jaw belongs to it
    const P = organ && organ[0] === 'skull' && apart.organParts ? apart.organParts('skull') : all, on = new Set(P), rest = all.filter(i => !on.has(i)), teeth = rest.length ? tree.all(G.findIndex(x => x[2] === '牙' && x[0] === g[0])) : []; return leaf({ key: 'group ' + n, k: g[0], zh, P, rest, more: teeth, has: rest.length ? { groups: [], parts: P } : tree.under(n), organ, up: u < 0 ? 'layers/' + id : 'group/' + u, back: u < 0 ? zhOf(id) : tree.name(u) }, st); });
// ---- several picked one by one: Shift or Cmd and press. #group/<token>,<token>…, the same deeds as for a group, and all of them out of the body at once -----
const split = l => { const P = db.body.parts, m = new Map(); for(const i of l) (m.get(P[i].c) || m.set(P[i].c, []).get(P[i].c)).push(i); return [...m.values()]; }, tok = l => both(l) ? slug(db.body.parts[l[0]].c) + '~b' : token(l);
function picks(t, st){
  const Q = split([...new Set(t.split(',').flatMap(x => { const [s, d = 'r'] = x.split('~'), c = bySlug(s); return c < 0 ? [] : partsOf(c, d); }))]), P = Q.flat(), to = l => 'part/' + tok(l).replace('~', '/'); if(!Q.length) return null; if(Q.length === 1 && !both(Q[0])) return to(Q[0]);   // one is the page of that part
  const id = l => db.body.layers[db.body.parts[l[0]].L].id, R = ([st.layer, ...Q.map(l => roundFor(id(l)))].find(r => r && roundOf(r) && Q.every(l => roundOf(r).on.includes(id(l)))) || roundFor(id(Q[0]))), n = Q.reduce((s, l) => s + (both(l) ? 2 : 1), 0), E = extent(P, HOME, true), wide = E[3] - E[2] > .62;
  const p = { tool: 'whole', lay: 'words', scene: 'body', column: { kind: 'layers', at: R }, up: to(Q.at(-1)), key: 'picks', parts: P, tokens: Q.map(tok),
    words: () => h('div', { class: 'leaf' }, backRow(), shut(), h1(`选中的 ${n} 件`), acts([['都拉出来', { go: 'out/' + p.tokens.join(','), main: true }]], 'first'), h('div', { class: 'rows tree' }, Q.map(l => item('c' + db.body.parts[l[0]].c, nameOf(db.body.parts[l[0]].c), to(l), l, both(l) ? '左右各一' : paired(db.body.parts[l[0]].c) ? SIDE[db.body.parts[l[0]].s] : ''))), !coarse() && note('按住 Shift 再点一块，它就加进来；点已选中的，就去掉它。'), h2('换个看法'), seg([['只看这几件', { act: 'solo' }, !!st.solo], ['周围变透明', { act: 'glass' }, !!st.glass], ['拿掉这几件', { act: 'gone' }, P.every(i => app.view.s.cut.has(i))]])),
    lay0(){ const s = app.view.s; s.solo = st.solo ? new Set(P) : null; s.glass = st.glass ? new Set(P) : null; return hold(P, { round: R, dir: st.dir, covered: wide }); },
    stage(S, v, how){ v.spread(null); const r = p.lay0(), dir = st.dir || r.dir; wide ? shots.home(dir, how) : nearer(P, E, how, dir); }, leave(){ shell.tell(''); } };
  return p;
}
// what is picked now, as a list of parts, becomes that page; the next one picked takes its place in the history: one step back leads to where one began
act.picks = l => { if(!l.length) return route.out(); const Q = split(l), many = Q.length > 1 || both(Q[0]), st = route.here().state; route.go(many ? 'group/' + Q.map(tok).join(',') : 'part/' + token(Q[0]).replace('~', '/'), { replace: shell.now.key === 'picks', state: { layer: app.view.s.round, ...(st.dir && { dir: st.dir }) } }); shell.live(many ? `选中 ${Q.length} 件。` : `${nameOf(db.body.parts[l[0]].c)}。`); };
const listOf = id => { const n = +id.slice(1), v = app.view; return id[0] === 'g' ? tree.all(n) : v.body ? (shell.now.parts || []).filter(i => v.def.parts[i].c === n) : v.m.byConcept[n]; };
const again = o => { same(o); return route.again(); }, mine = () => shell.now.word === 'group', part = { solo: act.solo, glass: act.glass };
Object.assign(act, {
  // an eye in a list, on the body and in a scene: this group, this pair, gone or back. data-id: g and the number of a group, c and that of a name
  see(b){ const v = app.view, l = listOf(b.dataset.id), off = l.every(i => v.s.cut.has(i)); off ? v.back(l) : v.gone(l); shell.words(shell.now.words()); shell.tell(`已${off ? '放回' : '拿掉'}${b.dataset.name}`, { undo: () => act.undo() }); },
  spread(){ const on = !route.here().state.spread; again({ spread: on }); shell.live(on ? '拆开了，每一件都离开一步。' : '又合拢了。'); },
  // the same two deeds as for a part (hand.js), for a whole group; they stand in the history, so the way back brings them back
  solo(){ if(!mine()) return part.solo(); const on = !route.here().state.solo; again({ solo: on, glass: false }); if(on) shell.tell(`只看${$('#text h1').textContent}`, { undo: () => again({ solo: false }) }); },
  glass(){ if(!mine()) return part.glass(); again({ glass: !route.here().state.glass, solo: false }); },
});
// Z takes back the last step, as Cmd or Ctrl with it does (app.js)
addEventListener('keydown', e => { if(e.key.toLowerCase() !== 'z' || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || e.target.matches && e.target.matches('input:not([type=range]), textarea') || !shell.now || !app.view || !app.view.s) return; e.preventDefault(); act.undo(); });
// a line under the pointer, or in focus, lights up what it stands for
const lit = e => { const r = e.target.closest && e.target.closest('[data-row], [data-see], .legend [data-id]'), v = app.view; if(!v || !v.m || !v.body && !(r && r.dataset.see)) return; if(r === lit.at) return; lit.at = r; if(!r) return v.hover([]); const l = r.dataset.row ? v.m.byLayer[idx(r.dataset.row)] : r.dataset.see ? listOf(r.dataset.see) : toned(shell.now.tint, r.dataset.id); v.hover(l.filter(i => v.m.alT[i] > .03)); };
if(!coarse()) for(const k of ['pointerover', 'focusin']) $('#text').addEventListener(k, lit, { passive: true }); $('#text').addEventListener('pointerleave', () => { if(lit.at){ lit.at = null; app.view && app.view.m && app.view.hover([]); } });
