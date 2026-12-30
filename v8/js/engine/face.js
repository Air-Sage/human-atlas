// Paints the cut face on the graphics card. The picture at rest is painted by a 2D canvas (section.js), which is the finest but takes a
// tenth of a second for a cut through the whole body; while the plane or the parts move, this does the same in one or two milliseconds.
// An outline becomes a fan of triangles that counts in the stencil how often it runs round a pixel; what is not zero is inside. The line
// along the inside of an outline and the filling are then painted where the stencil says so, and wipe it on the way. Shapes whose
// boxes do not touch share one pass, so a few dozen passes do for hundreds of parts.
const PW = 2048, IW = 256, IT = 5, RW = 256;   // points per row, shapes per row, texels per shape, steps of a colour ramp
const HEAD = /* glsl */`#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
`, DATA = /* glsl */`uniform sampler2D uP, uI; uniform vec4 uBox;
vec4 pt(int i){ return texelFetch(uP, ivec2(i & ${PW - 1}, i >> 11), 0); } vec4 it(int i, int k){ return texelFetch(uI, ivec2((i & ${IW - 1}) * ${IT} + k, i >> 8), 0); }
vec4 put(vec2 p){ return vec4((p - uBox.xy) * uBox.zw - 1., 0., 1.); } const vec4 NO = vec4(2., 2., 2., 1.);
`;
// The grain is far finer than a pixel and must not be smoothed away: it is read once for every pixel of the picture that will stand here at rest (uCell: corner, size).
const GRID = 'uniform vec3 uCell; vec2 cell(vec2 p){ if(uCell.z > 0.) p = uCell.xy + (floor((p - uCell.xy) / uCell.z) + .5) * uCell.z; return vec2(p.x, -p.y); }\n';
const fanV = HEAD + DATA + /* glsl */`void main(){ int s = gl_VertexID / 3, v = gl_VertexID % 3; vec4 a = pt(s); if(a.w < .5){ gl_Position = NO; return; } vec4 b = it(int(a.z), 0); gl_Position = put(v == 0 ? (b.xy + b.zw) * .5 : v == 1 ? a.xy : pt(s + 1).xy); }`,
fanF = HEAD + 'out vec4 o; void main(){ o = vec4(0.); }',
// uKind 0: the box of a shape; 1: the line on the inside of its outline; 2: a line by itself. Lines have round corners (two triangles each).
paintV = HEAD + DATA + /* glsl */`uniform int uKind; out vec2 vP; flat out vec4 vF, vL, vG, vR;
void main(){ int n; vec2 p; if(uKind == 0){ n = gl_VertexID / 6; int v = gl_VertexID % 6; vec4 b = it(n, 0); p = vec2(v == 1 || v == 2 || v == 4 ? b.z : b.x, v == 2 || v == 4 || v == 5 ? b.w : b.y); }
  else { int s = gl_VertexID / 12, v = gl_VertexID % 12; vec4 a = pt(s), b = pt(s + 1); if(a.w < .5 || (v > 5 && a.w < 1.5)){ gl_Position = NO; return; } n = int(a.z); float w = it(n, 3).x; vec2 d = b.xy - a.xy; float l = length(d); if(l <= 0.){ gl_Position = NO; return; } d /= l; vec2 m = vec2(-d.y, d.x) * w;
    if(v < 6) p = (v == 1 || v == 2 || v == 4 ? b.xy : a.xy) + (v == 2 || v == 4 || v == 5 ? m : -m);
    else { vec2 e = pt(s + 2).xy - b.xy; float k = length(e); if(k <= 0.){ gl_Position = NO; return; } e /= k; vec2 q = vec2(-e.y, e.x) * w; if(d.x * e.y - d.y * e.x > 0.){ m = -m; q = -q; } vec2 h = m + q; float t = length(h); h = t > w * .02 ? h / t * w : d * w; p = b.xy + (v == 6 || v == 9 ? vec2(0.) : v == 7 ? m : v == 11 ? q : h); } }
  vP = p; vF = it(n, 1); vL = it(n, 2); vG = it(n, 3); vR = it(n, 4); gl_Position = put(p); }`,
