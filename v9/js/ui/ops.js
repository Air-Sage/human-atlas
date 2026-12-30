// 手术, as much of it as comes with the first page: how many operations there are and the way in. The rest is fetched when somebody goes there (surgery.js, surgery.css, data/op/), touches the finder or opens the page of a part (ops-find.js).
import { $, h } from './dom.js';
import { app, shell } from './shell.js';
import { route } from './route.js';
import { act, also, h2 } from './words.js';

export const N = /*N*/16/*N*/;   // written by tools/surgery/index.mjs
export const tai = n => n === 2 ? '两台' : n + ' 台';
let S = null, way = null, F = null, find = null;
const sheet = () => new Promise((ok, no) => { const l = h('link', { rel: 'stylesheet', href: './css/surgery.css' }); l.onload = ok; l.onerror = () => { l.remove(); no(new Error('surgery.css')); }; document.head.append(l); });
export const get = () => way ||= Promise.all([import('./surgery.js'), sheet(), fetch(app.opsFile || './data/op/index.json').then(r => r.json())]).then(([m, , I]) => { m.begin(I); return S = m; }).catch(e => { way = null; throw e; });
route.on('surgery', (a, st) => { if(S) return S.page(a, st); const one = a.length > 0, here = () => route.here().word === 'surgery'; return { tool: '', lay: one ? 'words' : 'full', scene: 'body', side: one ? 'op' : 'ops', column: null, fixed: true, waiting: true, key: 'surgery on its way', up: '', title: '', words: one ? h('div', null, h('h1', null, '手术'), h('p', { class: 'la' }, '正在取')) : null,
  stage(){ get().then(() => here() && route.again('now'), e => { console.warn(e); here() && shell.tell('手术的目录没有取回来。', { act: () => route.again(), label: '再试一次', ms: 30000 }); }); } }; });
// in the directory the same button leads out again, as 目录 does
act.ops = () => { const at = route.here(); at.word === 'surgery' && (!at.args.length || (history.state || {}).from === 'surgery') ? route.out() : route.go('surgery'); };
document.addEventListener('pointerover', e => { if(e.pointerType !== 'touch' && e.target.closest && e.target.closest('[data-act=ops], [data-go^=surgery]')) get().catch(() => {}); }, { passive: true });
shell.on('show', p => { const b = $('#opsb'); b && b.setAttribute('aria-current', String(p.word === 'surgery')); }).on('words', p => { if(p && p.word === 'part') more().then(() => F && F.beside(), () => {}); });
also.push(() => N ? [h2('也可以看'), h('div', { class: 'asks' }, h('button', { data: { go: 'surgery' } }, N > 1 ? `手术怎么做：${tai(N)}，一步一步看` : '手术怎么做，一步一步看'))] : null);   // these words stand in index.html as well, before the program is here

// for the finder (search.js)
const more = () => find ||= !N && !app.opsFile ? Promise.resolve() : import('./ops-find.js').then(m => m.load().then(() => F = m)).catch(e => { find = null; throw e; });
$('#q').addEventListener('focus', () => more().catch(() => {}));
export const hits = q => F ? F.hits(q) : { list: [], first: false }, goTo = o => route.go(o && o.id ? `surgery/${o.id}/1` : 'surgery'), label = o => F.label(o);
