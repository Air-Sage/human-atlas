// The camera. A long lens, as for a photograph of a product. Every move, whatever call asks for it, is one set of springs: a new goal takes over the speed
// of the old one, so there is never a jump and never a cut.
import * as THREE from 'three';

export const FOV = 16, TAN = Math.tan(FOV * Math.PI / 360);
// The body is photographed from one distance. What comes nearer is the lens, not the camera: a photographer's zoom. So the picture of a held part is a real
// enlargement of the picture of the whole body, and nothing shifts against anything else on the way.
export const MID = [0, .885, 0], FAR = 7.107934535, FRONT = [-.5, .055, 1], BACK = [-.4445, .055, -1.0258];

export class Spring {
  constructor(v = 0, k = 62, z = 1, eps = 1e-4){ this.v = this.t = v; this.s = 0; this.k = k; this.z = z; this.eps = eps; }
  to(t){ this.t = t; return this; }
  set(v){ this.v = this.t = v; this.s = 0; return this; }
  step(dt){ if(this.v === this.t && !this.s) return false; const w = Math.sqrt(this.k), n = Math.max(1, Math.ceil(dt * w / .25)), h = dt / n; for(let i = 0; i < n; i++){ this.s += (this.k * (this.t - this.v) - 2 * this.z * w * this.s) * h; this.v += this.s * h; } if(Math.abs(this.v - this.t) < this.eps && Math.abs(this.s) < this.eps * 8){ this.v = this.t; this.s = 0; } return true; }
}

// v now, t goal, s speed of: 0-2 a point p of the world, 3-4 its place in the window (css px), 5 logarithm of the scale (css px to one unit of the scene),
// 6-8 the point the camera looks straight at, 9 logarithm of its distance, 10-11 the direction as angles
const N = 12, K = Array.from({ length: N }, (_, i) => i < 10 ? 62 : 46), V3 = THREE.Vector3, TAU = Math.PI * 2, pole = x => Math.max(1e-3, Math.min(Math.PI - 1e-3, x));
export class Eye {
  constructor(camera, controls, lens){ this.c = camera; this.o = controls; this.lens = lens; this.v = new Float64Array(N); this.t = new Float64Array(N); this.s = new Float64Array(N); this.on = false; this.stale = true; this.x = 0; this.y = 0; this.foc = 1; this.d = new V3(); this.r = new V3(); this.u = new V3(); this.e = new V3(); }
  // where the camera is now, after a hand has moved it: p is then the point it looks at
  read(){
    const T = this.o.target, d = this.d.copy(this.c.position).sub(T), D = d.length() || 1, v = this.v; v[0] = v[6] = T.x; v[1] = v[7] = T.y; v[2] = v[8] = T.z; v[3] = this.x; v[4] = this.y; v[5] = Math.log(this.foc / D); v[9] = Math.log(D); v[10] = Math.atan2(d.x, d.z); v[11] = pole(Math.acos(Math.max(-1, Math.min(1, d.y / D)))); this.t.set(v); this.s.fill(0); this.stale = false;
  }
  // a new goal; what is not named stays as it is
  to({ p, at, ppm, look, dist, dir }, now){
    if(this.stale) this.read(); const t = this.t, v = this.v, o = this.o; if(p){ t[0] = p[0]; t[1] = p[1]; t[2] = p[2]; } if(at){ t[3] = at[0]; t[4] = at[1]; } if(ppm) t[5] = Math.log(ppm); if(look){ t[6] = look[0]; t[7] = look[1]; t[8] = look[2]; } if(dist) t[9] = Math.log(dist);
    if(dir){ const l = Math.hypot(...dir), a = Math.atan2(dir[0], dir[2]) - v[10]; t[10] = Math.abs(dir[1]) / l > .99 && !dir[0] ? Math.round(v[10] / TAU) * TAU : v[10] + a - Math.round(a / TAU) * TAU; t[11] = pole(Math.acos(dir[1] / l)); }   // over the shorter side; from above and below the front stays at the foot of the picture
    o._sphericalDelta.set(0, 0, 0); o._panOffset.set(0, 0, 0); o._scale = 1; o.minPolarAngle = 0; o.maxPolarAngle = Math.PI;   // what is left of the last swing of the hand
    if(now){ v.set(t); this.s.fill(0); this.on = false; this.write(); } else this.on = true;
  }
  step(dt){
    if(!this.on) return false; const { v, t, s } = this, n = Math.max(1, Math.ceil(dt * 32)), h = dt / n; for(let q = 0; q < n; q++) for(let i = 0; i < N; i++){ s[i] += (K[i] * (t[i] - v[i]) - 2 * Math.sqrt(K[i]) * s[i]) * h; v[i] += s[i] * h; }
    const px = Math.exp(v[5]), w = i => i < 3 || i > 5 && i < 9 ? px : i < 5 ? 1 : 900; let far = 0; for(let i = 0; i < N; i++) far = Math.max(far, Math.abs(t[i] - v[i]) * w(i), Math.abs(s[i]) * w(i) * .1); if(far < .12){ v.set(t); s.fill(0); this.on = false; }   // ends exactly there, an eighth of a pixel from the last picture
    this.write(); return true;
  }
  write(){
    const { v, c, o, d, r, u, e } = this, D = Math.exp(v[9]), f = Math.exp(v[5]) * D; d.setFromSphericalCoords(1, pole(v[11]), v[10]); r.set(d.z, 0, -d.x).normalize(); u.crossVectors(d, r);
    o.target.set(v[6], v[7], v[8]); c.position.copy(o.target).addScaledVector(d, D); c.up.set(0, 1, 0); c.lookAt(o.target); e.set(v[0], v[1], v[2]).sub(o.target); const z = Math.max(D - e.dot(d), D * 1e-3); this.foc = f; this.x = v[3] - f * e.dot(r) / z; this.y = v[4] + f * e.dot(u) / z; this.lens();
  }
  // the hand takes over
  grab(){ this.on = false; this.stale = true; const p = Math.acos(Math.max(-1, Math.min(1, this.d.copy(this.c.position).sub(this.o.target).normalize().y))); this.o.minPolarAngle = Math.min(Math.PI / 18, p); this.o.maxPolarAngle = Math.max(Math.PI * 17 / 18, p); }   // at most 80 degrees up and down, unless one stands there already
}
