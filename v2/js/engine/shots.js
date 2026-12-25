// Where the body stands in the window, for every state of the page (spec 8.9). The pictures of the approved design were all taken by one eye, in a frame of
// 620 x 1300 units (650.7 to the metre), and the design speaks in these units; so do the sums here. What comes out is a shot for stage.shot().
// L is the layout of the page (spec 3.1): W H ph low left right axis head feet, on phones cl and k.
import { MID, FAR, TAN, FRONT, BACK } from './camera.js';
export { FRONT, BACK };
export const UNIT = 650 / (TAN * FAR), HEAD = 111, FEET = 1236, AXIS = 314;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ROW = 4, ROWS = 325, LEAST = 124;

export class Shots {
  constructor(stage){ this.stage = stage; this.kept = new Map(); }
  axes(dir = FRONT, T = MID, D = FAR){ const l = Math.hypot(...dir), d = dir.map(v => v / l), k = Math.hypot(d[0], d[2]) || 1, r = [d[2] / k, 0, -d[0] / k], u = [d[1] * r[2], d[2] * r[0] - d[0] * r[2], -d[1] * r[0]]; return { d, r, u, e: d.map((v, i) => T[i] + v * D) }; }
  // a point of the frame as a point of the world, on the plane through the middle of the body; and the other way round, for any point
  point(x, y, dir){ const { r, u } = this.axes(dir), a = (x - 310) / UNIT, b = (650 - y) / UNIT; return MID.map((v, i) => v + r[i] * a + u[i] * b); }
  seen(p, dir, A = this.axes(dir)){ const q = p.map((v, i) => v - A.e[i]), z = -(q[0] * A.d[0] + q[1] * A.d[1] + q[2] * A.d[2]), k = 650 / TAN / z; return [310 + (q[0] * A.r[0] + q[2] * A.r[2]) * k, 650 - (q[0] * A.u[0] + q[1] * A.u[1] + q[2] * A.u[2]) * k]; }
  // walks over the points of parts as they lie in the frame, at most \`most\` of each part
  walk(m, list, dir, most, f, A = this.axes(dir)){ const { e, d, r, u } = A, F = 650 / TAN; for(const i of list){ const g = m.partGeometry(i); if(!g) continue; const j = i * 3, H = m.pose, x0 = m.offT[j] + (H ? H[j] : 0) - e[0], y0 = m.offT[j+1] + (H ? H[j+1] : 0) - e[1], z0 = m.offT[j+2] + (H ? H[j+2] : 0) - e[2], n = Math.max(1, Math.floor(g.vn / most)) * 3, P = g.pos; for(let k = g.v0 * 3, E = k + g.vn * 3; k < E; k += n){ const x = P[k] + x0, y = P[k+1] + y0, z = P[k+2] + z0, q = -F / (x * d[0] + y * d[1] + z * d[2]); f(310 + (x * r[0] + z * r[2]) * q, 650 - (x * u[0] + y * u[1] + z * u[2]) * q, i); } } }
  // the box of parts in the frame: left, top, width, height
  box(m, list, dir){ let a = 1e9, b = 1e9, c = -1e9, d = -1e9; this.walk(m, list, dir, 6000, (x, y) => { if(x < a) a = x; if(x > c) c = x; if(y < b) b = y; if(y > d) d = y; }); if(c < a){ const B = m.bounds(list); if(!B) return null; for(let k = 0; k < 8; k++){ const [x, y] = this.seen([0, 1, 2].map(q => k >> q & 1 ? B.max[q] : B.min[q]), dir); a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } } return [a, b, c - a, d - b]; }
  // how far the body reaches to the left and to the right at every height, in rows of four units; worked out once for a side
  outline(m, dir = FRONT){ const key = m.id + dir.join(); let o = this.kept.get(key); const L = m.def.layers, of = re => m.parts.map((p, i) => i).filter(i => m.ready[i] && re.test(L[m.parts[i].L].id)); let on = of(/^(muscle|bone|fascia|ligament)$/); if(on.length < 60) on = of(/^skin$/); if(o && o.n === on.length) return o; o = { n: on.length, l: new Float32Array(ROWS).fill(1e9), r: new Float32Array(ROWS).fill(-1e9) }; this.walk(m, on, dir, 160, (x, y) => { const k = y / ROW | 0; if(k < 0 || k >= ROWS) return; if(x < o.l[k]) o.l[k] = x; if(x > o.r[k]) o.r[k] = x; }); this.kept.set(key, o); return o; }
  reach(m, y0, y1, dir, left){ const o = this.outline(m, dir), a = left ? o.l : o.r; let v = left ? 620 : 0; for(let k = clamp(y0 / ROW | 0, 0, ROWS - 1), e = clamp(Math.ceil(y1 / ROW), 0, ROWS - 1); k <= e; k++) if(Math.abs(a[k]) < 1e8) v = left ? Math.min(v, a[k]) : Math.max(v, a[k]); return v; }
  // a camera of the design (point x, y of the frame at the place ax, ay of the window, s px to a unit) as a shot
  shot(c, dir = FRONT){ return { p: this.point(c.x, c.y, dir), at: [c.ax, c.ay], ppm: c.s * UNIT, dir, sink: c.sink || null }; }
  sinks(L){ return L.ph ? [L.cl - 52, L.cl] : L.low ? [L.H - 150, L.H - 74] : [L.H - 210, L.H - 100]; }   // seen from near, the figure fades before it reaches the bar

