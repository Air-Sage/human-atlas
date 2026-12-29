// The four ways to look, and what the pressed one can do. What the options are comes from the module that owns the tool: bar.options('cut', all => [{ text, go | act, on, group }]).
// A page with always: true has the first of them out from the beginning (all is false then: 按部位 and 向四周 on the page of a system); the pressed tool pressed again brings the others.
import { $, h, fill } from './dom.js';
import { shell, app, L, layout } from './shell.js';
import { route } from './route.js';
import { shots } from './shots.js';

const lists = {}, B = $('#bar'), O = $('#opts'), first = {}; let open = 0, keep = '', last = null;   // open: 0 none are out, 1 only those that always are, 2 all
export const bar = {
  options(tool, f, start){ lists[tool] = f; if(start) first[tool] = start; return bar; },   // start: address of the tool when it is pressed, () => string
  // the options out or in; the picture makes room for them on a phone
  open(on){ const p = shell.now, n = !lists[p.tool] ? 0 : on ? 2 : p.always ? 1 : 0, was = open; if(n === was) return paint(); open = n; document.body.classList.toggle('grown', n > 0); if(L.low) layout(); paint(); if(!n === !was) return; shell.measure(); shell.emit('options', n > 0); },
  get isOpen(){ return open > 1; },
};
function paint(){
  const p = shell.now; for(const b of B.querySelectorAll('.tool')) b.setAttribute('aria-pressed', b.dataset.tool === p.tool); if(!open) return;
  let g; fill(O, lists[p.tool](open > 1).map(o => { const line = g !== undefined && o.group !== g && h('i', { 'aria-hidden': 'true' }); g = o.group; return [line, h('button', { class: 'opt', 'aria-pressed': String(!!o.on), 'data-go': o.go ?? null, onclick: o.act || null }, o.text)]; }));
  const on = $('[aria-pressed=true]', O); if(on && O.scrollWidth > O.clientWidth) { const x = on.offsetLeft - O.offsetLeft; O.scrollLeft = p.sys ? Math.max(0, x + on.offsetWidth + 40 - O.clientWidth) : x - (O.clientWidth - on.offsetWidth) / 2; } edge(O);
}
// soft ends where more follows
export function edge(e){ const r = e.scrollWidth - e.clientWidth - e.scrollLeft; e.style.setProperty('--fl', e.scrollLeft > 2 ? '32px' : '0px'); e.style.setProperty('--fr', r > 2 ? '32px' : '0px'); }
O.addEventListener('scroll', () => edge(O), { passive: true });
B.addEventListener('click', e => {
  const b = e.target.closest('.tool'); if(!b) return; const now = performance.now(), near = last && e.detail && now - last.t < 400 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 24; if(near && (last.tool !== b.dataset.tool || last.went)) return; const t = b.dataset.tool, p = shell.now; last = { t: now, x: e.clientX, y: e.clientY, tool: t, went: t !== p.tool };   // a hand that presses twice means one press: the second must not land in what the first has brought
  const id = p.scene && p.scene !== 'body' ? p.scene : '', held = route.here().state.kept || '';   // held: the part or the system the tool was pressed on
  // 往里看 in a scene goes one scale deeper, as long as there is one. The other ways in come out beside it when one enters from the body, and stay
  if(t === 'micro'){ const s = t === p.tool && bar.inner && bar.inner(); if(s || t !== p.tool && !id && !L.ph){ keep = (s ? open > 1 : true) && t; setTimeout(() => { keep = ''; }, 0); } if(s) return route.go(s.id); }
  if(p.shut && t === 'whole') return p.shut(); if(p.close && t === p.tool) return p.close();   // what stands open here closes here
  if(t === p.tool && (t !== 'whole' || p.base)) return bar.open(open < 2);   // the pressed one again: what it can do
  if(t === 'whole' && id && route.here().address === id && shots.mine) return route.go(/^layer\//.test(held) ? held : '');   // the scene is whole already and nobody has turned it: then the whole is the body
  if(t === 'whole') return route.go(!id && (held && p.word !== 'part' ? held : ring(p)) || id);   // first the whole thing again, and in a scene the scene. A part that was held before 拆开 or 剖切 is held again
  route.go(first[t] ? first[t](id) : t, { state: { kept: p.word === 'part' ? p.address : p.sys ? 'layer/' + p.sys : held } });
});
// the page of the system that has the ring, or that 拆开 was pressed on; the muscles are the body itself
const ring = p => { const a = p.word === 'apart' ? app.view.s && app.view.s.round : p.word === 'part' && p.column && p.column.kind === 'layers' && p.column.at; return a && a !== 'muscle' && a !== 'own' ? 'layer/' + a : ''; };
let hit = null; O.addEventListener('click', e => { const q = e.target.closest('.opt'), t = performance.now(); if(q && e.detail && hit && t - hit.t < 400 && Math.hypot(e.clientX - hit.x, e.clientY - hit.y) < 24){ e.stopPropagation(); return e.preventDefault(); } if(q){ hit = { t, x: e.clientX, y: e.clientY }; keep = shell.now.tool; setTimeout(() => { keep = ''; }, 0); } }, true);   // an option pressed keeps them out, also when it leads to the plain page (前)
shell.on('show', p => { const n = !lists[p.tool] ? 0 : p.options || keep === p.tool && p.base ? 2 : p.always ? 1 : 0; if(n !== open){ open = n; document.body.classList.toggle('grown', n > 0); if(L.low) layout(); } paint(); });   // on a low window the tools are narrower while the options are out: measured again
shell.on('layout', () => paint());
bar.edge = edge;