paintF = HEAD + /* glsl */`in vec2 vP; flat in vec4 vF, vL, vG, vR; uniform int uKind; uniform sampler2DArray uGrain; uniform sampler2D uRamp; uniform float uRamps; out vec4 o;
${GRID}vec4 over(vec4 a, vec4 b){ return a + b * (1. - a.a); }
void main(){
  if(uKind == 2){ o = vec4(vL.rgb * vL.a, vL.a); return; } float hi = floor(vG.z / 16.), g = vG.z - hi * 16. - 1.;
  vec4 c = vec4((vG.w >= 0. ? texture(uRamp, vec2(((dot(vP, vR.xy) - vR.z) * vR.w * ${RW - 1}. + .5) / ${RW}., (vG.w + .5) / uRamps)).rgb : vF.rgb) * vF.a, vF.a);
  if(g >= 0.) c = over(textureLod(uGrain, vec3(cell(vP), 0.) * vG.y + vec3(0., 0., g), 0.), c);
  if(uKind == 1) c = over(vec4(vL.rgb * vL.a, vL.a), c); if(hi > 0.) c = over(vec4(.1137, .3569, 1., 1.) * .3, c); o = c;
}`,
// what fills the body under the skin: a small picture of the inside, and the grain of fat
bedV = HEAD + /* glsl */`uniform vec4 uBox; out vec2 vU, vP; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vU = q; vP = uBox.xy + q * 2. / uBox.zw; gl_Position = vec4(q * 2. - 1., 0., 1.); }`,
bedF = HEAD + /* glsl */`in vec2 vU, vP; uniform sampler2D uBed; uniform sampler2DArray uGrain; uniform vec3 uGr; out vec4 o; ${GRID}void main(){ vec2 s = vec2(textureSize(uBed, 0)), q = (2. + vec2(vU.x, 1. - vU.y) * (s - 4.)) / s; float a = min(1., 4.5 * texture(uBed, q).r); vec4 g = textureLod(uGrain, vec3(cell(vP), 0.) * uGr.x + vec3(0., 0., uGr.y), 0.); o = vec4(g.rgb + vec3(.9569, .9255, .8706) * (1. - g.a), 1.) * (1. - a); }`;

// Points of outline q as shape id, written to P from place p on; e: points nearer to the last one than this are left out. A ring ends with its first two points again.
function ring(P, p, q, id, e){ const m = q.length; let a = q[0], b = q[1], s = p; P[p] = a; P[p+1] = b; P[p+2] = id; P[p+3] = 2; p += 4; for(let i = 2; i < m; i += 2){ const x = q[i], y = q[i+1], dx = x - a, dy = y - b; if(dx * dx + dy * dy < e) continue; P[p] = a = x; P[p+1] = b = y; P[p+2] = id; P[p+3] = 2; p += 4; } for(let k = 0; k < 2; k++, s += 4){ P[p] = P[s]; P[p+1] = P[s+1]; P[p+2] = id; P[p+3] = 0; p += 4; } return p; }
function line(P, p, q, id, e){ const m = q.length; let a = q[0], b = q[1]; const s = p; P[p] = a; P[p+1] = b; P[p+2] = id; P[p+3] = 2; p += 4; for(let i = 2; i < m; i += 2){ const x = q[i], y = q[i+1], dx = x - a, dy = y - b; if(dx * dx + dy * dy < e && i < m - 2) continue; P[p] = a = x; P[p+1] = b = y; P[p+2] = id; P[p+3] = 2; p += 4; } P[p-1] = 0; if(p - s > 4) P[p-5] = 1; return p; }

