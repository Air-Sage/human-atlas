// 剖切. The large picture is the section itself, painted flat (engine/section.js, alone()); beside it the small body shows where the plane lies: colour on one side, porcelain on the other. The address holds plane, millimetres and film.
// The plane is moved by the knob, by a finger or the mouse on the small body, by the slider in the words, by wheel and arrows; while it moves there are no names. Below: one half opened, and a scene cut open (there the section stays in space).
import { $, h, fill, clamp, store, calm } from './dom.js';
import { db, brk, slug } from './data.js';
import { app, shell, L, Spring, move } from './shell.js';
import { route } from './route.js';
import { bar } from './bar.js';
import { h1, la, body, lead, note, shut, h2, near, act } from './words.js';
import { shots } from './shots.js';
import { marks, airy } from './marks.js';
import { film } from './plate.js';
import { Shots, UNIT } from '../engine/shots.js';
import { home, groundOf } from '../engine/scene-loader.js';

const NAME = { axial: '横切', sagittal: '左右切', coronal: '前后切' }, SIDE = { axial: '从脚底往上看，图的左边是身体的右侧。', sagittal: '从左侧看，图的左边是身体的前面。', coronal: '从前面看，图的左边是身体的右侧。' }, ENDS = { sagittal: ['右', '左'], coronal: ['后', '前'] };
const AT = { axial: 1350, sagittal: 10, coronal: 20 };   // where each plane begins, and where it was left
const HIGH = [[1.70, '头顶'], [1.63, '额头'], [1.56, '鼻子'], [.80, '大腿根'], [.73, '大腿上段'], [.67, '大腿中段'], [.60, '大腿中段'], [.53, '大腿下段'], [.46, '膝盖'], [.39, '膝盖下方'], [.32, '小腿肚'], [.25, '小腿中段'], [.18, '小腿下段'], [.11, '脚踝上方'], [.04, '脚掌']], far = m => m >= 1 ? `${m.toFixed(2)} 米` : `${Math.round(m * 100)} 厘米`;
// the vertebra whose middle is nearest to the plane
function spine(y){ if(!spine.memo){ const d = db.body, r = []; d.parts.forEach(p => { const m = /^Vertebra ([CTL])(\d+)$/.exec(d.concepts[p.c][0]) || (/^Atlas$/.test(d.concepts[p.c][0]) ? [0, 'C', 1] : /^Axis$/.test(d.concepts[p.c][0]) ? [0, 'C', 2] : null); if(m) r.push([p.ce[1], `第 ${m[2]} ${{ C: '颈椎', T: '胸椎', L: '腰椎' }[m[1]]}`]); }); spine.memo = r; spine.low = Math.min(...r.map(x => x[0])); } const b = spine.memo.reduce((a, x) => !a || Math.abs(x[0] - y) < Math.abs(a[0] - y) ? x : a, null); return b && y > spine.low - .02 ? b[1] : '骶骨'; }
// what the plane is called and where it lies
export const cut = { at(kind, mm){ const y = mm / 1000; if(kind === 'axial') return { title: y > 1.52 || y < .84 ? HIGH.reduce((a, x) => Math.abs(x[0] - y) < Math.abs(a[0] - y) ? x : a)[1] : '平' + spine(y), height: `离地 ${far(y)}` }; const n = Math.round(Math.abs(mm) / 10), s = kind === 'sagittal' ? (mm < 0 ? '正中偏右' : '正中偏左') : mm < 0 ? '正中往后' : '正中往前'; return { title: n ? `${s} ${n} 厘米` : kind === 'sagittal' ? '正中' : '身体正中', height: NAME[kind] }; } };

// ---- the section as a picture --------------------------------------------------------------------------------------------------
const N = { axial: [0, 1, 0], sagittal: [-1, 0, 0], coronal: [0, 0, 1] }, WAY = { axial: 1, sagittal: 0, coronal: 2 }, ENDS_ = {};   // towards the porcelain; which measure of the room the plane runs along; how far it can go (millimetres)
const FAST = [1600, 80], SOFT = [320, 2 * Math.sqrt(320)];   // the spring under a hand, and by itself
const F = { on: false, kind: '', film: '', P: new Spring(1.35, 320), X: new Spring(0, 1200), Y: new Spring(0, 1200), S: new Spring(6, 1200), get s(){ return Math.exp(this.S.v); }, fresh: true, live: false, pick: -1, shown: null, order: 0 };
let E = null; const eng = () => E ||= new Shots(app.stage), ok = () => store.get('photo') === '1';
const range = k => { if(ENDS_[k]) return ENDS_[k]; const b = app.view.m.bounds(app.view.def.parts.map((p, i) => i)), i = WAY[k]; return ENDS_[k] = [Math.ceil(b.min[i] * 1000) + 6, Math.floor(b.max[i] * 1000) - 6]; };
const single = () => L.one || L.tall;   // one picture at a time: the photograph takes the place of the drawing
const upright = () => F.kind !== 'axial', filmed = () => F.film && (F.film === 'ct' || ok());   // a photograph is on (or CT)
const small = () => { const o = shots.last, s = o.ppm / UNIT; if(L.small) return { s, x: o.at[0] }; return { s, x: L.ph && F.kind !== 'axial' ? 66 : (L.W < 1181 ? L.low ? 20 : 28 : 40) + 22 + 238 * s }; };

