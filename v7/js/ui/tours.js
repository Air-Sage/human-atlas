// 导览: walks from stop to stop, all of them from data/tours.json. Every stop has its address, its words (what is named in them lights up when it is touched), dots and buttons, its place in the body or in a scene, and what moves there.
import { h, $, calm } from './dom.js';
import { db, brk, nameOf, roundFor } from './data.js';
import { ON, OFF, GHOST } from './view.js';
import { app, shell, L } from './shell.js';
import { route } from './route.js';
import { link, act, shut, groupParts } from './words.js';
import { edge } from './bar.js';
import { shots, HOME, BACK } from './shots.js';
import { lend, dress, stand, film, away } from './moves.js';
import { systems } from './contents.js';
import { MOVES } from '../engine/body-motion.js';
import { groundOf } from '../engine/scene-loader.js';

// Bones held together by things that lie inside the joint: in the body only their edges are seen, the opened knee shows them all, and it has the same names
const BETTER = { 'skin-to-bone/8': { scene: 'knee', layers: null, hide: null, dir: null, round: 'bone' } };
// stops that lead into a scene this build does not have are left out, and so is a walk that would become too short
let P = null, T = null; export const load = () => P ||= fetch('./data/tours.json').then(r => r.json()).then(j => T = j.tours.map(t => ({ ...t, steps: t.steps.map((s, i) => ({ ...s, ...BETTER[t.id + '/' + (i + 1)] })).filter(s => !s.scene || s.scene === 'body' || db.byId.has(s.scene)) })).filter(t => t.steps.length > 3)).catch(() => { P = null; return []; });
// the second line of its card: what one learns on it, in a few words
const SHORT = { 'skin-to-bone': '一层一层往里走', meal: '一到三天', blood: '过心脏两次', motion: '不到五十分之一秒', breath: '把氧送到每个细胞', sight: '从角膜到后脑勺', hearing: '振动变成声音', urine: '每天过滤 180 升', birth: '从一个细胞开始', repair: '止血、打仗、修补' };
export const short = t => SHORT[t.id] || t.s || '';
const ST = { on: ON, off: OFF, ghost: GHOST }, SHELL = ['fascia', 'muscle', 'ligament', 'bone', 'sense'];

// parts meant by a name: a concept key, an English or Chinese name, or a whole group; "@l" at its end: only that side
export function find(name){
  const [n0, side] = String(name).split('@'), v = app.view, d = v.def, n = n0.toLowerCase(); let R = []; d.concepts.forEach((c, i) => { if(String(c[0]).toLowerCase() === n || c[2].toLowerCase() === n || c[1] === n0) R.push(...v.m.byConcept[i]); });
  R = R.filter(i => d.parts[i].L !== v.attachL); if(!R.length && v.body){ const g = d.groups.findIndex(g => g[3].toLowerCase() === n || g[2] === n0); if(g >= 0) R = groupParts(g).filter(i => d.parts[i].L !== v.attachL); } return side ? R.filter(i => !d.parts[i].s || d.parts[i].s === side) : R;
}
const get = x => x ? (Array.isArray(x) ? x : [x]).flatMap(find) : [];

// ---- the round layer a stop belongs to: what it points at, else what it shows; a scene belongs where the stop on the body beside it does, or where its own parts lie ----------------------
const first = (d, name) => { const n = name.split('@')[0].toLowerCase(), c = d.concepts.findIndex(c => c[2].toLowerCase() === n || String(c[0]).toLowerCase() === n), own = c < 0 ? -1 : d.parts.findIndex(p => p.c === c && d.layers[p.L].id !== 'attach'), g = own < 0 ? d.groups.findIndex(g => g[3].toLowerCase() === n) : -1, i = g < 0 ? own : groupParts(g).find(i => d.layers[d.parts[i].L].id !== 'attach') ?? -1; return i < 0 ? '' : d.layers[d.parts[i].L].id; };
function roundOn(s){
  const d = db.body, l = s.layers || {}, on = k => l[k] === 'on' || l[k] === undefined && l['*'] === 'on'; if(on('skin')) return 'skin'; if(on('fascia')) return 'fascia'; if(s.play && !s.focus){ const m = MOVES.find(m => m.id === s.play); if(m) return m.round; }
  const f = [].concat(s.focus || s.solo || [])[0], q = f && first(d, f); if(q) return roundFor(q); return on('muscle') ? 'muscle' : on('digest') || on('resp') || on('urinary') ? 'organ' : on('artery') || on('vein') ? 'vessel' : on('cns') || on('pns') ? 'nerve' : on('bone') ? 'bone' : 'muscle';
}
const AT = { 心与血: 'vessel', 脑与神经: 'nerve', 眼与耳: 'nerve', 肌肉: 'muscle', 骨与关节: 'bone', 皮肤: 'skin', 免疫与激素: 'vessel' };
function roundOfStop(t, k){
  const near = [k, ...t.steps.map((_, i) => i).filter(i => i !== k).sort((a, b) => Math.abs(a - k) - Math.abs(b - k) || a - b)].find(i => !t.steps[i].scene); if(near !== undefined) return roundOn(t.steps[near]);
  const n = {}; for(const s of t.steps) for(const x of systems(s.scene).slice(0, 1)){ const r = AT[x] || 'organ'; n[r] = (n[r] || 0) + 1; } return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || 'organ';
}