// Which shapes can be painted together: each gets the first pass after all those below it that its box touches. Kept with the list, because the flat plate shows the same one.
let VB = new Float64Array(1024), VL = new Int32Array(256);
function passes(L){
  const n = L.length; if(VL.length < n){ VB = new Float64Array(n * 8); VL = new Int32Array(n * 2); } const B = VB, V = VL; let top = -1, need = 0, u0 = 1e30, v0 = 1e30, u1 = -1e30, v1 = -1e30; for(const s of L){ const b = s.box; if(b[0] < u0) u0 = b[0]; if(b[1] < v0) v0 = b[1]; if(b[2] > u1) u1 = b[2]; if(b[3] > v1) v1 = b[3]; }
  // shapes are kept in strips across the longer side, so that each is compared with those near it only
  const ax = v1 - v0 > u1 - u0 ? 1 : 0, o0 = ax ? v0 : u0, z = 64 / Math.max(1e-30, ax ? v1 - v0 : u1 - u0), S = Array.from({ length: 64 }, () => []), at = v => v < 0 ? 0 : v > 63 ? 63 : v | 0;
  for(let i = 0; i < n; i++){ const s = L[i], b = s.box, w = s.open ? s.wide : 0, x0 = b[0] - w, y0 = b[1] - w, x1 = b[2] + w, y1 = b[3] + w; let v = 0; const s0 = at(((ax ? y0 : x0) - o0) * z), s1 = at(((ax ? y1 : x1) - o0) * z); for(let t = s0; t <= s1; t++){ const l = S[t]; for(let k = l.length - 1; k >= 0; k--){ const j = l[k], o = j * 4; if(V[j] >= v && B[o] <= x1 && B[o+2] >= x0 && B[o+1] <= y1 && B[o+3] >= y0) v = V[j] + 1; } } for(let t = s0; t <= s1; t++) S[t].push(i); V[i] = v; if(v > top) top = v; B[i*4] = x0; B[i*4+1] = y0; B[i*4+2] = x1; B[i*4+3] = y1; for(const k of [s.loops, s.pen, s.open]) if(k) for(const q of k) need += (q.length >> 1) + 3; }
  L.by = Array.from({ length: top + 1 }, () => []); for(let i = 0; i < n; i++) L.by[V[i]].push(L[i]); L.need = need; return L;
}

let seen = new Map(); const rgb = h => { let c = seen.get(h); if(!c){ if(h[0] === '#'){ const n = parseInt(h.slice(1), 16); c = [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1]; } else { c = h.match(/[\d.]+/g).map(Number); c = [c[0] / 255, c[1] / 255, c[2] / 255, c[3] ?? 1]; } if(seen.size > 4000) seen = new Map(); seen.set(h, c); } return c; };

