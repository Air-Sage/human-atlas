// The shadow under the feet. It is not worked out for every picture: only when the feet have changed are the parts that come near the floor drawn from above into a small
// square, in four steps of height, each blurred the more the higher it is; joined they are one soft texture, and that lies as a single sheet on the floor.
import * as THREE from 'three';
import { partVert, fsVert } from './shaders.js';

const N = 256, R = .8, TOP = 8, STEPS = [[.012, .74, .0114], [.03, .5, .0297], [.1, .32, .0777], [9, .26, .1783]];   // metres; a part whose lowest point lies under the first counts with the second, blurred by the third
const ON = new Set(['muscle', 'bone', 'ligament', 'fascia']);
const flat = /* glsl */`precision highp float; uniform vec4 uStep; out vec4 o; void main(){ o = uStep; }`;
const blur = /* glsl */`precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uT; uniform vec2 uDir; uniform vec4 uS;
void main(){ vec4 s = vec4(0.), w = vec4(0.); for(int i = -64; i <= 64; i++){ float d = float(i); vec4 k = exp(-d * d / (2. * uS * uS)); s += k * texture(uT, uv + uDir * d); w += k; } o = s / w; }`;
const join = /* glsl */`precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uT; uniform vec4 uK; void main(){ vec4 q = 1. - texture(uT, uv) * uK; float r = length(uv - .5) * ${(2 * R).toFixed(3)}, t = clamp((.5 - r) / .34, 0., 1.); o = vec4((1. - q.x * q.y * q.z * q.w) * t * t * (3. - 2. * t)); }`;
const sheetV = /* glsl */`precision highp float; in vec3 position; uniform mat4 viewMatrix, projectionMatrix; uniform float uY; out vec2 q; void main(){ q = vec2(position.x, -position.z) / ${(2 * R).toFixed(3)} + .5; gl_Position = projectionMatrix * viewMatrix * vec4(position.x, position.y + uY, position.z, 1.); }`;
const sheetF = /* glsl */`precision highp float; in vec2 q; out vec4 o; uniform sampler2D uT; uniform float uA, uInk; void main(){ float a = texture(uT, q).r * uA; o = vec4(vec3(.0091, .0116, .0194) * uInk * a, a); }`;