// ---- the picture of a stop on the body -------------------------------------------------------------------------------------------------------------------------------------------------------
// on: in its colour. ghost: porcelain, the bones and what covers them as the pale shell of the body. What the stop points at keeps its colour alone when it lies among many of its kind.
function set(s, r, v){ const S = app.stage;
  const d = v.def, l = s.layers || {}, st = d.layers.map(q => q.id === 'bursa' ? 'off' : l[q.id] ?? (l['*'] || (q.off ? 'off' : q.ghost ? 'ghost' : 'on'))), foc = get(s.focus), solo = s.solo ? s.solo === true ? foc : get(s.solo) : [], also = [...get(s.also), ...foc, ...solo], hide = new Set([...get(s.hide), ...s.focus && [].concat(s.focus).includes('Greater omentum') ? [] : get('Greater omentum')]), bare = !!s.layers && l.bone !== 'on' && !d.layers.some((q, i) => st[i] === 'on' && (q.id === 'skin' || q.id === 'muscle'));
  v.round(r); if(r !== 'skin'){ const z = v.s; z.layer = Uint8Array.from(d.layers, (q, i) => q.id === 'attach' || solo.length || bare && SHELL.includes(q.id) && st[i] !== 'on' ? OFF : st[i] === 'off' ? OFF : ON); z.shell = bare ? new Set(d.layers.map((q, i) => SHELL.includes(q.id) ? i : -1)) : null; z.also = new Set(); z.less = z.less && new Set([...z.less].filter(i => !/omentum/.test(d.concepts[d.parts[i].c][2]))); z.clay = r === 'fascia'; }
  const side = foc.length && Math.max(...v.m.bounds(foc).size) < .16 && r === 'bone' && foc.every(i => d.parts[i].s === d.parts[foc[0]].s) && d.parts[foc[0]].s; if(side) d.parts.forEach((p, i) => { if(p.s && p.s !== side && !also.includes(i)) hide.add(i); });
  v.s.soft = new Set(get(s.soft)); if(s.peel) v.s.peel = s.peel; if(s.half) v.s.half = true; const show = also.filter(i => !hide.has(i)); v.bare(show, [...hide]);
  const lit = new Set(show), ghost = d.layers.some((q, i) => st[i] === 'ghost' && v.s.layer[i] === ON), veil = d.layers.some((q, i) => q.id === 'muscle' && st[i] === 'ghost'), like = new Map(); if(foc.length && s.pick !== false && !solo.length) for(const i of foc) like.set(d.parts[i].L, 0); for(const p of d.parts) if(like.has(p.L)) like.set(p.L, like.get(p.L) + 1);
  const among = [...like].some(([k, n]) => st[k] === 'on' && n > 40), own = !show.length && !ghost || r === 'skin' || r === 'fascia' ? null : among ? foc : solo.length ? solo : veil ? show : d.parts.flatMap((p, i) => !hide.has(i) && (lit.has(i) || v.s.layer[p.L] === ON && st[p.L] === 'on') ? [i] : []);
  v.hold(own); v.s.sel = []; 
  // it lies behind things that are only there as porcelain: a few of them go, many turn to glass
  if(ghost && !veil && foc.length && s.pick !== false){ const off = S.covers(foc, v.m.bounds(foc), s.dir || HOME, 1.5, { enough: .8 }).filter(i => !lit.has(i)); if(off.length > 6) d.parts.forEach((p, i) => { if(st[p.L] === 'ghost' && v.s.layer[p.L] === ON && !lit.has(i)) v.s.soft.add(i); }); if(off.length) off.length > 6 ? v.apply() : v.bare(show, [...hide, ...off]); }
  S.porcelain({ layer: r, pale: !!own && foc.length > 0 && /^(bone|ligament|pns|cns|sense)$/.test(d.layers[d.parts[foc[0]].L].id) }); if(s.explode) v.explode(s.explode[0], s.explode[1]); return foc;
}
function place(s, r, foc, how){
  const dir = s.dir || null, back = dir && dir[2] < -.8 ? BACK : null, box = s.frame ? get(s.frame) : foc, m = s.play && MOVES.find(m => m.id === s.play); if(m && !foc.length) return stand(app.body.motion.look(m.id), how);
  if(r === 'skin') return shots.layer('skin', how); if(!box.length) return shots.home(back, how); const b = app.view.m.bounds(box); b.size[1] > .7 ? shots.home(back, how) : r === 'bone' && Math.max(...b.size) < .16 ? shots.box(b, how,  dir || HOME, undefined, s.margin || 1.7) : shots.part(box, how, dir || HOME);
}

