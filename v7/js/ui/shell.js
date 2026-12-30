// The frame of the page: where things stand (layout, L), what is shown now (shell.show), what is said beside it (tell, live, tag). It knows no route, no layer, no name:
// column.js, bar.js, hand.js hang themselves on its events ('show', 'layout', 'move'). It is the only place that writes on <body>.
import { h, $, fill, icon, clamp, calm } from './dom.js';

// the one object that everything hangs on; app.js fills it: stage, view, section, labels, models (id -> model)
export const app = { models: new Map(), stage: null, view: null, ready: false, get body(){ return this.models.get('body'); } };

// ---- places ------------------------------------------------------------------------------------------------------------
export const L = { get grown(){ return document.body.classList.contains('grown'); } };   // grown: the options of the bar are open
const phone = () => innerWidth <= 760 && innerHeight >= 500;
export function layout(){
  const W = innerWidth || L.W || 1440, H = innerHeight || L.H || 900, ph = phone(),   // a window without a size (a hidden frame, a page being put away) keeps the last one: no length here may ever be nothing
     low = !ph && H < 500, short = ph && H < 740, one = ph || low, now = shell.now;
  const cl = !ph ? 0 : short && now && now.word === 'quiz' ? 292 : clamp(Math.round(H * .5308), 330, 448);   // where the words begin on a phone
  // u: on a large desk everything is so many times as large, the same number as --u in app.css (type, columns, bar and all lengths there hang on it); side: a wide window keeps the columns in a frame of 1.55 times its height
  const u = clamp(Math.min(W / 1520, H / 900), 1, 1.45), side = W < 1181 ? 0 : Math.max(0, Math.min((W - 1.55 * H) / 2 - 40 * u, W / 2 - 760));
  const m = one ? 20 : W < 1181 ? 28 : 40 * u + side, tw = W < 1181 ? 280 : 336 * u;  // margin, width of the words
  const left = ph ? 0 : low ? 108 : m + 108 * u, right = ph ? W : W - m - tw;   // the free picture lies between them
  const axis = ph ? W / 2 : Math.round((left + right) / 2);
  const head = ph ? 172 : low ? 18 : clamp(H * .048, 30, 46 * u), feet = H - (ph ? 110 : low ? 82 : H < 780 ? 100 : 116 * u);
  const sink = ph ? [cl - 52, cl] : low ? [H - 150, H - 74] : [H - 210 * u, H - 100 * u];   // something seen from near ends softly before the bar, on a phone before the words
  const k = ph ? (cl - 76) / 372 : 1, V = y => 64 + (y - 64) * k;      // V: a height given for 390 × 844, on this phone
  // a tablet that stands: a section takes the whole width above, under it the small body has its place at the left (small: x, y, width, height), the words stand beside it
  const tall = !ph && W < 1024 && H > W, cuty = Math.round(128 + H * .38), small = tall ? [m, cuty + 48, Math.round(W * .34), Math.min(420, H - 100 - cuty - 48)] : u > 1 || side ? under(m, feet, u) : null;
  Object.assign(L, { W, H, u, ph, low, short, one, tall, small, cl, m, tw, left, right, axis, head, feet, sink, k, V });
  const full = now && now.lay === 'full', S = document.documentElement.style; S.setProperty('--cl', cl + 'px'); S.setProperty('--tr', right + 'px'); S.setProperty('--bax', axis + 'px'); { const T = document.querySelectorAll('#bar .tool'), w = ph ? 0 : [...T].reduce((s, b) => s + b.offsetWidth, 0); if(w) S.setProperty('--bw', w + 24 * u + 'px'); const plain = low && !matchMedia('(pointer: coarse)').matches; for(const b of T) plain ? b.title = b.textContent.trim() : b.removeAttribute('title'); }   // the tools stand where they are, whatever the page and its options: their own middle is the middle of the free picture
  document.documentElement.classList.toggle('tall', tall); if(tall){ S.setProperty('--cutx', small[0] + small[2] + 4 + 'px'); S.setProperty('--cuty', small[1] + 'px'); } S.setProperty('--axis', (full ? W / 2 : axis) + 'px');   // over the whole width the middle is the middle of the window
  return L;
}

