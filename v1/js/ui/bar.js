// The four ways to look, and what the pressed one can do. What the options are comes from the module that owns the tool: bar.options('cut', () => [{ text, go | act, on, group }]).
import { $, h, fill } from './dom.js';
import { shell, app, L } from './shell.js';
import { route } from './route.js';

const lists = {}, B = $('#bar'), O = $('#opts'), first = {}; let open = false, keep = false;
export const bar = {
  options(tool, f, start){ lists[tool] = f; if(start) first[tool] = start; return bar; },   // start: address of the tool when it is pressed, () => string
  // the options out or in; the picture makes room for them on a phone
  open(on){ on = !!on && !!lists[shell.now.tool]; if(on === open) return paint(); open = on; document.body.classList.toggle('grown', on); paint(); shell.measure(); shell.emit('options', on); },
  get isOpen(){ return open; },
};
function paint(){
  const p = shell.now; for(const b of B.querySelectorAll('.tool')) b.setAttribute('aria-pressed', b.dataset.tool === p.tool); if(!open) return;
  let g; fill(O, lists[p.tool]().map(o => { const line = g !== undefined && o.group !== g && h('i', { 'aria-hidden': 'true' }); g = o.group; return [line, h('button', { class: 'opt', 'aria-pressed': String(!!o.on), 'data-go': o.go ?? null, onclick: o.act || null }, o.text)]; }));
  const on = $('[aria-pressed=true]', O); if(on && O.scrollWidth > O.clientWidth) O.scrollLeft = on.offsetLeft - (O.clientWidth - on.offsetWidth) / 2; edge(O);
}
// soft ends where more follows
export function edge(e){ const r = e.scrollWidth - e.clientWidth - e.scrollLeft; e.style.setProperty('--fl', e.scrollLeft > 2 ? '32px' : '0px'); e.style.setProperty('--fr', r > 2 ? '32px' : '0px'); }
O.addEventListener('scroll', () => edge(O), { passive: true });
B.addEventListener('click', e => {
  const b = e.target.closest('.tool'); if(!b) return; const t = b.dataset.tool, p = shell.now, id = p.scene && p.scene !== 'body' ? p.scene : '';
  if(t === p.tool && (t !== 'whole' || p.base)) return bar.open(!open);   // the pressed one again: what it can do
  if(t === 'whole') return route.go(!id && p.kept || id);   // first the whole thing again, and in a scene the scene. A part that was held before 拆开 or 剖切 is held again
  route.go(first[t] ? first[t](id) : t, { state: { kept: p.word === 'part' ? p.address : p.kept } });
});
O.addEventListener('click', e => { if(e.target.closest('.opt')){ keep = true; setTimeout(() => { keep = false; }, 0); } }, true);   // an option pressed keeps them out, also when it leads to the plain page (前)
shell.on('show', p => { const on = (!!p.options || keep && p.base) && !!lists[p.tool]; if(on !== open){ open = on; document.body.classList.toggle('grown', on); } paint(); });
shell.on('layout', () => paint());
bar.edge = edge;
