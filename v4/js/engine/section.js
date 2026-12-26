// Cutting plane with a painted cut face: every structure is filled with the colour and grain of its tissue.
import * as THREE from 'three';
import { slicePlane, turns, boxes, ahead } from './slice.js';
import { Face, Slab, ramp } from './face.js';
import { looksOf, hex2lin } from './tissues.js';

export const PLANES = {
  axial:    { n: [0, 1, 0],  u: [1, 0, 0],  v: [0, 0, 1],  zh: '横断面' },
  coronal:  { n: [0, 0, 1],  u: [1, 0, 0],  v: [0, 1, 0],  zh: '冠状面' },
  sagittal: { n: [1, 0, 0],  u: [0, 0, -1], v: [0, 1, 0],  zh: '矢状面' },
};
// colour of the cut face where it differs from the outside, plus grain
const CUT = {
  skin: ['#f4ecde', 'fat'], fat: ['#f4ecde', 'fat'], omentum: ['#f1e6d2', 'fat'], muscle: ['#a8453c', 'muscle'], heart: ['#a3403a', 'muscle'], bone: ['#e6d3ae', 'bone'],
  cortex: ['#d3a394', 'grey'], white: ['#f0e4d4', 'fine'], cerebellum: ['#cf9a8d', 'grey'], nucleus: ['#b97a6d', 'grey'], liver: ['#7f3427', 'fine'], kidney: ['#93483a', 'fine'], spleen: ['#75303f', 'fine'], lung: ['#d79c98', 'lung'],
  gut: ['#d08f80', 'fine'], stomach: ['#d08f80', 'fine'], tendon: ['#e4dccb', 'fine'], enamel: ['#f6f3ea', ''], dentine: ['#e3d3a6', ''],
};
const frag = /* glsl */`
precision highp float; in vec2 vUv; in vec3 vW; out vec4 o; uniform sampler2D uMap; uniform vec2 uPart; uniform vec4 uClip[3]; uniform int uClipN, uOwn; uniform float uExposure, uSoft;
void main(){ for(int i = 0; i < 3; i++){ if(i >= uClipN) break; if(i != uOwn && dot(vW, uClip[i].xyz) > uClip[i].w) discard; }
  vec4 c = texture(uMap, vUv * uPart); if(uSoft > .5 ? c.a >= .5 || c.a < .02 : c.a < .5) discard; c.rgb /= c.a; vec3 l = mix(c.rgb / 12.92, pow((c.rgb + .055) / 1.055, vec3(2.4)), step(.04045, c.rgb)); o = vec4(l * 1.02 * uExposure, uSoft > .5 ? c.a : 1.); }`;
