import * as THREE from 'three';
import { TISSUES } from './op-glsl.js';
const frag = /* glsl */`
precision highp float; precision highp int;
in vec3 vW; centroid in vec3 vN; centroid in vec2 vWA; in float vZ, vS, vG; in vec2 vRest; flat in vec4 vA; flat in vec4 vB; flat in float vAl; flat in int vFl;
uniform vec3 cameraPosition, uR, uU, uB, uL1; uniform float uExposure, uPxr, uUnit; uniform vec2 uRes, uZ; uniform vec4 uTa[${TISSUES}], uTb[${TISSUES}]; uniform highp sampler2D uDepth; out vec4 o;
vec2 comb(vec2 q){ q.y *= .86; const vec2 r = vec2(1., 1.7320508); vec2 a = mod(q, r) - r * .5, b = mod(q - r * .5, r) - r * .5, g = dot(a, a) < dot(b, b) ? a : b; vec2 h = abs(g); float d = max(dot(h, normalize(r)), h.x); return vec2(.5 - d, atan(g.y, g.x)); }
void main(){
float z = texture(uDepth, gl_FragCoord.xy / uRes).r, gap = z < 1. ? uZ.x * uZ.y / (uZ.y - z * (uZ.y - uZ.x)) - vZ : 1.; if(gap < -.0003) discard;
int a0 = int(vA.w); vec4 ta = uTa[a0], tb = uTb[a0]; float S = min(vAl * 1.0102, 1.), tile = 1. / ta.y, an = ta.w * 6.2831853, half_ = .5 * ta.z * .001 * uUnit / tile, hem = tb.x * .001 * uUnit; mat2 T = mat2(cos(an), -sin(an), sin(an), cos(an));
vec2 q = T * vRest / tile; float px = length(vec2(length(dFdx(q)), length(dFdy(q)))) * .75; vec2 k = comb(q);
float knot = 1. + .28 * smoothstep(.10, .0, abs(abs(mod(k.y + .5235988, 1.0471976) - .5235988) - .5235988)), w = half_ * knot, far = smoothstep(.30, .75, px), mean = clamp(4. * half_, 0., 1.), line = smoothstep(w + px * .6, w - px * .6, k.x) * min(1., 1.6 * w / max(px, 1e-4)), cov = mix(line, mean, far);
float e = vWA.x * .003 * uUnit, pe = fwidth(e) * .75 + 1e-7, edge = smoothstep(hem + pe, hem - pe, e); cov = max(cov, edge);
vec3 N = normalize(vN + 1e-6), V = normalize(cameraPosition - vW); if(dot(N, V) < 0.) N = -N; float round_ = (1. - far) * (1. - edge) * clamp(1. - k.x / max(w, 1e-4), 0., 1.), wrap = clamp((dot(N, uL1) + .5) / 1.5, 0., 1.), up = dot(N, uU) * .5 + .5;
vec3 c = vA.rgb * tb.z * (.40 + .56 * wrap + .14 * up + .10 * round_) * uExposure;
c *= mix(vec3(1.), vec3(.60, .65, .71) + .22 * round_, smoothstep(.007 * uUnit, .024 * uUnit, gap));
vec3 l = uL1 - N * dot(uL1, N); float near = 1. - smoothstep(.0006 * uUnit, .013 * uUnit, gap), soft = .10 + gap / tile * .30; vec2 off = -l.xy * gap / max(dot(uL1, N), .35) / tile; vec2 s = comb(q + T * off); float sh = mix(smoothstep(w + soft, w - soft * .3, s.x), mean * 1.2, max(far, smoothstep(.2, .9, soft))) * near * tb.y * step(z, .99999);
float a = cov * smoothstep(-.0003, .0001, gap), d = (1. - a) * sh; o = vec4(c * a + vec3(.16, .075, .05) * d * uExposure, a + d) * S;
}`;
export async function net(stage, m, op, list){
const g = op.mats.mGhost, vert = g.vertexShader.replace('void main(){', 'out vec2 vRest; void main(){ vRest = aRest.xy; '), M = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: frag, uniforms: g.uniforms, side: THREE.DoubleSide, transparent: true, forceSinglePass: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
const own = list.flatMap((i, q) => m.layers[m.def.parts[i].k].blocks.map(b => (b.full.renderOrder = 140 + q, b.full))), use = m.use, s = new THREE.Scene(); s.add(new THREE.Mesh(stage.fsGeo, M)); try { await stage.renderer.compileAsync(s, stage.orth); } catch(e){ console.warn('net:', e); }
m.use = function(what, mat){ use.call(this, what, mat); if(what === 'ghost') for(const x of own) if(mat === op.mats.mGhostZ) x.visible = false; else x.material = M; };
return { close(){ m.use = use; if(m.use === Object.getPrototypeOf(m).use) delete m.use; M.dispose(); } };
}