// the room of the small body beside a section on a large desk: its feet at the height of all feet, its disc 22 px inside the frame (476 x 1125 units, with 6 % of air on every side as shots.cutBody has it)
const under = (m, feet, u) => { const h = Math.max(120, feet - 92 * u), w = h * 476 / 1125; return [m + 22 * u + w / 2 - w / 1.76, feet - h / 2 - h / 1.76, w / .88, h / .88]; };

// one spring for everything that has weight
// A goal that is no number is refused: a spring that has once been NaN never comes back
export class Spring { constructor(v, k = 62, z = 1){ this.v = this.t = Number.isFinite(v) ? v : 0; this.s = 0; this.k = k; this.c = 2 * z * Math.sqrt(k); }
  to(t){ if(Number.isFinite(t)) this.t = t; } set(v){ if(Number.isFinite(v)){ this.v = this.t = v; this.s = 0; } }
  step(dt){ this.s += ((this.t - this.v) * this.k - this.s * this.c) * dt; this.v += this.s * dt; return Math.abs(this.t - this.v) > 1e-4 || Math.abs(this.s) > 1e-3; } }
// springs moved with the pictures of the stage: f(dt) says whether it still moves. A second one with the same name takes the place of the first
export function move(name, f){ let t = performance.now(); app.stage.run(name, 6000, () => { const n = performance.now(); let dt = Math.min(.1, (n - t) / 1000), on = true; t = n; for(; dt > 1e-5 && on; dt -= 1 / 60) on = f(Math.min(dt, 1 / 60)); if(!on) app.stage.stop(name); }); }

// ---- the page ------------------------------------------------------------------------------------------------------------
const ls = {}; let sayT = 0, turn = 0, told = null, stays = null;
export const shell = {
  now: null,
  on(k, f){ (ls[k] ||= []).push(f); return shell; }, emit(k, a){ for(const f of ls[k] || []) f(a); },

  // how: 'move' (the camera goes there), 'now' (it stands there at once: first picture, changed window)
  async show(p, how = 'move'){
    const old = shell.now, my = ++turn, same = !!old && !!p.key && old.key === p.key, B = document.body, D = B.dataset; if(old && old !== p && old.leave && !same) old.leave(p);
    shell.now = p; D.tool = p.tool || ''; D.lay = p.lay; D.word = p.word || ''; D.view = p.side || '';
    const home = p.lay === 'home', move = old && B.classList.contains('first-page') !== home && $('#text > :not(.gone)'), at = move && move.getBoundingClientRect();
    B.classList.toggle('first-page', p.lay === 'home'); B.classList.toggle('deep', p.lay === 'words'); B.classList.toggle('answer', p.word === 'ask'); B.classList.toggle('dead', !!p.dead); B.classList.toggle('flat', !!p.flat); B.classList.remove('under', 'over'); B.classList.toggle('busy', p.lay === 'words' || p.lay === 'index');
    layout(); if(move) leave(move, at, home); if(told !== null && p.address !== told) shell.tell(''); shell.emit('show', p);
    const later = typeof p.words === 'function', here = () => my === turn, set = () => { words(later ? p.words() : p.words, same); step(p.step); title(p); shell.emit('words', p); };
    if(app.view && p.scene && (!app.view.def || app.view.def.id !== p.scene)){ if(!later) set(); const m = await app.open(p.scene, p, here); if(!here() || !m) return; how = how === 'now' ? how : 'move'; if(later) set(); } else set();
    if(p.stage && app.view && app.view.def) p.stage(app.stage, app.view, calm() ? 'now' : how); if(old && !same) shell.live(p.live || ($('#text > :not(.gone) h1') || $('#title') || {}).textContent || ''); shell.emit('shown', p);   // whoever listens instead of looking hears which page stands there now; what a deed says after it takes its place
  },
  // the words of the present page anew, for example after something was taken away. The headline stays
  words(el){ words(el, true); shell.emit('words', shell.now); },
  // the figure reaches under the column: the ground stands behind it
  under(on){ document.body.classList.toggle('under', !!on); },
  // the same at the right, when a hand has drawn the figure so near that it reaches under the words
  over(on){ document.body.classList.toggle('over', !!on); },
  measure,

  // ---- what is said ------------------------------------------------------------------------------------------------------
  // the notice over the bar; undo: what its one word to press does, label: that word. With 撤销 (or here) it belongs to the page it was said on and goes with it: over another one its word would mean something else
  // stay: it is said until it is taken back with stay: true and no text; what else is said meanwhile comes over it for its moment
  tell(text, o = {}){
    if(o.stay) stays = text ? { text, o } : null; else if(!text && stays) return shell.tell(stays.text, stays.o);
    const e = $('#say'); clearTimeout(sayT); told = text && (o.undo || o.here) && shell.now ? shell.now.address : null; if(!text) return e.classList.remove('on'); const f = o.undo || o.act;
    fill(e, h('span', null, text), f && h('button', { onclick: () => { if(!o.stay) e.classList.remove('on'); f(); } }, o.label || '撤销')); e.classList.toggle('live', !!f); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
    if(o.stay) return; const off = () => e.matches(':hover, :focus-within') ? sayT = setTimeout(off, 1000) : stays ? shell.tell('') : e.classList.remove('on'); sayT = setTimeout(off, o.ms || (f ? 8000 : 3200));
  },
  live(text){ const e = $('#live'); e.textContent = ''; setTimeout(() => { e.textContent = text; }, 60); },
  // the name under the pointer, 14 px to the right and below; over a finger it stands above
  tag(text, x, y, finger){ const e = $('#tag'); if(!text) return e.classList.remove('on'); if(e.textContent !== text) e.textContent = text; const w = e.offsetWidth, k = e.offsetHeight; e.style.transform = `translate(${Math.round(finger ? clamp(x - w / 2, 8, L.W - w - 8) : x + 14 + w > L.W - 8 ? x - 14 - w : x + 14)}px, ${Math.round(finger ? Math.max(8, y - 56 - k) : Math.min(y + 14, L.H - k - 8))}px)`; e.classList.add('on'); },
};

