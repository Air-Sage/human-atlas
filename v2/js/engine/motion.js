// Movement inside a scene: looping part motions and dots travelling along paths. Runs only while play is on.
import * as THREE from 'three';
import { LIGHT } from './shaders.js';

const TAU = Math.PI * 2, qAxis = (a, t, o) => { const l = Math.hypot(a[0], a[1], a[2]) || 1, s = Math.sin(t / 2) / l; o[0] = a[0] * s; o[1] = a[1] * s; o[2] = a[2] * s; o[3] = Math.cos(t / 2); return o; };
const turn = (v, q) => { const [a, b, c, w] = q, x = b * v[2] - c * v[1] + w * v[0], y = c * v[0] - a * v[2] + w * v[1], z = a * v[1] - b * v[0] + w * v[2]; return [v[0] + 2 * (b * z - c * y), v[1] + 2 * (c * x - a * z), v[2] + 2 * (a * y - b * x)]; };

const vert = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
in vec3 position; in vec3 normal; in vec3 aCol; in float aT; in vec3 aO; in float aS;
uniform mat4 viewMatrix, projectionMatrix; uniform sampler2D uPath; uniform float uN, uLen, uTime, uSpeed, uSize, uShape, uWob, uPxr, uMin;
out vec3 vN; out vec3 vW; out vec3 vC;
vec3 at(float s){ float x = clamp(s, 0., 1.) * (uN - 1.); int i = int(min(floor(x), uN - 2.)); return mix(texelFetch(uPath, ivec2(i, 0), 0).xyz, texelFetch(uPath, ivec2(i + 1, 0), 0).xyz, x - float(i)); }
void main(){
  float s = fract(aT + uTime * uSpeed / uLen); vec3 c = at(s), T = normalize(at(min(s + .004, 1.)) - at(max(s - .004, 0.)) + 1e-9);
  vec3 A = normalize(cross(T, abs(T.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), B = cross(T, A);
  float g = smoothstep(0., .03, s) * (1. - smoothstep(.97, 1., s)); vec3 p = position, n = normal; float w = uTime * 1.7 + aT * 60.;
  if(uShape > .5){ float a = w * uWob, ca = cos(a), sa = sin(a); p = vec3(p.x, p.y * ca - p.z * sa, p.y * sa + p.z * ca); n = vec3(n.x, n.y * ca - n.z * sa, n.y * sa + n.z * ca); }
  vec3 e = c + A * aO.x + B * aO.y; float far = max(-(viewMatrix * vec4(e, 1.)).z, 1e-9);   // a dot never gets too small to be seen
  p *= uSize * aS * g * clamp(uMin * far / (uSize * uPxr), 1., 6.); vec3 q = e + A * p.x + B * p.y + T * p.z; vN = A * n.x + B * n.y + T * n.z; vW = q; vC = aCol;
  gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.);
}`;
const frag = /* glsl */`
precision highp float; precision highp int; in vec3 vN; in vec3 vW; in vec3 vC; uniform vec3 uCol, cameraPosition; uniform float uGlowOn; ${LIGHT} uniform vec4 uClip[3]; uniform int uClipN; out vec4 o;
void main(){ for(int i = 0; i < 3; i++){ if(i >= uClipN) break; if(dot(vW, uClip[i].xyz) > uClip[i].w) discard; }
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if(dot(N, V) < 0.) N = -N; vec3 k = uCol * vC, c = lit(k, N, V, 1., .3, .75, .55); if(uGlowOn > .5) c = k * (.55 + .6 * abs(dot(N, V))) + c * .5; o = vec4(c, 1.); }`;

// a soft light around the dots, drawn into the glow layer: it faces the viewer and disappears behind whatever hides the dot
const haloVert = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
in vec2 aQ; in float aT; in vec3 aO; in float aS; uniform mat4 viewMatrix, projectionMatrix; uniform sampler2D uPath; uniform float uN, uLen, uTime, uSpeed, uSize, uPxr, uMin;
out vec2 vU; flat out vec3 vP; flat out vec3 vK;
vec3 at(float s){ float x = clamp(s, 0., 1.) * (uN - 1.); int i = int(min(floor(x), uN - 2.)); return mix(texelFetch(uPath, ivec2(i, 0), 0).xyz, texelFetch(uPath, ivec2(i + 1, 0), 0).xyz, x - float(i)); }
void main(){
  float s = fract(aT + uTime * uSpeed / uLen); vec3 c = at(s), T = normalize(at(min(s + .004, 1.)) - at(max(s - .004, 0.)) + 1e-9), A = normalize(cross(T, abs(T.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), B = cross(T, A);
  float g = smoothstep(0., .03, s) * (1. - smoothstep(.97, 1., s)); vP = c + A * aO.x + B * aO.y; vec4 e = viewMatrix * vec4(vP, 1.); float d = max(-e.z, 1e-9), k = uMin * d / (uSize * uPxr), r = uSize * aS * g * clamp(k, 1., 6.), px = r * uPxr / d;
  float R = r * (2.4 + 1.6 * (1. - smoothstep(3., 12., px))); vU = aQ; vK = vec3(d, r, smoothstep(1., 1.6, k)); e.xy += aQ * R; gl_Position = projectionMatrix * e;
}`;
const haloFrag = /* glsl */`
precision highp float; precision highp int; in vec2 vU; flat in vec3 vP; flat in vec3 vK; uniform highp sampler2D uDepth; uniform vec2 uRes, uZ; uniform vec3 uCol; uniform float uGlowOn; uniform vec4 uClip[3]; uniform int uClipN; out vec4 o;
void main(){ for(int i = 0; i < 3; i++){ if(i >= uClipN) break; if(dot(vP, uClip[i].xyz) > uClip[i].w) discard; }
  float r = length(vU); if(r > 1.) discard; float z = texture(uDepth, gl_FragCoord.xy * 2. / uRes).r, far = uZ.x * uZ.y / (uZ.y - z * (uZ.y - uZ.x));
  float a = pow(1. - r, 2.2) * .85 * max(uGlowOn, .6 * vK.z) * smoothstep(-3. * vK.y, -1.4 * vK.y, far - vK.x); o = vec4(uCol * a, a); }`;

export class Motion {
  constructor(stage, m){ this.stage = stage; this.m = m; this.on = false; this.still = false; this.t = 0; this.speed = 1; this.flows = (m.def.flows || []).map(f => this.makeFlow(f)); this.solo = null; for(const a of m.def.motions || []) if(a.type === 'keys') a.K = fill(a.keys); }
  makeFlow(f){
    // even spacing along the path
    const P = f.path, seg = [0]; for(let i = 1; i < P.length; i++) seg.push(seg[i-1] + Math.hypot(P[i][0]-P[i-1][0], P[i][1]-P[i-1][1], P[i][2]-P[i-1][2])); const len = seg[seg.length - 1], N = Math.min(1024, Math.max(32, P.length * 4)), d = new Float32Array(N * 4); let k = 0;
    for(let i = 0; i < N; i++){ const s = len * i / (N - 1); while(k < P.length - 2 && seg[k+1] < s) k++; const t = Math.min(1, Math.max(0, (s - seg[k]) / (seg[k+1] - seg[k] || 1))); for(let q = 0; q < 3; q++) d[i*4+q] = P[k][q] + (P[k+1][q] - P[k][q]) * t; }
    const tex = new THREE.DataTexture(d, N, 1, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true;
    const base = f.balls ? balls(f.balls) : f.shape === 'disc' ? disc() : new THREE.IcosahedronGeometry(1, f.n > 300 ? 1 : 2), g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal); g.setAttribute('aCol', base.attributes.aCol || new THREE.BufferAttribute(new Float32Array(base.attributes.position.count * 3).fill(1), 3));
    const n = f.n || 24, T = new Float32Array(n), O = new Float32Array(n * 3), S = new Float32Array(n); let h = 7; const rnd = () => (h = h * 16807 % 2147483647) / 2147483647; const wide = f.size * (f.balls ? Math.max(...f.balls.map(b => Math.hypot(b[0], b[1], b[2]) + b[3])) : f.shape === 'disc' ? .62 : 1), loose = Math.max(0, Math.min(.8, 1 - 2.35 * wide * n / len));   // uneven spacing, but never one dot inside the next
    for(let i = 0; i < n; i++){ T[i] = (i + (f.even ? 0 : rnd() * loose)) / n + (f.phase || 0); const a = rnd() * TAU, r = Math.sqrt(rnd()) * (f.spread || 0); O[i*3] = Math.cos(a) * r; O[i*3+1] = Math.sin(a) * r; S[i] = f.even ? 1 : .85 + rnd() * .3; }
    g.setAttribute('aT', new THREE.InstancedBufferAttribute(T, 1)); g.setAttribute('aO', new THREE.InstancedBufferAttribute(O, 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 1)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    const U = this.stage.U, c = new THREE.Color(f.balls ? '#ffffff' : f.hex || '#d8332f'); const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, uniforms: { uPath: { value: tex }, uN: { value: N }, uLen: { value: len }, uTime: { value: 0 }, uSpeed: { value: f.speed || len / 8 }, uSize: { value: f.size }, uMin: { value: f.glow ? 3 : 2.6 }, uPxr: U.uPxr, uShape: { value: f.shape === 'disc' || f.balls ? 1 : 0 }, uWob: { value: f.still ? 0 : 1 }, uCol: { value: new THREE.Vector3(c.r, c.g, c.b) }, uGlowOn: { value: f.glow ? Math.min(1, +f.glow) : 0 }, uR: U.uR, uU: U.uU, uB: U.uB, uDrape: U.uDrape, uExposure: U.uExposure, uClip: U.uClip, uClipN: U.uClipN } });
    const q = new THREE.Mesh(g, mat); q.frustumCulled = false; q.visible = false; this.m.extra.add(q);
    const h2 = new THREE.InstancedBufferGeometry(); h2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); h2.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); h2.setIndex([0, 1, 2, 0, 2, 3]); for(const k of ['aT', 'aO', 'aS']) h2.setAttribute(k, g.attributes[k]); h2.instanceCount = n; h2.boundingSphere = g.boundingSphere;
    const w = mat.uniforms, hue = new THREE.Vector3(); if(f.balls){ const v = new THREE.Color(f.balls[0][4] || '#d8332f'); hue.set(v.r, v.g, v.b); } else hue.set(c.r, c.g, c.b); const hm = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: haloVert, fragmentShader: haloFrag, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uPath: w.uPath, uN: w.uN, uLen: w.uLen, uTime: w.uTime, uSpeed: w.uSpeed, uSize: w.uSize, uMin: w.uMin, uPxr: U.uPxr, uCol: { value: hue }, uGlowOn: w.uGlowOn, uDepth: U.uDepth, uRes: U.uRes, uZ: U.uZ, uClip: U.uClip, uClipN: U.uClipN } });
    const M = this.m; if(!M.glowScene){ M.glowScene = new THREE.Scene(); M.glow = { visible: false }; } const hq = new THREE.Mesh(h2, hm); hq.frustumCulled = false; hq.visible = false; M.glowScene.add(hq); return { f, mesh: q, mat, halo: hq };
  }
  // the scene is let go: what its dots hold on the graphics card goes too (the shader programs are shared by all scenes and stay)
  dispose(){ for(const x of this.flows){ x.mat.uniforms.uPath.value.dispose(); x.mesh.geometry.dispose(); x.halo.geometry.dispose(); } this.flows = []; }
  // names of everything that can be switched on, for the play button
  list(){ const r = new Map(); for(const x of [...(this.m.def.motions || []), ...(this.m.def.flows || [])]) { const a = r.get(x.id) || { id: x.id, zh: '', note: '' }; a.zh ||= x.zh || ''; a.note ||= x.note || ''; r.set(x.id, a); } return [...r.values()]; }
  // stops where it is and goes on from there
  pause(p){ if(!this.on) return; this.still = p; this.stage.play = p ? null : (t, dt) => this.step(dt); this.stage.invalidate(); }
  play(on, solo = null){
    const M = this.m, D = M.def, all = [...(D.motions || []), ...(D.flows || [])].filter(x => on && (!solo || x.id === solo)), L = k => new Set(all.flatMap(x => x[k] || []).map(l => D.layers.findIndex(q => q.id === l)).filter(i => i >= 0)); if(this.on || !on) this.reset(); this.on = on; this.still = false; this.solo = solo; this.t = 0;
    this.shown = ''; this.stage.play = on ? (t, dt) => this.step(dt) : null; M.setVeil(L('hide'), L('show')); this.waves = all.filter(x => x.type === 'wave').slice(0, 3); M.wave = null; if(this.waves.length){ M.wave = new Uint8Array(M.N); this.waves.forEach((w, k) => { for(const i of w.parts) M.wave[i] = k + 1; }); M.dirty = true; } if(on) this.step(0); else { for(const x of this.flows) x.mesh.visible = x.halo.visible = false; if(M.glow) M.glow.visible = false; } this.stage.invalidate();
  }
  // the space the running animation needs: the paths of its dots and its parts over one round
  extent(){
    const M = this.m, D = M.def, id = this.solo, lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30], put = (p, r) => { for(let k = 0; k < 3; k++){ if(p[k] - r[k] < lo[k]) lo[k] = p[k] - r[k]; if(p[k] + r[k] > hi[k]) hi[k] = p[k] + r[k]; } }, A = (D.motions || []).filter(a => !id || a.id === id), list = [...new Set(A.flatMap(a => a.parts))];
    for(const f of D.flows || []) if(!id || f.id === id){ const r = (f.spread || 0) + (f.size || 0); for(const p of f.path) put(p, [r, r, r]); }
    if(list.length){ const sec = Math.max(...A.map(a => a.type === 'keys' ? a.sec || 6 : a.type === 'wave' ? 0 : a.type === 'spin' ? 1 / Math.abs(a.rps || .3) : 1 / Math.abs(a.hz || .5))), t = this.t; for(let k = 0; k < (sec ? 8 : 1); k++){ this.t = .6 + sec * k / 8; this.step(0); const b = M.bounds(list, true); if(b) put(b.center, b.size.map(x => x / 2)); } this.t = t; this.step(0); }
    return hi[0] < lo[0] ? null : { center: lo.map((v, k) => (v + hi[k]) / 2), size: lo.map((v, k) => hi[k] - v), radius: Math.hypot(...lo.map((v, k) => hi[k] - v)) / 2 };
  }
  // where to look from while it runs, or null when it can be seen well already. home: the box of the scene's opening view.
  // Small movements are looked at closely; one that leaves the opening view gets a wider one.
  look(home){
    const D = this.m.def, id = this.solo, own = [...(D.motions || []), ...(D.flows || [])].find(x => (!id || x.id === id) && x.cam); if(own) return own.cam.box ? { b: { radius: Math.hypot(...own.cam.box.size) / 2, ...own.cam.box }, dir: own.cam.dir, margin: own.cam.margin || 1.1 } : { b: home, dir: own.cam.dir, margin: own.cam.margin || D.cam.margin };
    const st = this.stage, A = this.extent(); if(!A) return null; const s = st.sees(A); if(s.inside > .97 && s.size > .34) return null; const V = st.camera.position.clone().sub(st.controls.target).normalize(), dA = st.fitDistance(A, 1.5, V), dH = st.fitDistance(home, D.cam.margin, V); if(dA < dH * .7) return { b: A, margin: dA < dH * .3 ? 2 : 1.5 };
    const lo = home.center.map((c, k) => Math.min(c - home.size[k] / 2, A.center[k] - A.size[k] / 2)), hi = home.center.map((c, k) => Math.max(c + home.size[k] / 2, A.center[k] + A.size[k] / 2)), size = lo.map((v, k) => hi[k] - v); return { b: { center: lo.map((v, k) => (v + hi[k]) / 2), size, radius: Math.hypot(...size) / 2 }, margin: D.cam.margin };
  }
  reset(){ const M = this.m; for(const q of M.def.motions || []) if(q.type !== 'wave') for(const i of q.parts) M.setPose(i, [0, 0, 0, 1], 1, [0, 0, 0]); M.fade = null; M.wave = null; M.dirty = true; }
  // parts that jump back at the end of a round fade out before and in after it
  dim(i, s, f){ const F = this.m.fade ||= new Float32Array(this.m.N).fill(1), k = Math.min(1, s / f, (1 - s) / f); F[i] = k * k * (3 - 2 * k); this.m.dirty = true; }
  // a pose between two keys: shift, turn about an axis through c (or the part's own centre), size, visibility
  key(a, i, c, u){
    const K = a.K, M = this.m; let k = 0; while(k < K.length - 1 && K[k+1].t <= u) k++; const p = K[k], n = K[Math.min(K.length - 1, k + 1)], s = n.t > p.t ? Math.min(1, Math.max(0, (u - p.t) / (n.t - p.t))) : 0, f = p.hold ? 0 : a.linear ? s : s * s * (3 - 2 * s), mix = (x, y) => x + (y - x) * f, q = [0, 0, 0, 1], S = [0, 1, 2].map(j => mix(p.s[j], n.s[j])), D = [0, 1, 2].map(j => mix(p.d[j], n.d[j]));
    if(a.axis) qAxis(a.axis, mix(p.deg, n.deg) * Math.PI / 180, q); const v = a.c || c, r = [c[0]-v[0], c[1]-v[1], c[2]-v[2]], e = turn(r.map((x, j) => x * S[j]), q); M.setPose(i, q, S, [e[0]-r[0]+D[0], e[1]-r[1]+D[1], e[2]-r[2]+D[2]]); const al = mix(p.a, n.a); if(al < 1 || M.fade){ (M.fade ||= new Float32Array(M.N).fill(1))[i] = al; }
  }
  step(dt){
    this.t += dt * this.speed; const t = this.t, M = this.m, q = [0, 0, 0, 1], soft = Math.min(1, t / .5), amp = soft * soft * (3 - 2 * soft);   // every swing starts from rest
    const apart = M.ex.radial > .02 || M.ex.system > .02;                                                                                  // dots would travel through empty space
    for(const x of this.flows){ x.mesh.visible = x.halo.visible = !apart && (!this.solo || x.f.id === this.solo); x.mat.uniforms.uTime.value = t; } if(M.glow) M.glow.visible = this.flows.some(x => x.halo.visible);
    this.waves.forEach((w, k) => { const U = this.stage.U.uWv.value, u = ((t / (w.sec || 4) + (w.phase || 0)) % 1 + 1) % 1, a = w.t0 || 0, b = w.t1 ?? 1, f = (u - a) / (b - a), on = f >= 0 && f <= 1 ? Math.min(1, f * 12, (1 - f) * 6) : 0, c = new THREE.Color(w.hex || '#ffd36a'), l = w.dir ? Math.hypot(...w.dir) || 1 : 1, g = (w.gain || 1) * on; U[k*3].set(w.c[0], w.c[1], w.c[2], w.dir ? 1 : 0); U[k*3+1].set(...(w.dir || [0, 0, 1]).map(v => v / l), w.width); U[k*3+2].set(c.r * g, c.g * g, c.b * g, w.from + (w.to - w.from) * Math.min(1, Math.max(0, f))); });
    for(const a of M.def.motions || []){
      if(this.solo && a.id !== this.solo || a.type === 'wave') continue;
      for(let k = 0; k < a.parts.length; k++){ const i = a.parts[k], c = [M.ce[i*3], M.ce[i*3+1], M.ce[i*3+2]], ph = (a.phase || 0) + (a.stagger || 0) * k, w = Math.sin(TAU * ((a.hz || .5) * t + ph));
        if(a.type === 'spin' || a.type === 'swing'){ qAxis(a.axis, a.type === 'spin' ? TAU * ((a.rps || .3) * t + ph) : a.deg * Math.PI / 180 * (a.oneway ? w * .5 + .5 : w) * amp, q); const pv = a.c || c, r = [c[0]-pv[0], c[1]-pv[1], c[2]-pv[2]], e = turn(r, q); M.setPose(i, q, undefined, [e[0]-r[0], e[1]-r[1], e[2]-r[2]]); }
        else if(a.type === 'slide'){ const s = (((a.hz || .5) * t + ph) % 1 + 1) % 1, u = a.wave === 'saw' ? s : (w * .5 + .5) * amp; M.setPose(i, null, undefined, a.v.map(v => v * u)); if(a.fade) this.dim(i, s, a.fade); }
        else if(a.type === 'keys') this.key(a, i, c, ((t / (a.sec || 6) + ph) % 1 + 1) % 1);
        else if(a.type === 'pulse'){ const s = (((a.hz || .5) * t + ph) % 1 + 1) % 1, g = a.wave === 'saw' ? s : (w * .5 + .5) * amp, u = 1 + a.k * g; if(a.fade) this.dim(i, s, a.fade); M.setPose(i, null, a.axisScale ? a.axisScale.map(v => 1 + a.k * v * g) : u); if(a.c){ const f = u - 1; M.setPose(i, null, undefined, [(c[0]-a.c[0])*f, (c[1]-a.c[1])*f, (c[2]-a.c[2])*f]); } } }
    }
  }
}
// several balls as one travelling particle, such as a water molecule: [[x, y, z, r, '#hex'], ...] in units of the flow's size
function balls(L){ const P = [], N = [], C = [], ix = []; for(const [x, y, z, r, hex] of L){ const g = new THREE.SphereGeometry(r, 14, 10), c = new THREE.Color(hex), o = P.length / 3, p = g.attributes.position, n = g.attributes.normal; for(let i = 0; i < p.count; i++){ P.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); } for(const i of g.index.array) ix.push(i + o); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); return g; }
// key poses with everything filled in: what a key does not name stays as it was in the key before
function fill(K){ let was = { d: [0, 0, 0], deg: 0, s: [1, 1, 1], a: 1 }; return K.map(k => was = { t: k.t, d: k.d || was.d, deg: k.deg ?? was.deg, s: k.s === undefined ? was.s : typeof k.s === 'number' ? [k.s, k.s, k.s] : k.s, a: k.a ?? was.a, hold: k.hold }); }
// biconcave disc of a red blood cell, unit radius
function disc(){ const p = [], S = 20; for(let i = 0; i <= 12; i++){ const r = i / 12, z = .5 * Math.sqrt(Math.max(0, 1 - r * r)) * (.207 + 2.003 * r * r - 1.123 * r ** 4); p.push(new THREE.Vector2(r, z)); } for(let i = 11; i >= 0; i--) p.push(new THREE.Vector2(p[i].x, -p[i].y)); const g = new THREE.LatheGeometry(p.reverse(), S); g.computeVertexNormals(); return g; }