// where the drawing stands, and the photograph
function zone(){
  const { ph, low, short, W, H, right, cl } = L, u = L.u, c = small(), x = c.x + 238 * c.s + 40 * u, two = !!F.film && !single(); if(L.tall) return { x0: L.m, x1: W - L.m, y0: 128, y1: 128 + H * .38, two: false };
  if(F.kind === 'axial') return { x0: ph ? 14 : x, x1: ph ? W - 14 : right - 28 * u, y0: ph ? short ? 88 : 92 : low ? 92 : (two ? 128 : 136) * u, y1: ph ? cl - 126 : low ? H - 130 : two && filmed() ? 128 * u + (H - 262 * u) * .46 : H - 184 * u, two: two && filmed() };
  const z = ph ? { x0: 128, x1: W - 16, y0: 72, y1: L.V(412) } : { x0: x, x1: right - 24 * u, y0: low ? 60 : H * .144, y1: low ? H - 84 : H * .144 + Math.min(640 * u, H - 274 * u) }; z.two = two && filmed(); return z;
}
// A scale is a positive number, or it is none. From a window without room, a plane that meets nothing or a photograph without a trunk came zero, minus or NaN,
// and the springs that carry the drawing kept it for good: the section stayed empty. Then the last good scale holds, at the very first a small one
const good = s => s > 1e-9 && s < 1e9;
// the place and the size the drawing goes to: centre in metres of the plane, css pixels to the metre, centre in the window
function aim(q){
  const z = F.z, w = q[2] - q[0], h = q[3] - q[1], ph = L.ph; let s;
  if(!upright()){ const W = z.x1 - z.x0 - (!ph && w / h < 1.12 ? 190 * L.u : 0), H = z.y1 - z.y0, k = Math.min(W / Math.max(w, .3), H / Math.max(h, .2)); s = w < .3 ? Math.min(W / w, H / h, k * 2.2) : k; const f = F.shown, t = F.trunk; if(z.two && t && f && f.im && !up_(f)){ const most = (L.H - (132 + 74) * L.u - z.y1) / f.h / each_(f, t); if(good(most)) s = Math.min(s, most); } s = keep(s); F.cx = (z.x0 + z.x1) / 2; F.cy = (z.y0 + z.y1) / 2; return [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2, s]; }
  const W = (z.x1 - z.x0) / (z.two ? 2 : 1); s = Math.min((z.y1 - z.y0) / h, (W - (ph ? 0 : (z.two ? 40 : 250) * L.u)) / w, ph ? L.V(412) - 82 : 640 * L.u); s = keep(s); F.cx = ph ? z.x0 + (F.kind === 'coronal' ? 0 : 20) + w * s / 2 : z.x0 + W / 2; F.cy = (z.y0 + z.y1) / 2; return [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2, s];
}
const keep = s => good(s) ? F.good = s : F.good || 240;
// metres of the drawing for a pixel of the photograph: the trunk gets the width it has there. Where the arms in the photograph lie close to the trunk (one piece with it), the scale of the photograph counts
const each_ = (f, t) => { const w = t[2] - t[0]; return F.P.v > .9 && F.P.v < 1.5 && f.trunk[2] / f.trunk[3] > 1.25 * w / (t[3] - t[1]) ? 1 / f.pm : w / f.trunk[2]; };
const up_ = f => !!f.box;   // the photograph of an upright plane
// the trunk in the plane, or both legs: what hangs together from side to side, without the smaller pieces beside it (hands)
const grow = (a, b) => { a[0] = Math.min(a[0], b[0]); a[1] = Math.min(a[1], b[1]); a[2] = Math.max(a[2], b[2]); a[3] = Math.max(a[3], b[3]); return a; }, room = b => (b[2] - b[0]) * (b[3] - b[1]);
const frame = l => { const b = [1e9, 1e9, -1e9, -1e9]; for(let i = 0; i < l.length; i += 2){ if(l[i] < b[0]) b[0] = l[i]; if(l[i] > b[2]) b[2] = l[i]; if(l[i+1] < b[1]) b[1] = l[i+1]; if(l[i+1] > b[3]) b[3] = l[i+1]; } return b; };
function trunk(){ const G = [], all = app.section.cuts.flatMap(c => c.box[2] - c.box[0] > .12 ? [...c.loops, ...(c.open || [])].filter(l => l.length > 5).map(frame) : [c.box]).sort((a, b) => a[0] - b[0]); for(const b of all){ const l = G.at(-1); l && b[0] < l[2] + .002 ? grow(l, b) : G.push([...b]); } if(!G.length) return null; const most = Math.max(...G.map(room)), r = G.filter(g => room(g) > most * .5).reduce(grow, [1e9, 1e9, -1e9, -1e9]); return r[2] > r[0] && r[3] > r[1] ? r : null; }   // null: nothing lies in this plane
const rect = q => ({ x: F.cx + (q[0] - F.X.v) * F.s, y: F.cy - (q[3] - F.Y.v) * F.s, w: (q[2] - q[0]) * F.s, h: (q[3] - q[1]) * F.s });
function paint(){
  const s = app.section, c = F.cv, z = F.z; if(F.d !== F.P.v){ F.d = s.d = F.P.v; s.stale = true; } if(s.stale) s.slice(); const q = s.full; if(!q || !(good(q[2] - q[0]) && good(q[3] - q[1]))) return; F.q = q; if(F.film && !upright()) F.trunk = trunk() || F.trunk;
  const [X, Y, S] = aim(q); if(F.fresh){ F.X.set(X); F.Y.set(Y); F.S.set(Math.log(S)); F.fresh = false; } else { F.X.to(X); F.Y.to(Y); F.S.to(Math.log(S)); if(!F.live && (Math.abs(F.X.v - X) > 2e-4 || Math.abs(F.Y.v - Y) > 2e-4 || Math.abs(F.S.v - F.S.t) > 2e-4)) go(); }
  const b = F.box, k = F.k; s.draw(F.g, c.width, c.height, F.X.v - (F.cx - b.x) / F.s, F.Y.v - (b.y + b.h - F.cy) / F.s, F.s * k, true); if(F.shown) layFilm();
}
// the canvas covers the whole place of the drawing, with room for its shadow, and does not change while the plane moves
function size(){ const z = F.z = zone(), c = F.cv, m = L.ph ? 10 : 24, b = F.box = { x: Math.max(0, z.x0 - m), y: Math.max(0, z.y0 - m) }; b.w = Math.min(L.W, (z.two && upright() ? (z.x0 + z.x1) / 2 : z.x1) + m) - b.x; b.h = z.y1 + m - b.y; b.w = Math.max(40, b.w || 0); b.h = Math.max(40, b.h || 0); const k = F.k = Math.min(devicePixelRatio || 1, 3, Math.sqrt(2.6e6 / (b.w * b.h))), W = Math.round(b.w * k), H = Math.round(b.h * k); if(c.width !== W) c.width = W; if(c.height !== H) c.height = H; Object.assign(c.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' }); c.classList.toggle('off', !!(single() && F.film)); }

// the last half millimetre, or half pixel, of a spring takes longer than all the way before it, and nobody sees it: there it stands
const near_ = (s, e, dt) => { const on = s.step(dt); if(on && Math.abs(s.t - s.v) < e && Math.abs(s.s) < e * 30) s.set(s.t); return on && s.v !== s.t; };

// ---- it moves ------------------------------------------------------------------------------------------------------------------
function go(){ if(F.live) return; F.live = true; for(const s of [F.X, F.Y, F.S]){ s.k = 1200; s.c = 2 * Math.sqrt(1200); } F.born = performance.now(); move('cut', dt => { if(!F.on){ F.live = false; return false; } const a = near_(F.P, 6e-4, dt); if(!a && !F.hand) for(const s of [F.X, F.Y, F.S]){ s.k = 1900; s.c = 87; } const b = near_(F.X, .4 / F.s, dt), c = near_(F.Y, .4 / F.s, dt), d = near_(F.S, 8e-4, dt), on = a || b || c || d; F.dirty = true; plane(); if(!on || performance.now() - F.born > 5000) F.live = false; if(!on) F.ended = true; return F.live; }); }
const plane = first => { const d = F.P.v, k = F.kind, st = app.stage; st.split({ n: N[k], d: k === 'sagittal' ? -d : d }, true); if(first) st.plane({ kind: k, d }, st.sheet !== k && st.pPlane.u.uA.value > 0); else st.plane_.set(d); };
// the plane goes to mm; hand: it hangs on a hand, so it follows close
function to(mm, hand){
  const [a, b] = range(F.kind), m = clamp(mm, a, b); if(calm()) F.P.set(m / 1000); else { [F.P.k, F.P.c] = hand ? FAST : SOFT; F.P.to(m / 1000); } F.mm = Math.round(m); F.moved = true; clearTimeout(F.wait); document.body.classList.add('hush'); say(); F.dirty = true; go(); app.stage.invalidate();
}
function say(){ const t = cut.at(F.kind, F.mm), T = $('#text > :not(.gone)'), a = T && $('h1', T), b = T && $('.la', T), r = T && $('input', T); if(a && a.dataset.t !== t.title){ a.dataset.t = t.title; a.innerHTML = brk(t.title); a.classList.toggle('big', !upright()); } if(b && b.textContent !== t.height) b.textContent = t.height; if(r && !r.matches(':active')){ r.value = share(); r.style.setProperty('--v', share() + '%'); } if(r) r.setAttribute('aria-valuetext', t.title); const k = $('#knob'); k.setAttribute('aria-valuenow', F.mm); k.setAttribute('aria-valuetext', `${t.title}，${t.height}`); }
const share = () => { const [a, b] = range(F.kind); return (F.mm - a) / (b - a) * 100; }, address = () => `cut/${F.kind}/${F.mm}${F.film ? '/' + F.film : ''}`;
// the address follows without a new page, so that the focus stays on the slider
function stay(){ const a = address(), e = route.here(); AT[F.kind] = F.mm; if(e.address === a) return; Object.assign(e, { address: a, args: a.split('/').slice(1) }); shell.now.address = a; history.replaceState(history.state, '', '#' + a); if(bar.isOpen) bar.open(true); }   // the options hold addresses with the place of the plane: written anew
function rest(){
  if(F.hand){ clearTimeout(F.wait); F.wait = setTimeout(() => F.on && !F.live && F.hand && names(), 260); return; } stay(); names(); photo(); if(F.moved){ F.moved = false; const t = cut.at(F.kind, F.mm); shell.live(`切面：${t.title}，${t.height}。`); }
}

// ---- names ---------------------------------------------------------------------------------------------------------------------
// the largest face of everything that has a name, with a place that lies well inside it
const KNOWN = { bone: 2.5, heart: 2, resp: 1.6, digest: 1.6, urinary: 1.6 };   // bones and organs show the way better than one more muscle
function faces(){
  const s = app.section, D = app.view.def, by = new Map(), q = F.q; for(const c of s.cuts){ const p = D.parts[c.part], id = D.layers[p.L].id; if(id === 'skin' || id === 'attach') continue; const o = by.get(p.c); if(!o || c.area > o.area) by.set(p.c, { c: p.c, part: c.part, area: c.area, big: c.area * (id === 'bone' && !/椎|骶骨|股骨|胫骨|肱骨|髋骨/.test(D.concepts[p.c][1]) ? 1 : KNOWN[id] || 1), box: c.box, text: airy(D.concepts[p.c][1] || '') }); }
  const seen = new Set(); return [...by.values()].sort((a, b) => b.big - a.big).slice(0, 60).filter(f => { if(!f.text || seen.has(f.text)) return false; const [a, b, c, e] = f.box, W = c - a, H = e - b, is = (x, y) => s.at(x, y) === f.part; let best = null, far = 1e9; const m = Math.min(W, H) * .12; for(let i = 1; i < 12; i++) for(let j = 1; j < 12; j++){ const x = a + W * i / 12, y = b + H * j / 12, d = Math.hypot(x - (a + c) / 2, y - (b + e) / 2); if(d < far && is(x, y) && is(x - m, y) && is(x + m, y) && is(x, y - m) && is(x, y + m)){ far = d; best = [x, y]; } } if(!best) return false; [f.x, f.y] = best; seen.add(f.text); return true; });
}
function names(){
  if(!F.on || !F.q) return; if(F.pick >= 0 && !app.section.cuts.some(c => app.view.def.parts[c.part].c === F.pick)){ F.pick = -1; app.section.mine([]); } const list = F.list = faces(), z = F.z, r = rect(F.q), up = upright(), ph = L.ph, off = single() && F.film, most = up ? ph ? 4 : 10 : ph ? 4 : F.film ? 5 : L.low ? 6 : 7, put = f => ({ ...f, x: F.cx + (f.x - F.X.v) * F.s, y: F.cy - (f.y - F.Y.v) * F.s }), best = [], picked = list.find(f => f.c === F.pick);
  if(!off && !(up && z.two) && z.y1 - z.y0 >= 200) for(const f0 of list){ if(best.length >= most) break; let f = put(f0); if(ph && f.text.length > 6) continue; const legs = !up && F.mm < 830 && best.length % 2; if(legs){ const s = app.section, x = -f0.x; const p = s.at(x, f0.y); if(p !== null && app.view.def.parts[p].c === f.c) f = put({ ...f0, x }); } if(best.some(b => up ? Math.hypot(b.x - f.x, b.y - f.y) < 46 : Math.abs(b.x - f.x) < 30 && Math.abs(b.y - f.y) < 60)) continue; best.push(f); }   // two legs, one the mirror of the other: the names take turns
  let show = best; if(picked && !off && !(up && z.two)){ show = best.filter(f => f.c !== F.pick); if(show.length >= most) show = show.slice(0, most - 1); show = [...show, put(picked)]; }
  F.lined = marks.names(show.map(f => ({ text: f.text, x: f.x, y: f.y, pick: f.c === F.pick, on: () => pick(f.c) })), { ...r, lo: up ? z.x0 - 30 : ph ? 16 : z.x0 - 24, hi: up ? z.x1 + 14 : ph ? L.W - 16 : L.right - 30 * L.u, right: up && ph, max: 5, side: up, y0: up ? L.tall ? z.y0 : 64 * L.u : 0, y1: up ? ph ? L.V(412) : L.tall ? z.y1 : L.H - 124 * L.u : 0 });
  if(z.two && !up && F.shown && F.shown.im && F.trunk && F.pic && F.pic.t){ const p = F.pic.t, d = rect(F.trunk), D = app.view.def, three = show.filter(f => /^(muscle|bone|resp|digest|urinary|heart)$/.test(D.layers[D.parts[f.part].L].id) && f.x > d.x && f.x < d.x + d.w && f.y > d.y && f.y < d.y + d.h).slice(0, 3); const g = $('#film canvas')?.getContext('2d'), k = F.shown.w / F.pic.w; marks.dots(three.map(f => ({ x: p.x + (f.x - d.x) / d.w * p.w, y: p.y + (f.y - d.y) / d.h * p.h, pick: f.c === F.pick })).filter(q => g && g.getImageData((q.x - F.pic.x) * k | 0, (q.y - F.pic.y) * k | 0, 1, 1).data[3] > 200)); }   // the same places on the photograph
  if(ph || up || z.two || off || L.low || L.tall) marks.rule(0); else marks.rule(F.s, (z.x0 + z.x1) / 2, L.H - 100 * L.u); F.cv.setAttribute('aria-label', `${cut.at(F.kind, F.mm).title}的切面，${NAME[F.kind]}`); others(); document.body.classList.remove('hush');
}
// the names that have no line stand in the words; the one that is pressed leads to its page
function others(){
  const e = $('#text > :not(.gone) .more'); if(!e) return; const D = app.view.def, p = F.pick >= 0 && D.concepts[F.pick], rest = (F.list || []).filter(f => !(F.lined && F.lined.has(f.text)) && f.c !== F.pick).slice(0, L.ph ? 5 : 6), focus = document.activeElement && e.contains(document.activeElement);
  fill(e, p && near([{ zh: airy(p[1]), go: 'part/' + slug(F.pick), face: app.view.m.byConcept[F.pick].filter(i => D.parts[i].s !== 'l' && D.layers[D.parts[i].L].id !== 'attach'), sub: '单独看它' }], true), rest.length > 0 && [h2('切面上还有'), h('div', { class: 'asks' }, rest.map(f => h('button', { onclick: () => pick(f.c) }, f.text)))]); if(focus) $('button', e)?.focus({ preventScroll: true }); shell.measure();
}
function pick(c){
  F.pick = c === F.pick ? -1 : c; const m = app.view.m, D = app.view.def; app.section.mine(F.pick < 0 ? [] : m.byConcept[F.pick]); if(F.pick >= 0) shell.live(D.concepts[F.pick][1]);
  if(F.pick >= 0 && F.film && single()) return route.go(`cut/${F.kind}/${F.mm}`, { replace: true }); app.section.stale = true; F.dirty = true; app.stage.invalidate(); names();
}

// ---- photograph and CT ---------------------------------------------------------------------------------------------------------
async function photo(moving){
  if(moving && (F.asking || !F.live || !filmed())) return; const e = $('#film'); if(!F.film || !filmed()){ F.shown = null; F.key = ''; e.classList.toggle('on', !!F.film && single()); e.classList.toggle('ask', !!F.film && single()); if(F.film && single()){ fill(e, ...ask()); const r = area(); Object.assign(e.style, { left: r.x0 + 'px', width: r.x1 - r.x0 + 'px', top: r.y0 + 'px', height: r.y1 - r.y0 + 'px' }); } else e.replaceChildren(); return; }
  const key = [F.kind, F.mm, F.film, dark()].join(); if(key === F.key && F.shown) return; F.key = key; e.classList.remove('ask'); F.asking = true; const my = ++F.order, slow = setTimeout(() => { if(my === F.order && !(F.shown && F.shown.im)) text('正在取照片'); }, 500), r = await film({ kind: F.kind, d: F.mm / 1000, ct: F.film === 'ct', dark: dark() }); clearTimeout(slow); if(my === F.order) F.asking = false; if(my !== F.order || !F.on || !F.film) return;
  const had = F.shown && F.shown.im; F.shown = r; if(!r.im) text(r.lost ? '照片没有取回来，移动切面再试一次。' : '这个高度没有 CT'); else { let c = $('canvas', e); if(!c || !had) fill(e, c = h('canvas', { role: 'img' })); c.setAttribute('aria-label', F.film === 'ct' ? 'CT' : '真人断面照片'); c.width = r.w; c.height = r.h; c.getContext('2d', { willReadFrequently: true }).drawImage(r.im, 0, 0); layFilm(); e.classList.add('on'); } F.dirty = true; app.stage.invalidate(); if(!F.live) F.ended = true;
}
const ask = () => [h('b', null, '真人断面照片'), h('p', { html: brk('来自一位遗体捐献者，画面是真实的人体组织。') }), h('div', { class: 'acts' }, h('button', { class: 'main', 'data-act': 'photo' }, '显示照片'))];
const area = () => { const z = F.z || zone(); return z.two ? upright() ? { ...z, x0: (z.x0 + z.x1) / 2 } : { ...z, y0: z.y1 + 74 * L.u, y1: L.H - 132 * L.u } : z; };
function text(t){ const e = $('#film'), r = area(); fill(e, t); e.classList.add('on'); e.classList.remove('ask'); Object.assign(e.style, { left: r.x0 + 'px', width: r.x1 - r.x0 + 'px', top: (r.y0 + r.y1) / 2 - 12 * L.u + 'px', height: '1.5rem' }); F.pic = null; }
function layFilm(){
  const r = F.shown, e = $('#film'); if(!r || !r.im || !F.q || !upright() && !(F.trunk && r.trunk && r.trunk[2] > 0)) return; const g = rect(F.q), a = area(); let p;
  if(upright()){ const s = F.s, w = r.box[2] * s, H = r.box[3] * s, x = F.z.two ? (a.x0 + a.x1) / 2 : F.cx; p = { x: x - w / 2, y: F.cy - (r.box[1] + r.box[3] - F.Y.v) * s, w, h: H }; } else { const t = r.trunk, d = rect(F.trunk), s = F.z.two ? each_(r, F.trunk) * F.s : Math.min((a.x1 - a.x0) / r.w, (a.y1 - a.y0) / r.h), w = r.w * s, H = r.h * s; p = { x: F.z.two ? d.x + d.w / 2 - (t[0] + t[2] / 2) * s : F.cx - w / 2, y: F.z.two ? a.y0 : F.cy - H / 2, w, h: H, t: { x: 0, y: t[1] * s, w: t[2] * s, h: t[3] * s } }; p.t.x = p.x + t[0] * s; p.t.y += p.y; if(F.z.two && p.t.w > d.w + 1){ p.t.x = d.x; p.t.w = d.w; } }
  if(!good(p.w) || !good(p.h)) return; F.pic = p; Object.assign(e.style, { left: p.x + 'px', top: p.y + 'px', width: p.w + 'px', height: p.h + 'px' });
}
// what the drawing names at this place of the photograph; the trunk of the one lies on the trunk of the other
function onFilm(x, y){
  const p = F.pic; if(!p || !F.shown || !F.shown.im || !F.q || F.live) return ''; let X, Y; if(p.t && F.trunk){ const t = F.trunk; X = t[0] + (x - p.t.x) / p.t.w * (t[2] - t[0]); Y = t[3] - (y - p.t.y) / p.t.h * (t[3] - t[1]); } else { X = F.X.v + (x - p.x - p.w / 2) / F.s; Y = F.Y.v - (y - F.cy) / F.s; }
  const i = app.section.at(X, Y), D = app.view.def; return i === null ? '' : airy(D.concepts[D.parts[i].c][1]);
}
const dark = () => document.documentElement.classList.contains('dark');
act.photo = () => { store.set('photo', '1'); route.again(); };

// ---- hands ---------------------------------------------------------------------------------------------------------------------
let made = false;
function things(){
  if(made) return; made = true; const S = $('#stage'), knob = $('#knob'); F.cv = h('canvas', { id: 'slab', role: 'img' }); F.g = F.cv.getContext('2d'); F.grip = h('div', { id: 'grip' }); $('#lines').before(F.grip, F.cv); F.cv.hidden = F.grip.hidden = true; let D = null;
  // over the photograph and the CT: a finger that rests, or the mouse, gets the name of what lies there; over a finger it stands above
  { const e = $('#film'), tell = q => { const r = S.getBoundingClientRect(), x = q.clientX - r.left, y = q.clientY - r.top, t = q.target.tagName === 'CANVAS' ? onFilm(x, y) : ''; shell.tag(t, x, y, q.pointerType === 'touch'); }, off = () => shell.tag(''); let held = null; e.addEventListener('pointerdown', q => { if(q.pointerType !== 'touch' || q.target.tagName !== 'CANVAS') return; held = q.pointerId; tell(q); }); e.addEventListener('pointermove', q => { if(q.pointerType !== 'touch' ? !q.buttons : q.pointerId === held) tell(q); }); for(const k of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(k, () => { held = null; off(); }); }
  // a metre along the plane's way, as it looks in the window; the place under the pointer
  const step = () => { const st = app.stage, p = F.kind === 'axial' ? [0, 0, 0] : [0, .9, 0], n = [0, 0, 0]; n[WAY[F.kind]] = 1; const a = st.project(p), b = st.project(p.map((v, i) => v + n[i])); return { a, x: b.x - a.x, y: b.y - a.y, l: (b.x - a.x) ** 2 + (b.y - a.y) ** 2 }; }, under = e => { const r = S.getBoundingClientRect(), s = step(); return ((e.clientX - r.left - s.a.x) * s.x + (e.clientY - r.top - s.a.y) * s.y) / s.l * 1000; };
  const down = (e, jump) => { if(e.button || D || e.pointerType === 'touch' && e.clientX < 16 && jump) return; const m = under(e); D = { id: e.pointerId, off: jump ? 0 : F.mm - m }; F.hand = true; e.currentTarget.setPointerCapture(e.pointerId); shell.tag(''); if(jump) to(m); e.preventDefault(); }, on = e => { if(D && e.pointerId === D.id) to(under(e) + D.off, true); }, up = e => { if(!D || e.pointerId !== D.id) return; D = null; F.hand = false; if(!F.live) rest(); };
  knob.addEventListener('pointerdown', e => { down(e); knob.focus({ preventScroll: true }); }); F.grip.addEventListener('pointerdown', e => { const r = S.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if(x < F.reach[0] && y > F.reach[1] && y < F.reach[2]) down(e, true); }); for(const b of [knob, F.grip]){ b.addEventListener('pointermove', on); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); }
  // over the section: the name under the pointer, a press chooses it
  const at = e => { const r = F.cv.getBoundingClientRect(), x = e.clientX - r.left + F.box.x, y = e.clientY - r.top + F.box.y, p = app.section.at(F.X.v + (x - F.cx) / F.s, F.Y.v - (y - F.cy) / F.s); return p === null ? null : p; }, nameOf = p => airy(app.view.def.concepts[app.view.def.parts[p].c][1]); let t = null;
  F.cv.addEventListener('pointermove', e => { if(e.pointerType === 'touch' || F.live) return; const p = at(e), r = S.getBoundingClientRect(); F.cv.style.cursor = p === null ? '' : 'pointer'; shell.tag(p === null ? '' : nameOf(p), e.clientX - r.left, e.clientY - r.top); }); F.cv.addEventListener('pointerleave', () => shell.tag('')); F.cv.addEventListener('pointerdown', e => { t = [e.clientX, e.clientY]; });
  F.cv.addEventListener('click', e => { if(t && Math.hypot(e.clientX - t[0], e.clientY - t[1]) > 8) return; const p = at(e); if(p === null) return F.pick >= 0 && pick(F.pick); const D = app.view.def, id = D.layers[D.parts[p].L].id; if(id !== 'skin' && id !== 'attach') pick(D.parts[p].c); else if(F.pick >= 0) pick(F.pick); });
  const wheel = e => { e.preventDefault(); if(e.ctrlKey) return; F.spin = (F.spin || 0) + (F.kind === 'axial' ? -e.deltaY : e.deltaY || e.deltaX) * (e.deltaMode ? 14 : .35); const n = Math.trunc(F.spin); if(n){ F.spin -= n; to(F.mm + n, true); } }; F.cv.addEventListener('wheel', wheel, { passive: false }); F.grip.addEventListener('wheel', wheel, { passive: false }); knob.addEventListener('wheel', wheel, { passive: false });
  S.addEventListener('keydown', e => { if(F.on && !e.target.matches('input') && keys(e)){ e.preventDefault(); e.stopPropagation(); } }, true);
}
// arrows a centimetre, with Shift and page keys five, Home and End the ends
function keys(e){ if(!F.on || e.altKey || e.metaKey || e.ctrlKey) return false; const [a, b] = range(F.kind), n = { ArrowUp: 10, ArrowRight: 10, ArrowDown: -10, ArrowLeft: -10, PageUp: 50, PageDown: -50 }[e.key], v = e.key === 'Home' ? a : e.key === 'End' ? b : n ? F.mm + n * (e.shiftKey && Math.abs(n) === 10 ? 5 : 1) : null; if(v === null) return false; to(v); return true; }
function knobAt(){ if(F.kind !== 'axial') return; const st = app.stage, a = st.project([0, F.P.v, 0]), b = st.project([0, F.P.v + .1, 0]), s = (a.y - b.y) / .1 / UNIT, x = Math.max(4, a.x + 12 * s - 238 * s - 22 * L.u); $('#knob').style.transform = `translate(${x.toFixed(1)}px, ${(a.y - 22 * L.u).toFixed(1)}px)`; }

// the small body; on a phone it stands on the bar, also when its options are out. reach: where a hand can take the plane: right edge, top, bottom
function figure(how){
  const up = upright(), g = L.grown ? 50 : 0; if(L.ph) shots.go(eng().shot(up ? { x: 314, y: 1236, s: (L.V(412) - 100) / 1125, ax: 66, ay: L.V(412) } : { x: 314, y: 1236, s: (L.H - 38 - g - L.cl) / 1125, ax: 108, ay: L.H - 114 - g }), how); else shots.cutBody(how);
  const c = shots.last, s = small(); F.reach = L.ph ? up ? [124, 60, L.V(412) + 20] : [188, L.cl - 90, c.at[1] + 24] : L.small ? [s.x + 238 * s.s + 12, L.small[1] - 12, L.small[1] + L.small[3]] : [s.x + 238 * s.s + 20, 60, c.at[1] + 40]; Object.assign(F.grip.style, { width: F.reach[0] + 'px', top: F.reach[1] + 'px', height: F.reach[2] - F.reach[1] + 'px' });
}
shell.on('options', () => { if(F.on && L.ph && F.kind === 'axial') figure('move'); });

// ---- the page ------------------------------------------------------------------------------------------------------------------
const NOTE = { photo: '这是真人断面照片，美国国家医学图书馆“可视人”计划。和模型不是同一个人，按椎骨和关节的高度对齐。', ct: '这是同一位捐献者的 CT，骨头是黑的。和模型不是同一个人，按椎骨和关节的高度对齐。', beside: '旁边是真人断面照片，美国国家医学图书馆“可视人”计划。和模型不是同一个人。' };
function slab(kind, mm, film, st){
  const up = kind !== 'axial'; return { tool: 'cut', lay: 'words', scene: 'body', options: up || 'kept' in st || bar.isOpen, column: null, up: '', fixed: true, side: kind, key: 'cut ' + kind, press: keys,
    words(){ const a = cut.at(kind, mm), v = !up ? 0 : F.kind === kind && F.on ? share() : (mm - ROUGH[kind][0]) / (ROUGH[kind][1] - ROUGH[kind][0]) * 100, r = up && h('input', { type: 'range', min: 0, max: 100, step: .1, value: v, 'aria-label': NAME[kind] + '的位置', 'aria-valuetext': a.title, style: { '--v': v + '%' }, oninput: e => { r.style.setProperty('--v', r.value + '%'); const [p, q] = range(kind); to(p + (q - p) * r.value / 100, true); } });
      return h('div', null, up && L.ph && shut('合上'), h1(a.title, { big: !up }), la(a.height), body(SIDE[kind]), up && h('div', { class: 'range' }, h('span', null, ENDS[kind][0]), r, h('span', null, ENDS[kind][1])), film && (film === 'ct' || ok()) ? note(film === 'ct' ? dark() ? NOTE.ct.replace('黑', '亮') : NOTE.ct : up ? NOTE.beside : NOTE.photo) : film && !single() ? h('div', { class: 'consent' }, h2('真人断面照片'), body('来自一位遗体捐献者，画面是真实的人体组织。'), h('div', { class: 'acts' }, h('button', { class: 'main', 'data-act': 'photo' }, '显示照片'))) : null, !(film && !single() && film !== 'ct' && !ok()) && h('div', { class: 'more' })); },
    stage(S, v, how){
      things(); const s = app.section, was = F.on && F.kind === kind, now = how === 'now'; if(!was){ v.round('muscle'); v.hold(null); S.porcelain(); F.pick = -1; F.shown = null; F.was = null; document.body.classList.remove('hush'); marks.clear(); } const jump = !was || now;
      Object.assign(F, { on: true, kind, film, hand: false }); F.mm = clamp(mm, ...range(kind)); AT[kind] = F.mm; s.alone({ name: kind, d: was ? F.P.v : F.mm / 1000, skip: ['attach'], bare: /hair|eyebrow|eyelash/i }); if(!was) s.mine([]);
      figure(how); F.grip.hidden = F.cv.hidden = false; F.grip.style.cursor = up ? 'ew-resize' : 'ns-resize'; $('#knob').hidden = up; const [a, b] = range(kind); $('#knob').setAttribute('aria-valuemin', a); $('#knob').setAttribute('aria-valuemax', b); if(!F.film || now){ F.shown = null; F.key = ''; } size();
      s.beside = () => { if(!F.on) return; knobAt(); if(F.dirty){ F.dirty = false; paint(); if(F.film) photo(true); } if(F.ended && !F.live){ F.ended = false; setTimeout(() => F.on && !F.live && rest(), 0); } }; s.again = () => { F.dirty = true; if(!F.live) F.ended = true; S.invalidate(); }; if(jump){ F.P.set(F.mm / 1000); F.fresh = true; F.d = NaN; plane(true); } else if(Math.abs(F.P.t - F.mm / 1000) > 5e-4) to(F.mm); say(); F.dirty = true; go(); S.invalidate();
    },
    leave(){ if(!F.on) return; F.on = false; F.live = false; ++F.order; app.stage.stop('cut'); clearTimeout(F.wait); app.section.beside = app.section.again = null; app.section.alone(null); app.stage.split(null); app.stage.plane(null); marks.clear(); document.body.classList.remove('hush'); F.cv.hidden = F.grip.hidden = $('#knob').hidden = true; $('#film').className = ''; $('#film').replaceChildren(); F.shown = null; } };
}
// before the body is asked: roughly how far the upright planes go
const ROUGH = { sagittal: [-330, 330], coronal: [-160, 160] };

const NEAR = ['胸骨体', '肱骨', '股骨', '胃'];   // what is well seen on the open side
route.on('cut', ([kind = 'axial', mm, f], st) => { if(!NAME[kind]) return null; if(f === 'ct' && kind !== 'axial'){ shell.tell('CT 只有横切的'); return `cut/${kind}/${mm}`; } return slab(kind, mm === undefined || !Number.isFinite(+mm) ? AT[kind] : +mm, f === 'photo' || f === 'ct' ? f : '', st || {}); })
  .on('half', () => ({ tool: 'cut', lay: 'words', scene: 'body', options: true, column: null, up: '', key: 'half', words: () => h('div', null, shut(), h1('揭开半边'), lead('身体的右半边留着肌肉，左半边让开，露出骨头、血管和里面的器官。'), h2('让开的一边看得见'), near(NEAR.map(n => [n, db.body.concepts.findIndex(c => c[1] === n)]).filter(x => x[1] >= 0).map(([zh, c]) => ({ zh, go: 'part/' + slug(c), face: app.view.m.byConcept[c] })))), stage(S, v, how){ v.round('muscle'); v.staged({ half: true }); v.s.layer.fill(1); for(const [i, l] of v.def.layers.entries()) if(l.id === 'skin' || l.id === 'attach' || l.id === 'genital' || l.id === 'fascia') v.s.layer[i] = 0; v.apply(); S.porcelain(); v.hold(null); shots.half(how); } }));

// ---- a scene cut open: the plane goes through it in space, the slider moves it ---------------------------------------------------
// The plane begins at the side of the reader and goes away from him; what lies before it is taken off, so he always looks at the cut face
const AX = { axial: [0, 1, 0], sagittal: [1, 0, 0], coronal: [0, 0, 1] }, TWO = { axial: ['下', '上'], sagittal: ['右', '左'], coronal: ['后', '前'] }, dirOf = id => { const m = app.models.get(id); return m && m.def.cam && m.def.cam.dir || [.4, .2, 1]; };
// the direction that lies most squarely before the reader's eye, unless the scene opens with a plane of its own
export const bestCut = id => { const m = app.models.get(id), o = m && m.def.open && m.def.open.section, d = dirOf(id).map(Math.abs); return o && AX[o.name] ? o.name : d[1] > d[0] && d[1] > d[2] ? 'axial' : d[0] > d[2] ? 'sagittal' : 'coronal'; };
let slabAt = null, hears = false;
export const slabOf = (want, mm, id) => {
  const S = db.byId.get(id), known = AX[want], kind = known ? want : bestCut(id), n = AX[kind], own = dirOf(id), len = Math.hypot(...own), dir = own.map(v => v / len), side = n.reduce((s, v, i) => s + v * dir[i], 0) >= 0 ? 1 : -1, sq = Math.abs(n.reduce((s, v, i) => s + v * dir[i], 0)), look = sq > .6 ? dir : dir.map((v, i) => v * .55 + n[i] * side * .8), s = app.section, [lo, hi] = TWO[kind], a = side > 0 ? hi : lo, b = side > 0 ? lo : hi; let r = [0, 1], d = 0;
  const at = v => side > 0 ? r[1] + (r[0] - r[1]) * v : r[0] + (r[1] - r[0]) * v, tell = () => { const e = $('#spread input'), x = clamp((side > 0 ? r[1] - d : d - r[0]) / (r[1] - r[0]), 0, 1); p.slider.v = x; if(e){ e.value = x * 100; e.style.setProperty('--v', x * 100 + '%'); } };
  const p = { tool: 'cut', lay: 'full', scene: id, options: true, column: null, words: null, up: id, key: `cut ${id} ${kind}`, kind, title: brk(`${S.zh.split('：')[0]}，${S.level === 'organ' ? `从${a}往${b}切` : '一片一片切'}`), live: S.zh + '，切开了。',
    slider: { a, b, v: .5, say: '切到哪里', on(v, done){ d = at(v); marks.clear(); s.set({ d }); if(done){ const e = route.here(), go = `${id}/cut/${kind}/${Math.round(d * 1000)}`; Object.assign(e, { address: go, args: ['cut', kind, String(Math.round(d * 1000))] }); p.address = go; history.replaceState(history.state, '', '#' + go); } } },
    stage(st, v, how){
      if(!known && bestCut(id) !== kind) return route.go(`${id}/cut/${bestCut(id)}`, { replace: true, how }); if(v.s.ex.k) v.explode('radial', 0); st.ground(groundOf(id)); v.hold(null); const first = slabAt !== p; slabAt = p; if(!hears){ hears = true; st.on('settled', labels); st.on('move', () => slabAt && slabAt === shell.now && marks.clear()); }
      s.on = true; s.name = kind; r = s.range(v.m); const e = (r[1] - r[0]) * .004; r = [r[0] + e, r[1] - e]; if(first){ const o = v.def.open && v.def.open.section; d = mm !== null ? mm / 1000 : o && o.name === kind && Number.isFinite(o.d) ? o.d : s.start(v.m, kind); } d = clamp(d, ...r); s.set({ on: true, name: kind, d, flip: side < 0 }); tell(); shots.go(eng().scene(v.m, L, home(v.def), { kind: 'apart', dir: look }), how); },
    leave(){ if(slabAt === p) slabAt = null; marks.clear(); s.set({ on: false }); } }; return p;
};
// what the cut shows gets its names as soon as it stands; a press leads to the page of the part
function labels(){
  const p = slabAt, st = app.stage; if(!p || shell.now !== p || st.eye.on || app.view.def.id !== p.scene) return; const b = marks.box(), D = app.view.def; if(!b) return marks.clear();
  marks.names(marks.seen(L.ph ? 5 : L.low ? 6 : 9).map(q => ({ ...q, go: `${D.id}/part/${slug(q.c, D)}` })), { ...b, lo: L.ph ? 12 : 40, hi: L.ph ? L.W - 12 : L.W - 40, max: 5, y0: L.ph ? 0 : L.low ? 84 : 150 * L.u, y1: L.ph ? 0 : L.H - (L.low ? 96 : 130 * L.u), top: L.ph ? 118 : L.low ? 60 : 128 * L.u, foot: L.H - (L.ph ? 214 : L.low ? 96 : 134 * L.u) });
  if(!L.ph && !L.low) marks.rule(st.eye.foc / st.camera.position.distanceTo(st.controls.target) / (D.unit || 1), L.W / 2, L.H - 100 * L.u);
}

bar.options('cut', () => {
  const a = route.here(), id = shell.now.scene, sc = id && id !== 'body', k = a.word === 'cut' ? a.args[0] || 'axial' : a.word === 'scene' ? shell.now.kind || '' : '', f = a.word === 'cut' ? a.args[2] || '' : ''; if(sc) return Object.entries(NAME).map(([x, t]) => ({ text: t, go: `${id}/cut/${x}`, on: k === x, group: 1 }));
  if(a.word === 'cut' && a.args[1] && isFinite(a.args[1])) AT[k] = +a.args[1];   // they are written before the plane of this page is laid
  const at = (x, g) => `cut/${x}/${AT[x]}${g ? '/' + g : ''}`, now = k || 'axial'; return [...Object.entries(NAME).map(([x, t]) => ({ text: t, go: at(x, x === 'axial' ? f : f === 'photo' ? f : ''), on: k === x, group: 1 })), ...[['图', ''], ['照片', 'photo'], ['CT', 'ct']].map(([t, g]) => g === 'ct' && now !== 'axial' ? { text: t, act: () => shell.tell('CT 只有横切的'), group: 2 } : { text: t, go: at(now, g), on: a.word === 'cut' && f === g, group: 2 }), { text: '揭开半边', go: 'half', on: a.word === 'half', group: 3 }];
}, id => id ? id + '/cut' : `cut/axial/${AT.axial}`);