  // ---- the table of states
  home(L, { up = false, dir } = {}){ const s = (L.feet - L.head) / (FEET - HEAD); return this.shot({ x: AXIS, y: FEET, s: s * (up ? .9 : 1), ax: L.ph ? (L.W - 52) / 2 : L.axis - 8 * s / .65, ay: L.feet - (up ? 50 : 0) }, dir); }   // up: on phones the options of the bar are open
  skin(L){ const c = L.ph ? { x: AXIS, y: 100, s: 1.24, ax: (L.W - 52) / 2, ay: 250 } : { x: AXIS, y: 84, s: 2.16 * clamp(L.H / 900, .7, 1.3), ax: L.axis, ay: L.H * .09 }, Y = y => c.ay + (y - c.y) * c.s; c.sink = L.ph ? [Y(66 + 452 * .8), Y(66 + 452 * .99)] : [Y(66 + 452 * .49), Y(66 + 452 * .76)]; return this.shot(c); }
  cut(L){ const s = (L.feet - (L.low ? 64 : 92)) / (FEET - HEAD); return this.shot(L.ph ? { x: AXIS, y: FEET, s: (L.H - 114 - L.cl + 76) / (FEET - HEAD), ax: 108, ay: L.H - 114 } : { x: AXIS, y: FEET, s, ax: (L.W < 1181 ? L.low ? 20 : 28 : 40) + 22 + 238 * s, ay: L.feet }); }
  half(L){ return this.shot(L.ph ? { x: 318, y: 372, s: .72 * L.k, ax: L.W / 2, ay: 64 + 188 * L.k, sink: this.sinks(L) } : { x: 318, y: 420, s: 1.02 * L.H / 900, ax: L.axis, ay: L.H * .45, sink: this.sinks(L) }); }
  // where a scene or a loose part may stand (spec 3.3): with the way of sizes at the side ('way'), without it ('free'), taken apart or cut ('apart')
  zone(L, kind = 'way', tall){ const { W, H, ph, low, left, right, cl } = L, V = y => 64 + (y - 64) * L.k; if(kind === 'apart') return ph ? [20, 150, W - 20, H - 236] : low ? [left + 44, 88, right - 40, H - 88] : [left + 44, 158, right - 40, H - 146]; if(kind === 'free') return ph ? [20, V(88), W - 20, V(428)] : low ? [left + 44, 60, right - 40, H - 88] : [left + 44, 128, right - 40, H - 130]; return ph ? tall ? [108, 72, W - 108, cl - 108] : H < 740 ? [20, 88, W - 20, cl - 126] : [20, 92, W - 20, cl - 148] : low ? [left + 44, 92, right - 40, H - 122] : [left + 44, 140, right - 40, H - 190]; }
  // A whole scene, as large as it stands in its zone, centred by its outline and not by its box. home: home(def) of scene-loader.js. Where a scene names a box of its own
  // (def.cam.box) and much lies outside it, the box counts: a long thread may leave the picture
  scene(m, L, home, { kind = 'way', dir = m.def.cam && m.def.cam.dir || [.4, .2, 1] } = {}){
    const c = home.center, l = Math.hypot(...dir), d = dir.map(v => v / l), A0 = this.axes(d, c, 1), own = m.def.cam && m.def.cam.box, off = m.def.layers.map(q => q.off), list = m.parts.map((p, i) => i).filter(i => m.ready[i] && m.alT[i] > .05 && !off[m.parts[i].L]), most = Math.max(24, 90000 / Math.max(1, list.length) | 0);
    const corners = f => { for(let k = 0; k < 8; k++) f([0, 1, 2].map(q => c[q] + (k >> q & 1 ? .5 : -.5) * home.size[q])); };
    const fit = boxed => { let D = home.radius * 7, b = null, z = this.zone(L, kind), ppm = 0, mx = 0, my = 0;
    for(let n = 0; n < 4; n++){ const A = { ...A0, e: d.map((v, i) => c[i] + v * D) }; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const put = (x, y) => { x = (x - 310) / 650; y = (y - 650) / 650; if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; };   // in halves of the picture's height
      if(boxed) corners(p => put(...this.seen(p, d, A))); else this.walk(m, list, d, most, put, A); if(x1 < x0) corners(p => put(...this.seen(p, d, A)));
      b = [x1 - x0, y1 - y0]; if(!n) z = this.zone(L, kind, b[1] > 1.6 * b[0]); const half = Math.min((z[2] - z[0]) / b[0], (z[3] - z[1]) / b[1]); mx = (x0 + x1) / 2 * half; my = (y0 + y1) / 2 * half; ppm = half / TAN / D; D = L.H / 2 / TAN / ppm; }   // half: px that the lens of 16 degrees would give to half a picture; the distance follows, and with it the outline a little
    return { p: c, at: [(z[0] + z[2]) / 2 - mx, (z[1] + z[3]) / 2 - my], ppm, dir: d }; }, r = fit(false), q = own && fit(true); return q && q.ppm > 1.35 * r.ppm ? q : r;
  }
  // one or more held parts. zoom: a scale set by hand instead of the one from the size
  near(m, L, list, { dir = FRONT, zoom } = {}){ const c = this.close(m, L, this.box(m, list, dir), dir, zoom); return { ...this.shot(c, dir), c }; }
  // Whoever opens a part, however small, sees it at once: its longer side has at least LEAST px, and from near its middle stands no farther than 60 px (phone 30) from the axis, never more than 150
  // when the body makes room for the words. (The first formula looked at a point between the part and the middle of the body whatever the scale: a small bone of the hand then stood hundreds of px outside)
  close(m, L, b, dir, zoom){
    const { W, H, ph } = L, V = y => 64 + (y - 64) * L.k, z = ph ? .7 * Math.max(.8, L.k) : clamp(H / 900, L.low ? .5 : .74, 1.25), low = ph ? V(446) : H - (L.low ? 78 : 96), mid = ph ? V(236) : L.low ? 158 : (H - 104) / 2 + 12, cx = b[0] + b[2] / 2, S = Math.max(b[3], .8 * b[2]) / UNIT, least = LEAST / Math.max(b[2], b[3], .01), lim = ph ? 30 : 60, tiny = S < .08;
    zoom ||= 900 / UNIT / (tiny ? 6.35 * S : clamp(.4155 + 1.1 * S, .5, 1.3)); const c = { x: 0, y: clamp(b[1] + b[3] / 2, 0, 1300), s: Math.min(Math.max(zoom * z, least), (low - (ph ? V(130) : L.low ? 24 : 130)) / b[3], (ph ? W - 40 : L.right - L.left - 72) / b[2]), ax: ph ? W * (.58 - .08 * clamp((.12 - S) / .06, 0, 1)) : L.axis, ay: mid, sink: this.sinks(L) };
    const put = () => { c.x = clamp(mix(AXIS, cx, ph ? .8 : .45 + .4 * Math.min(1, Math.abs(cx - AXIS) / 160)), cx - lim / c.s, cx + lim / c.s); }; put(); if(ph) return c;
    // The body must not run under the words: it steps aside, then it gets smaller. What is seen from very near fills the window anyway; there the ground stands behind the words
    const over = () => c.ax + (this.reach(m, c.y - mid / c.s, c.y + (H - 100 - mid) / c.s, dir) - c.x) * c.s - (L.right - 36), room = () => { const at = c.ax + (cx - c.x) * c.s; return clamp(Math.min(at - b[2] / 2 * c.s - L.left - 56, 150 + at - L.axis), 0, 150); };
    for(let i = 0; i < 12; i++){ const e = over(); if(e <= 0) break; if(e <= room()){ c.ax -= e; break; } if(tiny || c.s * .93 < least){ c.ax -= Math.min(e, room()); break; } c.s *= .93; put(); } return c;
  }
}