// ---- words: {name|words} is a part that lights up -----------------------------------------------------------------------------------------------------------------------------------------------
let lit = '';
function rich(t){ const out = []; let i = 0; const put = s => { if(s) out.push(h('span', { html: brk(s) })); }; for(const m of t.matchAll(/\{([^|}]+)\|([^}]+)\}/g)){ put(t.slice(i, m.index)); out.push(h('button', { class: 'lit', data: { act: 'light', id: m[1] }, 'aria-pressed': 'false', onpointerenter: e => e.pointerType !== 'touch' && app.view.hover(find(m[1])), onpointerleave: () => app.view.hover([]) }, m[2])); i = m.index + m[0].length; } put(t.slice(i)); return out; }
const named = s => [...s.text.matchAll(/\{([^|}]+)\|([^}]+)\}/g)].map(m => [m[1], m[2]]);

route.on('tour', ([id, n = '1']) => {
  if(!T){ load().then(() => route.here().word === 'tour' && route.again()); return { tool: '', lay: 'words', scene: null, column: null, words: h('div', null, shut('结束导览')), up: 'index/tours', key: 'tour' }; }
  const t = T.find(x => x.id === id); if(!t || !db.body) return null; const all = t.steps.length, k = Math.max(1, Math.min(all, +n || 1)), s = t.steps[k-1], go = i => `tour/${id}/${i}`, last = k === all, texts = s.text.split('\n'), at = s.round || roundOfStop(t, k - 1), body = !s.scene || s.scene === 'body', mo = () => app.view && app.view.m && app.view.m.motion;
  return { tool: body ? 'whole' : 'micro', lay: 'words', scene: s.scene || 'body', column: { kind: 'layers', at }, round: at, up: 'index/tours', key: `tour ${id} ${k}`, live: `第 ${k} 站，共 ${all} 站：${s.t}。`, marks: !body, ...(s.play ? { on: () => !!mo() && !mo().still, now: () => body ? mo().text : undefined } : {}),
    points: body && at === 'muscle' && !s.focus ? () => named(s).slice(0, 5).map(([q, w]) => { const l = find(q); if(!l.length) return null; const p = app.view.def.parts, i = l.reduce((a, b) => p[b].ce[0] > p[a].ce[0] ? b : a), c = p[i].ce; return { text: w, at: [c[0], c[1], c[2] + p[i].sz[2] / 2] }; }).filter(Boolean) : null,
    words: () => h('div', null, shut('结束导览'), h('p', { class: 'la up' }, `${t.zh}，第 ${k} 站，共 ${all} 站`), h('h1', { html: brk(s.t) }), texts.map((x, i) => h('p', { class: i ? 'body' : 'lead' }, rich(x))), s.play && h('div', { class: 'acts' }, h('button', { class: 'second', data: { act: 'pause' } }, '停住'))),
    step: h('div', null, h('div', { class: 'dots', role: 'group', 'aria-label': '所有的站' }, t.steps.map((x, i) => h('button', { 'aria-label': `第 ${i + 1} 站：${x.t}`, title: x.t, 'aria-current': i + 1 === k ? 'step' : null, data: { go: go(i + 1) } }, h('i', { class: i + 1 === k ? 'now' : i + 1 < k ? 'did' : null })))), h('div', { class: 'acts' }, last ? h('button', { class: 'main', data: { act: 'out' } }, '走完了') : h('button', { class: 'main', data: { go: go(k + 1) } }, '下一站'), k > 1 && h('button', { class: 'second', data: { go: go(k - 1) } }, '上一站'))),
    press(e){ if(e.target.matches && e.target.matches('input') || e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; const i = k + (e.key === 'ArrowRight' ? 1 : -1); if(i > 0 && i <= all) route.go(go(i)); return true; },
    leave(next){ lit = ''; const m = mo(); if(m && m.on) m.play(false); if(app.section.on) app.section.set({ on: false }); lend.back(next); },
    stage(S, v, how){
      lit = ''; if(v.body){ lend.take(v); const m = mo(), mv = s.play && MOVES.find(x => x.id === s.play); if(mv && !s.focus){ dress(m.look(mv.id), v); if(!m.on || m.solo !== mv.id) m.play(true, mv.id, { still: calm() }); return place(s, at, [], how); } const foc = set(s, at, v); return place(s, at, foc, how); }
      if(v.s.ex.k) v.explode('radial', 0); S.ground(groundOf(v.def.id)); v.hold(null); if(s.cut) app.section.set({ on: true, name: s.cut[0], d: s.cut[1], flip: !!s.cut[2] }); else { const o = v.def.open && v.def.open.section; if(o && o.on !== false && !app.section.on) app.section.set({ on: true, name: o.name, d: o.d || 0, flip: !!o.flip }); }
      if(s.play && away(v.def, s.play)){ shell.now.marks = false; return film(mo(), s.play, how); } if(s.play) film(mo(), s.play, how, true); shots.scene(how);   // the whole scene, also where its film alone would be looked at from nearer: here names stand round it
    } };
});
// a part or a scene that was opened from a stop has the way back to it over its title
act.totour = () => history.back();
// for the finger the stops are wider than the row (words.css): the present one is drawn into the middle, from where the row stood at the last stop
let drawn = 0;
const row = how => { const d = $('#step .dots'), n = d && $('[aria-current]', d); if(!n) return void (drawn = 0); d.onscroll = () => { drawn = d.scrollLeft; edge(d); }; if(d.scrollWidth > d.clientWidth + 1){ const to = n.offsetLeft - d.offsetLeft - (d.clientWidth - n.offsetWidth) / 2; if(how === 'now' || calm()) d.scrollLeft = to; else { d.scrollLeft = drawn; d.scrollTo({ left: to, behavior: 'smooth' }); } } edge(d); };
shell.on('words', p => row(p && p.word === 'tour' ? 'move' : 'now')).on('layout', () => row('now'));
shell.on('words', p => {
  if(!p || p.word === 'tour' || p.lay !== 'words' || !/^tour\//.test((history.state || {}).from || '')) return; const d = $('#text > div:not(.gone)'), at = d && d.querySelector('.up, h1'); if(!at || d.querySelector('[data-act=totour]')) return; at.before(link('回到导览', { back: true, act: 'totour' })); shell.measure();
});
// a named part keeps its colour alone until it is pressed again. The camera stays: the stop is framed so that all it names can be seen
act.light = b => {
  const p = shell.now, v = app.view, l = find(b.dataset.id); if(p.word !== 'tour' || !l.length) return; v.hover([]); const off = lit === b.dataset.id; for(const q of document.querySelectorAll('#text .lit')) q.setAttribute('aria-pressed', 'false');
  if(off){ lit = ''; return p.stage(app.stage, v, calm() ? 'now' : 'move'); } lit = b.dataset.id; b.setAttribute('aria-pressed', 'true'); if(v.body){ const w = v.s.win; v.bare([...new Set([...(w ? w.show : []), ...l])], w ? [...w.hide].filter(i => !l.includes(i)) : []); } v.hold(l); v.s.sel = []; shell.live(`${b.textContent}亮着。`);
};
