// 手术: everyday words for the finder, and the line 相关手术 on the page of a part that an operation is about. Comes when the finder is touched or a part is opened (ops.js)
import { $, h, icon } from './dom.js';
import { db } from './data.js';
import { app, shell } from './shell.js';
import { h2 } from './words.js';
import { N, tai } from './ops.js';

let F = []; export const load = () => fetch(app.findFile || './data/op/find.json').then(r => r.json()).then(j => { F = j; });
const REST = /手术|怎么|做法|过程|步骤|视频|演示|动画|一台|如何|是什么|什么样|怎样|样|做|的|是|看|[？?，,。\s]/g;
const NONE = { none: 1 };   // an operation that is asked for and is not there yet: say so and offer those that are
// what the finder gives for q: { list, first }. first: the words mean an operation and nothing else, so it stands above everything that merely contains them
export function hits(q){
  if(!q) return { list: [], first: false }; const bare = q.replace(REST, ''); if(!bare) return { list: /手术/.test(q) ? [null] : [], first: true };
  const S = F.filter(o => o.id).map(o => { let v = 0, all = false; const see = (w, weak) => { if(w === bare){ v = Math.max(v, weak ? 60 : 99); all ||= !weak; } else if(bare.length > 1 ? w.includes(bare) : w.startsWith(bare)) v = Math.max(v, 40 - w.length + bare.length); else if(w.length > 1 && bare.includes(w)){ v = Math.max(v, 20 + w.length); all ||= !weak && bare.length - w.length < 2; } }; for(const w of o.w) see(w); for(const w of o.a) see(w, true); return { o, v, all }; }).filter(x => x.v).sort((a, b) => b.v - a.v), big = S.length && S[0].v;
  if(!S.length) return { list: /手术/.test(q) || F.some(o => !o.id && o.w.some(w => bare.includes(w))) ? [NONE] : [], first: true };
  return { list: S.filter(x => x.v > big - 60).slice(0, 3).map(x => x.o), first: S.some(x => x.all) || S.length > 0 && /手术/.test(q) };
}
export const label = o => o && o.none ? [icon('sew'), h('span', null, '这台还没有，先看已有的手术'), h('em', null, tai(N))] : o ? [icon('sew'), h('span', null, o.zh), h('em', null, `${/手术$/.test(o.zh) ? '' : '手术，'}${o.n} 步`)] : [icon('sew'), h('span', null, '手术：从第一步到最后一步'), h('em', null, tai(N))];
export function beside(){ const p = shell.now, e = $('#text > div:not(.gone)'); if(!p || p.word !== 'part' || !e || !p.list || e.querySelector('.about-op')) return; const c = db.body.parts[p.list[0]].c, L = F.filter(o => o.c.includes(c)).slice(0, 2); if(!L.length) return; const at = e.querySelector('.share'), d = h('div', { class: 'about-op' }, h2('相关手术'), h('div', { class: 'asks' }, L.map(o => h('button', { data: { go: `surgery/${o.id}/1` } }, o.zh)))); at ? at.before(d) : e.append(d); shell.measure(); }