export class Floor {
  constructor(stage){
    this.st = stage; const raw = (vertexShader, fragmentShader, uniforms, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...o }), add = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true };
    this.step = { value: new THREE.Vector4() }; this.mFlat = raw(partVert, flat, { ...stage.U, uStep: this.step }, add); this.u = { uT: { value: null }, uDir: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector4(...STEPS.map(s => s[2] / (2 * R) * N)) }, uK: { value: new THREE.Vector4(...STEPS.map(s => s[1])) } };
    this.mBlur = raw(fsVert, blur, this.u); this.mJoin = raw(fsVert, join, this.u); this.a = { value: 0 }; this.goal = 0; this.key = null;
    this.uA = { value: 0 }; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-R, -.002, -R, R, -.002, -R, R, -.002, R, -R, -.002, R]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.mSheet = raw(sheetV, sheetF, { uT: { value: null }, uA: this.uA, uInk: this.uInk = { value: 1 }, uY: this.uY = { value: 0 } }); const q = this.sheet = new THREE.Mesh(g, this.mSheet); q.frustumCulled = false; q.visible = false; const f = new THREE.Mesh(stage.fsGeo, this.mBlur); f.frustumCulled = false; this.quad = f; this.fs = new THREE.Scene(); this.fs.add(f);
    const c = this.cam = new THREE.OrthographicCamera(-R, R, R, -R, .1, TOP + 1); c.position.set(0, TOP, 0); c.up.set(0, 0, -1); c.lookAt(0, 0, 0); c.updateMatrixWorld(); this.planes = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)).planes;
  }
  // Stage.floorAt: a number is the height of the floor in metres where the feet have moved, false: no floor, undefined: the floor of the resting body.
  // Stage.floorK: a number holds the shadow as it was painted last and says how strong it is: the feet are on their way and it goes and comes with them.
  // called before every picture; costs nothing as long as the shape of the body is the same. What stands outside the body has no floor under it
  update(m){
    const st = this.st, at = st.floorAt || 0; if(this.card !== st.cards){ this.card = st.cards; this.shape = this.key = null; }   // a card that was lost has forgotten the shadow, too
    if(m.id !== 'body'){ this.show(0, true); return; } if(st.floorK !== undefined){ st.stop('floor'); this.a.value = this.key === null ? 0 : st.floorK; this.goal = -1; this.shape = null; return; } if(st.floorAt === false){ this.shape = null; this.show(0); return; } if(at === this.at && m.shape === this.shape && m === this.m && m.came === this.came) return; this.at = this.uY.value = at; this.shape = m.shape; this.m = m; this.came = m.came;
    const P = m.parts, L = m.def.layers, on = this.on ||= L.map(l => ON.has(l.id)), low = this.low ||= new Float32Array(m.N), seen = L.map(() => 0); let k = 7, n = 0; const mix = Math.imul;
    for(let i = 0; i < m.N; i++){ if(on[P[i].L] && m.ready[i] && m.alT[i] > .5) seen[P[i].L]++; }
    for(let i = 0; i < m.N; i++){ const j = i * 3; low[i] = 99; if(!on[P[i].L] || !m.ready[i] || m.drag[j] || m.drag[j+1] || m.drag[j+2] || seen[P[i].L] && m.alT[i] <= .5) continue; const y = m.ce[j+1] + m.offT[j+1] - P[i].sz[1] / 2 - at; if(y > 1.1) continue; low[i] = y; if(seen[P[i].L] && y < .1) n++; k = mix(k ^ i, 16777619); if(at) k = mix(k ^ (at * 4e3 | 0), 16777619); if(m.offT[j] || m.offT[j+1] || m.offT[j+2]) k = mix(k ^ (m.off[j] * 4e3 | 0) ^ (m.off[j+1] * 4e3 | 0) << 9 ^ (m.off[j+2] * 4e3 | 0) << 18, 16777619); }   // a layer that is not shown at all still counts: the feet are the same in every picture of the body
    this.show(n > 3 ? 1 : 0); if(k === this.key || n < 4) return; this.key = k; this.paint(m);
  }
  paint(m){
    const st = this.st, r = st.renderer, was = m.al.slice(), fade = m.fade, T = () => new THREE.WebGLRenderTarget(N, N, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false }), A = this.A ||= T(), B = this.B ||= T(), show = st.U.uShow.value, thin = st.U.uThin.value, eye = this.cam.position; if(eye.y !== TOP + this.at){ eye.y = TOP + this.at; this.cam.updateMatrixWorld(); this.planes = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse)).planes; } st.U.uState.value = m.tex; st.U.uShow.value = st.U.uThin.value = 0; m.fade = null;
    m.apart(() => { r.setRenderTarget(A); r.setClearColor(0, 0); r.clear(); STEPS.forEach(([top], q) => { for(let i = 0; i < m.N; i++) m.al[i] = this.low[i] < top ? 1 : 0; m.build(this.planes, eye, N / (2 * R) * TOP, st.U.uClip.value, 0, 0); this.step.value.set(+(q === 0), +(q === 1), +(q === 2), +(q === 3)); m.use('opaque', this.mFlat); r.render(m.scene, this.cam); }); });
    m.al.set(was); m.fade = fade; st.U.uShow.value = show; st.U.uThin.value = thin; const go = (mat, from, to, x, y) => { this.quad.material = mat; this.u.uT.value = from.texture; this.u.uDir.value.set(x / N, y / N); r.setRenderTarget(to); r.render(this.fs, st.orth); };
    go(this.mBlur, A, B, 1, 0); go(this.mBlur, B, A, 0, 1); go(this.mJoin, A, B, 0, 0); this.mSheet.uniforms.uT.value = B.texture; r.setRenderTarget(null);
  }
  show(v, now){ if(v === this.goal) return; this.goal = v; const a = this.a, from = a.value; if(now || this.st.calm){ this.st.stop('floor'); a.value = v; return; } this.st.run('floor', 300, t => { a.value = from + (v - from) * t; }); }
  // The first thing in a picture, whatever comes later lies over it. It goes in with the parts, in the same call: a call of its own would make the card put the many samples of
  // every point together once more (.2 ms). Seen from under the floor there is none.
  // n: from the whole body (.47 windows to a metre) to one foot (1.3): the strength that grounds a small figure is a black pool round a large foot
  lay(scene, cam){ const up = Math.min(1, Math.max(0, cam.position.y / .4)), q = this.sheet, st = this.st, n = Math.min(1, Math.max(0, (st.eye.foc / cam.position.distanceTo(st.controls.target) / st.ch - .55) / .75)), v = this.key === null ? 0 : this.a.value * up * (st.mode.dark ? 1.02 : 1) * (1 - .55 * n * n * (3 - 2 * n)); this.uA.value = v; this.uInk.value = st.mode.dark ? .3 : 1; q.visible = v > 0; if(v > 0 && scene.children[0] !== q){ scene.add(q); scene.children.unshift(scene.children.pop()); } }
  lift(){ this.sheet.visible = false; }
}
