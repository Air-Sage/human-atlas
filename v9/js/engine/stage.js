// Renderer, camera, passes and picking. Draws only when something changed.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { partVert, surfFrag, depthFrag, idFrag, fsVert, aoFrag, coarseFrag, blurFrag, compFrag, copyFrag, flatFrag, castFrag, softFrag, planeVert, planeFrag } from './shaders.js';
import { looksOf, MAX_TISSUES, hex2lin, ROUND } from './tissues.js';
import { makeNoise } from './noise.js';
import { Lod } from './lod.js';
import { Sight } from './sight.js';
import { Pace } from './pace.js';
import { Floor } from './floor.js';
import { Eye, Spring, FOV, TAN, MID, FAR } from './camera.js';
import { LOOKS } from './scene-loader.js';

const V3 = THREE.Vector3, ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const SET = ['rtC', 'rtG', 'rtA', 'rtB', 'rtP', 'rtD'];
const PARTS = ['mOpaque', 'mFirst', 'mBack', 'mGhostZ', 'mGhost', 'mId'];   // materials of the parts
const css = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }, lin = h => hex2lin(h);   // a colour as the page writes it, and as light
// Porcelain. sheet: while the fascia is the round layer, the body below the head takes its colour; pale: round a held part that is pale itself (bone, ligament, nerve ...) one step darker
const CLAY = { plain: [.80, .805, .815, 1.35, .795, .14, .215, .195, 1, .34, 2, 1], sheet: [.70, .725, .70, 0, .98, .13, .18, .15, 1, .36, 1.7, 5] };
// the fine grain alone, one byte per point: the fibre patterns read it a dozen times for every pixel
function grainOf(t){ const { data, width: n } = t.image, g = new Uint8Array(data.length / 4); for(let i = 0; i < g.length; i++) g[i] = data[i * 4 + 3]; const a = new THREE.Data3DTexture(g, n, n, n); a.format = THREE.RedFormat; a.type = THREE.UnsignedByteType; a.wrapS = a.wrapT = a.wrapR = THREE.RepeatWrapping; a.minFilter = THREE.LinearMipmapLinearFilter; a.magFilter = THREE.LinearFilter; a.generateMipmaps = true; a.unpackAlignment = 1; a.needsUpdate = true; return a; }