// The words stand somewhere else on the next page: the old ones fade where they stood, at once. On a phone the headline of the whole body goes without fading (its place is under the discs),
// and coming back it waits until the head of the figure is below it
let left = null, late = false;
const token = T => { const f = document.activeElement; return f && T.contains(f) ? f.dataset.act || f.dataset.go || '' : null; };
function leave(old, at, home){
  const T = $('#text'); left = token(T); late = L.ph && home; old.inert = true; old.classList.remove('new', 'same'); old.classList.add('gone'); if(calm() || L.ph && !home) return old.remove();
  const t = T.getBoundingClientRect();   // the words of the whole body stand round the middle of the window, so their box grows both ways when the new ones come
  old.style.cssText = `left: ${at.left - t.left}px; right: auto; top: ${home && !L.ph && L.H >= 500 ? `calc(50% + ${at.top - t.top - t.height / 2}px)` : at.top - t.top + T.scrollTop + 'px'}; width: ${at.width}px; clip-path: inset(${L.ph ? Math.max(0, L.cl - at.top) : 0}px 0 ${Math.max(0, at.bottom - L.H + (L.ph ? 96 : 24))}px 0)`; setTimeout(() => old.remove(), 140);
}
// a gets the children of b; what is in both stays, what is new comes in where it belongs. says: what a reader has of an element, its words and where they lead (a small picture that has come meanwhile makes no difference)
const says = e => e.localName + e.textContent + [e, ...e.querySelectorAll('button')].map(x => [x.dataset.go, x.dataset.act, x.getAttribute('aria-pressed')]).join();
function settle(a, b){
  let at = a.firstElementChild; const next = () => { const x = at; at = at.nextElementSibling; return x; };
  for(const n of [...b.children]){ let m = at; while(m && says(m) !== says(n) && !(m.matches('.more') && n.matches('.more'))) m = m.nextElementSibling; if(m){ while(at !== m) next().remove(); if(says(next()) !== says(n)) settle(m, n); } else { a.insertBefore(n, at); calm() || n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }); } }
  while(at) next().remove();
}
// the old words go, the new ones come from below; the focus stays on the button that does the same, else it goes to the headline
function words(el, same){
  const T = $('#text'), old = [...T.children].find(c => !c.classList.contains('gone')), had = token(T) ?? left; left = null; if(el === old && el) return measure();
  if(!el){ T.replaceChildren(); return measure(); }
  const h1 = e => e && e.querySelector('h1')?.textContent, kept = same || old && h1(old) && h1(old) === h1(el), top = kept ? T.scrollTop : 0; if(old) for(const c of [...T.children]) if(c !== old) c.remove();
  const early = !same && old && kept && old.classList.contains('early');   // the page's own first words are these very words: they change places without a sign (only what the page could not know yet comes in, .la on a phone)
  // the text under the headline is the same: then everything that is the same stays where it is, and only the rest changes (the small line, which says how the figure stands now)
  const lead = e => e.querySelector('.more > p'); if(old && kept && !same && !early && lead(old) && lead(el) && says(lead(old)) === says(lead(el))){ settle(old, el); old.classList.remove('new', 'same', 'first'); late = false; if(had !== null && !T.contains(document.activeElement)){ const k = had && [...old.querySelectorAll('button')].find(b => (b.dataset.act || b.dataset.go) === had) || old.querySelector('button.la, h1'); if(!k.matches('button')) k.tabIndex = -1; k.focus({ preventScroll: true }); } return measure(); }
  if(old){ if(same || early || calm()) old.remove(); else { old.classList.remove('new', 'same'); old.classList.add('gone'); old.inert = true; setTimeout(() => old.remove(), 140); } }
  el.classList.remove('gone'); const unseen = same && old && performance.now() - old.born < 60 && (old.classList.contains('new') ? 'new' : old.classList.contains('same') && 'same'); el.born = performance.now(); el.style.animationDelay = late && !same ? '.4s' : ''; late = false; if(!same) el.classList.add(early ? 'first' : kept && old ? 'same' : 'new'); else if(unseen) el.classList.add(unseen); T.append(el); T.scrollTop = top; measure();
  if(had !== null){ const b = had && [...el.querySelectorAll('button')].find(b => (b.dataset.act || b.dataset.go) === had), k = b || el.querySelector('h1'); if(k){ if(!b) k.tabIndex = -1; k.focus({ preventScroll: true }); } }
}
// long: there is more than fits, so the foot fades; scrolled: something lies above, so the head fades (phone)
function measure(){ const T = $('#text'); if(!T) return; T.classList.remove('long'); T.classList.toggle('long', T.scrollHeight > T.clientHeight + 3 && (L.low || document.body.dataset.lay !== 'home')); T.classList.toggle('scrolled', T.scrollTop > 6); }
function step(el){ const s = $('#step'); s.replaceChildren(...(el ? [el] : [])); s.classList.toggle('on', !!el); document.body.classList.toggle('steps', !!el); }
// title and slider of a picture over the whole width
function title(p){
  const t = $('#title'), s = $('#spread'), r = $('input', s), o = p.slider, [a, b] = s.querySelectorAll('span'); t.innerHTML = p.title || ''; if(p.back) t.append(h('button', { class: 'ix', 'aria-label': p.back[0], title: p.back[0], data: { act: p.back[1] } }, icon('shut'))); s.classList.toggle('on', !!o); if(!o) return; a.textContent = o.a; b.textContent = o.b; r.setAttribute('aria-label', o.say || '拆开多少');
  const paint = () => r.style.setProperty('--v', r.value + '%'); if(document.activeElement !== r || !r.matches(':active')) r.value = Math.round(o.v * 100); paint(); r.oninput = () => { paint(); o.on(r.value / 100, false); }; r.onchange = () => o.on(r.value / 100, true);
}
export function frame(){
  document.addEventListener('touchstart', () => {}, { passive: true });   // without a listener Safari on the phone knows no :active
  layout(); $('#text').addEventListener('scroll', () => $('#text').classList.toggle('scrolled', $('#text').scrollTop > 6), { passive: true });
  let q = 0; addEventListener('resize', () => { cancelAnimationFrame(q); q = requestAnimationFrame(() => { const ph = L.ph; layout(); shell.emit('layout', L); const p = shell.now; if(ph !== L.ph && p && p.word === 'scene' && typeof p.words === 'function' && app.view && app.view.def && app.view.def.id === p.scene) words(p.words(), true); measure(); if(p && p.stage && app.view && app.view.def && (!p.scene || app.view.def.id === p.scene)) p.stage(app.stage, app.view, 'now'); }); });
}
