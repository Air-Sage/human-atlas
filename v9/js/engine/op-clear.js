import * as THREE from 'three';
import { TISSUES } from './op-glsl.js';
const frag = /* glsl */`
precision highp float; precision highp int;
in vec3 vW; centroid in vec3 vN; centroid in vec2 vWA; in float vZ, vS, vG; flat in vec4 vA; flat in vec4 vB; flat in float vAl; flat in int vFl;
uniform vec3 cameraPosition, uR, uU, uB, uL1; uniform float uExposure, uPxr, uUnit; uniform vec4 uGlassE; uniform vec2 uRes, uZ, uPxl; uniform vec4 uTa[${TISSUES}], uTb[${TISSUES}];
uniform highp sampler2D uDepth; uniform sampler2D uBehind; out vec4 o;
void main(){
if(vG < 0.) discard; float z = texture(uDepth, gl_FragCoord.xy / uRes).r, gap = z < 1. ? uZ.x * uZ.y / (uZ.y - z * (uZ.y - uZ.x)) - vZ : 1.; if(gap < 0.) discard;
float S = min(vAl * 1.0102, 1.) ; int a0 = int(vA.w), b0 = int(vB.w + .5); vec4 ta = mix(uTa[a0], uTa[b0], vWA.x), tb = mix(uTb[a0], uTb[b0], vWA.x); vec3 base = mix(vA.rgb, vB.rgb, vWA.x);
vec3 N = normalize(vN + 1e-6), V = normalize(cameraPosition - vW); bool back = !gl_FrontFacing; if(back && tb.z > 2.) discard;
if(dot(N, V) < 0.) N = -N; float nv = clamp(dot(N, V), 0., 1.), e = 1. - nv;
vec2 uv = gl_FragCoord.xy / uRes; vec4 was = texture(uBehind, uv); float ground = uGlassE.r > .3 ? .012 : .80, light = dot(was.rgb, vec3(.3, .55, .15)) + (1. - was.a) * ground;
float soft = smoothstep(0., .00007, gap), bend = .001 * uUnit / ta.y * S * soft * (back ? 0. : 1.); vec4 D = vec4(0.); if(bend > 0.){ vec2 q = uv - vec2(dot(N, uR), dot(N, uU)) * e * bend * uPxr / vZ * uPxl; D = texture(uBehind, q) - was; }
float rim = ta.z * pow(e, mix(1.4, 6., ta.w)) * (back ? .55 : 1.), body = 1. - exp(-tb.z * (back ? .35 : 1.) * pow(nv, .55)), wrap = clamp((dot(N, uL1) + .55) / 1.55, 0., 1.), up = dot(N, uU) * .5 + .5;
vec3 edge = mix(vec3(.72, .80, .86), vec3(.150, .185, .255), smoothstep(.10, .42, light)), milk = base * (.34 + .74 * wrap * wrap + .20 * up) * uExposure; edge = mix(edge, base * dot(edge, vec3(.33)) * 1.6, .35);
vec3 R = reflect(-V, N), wd = normalize(-uR * .50 + uU * .56 + uB * .66), wx = normalize(cross(uU, wd)), wy = cross(wd, wx); float ro = tb.x, bl = .015 + ro * .5, front = step(0., dot(R, wd)); vec2 wq = abs(vec2(dot(R, wx), dot(R, wy))) - vec2(.085, .125); float wl = length(max(wq, 0.)) + min(max(wq.x, wq.y), 0.) - .03;
float w = front * (1. - smoothstep(-bl * .3, bl, wl)) * (.62 + .38 * smoothstep(-.12, .12, dot(R, wy))) * (1. - ro * .8), k = smoothstep(.965 - ro * .4, .985 + ro * .1, dot(R, normalize(uR * .86 + uU * .10 + uB * .50))) * .30, fr = .05 + .95 * pow(e, 5.), s = tb.y * ((w * .75 + k) * (back ? .22 : 1.) + fr * .16 * smoothstep(-.3, .8, dot(R, uU)));
rim = min(rim, .96); vec3 c = milk * body * (1. - rim) + edge * rim; float a = 1. - (1. - body) * (1. - rim); c += vec3(1., .995, .98) * s; a = max(a, min(s, 1.));
float wave = vG < .999 && ta.w < .95 ? exp(-vG / .035) : 0.; c += vec3(.80, .92, 1.) * wave * .75; a = max(a, wave * .75);
o = vec4(c, a) * S * soft + D;
}`;
export async function clear(stage, m, op, list){
const g = op.mats.mGhost, uniforms = { ...g.uniforms, uBehind: { value: null } }, thin = i => !!m.def.parts[i].fade, make = frag => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: g.vertexShader, fragmentShader: frag, uniforms, side: THREE.DoubleSide, transparent: true, forceSinglePass: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }), M = make(frag), M2 = list.some(thin) ? make(frag.replace('float S = min(vAl * 1.0102, 1.)', 'float S = (1. - vS / 16.) * min(vAl * 1.0102, 1.)')) : null;
const own = list.flatMap((i, q) => m.layers[m.def.parts[i].k].blocks.map(b => (b.full.renderOrder = (thin(i) ? 160 : 100) + q, b.full.userData.thin = thin(i), b.full))), use = m.use, s = new THREE.Scene(); s.add(new THREE.Mesh(stage.fsGeo, M)); if(M2) s.add(new THREE.Mesh(stage.fsGeo, M2)); try { await stage.renderer.compileAsync(s, stage.orth); } catch(e){ console.warn('clear:', e); }
m.use = function(what, mat){ use.call(this, what, mat); if(what !== 'ghost') return; uniforms.uBehind.value = stage.rtC.texture; for(const x of own) if(mat === op.mats.mGhostZ) x.visible = false; else x.material = x.userData.thin ? M2 : M; };
return { close(){ m.use = use; if(m.use === Object.getPrototypeOf(m).use) delete m.use; M.dispose(); M2?.dispose(); } };
}