const vert = /* glsl */`
precision highp float; in vec3 position; in vec2 uv; uniform mat4 viewMatrix, projectionMatrix; out vec2 vUv; out vec3 vW; void main(){ vUv = uv; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;

const idFrag = /* glsl */`
precision highp float; precision highp int; in vec2 vUv; in vec3 vW; out vec4 o; uniform sampler2D uIds; uniform vec4 uClip[3]; uniform int uClipN, uOwn; uniform vec2 uZ; uniform mat4 viewMatrix;
void main(){ for(int i = 0; i < 3; i++){ if(i >= uClipN) break; if(i != uOwn && dot(vW, uClip[i].xyz) > uClip[i].w) discard; }
  vec4 c = texture(uIds, vUv); if(c.r + c.g < .001) discard; float z = clamp((-(viewMatrix * vec4(vW, 1.)).z - uZ.x) / (uZ.y - uZ.x), 0., 1.) * 65535.; uint d = uint(z); o = vec4(c.rg, float(d >> 8) / 255., float(d & 255u) / 255.); }`;

// step by step, so that it can be made ready in quiet moments
let grains = null, making = null;
const makeGrains = () => { making ||= grainSteps(); while(!grains) making.next(); return grains; };
function* grainSteps(){
  const all = {}, N = 160; let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cells = (C) => { const p = Array.from({ length: C * C }, () => [rnd(), rnd()]); return (x, y) => { const cx = x / N * C, cy = y / N * C, ix = cx | 0, iy = cy | 0; let a = 9, b = 9; for(let j = -1; j < 2; j++) for(let i = -1; i < 2; i++){ const q = p[((ix + i + C) % C) + ((iy + j + C) % C) * C], dx = ix + i + q[0] - cx, dy = iy + j + q[1] - cy, d = Math.hypot(dx, dy); if(d < a){ b = a; a = d; } else if(d < b) b = d; } return [a, b - a]; }; };
  const mk = (name, f) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N); for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){ const [v, al] = f(x, y), o = (y * N + x) * 4; im.data[o] = v[0]; im.data[o+1] = v[1]; im.data[o+2] = v[2]; im.data[o+3] = al * 255; } g.putImageData(im, 0, 0); all[name] = c; };
  const m1 = cells(13), m2 = cells(5), f1 = cells(9), b1 = cells(20), b2 = cells(11), l1 = cells(16), l2 = cells(5);
  mk('muscle', (x, y) => { const a = m1(x, y)[1], b = m2(x, y)[1], e = Math.max(0, .16 - a) / .16 * .30 + Math.max(0, .06 - b) / .06 * .45; return [[236, 190, 168], Math.min(.6, e)]; }); yield;
  mk('fat', (x, y) => { const e = Math.max(0, .10 - f1(x, y)[1]) / .10; return [[150, 96, 30], e * .28]; }); yield;
  mk('bone', (x, y) => { const a = b1(x, y), b = b2(x, y); const hole = Math.min(1, Math.max(0, (a[1] - .16) * 5)) * Math.min(1, Math.max(0, (b[1] - .08) * 8)); return [[150, 70, 52], hole * .55]; }); yield;
  mk('lung', (x, y) => { const a = l1(x, y), b = l2(x, y); const h = Math.min(1, Math.max(0, (a[1] - .18) * 4)); return b[1] < .05 ? [[120, 40, 46], .35] : [[96, 34, 40], h * .34]; }); yield;
  mk('fine', (x, y) => [[70, 24, 18], rnd() * .10]); mk('grey', (x, y) => [[90, 40, 40], rnd() * .13]);
  grains = all;
}
// hollow structures: [wall in mm, lumen colour]
const HOLLOW = { artery: [1.1, '#8c1519'], vein: [.8, '#2b3f74'], pulmA: [1, '#4c4f9a'], pulmV: [1, '#a8323f'], gut: [2.6, '#4a2420'], stomach: [0, '#4a2420'], airway: [1.6, '#38262a'], bladder: [3.2, '#c9a94f'], bile: [1.2, '#37521f'] };
// a second look that only shows where a part is open is the look of its inside, and so the right one for a cut face
const INNER = /cut|insi|spong|marrow|matrix|core|rim|edge|dermis|lumen|myometrium|(vag|urethra|blood)In$/i;
// a second look that only coats one side (the lining of a heart wall, the underside of the tongue) says nothing about the inside
const COAT = /^atom|^phosO|endocard|mucosa|serosa|tongueSide|jellyVessel|tubeIn|rectIn|epiRed|agb$|stroma|coat|lining/i;
const l2s = v => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055))), css = (a, b, k) => `rgb(${l2s(a[0] + (b[0] - a[0]) * k)},${l2s(a[1] + (b[1] - a[1]) * k)},${l2s(a[2] + (b[2] - a[2]) * k)})`, sharp = v => { const t = Math.min(1, Math.max(0, (v - .34) / .32)); return t * t * (3 - 2 * t); };
// Two colours within one outline of a part: they are known along the edge, and are carried straight across the long direction of the
// outline. A fibre cut lengthwise so keeps its stripes. Gives a share of the second colour (0 to 1), or a line from x0, y0 to x1, y1 with
// stops [place, share] along it.
let B0 = new Float64Array(512), B1 = new Float64Array(512), B2 = new Float64Array(512);
function bands(q, mix){
  const n = mix.length; let sw = 0, mx = 0, my = 0, lo = 1, hi = 0, mean = 0; for(let i = 0; i < n; i++){ const v = mix[i]; if(v < lo) lo = v; if(v > hi) hi = v; } if(hi - lo < .15 && (hi <= .34 || lo >= .66)) return hi <= .34 ? 0 : 1;   // most parts are of one colour all the way round
  const E = new Float64Array(n), V = new Float64Array(n), X = new Float64Array(n), Y = new Float64Array(n);
  for(let i = 0, j = n - 1; i < n; j = i++){ const L = E[i] = Math.hypot(q[i*2] - q[j*2], q[i*2+1] - q[j*2+1]), w = V[i] = (mix[i] + mix[j]) / 2; X[i] = (q[i*2] + q[j*2]) / 2; Y[i] = (q[i*2+1] + q[j*2+1]) / 2; sw += L; mx += L * X[i]; my += L * Y[i]; mean += L * w; }
  if(!(sw > 0)) return sharp(mix[0] || 0); mean /= sw; if(hi - lo < .15) return sharp(mean); mx /= sw; my /= sw; let all = 0, far = 0; for(let i = 0; i < n; i++){ all += E[i] * (V[i] - mean) ** 2; far = Math.max(far, Math.abs(X[i] - mx) + Math.abs(Y[i] - my)); }
  // Which way do the colours change? The way for which places equally far along it have the same colour. If there is none, one colour.
  const step = 2 * sw / n, EV = new Float64Array(n), EW = new Float64Array(n), U = new Float64Array(n), W = new Float64Array(n); for(let i = 0; i < n; i++){ EV[i] = E[i] * V[i]; EW[i] = EV[i] * V[i]; U[i] = (X[i] - mx) / step; W[i] = (Y[i] - my) / step; }
  const D = 24, mid = Math.ceil(far / step) + 1, room = mid * 2 + 1; if(B0.length < room){ B0 = new Float64Array(room * 2); B1 = new Float64Array(room * 2); B2 = new Float64Array(room * 2); } const N0 = B0, N1 = B1, N2 = B2; let best = -1, least = all * .55;
  for(let k = 0; k < D; k++){ const a = k * Math.PI / D, dx = Math.cos(a), dy = Math.sin(a); N0.fill(0, 0, room); N1.fill(0, 0, room); N2.fill(0, 0, room); for(let i = 0; i < n; i++){ const e = E[i]; if(!e) continue; const b = U[i] * dx + W[i] * dy + mid | 0; N0[b] += e; N1[b] += EV[i]; N2[b] += EW[i]; }
    let rest = 0, used = 0; for(let b = 0; b < room; b++){ const z = N0[b]; if(z){ used++; rest += N2[b] - N1[b] * N1[b] / z; } } rest *= n / Math.max(1, n - used); if(rest < least){ least = rest; best = a; } }
  if(best < 0) return sharp(mean);
  const dx = Math.cos(best), dy = Math.sin(best), S = new Float64Array(n); let s0 = 1e30, s1 = -1e30; for(let i = 0; i < n; i++){ const s = S[i] = (q[i*2] - mx) * dx + (q[i*2+1] - my) * dy; if(s < s0) s0 = s; if(s > s1) s1 = s; } if(!(s1 > s0)) return sharp(mean);
  const N = Math.min(600, Math.max(6, Math.ceil((s1 - s0) / step * 2))), A = new Float64Array(N), K = new Float64Array(N), bin = s => Math.min(N - 1, Math.floor((s - s0) / (s1 - s0) * N)); for(let i = 0, j = n - 1; i < n; j = i++){ const a = bin(S[j]), b = bin(S[i]), m = Math.abs(b - a), d = b > a ? 1 : -1; for(let k = 0; k <= m; k++){ const w = mix[j] + (mix[i] - mix[j]) * (m ? k / m : .5); A[a + d * k] += w; K[a + d * k]++; } }
  const stops = []; let was = -1; for(let k = 0; k < N; k++){ if(!K[k]) continue; const v = Math.round(sharp(A[k] / K[k]) * 24) / 24, t = (k + .5) / N; if(v !== was){ if(was >= 0) stops.push([Math.max(0, t - .5 / N), was]); stops.push([t, v]); was = v; } } return was < 0 ? sharp(mean) : { x0: mx + dx * s0, y0: my + dy * s0, x1: mx + dx * s1, y1: my + dy * s1, dx, dy, s0: mx * dx + my * dy + s0, s1: mx * dx + my * dy + s1, stops };
}
// Bubbles inside a solid part that are thinner than a pencil line are left over from the modelling and are not drawn. In a
// protein every small bubble goes: its surface is drawn, not the packing of its atoms.
function tidy(c, all){
  c.tidy = true; const L = c.loops; if(L.length < 2 || L.length > 600) return; const A = L.map(q => Math.abs(area(q))); let k = 0; for(let i = 1; i < A.length; i++) if(A[i] > A[k]) k = i; const keep = L.map((q, i) => { if(i === k || A[i] > A[k] * (all ? .008 : .003)) return true; if(!all){ let per = 0; for(let a = 0, b = q.length - 2; a < q.length; b = a, a += 2) per += Math.hypot(q[a] - q[b], q[a+1] - q[b+1]); if(A[i] > per * per * .016) return true; } return !turns([L[k]], q[0], q[1]); });
  if(keep.includes(false)){ c.loops = L.filter((q, i) => keep[i]); if(c.mix) c.mix = c.mix.filter((q, i) => keep[i]); }
}
const area = q => { let a = 0; for(let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) a += q[j] * q[i+1] - q[i] * q[j+1]; return a / 2; };
const trace = (p, q) => { p.moveTo(q[0], q[1]); for(let i = 2; i < q.length; i += 2) p.lineTo(q[i], q[i+1]); p.closePath(); }, pull = (p, q) => { p.moveTo(q[0], q[1]); for(let i = 2; i < q.length; i += 2) p.lineTo(q[i], q[i+1]); };
// what of a part answers to the pointer, with the size it has when several lie on top of each other (the smallest is meant)
const layers = q => q.room ? [[q.room, q.roomy ??= q.room.reduce((s, r) => s + Math.abs(area(r)), 0)], [q.loops, q.area * 3], ...(q.bed ? [[q.bed, q.area * 4]] : [])] : [[q.loops, q.area]];
const ringed = q => { const r = new Float32Array(q.length + 2); r.set(q); r[q.length] = q[0]; r[q.length+1] = q[1]; return r; };
const around = q => { let x0 = 1e30, y0 = 1e30, x1 = -1e30, y1 = -1e30; for(let i = 0; i < q.length; i += 2){ if(q[i] < x0) x0 = q[i]; if(q[i] > x1) x1 = q[i]; if(q[i+1] < y0) y0 = q[i+1]; if(q[i+1] > y1) y1 = q[i+1]; } return [x0, y0, x1, y1]; };
const GRAIN_MM = { muscle: 16, fat: 30, bone: 14, lung: 26, fine: 8, grey: 8 }, BAG = new Set(['fascia', 'pleura', 'capsule', 'dura']);
const quiet = (f, ms = 300) => typeof requestIdleCallback === 'function' ? requestIdleCallback(d => f(Math.max(3, Math.min(8, d.timeRemaining()))), { timeout: ms }) : setTimeout(() => f(4), 30);

// Two painters: while the plane, the parts or the picture move, the graphics card paints the face anew for every picture (face.js); as soon as
// all rests, a 2D canvas paints it in full sharpness, a little at a time, and takes its place when it is done.
export class Section {
  constructor(stage){
    this.stage = stage; this.on = false; this.name = 'axial'; this.d = 0; this.flip = false; this.list = []; this.stale = false; this.worn = false;
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 16; this.g = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.premultiplyAlpha = true; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.anisotropy = 8;
    const geo = this.geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { uMap: { value: this.tex }, uPart: { value: new THREE.Vector2(1, 1) }, uClip: stage.U.uClip, uClipN: stage.U.uClipN, uOwn: { value: 0 }, uExposure: stage.U.uExposure, uSoft: { value: 0 } } });
    this.mat2 = this.mat.clone(); Object.assign(this.mat2, { transparent: true, depthWrite: false }); this.mat2.uniforms = { ...this.mat.uniforms, uSoft: { value: 1 } };   // see-through bodies stay see-through where they are cut
    this.idTex = null; this.mId = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: idFrag, side: THREE.DoubleSide, uniforms: { uIds: { value: null }, uClip: stage.U.uClip, uClipN: stage.U.uClipN, uOwn: { value: 0 }, uZ: stage.U.uZ } });
    const q2 = new THREE.Mesh(geo, this.mId); q2.frustumCulled = false; this.idScene = new THREE.Scene(); this.idScene.add(q2); stage.section = this;
    this.quad = new THREE.Mesh(geo, this.mat); this.quad.frustumCulled = false; this.quad.visible = false; this.glass = new THREE.Mesh(geo, this.mat2); this.glass.frustumCulled = false; this.quad.add(this.glass);
    const draw = stage.draw; stage.draw = q => { this.follow(q); draw.call(stage, q); };   // so many steps of the plane as come between two pictures, the face is cut and painted once
    stage.on('settled', () => { this.refine(); this.warm(); this.prepare(); }); stage.on('restored', () => { this.card && this.card.forget(); if(this.slab && !this.slab.ok) this.slab = null; this.worn = true; });   // the plate has a context of its own, which nobody gives back
  }
  // What the first cut needs (grains, programs, a first tiny face that makes the driver build its pipelines) is made ready bit by bit
  // once the page has come to rest.
  warm(){
    if(this.warmed) return; this.warmed = true; const st = this.stage, r = st.renderer, q = Float32Array.of(0, 0, 1, 0, 1, 1), s = { box: [0, 0, 1, 1], loops: [q], fill: '#ffffff', line: '#ffffff', wide: .1 }, tiny = [[s, { ...s, line: null, open: [q] }], [0, 0, 1, 1], 16, 16], bed = { a: new Uint8Array(64), w: 8, h: 8, scale: 1 };
    const L = [() => { this.card ||= new Face(r, grains); this.card.begin(); r.compile(this.quad, st.camera); r.compile(this.idScene, st.camera); },
      () => { const F = this.card, t = st.rtC; if(F.made) return; F.paint(...tiny, bed); F.bare(); if(!t) return; this.quad.visible = true; r.setRenderTarget(t); r.render(this.quad, st.camera); r.setRenderTarget(null); this.quad.visible = false; },   // the face has no size yet: nothing is seen, and every picture begins with an empty target
      () => { if(innerWidth >= 900){ this.slab ||= new Slab(grains); this.slab.begin(); } }, () => { const S = this.slab; if(!S || !S.ok || S.face.made) return; S.paint(this.g, ...tiny, 1, bed); S.bare(); }];
    const go = () => quiet(() => { if(!grains){ making ||= grainSteps(); making.next(); return go(); } if(!this.on) L.shift()(); if(L.length) setTimeout(go, 400); }, 500); setTimeout(go, 600);
  }
  // Boxes and twin corners of all parts, a few milliseconds at a time while nothing else happens. A cut that comes earlier works out what it meets.
  prepare(){ const m = this.stage.model, open = () => m.layers.some(l => l && l.g && !(l.done >= l.ids.length)); if(this.ahead || !m || !open()) return; this.ahead = true; const go = () => quiet(ms => { if(this.stage.model !== m || ahead(m, performance.now() + Math.min(4, ms))){ this.ahead = false; if(m.def.id === 'body' && !this.tried && this.stage.model === m) this.rehearse(m); } else go(); }, 1000); go(); }
  // Then a cut of every layer by itself is worked out once and thrown away: the first run of this code takes three times as long as the later ones.
  rehearse(m){
    this.tried = true; const L = m.layers.filter(l => l && l.g).flatMap(l => [['axial', 1.25, l], ['coronal', .02, l], ['axial', 1.3, l]]), go = () => quiet(ms => { const t = performance.now(); while(L.length && performance.now() - t < Math.min(4, ms)){ if(this.stage.model !== m || this.on) return;
      const [name, d, l] = L.shift(), p = PLANES[name], s = Object.create(this), q = [1e9, 1e9, -1e9, -1e9]; s.name = name; s.d = d; s.lookOf = s.shellOf = s.room = s.st = null; s.stale = false; s.list = slicePlane({ ...m, sliced: null, field: null, layers: [l] }, p.n, d, p.u, p.v); if(!s.list.length) continue; for(const c of s.list){ q[0] = Math.min(q[0], c.box[0]); q[1] = Math.min(q[1], c.box[1]); q[2] = Math.max(q[2], c.box[2]); q[3] = Math.max(q[3], c.box[3]); } s.full = q; const w = q[2] - q[0], h = q[3] - q[1], z = 900 / Math.max(w, h); s.shapes(s.looks()); this.card && this.card.made && this.card.lay(s.shapes(s.looks()), .3 / z); s.inside(w * z + 4, h * z + 4, q[0] - 2 / z, q[1] - 2 / z, z, true); }
      if(L.length) go(); }, 1000); go();
  }
  basis(){ const p = PLANES[this.name], f = this.flip ? -1 : 1; return { n: p.n.map(v => v * f), u: p.u, v: p.v, d: this.d * f }; }
  attach(m){ if(this.quad.parent) this.quad.parent.remove(this.quad); m.extra.add(this.quad); if(this.of && this.of !== m) this.of.sliced = null; this.of = m; this.list = []; this.stale = this.on; this.worn = false; this.job = null; this.quad.visible = false; }
  // range of the plane position that still meets something visible
  range(m){ const b = m.bounds(m.shown(), false); if(!b) return [0, 1]; const k = this.name === 'axial' ? 1 : this.name === 'coronal' ? 2 : 0; return [b.min[k], b.max[k]]; }
  // where a plane starts: the scene may name the place that shows most, otherwise the middle
  start(m, name){ const c = m.def.cut; if(c && Number.isFinite(c[name])) return c[name]; const was = this.name; this.name = name; const r = this.range(m); this.name = was; return (r[0] + r[1]) / 2; }
  // the cut face as a box for the camera; small faces keep some of what is around them (min: share of the whole scene)
  // What stands out beyond it is let in as long as the face does not get much smaller. Asked right after the plane was set, it cuts first (cuts).
  face(m, min = .42){ if(!this.on || !this.cuts.length) return null; let f = this.full; const p = PLANES[this.name]; f = this.wider(m, f, p); const a = (f[0] + f[2]) / 2, c = (f[1] + f[3]) / 2, w = f[2] - f[0], h = f[3] - f[1], k = Math.max(1, min * m.unitScale() * 2 / Math.hypot(w, h)), at = i => p.u[i] * a + p.v[i] * c + p.n[i] * this.d, sz = i => (Math.abs(p.u[i]) * w + Math.abs(p.v[i]) * h) * k; const lo = [0, 1, 2].map(i => at(i) - sz(i) / 2), hi = [0, 1, 2].map(i => at(i) + sz(i) / 2); if(this.name === 'axial'){ const e = Math.min(this.deep, .5 * k * Math.max(w, h)); if(this.flip) hi[1] += e; else lo[1] -= e; }
    // parts that stay whole (circles with an enlarged piece in them) belong to the picture as they are
    let more = false; if(m.whole) for(const i of m.shown()) if(m.whole[i]) for(let q = 0; q < 3; q++){ const x = m.ce[i*3+q] + m.off[i*3+q], r = m.parts[i].sz[q] / 2; if(x - r < lo[q]){ lo[q] = x - r; more = true; } if(x + r > hi[q]){ hi[q] = x + r; more = true; } }
    const size = hi.map((x, i) => x - lo[i]); return { center: hi.map((x, i) => (x + lo[i]) / 2), size, radius: more ? Math.hypot(...size) / 2 : Math.hypot(w, h) / 2 * k }; }
  // What the plane leaves of a part as a box: the points on the side that stays, for a part that is cut through.
  left(m, i, t, sg){
    const q = m.parts[i], j = i * 3, d = this.d, lo = [0, 1, 2].map(k => m.ce[j+k] + m.off[j+k] - q.sz[k] / 2), hi = lo.map((v, k) => v + q.sz[k]); if(m.whole && m.whole[i]) return [lo, hi]; if(sg > 0 ? lo[t] > d : hi[t] < d) return null; if(sg > 0 ? hi[t] <= d : lo[t] >= d) return [lo, hi];
    const l = m.layers[m.def.packs ? q.k || 0 : q.L], n = l && l.g ? (l.row ||= new Map(l.ids.map((v, k) => [v, k]))).get(i) : undefined; if(n === undefined) return [lo, hi]; const { pos, index } = l.g, { at, box, runs } = boxes(l, n), a = l.ranges[n*4], z = a + l.ranges[n*4+1], A = [1e30, 1e30, 1e30], B = [-1e30, -1e30, -1e30], o = [m.off[j], m.off[j+1], m.off[j+2]], dd = d - o[t];
    for(let r = at[n]; r < at[n+1]; r++){ const x = r * 6, u = box[x+t], w = box[x+3+t]; if(sg > 0 ? u > dd : w < dd) continue; if(sg > 0 ? w <= dd : u >= dd){ for(let k = 0; k < 3; k++){ if(box[x+k] < A[k]) A[k] = box[x+k]; if(box[x+3+k] > B[k]) B[k] = box[x+3+k]; } continue; }
      for(let e = a + (r - at[n]) * runs, f = Math.min(z, e + runs); e < f; e++){ const p = index[e] * 3; if(sg > 0 ? pos[p+t] > dd : pos[p+t] < dd) continue; for(let k = 0; k < 3; k++){ const v = pos[p+k]; if(v < A[k]) A[k] = v; if(v > B[k]) B[k] = v; } } }
    return A[0] > B[0] ? null : [A.map((v, k) => v + o[k]), B.map((v, k) => v + o[k])];
  }
  wider(m, f, p){
    const g = [1e30, 1e30, -1e30, -1e30], sg = this.flip ? -1 : 1, e = v => v[0] ? 0 : v[1] ? 1 : 2, iu = e(p.u), iv = e(p.v), it = e(p.n), su = p.u[iu], sv = p.v[iv]; this.deep = 0; for(const i of m.shown()){ const r = this.left(m, i, it, sg); if(!r) continue; const [lo, hi] = r, u0 = su > 0 ? lo[iu] : -hi[iu], u1 = su > 0 ? hi[iu] : -lo[iu], v0 = sv > 0 ? lo[iv] : -hi[iv], v1 = sv > 0 ? hi[iv] : -lo[iv]; this.deep = Math.max(this.deep, sg > 0 ? this.d - lo[it] : hi[it] - this.d); if(u0 < g[0]) g[0] = u0; if(v0 < g[1]) g[1] = v0; if(u1 > g[2]) g[2] = u1; if(v1 > g[3]) g[3] = v1; }
    if(g[2] < g[0]) return f; const G = [Math.min(f[0], g[0]), Math.min(f[1], g[1]), Math.max(f[2], g[2]), Math.max(f[3], g[3])], at = t => f.map((v, k) => v + (G[k] - v) * t), big = q => Math.max((q[2] - q[0]) / (f[2] - f[0] + 1e-30 + .4 * (f[3] - f[1])), (q[3] - q[1]) / (f[3] - f[1] + 1e-30 + .4 * (f[2] - f[0]))); let lo = 0, hi = 1; if(big(G) <= 1.05) return G; for(let k = 0; k < 20; k++){ const t = (lo + hi) / 2; if(big(at(t)) <= 1.05) lo = t; else hi = t; } return at(lo);
  }
  set(o){ Object.assign(this, o); this.apply(); }
  // The cut as a picture of its own beside a body that stays whole (剖切 of the body): the parts are sliced where they rest, whatever the body shows, and nothing is cut away.
  // alone({ name, d, skip: ids of layers, bare: words in the names of parts that are left out, pick: parts in the accent }), alone(null). Paint it with draw(g, W, H, x0, y0, s, true, null, k)
  alone(o){
    if(!o){ if(!this.own) return; this.own = null; this.stage.model && this.set({ on: false }); return; } const m = this.stage.model; if(!this.own || this.own.from !== m){ const L = m.def.layers, P = m.parts, no = o.skip || [], C = m.def.concepts; this.own = Object.assign(Object.create(m), { from: m, al: Float32Array.from(P, p => no.includes(L[p.L].id) || o.bare && L[p.L].id === 'skin' && o.bare.test(C[p.c][2]) ? 0 : 1), hi: new Uint8Array(m.N), off: new Float32Array(m.N * 3), S: null, pose: null, fade: null, whole: null, customColor: null, sliced: null, tint: 0 }); this.kinds = null; this.lookOf = this.ring = null; this.list = []; }
    Object.assign(this, { on: true, name: o.name, d: o.d, flip: false }); this.stage.U.uClipN.value = 0; this.quad.visible = false; clearTimeout(this.rest); this.stale = true;
  }
  mine(list){ if(!this.own) return; const h = this.own.hi; h.fill(0); for(const i of list || []) h[i] = 2; }   // the parts that lie in the accent colour
  get who(){ return this.own || this.stage.model; }
  apply(){
    const st = this.stage, U = st.U; if(this.own){ this.stale = true; this.again && this.again(); return; } clearTimeout(this.rest);
    if(!this.on){ U.uClipN.value = 0; this.quad.visible = false; this.list = []; this.stale = this.worn = false; this.job = null; if(st.model) st.model.sliced = null; this.rest = setTimeout(() => this.clear(), 4000); st.invalidate(); return; }
    const b = this.basis(); U.uClip.value[0].set(b.n[0], b.n[1], b.n[2], b.d); U.uClipN.value = 1; this.stale = true; st.invalidate();
  }
  clear(){ this.cv.width = this.cv.height = 16; this.tex.dispose(); this.card && this.card.bare(); this.slab && this.slab.bare(); this.idTex && this.idTex.dispose(); this.idTex = this.idStamp = this.shellOf = this.lookOf = this.ring = null; }   // no cut any more: the pictures are not kept
  get cuts(){ if(this.stale) this.slice(); return this.list; }
  slice(){
    this.stale = false; const m = this.who; if(!m || !this.on) return; m.field = this.own ? null : this.field(m); const b = this.basis(), e = this.own ? 0 : this.lift(), L = slicePlane(m, PLANES[this.name].n, this.d + e, b.u, b.v); if(m.def.level) for(const c of L) c.tidy || tidy(c, m.def.level === 'molecule');
    const o = this.list; if(L.length === o.length && L.every((c, i) => c === o[i])) return; this.list = L; this.worn = true; this.newAt = performance.now(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for(const c of L){ x0 = Math.min(x0, c.box[0]); y0 = Math.min(y0, c.box[1]); x1 = Math.max(x1, c.box[2]); y1 = Math.max(y1, c.box[3]); } this.full = [x0, y0, x1, y1];
  }
  // breath and heartbeat, which bend the whole space of the body, as they are for this picture
  field(m){ if(m.def.id !== 'body' || !this.stage.play) return null; const { uBreath, uBeat, uHeartC, uHeartA } = this.stage.U, a = uBreath.value.y > 0 ? uBreath.value.x : 0, on = uBeat.value.w > 0, v = on ? uBeat.value.x : 0, t = on ? uBeat.value.y : 0; return a || v || t ? { a, v, t, c: uHeartC.value.toArray(), x: uHeartA.value.toArray(), key: [a, v, t] } : null; }
  lift(){ return (this.flip ? 1 : -1) * this.stage.model.unitScale() * 2e-5; }   // the face lies a hair in front of the plane
  // Right before a picture: cuts and paints the face again if the plane, the parts or their colours have changed. On a slow machine a face
  // that only follows an animation is cut less often than pictures are drawn.
  follow(q = 1){
    const m = this.stage.model; this.q = q; if(this.beside) this.beside(q); if(!this.on || !m || this.own) return; this.stage.camera.updateMatrixWorld(); const now = performance.now(), move = !!(m.moving || this.stage.play);
    if((move || this.moved) && !this.stale && (!move || now - (this.cutAt || 0) > (this.ms || 0) * 2.5)) this.stale = true; this.moved = move;
    if(this.stale){ this.cutAt = now; this.slice(); this.cutMs = performance.now() - now; } if(!this.list.length){ this.quad.visible = false; return; } if(this.mark(m) !== this.marked || this.short()) this.worn = true; if(this.worn) this.live();
  }
  // does the face end, or get blurred, within the picture as the camera stands now?
  short(){ const b = this.basis(), p = this.box, f = this.full, v = this.viewBox(b, 1), n = v ? [Math.max(f[0], v[0]), Math.max(f[1], v[1]), Math.min(f[2], v[2]), Math.min(f[3], v[3])] : f; return !!p && n[2] > n[0] && n[3] > n[1] && (Math.max(p[0] - n[0], p[1] - n[1], n[2] - p[2], n[3] - p[3]) > Math.max(n[2] - n[0], n[3] - n[1]) * .01 || this.dens < this.need(b, n) * .45); }
  // texels per unit of length in the middle of a box on the plane: half as many again as the screen has pixels there, as far as there is room.
  // While the camera flies, the place where it will come to rest counts: one picture serves for the whole flight.
  need(b, q, most = true){ const st = this.stage, c = st.camera, n = PLANES[this.name].n, a = (q[0] + q[2]) / 2, e = (q[1] + q[3]) / 2, w = q[2] - q[0], h = q[3] - q[1], far = P => Math.hypot(...[0, 1, 2].map(k => b.u[k] * a + b.v[k] * e + n[k] * this.d - P.getComponent(k))), y = st.fly, D = y ? Math.min(far(c.position), far(new THREE.Vector3().setFromSphericalCoords(y.s1.radius, y.s1.phi, y.s1.theta).add(y.T1))) : far(c.position); const see = st.fullH / (2 * Math.tan(c.fov * Math.PI / 360) * D); return most ? Math.min(2048 / Math.max(w, h), Math.sqrt(Math.min(2.4e6, 1.4 * st.fullW * st.fullH) / (w * h)), 1.5 * see) * (this.q || 1) : see; }
  mark(m){ let h = m.customColor ? m.tint | 0 : -1; for(const c of this.list) if(m.hi[c.part] & 2) h = h * 31 + c.part + 1 | 0; return h; }   // colours and chosen parts, as one number

  // the part of the face that is in view, with a margin; nothing else needs pixels
  region(b){
    let [x0, y0, x1, y1] = this.full; const v = this.viewBox(b, 1.25); if(v){ x0 = Math.max(x0, v[0]); y0 = Math.max(y0, v[1]); x1 = Math.min(x1, v[2]); y1 = Math.min(y1, v[3]); if(x1 <= x0 || y1 <= y0) return null; } const pad = Math.max(x1 - x0, y1 - y0) * .004; return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
  }
  lay(b, box){ const P = this.geo.attributes.position, d = this.d + this.lift(), n = PLANES[this.name].n, [x0, y0, x1, y1] = box; [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([a, c], i) => P.setXYZ(i, b.u[0] * a + b.v[0] * c + n[0] * d, b.u[1] * a + b.v[1] * c + n[1] * d, b.u[2] * a + b.v[2] * c + n[2] * d)); P.needsUpdate = true; this.box = box; this.quad.visible = true; }
  // the painter for what moves: about as many pixels as the face has on the screen
  live(){
    const st = this.stage, m = st.model, t0 = performance.now(), b = this.basis(), q = this.region(b); this.job = null; this.worn = false; this.marked = this.mark(m); if(!q){ this.quad.visible = false; this.worn = true; return; }
    const w = q[2] - q[0], h = q[3] - q[1], s = this.need(b, q), W = Math.max(8, Math.round(w * s)), H = Math.max(8, Math.round(h * s));
    this.card ||= new Face(st.renderer, makeGrains()); const R = this.looks(), whole = m.def.id === 'body', bed = whole ? this.inside(W, H, q[0], q[1], W / w, true) : null; let t = null; if(this.card.ok) { const z = this.still(b, q); t = this.card.paint(this.shapes(R), q, W, H, bed && { a: bed.a, w: bed.w, h: bed.h, scale: 1e3 * m.unit / GRAIN_MM.fat }, false, z < s ? 1 / z : 0); }
    const U = this.mat.uniforms; if(t){ const x = this.ext ||= new THREE.ExternalTexture(); x.sourceTexture = t; U.uMap.value = x; U.uPart.value.set(W / this.card.w, H / this.card.h); this.dens = s; this.fine = false; this.lay(b, q); } else this.finish(this.begin(1300));
    const ms = performance.now() - t0 + (this.cutMs || 0); this.ms = this.ms ? this.ms * .8 + ms * .2 : ms; this.cutMs = 0;
  }
  // At rest the cut face gets the full sharpness of the screen, and is painted again when the reader has moved on to another
  // part of it.
  // texels per unit of length of the picture at rest: 1300 on the longer side if the screen shows no more, else twice that
  still(b, q){ const st = this.stage, e = Math.max(q[2] - q[0], q[3] - q[1]), v = this.viewBox(b, 1.02), want = Math.min(2600, 1.25 * Math.max(st.fullW, st.fullH)); return (1300 / e * (v ? Math.max(v[2] - v[0], v[3] - v[1]) : e) > want * .62 && 1300 / e > .9 * this.need(b, q, false) ? 1300 : want) / e; }
  refine(){
    if(!this.on || this.own || !this.stage.model || this.worn || !this.cuts.length || this.job) return; const st = this.stage, b = this.basis(), v = this.viewBox(b, 1.02), f = this.full, p = this.box; if(!f || !p || st.play && performance.now() - this.newAt < 400) return; const n = v ? [Math.max(f[0], v[0]), Math.max(f[1], v[1]), Math.min(f[2], v[2]), Math.min(f[3], v[3])] : f; if(n[2] <= n[0] || n[3] <= n[1]) return;
    const e = Math.max(n[2] - n[0], n[3] - n[1]), out = Math.max(p[0] - n[0], p[1] - n[1], n[2] - p[2], n[3] - p[3]) > e * .01, want = Math.min(2600, 1.25 * Math.max(st.fullW, st.fullH)), has = this.dens * (v ? Math.max(v[2] - v[0], v[3] - v[1]) : e); const q = this.region(b), k = q ? Math.max(q[2] - q[0], q[3] - q[1]) : 0; if(!q || this.fine && !out && has > want * .62 && this.dens > Math.min(want / k * .98, .9 * this.need(b, q, false))) return;
    const J = this.begin(this.fine ? want : this.still(b, q) * k); if(!J) return; const go = () => requestAnimationFrame(() => { if(this.job !== J) return; if(this.stale || this.worn) return go(); const t = performance.now(); while(performance.now() - t < 5) if(J.steps.next().done){ this.finish(J); st.invalidate(); return; } go(); }); go();
  }
  // the painter for what rests: begins a picture of the face; its steps are the parts, one after the other
  begin(res){
    const b = this.basis(), q = this.region(b); if(!q) return null; const s = res / Math.max(q[2] - q[0], q[3] - q[1]), W = Math.max(8, Math.round((q[2] - q[0]) * s)), H = Math.max(8, Math.round((q[3] - q[1]) * s)); let fresh = false;
    if(this.cv.width !== W || this.cv.height !== H){ this.cv.width = W; this.cv.height = H; fresh = true; } return this.job = { b, q, s, fresh, steps: this.strokes(this.g, W, H, q[0], q[1], s) };
  }
  finish(J){ if(!J) return; while(!J.steps.next().done); if(J.fresh) this.tex.dispose(); this.job = null; this.dens = J.s; this.fine = true; this.tex.needsUpdate = true; const U = this.mat.uniforms; U.uMap.value = this.tex; U.uPart.value.set(1, 1); this.lay(J.b, J.q); }
  viewBox(b, k = 1.05){
    const st = this.stage, c = st.camera, n = PLANES[this.name].n, ray = new THREE.Vector3(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for(const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]){ ray.set(sx * k, sy * k, .5).unproject(c).sub(c.position); const dn = ray.x * n[0] + ray.y * n[1] + ray.z * n[2], t = (this.d - (c.position.x * n[0] + c.position.y * n[1] + c.position.z * n[2])) / dn; if(!(t > 0) || !isFinite(t)) return null;
      const p = ray.multiplyScalar(t).add(c.position), a = p.x * b.u[0] + p.y * b.u[1] + p.z * b.u[2], e = p.x * b.v[0] + p.y * b.v[1] + p.z * b.v[2]; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, e); y1 = Math.max(y1, e); }
    return [x0, y0, x1, y1];
  }
  // What a part is made of decides how it is painted; this does not change, so it is looked up once.
  kind(m, i){
    const K = m.kinds ||= []; if(K[i]) return K[i]; const T = m.tissue || looksOf(m.def), p = m.parts[i], a = T[p.t[0]], b = T[p.t[1]], tn = a.name, id = m.def.layers[p.L].id, whole = m.def.id === 'body', C = m.def.concepts && m.def.concepts[p.c] || [];
    return K[i] = { a, b, tn, rank: id === 'skin' ? 0 : id === 'fascia' ? 2 : 1, inner: b !== a && INNER.test(b.name) ? b : null, coat: b !== a && COAT.test(b.name), cut: CUT[tn], clear: p.op > 0 && p.op < .995, bag: BAG.has(tn), skin: whole && id === 'skin' && !/hair|nail/i.test(C[2]), blood: whole && tn === 'heart' ? /right (ventricle|atrium)/i.test(C[0]) ? '#2f3f7e' : '#8f1418' : null, hollow: whole && HOLLOW[tn] || null };
  }
  sorted(m){ return [...this.cuts].sort((a, b) => this.kind(m, a.part).rank - this.kind(m, b.part).rank || (b.over || b.area) - (a.over || a.area)); }
  // How every part on the plane is painted, lowest first. Both painters work from this list.
  looks(){
    const C = this.cuts, m = this.who, mark = this.mark(m); if(this.lookOf && this.lookOf.cuts === C && this.lookOf.mark === mark) return this.lookOf.R; const whole = m.def.id === 'body', mm = m.unitScale() / 900, gm = 1e-3 / m.unit, shell = whole ? null : this.shell(m, mm);
    const R = this.sorted(m).map(c => {
      const k = this.kind(m, c.part), p = m.parts[c.part], tn = k.tn, own = p.col || (m.customColor && m.customColor(c.part)), inner = own ? null : k.inner, cut = k.cut, hex = own || k.a.cut || (inner ? inner.hex : cut ? cut[0] : k.a.hex), wide = c.area > 9 * mm * mm; let per = 0; if(k.bag || k.hollow && wide) for(const q of c.loops) for(let i = 2; i < q.length; i += 2) per += Math.sqrt((q[i] - q[i-2]) ** 2 + (q[i+1] - q[i-1]) ** 2);
      return { c, k, hex, bag: k.bag && c.area > per * 1.1 * mm,   // a closed bag, not a thick layer
        alpha: k.clear ? Math.min(.45, p.op) : 1, two: !!(c.mix && !own && !inner && !k.coat && !k.a.cut), grain: cut && cut[1] && m.unit === 1 && !m.customColor ? cut[1] : null, size: cut && cut[1] ? GRAIN_MM[cut[1]] * (whole ? gm : gm * .35) : 0,
        lw: tn === 'skin' ? 2.0 * mm : tn === 'bone' ? 1.5 * mm : Math.min(.5 * mm, Math.sqrt(c.area) * .05), line: tn === 'skin' ? k.a.hex : tn === 'bone' ? '#f3ead3' : k.clear ? hex : inner ? k.a.hex : 'rgba(40,14,12,.42)', thin: k.clear ? .85 : 1, pen: shell && shell.get(c) || null,
        lumen: k.hollow && wide ? k.hollow[1] : null, wall: k.hollow ? Math.min(k.hollow[0] * mm, c.area / Math.max(per, 1e-9) * .9) : 0, sheet: (tn === 'skin' ? 2 : .9) * mm, hi: !!(m.hi[c.part] & 2) };
    }); this.lookOf = { cuts: C, mark, R }; return R;
  }
  // the same list for the graphics card
  shapes(R){
    if(R.shapes) return R.shapes; const m = this.who, mm = m.unitScale() / 900, L = R.shapes = [];
    for(const r of R){
      const { c, k } = r, box = c.box, edge = k.a.hex; if(r.bag){ L.push({ box, open: c.loops, shut: true, line: edge, wide: .4 * mm }); if(r.hi) L.push({ box, loops: c.loops, fill: '#000000', alpha: 0, hi: true }); }
      else if(c.room){   // a chamber of the heart: the first of them brings the muscle of all
        if(c.bed) L.push({ box, loops: c.bed, fill: r.hex, grain: r.grain, scale: r.grain ? 1 / r.size : 0, line: r.line, wide: c.edge ? r.lw : 0, pen: c.edge && [ringed(c.edge)] }); L.push({ box, loops: c.room, fill: k.blood, line: r.line, wide: r.lw }); if(r.hi) L.push({ box, loops: c.loops, fill: '#000000', alpha: 0, hi: true }); }
      else if(c.loops.length){
        if(k.blood) for(const q of c.loops) L.push({ box, loops: [q], fill: k.blood });
        const s = r.lumen ? { box, loops: c.loops, fill: r.lumen, line: r.wall > 0 ? r.hex : null, wide: r.wall, hi: r.hi } : { box, loops: c.loops, fill: r.hex, alpha: r.alpha, grain: r.grain, scale: r.grain ? 1 / r.size : 0, line: r.line, wide: r.lw, thin: r.thin, pen: r.pen, hi: r.hi };
        if(r.two && !r.lumen) for(const x of this.bodies(c)){ const ca = k.la ||= hex2lin(k.a.hex), cb = k.lb ||= hex2lin(k.b.hex), p = x.bands; if(typeof p !== 'number') x.row ||= ramp(p.stops.map(([t, v]) => [t, css(ca, cb, v)])); L.push({ ...s, box: x.box, loops: x.all, fill: typeof p === 'number' ? css(ca, cb, p) : '#000000', ramp: typeof p === 'number' ? null : { row: x.row, dx: p.dx, dy: p.dy, s0: p.s0, s1: p.s1 } }); }
        else L.push(s);
      }
      if(c.open.length) L.push({ box, open: c.open, line: edge, wide: r.sheet / 2 }); if(r.hi) L.push({ box, open: c.loops, shut: true, line: '#1d5bff', wide: .6 * mm });
    }
    return L;
  }
  // also used for the flat plate, which has a canvas of its own; it follows every step of the plane, so the graphics card paints it, if it can
  draw(g, W, H, x0, y0, s, flat, only, k){ if(!(flat && !only && this.flat(g, W, H, x0, y0, s, k))) for(const _ of this.strokes(g, W, H, x0, y0, s, only)); }
  // k: samples across a pixel on top of the four that the card takes by itself
  flat(g, W, H, x0, y0, s, k = W * H < 4e5 ? 2 : 1){
    if(!this.cuts.length || !(W > 0 && H > 0)) return false; const S = this.slab ||= new Slab(makeGrains()); if(!S.ok) return false; const m = this.who, bed = m.def.id === 'body' ? this.inside(W, H, x0, y0, s, true) : null; return S.paint(g, this.shapes(this.looks()), [x0, y0, x0 + W / s, y0 + H / s], W, H, k, bed && { a: bed.a, w: bed.w, h: bed.h, scale: 1e3 * m.unit / GRAIN_MM.fat });
  }
  *strokes(g, W, H, x0, y0, s, only){
    const m = this.who, G = makeGrains(), mm = m.unitScale() / 900, R = this.looks(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    // canvas row 0 is v = max both for the texture (flipY) and for the plate
    g.setTransform(s, 0, 0, -s, -x0 * s, H + y0 * s); g.lineJoin = 'round'; if(m.def.id === 'body' && !only){ this.bed(g, W, H, x0, y0, s, G, 1e-3 / m.unit); yield; }
    for(const r of R){
      const { c, k, hex } = r; if(only && !only(c.part)) continue; const path = new Path2D(); for(const q of c.loops) trace(path, q);
      if(r.bag){ g.lineWidth = .8 * mm; g.strokeStyle = k.a.hex; g.stroke(path); }
      else if(c.room){
        const fill = (Q, col, grain, pen) => { const p = new Path2D(); for(const q of Q) trace(p, q); g.fillStyle = col; g.fill(p, 'nonzero'); if(grain){ const pt = g.createPattern(G[grain], 'repeat'), z = r.size / 160; pt.setTransform(new DOMMatrix([z, 0, 0, -z, 0, 0])); g.fillStyle = pt; g.fill(p, 'nonzero'); } if(!pen) return; const l = new Path2D(); for(const q of pen) trace(l, q); g.save(); g.clip(p, 'nonzero'); g.lineWidth = r.lw * 2; g.strokeStyle = r.line; g.stroke(l); g.restore(); };
        if(c.bed) fill(c.bed, hex, r.grain, c.edge && [c.edge]); fill(c.room, k.blood, null, c.room); }
      else if(c.loops.length){
        if(k.blood){ g.fillStyle = k.blood; for(const q of c.loops){ g.beginPath(); pull(g, q); g.fill(); } }
        g.globalAlpha = r.alpha; if(r.two) this.painted(g, c, hex2lin(k.a.hex), hex2lin(k.b.hex)); else { g.fillStyle = hex; g.fill(path, 'nonzero'); } g.globalAlpha = 1;
        if(r.grain){ const pt = g.createPattern(G[r.grain], 'repeat'), z = r.size / 160; pt.setTransform(new DOMMatrix([z, 0, 0, -z, 0, 0])); g.fillStyle = pt; g.fill(path, 'nonzero'); }
        let pen = path; if(r.pen){ pen = new Path2D(); for(const q of r.pen) pull(pen, q); } g.save(); g.clip(path, 'nonzero'); g.lineWidth = r.lw * 2; g.strokeStyle = r.line; g.globalAlpha = r.thin; g.stroke(pen); g.globalAlpha = 1; g.restore();
        if(r.lumen){ g.fillStyle = r.lumen; g.fill(path, 'nonzero'); g.save(); g.clip(path, 'nonzero'); g.lineWidth = r.wall * 2; g.strokeStyle = hex; if(r.wall > 0) g.stroke(path); g.restore(); }
      }
      if(c.open.length){ const op = new Path2D(); for(const q of c.open) pull(op, q); g.lineWidth = r.sheet; g.strokeStyle = k.a.hex; g.stroke(op); }
      if(r.hi){ g.fillStyle = 'rgba(29,91,255,.3)'; g.fill(path, 'nonzero'); g.lineWidth = 1.2 * mm; g.strokeStyle = '#1d5bff'; g.stroke(path); }
      yield;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  // A bone that a scene keeps in several pieces (body, arch and processes of a vertebra) is one bone: its hard shell runs around the
  // outside and not along the places where the pieces meet. Gives those bones the lines that are left of their outlines.
  shell(m, mm){
    if(this.shellOf && this.shellOf.cuts === this.cuts) return this.shellOf.map; const L = this.cuts.filter(c => c.loops.length && this.kind(m, c.part).tn === 'bone'), map = new Map(), e = .7 * mm; this.shellOf = { cuts: this.cuts, map }; if(L.length < 2) return map;
    // only where the box of another piece is within reach can one be met
    const next = L.map(c => L.filter(o => o !== c && o.box[0] - e <= c.box[2] && o.box[2] + e >= c.box[0] && o.box[1] - e <= c.box[3] && o.box[3] + e >= c.box[1]).map(o => o.box)), by = (B, x, y) => { for(const b of B) if(x > b[0] - e && x < b[2] + e && y > b[1] - e && y < b[3] + e) return true; return false; };
    const steps = (q, f) => { for(let i = 0; i < q.length; i += 2){ const j = (i + 2) % q.length, dx = q[j] - q[i], dy = q[j+1] - q[i+1], n = Math.min(4000, Math.max(1, Math.ceil(Math.hypot(dx, dy) / e))); for(let k = 0; k < n; k++) f(q[i] + dx * (k + .5) / n, q[i+1] + dy * (k + .5) / n, q[i] + dx * k / n, q[i+1] + dy * k / n, q[i] + dx * (k + 1) / n, q[i+1] + dy * (k + 1) / n); } };
    const S = []; L.forEach((c, k) => { if(next[k].length) for(const q of c.loops) steps(q, (x, y) => { if(by(next[k], x, y)) S.push(x, y, k); }); }); if(!S.length) return map; let z = 64; while(z < S.length) z <<= 1; const T = new Int32Array(z).fill(-1), N = new Int32Array(S.length / 3), cell = v => Math.floor(v / e), slot = (a, b) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) & (z - 1); for(let i = 0; i < N.length; i++){ const h = slot(cell(S[i*3]), cell(S[i*3+1])); N[i] = T[h]; T[h] = i; }
    const meets = (x, y, k) => { const a = cell(x), b = cell(y); for(let i = -1; i <= 1; i++) for(let j = -1; j <= 1; j++) for(let o = T[slot(a + i, b + j)]; o >= 0; o = N[o]) if(S[o*3+2] !== k && Math.hypot(S[o*3] - x, S[o*3+1] - y) < e) return true; return false; };
    L.forEach((c, k) => { if(!next[k].length) return; const lines = []; let less = false; for(const q of c.loops){ let on = null; steps(q, (x, y, ax, ay, bx, by2) => { if(by(next[k], x, y) && meets(x, y, k)){ on = null; less = true; return; } if(!on) lines.push(on = [ax, ay]); on.push(bx, by2); }); } if(less) map.set(c, lines); });
    return map;
  }
  // every body of a part in two colours by itself, together with the holes in it
  bodies(c){
    if(c.bodies) return c.bodies; const L = c.loops.map((q, i) => ({ q, mix: c.mix[i], a: area(q), all: [q] })), big = L.reduce((s, x) => Math.abs(x.a) > Math.abs(s) ? x.a : s, 0), solid = L.filter(x => x.a * big > 0), holes = L.filter(x => x.a * big < 0);
    for(const h of holes){ let best = null; for(const s of solid) if(Math.abs(s.a) > Math.abs(h.a) && (!best || Math.abs(s.a) < Math.abs(best.a)) && turns([s.q], h.q[0], h.q[1])) best = s; best && best.all.push(h.q); }
    for(const s of solid){ s.bands = bands(s.q, s.mix); s.box = around(s.q); } return c.bodies = solid;
  }
  painted(g, c, a, b){
    for(const s of this.bodies(c)){ const p = new Path2D(), k = s.bands; for(const q of s.all) trace(p, q); if(typeof k === 'number') g.fillStyle = css(a, b, k); else { const e = g.createLinearGradient(k.x0, k.y0, k.x1, k.y1); for(const [t, v] of k.stops) e.addColorStop(t, css(a, b, v)); g.fillStyle = e; } g.fill(p, 'nonzero'); }
  }
  // Fat and loose tissue fill every gap under the skin. The skin is a set of open sheets, so the inside is found by flooding a
  // small picture from its border: what the flood cannot reach lies within the body. Gives 255 for every point outside.
  // Where the picture ends in the midst of the body, its border is no way in: which of it lies outside is then read from a small picture of the whole face.
  inside(W, H, x0, y0, s, quick){
    const m = this.who, list = this.cuts.filter(c => this.kind(m, c.part).skin); if(!list.length) return null;
    const k = Math.min(1, 460 / Math.max(W, H)), w = Math.ceil(W * k) + 4, h = Math.ceil(H * k) + 4, z = s * k, lw = Math.max(2.6, .0055 * z), n = w * h, room = this.room && this.room.length >= n * 3 ? this.room : this.room = new Uint8Array(n * 3); let wall = room.subarray(0, n), out = room.subarray(n, n * 2), im = null; room.fill(0, 0, n * 2); const px = 2 - x0 * z, py = h - 2 + y0 * z;
    if(quick) this.fence(list, wall, w, h, px, py, z, lw);   // the same lines without the canvas, which would have to be waited for
    else {
      const c = this.bc ||= document.createElement('canvas'); if(c.width !== w || c.height !== h){ c.width = w; c.height = h; } const q = this.bg ||= c.getContext('2d', { willReadFrequently: true });
      q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, w, h); q.setTransform(z, 0, 0, -z, -x0 * z + 2, h + y0 * z - 2); q.lineWidth = lw / z; q.lineCap = q.lineJoin = 'round'; q.strokeStyle = '#000'; q.beginPath(); for(const e of list) for(const L of [...e.loops, ...e.open]) pull(q, L); q.stroke(); q.setTransform(1, 0, 0, 1, 0, 0);
      im = q.getImageData(0, 0, w, h); const d = im.data; for(let i = 0; i < n; i++) if(d[i*4+3] >= 90) wall[i] = 1;
    }
    const f = this.full, st = this.st && this.st.length >= n ? this.st : this.st = new Int32Array(n), A = x0 <= f[0] && y0 <= f[1] && x0 + W / s >= f[2] && y0 + H / s >= f[3] ? null : this.around(list);
    this.flood(out, wall, w, h, st, A && (i => { const x = i % w, y = (i - x) / w, a = ((x + .5 - px) / z - A.x0) * A.z + 2 | 0, b = A.h - 2 - ((py - y - .5) / z - A.y0) * A.z | 0; return a < 0 || b < 0 || a >= A.w || b >= A.h || A.out[b * A.w + a]; }));
    let a = out, b = room.subarray(n * 2, n * 3); for(let r = 0; r < Math.round(lw / 2); r++){ b.set(a); for(let i = w; i < n - w; i++) if(!a[i] && (a[i-1] | a[i+1] | a[i-w] | a[i+w])) b[i] = 255; [a, b] = [b, a]; } return { a, w, h, im };
  }
  // the whole face, small and with a margin: 255 for every point outside of the skin
  around(list){
    if(this.ring && this.ring.cuts === this.cuts) return this.ring; const f = this.full, z = 640 / Math.max(f[2] - f[0], f[3] - f[1]), w = Math.ceil((f[2] - f[0]) * z) + 4, h = Math.ceil((f[3] - f[1]) * z) + 4, n = w * h, wall = new Uint8Array(n), out = new Uint8Array(n), st = new Int32Array(n); this.fence(list, wall, w, h, 2 - f[0] * z, h - 2 + f[1] * z, z, Math.max(2.6, .0055 * z)); this.flood(out, wall, w, h, st); return this.ring = { cuts: this.cuts, out, w, h, z, x0: f[0], y0: f[1] };
  }
  // marks every point nearer to the skin than half of lw; x to px + x z and y to py - y z
  fence(list, wall, w, h, px, py, z, lw){
    px -= .5; py -= .5;
    const R = lw / 2 + .15, R2 = R * R, seg = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, i0 = Math.max(0, Math.ceil(Math.min(ax, bx) - R)), i1 = Math.min(w - 1, Math.floor(Math.max(ax, bx) + R)), j0 = Math.max(0, Math.ceil(Math.min(ay, by) - R)), j1 = Math.min(h - 1, Math.floor(Math.max(ay, by) + R)); for(let j = j0; j <= j1; j++) for(let i = i0; i <= i1; i++){ let t = l > 0 ? ((i - ax) * dx + (j - ay) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = i - ax - dx * t, v = j - ay - dy * t; if(u * u + v * v <= R2) wall[j * w + i] = 1; } };
    for(const e of list) for(const S of [e.loops, e.open]) for(const q of S){ let ax = q[0] * z + px, ay = py - q[1] * z, o = 0; const last = q.length - 2; for(let i = 2; i <= last; i += 2){ const bx = q[i] * z + px, by = py - q[i+1] * z; if(i < last && (bx - ax) * (bx - ax) + (by - ay) * (by - ay) < .16) continue; seg(ax, ay, bx, by); ax = bx; ay = by; o = 1; } o || seg(ax, ay, ax, ay); }
  }
  // comes in from the whole border, except where that is said not to lie outside: from one corner alone it would be stopped where the skin touches the border
  flood(out, wall, w, h, st, open){
    const n = w * h; let sp = 0; const sow = i => { if(!wall[i] && !out[i] && (!open || open(i))){ out[i] = 255; st[sp++] = i; } }; for(let i = 0; i < w; i++){ sow(i); sow(n - 1 - i); } for(let i = 0; i < n; i += w){ sow(i); sow(i + w - 1); } while(sp){ const i = st[--sp], x = i % w; let a = i, b = i; const lo = i - x, hi = lo + w - 1; while(a > lo && !out[a-1] && !wall[a-1]) out[--a] = 255; while(b < hi && !out[b+1] && !wall[b+1]) out[++b] = 255; for(const o of [-w, w]){ if(o < 0 ? lo === 0 : hi === n - 1) continue; for(let j = a + o; j <= b + o; j++) if(!out[j] && !wall[j]){ out[j] = 255; st[sp++] = j; } } }
  }
  bed(g, W, H, x0, y0, s, G, gm){
    const I = this.inside(W, H, x0, y0, s); if(!I) return; const { a, w, h, im } = I, d = im.data, c = this.bc; for(let i = 0; i < a.length; i++){ const o = i * 4; d[o] = 244; d[o+1] = 236; d[o+2] = 222; d[o+3] = a[i] ? 0 : 255; } this.bg.putImageData(im, 0, 0);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, 2, 2, w - 4, h - 4, 0, 0, W, H); g.globalCompositeOperation = 'source-atop'; const pt = g.createPattern(G.fat, 'repeat'), kk = GRAIN_MM.fat * gm / 160 * s; pt.setTransform(new DOMMatrix([kk, 0, 0, kk, -x0 * s, H + y0 * s])); g.fillStyle = pt; g.fillRect(0, 0, W, H); g.restore();   // the grain lies on the plane, as that of the other tissues: it stays where it is when the painters change
  }
  // part numbers of the cut face as a picture, so hover, picking and labels know what lies on the plane
  ids(){
    if(!this.on || !this.quad.visible || !this.cuts.length) return null; if(this.idStamp === this.cuts && this.idBox.every((v, i) => v === this.box[i])) return this.idScene;
    const m = this.stage.model, P = m.parts, [x0, y0, x1, y1] = this.box, s = 900 / Math.max(x1 - x0, y1 - y0), W = Math.max(4, Math.ceil((x1 - x0) * s)), H = Math.max(4, Math.ceil((y1 - y0) * s)), out = new Uint8Array(W * H * 4), xs = [], rank = c => { const id = m.def.layers[P[c.part].L].id; return id === 'skin' ? 0 : id === 'fascia' ? 2 : 1; };
    for(const [c, loops] of this.cuts.flatMap(c => layers(c).map(([L, z]) => [c, L, z])).sort((a, b) => rank(a[0]) - rank(b[0]) || b[2] - a[2])){
      if(!loops.length || (P[c.part].op && P[c.part].op < .5) || ['fascia', 'pleura', 'capsule', 'dura'].includes(m.def.tissues[P[c.part].t[0]])) continue; const id = c.part + 1, lo = id & 255, hi = id >> 8, r0 = Math.max(0, Math.floor((c.box[1] - y0) * s)), r1 = Math.min(H - 1, Math.ceil((c.box[3] - y0) * s));
      for(let r = r0; r <= r1; r++){ const y = y0 + (r + .5) / s; xs.length = 0; for(const q of loops){ const n = q.length; for(let i = 0, j = n - 2; i < n; j = i, i += 2){ const ya = q[j+1], yb = q[i+1]; if((ya > y) !== (yb > y)) xs.push([q[j] + (y - ya) / (yb - ya) * (q[i] - q[j]), yb > ya ? 1 : -1]); } } xs.sort((a, b) => a[0] - b[0]);
        for(let k = 0, t = 0; k + 1 < xs.length; k++){ t += xs[k][1]; if(!t) continue; const a = Math.max(0, Math.round((xs[k][0] - x0) * s)), b = Math.min(W, Math.round((xs[k+1][0] - x0) * s)); for(let x = a; x < b; x++){ const o = (r * W + x) * 4; out[o] = lo; out[o+1] = hi; out[o+3] = 255; } } }
    }
    this.idTex && this.idTex.dispose(); const t = this.idTex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; this.mId.uniforms.uIds.value = t; this.idStamp = this.cuts; this.idBox = this.box; return this.idScene;
  }
  at(a, c){ let best = null, least = Infinity; for(const q of this.cuts){ if(a < q.box[0] || a > q.box[2] || c < q.box[1] || c > q.box[3]) continue; for(const [L, z] of layers(q)) if(z < least && turns(L, a, c)){ best = q; least = z; } } return best ? best.part : null; }
  // what the pointer meets on the cut face, if the face is in front of everything else there
  hit(x, y){
    if(!this.on || !this.quad.visible) return null; const st = this.stage, c = st.camera, n = PLANES[this.name].n, ray = new THREE.Vector3(x / st.cw * 2 - 1, 1 - y / st.ch * 2, .5).unproject(c).sub(c.position).normalize();
    const dn = ray.x * n[0] + ray.y * n[1] + ray.z * n[2], t = (this.d - (c.position.x * n[0] + c.position.y * n[1] + c.position.z * n[2])) / dn; if(!(t > 0)) return null; if((dn < 0) === this.flip) return null;
    const p = ray.multiplyScalar(t).add(c.position), b = this.basis(), part = this.at(p.x * b.u[0] + p.y * b.u[1] + p.z * b.u[2], p.x * b.v[0] + p.y * b.v[1] + p.z * b.v[2]); return part === null ? null : { part, point: p, dist: t };
  }
}

