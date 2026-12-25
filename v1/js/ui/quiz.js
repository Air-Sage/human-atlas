// 测验: ten questions on the model itself, of the body or of the scene that is open. Two ways: name what keeps its colour, or find what is named. Only what is right at the first try counts.
import { h, icon, store } from './dom.js';
import { db, K, info, nameOf, slug, roundFor, cards } from './data.js';
import { ON } from './view.js';
import { app, shell, L } from './shell.js';
import { route } from './route.js';
import { act, shut, h1, h2, lead, body, note, acts, near, seg } from './words.js';
import { hold } from './hand.js';
import { shots, BACK, HOME } from './shots.js';
import { lend } from './moves.js';
import { way } from './way.js';
import { groundOf } from '../engine/scene-loader.js';

const N = 10, MODE = [['name', '看图说名字'], ['find', '听名字找位置']], HARD = [['1', '常见的', 1], ['2', '多一些', 2], ['3', '全部', 9]];
const SETS = [['all', '全身', null], ['bone', '骨骼', ['bone']], ['muscle', '肌肉', ['muscle']], ['organ', '内脏', ['heart', 'resp', 'digest', 'urinary', 'genital', 'endocrine', 'lymph', 'cns']], ['vessel', '血管', ['artery', 'vein', 'heart']], ['nerve', '脑和神经', ['cns', 'pns', 'sense']], ['joint', '关节和韧带', ['ligament', 'bursa']]];
// what a question calls a thing, by its layer: measure word and noun
const KIND = { bone: '块骨头', muscle: '块肌肉', artery: '条动脉', vein: '条静脉', heart: '个部分', pns: '条神经', cns: '个部分', sense: '个部分', ligament: '个结构', bursa: '个结构', lymph: '个结构', skin: '块皮肤', fascia: '层筋膜' };
const pickOf = (k, list) => { const v = store.get(k); return list.some(x => x[0] === v) ? v : list[0][0]; }, mix = a => { for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let Q = null;   // the round that is being played: { scene, mode, set, list: [{ c, parts, four, said, tries, done, ok }] }

// the start page, in 目录
export function setup(){
  const row = (k, list) => { const now = pickOf(k, list); return seg(list.map(([id, t]) => [t, { act: 'qset', id: k, side: id }, now === id])); }; cards();
  return h('div', null, h2('怎么考'), row('q-mode', MODE), h2('考哪里'), row('q-set', SETS), h2('多难'), row('q-hard', HARD), acts([['开始', { act: 'round', main: true }]]));
}

// ---- which things can be asked: with a Chinese name, well enough known, large enough to be seen -------------------------------------------------------------------------------------------------
function pool(m, set, max){
  const d = m.def, S = SETS.find(s => s[0] === set), at = d.layers.findIndex(l => l.id === 'attach'), by = m.byConcept, seen = new Set(), out = []; const big = i => Math.hypot(...d.parts[i].sz);
  d.concepts.forEach((c, k) => { const i = by[k].find(i => d.parts[i].L !== at); if(i === undefined || !c[1] || seen.has(c[1])) return; if(d.id === 'body'){ const l = d.layers[d.parts[i].L].id, imp = c[K.imp]; if(l === 'attach' || l === 'skin' || l === 'fascia' || !/[\u3400-\u9fff]/.test(c[1]) || S && S[2] && !S[2].includes(l)) return; if(!(imp ? imp <= max : max > 1 || big(i) > .09)) return; } seen.add(c[1]); out.push(k); }); return out;
}
// wrong answers that could be right: the same kind of thing, close by; two names of nearly the same thing (眉 and 眉毛) never stand side by side
function others(m, c, from){
  const d = m.def, at = d.layers.findIndex(l => l.id === 'attach'), of = k => d.parts[m.byConcept[k].find(i => d.parts[i].L !== at)], p = of(c), u = m.unitScale(), n0 = d.concepts[c][1], P = from.filter(k => k !== c).map(k => { const q = of(k); return [(q.L === p.L ? 0 : 1) + Math.hypot(q.ce[0] - p.ce[0], q.ce[1] - p.ce[1], q.ce[2] - p.ce[2]) / u + Math.random() * .25, k]; }).sort((a, b) => a[0] - b[0]), out = [], names = [n0];
  for(const [, k] of P){ const n = d.concepts[k][1]; if(names.some(x => x.includes(n) || n.includes(x))) continue; names.push(n); out.push(k); if(out.length === 3) break; } return out;
}
const layerOf = (d, i) => d.layers[d.parts[i].L].id;
// can it be found by hand at all? Only what lies open from the front or from behind is asked for
function open(v, list, round){ if(round) v.round(round); const b = v.m.bounds(list); return (round ? [HOME, BACK] : [v.def.cam && v.def.cam.dir || HOME]).some(d => app.stage.covers(list, b, d, 1.5, { max: 1 }).seen > .3); }

function make(scene){
  const m = app.models.get(scene || 'body'); if(!m || !m.byConcept) return null; const body = !scene, d = m.def, set = body ? pickOf('q-set', SETS) : '', max = body ? +HARD.find(x => x[0] === pickOf('q-hard', HARD))[2] : 9, mode = pickOf('q-mode', MODE); let P = pool(m, set, max); for(const w of [2, 9]) if(body && P.length < N + 4 && w > max) P = pool(m, set, w);   // a small range is made up with less known things: a round has ten questions
  const at = d.layers.findIndex(l => l.id === 'attach'), list = [], v = app.view, here = v.m === m; for(const c of mix([...P])){ if(list.length === N) break; const all = m.byConcept[c].filter(i => d.parts[i].L !== at), pair = all.some(i => d.parts[i].s === 'l') && all.some(i => d.parts[i].s === 'r'), side = pair ? Math.random() < .5 ? 'l' : 'r' : '', parts = side ? all.filter(i => !d.parts[i].s || d.parts[i].s === side) : all; if(mode === 'find' && here && !open(v, parts, body && roundFor(layerOf(d, all[0])))) continue; list.push({ c, parts, four: mix([c, ...others(m, c, P)]), said: null, tries: 0, done: false, ok: false }); }
  return list.length ? { scene, mode, set, list } : null;
}
const good = () => Q.list.filter(q => q.ok).length, dots = k => h('div', { class: 'dots', role: 'img', 'aria-label': `对了 ${good()} 题` }, Q.list.map((q, i) => h('i', { class: i + 1 === k ? 'now' : q.done ? q.ok ? 'did' : 'miss' : null })));
const han = n => '零一两三四五六七八九十'[n] || String(n);

route.on('quiz', ([n]) => {
  if(!app.body || !Q) return 'index/quiz'; const all = Q.list.length, scene = Q.scene || 'body', base = { tool: '', lay: 'words', scene, up: Q.scene || 'index/quiz' }, m = app.models.get(scene), d = m.def, of = SETS.find(s => s[0] === Q.set);
  if(n === 'end'){
    const bad = Q.list.filter(q => !q.ok), round = Q.scene || !of || !of[2] ? 'muscle' : roundFor(of[2][0]); if(Q.list.some(q => !q.done)) return 'quiz/' + (1 + Q.list.findIndex(q => !q.done));
    return { ...base, column: Q.scene ? way.column(Q.scene) : { kind: 'layers', at: round }, round, key: 'quiz end', live: `${all} 题，对了 ${good()} 题。`,
      words: () => h('div', null, shut('结束测验'), h1(`${all} 题，对了 ${good()} 题`), dots(0), bad.length ? [h2(`再看看这${han(bad.length)}件`), near(bad.map(q => ({ zh: nameOf(d, q.c), ...(Q.scene ? { go: `${Q.scene}/part/${slug(q.c, d)}`, pic: 'k-' + Q.scene } : { go: 'part/' + slug(q.c), face: q.parts }) })))] : lead(Q.scene || pickOf('q-hard', HARD) === '3' ? '全对。' : '全对。可以把范围调大一点。'), acts([['再来一轮', { act: 'round', main: true }], ['换个范围', { act: 'qother' }]])),
      stage(S, v, how){ rest(S, v); if(v.body){ v.round(round); v.bare([], []); S.porcelain({ layer: round }); } v.hold(null); v.body ? shots.home(null, how) : shots.scene(how); }, leave: lend.back };
  }
  const first = Q.list.findIndex(q => !q.done), k = Math.max(1, Math.min(all, +n || 1)), q = Q.list[k-1]; if(!q.done && first >= 0 && first < k - 1) return 'quiz/' + (first + 1);
  const name = nameOf(d, q.c), layer = layerOf(d, q.parts[0]), round = Q.scene ? '' : roundFor(layer), find = Q.mode === 'find', go = k < all ? `quiz/${k + 1}` : 'quiz/end', I = info(d, q.c), told = I && I.s ? (I.s.match(/^[^。]+。/) || [I.s])[0] : '', what = KIND[layer] && !Q.scene ? KIND[layer] : '个', noun = '叫什么？';
  const head = !q.done ? find ? q.said === null ? `${name}在哪里？` : `那是${nameOf(d, q.said)}，再找找` : `这${what}${noun}` : q.ok || q.found ? `对，是${name}` : q.said === null || find ? `这是${name}` : `不对，是${name}`;
  return { ...base, tool: '', column: Q.scene ? way.column(Q.scene) : { kind: 'layers', at: round }, round, key: 'quiz ' + k, blind: !q.done, fixed: !q.done, live: q.done ? head + '。' : `第 ${k} 题。${head}`, quiz: q,
    pick: q.done ? null : hit => find ? hit ? tried(hit.part) : true : true,
    words: () => h('div', null, shut('结束测验'), h('p', { class: 'la up' }, `第 ${k} 题，共 ${all} 题`), h1(head),
      find ? !q.done && lead(q.said === null ? Q.scene ? '在画面里点一下。有三次机会。' : '在身上点一下。有三次机会。' : `要找的是${name}。还有${han(3 - q.tries)}次机会。`) : h('div', { class: 'pickq' }, q.four.map(c => h('button', { disabled: q.done, class: !q.done ? null : c === q.c ? 'ok' : c === q.said ? 'no' : 'rest', data: { act: 'answer', id: String(c) } }, nameOf(d, c), q.done && (c === q.c ? icon('yes') : c === q.said ? icon('shut') : null)))),
      q.done ? acts([[k < all ? '下一题' : '看成绩', { go, main: true }]]) : acts([['看答案', { act: 'answer', id: '-1' }]]), q.done && body(told), dots(k)),
    press(e){ if(e.key >= '1' && e.key <= '4' && !find && !q.done && q.four[e.key - 1] !== undefined){ say(q.four[e.key - 1]); return true; } if(e.key === 'ArrowRight' || e.key === 'Enter' && e.target.id === 'stage'){ if(q.done) route.go(go); return true; } if(e.key === 'ArrowLeft'){ if(k > 1) route.go('quiz/' + (k - 1)); return true; } },
    stage(S, v, how){
      rest(S, v); const show = !find || q.done; if(!v.body){ v.hold(show ? q.parts : null); const b = v.m.bounds(q.parts); v.bare(show ? q.parts : [], show ? S.covers(q.parts, b, v.def.cam && v.def.cam.dir || HOME, 2.4) : []); return shots.scene(how); }
      if(!show){ v.round(round); v.bare([], []); v.hold(null); S.porcelain({ layer: round }); return shots.home(null, how); } const r = hold(q.parts, { round }); v.s.sel = []; if(r.clear === 'sole') return shots.sole(q.parts, how); shots.part(q.parts, how, r.dir); const far = Math.max((L.ph ? L.cl : L.H) / .42, 18 / Math.max(...v.m.bounds(q.parts).size)); if(shots.last.ppm > far) shots.go({ ...shots.last, ppm: far }, how);   // never so near that the place in the body cannot be told, unless it would be too small to be seen
    },
    leave(next){ lend.back(next); if(!app.view.body && next.word !== 'quiz') app.view.bare([], []); } };
});
function rest(S, v){ if(v.body) return lend.take(v); if(v.s.ex.k) v.explode('radial', 0); S.ground(groundOf(v.def.id)); }
const now = () => shell.now.quiz;
function say(c){ const q = now(); if(!q || q.done) return; q.said = c < 0 ? null : c; q.done = true; q.ok = c === q.c; route.again('move'); }
// a press on the model while something is looked for: right, or what it was instead
function tried(i){ const q = now(), d = app.view.def, P = d.parts; if(!q || q.done) return true; if(P[i].on !== undefined && app.view.body) i = P[i].on; const c = P[i].c, right = c === q.c || nameOf(d, c) === nameOf(d, q.c); q.tries++; if(right){ q.done = q.found = true; q.ok = q.tries === 1; if(app.view.body) q.parts = app.view.mates(i); } else { q.said = c; if(q.tries >= 3) q.done = true; } route.again('move'); return true; }
Object.assign(act, {
  answer: b => say(+b.dataset.id), qset(b){ store.set(b.dataset.id, b.dataset.side); act.redraw(); }, qother(){ Q = null; route.go('index/quiz'); },
  // a new round: of the same scene when one was asked about, else as the start page says
  round(){ const s = Q && shell.now.word === 'quiz' ? Q.scene : ''; begin(s); },
  testme(b){ begin(b.dataset.id || (app.view.body ? '' : app.view.def.id)); },
});
function begin(scene){ cards(); const v = app.view; if(!scene && v.m !== app.body && app.body && !app.body.byConcept) return; if(!scene && v.body) lend.take(v); Q = make(scene || ''); Q ? route.go('quiz/1', { state: { ask: undefined } }) : shell.tell('这里的东西太少，考不了'); }
