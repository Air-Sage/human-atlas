const each = (n, f, by = ' ') => Array.from({ length: n }, (_, i) => f(i)).join(by);
export const TISSUES = 96;
const shared = ({ N }) => /* glsl */`
uniform mat4 uOpM[${N}];
uniform float uOpF[${N}];
uniform vec4 uOpA[${N}];
uniform vec4 uOpB[${N}];
uniform vec4 uOpZ[${N}];
uniform vec4 uOpW[${N * 2}];
int opKind(int fl){ return (fl >> 15) & 15; }
int opC(int fl){ int k = opKind(fl); return k > 8 ? 0 : k; }
float opLens(int k, float x){ float u = clamp(x / uOpB[k].y, -1., 1.); return pow(max(1. - u * u, 0.), uOpB[k].w); }
float opHalf(int k, int c){ vec4 w = c > 4 ? uOpW[k * 2 + 1] : uOpW[k * 2]; int j = (c - 1) & 3; return j == 0 ? w.x : j == 1 ? w.y : j == 2 ? w.z : w.w; }
float opLip(int k, float w){ return min(uOpB[k].z, .00022 + w * .3); }
float opBend(int k, float x){ float u = x / uOpB[k].y; return uOpB[k].x * (u * u - .5); }
float opOn(int k, float x){ return step(x, uOpA[k].y); }
`;
const sink = /* glsl */`
uniform vec4 uHaze, uHazeR;
bool opInner(){ return !gl_FrontFacing && (vFl & 0x800000) != 0; }
float opSink(){ if(vS > .01 && !gl_FrontFacing) return 0.; float a = 1.; if(uHaze.w > 0.){ vec3 q = vC - uHaze.xyz; a = 1. - smoothstep(uHaze.w, uHazeR.x, length(q)); if(opKind(vFl) == 15) a *= vG; } return a * a * (1. - vS / 16.); }
`;
export const vert = o => ({
decl: shared(o) + /* glsl */`
uniform vec4 uPuC[${o.P}], uPuP[${o.P}], uPuA[${o.P}], uPuD[${o.P}];
uniform vec4 uDome, uDomeR;
uniform vec4 uSqz;
uniform vec4 uHaze; uniform vec3 uB;
in vec3 aRest; out float vG;
float opGive(vec3 c){ vec3 q = c - uHaze.xyz; float z = dot(q, uB); return 1. - smoothstep(-.1, .3, (z - .8 * length(q - uB * z)) / uHaze.w); }
void opPull(vec4 C, vec4 Q, vec4 A, vec4 D, inout vec3 w, inout vec3 n, inout vec3 f){
float g = length(A.xyz); vec3 B = g > 1e-6 ? A.xyz / g : vec3(0., 1., 0.);
if(A.w > 0.){
vec3 r = w - Q.xyz; float s = dot(r, D.xyz), b = dot(r, B); if(g < 1e-4 || s <= 0. || s > C.x) return; g *= 1. - smoothstep(C.w, Q.w, abs(b)); vec3 M = cross(B, D.xyz); float a = min(s / A.w, g), e = max(s - A.w * g, 0.), h = dot(r, M) - A.w, c = cos(a), q = sin(a);
w = Q.xyz + B * b + M * A.w + (M * c - D.xyz * q) * h + (D.xyz * c + M * q) * e; vec4 k = vec4(B * sin(a * .5), cos(a * .5)); n = turn(n, k); f = turn(f, k); return; }
vec3 r = w - C.xyz; float l = length(r), s = dot(r, B); if(D.w > 1.5) l = max(abs(s), length(r - B * s) - Q.w); float t = clamp((l - C.w) / (Q.w - C.w), 0., 1.), a = 1. - t * t * t * (t * (t * 6. - 15.) + 10.); if(a <= 0.) return;
if(D.w > 1.5){ w -= (r - B * s) * g * a; return; } if(D.w > .5){ w -= B * s * g * a; n = normalize(n + B * dot(n, B) * g * a * 4.); return; }
g *= a; if(g > 1e-5){ vec4 q = vec4(B * sin(g * .5), cos(g * .5)); w = Q.xyz + turn(w - Q.xyz, q); n = turn(n, q); f = turn(f, q); } w += D.xyz * a;
}
float opNear(int fl, vec3 w, float tuck){ int c = opKind(fl); if(c == 9) return .15 - .9 * tuck; float a = 1.; if(c == 1){ ${each(o.N, k => `{ vec3 q = (uOpM[${k}] * vec4(w, 1.)).xyz; float h = opHalf(${k}, 1); if(h > 0.) a = min(a, mix(.12, 1., smoothstep(0., .03, max(abs(q.y - opBend(${k}, q.x)) - h * opLens(${k}, q.x), max(abs(q.x) - uOpB[${k}].y, abs(q.z) - .06))))); }`)} } return a; }
void opPulls(int fl, inout vec3 w, inout vec3 n, inout vec3 f){ int soft = (fl >> 19) & 15; if(soft != 0 || opKind(fl) == 12){ ${each(o.P, k => `${k < 4 ? `if((soft & ${1 << k}) != 0) ` : ''}opPull(uPuC[${k}], uPuP[${k}], uPuA[${k}], uPuD[${k}], w, n, f);`)} } }
void opMove(int fl, inout vec3 w, inout vec3 n, inout vec3 f){
int c = opC(fl);
if((fl & 0x800000) != 0 && uSqz.w > 0. && opKind(fl) < 14){ vec3 q = (uOpM[0] * vec4(w, 1.)).xyz; float z = q.z, s = 1. - smoothstep(0., uSqz.z, abs(z - .014)); vec3 X = vec3(uOpM[0][0][0], uOpM[0][1][0], uOpM[0][2][0]), Y = vec3(uOpM[0][0][1], uOpM[0][1][1], uOpM[0][2][1]); float k = mix(1., min(1., uSqz.x / max(uSqz.y, 1e-4)), s * uSqz.w); w += (X * q.x + Y * q.y) * (k - 1.); }
if(c > 0){
if(uDomeR.w > 0.){ vec3 d = w - uDome.xyz; d -= uDomeR.xyz * dot(d, uDomeR.xyz); float t = clamp(length(d) / uDome.w, 0., 1.), a = 1. - t * t; w += uDomeR.xyz * uDomeR.w * a * a; n = normalize(n + d * (4. * a * uDomeR.w / (uDome.w * uDome.w)) * step(0., dot(n, uDomeR.xyz))); }
${each(o.N, k => `{ vec3 q = (uOpM[${k}] * vec4(w, 1.)).xyz; float h = opHalf(${k}, c); if(h > 0. && abs(q.x) < uOpB[${k}].y && q.z > -.03 && q.z < uOpA[${k}].w + .03){ h *= opLens(${k}, q.x) * opOn(${k}, q.x); float y = q.y - opBend(${k}, q.x), t = clamp((abs(y) - uOpF[${k}]) / max(uOpA[${k}].z - uOpF[${k}], 1e-6), 0., 1.); h *= (1. - t * t * (3. - 2. * t)) * (1. - smoothstep(uOpA[${k}].w, uOpA[${k}].w + .03, q.z)); w += vec3(uOpM[${k}][0][1], uOpM[${k}][1][1], uOpM[${k}][2][1]) * (y < 0. ? -h : h); } }`)}
}
}
`,
near: ' * opNear(vFl, w, aWA.z)',
move: 'if(opKind(vFl) == 9) vL = aRest; if(opKind(vFl) == 13){ w = position; vN = unoct(aNF.xy); vF = unoct(aNF.zw); opPulls(vFl, w, vN, vF); w = s3.xyz + turn((w - s3.xyz) * s5.xyz, q4) + s0.xyz; vN = turn(vN, q4); vF = turn(vF, q4); } else opPulls(vFl, w, vN, vF); opMove(vFl, w, vN, vF); vG = opKind(vFl) == 11 && s5.w < -.5 ? -.9999 - s5.w - dot(aWA.zw, vec2(65280., 255.) / 65535.) : opKind(vFl) == 15 && uHaze.w > 0. ? opGive(s3.xyz) : 1.;' });
const cut = o => /* glsl */`if(vG < 0.) discard; { int c = opC(vFl); if(c > 0){ ${each(o.N, k => `{ vec3 q = (uOpM[${k}] * vec4(vC, 1.)).xyz; float h = opHalf(${k}, c); if(c == 1 && !gl_FrontFacing && h >= 0. && abs(q.x) < uOpB[${k}].y + .03 && abs(q.y) < h + .03 && abs(q.z) < .06) discard; if(h >= 0. && abs(q.x) < uOpB[${k}].y + (c > 1 ? .0007 : 0.) && q.z > -.03 && q.z < uOpA[${k}].w + .03 && opOn(${k}, q.x) > .5){ if(c < 8) h = max(h, opHalf(${k}, 1)); h *= opLens(${k}, q.x); if((c > 1 || h > .0006) && abs(q.y - opBend(${k}, q.x)) < h + (c == 8 ? 0. : opLip(${k}, h) * (c == 1 ? 1. : 1.4))) discard; } }`)}
}
if(opKind(vFl) == 10){ ${each(o.B, k => `{ vec3 d = uBoB[${k}].xyz - uBoA[${k}].xyz, p = vC - uBoA[${k}].xyz; float t = clamp(dot(p, d) / max(dot(d, d), 1e-12), 0., 1.); if(distance(p, d * t) < uBoA[${k}].w) discard; }`)} } }`;
const bores = o => `in float vG; uniform vec4 uBoA[${o.B}], uBoB[${o.B}];   `;
export const depth = o => ({ decl: shared(o) + bores(o) + 'uniform vec3 uB;\n#ifdef LIFT\nuniform highp sampler2D uDepth;\n#endif\n#if defined(LIFT) || defined(HIDE)\nout vec4 oL;\n#endif\n' + sink, cut: cut(o) + ' if(opKind(vFl) > 13){ float a = opSink();\n#ifdef WHOLE\n if(a < .98 || opInner()) discard;\n#elif defined(HIDE)\n float h = opKind(vFl) == 15 ? .8 : .5; if(a < h || !gl_FrontFacing) discard; oL = vec4((a - h) / (h > .5 ? .18 : .4) + (grain(gl_FragCoord.xy) - .5) * .25);\n#elif defined(LIFT)\n if(a < .004 || !gl_FrontFacing || gl_FragCoord.z > texelFetch(uDepth, ivec2(gl_FragCoord.xy * 2.), 0).r + 1e-5 + 2. * fwidth(gl_FragCoord.z)) discard; oL = vec4(opKind(vFl) == 15 ? a * clamp((.98 - a) / .18, 0., 1.) : mix(a, 1., smoothstep(.2, .5, a)) * (1. - smoothstep(.72, .97, a)));\n#else\n if(a < .01 || opInner()) discard;\n#endif\n}' });
export const surf = (o, parts) => ({
decl: shared(o) + bores(o) + sink + /* glsl */`
uniform vec4 uShA[${o.H || 1}], uShB[${o.H || 1}];
uniform vec4 uFoc, uFocB;
uniform vec4 uMelt;${o.A ? '\nuniform vec4 uAside;' : ''}
uniform vec4 uInkA; uniform vec3 uInkC;
float opFade = 1.;
#ifdef GHOST
uniform float uHalves;
#ifdef BACK
#define opSide(v) ((vFl & 8) != 0 ? v : uHalves > 1.5 && opKind(vFl) == 1 ? 0. : v * (1. - min(uHalves, 1.) * smoothstep(.15, .7, v)))
#else
float opRaw(){ return vAl; }
float opSide(float v){ if((vFl & 8) != 0 || uHalves < .5) return v; float b = uHalves > 1.5 && opKind(vFl) == 1 ? 0. : v * (1. - smoothstep(.15, .7, v)), e = v > .88 ? (1. - v) / .12 : v > .6 ? .6 + (v - .6) * 1.42857 : v; return (e - b) / (1. - b); }
#define uEven max(uEven, smoothstep(.55, .88, opRaw()))
#endif
#define vAl (opSide(vAl) * opFade)
#endif
vec3 studio(vec3 d, float ro){
float y = dot(d, uU), z = dot(d, uB), s = .035 + ro * .75; vec3 c = mix(vec3(.27, .28, .30), vec3(.74, .755, .78), smoothstep(-.45 - s, .75 + s, y)); c = mix(c, vec3(.88, .89, .90), max(smoothstep(.1 + s, -.6 - s, z), smoothstep(-.45 + s * .4, -.8 - s, y)));
z -= .36 - .22 * y; c *= 1. - .74 * exp(-z * z / (.016 + s * .13)); float w = dot(d, normalize(-uR * .42 + uU * .52 + uB * .74)); c += vec3(1.05, 1.04, 1.02) * smoothstep(.86 - s * .7, .93 + s * .4, w) * (1. - ro * .45);
float r = dot(d, normalize(uR * .86 + uU * .10 + uB * .50)); c += vec3(.50, .51, .53) * smoothstep(.91 - s * .6, .96 + s * .4, r) * (1. - ro * .5); return c;
}
float opShade(vec3 p, vec3 V, bool deep){
float a = 1.; ${each(o.N, k => `if(uOpZ[${k}].w > 0.){ vec3 q = (uOpM[${k}] * vec4(p, 1.)).xyz; float x = q.x, z = q.z - (uOpZ[${k}].x + uOpZ[${k}].y * x + uOpZ[${k}].z * x * x), H = opHalf(${k}, 1), y = q.y - opBend(${k}, x); if(deep && z > 0. && z < .25 && abs(x) < uOpB[${k}].y * 1.25 && abs(y) < H + .05){
float h = H * opLens(${k}, x) + 1e-5, u = (h - y) / z, v = (h + y) / z, sky = clamp(.5 * (u / sqrt(1. + u * u) + v / sqrt(1. + v * v)), 0., 1.); vec3 l = mat3(uOpM[${k}]) * uL1; float t = z / max(-l.z, .25); vec2 e = vec2(x, y) + l.xy * t; float so = .002 + .30 * z, lamp = smoothstep(-so, so, H * opLens(${k}, e.x) - abs(e.y));
float near = smoothstep(.25, .14, z) * smoothstep(uOpB[${k}].y * 1.25, uOpB[${k}].y, abs(x)) * smoothstep(H + .05, H + .02, abs(y)) * smoothstep(0., .003, H);
a *= 1. - smoothstep(0., .005, z) * near * uOpZ[${k}].w * (1. - (.30 + .30 * sky + .40 * lamp) * mix(1., .80, smoothstep(.01, .09, z))); }
float d = z - uOpA[${k}].w; if(d > 0. && H > .004){ vec3 l = mat3(uOpM[${k}]) * V; vec2 e = q.xy + l.xy * (z / max(-l.z, .05)); if(l.z < 0. && abs(e.x) < uOpB[${k}].y && abs(e.y) < H + .01) a *= 1. - .92 * uOpZ[${k}].w * smoothstep(0., .05, d); } }`)} return a; }
float opTools(vec3 p){ float a = 1.; ${each(o.H, k => `if(uShB[${k}].w > 0.){ vec3 A = uShA[${k}].xyz, d = uShB[${k}].xyz - A, r = A - p; float dd = dot(d, d), dl = dot(d, uL1), rd = dot(r, d), rl = dot(r, uL1), den = max(dd - dl * dl, 1e-9), s = clamp((dl * rl - rd) / den, 0., 1.), t = max(rl + s * dl, 0.); s = clamp((t * dl - rd) / dd, 0., 1.); vec3 g = r + d * s; t = dot(g, uL1); if(t > 0.){ float e = length(g - uL1 * t), R = uShA[${k}].w, so = .0008 + .16 * t; a *= 1. - uShB[${k}].w * smoothstep(R + so, R - so * .6, e) * R / (R + so * .55); } }`)} return a; }
`,
cut: (parts ? cut(o) : '') + ' if(opKind(vFl) > 13){ opFade = opSink(); float w = 2. * fwidth(opFade);\n#ifdef SOFT\n if(opFade - w > .99 || opFade < .004 || !gl_FrontFacing) discard;\n#elif defined(GHOST)\n if(opFade < .01) discard;\n#ifndef BACK\n if(uHalves > .5 && opRaw() > .88 && opFade < .97) discard;\n#endif\n#else\n if(opFade + w < .97 || opInner()) discard;\n#endif\n} else if(uMelt.w > 0. && opKind(vFl) != 11) opFade = smoothstep(uMelt.x, uMelt.y, vW.y) * (1. - smoothstep(uMelt.z, uMelt.w, vW.y));' + (o.A ? ' if(opKind(vFl) < 11 && (vFl & 1024) == 0){ float q = clamp((vW.x - uAside.x) / (uAside.y - uAside.x), 0., 1.); opFade *= q * q * (3. - 2. * q); }' : ''),
clay: 'if(back && opKind(vFl) != 1 && opKind(vFl) != 9 && dot(vN, V) > .12){ back = false; N = -N; } if(uFocB.y > 0. && (opKind(vFl) != 9 || sk > .5) && opKind(vFl) != 11){ float e = smoothstep(uFoc.w, uFocB.x, distance(vW, uFoc.xyz)); C = max(C, uFocB.y * (sk > .5 ? mix(uFocB.z, 1., e) : e) * (opKind(vFl) == 9 ? smoothstep(0., 8., vS) : 1.)); }',
base: /* glsl */`
#ifndef GHOST
if(sk > .5 && opKind(vFl) == 1 && back){ base = vec3(.115, .028, .020); C = 0.; }
#endif
float ink = 0.; if(sk > .5 && opKind(vFl) < 11){ ${each(o.N, k => `{ vec3 q = (uOpM[${k}] * vec4(vW, 1.)).xyz; float h = opHalf(${k}, 1), y = q.y - opBend(${k}, q.x), B = uOpB[${k}].y; if(h >= 0. && abs(q.x) < B + .004 && abs(y) < h + .02 && q.z < .05 && q.z > -.05){ float e = abs(y) - (h * opLens(${k}, q.x) + (opOn(${k}, q.x) > .5 ? opLip(${k}, h) : 0.));
if(opOn(${k}, q.x) > .5) base = mix(base, base * vec3(.96, .72, .66), .45 * exp(-max(e, 0.) / .0011));
if(opOn(${k}, q.x) > .5){ float g = h * opLens(${k}, q.x), pw = fwidth(y) * .8, l = smoothstep(pw, -pw, abs(y) - .00028 - g) * (1. - smoothstep(.0006, .0012, g)) * step(abs(q.x), B); base = mix(base, vec3(.56, .24, .155), l); C *= 1. - l; }
if(uInkA.x > ${k}.5 && uInkA.x < ${k + 1}.5){ float u = (fract(q.x / uInkA.z) - .5) * uInkA.z, r = uInkA.y, d = length(vec2(max(abs(u) - uInkA.w * .5 + r, 0.), y)) - r, pw = fwidth(y) * .8; ink = max(ink, smoothstep(pw, -pw, d) * (1. - opOn(${k}, q.x)) * step(abs(q.x), B)); } } }`)} }
if(pat == 8) base /= 1. + v * ta.w * 2.2;
else if(pat == 10){
${o.G ? 'bool own = ta.z > 0.; float l = own ? 0. : clamp(log2(max(px, 1e-3) / 1.3), 0., 2.99), i = floor(l), far = own ? smoothstep(2.5, 10., px) : smoothstep(9., 30., px);' : 'float l = clamp(log2(max(px, 1e-3) / 1.3), 0., 2.99), i = floor(l), far = smoothstep(9., 30., px);'} vec2 z = vec2(0.); float s = exp2(-i); for(int j = 0; j < 2; j++, s *= .5){ vec4 n = texture(uNoise, vL * f * s), m = texture(uNoise, vL * f * s * 2.3 + .31); z += vec2(smoothstep(.10, .42, n.b) * mix(.45, 1., smoothstep(.12, .45, m.b)), n.r) * (j == 0 ? 1. - (l - i) : l - i); }
float hole = mix(z.x, .55, far) * w${o.G ? ' * (own ? ta.z : 1.)' : ''}; base = mix(vA.rgb * 1.04, mix(vB.rgb, vB.rgb * vec3(.72, .52, .46), mix(z.y, .5, far)), hole * .82); N = bump(N, vW, -hole * .00030${o.G ? ' * (own ? .3 : 1.)' : ''} * exp2(l) * (1. - far)); }
else if(pat == 11){ vec4 n = texture(uNoise, vL * f), m = texture(uNoise, vL * f * 2.7); float k = 1. - smoothstep(4., 16., px); base *= 1. + (n.b * .5 + m.g * .5 - .45) * .6 * k; N = bump(N, vW, (n.b * .6 + m.b * .4) * .00028 * k); }
else if(pat == 12){
vec4 k = texture(uNoise, vL * f), m = texture(uNoise, vL * f * 3.2); float p = smoothstep(.40, .60, k.r * .7 + texture(uNoise, vL * f * .38 + .2).r * .55) * vWA.x; base = mix(vA.rgb * (1. + (m.r - .5) * .16), vB.rgb * (.85 + .3 * m.r), p * .85); N = normalize(N + (vec3(k.g, m.r, m.g) - .5) * .42 * p); }`,
light: /* glsl */`
if(pat == 8){
float ro = tb.x, g = 0.; vec3 p = vL / uUnit, wx = dFdx(vW), wy = dFdy(vW), q = p * (tb.z > 0. ? vec3(.004, .004, 1.) : vec3(1., .004, 1.)); float k = sqrt(dot(q.xz, q.xz) + 1.4e-4) * .42, w = max(length(dFdx(q)), length(dFdy(q))) * 64. + 1e-6;
if(ta.w > 0.) g = ((textureLod(uGrain, q * 80., log2(w * 80.)).r - .5) * .7 + (textureLod(uGrain, q * 21. + .3, log2(w * 21.)).r - .5) * .8 + (textureLod(uGrain, q * 6. + .7, log2(w * 6.)).r - .5) * .5) * ta.w;
vec3 n = normalize(N + (wx * dFdx(k) + wy * dFdy(k)) / max(dot(wx, wx) + dot(wy, wy), 1e-14) / uUnit + g * (uU + uR) * .7); float nv = clamp(dot(n, V), 0., 1.);
vec3 F = base + (1. - base) * pow(1. - nv, 5.) * .55, e = studio(normalize(reflect(-V, n) + uU * p.y * 1.5), ro * .6) * (.35 + .65 * ao);
c = mix(mix(F * e * (1. + g * 2.), F * (.42 + .70 * clamp(dot(n, uL1) * .5 + .5, 0., 1.)) * (.4 + .6 * ao), ro * .40) * (1. - .20 * pow(1. - nv, 3.)) * uExposure, c, C); }
else if(pat == 9){ float fr = pow(1. - clamp(dot(N, V), 0., 1.), 5.); c = c * .96 + studio(reflect(-V, N), tb.x) * (.35 + .65 * ao) * (.045 + .55 * fr) * tb.y * (1. - C) * uExposure; }
if(sk > .5 && uFocB.w > 0. && opKind(vFl) < 11){ c = mix(c, vec3(.90, .905, .92) * uExposure, uFocB.w * C); c = mix(c, uInkC, ink * .92); } else if(ink > 0.) c = mix(c, uInkC, ink * .92);
{ float s = opShade(vW, V, (vFl & 1024) == 0 || opKind(vFl) == 9) * opTools(vW); c *= pow(vec3(s), vec3(.78, .98, 1.10) - clamp(base, 0., 1.) * .30); }
a = opFade;
#ifdef SOFT
if(opFade > .985) discard;
#elif !defined(GHOST)
if(opKind(vFl) > 13 && opFade < .98) discard;
#endif` });
export function weave(src, piece){ if(piece.light) piece = { ...piece, glass: '\n#ifndef BACK\n  if(uVeilC.w > 0.) c = mix(c, uVeilC.rgb, uVeilC.w * C);' + piece.light.replace('a = opFade;', '') + '\n#endif' }; for(const k in piece) src = src.split(`/*op:${k}*/`).join(piece[k]); if(piece.light) src = src.replace('float w = smoothstep(.34, .66, vWA.x + (wn - .5) * .30', 'float w = (opKind(vFl) == 11 || opKind(vFl) > 13) && int(uTa[int(vA.w)].x + .5) != 1 ? smoothstep(.24, .76, vWA.x + (texture(uNoise, vL / uUnit * 22.).r - .5) * .16 * step(.02, vWA.x) * step(vWA.x, .98)) : smoothstep(.34, .66, vWA.x + (wn - .5) * .30') /* two looks in one thing: only where fibres end is the border grainy, else it is soft, or one sees single grains close by */.replace('.r + 1e-6) discard', '.r + 1e-6 + fwidth(gl_FragCoord.z)) discard'); /* glass over its own solid self: the depth was taken beside the middle of the pixel */ return src.replace(/\/\*op:\w+\*\//g, '').replace(/uTa\[\d+\], uTb\[\d+\]/, `uTa[${TISSUES}], uTb[${TISSUES}]`); }