export class Stage {
  constructor(canvas){
    this.canvas = canvas; this.tick = this.tick.bind(this);
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false; r.sortObjects = false;
    // per-part values are the same at all three corners; saying so spares Metal from rebuilding every index list on every draw
    this.first = () => { const g = r.getContext(), p = g.getExtension('WEBGL_provoking_vertex'); p && p.provokingVertexWEBGL(p.FIRST_VERTEX_CONVENTION_WEBGL); }; this.first();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, .01, 20);
    const c = this.controls = new OrbitControls(this.camera, canvas);
    c.enableDamping = true; c.dampingFactor = .12; c.zoomToCursor = true; c.rotateSpeed = .75; c.panSpeed = .9; c.zoomSpeed = 1.1; c.screenSpacePanning = true;
    c.addEventListener('change', () => this.invalidate('cam'));
    // The hand turns the figure round the point under the middle of the free zone, not round the point the camera happens to look at
    const step = c.update.bind(c), q0 = new THREE.Quaternion(), dq = new THREE.Quaternion(), was = new V3(); c.update = dt => { if(!this.pivot) return step(dt); q0.copy(this.camera.quaternion); const r = step(dt); dq.copy(this.camera.quaternion).multiply(q0.invert()); if(Math.abs(dq.w) < 1 - 1e-13){ const T = c.target; was.copy(T); T.sub(this.pivot).applyQuaternion(dq).add(this.pivot); this.camera.position.add(was.subVectors(T, was)); c._lastPosition.copy(this.camera.position); c._lastTargetPosition.copy(T); } return r; };
    c.addEventListener('start', () => { const mid = this.eye.on && this.free; this.eye.grab(); if(mid) this.run('lens', 260, this.glide()); this.pivot = this.turnRound(); this.interacting = true; this.emit('grab'); });
    c.addEventListener('end', () => { this.interacting = false; });
    // The wheel glides: a notch is shared out over some pictures (time constant 55 ms), so the figure comes nearer instead of stepping; what is left turns with the hand at once
    this.roll = null; const dolly = c._handleMouseWheel.bind(c); c._handleMouseWheel = e => { const o = this.roll; this.roll = { clientX: e.clientX, clientY: e.clientY, left: (o && o.left * e.deltaY > 0 ? o.left : 0) + e.deltaY, new: !o }; this.invalidate('cam'); };
    this.wheel = dt => { const o = this.roll; if(!o) return; const d = this.calm || Math.abs(o.left) < 1.5 ? o.left : o.left * (1 - Math.exp(-(o.new ? .0167 : dt) / .055)); o.left -= d; o.new = false; if(!o.left) this.roll = null; dolly({ clientX: o.clientX, clientY: o.clientY, deltaY: d }); };
    this.inset = { l: 0, r: 0, t: 0, b: 0 }; this.goal = { ...this.inset }; this.padR = 0; this.free = true; this.pivot = null; this.scale = 1; this.maxPR = 2; this.fade = 1; this.fadeT = 1;
    this.tau = Lod.TAU; this.ls = {}; this.anim = new Set(); this.idValid = false; this.frame = 0;
    this.eye = new Eye(this.camera, c, () => this.lens()); this.split_ = new Spring(0, 320, 1, 2e-5); this.plane_ = new Spring(0, 320, 1, 2e-5); this.calm = false; this.mode = { dark: false, ground: '', layer: '', pale: false };
    this.buildMaterials(); this.buildTargets(1, 1);
    this.lod = new Lod(this); this.sight = new Sight(this); this.pace = new Pace(r.getContext()); this.cards = 0;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.emit('lost'); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.cards++; this.first(); this.pace.reset(); this.pace.busy = false; this.emit('restored'); this.invalidate(); });
  }
  on(k, f){ (this.ls[k] ||= []).push(f); return this; }
  emit(k, a){ (this.ls[k] || []).forEach(f => f(a)); }

  buildMaterials(){
    const U = this.U = {
      uState: { value: null }, uNoise: { value: makeNoise() }, uGrain: { value: null }, uTa: { value: [] }, uTb: { value: [] }, uDetail: { value: 1 }, uUnit: { value: 1 },
      uClip: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uClipN: { value: 0 },
      uR: { value: new V3() }, uU: { value: new V3() }, uB: { value: new V3() }, uDrape: { value: new V3(.6, .6, .65) }, uExposure: { value: 1 }, uAns: { value: 0 },   // uAns: nothing reads it any more; the old answer page still writes it
      uL1: { value: new V3(0, 1, 0) }, uL2: { value: new V3(1, 0, 0) }, uL3: { value: new V3(0, 1, 0) }, uPla: { value: new THREE.Vector4() }, uPlaA: { value: new THREE.Vector4() }, uPlaB: { value: new THREE.Vector4() }, uVeilC: { value: new THREE.Vector4(...lin('#f0f2f6'), 0) },
      uSplit: { value: new THREE.Vector4(0, 1, 0, 1e9) }, uGlass: { value: new THREE.Vector2(.26, .80) }, uGlassE: { value: new THREE.Vector4(.107, .138, .209, .55) }, uEven: { value: 0 }, uHover: { value: 1.42 }, uGrow: { value: 0 }, uShow: { value: 0 }, uThin: { value: 0 }, uSeed: { value: 0 }, uFig: { value: 0 }, uHome: { value: 0 }, uOut: { value: 0 }, uAll: { value: 0 }, uBed: { value: 1 }, uHomeZ: { value: null }, uHomeR: { value: new THREE.Vector4(0, 0, 1, 1) }, uSoftT: { value: null }, uPxl: { value: new THREE.Vector2() }, uWrap: { value: 0 }, uPath: { value: 0 }, uNerve: { value: new THREE.Vector4() }, uLift: { value: 0 }, uShell: { value: new THREE.Vector4(...ROUND.shell) }, uQuiet: { value: new THREE.Vector4(...lin(ROUND.quiet), 0) }, uShellR: { value: new THREE.Vector4(...lin(ROUND.rim), 3) }, uEdge: { value: new THREE.Vector4(0, 0, 0, 0) }, uFace: { value: new THREE.Vector4() },
      uBeat: { value: new THREE.Vector4() }, uBreath: { value: new THREE.Vector4() }, uHeartC: { value: new THREE.Vector4(0, 0, 0, 1) }, uHeartA: { value: new THREE.Vector4(0, -1, 0, 0) },
      uJw: { value: null }, uJr: { value: null }, uJs: { value: new V3(1, 1, 1) }, uJo: { value: new V3() }, uJk: { value: [0, 0, 1] }, uJc: { value: Array.from({ length: 15 }, () => new THREE.Vector4()) }, uJa: { value: Array.from({ length: 15 }, () => new THREE.Vector4()) }, uJt: { value: Array.from({ length: 15 }, () => new V3()) },
      uFlow: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uFlowC: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
      uWv: { value: Array.from({ length: 9 }, () => new THREE.Vector4()) },
      uDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uZ: { value: new THREE.Vector2() }, uPxr: { value: 1 },
    };
    this.tissueUniforms(); U.uGrain.value = grainOf(U.uNoise.value);
    const raw = (vertexShader, fragmentShader, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms: U, side: THREE.DoubleSide, ...o });
    this.mOpaque = raw(partVert, surfFrag);
    // A card shades every point that is nearer than what was drawn before it, about three for every one that stays. Where the parts are large in the picture
    // it gets the depth alone first and then shades only what is seen: a third less time close to the body even on Apple's cards, which sort out much
    // by themselves; for the others (eager) it pays earlier.
    { const g = this.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), n = String(x && g.getParameter(x.UNMASKED_RENDERER_WEBGL) || ''); this.eager = /Intel|Iris|NVIDIA|GeForce|Quadro|AMD|Radeon/i.test(n) && !/Apple/i.test(n); }
    this.mFirst = raw(partVert, depthFrag, { colorWrite: false }); this.mRest = raw(partVert, surfFrag, { depthFunc: THREE.EqualDepth, depthWrite: false });
    this.mGhostZ = raw(partVert, surfFrag, { defines: { GHOST: 1 }, colorWrite: false });
    this.mGhost = raw(partVert, surfFrag, { defines: { GHOST: 1 }, depthFunc: THREE.EqualDepth, depthWrite: false, transparent: false });
    this.mBack = raw(partVert, surfFrag, { defines: { GHOST: 1, BACK: 1 }, depthFunc: THREE.EqualDepth, depthWrite: false });   // glass that is laid behind everything solid: drawn first, then its depth is forgotten
    this.mId = raw(partVert, idFrag); this.mShade = raw(partVert, flatFrag, { depthTest: false, depthWrite: false });
    // while a plane cuts, points beyond it are thrown away; without a plane the shader has no such step at all
    this.cutM = {}; for(const k of PARTS){ const m = this.cutM[k] = this[k].clone(); m.uniforms = U; m.defines = { ...this[k].defines, CUT: 1 }; }
    this.fsGeo = new THREE.BufferGeometry(); this.fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const fs = (frag, uniforms, o) => { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: fsVert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...o }); const q = new THREE.Mesh(this.fsGeo, m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); return { s, u: uniforms, m }; };
    const cell = { value: new THREE.Vector3(2, 0, 0) }; this.pCoarse = fs(coarseFrag, { uDepth: U.uDepth, uCell: cell }, { colorWrite: false, depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.pAO = fs(aoFrag, { uDepth: U.uDepth, uCoarse: { value: null }, uCell: cell, uPI: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uRad: { value: .05 }, uPs: { value: 1 }, uSeed: U.uSeed, uZ: U.uZ });
    this.pBlur = fs(blurFrag, { uT: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.pCopy = fs(copyFrag, { uT: { value: null } });
    this.pComp = fs(compFrag, { uPart: { value: 1 }, uWas: { value: null }, uWarp: { value: new THREE.Vector4(1, 0, 0, 0) }, uMix: { value: 0 }, uFlat: { value: 0 }, uColor: { value: null }, uAO: { value: null }, uGhost: { value: null }, uGlow: { value: null }, uPx: { value: new THREE.Vector2() }, uOn: { value: new THREE.Vector4() },
      uBg0: { value: new V3() }, uBg1: { value: new V3() }, uBg2: { value: new V3() }, uBg3: { value: new V3() }, uPool: { value: new V3(...css('#bcc6d6')) }, uRimC: { value: new V3(...css('#2e3a52')) }, uC: { value: new THREE.Vector2(.5, .5) }, uSink: { value: new THREE.Vector2(1, 1) }, uPoolA: { value: 0 }, uRim: { value: 0 }, uFade: { value: 1 }, uSinkA: { value: 0 }, uSoftT: { value: null }, uSoft: { value: new THREE.Vector4(0, 0, 1, 0) }, uFeet: { value: new THREE.Vector4(0, 0, 1, 1) }, uFeetA: { value: 0 } });
    this.pCast = fs(castFrag, { uT: { value: null }, uGhost: { value: null }, uDir: { value: new THREE.Vector2() }, uOn: { value: 0 } }); this.pSoft = fs(softFrag, { uT: { value: null }, uDir: { value: new THREE.Vector2() } }); this.soft = 0;
    // the cutting plane lies over the finished picture
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array([-1.1, -1.4, 1.1, -1.4, 1.1, 1.4, -1.1, 1.4]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const u = { uO: { value: new V3() }, uX: { value: new V3() }, uY: { value: new V3() }, uInk: { value: new THREE.Vector4() }, uRes: { value: new THREE.Vector2() }, uRound: { value: 1 }, uFill: { value: .12 }, uW: { value: 1.5 }, uA: { value: 0 }, uDepth: U.uDepth }, m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: planeVert, fragmentShader: planeFrag, uniforms: u, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false }), q = new THREE.Mesh(g, m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); this.pPlane = { s, u, m }; }
    this.clay(0); this.setBackground(...LOOKS.light.bg);
    this.orth = new THREE.Camera(); this.floor = new Floor(this); this.warm([this.mOpaque, this.pCoarse.m, this.pAO.m, this.pBlur.m, this.pComp.m]);
  }
  mat(k){ if(this.op) return this.op.mats[k]; return this.U.uClipN.value > 0 || this.stats && this.stats.yields ? this.cutM[k] : this[k]; }
  // The skin from the waist to the middle of the thigh: null = all of it is there, else a Set of parts of the skin that stay whole (what is held); the others give way there to what lies under them. Arms and hands never do
  modest(show){ const m = this.model; if(!m || !m.over) return; const R = m.parts, want = show ? Uint8Array.from(m.over, (v, i) => v && !/^arm/.test(R[i].r) && !show.has(i) ? 1 : 0) : null, was = m.yields; if(!want === !was && (!want || want.every((v, i) => v === was[i]))) return; m.yields = want; m.dirty = true; this.invalidate(); }
  // hands shaders to the graphics card before they are needed; it builds them beside the page
  warm(list){ const s = new THREE.Scene(); for(const m of list) s.add(new THREE.Mesh(this.fsGeo, m)); try { this.renderer.compile(s, this.orth); } catch(e){ console.warn('shaders ahead of time:', e); } }
  tissueUniforms(m){
    const a = [], b = [], L = m ? looksOf(m.def) : [], unit = m ? m.unit : 1;
    for(let i = 0; i < MAX_TISSUES; i++){ const t = L[i] || { pat: 0, tile: 20, bump: 0, vari: 0, rough: .4, spec: .5, sss: .3 };
      a.push(new THREE.Vector4(t.pat, 1 / (t.tile * .001 / unit), t.bump / unit * unit, t.vari)); b.push(new THREE.Vector4(t.rough, t.spec, t.sss, 0)); }
    this.U.uTa.value = a; this.U.uTb.value = b; const at = n => m && m.id === 'body' ? L.findIndex(t => t.name === n) + 1 : 0; this.U.uFace.value.set(at('hair'), at('iris'), at('cornea'), at('sclera'));
  }
  // The ground: pool of light, ground, floor, what it throws back, wall. (c0, c1, c2, drape, ms) as before is understood too.
  setBackground(c0, c1, c2, drape, c3, ms = 0){
    if(typeof c3 === 'number'){ ms = c3; c3 = null; } const u = this.pComp.u, to = [...[c0, c1, c2, c3 || c1].map(css), lin(drape || c0)].map(c => new V3(...c)), v = [u.uBg0.value, u.uBg1.value, u.uBg2.value, u.uBg3.value, this.U.uDrape.value];
    if(!ms){ this.stop('ground'); v.forEach((x, i) => x.copy(to[i])); this.invalidate(); return; }
    const from = v.map(x => x.clone()); this.run('ground', ms, t => { const e = ease(t); v.forEach((x, i) => x.lerpVectors(from[i], to[i], e)); });
  }
  // light or dark page
  dark(on, ms = 0){ this.mode.dark = !!on; const L = on ? LOOKS.dark : LOOKS.light; this.setBackground(...L.bg, ms); this.U.uExposure.value = L.exposure; this.clay(ms); this.ground(this.mode.ground, ms); }
  // what a scene needs to stand on the light ground: '' nothing, 'rim' a hair of shadow round the outline (pale things), 'thin' also a deeper pool of light behind and no line under a pixel (threads)
  ground(kind = '', ms = 500){
    this.mode.ground = kind; const u = this.pComp.u, d = this.mode.dark, to = [kind && !d ? .6 : 0, kind === 'thin' && !d ? .42 : 0, kind === 'thin' ? .45 : 0], v = [u.uRim, u.uPoolA, this.U.uGrow], from = v.map(x => x.value); if(!ms || to.every((x, i) => x === from[i])){ this.stop('rim'); v.forEach((x, i) => x.value = to[i]); this.invalidate(); return; }
    this.run('rim', ms, t => v.forEach((x, i) => x.value = from[i] + (to[i] - from[i]) * ease(t)));
  }
  // What the porcelain is like: porcelain({ layer, pale }). layer is the round layer: with 'fascia' all of the body takes the colour of the fascia; vessels and
  // nerves are half as strong in porcelain; round vessels, nerves and organs the body stands as a pale shell. pale: the held part is pale itself; bright: a few bones alone and near
  porcelain({ layer = '', pale = false, bright = false } = {}, ms = 340){ this.mode.layer = layer; this.mode.pale = pale; this.mode.bright = bright; this.clay(ms); }
  // (glass of its own the body has only in the eyes: cornea, lens and water, clear and without the dark edge that a cell needs on a light ground)
  clay(ms){
    const U = this.U, k = this.mode, a = k.layer === 'fascia' ? CLAY.sheet : CLAY.plain, thin = k.layer === 'vessel' || k.layer === 'nerve', f = (k.dark ? .62 : 1) * (k.pale ? .93 : 1) * (k.bright ? 1.22 : 1), g = this.model && this.model.id === 'body' ? [.14, .1, .107, .138, .209, 0] : k.dark ? [.12, .95, .40, .46, .56, .55] : [.26, .80, .107, .138, .209, .55], P = [U.uPla.value, U.uPlaA.value, U.uPlaB.value], put = q => { P.forEach((v, i) => v.fromArray(q, i * 4)); U.uVeilC.value.w = q[12]; U.uGlass.value.fromArray(q, 13); U.uGlassE.value.fromArray(q, 15); U.uWrap.value = q[19]; U.uShell.value.set(q[20], q[21], 0, 0); U.uQuiet.value.w = q[22]; this.invalidate(); };
    const round = thin || k.layer === 'organ', nerve = this.model ? looksOf(this.model.def).findIndex(t => t.name === 'nerve') : -1; U.uPath.value = round ? ROUND.path[+k.dark] : 0; U.uLift.value = round && k.dark ? ROUND.lift : 0; U.uNerve.value.set(...lin(ROUND.nerve[+k.dark]), k.layer === 'nerve' && nerve >= 0 ? nerve + 1 : 0); if(U.uEdge.value.w > 0) U.uEdge.value.fromArray([...ROUND.edge[+k.dark], U.uEdge.value.w]); const Q = lin(ROUND.quiet), qk = k.layer === 'vessel' ? ROUND.deep : 1; U.uQuiet.value.set(Q[0] * qk, Q[1] * qk, Q[2] * qk, U.uQuiet.value.w);
    const to = [...a.map((v, i) => i < 3 ? v * f : v), thin ? .5 : 0, ...g, round ? 1 : 0, ...(k.layer === 'nerve' ? ROUND.behind : ROUND.shell), k.dark ? 1 : 0], from = [...P.flatMap(v => v.toArray()), U.uVeilC.value.w, ...U.uGlass.value.toArray(), ...U.uGlassE.value.toArray(), U.uWrap.value, U.uShell.value.x, U.uShell.value.y, U.uQuiet.value.w]; if(!ms || this.calm || to.every((v, i) => Math.abs(v - from[i]) < 1e-6)){ this.stop('clay'); put(to); return; } this.run('clay', ms, t => { const e = t * t * (3 - 2 * t); put(to.map((v, i) => from[i] + (v - from[i]) * e)); });
  }
  // Seen from near, the figure sinks into the light before it reaches the tool bar: whole above a, gone under b (css px from the top). null: it stands whole
  sink(r, ms = 400){ const u = this.pComp.u; if(r) this.sinks = r; const to = r ? 1 : 0, from = u.uSinkA.value; if(from === to){ this.invalidate(); return; } if(!ms){ this.stop('sink'); u.uSinkA.value = to; this.invalidate(); return; } this.run('sink', ms, t => u.uSinkA.value = from + (to - from) * ease(t)); }
  // The body beside a section: porcelain on the far side of a plane, nothing is cut away. split({ n: [0, 1, 0], d: 1.36 }), split(null). The plane follows on a spring
  split(o, now){ const w = this.U.uSplit.value; if(!o){ w.w = 1e9; this.cutting = false; this.invalidate(); return; } const turned = !this.cutting || w.x !== o.n[0] || w.y !== o.n[1] || w.z !== o.n[2]; w.set(o.n[0], o.n[1], o.n[2], 0); turned || now ? this.split_.set(o.d) : this.split_.to(o.d); w.w = this.split_.v; this.cutting = true; this.invalidate(); }
  // The plane itself: kind 'axial' a disc of 72 cm, 'sagittal' and 'coronal' an upright sheet; d in metres
  plane(o, now){ const u = this.pPlane.u, same = o && this.sheet === o.kind && u.uA.value > 0, from = u.uA.value; if(o){ this.sheet = o.kind; same && !now ? this.plane_.to(o.d) : this.plane_.set(o.d); } const to = o ? 1 : 0; if(now || from === to){ this.stop('plane'); u.uA.value = to; this.invalidate(); } else this.run('plane', 200, t => u.uA.value = from + (to - from) * ease(t)); }
  layPlane(){
    const u = this.pPlane.u, d = this.plane_.v, k = this.sheet, c = this.camera, disc = k === 'axial'; u.uRound.value = disc ? 1 : 0; u.uFill.value = disc ? .12 : .05; u.uW.value = (disc ? 1.5 : 0) * this.pr; u.uInk.value.set(...css(this.mode.dark ? '#7ea2ff' : '#1d5bff'), 1); u.uRes.value.set(this.fullW, this.fullH);
    // the disc is seen six degrees from above at every height, or it would shrink to a line where the camera stands
    if(disc){ const r = .3658, R = this.U.uR.value; u.uO.value.set(0, d, 0).addScaledVector(R, .0184); u.uX.value.copy(R).multiplyScalar(r); u.uY.value.copy(this.U.uU.value).multiplyScalar(r * 25 / 238); } else if(k === 'sagittal'){ u.uO.value.set(d, .8575, .01); u.uX.value.set(0, 0, .21); u.uY.value.set(0, .8775, 0); } else { u.uO.value.set(0, .8575, d); u.uX.value.set(.4, 0, 0); u.uY.value.set(0, .8775, 0); }
  }
  // The held part shows whole: what is porcelain and lies less than 4.5 cm in front of it gives way, before a small part less (a third of its length): a gland of the brain
  // would else stand as a spot of paint on the forehead. The amount follows the porcelain of each part, so it comes and goes with it
  through(on){ const m = this.model; if(on && m){ const l = []; for(let i = 0; i < m.N; i++) if(m.chT[i] < .5 && m.alT[i] > .01) l.push(i); this.U.uShow.value = this.give(l); this.U.uThin.value = m.id === 'body' && l.length ? m.thick(l) : 0; } else this.U.uShow.value = this.U.uThin.value = 0; if(m) m.body4(on); this.invalidate(); }
  give(list){ const P = this.model.parts; let s = 0; for(const i of list) s = Math.max(s, ...P[i].sz); return s ? Math.min(Stage.SHOW, Math.max(.0015, s * .35)) : Stage.SHOW; }
  // What floats (a scene, an organ, a foot seen from below) has no floor: it throws its outline softly down. Scenes do so by themselves
  float(on, ms = 300){ on = !!on; if(on === this.floats) return; this.floats = on; const from = this.soft, to = +on; if(!ms || this.calm){ this.stop('soft'); this.soft = to; this.invalidate(); return; } this.run('soft', ms, t => { this.soft = from + (to - from) * t; }); }
  // small, in css px and not in those of the screen: 6 to one point, 24 px of softness, 26 px down
  cast(st){
    const r = this.renderer, w = Math.ceil(this.cw / 6), h = Math.ceil(this.ch / 6), T = this.rtS ||= [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false })), go = (p, t) => { r.setRenderTarget(t); r.render(p.s, this.orth); }; if(T[0].width !== w || T[0].height !== h) for(const t of T) t.setSize(w, h);
    const u = this.pCast.u, v = this.pSoft.u; u.uT.value = this.rtC.texture; u.uOn.value = st.ghosts ? 1 : 0; u.uGhost.value = this.rtG ? this.rtG.texture : null; u.uDir.value.set(1 / w, 1 / h); go(this.pCast, T[0]); v.uT.value = T[0].texture; v.uDir.value.set(1 / w, 0); go(this.pSoft, T[1]); v.uT.value = T[1].texture; v.uDir.value.set(0, 1 / h); go(this.pSoft, T[0]);
  }
  // The parts that are out of the body: the bed they leave and their soft shadow on porcelain and ground are drawn from this list
  // all: the body keeps its colours, and the beds are dark in it as well. away: what is listed is not there at all (拿掉它): it has a bed and no shadow
  homeOf(list, { all, away } = {}){ this.out = list && list.length ? list : null; const m = this.model; if(m){ m.outs = this.out ? new Set(this.out) : null; } this.U.uAll.value = all ? 1 : 0; this.vacant = !!away; this.invalidate(); }
  // before the picture: the depth of the place they left, half as fine, and their outline, small and soft
  // Its picture is only as large as that place with room for the rim, a bed covers a twentieth of the window: 30 MB less on the card, point for point the same
  room0(m, c, w, h){
    const v = new THREE.Vector4(), M = new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), pad = 14 * w / this.cw; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for(const i of m.outs) for(let k = 0, j = i * 3, C = m.ce, s = m.parts[i].sz; k < 8; k++){ v.set(C[j] + (k & 1 ? s[0] : -s[0]) / 2, C[j+1] + (k & 2 ? s[1] : -s[1]) / 2, C[j+2] + (k & 4 ? s[2] : -s[2]) / 2, 1).applyMatrix4(M); if(v.w < 1e-4) return [0, 0, w, h]; const x = (v.x / v.w * .5 + .5) * w, y = (v.y / v.w * .5 + .5) * h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    x0 = Math.min(w - 1, Math.max(0, Math.floor(x0 - pad))); y0 = Math.min(h - 1, Math.max(0, Math.floor(y0 - pad))); x1 = Math.max(x0 + 1, Math.min(w, Math.ceil(x1 + pad))); y1 = Math.max(y0 + 1, Math.min(h, Math.ceil(y1 + pad)));
    const T = this.rtH, up = (n, most) => Math.min(most, Math.ceil(n / 128) * 128); let W = up(x1 - x0, w), H = up(y1 - y0, h); if(T && T.width >= W && T.height >= H && T.width <= w && T.height <= h && T.width * T.height <= W * H * 3){ W = T.width; H = T.height; } return [Math.min(x0, w - W), Math.min(y0, h - H), W, H];
  }
  outside(m, c){
    const r = this.renderer, U = this.U, w = this.rw, h = this.rh, a = Math.ceil(this.cw / 6), b = Math.ceil(this.ch / 6), lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }, go = (p, t) => { r.setRenderTarget(t); r.render(p.s, this.orth); }, v = this.pSoft.u;
    const [x, y, W, H] = this.room0(m, c, w, h); if(!this.rtH || this.rtH.width !== W || this.rtH.height !== H){ if(this.rtH){ this.rtH.depthTexture.dispose(); this.rtH.dispose(); } const d = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; this.rtH = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthTexture: d }); }
    if(!this.rtO || this.rtO[0].width !== a || this.rtO[0].height !== b){ if(this.rtO) for(const t of this.rtO) t.dispose(); this.rtO = [0, 1].map(k => new THREE.WebGLRenderTarget(a, b, { ...lin, depthBuffer: false, samples: k ? 0 : 4 })); }
    const show = U.uShow.value, thin = U.uThin.value; U.uHomeZ.value = U.uSoftT.value = null; U.uShow.value = U.uThin.value = 0; U.uHome.value = 1; r.setRenderTarget(this.rtH); r.setClearColor(0, 0); r.clear(); m.use('home', this.mFirst); const P = c.projectionMatrix, whole = P.clone(); P.premultiply(new THREE.Matrix4().set(w / W, 0, 0, (w - 2 * x) / W - 1, 0, h / H, 0, (h - 2 * y) / H - 1, 0, 0, 1, 0, 0, 0, 0, 1)); r.render(m.scene, c); P.copy(whole); U.uHomeR.value.set(x / w, y / h, w / W, h / H); U.uHome.value = 0;
    r.setRenderTarget(this.rtO[0]); r.clear(); if(!this.vacant){ m.use('home', this.mShade); r.render(m.scene, c); } v.uT.value = this.rtO[0].texture; v.uDir.value.set(1 / a, 0); go(this.pSoft, this.rtO[1]); v.uT.value = this.rtO[1].texture; v.uDir.value.set(0, 1 / b); go(this.pSoft, this.rtO[0]); U.uShow.value = show; U.uThin.value = thin; U.uHomeZ.value = this.rtH.depthTexture; U.uSoftT.value = this.rtO[0].texture;
  }
  // fade the figure out or in; resolves when done
  fadeTo(v, ms = 380){ return new Promise(ok => { const a = this.fade; this.fadeT = v; this.run('fade', ms, t => { this.fade = a + (v - a) * ease(t); this.fadeT = this.fade; }, () => { this.fade = this.fadeT = v; ok(); }); }); }

  drop(s){ for(const k of [...SET, 'rtI', 'rtF']) s[k] && (s[k].depthTexture && s[k].depthTexture.dispose(), s[k].dispose(), s[k] = null); }
  buildTargets(w, h){
    this.drop(this); if(this.spare) this.drop(this.spare); this.spare = null; this.paint(w, h);
    this.iw = Math.max(1, Math.round(this.cw || w)); this.ih = Math.max(1, Math.round(this.ch || h));
    this.rtI = new THREE.WebGLRenderTarget(this.iw, this.ih, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true });
    this.idBuf = new Uint8Array(this.iw * this.ih * 4); this.idValid = false;
  }
  // everything one picture of this size is put together from
  paint(w, h){
    this.w = w; this.h = h;
    const dt = (w, h) => { const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; return d; };
    const lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    const fine = (this.pr || 1) > 1.6 || w < this.fullW; // a dense screen, or a slow machine while things move, needs fewer samples per pixel, and none for the soft see-through pass
    this.rtC = new THREE.WebGLRenderTarget(w, h, { ...lin, type: THREE.HalfFloatType, samples: fine ? 2 : 4, depthTexture: dt(w, h) });
    { const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.rtD = new THREE.WebGLRenderTarget(a, b, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthTexture: dt(a, b) }); }
    this.mkGhost = () => this.rtG ||= new THREE.WebGLRenderTarget(this.w, this.h, { ...lin, type: THREE.HalfFloatType, samples: fine ? 0 : 4 });
    this.mkGlow = () => this.rtP ||= new THREE.WebGLRenderTarget(this.w >> 1 || 1, this.h >> 1 || 1, { ...lin, type: THREE.HalfFloatType, depthBuffer: false });
    const aw = Math.max(1, w >> 1), ah = Math.max(1, h >> 1);
    this.rtA = new THREE.WebGLRenderTarget(aw, ah, { ...lin, type: THREE.HalfFloatType, depthBuffer: false }); this.rtB = this.rtA.clone();
  }
  // a smaller picture while things move on a slow machine has its own set, so that starting and stopping costs no new memory each time
  size(w, h){
    if(w === this.w && h === this.h) return; const o = this.spare, mine = { w: this.w, h: this.h }; for(const k of SET) mine[k] = this[k];
    if(o && (w === this.fullW || this.w === this.fullW)){ for(const k of SET) this[k] = o[k]; this.w = o.w; this.h = o.h; this.spare = mine; } else if(this.w === this.fullW){ this.spare = mine; for(const k of SET) this[k] = null; this.paint(w, h); }
    clearTimeout(this.spareT); if(this.w === this.fullW) this.spareT = setTimeout(() => { if(this.w === this.fullW && this.spare){ this.drop(this.spare); this.spare = null; } }, 5000);   // a smaller set that has not been needed for five seconds is given back
    if(this.w === w && this.h === h) return; this.w = w; this.h = h; for(const k of ['rtC', 'rtG']) this[k] && this[k].setSize(w, h); for(const k of ['rtA', 'rtB', 'rtP']) this[k] && this[k].setSize(w >> 1 || 1, h >> 1 || 1); this.rtD.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
  }
  resize(){
    const r = this.canvas.getBoundingClientRect(); const cw = Math.max(1, r.width), ch = Math.max(1, r.height), pr = Math.min(devicePixelRatio || 1, this.maxPR, Math.max(1, Math.sqrt(4.2e6 / (cw * ch)))); // never more than about four million pixels
    { const e = this.eye, f = ch / (this.ch || ch); if(e.on){ e.v.set(e.t); e.s.fill(0); e.on = false; e.write(); } if(!this.free){ e.x *= cw / this.cw; e.y *= f; } e.foc = this.ch ? e.foc * f : ch / 2 / TAN; e.stale = true; }   // a page that places its figure says shot() again
    this.cw = cw; this.ch = ch; this.pr = pr;
    this.renderer.setPixelRatio(pr); this.renderer.setSize(cw, ch, false);
    this.fullW = Math.max(1, Math.round(cw * pr)); this.fullH = Math.max(1, Math.round(ch * pr));
    this.buildTargets(this.fullW, this.fullH); this.pace.reset(); this.updateLens(); this.invalidate();
  }
  // the middle of the room that panels leave
  mid(i = this.goal){ return [(i.l + this.cw - i.r) / 2, (i.t + this.ch - i.b) / 2]; }
  // how the lens stands: focal length and the place in the window that lies straight ahead
  lens(){ const c = this.camera, e = this.eye; c.fov = Math.atan(this.ch / 2 / e.foc) * 360 / Math.PI; c.aspect = this.cw / this.ch; c.setViewOffset(this.cw, this.ch, this.cw / 2 - e.x, this.ch / 2 - e.y, this.cw, this.ch); }
  // panels have moved, or the window is another one
  updateLens(){
    const g = this.goal; this.freeW = Math.max(80, this.cw - g.l - g.r); this.freeH = Math.max(80, this.ch - g.t - g.b);   // the camera aims for the room there will be, not for what a panel leaves that is still sliding
    const e = this.eye, m = this.mid(); if(this.free){ if(e.on){ e.t[3] = m[0]; e.t[4] = m[1]; } else { const a = this.mid(this.inset); e.x = a[0]; e.y = a[1]; e.stale = true; } } this.lens(); this.pool();
  }
  // goes the rest of the way to the middle of the free room while something else (a hand, a panel) moves too
  glide(){ let was = 0; return t => { const e = ease(t), k = was < 1 ? (e - was) / (1 - was) : 1, m = this.mid(), y = this.eye; was = e; if(this.free && !y.on){ y.x += (m[0] - y.x) * k; y.y += (m[1] - y.y) * k; y.stale = true; this.lens(); } this.camMoved = true; }; }
  // where the light falls on the ground: the axis of the page (css px), or the middle of the free room
  axis(x){ this.axisX = x; this.pool(); this.invalidate(); }
  pool(){ this.pComp.u.uC.value.set((this.axisX ?? this.mid(this.inset)[0]) / this.cw, .5); }
  setInset(o, animate = true){
    const n = { ...this.goal, ...o }, at = q => ['l', 'r', 't', 'b'].every(k => n[k] === q[k]); if(at(this.goal) && (animate || at(this.inset))) return; this.goal = n;
    if(!animate){ this.stop('inset'); this.inset = { ...n }; this.updateLens(); this.invalidate(); return; }
    const e = this.eye, g = this.goal, a = { ...this.inset }, go = this.glide(); this.freeW = Math.max(80, this.cw - g.l - g.r); this.freeH = Math.max(80, this.ch - g.t - g.b); if(this.free && e.on){ const m = this.mid(); e.t[3] = m[0]; e.t[4] = m[1]; } this.run('inset', 420, t => { const k = ease(t); for(const q in n) this.inset[q] = a[q] + (n[q] - a[q]) * k; go(t); this.pool(); });
  }
  setModel(m){
    this.model = m; if((m.card || 0) !== this.cards){ m.card = this.cards; m.layers.length && m.renew(); } this.U.uState.value = m.tex; this.U.uUnit.value = 1 / 1; this.tissueUniforms(m); this.pace.reset(); this.clay(0); this.float(m.id !== 'body', 0); this.invalidate();
  }

  // ---- camera --------------------------------------------------------------------------------------------------
  fitDistance(b, margin = 1.12, dir){
    const tan = TAN, kh = this.freeH / this.ch, kw = this.freeW / this.ch;
    // box seen from the chosen side: tighter than a sphere for tall figures
    const d = dir || new V3(0, 0, 1), up = Math.abs(d.y) > .95 ? new V3(0, 0, -1) : new V3(0, 1, 0), r = new V3().crossVectors(up, d).normalize(), u = new V3().crossVectors(d, r);
    const s = b.size, ext = v => Math.abs(v.x) * s[0] + Math.abs(v.y) * s[1] + Math.abs(v.z) * s[2];
    const w = ext(r) / 2, h = ext(u) / 2, dp = ext(d) / 2;
    return Math.max(h / (tan * kh), w / (tan * kw), .0001) * margin + dp;
  }
  // While nothing moves, what has not been shown yet goes on the card, a layer at a time: the first look at 血管 then costs no more than the second, and its numbers are not kept twice
  fill(){
    if(this.filling) return; const m = this.model, l = m && m.layers.find(l => l && !l.up); if(!l) return;
    this.filling = setTimeout(() => { this.filling = 0; if(this.raf || this.lost || this.interacting || this.six || this.model !== m || !l.g) return; const r = this.renderer; r.setRenderTarget(this.rtI); m.lift(l, this.mat('mId'), r, this.camera); r.setRenderTarget(null); this.fill(); }, 350);
  }
  // how much of a box lies in the free picture now (0 to 1) and how large it is there, as a share of the picture
  sees(b){
    const c = this.camera; c.updateMatrixWorld(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for(let k = 0; k < 8; k++){ const v = new V3(b.center[0] + (k & 1 ? .5 : -.5) * b.size[0], b.center[1] + (k & 2 ? .5 : -.5) * b.size[1], b.center[2] + (k & 4 ? .5 : -.5) * b.size[2]).applyMatrix4(c.matrixWorldInverse); if(v.z > -c.near) return { inside: 0, size: 1 }; v.applyMatrix4(c.projectionMatrix); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const cut = (a, e) => Math.max(0, Math.min(1, e) - Math.max(-1, a)) / Math.max(1e-9, e - a); return { inside: cut(x0, x1) * cut(y0, y1), size: Math.max((x1 - x0) / 2, (y1 - y0) / 2) };
  }
  // a wide figure moves aside for the tools on the right, as far as there is room on its left
  aside(b, d, D){
    const T = new V3(...b.center); if(!this.padR) return T; const up = Math.abs(d.y) > .95 ? new V3(0, 0, -1) : new V3(0, 1, 0), r = new V3().crossVectors(up, d).normalize(), s = b.size, px = this.ch / (2 * TAN * D), half = (Math.abs(r.x) * s[0] + Math.abs(r.y) * s[1] + Math.abs(r.z) * s[2]) / 2 * px;
    const k = Math.min(half + this.padR + 8 - this.freeW / 2, this.freeW / 2 - half - 4); return k > 0 ? T.addScaledVector(r, k / px) : T;
  }
  // the closest place from which every listed part is in the free picture, and the point to look at from there; padR: a strip on the right kept free for the tools
  closest(b, margin = 1.06, dir){
    if(!b.list || b.list.length < 2){ const D = this.fitDistance(b, margin, dir); return { T: this.aside(b, dir, D), D }; } const tan = TAN, ky = margin / (tan * this.freeH / this.ch), kx = margin / (tan * this.freeW / this.ch), kr = margin / (tan * Math.max(this.freeW * .5, this.freeW - 2 * this.padR) / this.ch), d = dir, up = Math.abs(d.y) > .95 ? new V3(0, 0, -1) : new V3(0, 1, 0), r = new V3().crossVectors(up, d).normalize(), u = new V3().crossVectors(d, r), M = b.m, P = M.parts, C = b.center; let a0 = -1e30, a1 = -1e30, b0 = -1e30, b1 = -1e30, z1 = -1e30;
    const e = (v, s) => Math.abs(v.x) * s[0] + Math.abs(v.y) * s[1] + Math.abs(v.z) * s[2]; for(const i of b.list){ const j = i * 3, s = P[i].sz, x = M.ce[j] + b.O[j] - C[0], y = M.ce[j+1] + b.O[j+1] - C[1], z = M.ce[j+2] + b.O[j+2] - C[2], px = x * r.x + y * r.y + z * r.z, py = x * u.x + y * u.y + z * u.z, pz = x * d.x + y * d.y + z * d.z, ex = e(r, s) / 2, ey = e(u, s) / 2, ez = e(d, s) / 2 * .5; a0 = Math.max(a0, (px + ex) * kr + pz + ez); a1 = Math.max(a1, (ex - px) * kx + pz + ez); b0 = Math.max(b0, (py + ey) * ky + pz + ez); b1 = Math.max(b1, (ey - py) * ky + pz + ez); z1 = Math.max(z1, pz + ez * 2); }
    const D = Math.max((a0 * kx + a1 * kr) / (kx + kr), (b0 + b1) / 2, z1 * 1.05, 1e-6); return { T: new V3(...C).addScaledVector(r, (a0 - a1) / (kx + kr)).addScaledVector(u, (b0 - b1) / 2 / ky), D };
  }
  // Puts a box into the middle of the free room. ms: 1 or less means at once, all else is left to the springs
  flyTo(b, { dir, margin, ms = 900, instant, tight } = {}){
    if(!b || ![...b.center, ...b.size, b.radius].every(Number.isFinite)){ console.warn('camera target without a finite centre, size and radius: ignored', JSON.stringify(b)); return; }
    const d = dir ? new V3(...dir).normalize() : this.heading(), at = tight && b.list ? this.closest(b, margin, d) : null, D = at ? at.D : this.fitDistance(b, margin, d); this.aimAt(b, at ? at.T : this.aside(b, d, D), D, dir, instant || ms <= 1);
  }
  fit(b, margin){ if(!b) return; const f = this.closest(b, margin, this.heading()); this.aimAt(b, f.T, f.D); }
  // to an exact earlier place: goTo(stage.place()), or a point to look at and a position
  goTo(target, pos, ms = 900){ if(target.v){ this.free = target.free; this.sink(target.sink, ms <= 1 ? 0 : 400); this.leave(); const v = target.v; this.eye.to({ p: v.slice(0, 3), at: this.free ? this.mid() : v.slice(3, 5), ppm: Math.exp(v[5]), look: v.slice(6, 9), dist: Math.exp(v[9]), dir: new V3().setFromSphericalCoords(1, v[11], v[10]).toArray() }, ms <= 1); this.invalidate('cam'); return; }
    const d = new V3().subVectors(pos, target), D = d.length(); this.aimAt(null, target, D, d.toArray(), ms <= 1); }
  place(){ if(this.eye.stale) this.eye.read(); return { v: Array.from(this.eye.t), free: this.free, sink: this.pComp.u.uSinkA.value > 0 ? this.sinks : null }; }
  leave(){ this.pivot = null; this.stop('lens'); }
  heading(){ const e = this.eye; return e.on ? new V3().setFromSphericalCoords(1, e.t[11], e.t[10]) : new V3().subVectors(this.camera.position, this.controls.target).normalize(); }
  aimAt(b, T, D, dir, now){ this.leave(); if(b) this.setRange(b); this.free = true; this.sink(null, now ? 0 : 400); const p = T.toArray ? T.toArray() : T; this.eye.to({ p, look: p, dist: D, ppm: this.ch / 2 / TAN / D, at: this.mid(), dir }, now); this.invalidate('cam'); }
  // The call for pages: the point p of the world stands at the place `at` of the window (css px), ppm css px to the metre, seen from dir. The body is seen from the
  // one distance of all its pictures. sink: [a, b], see sink(). how: 'move' or 'now'
  shot({ p = [0, 0, 0], at, ppm, dir, look, dist, sink = null }, how = 'move'){
    const body = !this.model || this.model.id === 'body', now = how === 'now'; this.shotP = p; if(![...p, ...at, ppm].every(Number.isFinite)){ console.warn('shot without a finite place: ignored'); return; } this.leave(); this.free = false; this.setRange({ radius: this.model ? this.model.unitScale() : 1 }); this.sink(sink, now ? 0 : 400);
    this.eye.to({ p, at, ppm, dir, look: look || (body ? MID : p), dist: dist || (body ? FAR : this.ch / 2 / TAN / ppm) }, now); this.invalidate('cam');
  }
  // the point the hand turns the figure round
  turnRound(){
    const T = this.controls.target, body = this.model && this.model.id === 'body', c = this.camera, [x, y] = this.centre || (this.free ? this.mid() : [this.axisX ?? this.eye.x, this.ch * .46]), D = c.position.distanceTo(T), near = this.eye.foc / D * (this.model ? this.model.unitScale() : 1) > this.ch * .62; c.updateMatrixWorld(); const ray = new V3(x / this.cw * 2 - 1, 1 - y / this.ch * 2, .5).unproject(c).sub(c.position).normalize(), f = new V3(); c.getWorldDirection(f);
    if(near){ const h = this.idValid && this.pick(x, y, 60); if(h) return h.point.clone(); } if(body){ const a = ray.x * ray.x + ray.z * ray.z, t = a > 1e-6 ? -(c.position.x * ray.x + c.position.z * ray.z) / a : 0; if(t > 0) return c.position.clone().addScaledVector(ray, t).setX(0).setZ(0); } return c.position.clone().addScaledVector(ray, D / ray.dot(f));   // the whole body turns round its own middle line
  }
  setRange(b){ const R = Math.max(b.radius, 1e-6); this.controls.minDistance = R * .033; this.controls.maxDistance = Math.max(R * 23, (this.model && this.model.def.radius || 1) * 14.8); }
  view(dir, ms = 700){ this.leave(); this.eye.to({ dir }, ms <= 1); this.invalidate('cam'); }   // look from a named side, same place and size
  // while the camera is on its way: where it is going (section.js paints for that place)
  get fly(){ const e = this.eye; if(!e.on) return null; const t = e.t; return { T1: new V3(t[6], t[7], t[8]), s1: new THREE.Spherical(Math.exp(t[9]), t[11], t[10]) }; }
  // named one-off animations (0..1)
  run(name, ms, f, done){ for(const a of this.anim) if(a.name === name) this.anim.delete(a); this.anim.add({ name, ms, f, done, t: 0 }); this.invalidate(); }
  stop(name){ for(const a of this.anim) if(a.name === name) this.anim.delete(a); }

  // One layer over another. In the see-through pass only the nearest surface shows, so two bodies that come and go in one another would tear holes into each
  // other. Instead the picture that stands (its passes are still there) is kept without its ground and lies over the new one for .34 s; the parts are there at once.
  cross(ms = 340){
    const m = this.model, u = this.pComp.u, W = this.was, r = this.renderer, now = performance.now(); if(this.lost || !W || W.m !== m || W.C !== this.rtC) return void (m.turned = false); m.land(); if(this.calm || u.uMix.value > 0 && now - this.crossed < 120) return; this.crossed = now;   // a hand on a slider: not a new picture for every step
    const t = new THREE.WebGLRenderTarget(this.rw, this.rh, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false }), old = this.rtW; u.uFlat.value = 1; r.setRenderTarget(t); r.render(this.pComp.s, this.orth); r.setRenderTarget(null); u.uFlat.value = 0; if(old) old.dispose();
    this.rtW = t; this.whence = W; u.uWas.value = t.texture; u.uMix.value = 1; this.run('cross', ms, k => { u.uMix.value = 1 - k * k * (3 - 2 * k); }, () => { u.uMix.value = 0; u.uWas.value = null; t.dispose(); if(this.rtW === t) this.rtW = null; });
  }
  // The picture that stands, as a canvas of its own laid exactly over the stage, without the ground: whoever wants it to stay while the stage goes on to something else takes it and removes it.
  // Its shadow and the light at its feet come along as a veil. The passes of the last picture are still there, so it is put together once more and copied on the card. null: there is no picture
  still(){
    const r = this.renderer, s = this.canvas; if(this.lost || r.getContext().isContextLost() || !this.was || this.was.C !== this.rtC) return null; if(this.half) this.draw(1);
    const u = this.pComp.u, F = this.fined === this.frame && this.rtF, was = u.uWas.value, c = document.createElement('canvas'), x = (c.width = s.width, c.height = s.height, c.getContext('2d')), show = p => { r.setRenderTarget(null); r.setViewport(0, 0, this.cw, this.ch); r.render(p.s, this.orth); if(this.pPlane.u.uA.value > 0){ this.layPlane(); r.render(this.pPlane.s, this.camera); } }; if(!x) return null;
    u.uFlat.value = F ? 3 : 2; if(F) u.uWas.value = F.texture; show(this.pComp); x.drawImage(s, 0, 0); u.uFlat.value = 0; u.uWas.value = was; if(F) this.pCopy.u.uT.value = F.texture; show(F ? this.pCopy : this.pComp);   // and the stage shows again what it showed
    c.className = 'still'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; c.remove = function(){ Element.prototype.remove.call(this); this.width = this.height = 1; }; s.after(c); return c;   // removed, it gives its memory back at once
  }
  // where the kept picture lies in the present one: the body is photographed from one place, so a zoom is a pure enlargement
  warp(){ if(this.whence.fix){ this.pComp.u.uWarp.value.set(1, 0, 0, 0); return; } const W = this.whence, e = this.eye, c = this.camera, p = this.project(W.T), k = W.k * c.position.distanceTo(this.controls.target) / e.foc, x = (W.x - p.x * k) / this.cw, y = 1 - W.y / this.ch - (1 - p.y / this.ch) * k; this.pComp.u.uWarp.value.set(k, x, y, Math.min(.15, Math.max(0, -x, -y, x + k - 1, y + k - 1))); }   // last: how far the window reaches beyond it

  // ---- loop ----------------------------------------------------------------------------------------------------
  invalidate(why){ this.dirty = true; if(why !== 'hi') this.fresh = true; if(why === 'cam') this.camMoved = true; if(!this.raf && !this.lost) this.raf = requestAnimationFrame(this.tick); }
  // A picture that stands is made four times more, each time moved by a part of a pixel, and all five are laid into one: edges and fine grain then have ten samples a point instead of two.
  // Every one of the four is seen at once, as the mean of all so far: the picture gets finer in four small steps while it comes to rest, not in one that the eye takes for a last jolt.
  // While something moves it costs nothing, and at rest nothing either once it is done; every new picture breaks it off
  refine(){
    cancelAnimationFrame(this.fineRaf); if(this.pace.scale < .7 || this.rw !== this.fullW || this.play || this.plain) return; const J = [[-.125, -.375], [.375, -.125], [.125, .375], [-.375, .125]], stamp = this.frame, r = this.renderer; let k = 0;
    const go = () => { if(this.raf || this.lost || this.frame !== stamp || this.interacting) return void (this.U.uSeed.value = 0); if(!k){ const u = this.pComp.u.uPart; r.setRenderTarget(this.fineT(this.rw, this.rh)); u.value = .99999; r.render(this.pComp.s, this.orth); u.value = 1; r.setRenderTarget(null); } /* the first of the five is the one that stands; less than 1: with how much of it is figure, still() asks for that */ this.U.uSeed.value = (k + 1) * .618034 % 1; Stage.prototype.draw.call(this, 1, { x: J[k][0], y: J[k][1], k, n: J.length }); this.U.uSeed.value = 0; if(++k < J.length) this.fineRaf = requestAnimationFrame(go); else { this.camera.updateProjectionMatrix(); this.emit('fine'); } };
    this.fineRaf = requestAnimationFrame(go);
  }
  fineT(w, h){ if(this.rtF && (this.rtF.width !== w || this.rtF.height !== h)){ this.rtF.dispose(); this.rtF = null; } return this.rtF ||= new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: false }); }
  tick(now){
    this.raf = 0; if(this.lost) return; const gap = now - (this.last || now); const dt = Math.min(.05, gap / 1000 || .016), go = this.calm ? 9 : dt; this.last = now;   // calm (less motion): whatever glides is there with the next picture
    let live = false; if(this.model && this.model.turned) this.six ? this.model.turned = false : this.cross();
    if(this.eye.step(go)){ live = this.camMoved = true; this.roll = null; } else { if(this.roll){ this.wheel(dt); live = true; } if(this.controls.update(dt)) live = true; }
    if(this.cutting && this.split_.step(go)){ this.U.uSplit.value.w = this.split_.v; live = true; } if(this.plane_.step(go)) live = true;
    for(const a of [...this.anim]){ a.t = Math.min(1, a.t + go * 1000 / a.ms); a.f(a.t); if(a.t >= 1){ this.anim.delete(a); a.done && a.done(); } live = true; }
    // the last step of a fade moves nothing any more, yet it still has to be drawn
    const M = this.model; if(M){ if(M.step(go)) live = true; if(M.touched){ M.touched = false; this.dirty = this.fresh = true; } }
    if(this.fade !== this.fadeT && ![...this.anim].some(a => a.name === 'fade')){ const d = this.fadeT - this.fade; this.fade = Math.abs(d) < .02 ? this.fadeT : this.fade + d * Math.min(1, go * 7); live = true; }
    if(this.play){ this.play(now / 1000, dt); live = true; }
    if(live || this.dirty){
      // adaptive resolution while things move
      const pace = this.pace, moves = live || this.camMoved; if(moves) this.wasLive || now - (this.movedAt || 0) < 500 ? pace.tick(now, this.pr, live && this.wasLive ? gap : 0) : pace.start(this.pr); this.scale = pace.scale; const q = !moves ? 1 : this.play ? Math.max(this.scale, .6) : this.scale; if(moves) this.movedAt = now;   // a slow hand moves the camera without anything being left to do here
      this.dirty = false; this.draw(q); pace.watch(q, live && this.wasLive ? gap : 0);
      const lit = !live && !this.fresh && this.idValid; this.fresh = false; if(lit) return;   // only a light went on: what lies under the pointer is still where it was
      this.idValid = false; this.wasLive = live; if(this.camMoved){ this.emit('move'); this.camAt = now; this.seen = false; } this.camMoved = false;
      if(this.play && !this.seen && !this.interacting && !this.eye.on && now - (this.camAt || 0) > 320 && this.model.def.id !== 'body'){ this.seen = true; this.peek(); }
    }
    // one tick for one picture: moving the camera above may have asked for the next one already
    if(live) this.raf ||= requestAnimationFrame(this.tick);
    else { clearTimeout(this.settleT); this.wasLive = false; const small = this.rw !== this.fullW;   // back to full size, on a slow machine only when the movement is really over
      this.settleT = setTimeout(() => small ? this.invalidate() : this.settle(), small ? this.interacting ? 260 : 90 : 60); }
  }
  // Several figures side by side, all of the one model, seen from one side: up to six live objects { on, x, y }. on: a Uint8Array with a number for every part, 0 it is not
  // there, 1 it is, 2 it stands as pale shell round the others, 3 it is there in the colour of a sheath (the figure of the fascia); x, y: where the point p of the last shot stands in the window for this figure (css px); z: so many metres nearer to the eye when two of them overlap (size and place stay). They are read anew
  // for every picture; whoever changes them says invalidate(). null: the one figure again. pick() and hits then say which figure, too: { part, fig }
  row(list){ if(!list && !this.six) return; this.six = list && list.length ? list.slice(0, 6) : null; this.idValid = false; if(this.six && this.model) for(const f of this.figs || []) f.rev = -1; this.invalidate(); }
  // the state of every figure: that of the model, but with its own parts; written anew only when something has changed
  lineUp(m, c, pxr, q){
    const F = this.figs ||= [], at = this.project(this.shotP || [0, 0, 0]), fr = new THREE.Frustum(), all = { ghosts: 0, backs: 0, tris: 0, area: 0, yields: 0, home: 0 }, al = m.al, T = m.alT, clears = m.clears;
    const way = c.getWorldDirection(new V3()); m.shell = 8; const going = this.six.some((o, k) => !F[k] || F[k].x !== o.x || F[k].y !== o.y); this.six.forEach((o, k) => {   // shell: a pale see-through skin may be off by half a point of the screen
      const f = F[k] ||= { al: null }; if(!f.al || f.al.length !== m.N){ f.al = new Float32Array(m.N); f.on = new Uint8Array(m.N).fill(9); f.lev = new Uint8Array(m.N); f.S = new Float32Array(m.S.length); f.tex && f.tex.dispose(); f.tex = new THREE.DataTexture(f.S, m.tex.image.width, m.tex.image.height, THREE.RGBAFormat, THREE.FloatType); f.tex.minFilter = f.tex.magFilter = THREE.NearestFilter; f.rev = -1; }
      let news = f.rev !== m.rev || f.m !== m; if(!news) for(let i = 0; i < m.N; i++) if(f.on[i] !== o.on[i]){ news = true; break; }
      if(news){ f.rev = m.rev; f.m = m; f.on.set(o.on); f.seen = null; f.sure = f.cut = false; f.S.set(m.S); for(let i = 0; i < m.N; i++){ const v = o.on[i], j = i * 24; f.al[i] = f.S[j+3] = !m.ready[i] ? 0 : v === 1 || v === 3 ? 1 : v === 2 ? .8 : 0; f.S[j+7] = Math.floor(f.S[j+7]) + (v > 1 ? .49 : 0); } f.sheet = o.on.includes(3); f.tex.needsUpdate = true; }
      if(f.sure && !news && f.way.dot(way) > .9999 !== !!f.cut){ f.cut = !f.cut; for(let i = 0; i < m.N; i++) if(!f.seen[i] && f.S[i*24+3] === 1) f.al[i] = f.cut ? 0 : 1; }
      f.x = o.x; f.y = o.y; f.dx = o.x - at.x; f.dy = o.y - at.y; f.z = o.z || 0; this.aside_(c, f, q); fr.setFromProjectionMatrix(this.pv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); m.al = m.alT = f.al;
      const s = m.slot(k, () => m.build(fr.planes, c.position, pxr, this.U.uClip.value, 0, this.tau * (this.rw < this.fullW ? this.pace.rough : going ? 2 : 1), f.lev, f.seen && f.way.dot(way) > .9999 ? f.seen : null)); f.backs = s.backs; all.backs += s.backs; all.tris += s.tris; all.area += s.area;
    }); m.shell = 0; m.al = al; m.alT = T; m.clears = clears; this.aside_(c, null, q); return all;
  }
  // moves the picture sideways as a shifted lens does: every figure is seen from the same side
  aside_(c, f, q){ const e = this.eye, x = f ? f.dx : 0, y = f ? f.dy : 0; c.setViewOffset(this.cw, this.ch, this.cw / 2 - e.x - x, this.ch / 2 - e.y - y, this.cw, this.ch); if(q){ c.projectionMatrix.elements[8] += 2 * q.x / this.rw; c.projectionMatrix.elements[9] += 2 * q.y / this.rh; } if(f && f.z){ const p = c.projectionMatrix.elements; p[14] += p[10] * f.z; } c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
  layRow(m, c, fine){
    const r = this.renderer, U = this.U, F = this.figs, n = this.six.length, wrap = U.uWrap.value, each = f => { for(let k = 0; k < n; k++){ this.aside_(c, F[k], fine); U.uState.value = F[k].tex; m.slot(k, () => f(F[k])); } }, go = (l, mat) => { m.use(l, mat); r.render(m.scene, c); }; U.uWrap.value = 1;
    const S = this.floor.mSheet; S.blending = THREE.CustomBlending; S.blendSrc = S.blendSrcAlpha = THREE.OneFactor; S.blendDst = S.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; m.blank(); each(() => { this.floor.lay(m.scene, c); r.render(m.scene, c); }); this.floor.lift(); S.blending = THREE.NormalBlending;   // the shadows first, one over the other
    if(F.some(f => f.backs)){ each(f => { if(f.backs){ go('back', this.mFirst); go('back', this.mBack); } }); r.clear(false, true, false); } const Q = [U.uPla.value, U.uPlaA.value, U.uPlaB.value], put = a => Q.forEach((q, i) => q.fromArray(a, i * 4)), was = Q.flatMap(q => q.toArray()), sheet = CLAY.sheet.map((x, i) => i < 3 && this.mode.dark ? x * .62 : x); each(f => { f.sheet && put(sheet); go('opaque', this.mOpaque); f.sheet && put(was); }); U.uWrap.value = wrap; U.uState.value = m.tex; this.aside_(c, null, fine);
  }
  planes(){
    const c = this.camera, m = this.model; c.updateMatrixWorld();
    if(this.six){ const D = c.position.distanceTo(this.midst ||= new V3(...MID)); c.near = Math.max(D - 1.25, D * .05); c.far = D + 1.25; c.updateProjectionMatrix(); this.U.uZ.value.set(c.near, c.far); return; }
    // near and far hug what is visible
    let n = 1e9, f = -1e9; const e = c.position, d = this.look ||= new V3(), H = m.pose, B = m.lean; c.getWorldDirection(d);
    for(let i = 0; i < m.N; i++){ if(m.al[i] < .004) continue; const j = i * 3, z = (m.ce[j] + m.off[j] - e.x) * d.x + (m.ce[j+1] + m.off[j+1] - e.y) * d.y + (m.ce[j+2] + m.off[j+2] - e.z) * d.z, R = m.rad[i] * 1.1; if(z - R < n) n = z - R; if(z + R > f) f = z + R;
      if(H || B){ const q = z + (H ? H[j] * d.x + H[j+1] * d.y + H[j+2] * d.z : 0) + (B ? B[j] * d.x + B[j+1] * d.y + B[j+2] * d.z : 0); if(q !== z){ if(q - R < n) n = q - R; if(q + R > f) f = q + R; } } }   // where a joint or a movement has taken it: a bent arm reaches far out towards the camera
    const S = m.unitScale(); if(f < 0){ n = S * .01; f = S * 4; }
    if(m.extraRange){ n = Math.min(n, m.extraRange(e, d)[0]); f = Math.max(f, m.extraRange(e, d)[1]); }
    c.near = Math.max(n - S * .01, f * .0008, S * 1e-5); c.far = f + S * .02 + this.U.uShow.value; c.updateProjectionMatrix();
    this.U.uZ.value.set(c.near, c.far);
  }
  // three.js puts the samples of a target together after EVERY render() and then gives them up (invalidateFramebuffer). Between the calls of one picture that is waste, and a card that draws in tiles may lose what it had drawn: so it happens once, when all is there
  gather(t, f){ const n = t.samples; if(!n) return f(); t.samples = 0; try { f(); } finally { t.samples = n; } this.renderer.render(this.none ||= new THREE.Scene(), this.orth); }
  // fine: one of the pictures of refine(): the same once more, moved by x, y points of the screen
  draw(q = 1, fine = null){
    const m = this.model; if(!m || !this.w) return; const r = this.renderer, c = this.camera, U = this.U;
    r.info.reset(); if((m.card || 0) !== this.cards){ m.card = this.cards; m.renew(); } this.half = !!fine; if(!fine){ this.planes(); this.frame++; }
    const w = Math.max(1, Math.round(this.fullW * q)), h = Math.max(1, Math.round(this.fullH * q)); this.rw = w; this.rh = h; this.size(w, h); if(fine){ c.updateProjectionMatrix(); c.projectionMatrix.elements[8] += 2 * fine.x / w; c.projectionMatrix.elements[9] += 2 * fine.y / h; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
    { const R = U.uR.value, Y = U.uU.value, B = U.uB.value, by = (o, r, u, b) => o.value.set(R.x * r + Y.x * u + B.x * b, R.y * r + Y.y * u + B.y * b, R.z * r + Y.z * u + B.z * b).normalize(); c.matrixWorld.extractBasis(R, Y, B); by(U.uL1, -.62, .72, .72); by(U.uL2, .92, .12, .55); by(U.uL3, -.5, .75, .45); }   // the lamps turn with the camera: they are the photographer's, not the sun
    const fr = this.fr ||= new THREE.Frustum(); fr.setFromProjectionMatrix(this.pv ||= new THREE.Matrix4()); this.pv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); fr.setFromProjectionMatrix(this.pv);
    const pxr = h / (2 * Math.tan(c.fov * Math.PI / 360));
    const st = this.stats = fine ? this.stats : this.six ? this.lineUp(m, c, pxr) : m.build(fr.planes, c.position, pxr, U.uClip.value, U.uClipN.value, this.tau * (q < 1 ? this.pace.rough : 1), m.lev, this.op ? null : this.sight.of(m, c.position));
    const show = U.uShow.value; if(fine && show > 0) U.uShow.value = show + (fine.k / (fine.n - 1) - .5) * 2 * c.position.distanceTo(this.controls.target) / this.eye.foc;   /* where a held part goes under a deeper cover its edge is soft: each of the pictures lets it through a little farther */
    U.uRes.value.set(w, h); U.uState.value = m.tex; U.uPxr.value = this.ch / (2 * Math.tan(c.fov * Math.PI / 360));
    U.uEven.value = m.id === 'body' ? 1 : 0; U.uDepth.value = null;
    U.uPxl.value.set(1 / this.cw, 1 / this.ch); const out = m.outs && st.home > 0; if(out){ this.outside(m, c); U.uBed.value = Math.min(1, Math.max(0, (Math.max(...[...m.outs].map(i => m.thick([i]))) * this.eye.foc / c.position.distanceTo(this.controls.target) - 3) / 5)); } U.uOut.value = out ? 1 : 0;   /* the place of a thin vessel or nerve is a hair: dark, it would look like dirt */ this.floor.update(m); r.setRenderTarget(this.rtC); r.setClearColor(0, 0); r.clear(); this.gather(this.rtC, () => { if(this.six) this.layRow(m, c, fine); else { this.floor.lay(m.scene, c); const part = () => { r.render(m.scene, c); this.floor.lift(); }; if(st.backs){ m.use('back', this.op ? this.op.mats.cFirst : this.mat('mFirst')); part(); m.use('back', this.mat('mBack')); r.render(m.scene, c); r.clear(false, true, false); }
    const two = st.area > (this.eager ? 3 : 8) * st.tris; if(two){ m.use('opaque', this.mat('mFirst')); part(); if(this.op) this.op.lay('cFirst', c); m.use('opaque', this.op ? this.op.mats.mRest : this.mRest); } else m.use('opaque', this.mat('mOpaque')); part(); if(this.op) this.op.lay(two ? 'cRest' : 'cOpaque', c); if(m.extra.children.length) r.render(m.extra, c); } });
    U.uDepth.value = this.rtC.depthTexture; U.uShow.value = show;
    // ambient occlusion
    const on = this.pComp.u.uOn.value; on.set(0, 0, 0, 0);
    if(this.useAO !== false){
      const u = this.pAO.u; u.uPI.value.copy(c.projectionMatrixInverse); u.uPx.value.set(1 / w, 1 / h); u.uPs.value = 1 / (2 * Math.tan(c.fov * Math.PI / 360));
      const dist = c.position.distanceTo(this.controls.target); u.uRad.value = Math.min(dist * .062, m.unitScale() * .16);
      const go = (p, t) => { r.setRenderTarget(t); r.render(p.s, this.orth); };
      // the depth of every second pixel cannot be told from all of it; with every fourth the shading beside thin vessels flickers as soon as the camera creeps
      const k = 2, kw = Math.ceil(w / k), kh = Math.ceil(h / k); u.uCell.value.set(k, kw - 1, kh - 1); this.rtD.viewport.set(0, 0, kw, kh); go(this.pCoarse, this.rtD); u.uCoarse.value = this.rtD.depthTexture; go(this.pAO, this.rtA); this.pBlur.u.uT.value = this.rtA.texture; this.pBlur.u.uDir.value.set(1 / this.rtA.width, 0); go(this.pBlur, this.rtB);
      this.pBlur.u.uT.value = this.rtB.texture; this.pBlur.u.uDir.value.set(0, 1 / this.rtA.height); go(this.pBlur, this.rtA); if(this.op && this.op.faint) this.op.lift(c); on.x = 1;
    }
    if(st.ghosts){ this.mkGhost(); if(this.rtG.width !== w || this.rtG.height !== h) this.rtG.setSize(w, h);
      r.setRenderTarget(this.rtG); r.setClearColor(0, 0); r.clear(); this.gather(this.rtG, () => { m.use('ghost', this.mat('mGhostZ')); r.render(m.scene, c); m.use('ghost', this.mat('mGhost')); r.render(m.scene, c); }); on.y = 1; }
    if(m.glow && m.glow.visible){ this.mkGlow(); r.setRenderTarget(this.rtP); r.setClearColor(0, 0); r.clear(); r.render(m.glowScene, c); on.w = 1; }
    this.was = { m, C: this.rtC, T: this.controls.target.clone(), x: this.eye.x, y: this.eye.y, k: this.eye.foc / c.position.distanceTo(this.controls.target) }; if(this.rtW) this.warp();
    // so soft that nobody sees it come one picture late: while things move only every second picture has it made anew, and the last one always
    if(this.soft > 0 && !fine){ if(this.castAt !== this.frame - 1 || this.castM !== m || this.castW !== this.cw + this.ch / 1e4){ this.cast(st); this.castAt = this.frame; this.castM = m; this.castW = this.cw + this.ch / 1e4; } else this.invalidate('hi'); } const u = this.pComp.u; u.uSoft.value.set(this.soft * (this.mode.dark ? .5 : .14), 26 / this.ch, this.mode.dark ? 0 : 1, 0); u.uSoftT.value = this.rtS ? this.rtS[0].texture : null; if(out){ u.uSoft.value.x = this.mode.dark ? .5 : .14; u.uSoftT.value = this.rtO[0].texture; }
    { const k = this.mode.dark && m.id === 'body' && !this.six ? this.floor.a.value * Math.min(1, Math.max(0, c.position.y / .4)) : 0; u.uFeetA.value = k * .072; if(k > 0){ const f = this.project([0, this.floorAt || 0, .02]), s = this.eye.foc / c.position.distanceTo(this.controls.target) / 428; u.uFeet.value.set(f.x / this.cw, 1 - (f.y - 9 * s) / this.ch, this.cw / (160 * s), this.ch / (s * Math.max(25, 170 * c.matrixWorld.elements[9]))); } } u.uColor.value = this.rtC.texture; u.uAO.value = this.rtA.texture; u.uGhost.value = this.rtG ? this.rtG.texture : null; u.uGlow.value = this.rtP ? this.rtP.texture : null;
    u.uPx.value.set(1 / this.cw, 1 / this.ch); u.uFade.value = this.fade; if(this.sinks) u.uSink.value.set(this.sinks[0] / this.ch, this.sinks[1] / this.ch);
    if(fine){ const F = this.fineT(w, h), M = this.pComp.m; r.setRenderTarget(F); M.blending = THREE.CustomBlending; M.blendSrc = M.blendSrcAlpha = THREE.OneFactor; M.blendDst = M.blendDstAlpha = THREE.OneMinusConstantAlphaFactor; u.uPart.value = M.blendAlpha = 1 / (fine.k + 2); r.render(this.pComp.s, this.orth); M.blending = THREE.NormalBlending; u.uPart.value = 1;
      this.pCopy.u.uT.value = F.texture; if(fine.k === fine.n - 1){ this.half = false; this.fined = this.frame; } }
    r.setRenderTarget(null); r.setViewport(0, 0, this.cw, this.ch); r.render(fine ? this.pCopy.s : this.pComp.s, this.orth); if(this.pPlane.u.uA.value > 0){ this.layPlane(); r.render(this.pPlane.s, c); } if(fine) return;
    this.emit('drawn', st); this.lod.poke(); if(!this.warmed){ this.warmed = true; const go = (L, ms) => setTimeout(() => this.lost || this.warm(L), ms); go([this.mFirst, this.mRest, this.mId, this.mBack, this.mGhostZ, this.mGhost, this.pPlane.m], 300); go(PARTS.map(k => this.cutM[k]), 1500); }
  }
  // size of a pixel of the screen on the front of a box, seen from where the opening view sees it
  homePixel(b, margin = 1.1, dir = [0, 0, 1]){ const d = new V3(...dir).normalize(), D = this.fitDistance(b, margin, d), dp = (Math.abs(d.x) * b.size[0] + Math.abs(d.y) * b.size[1] + Math.abs(d.z) * b.size[2]) / 2; return Math.max(D - dp, D * .3) * 2 * TAN / this.fullH; }

  // What lies in front of the given parts, seen from where the camera is about to go: small id pictures, one after
  // another, each without the covers found before, until the parts lie open. The list has a number with it, .seen: how much of the parts is free then (0 … 1).
  // On the body the eye stands where it stands in the picture, FAR away, and only the frame closes in on the parts: from nearer everything that lies between would be behind the eye and not be found.
  covers(list, b, dir, margin, { share = .015, enough = .9, max = 26 } = {}){
    const m = this.model, r = this.renderer; if(!m || this.lost || !list.length) return Object.assign([], { seen: 1 });
    const W = 256, H = W, t = new V3(...b.center), d = new V3(...dir).normalize(), body = m.id === 'body', c = this.coverCam ||= new THREE.PerspectiveCamera(); c.up.set(0, 1, 0);
    if(body){ c.position.set(...MID).addScaledVector(d, FAR); const D = c.position.distanceTo(t); c.near = D - 1.4; c.far = D + 1.4; c.lookAt(t); const s = b.size, R = new V3(1, 0, 0).applyQuaternion(c.quaternion), Y = new V3(0, 1, 0).applyQuaternion(c.quaternion), e = v => (Math.abs(v.x) * s[0] + Math.abs(v.y) * s[1] + Math.abs(v.z) * s[2]) / 2 * 1.08, w = Math.max(e(R), .001), h = Math.max(e(Y), .001); c.fov = Math.atan(h / D) * 360 / Math.PI; c.aspect = w / h; }
    else { const D = this.fitDistance(b, margin, d); c.fov = Math.atan(TAN * this.freeH / this.ch) * 360 / Math.PI; c.aspect = this.freeW / this.freeH; c.near = D * .03; c.far = D + b.radius * 4; c.position.copy(t).addScaledVector(d, D); c.lookAt(t); } c.updateProjectionMatrix(); c.updateMatrixWorld();
    if(!this.rtV){ this.rtV = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true }); this.vBuf = new Uint8Array(W * H * 4); }
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)), px = H / (2 * Math.tan(c.fov * Math.PI / 360)) / Math.min(1, c.aspect), B = this.vBuf, mine = new Set(list), was = m.al.slice(), pd = m.pickDim, zx = this.U.uZ.value.clone(), out = [], show = this.U.uShow.value, thin = this.U.uThin.value, S = m.S, tint = new Float32Array(m.N);
    m.pickDim = true; this.U.uZ.value.set(c.near, c.far); this.U.uState.value = m.tex; for(let i = 0; i < m.N; i++){ m.al[i] = mine.has(i) ? 1 : 0; const o = i * 24 + 7; tint[i] = S[o]; S[o] = Math.floor(S[o]) + (mine.has(i) ? 0 : .49); } this.U.uShow.value = this.give(list); this.U.uThin.value = 0; m.tex.needsUpdate = true;   // what lies close over the parts will let them through: that is no cover
    const shot = () => { m.build(fr.planes, c.position, px, this.U.uClip.value, 0, this.tau); r.setRenderTarget(this.rtV); r.setClearColor(0, 0); r.clear(); m.use('id', this.mat('mId')); r.render(m.scene, c); r.readRenderTargetPixels(this.rtV, 0, 0, W, H, B); };
    try {
      shot(); const at = []; for(let o = 0; o < B.length; o += 4) if(B[o] | B[o+1]) at.push(o);
      if(at.length) for(let i = 0; i < m.N; i++) if(!mine.has(i)) m.al[i] = m.alT[i] > (body ? .99 : .5) ? 1 : 0; out.seen = at.length ? 0 : 1;
      for(let n = 0; n < 14 && at.length && out.length < max; n++){
        shot(); const by = new Map(); let seen = 0; for(const o of at){ const i = (B[o] | B[o+1] << 8) - 1; if(i < 0) continue; if(mine.has(i)) seen++; else by.set(i, (by.get(i) || 0) + 1); } out.seen = seen / at.length;
        const L = [...by].filter(([, k]) => k >= Math.max(2, at.length * share)).sort((x, y) => y[1] - x[1]); if(seen >= at.length * enough || !L.length) break; for(const [i] of L.slice(0, max - out.length)){ out.push(i); m.al[i] = 0; }
      }
    } finally { m.al.set(was); for(let i = 0; i < m.N; i++) S[i * 24 + 7] = tint[i]; m.tex.needsUpdate = true; this.U.uShow.value = show; this.U.uThin.value = thin; m.pickDim = pd; this.U.uZ.value.copy(zx); r.setRenderTarget(null); m.moving = true; this.invalidate(); }
    return out;
  }

  // ---- picking -------------------------------------------------------------------------------------------------
  async settle(){
    const m = this.model; if(!m || this.raf || this.lost) return;
    const r = this.renderer, stamp = this.frame; this.layIds(m); const cap = this.section && this.section.ids(); if(cap) r.render(cap, this.camera); r.setRenderTarget(null);
    try { await r.readRenderTargetPixelsAsync(this.rtI, 0, 0, this.iw, this.ih, this.idBuf); } catch(e){ return; }
    if(stamp !== this.frame) return;
    // see-through bodies (cytoplasm, cornea ...) are picked where nothing lies inside them
    if(m.clears && !this.six){
      if(!this.rtK || this.rtK.width !== this.iw || this.rtK.height !== this.ih){ this.rtK && this.rtK.dispose(); this.rtK = this.rtI.clone(); this.kBuf = new Uint8Array(this.iw * this.ih * 4); }
      r.setRenderTarget(this.rtK); r.setClearColor(0, 0); r.clear(); m.use('clear', this.mat('mId')); r.render(m.scene, this.camera); r.setRenderTarget(null);
      try { await r.readRenderTargetPixelsAsync(this.rtK, 0, 0, this.iw, this.ih, this.kBuf); } catch(e){ return; } if(stamp !== this.frame) return;
      const a = this.idBuf, b = this.kBuf, k = (this.U.uZ.value.y - this.U.uZ.value.x) / 65535;
      for(let o = 0; o < b.length; o += 4){ const s = b[o] | b[o+1] << 8; if(!s) continue; const t = a[o] | a[o+1] << 8, zs = b[o+2] << 8 | b[o+3], zo = a[o+2] << 8 | a[o+3]; if(!t || (zs < zo && (zo - zs) * k > m.rad[s-1] * 1.7)){ a[o] = b[o]; a[o+1] = b[o+1]; a[o+2] = b[o+2]; a[o+3] = b[o+3]; } }
    }
    if(this.six) this.spot(m); this.idValid = true; this.emit('settled'); this.sight.poke(); this.fill(); if(!this.raf) this.refine();
  }
  // Which parts of the figures show from here: the picture of the numbers says it. The others are drawn coarser from then on, until the row is seen from another side, and not at all where every figure stood free: from this side nothing can bring them out
  spot(m){
    const F = this.figs; if(!F) return;   /* the row was asked for, but its first picture is still to come */ const way = this.camera.getWorldDirection(new V3()), B = new Uint32Array(this.idBuf.buffer, this.idBuf.byteOffset, this.idBuf.length >> 2); for(const f of F){ if(f.seen && f.way.dot(way) > .9999) continue; f.seen = new Int32Array(m.N); f.seen.far = 1; f.way = way; f.new = true; f.sure = f.cut = false; } const X = this.six.filter(o => o.on.includes(1) || o.on.includes(3)).map(o => o.x).sort((a, b) => a - b), free = X.every((x, i) => !i || x - X[i-1] > .55 * this.eye.foc / this.camera.position.distanceTo(this.midst)); if(free) for(const f of F) if(!f.sure){ f.sure = true; f.seen.fill(0); f.new = true; }
    let last = 0, late = 0; for(let q = 0; q < B.length; q++){ const v = B[q] & 65535; if(v === last) continue; last = v; if(!v) continue; const k = v - 1 >> 12, i = v - 1 & 4095, f = F[k]; if(f && !f.seen[i]){ f.seen[i] = -1; if(!f.new && f.lev[i]) late++; } } for(const f of F) f.new = false; if(late) this.invalidate();
  }
  // the picture of the numbers
  layIds(m){ const r = this.renderer, c = this.camera, U = this.U; r.setRenderTarget(this.rtI); r.setClearColor(0, 0); r.clear(); if(!this.six){ m.use('id', this.mat('mId')); r.render(m.scene, c); return; } this.six.forEach((o, k) => { const f = this.figs && this.figs[k]; if(!f) return; this.aside_(c, f); U.uState.value = f.tex; U.uFig.value = k; m.slot(k, () => { m.use('id', this.mId); r.render(m.scene, c); }); }); U.uFig.value = 0; U.uState.value = m.tex; this.aside_(c, null); }
  // names come back while an animation runs, as soon as the camera rests
  async peek(){
    const m = this.model, r = this.renderer, at = this.camAt; if(!m || this.lost) return; this.layIds(m); const cap = this.section && this.section.ids(); if(cap) r.render(cap, this.camera); r.setRenderTarget(null);
    try { await r.readRenderTargetPixelsAsync(this.rtI, 0, 0, this.iw, this.ih, this.idBuf); } catch(e){ return; } if(at !== this.camAt || this.model !== m || !this.play) return; this.idValid = true; this.emit('settled'); this.idValid = false;
  }
  // the same, while something is moving: one id picture on demand (stalls for a few milliseconds, so only for clicks)
  pickNow(x, y, reach = 6){
    const m = this.model; if(!m || this.lost) return null; if(this.idValid) return this.pick(x, y, reach);
    const r = this.renderer; this.layIds(m); const cap = this.section && this.section.ids(); if(cap) r.render(cap, this.camera);
    if(m.clears){ /* see-through bodies count only when nothing solid is hit */ }
    r.readRenderTargetPixels(this.rtI, 0, 0, this.iw, this.ih, this.idBuf); r.setRenderTarget(null); this.idValid = true; const h = this.pick(x, y, reach); this.idValid = false; return h;
  }
  // nearest part to a CSS pixel; small parts get a wider catch radius
  pick(x, y, reach = 5){
    if(!this.idValid || this.pComp.u.uSinkA.value > .5 && y > this.sinks[1]) return null; const W = this.iw, H = this.ih, b = this.idBuf, at = (px, py) => { if(px < 0 || py < 0 || px >= W || py >= H) return -1; const o = ((H - 1 - py) * W + px) * 4; return (b[o] | b[o+1] << 8) - 1; };
    x = Math.round(x); y = Math.round(y); let hit = at(x, y), px = x, py = y;
    if(hit < 0) out: for(let r = 1; r <= reach; r++) for(let a = 0; a < 16; a++){ const qx = Math.round(x + Math.cos(a * .3927) * r), qy = Math.round(y + Math.sin(a * .3927) * r), h = at(qx, qy); if(h >= 0){ hit = h; px = qx; py = qy; break out; } }
    if(hit < 0) return null; if(this.six){ const k = hit >> 12, f = this.figs[k]; return { part: hit & 4095, fig: k, point: this.worldAt(px, py, f.dx, f.dy), x: px, y: py }; } return { part: hit, point: this.worldAt(px, py), x: px, y: py };
  }
  worldAt(px, py, dx = 0, dy = 0){
    const o = ((this.ih - 1 - py) * this.iw + px) * 4, b = this.idBuf, z = (b[o+2] << 8 | b[o+3]) / 65535, d = this.U.uZ.value.x + z * (this.U.uZ.value.y - this.U.uZ.value.x), c = this.camera;
    const v = new V3((px - dx + .5) / this.iw * 2 - 1, 1 - (py - dy + .5) / this.ih * 2, .5).unproject(c).sub(c.position), f = new V3(); c.getWorldDirection(f); return v.multiplyScalar(d / v.dot(f)).add(c.position);
  }
  project(p){ const v = new V3(p[0] ?? p.x, p[1] ?? p.y, p[2] ?? p.z).project(this.camera); return { x: (v.x * .5 + .5) * this.cw, y: (.5 - v.y * .5) * this.ch, z: v.z }; }
  // metres from top to bottom of the free room, at the target distance
  span(){ return this.ch / this.eye.foc * this.camera.position.distanceTo(this.controls.target) * (this.freeH / this.ch) * (this.model ? this.model.unit : 1); }
}
Stage.SHOW = .045;   // metres of porcelain that a held part shows through: the upper tendon of 股直肌 lies 4 cm behind the front of its neighbours
