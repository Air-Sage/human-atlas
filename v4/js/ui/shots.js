// Where the camera stands on every page. The table of the approved pictures is the engine's (js/engine/shots.js, in units of the design); here are the names the pages use, and the shots it has no row for.
// shots.go(o, how) hands one to stage.shot; pages call shots.home(), shots.layer(id), shots.part(list) … and nothing else of the camera.
import { app, shell, L } from './shell.js';
import { Shots, UNIT, FRONT, BACK } from '../engine/shots.js';
import { MID, FAR, TAN } from '../engine/camera.js';
import { home as whole } from '../engine/scene-loader.js';
import { clamp } from './dom.js';

export { BACK }; export const HOME = FRONT, FACE = [-.812, .055, .768],   // the face is seen 20 degrees further from the side than the body: so it has a profile, and one cheek in the light
  SOLE = [-.12, -1, .16];
export const VIEW = { front: HOME, back: BACK, left: [1, .055, -.02], right: [-1, .055, .02], top: [0, 1, .0001], bottom: [0, -1, .0001] };
let eng = null; const T = () => eng ||= new Shots(app.stage);
const norm = d => { const l = Math.hypot(...d) || 1; return d.map(x => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// right and up of the picture seen from the side d
export function axes(d){ d = norm(d); const r = Math.abs(d[1]) > .99 ? [1, 0, 0] : norm([d[2], 0, -d[0]]), u = [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]]; return { d, r, u }; }
export const facing = () => { const c = app.stage.camera.position, t = app.stage.controls.target, d = [c.x - t.x, c.y - t.y, c.z - t.z]; return Math.hypot(...d) < 1e-9 ? HOME : norm(d); };   // before its first picture the camera stands in its own target
// extent of parts in the picture seen from d: [left, right, foot, head] in metres, round the origin; own: only where they are at home, else where they stand now
export function extent(list, d, own){ const { r, u } = axes(d), m = app.view.m, P = m.parts || app.view.def.parts; let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for(const i of list){ const j = i * 3, p = P[i], s = p.sz, x = [0, 1, 2].map(k => p.ce[k] + (own ? 0 : m.offT[j+k])), X = dot(x, r), Y = dot(x, u), w = (Math.abs(r[0]) * s[0] + Math.abs(r[1]) * s[1] + Math.abs(r[2]) * s[2]) / 2, h = (Math.abs(u[0]) * s[0] + Math.abs(u[1]) * s[1] + Math.abs(u[2]) * s[2]) / 2; a = Math.min(a, X - w); b = Math.max(b, X + w); c = Math.min(c, Y - h); e = Math.max(e, Y + h); } return [a, b, c, e]; }
// f with the parts of the list where they are at home: the place a hand has given them must not move the sum
// measured on the body at rest: a breath or a beat that is just going on would move the camera by a pixel or two, and the same address would not give the same picture twice
function atHome(list, f){ const m = app.view.m, o = m.offT, P = m.pose, B = m.lean, was = list.map(i => [o[i*3], o[i*3+1], o[i*3+2]]); for(const i of list) o[i*3] = o[i*3+1] = o[i*3+2] = 0; m.pose = m.lean = null; try { return f(m); } finally { m.pose = P; m.lean = B; list.forEach((i, k) => o.set(was[k], i * 3)); } }

let near = false, wait = 0;   // the camera stands at the skin; a shot that waits
export const shots = {
  // on a phone the words stand where the legs were: the figure sinks before they come
  // away from the skin: it opens first, then the camera leaves (the picture of the skin ends at the chest, the way there and back must not show more)
  mine: true,   // the picture stands where a page has put it: no hand has turned it since
  go(o, how){ o = { dir: HOME, ...o }; shots.last = o; shots.mine = true; clearTimeout(wait); const bare = near && app.view.s && app.view.s.round !== 'skin'; if(bare || !app.view.body) near = false; if(bare && how === 'move'){ wait = setTimeout(() => shots.last === o && shots.go(o, how), 190); return; } app.stage.shot(o, how); if(L.ph && o.sink && how === 'move') app.stage.sink(o.sink, 190); },
  // on a phone with words below: small above them (拿出来, 一组, 配色; over the long list of layers they begin higher)
  home(dir, how){ dir ||= HOME; if(!L.ph || shell.now.lay !== 'words') return shots.go(T().home(L, { up: L.ph && L.grown, dir }), how); const list = shell.now.word === 'layers', y0 = list ? 39 : 74, y1 = L.cl - 14 - (list ? 124 : 0); shots.go({ ...T().shot({ x: 314, y: 1236, s: (y1 - y0) / 1125, ax: L.W / 2 + 3, ay: y1 }, dir), sink: [y1 + 10, y1 + 34] }, how); },   // sinks under its own feet: on the way it must not cross the words
  // the round layers: the skin is a face, the others are the whole body
  layer(id, how, dir){ if(id !== 'skin') return shots.home(dir, how); const s = T().skin(L); const y = L.cl - (shell.now.word === 'layers' ? 136 : 12); L.ph && shell.now.lay === 'words' ? shots.fit([[-.27, .27], [1.4, 1.78]], { x0: 20, x1: L.W - 20, y0: 24, y1: y - 24 }, dir || FACE, how, 0, [y - 44, y]) : shots.go({ ...s, p: [0, s.p[1], 0], dir: dir || FACE }, how); near = true; },
  // from above and from below the body lies in the zone of 3.3
  pole(top, how){ const z = L.ph ? { x0: 20, x1: L.W - 20, y0: 150, y1: L.H - 190 } : { x0: L.axis - 290, x1: L.axis + 290, y0: L.low ? 60 : 130, y1: L.H - (L.low ? 90 : 150) }; shots.fit([[-.33, .33], [-.2, .17]], z, top ? VIEW.top : VIEW.bottom, how, top ? .9 : .5); },
  // a box of the picture ([left, right], [foot, head] in metres) as large as it goes into a zone of the window, in its middle
  fit([[a, b], [c, e]], z, dir, how, deep = 0, sink = null){ const x = axes(dir), k = Math.min((z.x1 - z.x0) / (b - a), (z.y1 - z.y0) / (e - c)); shots.go({ p: mix(x, (a + b) / 2, (c + e) / 2, deep), at: [(z.x0 + z.x1) / 2, (z.y0 + z.y1) / 2], ppm: k, dir, sink }, how); },
  part(list, how, dir = HOME){ const o = shots.near(list, dir), c = o.c; shots.go(o, how); if(!L.ph && app.view.body) shell.under(c.ax + (T().reach(app.view.m, c.y - c.ay / c.s, c.y + (L.H - 100 - c.ay) / c.s, dir, true) - c.x) * c.s < L.left); },
  // the sole of the foot, the toes up, the leg sinking away below them. The camera goes there itself: a foot is small and its bones stand at many depths
  foot(side){ const m = app.view.m, P = m.parts; return P.map((p, i) => i).filter(i => P[i].s === side && m.def.layers[P[i].L].id === 'bone' && /^(foot|leg)/.test(P[i].r) && P[i].ce[1] < .3); },
  // (the approved picture is 695 x 785 units large, its middle at 304, 335; .82 m away)
  sole(list, how){ const side = app.view.m.parts[list[0]].s === 'l' ? 1 : -1, z = L.ph ? [20, 64, L.W - 20, L.V(428)] : [L.left + 40, L.low ? 24 : 100, L.right - 40, L.H - (L.low ? 76 : 110)], k = Math.min((z[2] - z[0]) / 695.5, (z[3] - z[1]) / 785), y = (z[1] + z[3] - 785 * k) / 2, p = [.1136 * side, .0144, .055];
    // what lies under the heel would stand where the leg sinks away: the picture moves up for it
    const dir = [SOLE[0] * -side, SOLE[1], SOLE[2]], b = app.view.m.bounds(list), h = 5216 * .82 * TAN * k, A = T().axes(dir, p, .82), low = Math.max(...[0, 1, 2, 3, 4, 5, 6, 7].map(n => T().seen([0, 1, 2].map(q => n >> q & 1 ? b.max[q] : b.min[q]), dir, A)[1])), up = Math.min(220 * k, Math.max(0, y + 335 * k + (low - 650) / 650 * h - (y + 600 * k)));
    shots.go({ p, look: p, dist: .82, at: [(z[0] + z[2]) / 2 + 43.75 * k * side, y + 335 * k - up], ppm: 5216 * k, dir, sink: [y + 628 * k, y + 777 * k] }, how); },
  // the shot of a part: near enough to see it, far enough to see where it is, and the body never under the words
  near(list, dir = HOME){ return atHome(list, m => T().near(m, L, list, { dir })); },
  // a part outside: the shot, and how far (in metres) it stands from home. The body steps aside first, then gets smaller
  pulled(list, dir = HOME){
    return atHome(list, m => {
      const t = T(), b = t.box(m, list, dir), c = { ...t.close(m, L, b, dir) }, { ph, low, W, H } = L, k = ph ? 1 : 1.08, gap = ph ? 14 : 40, tall = b[3] > b[2] * 1.2, cx = b[0] + b[2] / 2, half = b[3] / 2 * k + 6, mid = b[1] + b[3] / 2, body = t.reach(m, mid - half, mid + half, dir, true), left = () => c.ax + (body - c.x) * c.s, w = () => b[2] * c.s * k, at = () => c.ax + (cx - c.x) * c.s;
      let px = ph ? Math.max(38 + w() / 2, Math.min(74, W * .2)) : Math.max(L.left + (at() - L.left) * (low ? .6 : .42), L.left + w() / 2 + 32);
      const s0 = c.s, a0 = c.ax, s1 = Math.max(s0 * .3, Math.min(s0, (ph ? 86 : 100) / Math.max(b[2], b[3], .01)));
      if(px + w() / 2 > left() - 10){ let free = false; const x0 = ph ? 16 + (tall ? 18 : 0) : L.left + 32 + (tall ? 74 : 0); for(let i = 0; i < 40; i++){ px = x0 + w() / 2; const need = Math.max(0, px + w() / 2 + gap - left()); if(ph ? c.ax + need + (b[0] + b[2] * .94 - c.x) * c.s <= W - 12 : c.ax + need + (t.reach(m, c.y - c.ay / c.s, c.y + (H - 100 - c.ay) / c.s, dir) - c.x) * c.s <= L.right - 36){ c.ax += need; free = true; break; } if(c.s * .97 < s1) break; c.s *= .97; }
        if(!free){ c.s = s0; c.ax = a0; px = Math.max(x0 + w() / 2, at() - w() - (ph ? 44 : 84)); } }   // of a small part seen from very near the body fills the window: there the part stands before the body, beside its place, as large as it was held
      const { r, u, d } = axes(dir), C = m.bounds(list).center.map((v, i) => v - MID[i]), X = dot(C, r), Y = dot(C, u), z = dot(C, d), near = .12, f = c.s * UNIT, k0 = f * FAR / (FAR - z), k1 = f * FAR / (FAR - z - near), x0 = c.ax + (310 - c.x) * c.s;
      const dx = (px - x0) / k1 - X, dy = (Y * k0 + 6) / k1 - Y; return { ...t.shot(c, dir), d: [0, 1, 2].map(i => r[i] * dx + u[i] * dy + d[i] * near) };   // a little towards the reader, so that nothing of the body crosses it
    });
  },
  // the small body beside a section, and the body with one half open
  // (L.small: the room the page has for it, [x, y, w, h] in css px; the body, 476 x 1125 units large with the disc of the plane, stands whole in its middle with 6 % of air on every side)
  cutBody(how){ const b = L.small; if(!b) return shots.go(T().cut(L), how); const [x, y, w, h] = b; shots.go(T().shot({ x: 314, y: 673.5, s: .88 * Math.min(w / 476, h / 1125), ax: x + w / 2, ay: y + h / 2 }), how); }, half(how){ shots.go(T().half(L), how); },
  // the room a picture has for itself on this page
  zone(){ return L.ph ? { x0: 20, x1: L.W - 20, y0: 76, y1: L.cl - 118 } : { x0: L.left + 32, x1: L.right - 32, y0: L.low ? 24 : 96, y1: L.H - (L.low ? 78 : 116) }; },
  // a scene, whole in its zone by its outline, from the side its author chose. kind: 'way' with the discs of the way beside it, 'free' without, 'apart' under a title
  scene(how, kind = 'way'){ const m = app.view.m; shots.go(T().scene(m, L, whole(m.def), { kind }), how); },
  // any box of the model as large as it goes
  box(b, how, dir = facing(), z = shots.zone(), margin = 1.1){ const x = axes(dir), c = b.center, e = r => (Math.abs(r[0]) * b.size[0] + Math.abs(r[1]) * b.size[1] + Math.abs(r[2]) * b.size[2]) / 2 * margin, u = dot(c, x.r), v = dot(c, x.u); shots.fit([[u - e(x.r), u + e(x.r)], [v - e(x.u), v + e(x.u)]], z, dir, how, dot(c, x.d), app.view.body && shell.now.lay === 'words' ? T().sinks(L) : null); },   // the body goes on below the box: it fades before it reaches words or bar
  // k times as near, the point stays where it is in the window (double click, F, + and −)
  nearer(point, at, k = 2){ const st = app.stage, t = st.controls.target, c = st.camera.position, p = point ? [point.x, point.y, point.z] : [t.x, t.y, t.z], s = at || (q => [q.x, q.y])(st.project(p)), d = facing(), deep = dot([c.x - p[0], c.y - p[1], c.z - p[2]], d); shots.go({ p, at: s, ppm: st.eye.foc / deep * k, dir: d, sink: st.place().sink }, 'move'); },
  // the picture as it stands, only turned
  turn(by, up = 0){ shots.mine = false; const [x, y, z] = facing(), a = Math.atan2(x, z) + by, e = clamp(Math.asin(y) + up, -1.39, 1.39); app.stage.view([Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]); },
};
const mix = (x, u, v, w) => [0, 1, 2].map(q => x.r[q] * u + x.u[q] * v + x.d[q] * w);
// on a phone the bar grows upwards when its options come out: the figure makes room, as the hand has turned it, unless the hand has gone nearer
shell.on('options', () => { const p = shell.now, l = shots.last; if(!L.ph || !p.base || !l || !app.view.body || p.round === 'skin' || Math.abs(app.stage.place().v[5] - Math.log(l.ppm)) > .02 || Math.abs(facing()[1]) > .9) return; shots.home(facing(), 'move'); });