export class Face {
  constructor(renderer, grains){ this.r = renderer; this.gl = renderer.getContext(); this.grains = grains; this.P = new Float32Array(PW * 4 * 8); this.I = new Float32Array(IW * IT * 4); this.w = this.h = 0; this.ok = true; }
  // starts the building of the programs, which the driver does beside; make() needs them done
  begin(){ const gl = this.gl, build = (v, f) => { const p = gl.createProgram(); for(const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]){ const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); return p; }; return this.progs ||= [build(fanV, fanF), build(paintV, paintF), build(bedV, bedF)]; }
  make(){
    const gl = this.gl, P = this.begin();
    for(const p of P) if(!gl.getProgramParameter(p, gl.LINK_STATUS)){ if(gl.isContextLost()) return; console.warn('cut face: ' + (gl.getAttachedShaders(p) || []).map(s => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(p)); this.ok = false; return; }
    const at = (p, names) => { const u = { p }; gl.useProgram(p); for(const n of names) u[n] = gl.getUniformLocation(p, n); ['uP', 'uI', 'uGrain', 'uRamp', 'uBed'].forEach((n, i) => { const l = gl.getUniformLocation(p, n); l && gl.uniform1i(l, i); }); return u; }; this.fan = at(P[0], ['uBox']); this.pen = at(P[1], ['uBox', 'uKind', 'uRamps', 'uCell']); this.bed = at(P[2], ['uBox', 'uGr', 'uCell']);
    const tex = (t = gl.TEXTURE_2D, f = gl.NEAREST, wrap = gl.CLAMP_TO_EDGE) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(t, x); gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(t, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(t, gl.TEXTURE_WRAP_T, wrap); return { x, w: 0, h: 0 }; };
    this.tP = tex(); this.tI = tex(); this.tR = tex(gl.TEXTURE_2D, gl.LINEAR); this.tB = tex(gl.TEXTURE_2D, gl.LINEAR); this.tG = tex(gl.TEXTURE_2D_ARRAY, gl.LINEAR, gl.REPEAT); const names = this.names = Object.keys(this.grains), N = this.grains[names[0]].width; this.plain();
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, N, N, names.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); names.forEach((n, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.grains[n])); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.va = gl.createVertexArray(); this.made = true;
  }
  plain(){ const gl = this.gl; gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); }
  // the picture itself: four samples per pixel, with a stencil, and the texture they are gathered in. It is only made anew when the size leaves it far.
  room(w, h){
    if(w <= this.w && h <= this.h && w * h > this.w * this.h * .3) return true; const gl = this.gl, up = v => Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), Math.ceil(v * 1.06 / 128) * 128); this.bare(); const W = this.w = up(w), H = this.h = up(h), rb = f => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), f, W, H); return b; };
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); this.c = rb(gl.RGBA8); this.s = rb(gl.STENCIL_INDEX8); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.STENCIL_ATTACHMENT, gl.RENDERBUFFER, this.s); let good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    const t = this.tex = gl.createTexture(), a = gl.getExtension('EXT_texture_filter_anisotropic'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(W, H))) + 1, gl.RGBA8, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); a && gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(a.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    this.ft = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.ft); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); good &&= gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; if(!good){ this.bare(); this.ok = false; } return good;
  }
  bare(){ const gl = this.gl; if(this.fb){ gl.deleteFramebuffer(this.fb); gl.deleteRenderbuffer(this.c); gl.deleteRenderbuffer(this.s); } if(this.ft){ gl.deleteFramebuffer(this.ft); gl.deleteTexture(this.tex); } this.fb = this.ft = this.tex = null; this.w = this.h = 0; }
  forget(){ this.fb = this.ft = this.tex = null; this.w = this.h = 0; this.made = false; this.progs = null; this.ok = true; }   // the graphics card has lost everything

  // Shapes in the order they lie on each other: { box, loops, pen: loops of the line if they are others, open: lines by themselves, fill, alpha, ramp, grain, scale, line, wide, hi }.
  lay(L, near = 0){
    const e = near * near, n = L.length, { by, need } = L.by ? L : passes(L); if(this.P.length < need * 4 + 16) this.P = new Float32Array(Math.ceil(need * 1.4 / PW) * PW * 4 + PW * 4); if(this.I.length < n * IT * 4) this.I = new Float32Array(Math.ceil(n * 1.4 / IW) * IW * IT * 4); const P = this.P, runs = this.runs = []; let p = 0, k = 0; this.ramps = [];
    for(const G of by){ const r = { i0: k, i1: 0, a: p >> 2, b: 0, c: 0, d: 0, e: 0 }; for(const s of G) if(s.loops){ s.id = k; this.shape(s, k++); } r.i1 = k; for(const s of G) if(s.open){ s.id = k; this.shape(s, k++); }
      for(const s of G) if(s.loops && (s.pen || !s.line)) for(const q of s.loops) p = ring(P, p, q, s.id, e); r.b = p >> 2; for(const s of G) if(s.loops && !s.pen && s.line) for(const q of s.loops) p = ring(P, p, q, s.id, e); r.c = p >> 2; for(const s of G) if(s.loops && s.pen) for(const q of s.pen) p = line(P, p, q, s.id, e); r.d = p >> 2; for(const s of G) if(s.open) for(const q of s.open) p = s.shut ? ring(P, p, q, s.id, e) : line(P, p, q, s.id, e); r.e = p >> 2; runs.push(r); }
    this.points = p >> 2; this.shapes = k;
  }
  shape(s, k){
    const I = this.I; let o = k * IT * 4; const b = s.box, f = s.fill ? rgb(s.fill) : [0, 0, 0, 1], l = s.line ? rgb(s.line) : [0, 0, 0, 0]; let row = -1; if(s.ramp){ row = this.ramps.length; this.ramps.push(s.ramp); }
    I[o] = b[0]; I[o+1] = b[1]; I[o+2] = b[2]; I[o+3] = b[3]; I[o+4] = f[0]; I[o+5] = f[1]; I[o+6] = f[2]; I[o+7] = s.alpha ?? 1; I[o+8] = l[0]; I[o+9] = l[1]; I[o+10] = l[2]; I[o+11] = l[3] * (s.thin ?? 1); I[o+12] = s.wide || 0; I[o+13] = s.scale || 0; I[o+14] = (s.grain ? this.names.indexOf(s.grain) + 1 : 0) + (s.hi ? 16 : 0); I[o+15] = row; const r = s.ramp; I[o+16] = r ? r.dx : 0; I[o+17] = r ? r.dy : 0; I[o+18] = r ? r.s0 : 0; I[o+19] = r ? 1 / (r.s1 - r.s0) : 0;
  }
  send(t, f, type, w, h, data, inner){ const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t.x); if(t.w !== w || t.h < h || t.f !== inner){ t.w = w; t.h = h; t.f = inner; gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, f, type, data); } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, f, type, data); }

  // box: what part of the plane, w x h: how many pixels. bed: { a, w, h, scale } (a: 255 outside the body) or null. Returns the texture, or null if the card cannot do it, or is lost just now (then forget() comes with its return, and the next call makes everything anew).
  paint(L, box, w, h, bed, flat, cell = 0){
    if(!this.ok || this.gl.isContextLost()) return null; const gl = this.gl; if(!this.made) this.make(); if(!this.made || !this.room(w, h)){ this.r.resetState(); return null; } this.lay(L, .3 * (box[2] - box[0]) / w); this.plain();
    const R = this.ramps, up = (n, k) => Math.max(1, Math.ceil(n / k)); gl.activeTexture(gl.TEXTURE0); let hp = up(this.points + 2, PW), hi = up(this.shapes, IW); this.send(this.tP, gl.RGBA, gl.FLOAT, PW, hp, this.P.subarray(0, PW * 4 * hp), gl.RGBA32F); gl.activeTexture(gl.TEXTURE1); this.send(this.tI, gl.RGBA, gl.FLOAT, IW * IT, hi, this.I.subarray(0, IW * IT * 4 * hi), gl.RGBA32F);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tG.x); gl.activeTexture(gl.TEXTURE3); if(R.length){ const C = new Uint8Array(RW * 4 * R.length); R.forEach((r, i) => C.set(r.row, i * RW * 4)); this.tR.h = 0; this.send(this.tR, gl.RGBA, gl.UNSIGNED_BYTE, RW, R.length, C, gl.RGBA8); } else gl.bindTexture(gl.TEXTURE_2D, this.tR.x); gl.activeTexture(gl.TEXTURE4); if(bed){ this.tB.h = 0; this.send(this.tB, gl.RED, gl.UNSIGNED_BYTE, bed.w, bed.h, bed.a, gl.R8); }
    gl.bindVertexArray(this.va); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, w, h); for(const k of [gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.POLYGON_OFFSET_FILL, gl.SAMPLE_ALPHA_TO_COVERAGE]) gl.disable(k); gl.colorMask(true, true, true, true); gl.stencilMask(255); gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const B = [box[0], box[1], 2 / (box[2] - box[0]), 2 / (box[3] - box[1])], { fan, pen } = this;
    if(bed){ gl.useProgram(this.bed.p); gl.uniform4fv(this.bed.uBox, B); gl.uniform3f(this.bed.uGr, bed.scale, this.names.indexOf('fat'), 0); gl.uniform3f(this.bed.uCell, box[0], box[1], cell); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.useProgram(fan.p); gl.uniform4fv(fan.uBox, B); gl.useProgram(pen.p); gl.uniform4fv(pen.uBox, B); gl.uniform1f(pen.uRamps, Math.max(1, R.length)); gl.uniform3f(pen.uCell, box[0], box[1], cell); gl.enable(gl.STENCIL_TEST);
    for(const r of this.runs){
      if(r.c > r.a){ gl.useProgram(fan.p); gl.colorMask(false, false, false, false); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP); gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP); gl.drawArrays(gl.TRIANGLES, r.a * 3, (r.c - r.a) * 3);
        gl.useProgram(pen.p); gl.colorMask(true, true, true, true); gl.stencilFunc(gl.NOTEQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO); if(r.d > r.b){ gl.uniform1i(pen.uKind, 1); gl.drawArrays(gl.TRIANGLES, r.b * 12, (r.d - r.b) * 12); } gl.uniform1i(pen.uKind, 0); gl.drawArrays(gl.TRIANGLES, r.i0 * 6, (r.i1 - r.i0) * 6); }
      if(r.e > r.d){ gl.useProgram(pen.p); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.uniform1i(pen.uKind, 2); gl.drawArrays(gl.TRIANGLES, r.d * 12, (r.e - r.d) * 12); }
    }
    gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.ft); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.STENCIL_ATTACHMENT]);
    if(!flat){ gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.generateMipmap(gl.TEXTURE_2D); } gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.r.resetState(); return this.tex;
  }
}
// The flat plate lies on a canvas of its own: the same painter in a context of its own, whose picture is copied there. k: samples across a pixel, on top of those of the painter.
export class Slab {
  constructor(grains){ const c = this.cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(16, 16) : document.createElement('canvas'), gl = this.gl = c.getContext('webgl2', { antialias: false, depth: false, stencil: false, alpha: true, premultipliedAlpha: true }); if(gl) this.face = new Face({ getContext: () => gl, resetState(){} }, grains); }
  get ok(){ return !!this.gl && this.face.ok && !this.gl.isContextLost(); }
  begin(){ this.gl && this.face.begin(); }
  bare(){ this.gl && this.face.bare(); }
  paint(g, L, box, w, h, k, bed){
    const gl = this.gl, F = this.face, c = this.cv; if(!F.paint(L, box, w * k, h * k, bed, true, (box[2] - box[0]) / w)) return false; if(c.width !== w || c.height !== h){ c.width = w; c.height = h; }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.ft); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, w * k, h * k, 0, 0, w, h, gl.COLOR_BUFFER_BIT, k > 1 ? gl.LINEAR : gl.NEAREST); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.drawImage(c, 0, 0); return true;
  }
}
// colours of a ramp: stops [place, colour] with straight lines between them, as a 2D canvas has it
export function ramp(stops){ const row = new Uint8Array(RW * 4), C = stops.map(([t, c]) => [t, ...rgb(c)]); let k = 0; for(let i = 0; i < RW; i++){ const t = i / (RW - 1); while(k < C.length - 1 && C[k+1][0] <= t) k++; const a = C[k], b = C[Math.min(k + 1, C.length - 1)], f = t <= a[0] || b[0] <= a[0] ? 0 : Math.min(1, (t - a[0]) / (b[0] - a[0])); for(let q = 0; q < 3; q++) row[i*4+q] = Math.round((a[q+1] + (b[q+1] - a[q+1]) * f) * 255); row[i*4+3] = 255; } return row; }
