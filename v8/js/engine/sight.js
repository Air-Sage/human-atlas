// Which parts can be seen from which side. Of the thousands of parts of a body only a few hundred show at a time, the others lie behind them.
// In quiet moments the parts are drawn as numbers into small pictures from 32 sides; Model.build then takes a coarser copy (lod.js) for a part
// that none of the pictures from about its side shows. Nothing is ever left out, so a mistake cannot open a hole: at worst something that peeps
// through a gap is a pixel off until the camera rests, when the picture for pointing at things sets it right.
// A second round draws the hidden parts as coarse as they will be from the opening view and from somewhat further off: what lies close under a thin
// sheet, as the tendon sheaths under the fascia of the palm, may then show through it, and is not taken for hidden any more.
import * as THREE from 'three';
import { Lod } from './lod.js';

const N = 32, G = 8, V3 = THREE.Vector3;
export const sides = Array.from({ length: N }, (_, i) => { const y = 1 - (i + .5) * 2 / N, q = Math.sqrt(1 - y * y), a = i * 2.39996; return new V3(Math.cos(a) * q, y, Math.sin(a) * q); });
// for every cell of a cube around a part: the pictures taken from within 40 degrees of there, one bit for each
export const near = (() => { const T = new Int32Array(6 * G * G), v = new V3(); for(let f = 0; f < 6; f++) for(let a = 0; a < G; a++) for(let b = 0; b < G; b++){ const u = (a + .5) / G * 2 - 1, w = (b + .5) / G * 2 - 1, s = f & 1 ? -1 : 1; if(f < 2) v.set(s, u, w); else if(f < 4) v.set(u, s, w); else v.set(u, w, s); v.normalize(); let m = 0; sides.forEach((d, i) => { if(d.dot(v) > .77) m |= 1 << i; }); T[(f * G + a) * G + b] = m; } return T; })();
// the pictures that count for a part which sees the camera in this direction
export function towards(x, y, z){
  const X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z); let f, u, w; if(X >= Y && X >= Z){ f = x < 0 ? 1 : 0; u = y / X; w = z / X; } else if(Y >= Z){ f = y < 0 ? 3 : 2; u = x / Y; w = z / Y; } else { f = z < 0 ? 5 : 4; u = x / Z; w = y / Z; }
  const a = Math.min(G - 1, (u + 1) * G / 2 | 0), b = Math.min(G - 1, (w + 1) * G / 2 | 0); return near[(f * G + a) * G + b];
}
const idle = f => typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 1000 }) : setTimeout(f, 40);
const open = Array.from({ length: 6 }, () => new THREE.Plane(new V3(0, 0, 0), 1));   // planes that hide nothing

export class Sight {
  constructor(stage){ this.stage = stage; this.points = 420000; this.no = /[?&]sight=0\b/.test(location.search); this.stats = { runs: 0, ms: 0, most: 0 }; }
  // what the pictures were taken of: where every part is, which are shown, where a plane cuts
  key(m){ const U = this.stage.U, n = U.uClipN.value; let k = m.shape + '|' + m.layers.reduce((a, l) => a + +!!l, 0); for(let i = 0; i < n; i++) k += U.uClip.value[i].toArray().join(); return k; }
  // what is known for the present picture, or null; from inside the figure the pictures say nothing
  of(m, eye){
    const s = m.sight; if(!s || !s.done || m.bend || s.key !== this.key(m)) return null; const { min: a, max: b } = s.box, e = s.air; if(eye.x > a[0] - e && eye.x < b[0] + e && eye.y > a[1] - e && eye.y < b[1] + e && eye.z > a[2] - e && eye.z < b[2] + e) return null; return s.seen;
  }
  quiet(m){ const st = this.stage; return st.model === m && !st.six && !st.raf && !st.lost && !st.interacting && !st.play && !st.fly; }
  // called when the camera rests and the picture for pointing is there
  poke(){
    const st = this.stage, m = st.model; if(this.no || !m || st.lod.no || st.six) return; if(m.sight && m.sight.done && m.sight.key === this.key(m)) this.mend(m); clearTimeout(this.timer); this.timer = setTimeout(() => this.next(), 450);
  }
  // parts that show although the pictures had missed them are drawn as fine as the rest from now on
  mend(m){
    const st = this.stage, seen = this.of(m, st.camera.position); if(!seen) return; const B = new Uint32Array(st.idBuf.buffer, st.idBuf.byteOffset, st.idBuf.length >> 2), e = st.camera.position, hit = new Set(); let last = -1, n = 0; for(let q = 0; q < B.length; q++){ const v = B[q] & 65535; if(v !== last){ last = v; if(v) hit.add(v - 1); } }
    for(const i of hit){ const j = i * 3, t = towards(e.x - m.ce[j] - m.off[j], e.y - m.ce[j+1] - m.off[j+1], e.z - m.ce[j+2] - m.off[j+2]); if(!(seen[i] & t)){ seen[i] |= t; if(m.lev[i]) n++; } } if(n) st.invalidate();
  }
  next(){
    const st = this.stage, m = st.model; if(this.busy || !m || !this.quiet(m) || m.fresh || st.lod.job) return; const key = this.key(m); let s = m.sight; if(s && s.key === key && s.done) return; if(m.bend || (st.stats ? st.stats.tris : 0) < 4e5 || !m.layers.some(l => l && l.lv)) return;
    if(!s || s.key !== key){ const L = m.shown(), box = L.length && m.bounds(L, true); if(!box) return; s = m.sight = { key, seen: new Int32Array(m.N), box, air: box.radius * .04, i: 0 }; s.seen.far = box.radius * 4; m.apart(() => {}); }
    idle(() => this.shot(m, s));
  }
  async shot(m, s){
    const st = this.stage, r = st.renderer, go = () => { this.timer = setTimeout(() => this.next(), 300); }; if(this.busy || m.sight !== s || s.key !== this.key(m)) return go(); if(!this.quiet(m)) return;   // the next rest calls again
    this.busy = true; const t0 = performance.now(), test = s.i >= N, d = sides[s.i % N], { box } = s, up = Math.abs(d.y) > .95 ? new V3(0, 0, -1) : new V3(0, 1, 0), x = new V3().crossVectors(up, d).normalize(), y = new V3().crossVectors(d, x), e = v => (Math.abs(v.x) * box.size[0] + Math.abs(v.y) * box.size[1] + Math.abs(v.z) * box.size[2]) / 2 + 1e-9, w = e(x), h = e(y), dp = e(d);
    const px = Math.sqrt(4 * w * h / this.points), W = Math.max(8, Math.min(1400, Math.ceil(2 * w / px))), H = Math.max(8, Math.min(1400, Math.ceil(2 * h / px))), c = this.cam ||= new THREE.OrthographicCamera(), U = st.U, z = U.uZ.value.clone();
    c.left = -w; c.right = w; c.top = h; c.bottom = -h; c.near = dp * .1; c.far = dp * 2.3 + 1e-6; c.position.set(...box.center).addScaledVector(d, dp * 1.2); c.up.copy(up); c.lookAt(...box.center); c.updateProjectionMatrix(); c.updateMatrixWorld();
    if(!this.rt) this.rt = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true }); else if(this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H); const buf = this.buf && this.buf.length >= W * H * 4 ? this.buf : this.buf = new Uint8Array(W * H * 4);
    // the lists of the last picture are still needed for pointing: this one gets its own. Seen from very far away all rays run side by side
    m.apart(() => { const far = box.radius * 1e4, pd = m.pickDim, eye = new V3(...box.center).addScaledVector(d, far); m.pickDim = true; if(test) m.build(open, eye, far * Lod.TAU / m.lodUnit / 1.5, U.uClip.value, U.uClipN.value, st.tau, null, s.seen); else m.build(open, eye, far / px, U.uClip.value, U.uClipN.value, .8); m.pickDim = pd; U.uZ.value.set(c.near, c.far); r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); m.use('id', st.mat('mId')); r.render(m.scene, c); r.setRenderTarget(null); }); U.uZ.value.copy(z); const t1 = performance.now();
    try { await r.readRenderTargetPixelsAsync(this.rt, 0, 0, W, H, buf); } catch { this.busy = false; return; } this.busy = false; if(m.sight !== s) return go();
    const t2 = performance.now(), B = new Uint32Array(buf.buffer, 0, W * H), bit = 1 << s.i % N; let last = 0; for(let q = 0; q < B.length; q++){ const v = B[q] & 65535; if(v !== last){ last = v; if(v) s.seen[v-1] |= bit; } }
    const ms = t1 - t0 + performance.now() - t2; this.stats.ms += ms; this.stats.most = Math.max(this.stats.most, t1 - t0, performance.now() - t2); if(++s.i >= N * 2){ s.done = true; this.stats.runs++; this.rt.dispose(); this.rt = this.buf = null; return; } if(this.quiet(m)) idle(() => this.shot(m, s));
  }
}
