// All GLSL of the viewer. Geometry of a whole layer is one buffer; every part reads its own offset, opacity,
// colours and flags from a state texture, so taking 3,800 parts apart costs no extra draw calls.
import { MAX_TISSUES } from './tissues.js';

// Loops are written out: Chrome on a Mac puts a guard into every loop that keeps the shader compiler from doing its work, which made the tissue patterns
// three times as dear. sum(a, b, f) adds up f(a) ... f(b).
const each = (a, b, f, by = ' ') => Array.from({ length: b - a + 1 }, (_, i) => f(a + i)).join(by), num = x => { const s = String(+x.toFixed(6)); return /[.e]/.test(s) ? s : s + '.'; };

const STATE = /* glsl */`
uniform highp sampler2D uState;
vec4 st(uint p, int k){ int i = int(p) * 6 + k; return texelFetch(uState, ivec2(i & 1023, i >> 10), 0); }
vec3 unoct(vec2 e){ vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); if(v.z < 0.) v.xy = (1. - abs(v.yx)) * vec2(v.x >= 0. ? 1. : -1., v.y >= 0. ? 1. : -1.); return normalize(v); }
vec3 turn(vec3 v, vec4 q){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`;

// Breathing and heartbeat are fields in space, so neighbouring parts move together and never tear apart.
const DEFORM = /* glsl */`
uniform vec4 uBeat;    // ventricles, atria, pulse, on
uniform vec4 uBreath;  // amount 0..1, on
uniform vec4 uHeartC;  // centre, radius
uniform vec4 uHeartA;  // axis base->apex
vec3 deform(vec3 p, int cls){
  if(uBreath.y > 0. && (cls & 1) != 0){
    float y = p.y, lat = abs(p.x);
    float chest = smoothstep(1.02, 1.16, y) * (1. - smoothstep(1.40, 1.50, y));
    float dome = smoothstep(.98, 1.12, y) * (1. - smoothstep(1.14, 1.30, y)) * (1. - smoothstep(.07, .15, lat));
    float belly = smoothstep(.86, .98, y) * (1. - smoothstep(1.06, 1.14, y));
    float front = smoothstep(-.06, .12, p.z);
    vec3 d = vec3(sign(p.x) * smoothstep(0., .14, lat) * .007, .006, front * .012) * chest;
    d.z += front * .009 * belly;
    d.y -= dome * .014 * (1. - front * .55);
    p += d * uBreath.x;
  }
  if(uBeat.w > 0. && (cls & 2) != 0){
    vec3 q = p - uHeartC.xyz; float ax = dot(q, uHeartA.xyz);
    float ven = smoothstep(-.012, .018, ax), near = 1. - smoothstep(uHeartC.w * .92, uHeartC.w * 1.35, length(q));
    float c = mix(uBeat.y, uBeat.x, ven) * near;
    vec3 r = q - uHeartA.xyz * ax; float a = c * ven * .10 * smoothstep(0., .06, ax);
    r = r * (1. - .13 * c); r = r * cos(a) + cross(uHeartA.xyz, r) * sin(a);
    p = uHeartC.xyz + r + uHeartA.xyz * ax * (1. - .07 * c * ven);
  }
  return p;
}
`;
// waves along vessels, nerves, gut and airways: one kind of pathway per slot
const FLOW = /* glsl */`
uniform vec4 uFlow[8];   // front (m), distance between fronts (m; negative: runs back to the start), length of the tail (m), swelling (m)
uniform vec4 uFlowC[8];  // colour added at the front, how far everything else is dimmed
float crest(float s, vec4 f){ if(f.y == 0.) return 0.; float l = abs(f.y), d = mod(f.y > 0. ? f.x - s : s + f.x, l); return exp(-d / f.z) * smoothstep(0., min(f.z * .4, l * .1), d); }
`;

// a joint that moves: a small volume says how far every point goes along with each hinge; made for the right side, mirrored for the left.
// Long muscles that cross the joint are strands: a row of stations along the muscle, each with its own turn, place and girth.
const JOINT = /* glsl */`
uniform highp sampler3D uJw; uniform vec3 uJs, uJo; uniform vec4 uJc[15], uJa[15]; uniform vec3 uJt[15]; uniform ivec3 uJk; // hinges, slabs of four, side
uniform highp sampler2D uJr;
void hinge(inout vec3 p, inout vec3 n, inout vec3 f){
  float m = uJk.z < 0 ? -1. : 1.; p.x *= m; n.x *= m; f.x *= m; vec3 g = p * uJs + uJo; float z = float(textureSize(uJw, 0).z), h = .5 * float(uJk.y) / z, lim = uJk.z != 0 ? 1. - smoothstep(.0, .035, p.x) : 1.; g.z = clamp(g.z, h, 1. - h);
  for(int b = 0; b < 4; b++){ if(b >= uJk.y) break; vec4 w = textureLod(uJw, vec3(g.xy, (g.z + float(b)) / float(uJk.y)), 0.) * lim;
    for(int j = 0; j < 4; j++){ int o = b * 4 + j; if(o >= uJk.x) break; float k = w[j]; if(k < .003) continue; vec3 c = uJc[o].xyz, a = uJa[o].xyz, r = p - c; float t = uJc[o].w * k, C = cos(t), S = sin(t);
      p = c + r * C + cross(a, r) * S + a * dot(a, r) * (1. - C) + uJt[o] * k; n = n * C + cross(a, n) * S + a * dot(a, n) * (1. - C); f = f * C + cross(a, f) * S + a * dot(a, f) * (1. - C); } }
  p.x *= m; n.x *= m; f.x *= m;
}
void strand(int row, inout vec3 p, inout vec3 n, inout vec3 f){
  vec4 d = texelFetch(uJr, ivec2(0, row), 0), e = texelFetch(uJr, ivec2(1, row), 0); float s = clamp((dot(p, d.xyz) - d.w) * e.x, 0., e.y - 1.001); int k = int(s); float t = s - float(k); vec3 P = vec3(0.), N = vec3(0.), F = vec3(0.);
  for(int i = 0; i < 2; i++){ int x = 2 + (k + i) * 4; vec4 c = texelFetch(uJr, ivec2(x, row), 0), a = texelFetch(uJr, ivec2(x + 1, row), 0), o = texelFetch(uJr, ivec2(x + 2, row), 0), q = texelFetch(uJr, ivec2(x + 3, row), 0); float w = i == 0 ? 1. - t : t;
    vec3 r = p - c.xyz, l = a.xyz * dot(r, a.xyz); r = l + (r - l) * c.w; P += w * (o.xyz + turn(r, q)); N += w * turn(n, q); F += w * turn(f, q); }
  p = P; n = normalize(N); f = normalize(F);
}
`;

export const partVert = /* glsl */`
precision highp float; precision highp int;
in vec3 position; in vec4 aNF; in vec4 aWA; in uint aPart;
uniform mat4 viewMatrix, projectionMatrix;
${STATE}${DEFORM}${FLOW}${JOINT}
uniform float uShow;             // while something is held: porcelain counts as this much farther away (metres), so that the held part shows whole through what lies close over it
uniform float uGrow, uPxr;       // threads of a scene get this many pixels thicker all round: no line may get lost on the light ground
uniform float uHome;             // 1: where the part lies at rest, not where it is
uniform float uPath;             // vessels and nerves of a round get no thinner than this (css px), but never thicker than 6 mm for it: a small figure would be all lines; 0: as they are
uniform float uThin;             // how thick the held part is (metres). A nerve or a lymph node that would be a hair or a dot in the whole body is drawn 5 css px thick, at most 2 more on each side; 0: nothing is held
out float vS;
out vec3 vW; centroid out vec3 vC; out vec3 vL; centroid out vec3 vN; centroid out vec3 vF; centroid out vec2 vWA; out float vZ;
flat out vec4 vA; flat out vec4 vB; flat out float vAl; flat out int vFl; flat out uint vPart;
invariant gl_Position;
/*op:decl*/
void main(){
  vec4 s0 = st(aPart, 0), s3 = st(aPart, 3);
  vA = st(aPart, 1); vB = st(aPart, 2); vAl = s0.w; vFl = int(s3.w + .5); vPart = aPart;
  vN = unoct(aNF.xy); vF = unoct(aNF.zw); vWA = aWA.xy;
  vL = position - s3.xyz;
  vec4 q4 = st(aPart, 4), s5 = st(aPart, 5); vec3 lp = turn(vL * s5.xyz, q4); if((vFl & 1024) != 0) vL = position; vN = turn(vN / max(s5.xyz, vec3(.02)), q4); vF = turn(vF, q4);   // vL of the skin: it is one cloth over many pieces, its grain and its colour go by the place on the body
  vec3 rp = s3.xyz + lp; if(s5.w > -.5) rp += vN * s5.w * (1. - aWA.x); if((vFl & 2048) != 0){ if(s5.w < -.5) strand(int(-s5.w - .5), rp, vN, vF); else hinge(rp, vN, vF); }
  vec3 w = deform(rp, vFl >> 4) + s0.xyz; if(uHome > 0.) w = position; /*op:move*/ vS = (vFl & 512) != 0 ? position.y : dot(aWA.zw, vec2(65280., 255.)) * (16. / 65535.); int fk = (vFl >> 6) & 7;
  if(fk > 0 && uFlow[fk].w != 0.) w += vN * uFlow[fk].w * crest(vS, uFlow[fk]);
  vec4 v = viewMatrix * vec4(w, 1.); if(uGrow > 0.){ w += normalize(vN + 1e-9) * (uGrow * max(-v.z, 0.) / uPxr); v = viewMatrix * vec4(w, 1.); } if(uThin > 0. && v.z < 0.){ float k = -v.z / uPxr, g = clamp(2.5 - .5 * uThin / k, 0., 2.) * max(1. - fract(vA.w) * 2.0408, 0.); if(g > 0.){ w += normalize(vN + 1e-9) * (g * k); v = viewMatrix * vec4(w, 1.); vWA.y = mix(vWA.y, 1., .4 * g); } } if(uPath > 0. && v.z < 0. && (vFl & 1024) == 0){ float t = fract(vB.w); if(t > 0.){ float k = -v.z / uPxr, m = min(uPath, .006 / k), g = clamp(.5 * m - t * .010204 / k, 0., .5 * m) * max(1. - fract(vA.w) * 2.0408, 0.); if(g > 0.){ w += normalize(vN + 1e-9) * (g * k); v = viewMatrix * vec4(w, 1.); vWA.y = mix(vWA.y, 1., g); } } } vW = w; vC = w; vZ = -v.z;
  gl_Position = projectionMatrix * v;
  // the skin counts as 4 mm nearer than it is, so veins that lie right under it never break through
  // and so does a thin sheet of muscle that bulges in a moving joint, by as much as it bulges
  float nearer = (vFl & 1024) != 0 ? .004/*op:near*/ : s5.w > -.5 && s5.w != 0. ? s5.w * .8 + (s5.w > 0. ? .0006 : 0.) : 0.; if(uShow > 0.) nearer -= uShow * fract(vA.w) * 2.0408; if(nearer != 0. && v.z < -.05){ vec4 n = projectionMatrix * vec4(v.xy, v.z + nearer, 1.); gl_Position.z = n.z / n.w * gl_Position.w; }
}`;

// The skin gives way from the waist to the middle of the thigh to the porcelain that lies under it, soft over 6 cm. On the resting body, so it moves along with a pose. uSeed: another grain for each of the pictures that make up the one at rest
const YIELD = /* glsl */`
uniform float uSeed; float grain(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715))) + uSeed); }
float yields(float y){ return smoothstep(.59, .65, y) * (1. - smoothstep(.99, 1.05, y)); }
`;
const CLIP = /* glsl */`
uniform vec4 uClip[3]; uniform int uClipN;
bool clipped(vec3 p){ return ${each(0, 2, i => `uClipN > ${i} && dot(p, uClip[${i}].xyz) > uClip[${i}].w`, ' || ')}; }
`;

// The light of the gallery: one very large soft window at the upper left, a white floor that throws light back, edges that turn a little darker, as on a
// photographer's sweep. The same function makes porcelain: C says how much of the own colour is gone (0 none, 1 all). In porcelain every part has one pale
// colour, so that muscle, tendon and bone differ by their form alone; rel keeps tendon and hip band from going flat white. sk: skin is thin and light.
export const LIGHT = /* glsl */`
uniform vec3 uR, uU, uB;         // camera right, up, back in world space
uniform vec3 uDrape;             // light bounced from the stage colour
uniform vec3 uL1, uL2, uL3;      // the lamp, the light of the room, the bright board: they turn with the camera and are worked out once per picture
uniform float uExposure;
uniform vec4 uPla, uPlaA, uPlaB; // porcelain: colour and relief; key, fill, sky, floor; -, edge, grooves, gloss
float ggx(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d); }
vec3 lamps(vec3 base, vec3 N, vec3 V, float ao, float rough, float spec, float sss, float C, float sk, vec3 L1, vec3 L2, vec3 L3){
  vec4 a = mix(mix(vec4(1.45, .13, .15, .13), vec4(.94, .20, .36, .30), sk), uPlaA, C);      // key, fill, sky, floor
  vec4 b = mix(mix(vec4(.88, .45, 1.7, 1.8), vec4(.84, .22, .5, .4), sk), uPlaB, C);         // colour, edge, grooves, gloss
  base = max(base, 0.); float g = dot(base, vec3(.30, .55, .15)), rel = mix(.93 + .25 * (g - .12), 1. + .62 * (g - .64), smoothstep(.22, .42, g));
  base = pow(max(mix(vec3(g), base, b.x), 0.), vec3(mix(mix(1.08, .92, sk), 1., C)));
  base = mix(base, uPla.rgb * mix(1., rel, uPla.w), C); rough = mix(rough, .86, C); spec = mix(spec, .12, C) * b.w; sss *= 1. - C;
  float nv = clamp(dot(N, V), 0., 1.), w = .16 + sss * .34, d1 = dot(N, L1), k1 = clamp((d1 + w) / (1. + w), 0., 1.); k1 = mix(k1, k1 * k1, .42);
  float d2 = clamp(dot(N, L2) * .65 + .35, 0., 1.), up = dot(N, uU) * .5 + .5, occ = pow(clamp(ao, 0., 1.), b.z);
  vec3 deep = base * base * vec3(1.6, .95, .85) + base * .12, c = base * k1 * vec3(1.04, 1.015, .985) * a.x;   // deep: light that has travelled through tissue
  c += mix(deep, base, .4) * sss * (1. - k1) * .20 * vec3(1.12, .93, .88);
  c += base * d2 * a.y * vec3(.97, .995, 1.03);
  c += base * mix(vec3(a.w) * vec3(1.01, 1., .99), vec3(a.z) * vec3(.98, 1., 1.02), up);
  c *= mix(vec3(occ), pow(vec3(occ), 1. - base * .5), .8);                                     // crevices keep their hue
  float r2 = max(rough * rough, .02); vec3 H = normalize(L1 + V); float fh = 1. - clamp(dot(H, V), 0., 1.), fr = .04 + .96 * fh * fh * fh * fh * fh;
  float s = min(ggx(clamp(dot(N, H), 0., 1.), r2) * fr * clamp(d1, 0., 1.) * .8, 1.2);
  float box = smoothstep(.55, .95, dot(reflect(-V, N), L3)) * (1. - rough) * .12;
  c += (s + box) * spec * occ * vec3(1., .99, .975);
  return c * (1. - b.y * pow(1. - nv, 2.6)) * uExposure;
}
vec3 lit(vec3 base, vec3 N, vec3 V, float ao, float rough, float spec, float sss, float C, float sk){ return lamps(base, N, V, ao, rough, spec, sss, C, sk, uL1, uL2, uL3); }
// for meshes with uniforms of their own (motion.js), which know only the three axes of the camera
vec3 lit(vec3 base, vec3 N, vec3 V, float ao, float rough, float spec, float sss){ return lamps(base, N, V, ao, rough, spec, sss, 0., 0., normalize(-uR * .62 + uU * .72 + uB * .72), normalize(uR * .92 + uU * .12 + uB * .55), normalize(-uR * .5 + uU * .75 + uB * .45)); }
`;

// The skin of the body, its hair and its eyes. Everything goes by the place on the resting body (metres, the right half like the left), so no line can fall between two regions and no picture has to be loaded.
// uFace: the numbers of the tissues hair, iris, cornea, sclera (+ 1; 0: this scene has none)
const FACE = /* glsl */`
uniform vec4 uFace;
float spot(vec3 p, vec3 c, vec3 r){ p = (p - c) / r; return exp(-dot(p, p)); }
float rung(vec3 p, vec3 a, vec3 b){ vec3 d = b - a; p -= a; p -= d * clamp(dot(p, d) / dot(d, d), 0., 1.); return exp(-dot(p, p) / .000049); }
float brow(vec2 p){ float x = clamp((p.x - .012) / .043, 0., 1.), y = abs(p.y - 1.6132 + .0012 * x * x); return y / mix(.0036, .0020, x * x) + max(abs(p.x - .0336) - .0160, 0.) / .0034; }   // 1: its edge
float line(float z){ return 1.545 + .043 * smoothstep(-.045, -.005, z) + .072 * smoothstep(.024, .064, z); }   // how low the hair grows, from the neck over the ear to the brow
vec3 skin(vec3 p, float ear, float px, inout float gloss, inout float relief){
  vec3 q = vec3(abs(p.x), p.yz), t = vec3(1.); float red = 0.; gloss = .12;
  if(p.y > 1.40){
    float g = texture(uGrain, p * 60.).r - .5, far = 1. - smoothstep(1., 5., px);
    float e = ear * smoothstep(.066, .080, q.x), z = p.z, k = line(z), s = (line(z + .002) - k) * 500., hair = (1. - step(.2, ear)) * smoothstep(-.0075, .0075, (p.y - k) / sqrt(1. + s * s) + g * .004 * far);
    t *= mix(vec3(1.), vec3(.735, .765, .805) * (1. + g * .55 * far), hair); gloss *= 1. - .5 * hair;
    float y = p.y - 1.5318, u = q.x / .0262, w = max(1. - u * u, 0.), lip = z > .07 ? smoothstep(-.0011, .0011, (y > 0. ? .0076 * w - .0012 * exp(-q.x * q.x / .000006) : .0102 * w) - abs(y)) * step(q.x, .0262) : 0.;
    t *= mix(vec3(1.), vec3(.90, .58, .57), .72 * lip); gloss += lip * .55 * (y < 0. ? 1. : .45);
    red = .34 * spot(q, vec3(.043, 1.560, .066), vec3(.021, .018, .034)) + .42 * spot(q, vec3(.004, 1.560, .110), vec3(.015, .013, .020)) + .55 * e + .12 * spot(q, vec3(0., 1.503, .085), vec3(.02, .013, .02));
    gloss += .55 * spot(q, vec3(.012, 1.640, .090), vec3(.034, .017, .03)) + .75 * spot(q, vec3(0., 1.568, .113), vec3(.0065, .020, .02)) + .5 * spot(q, vec3(.047, 1.577, .064), vec3(.014, .008, .02)) + .25 * spot(q, vec3(0., 1.503, .085), vec3(.014, .010, .02));
    float b = z > .06 ? 1. - smoothstep(.3, 1.7, brow(q.xy)) : 0.; t *= mix(vec3(1.), vec3(.40, .33, .30), .85 * b); gloss *= 1. - b;
  } else if(p.y < .86 && q.x > .2) red = .5 * max(rung(q, vec3(.2926, .768, .036), vec3(.2396, .781, .037)), rung(q, vec3(.3056, .733, .053), vec3(.2358, .751, .057)));
  relief = mix(1., .35, gloss); return t * mix(vec3(1.), vec3(1.02, .74, .69), red);
}
// the edge between light and shadow is warm, because light travels through the skin there; and a fine gloss where the skin is tight or moist
vec3 glow(vec3 c, vec3 base, vec3 N, vec3 V, float ao, float gloss){
  float d = dot(N, uL1), b = smoothstep(-.35, .05, d) * (1. - smoothstep(.05, .60, d)); c += base * vec3(.150, .022, .006) * b * ao;
  float nh = max(dot(N, normalize(uL1 + V)), 0.), n3 = max(dot(N, normalize(uL3 + V)), 0.); return c + vec3(1., .985, .96) * gloss * ao * (.17 * pow(nh, 46.) + .07 * pow(nh, 12.) + .05 * pow(n3, 60.));
}
// the coloured ring lies in a bowl behind clear water: light from above on one side falls through and brightens the other; a dark rim, fibres that run to the middle
vec3 iris(vec3 l){
  float r = length(l.xy) / .00645; vec2 d = l.xy / max(length(l.xy), 1e-6); float f = texture(uNoise, vec3(d * .85, r * .10)).r + .5 * texture(uNoise, vec3(d * 2.1, r * .16 + .4)).r - .75;
  vec3 c = mix(vec3(.300, .128, .040), vec3(.105, .043, .018), smoothstep(.28, .72, r)); c *= 1. + 1.5 * f; c *= 1. - .85 * smoothstep(.80, 1., r); c *= .35 + .65 * smoothstep(.21, .30, r);
  float g = dot(d, normalize(vec2(dot(uR, vec3(1., 0., 0.)) + 1e-3, 0.) * .55 + vec2(0., -.8))) * smoothstep(.1, .7, r); return c * (1.02 + .75 * g) * (1. - .5 * smoothstep(.0015, .0062, l.y));
}
// a soft window mirrored in the wet eye, always a little up and to the left of where the eye looks; and the room, faint, on the other side
vec4 wet(vec3 l, vec3 V, float px){
  vec3 n = normalize(l + vec3(0., 0., .0050)), z = vec3(0., 0., 1.), m = normalize(normalize(V - uR * .30 + uU * .42) + z * .75), q = n - m; vec2 p = vec2(dot(q, uR), dot(q, uU)); float e = max(px, .012);
  float a = (1. - smoothstep(.095 - e, .095 + e, abs(p.x))) * (1. - smoothstep(.115 - e, .115 + e, abs(p.y))), fr = pow(1. - clamp(dot(n, V), 0., 1.), 4.); vec2 k = p - vec2(.42, -.40);
  float b = .16 * exp(-dot(k, k) * 26.); return vec4(vec3(1., .99, .97) * (a * 1.05 + b + fr * .10), clamp(a * .95 + b + fr * .12, 0., 1.));
}
`;

// half as many places twice as far apart: the same as soon as one pixel covers two points of the noise, for then its coarser copies are read
const lich = n => { let w = 0; for(let i = -n; i <= n; i += 2) w += 1 - (i / (n + 1)) ** 2; return `float lic${n}h(vec3 p, vec3 F, float f){ vec3 d = F * (1.5 / 64.); p *= f; return ${Array.from({ length: n + 1 }, (_, k) => 2 * k - n).map(i => `${num((1 - (i / (n + 1)) ** 2) / w)} * texture(uGrain, p + d * ${num(i)}).r`).join(' + ')}; }`; };
const lic = n => { let w = 0; for(let i = -n; i <= n; i++) w += 1 - (i / (n + 1)) ** 2; return `float lic${n}(vec3 p, vec3 F, float f){ vec3 d = F * (1.5 / 64.); p *= f; return ${each(-n, n, i => `${num((1 - (i / (n + 1)) ** 2) / w)} * texture(uGrain, p + d * ${num(i)}).r`, ' + ')}; }`; };
export const surfFrag = /* glsl */`
precision highp float; precision highp int; precision highp sampler3D;
in vec3 vW; centroid in vec3 vC; in vec3 vL; centroid in vec3 vN; // vC: a place that surely lies on the triangle, to tell which side of a cut it is on
 centroid in vec3 vF; centroid in vec2 vWA; in float vZ;
flat in vec4 vA; flat in vec4 vB; flat in float vAl; flat in int vFl; flat in uint vPart;
uniform vec3 cameraPosition;
uniform sampler3D uNoise, uGrain; uniform vec4 uTa[${MAX_TISSUES}], uTb[${MAX_TISSUES}];
uniform float uDetail, uUnit; in float vS;
uniform float uOut, uBed, uShow, uAll; uniform highp sampler2D uHomeZ; uniform sampler2D uSoftT; uniform vec2 uZ, uPxl; uniform vec4 uHomeR;   // something stands outside: the depth of the place it left, its soft shadow; one css pixel; the piece of the window that uHomeZ shows
#define HOME(p) texture(uHomeZ, ((p) - uHomeR.xy) * uHomeR.zw).r
uniform vec4 uSplit;             // on the far side of this plane (normal, distance) everything is porcelain
uniform vec4 uVeilC;             // thin vessels and nerves in porcelain: pale by this much (w)
uniform vec4 uGlassE; uniform vec2 uGlass; uniform float uEven, uHover, uWrap;   // edge of glass; its body and its rim; 1: see-through is the same all over; the pale shell round vessels, nerves and organs
uniform vec4 uNerve; uniform float uLift;   // rounds: the colour of the nerves (w: number of their tissue + 1), the least lightness of a path in the dark
uniform vec4 uShell, uQuiet, uShellR;       // the shell: how pale (x + y c); in the dark its own colour (w: how much of it) and the light along its edge
uniform vec4 uEdge;              // breathing: a line of this colour along the outline of what is see-through (w: how much); the shell gets a grey one on the light ground, its lit side was lost in the white
uniform vec4 uWv[9];             // up to three glowing fronts: origin (w 1: along a line, 0: from a point), direction (w: width), colour (w: place of the front)
vec3 front(int k){ vec4 a = uWv[k*3-3], b = uWv[k*3-2], c = uWv[k*3-1]; float s = a.w > .5 ? dot(vW - a.xyz, b.xyz) : distance(vW, a.xyz), e = (s - c.w) / b.w; return c.rgb * (e > 0. ? exp(-e * e * 9.) : exp(e * 1.7)); }
${CLIP}${YIELD}${LIGHT}${FLOW}
uniform vec2 uRes;
#if defined(GHOST) && !defined(BACK)
uniform highp sampler2D uDepth;
#endif
out vec4 o;
// noise smeared along the fibre direction; steps stay close to one noise cell so the streaks are continuous
${lic(7)}
${lic(6)}
${lich(7)}
${lich(6)}
vec3 bump(vec3 N, vec3 P, float h){
  vec3 dx = dFdx(P), dy = dFdy(P); float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1);
  vec3 m = abs(det) * N - sign(det) * (hx * r1 + hy * r2); float l = dot(m, m); return l > 0. ? m / sqrt(l) : N;
}
${FACE}/*op:decl*/ void main(){ /*op:cut*/
#ifdef CUT
  if((vFl & 4096) == 0 && clipped(vC)) discard;   // only while a plane cuts: a shader that may throw a point away keeps the card from testing the depth first
  if((vFl & 512) != 0 && yields(vS) > grain(gl_FragCoord.xy)) discard;
#endif
  vec3 N = normalize(vN + 1e-6), V = normalize(cameraPosition - vW); bool back = !gl_FrontFacing; 
  if(back) N = -N;
  float wn = vWA.x > .02 && vWA.x < .98 ? texture(uGrain, vL / uUnit * 60.).r : .5;
  float w = smoothstep(.34, .66, vWA.x + (wn - .5) * .30 * step(.02, vWA.x) * step(vWA.x, .98));
  vec3 base = mix(vA.rgb, vB.rgb, w);
  int t = int(w > .5 ? vB.w + .5 : vA.w);                  // the fraction of vA.w is the amount of porcelain
  if(uNerve.w > 0. && t == int(uNerve.w) - 1) base = uNerve.rgb;
  if(uLift > 0. && fract(vB.w) > 0. && (vFl & 1024) == 0){ const vec3 Y = vec3(.2126, .7152, .0722); float l = dot(base, Y); if(l < uLift){ base *= min(uLift / max(l, 1e-4), 1. / max(max(base.r, base.g), max(base.b, 1e-4))); l = dot(base, Y); base += (1. - base) * max(0., (uLift - l) / (1. - l)); } }   // first stronger, then paler: the hue stays
  float C = fract(vA.w) * 2.0408; C = C * C * (3. - 2. * C); if(uSplit.w < 1e8){ float e = dot(uSplit.xyz, vW) - uSplit.w; C = max(C, clamp(e / max(fwidth(e), 1e-9) + .5, 0., 1.)); }
  float sk = float((vFl >> 10) & 1); /*op:clay*/
#ifndef GHOST
  // the empty place of a pulled part: what lies deeper there has its own colour, darker, and the shadow of the rim on the side of the lamp
  float bed = 0., rim = 0.; vec2 sq = gl_FragCoord.xy / uRes;
  if(uOut > 0. && C + uAll > 0.){ float z = HOME(sq); if(z < 1. && vZ > uZ.x * uZ.y / (uZ.y - z * (uZ.y - uZ.x)) - max(uShow, .0015)){ bed = uBed; vec2 q = uPxl * vec2(-.6, .8);
    rim = (step(1., HOME(sq + q * 2.)) + step(1., HOME(sq + q * 4.)) + step(1., HOME(sq + q * 7.)) + step(1., HOME(sq + q * 11.))) * .25; C *= 1. - bed; base = mix(base, mix(vec3(dot(base, vec3(.30, .55, .15))), base, .6), bed); } }
#endif
#ifndef GHOST
  float gl = 0., gr = 1., near = length(fwidth(vL)); int fc = 0; if(uFace.x > 0.){
    if(sk > .5){ if(t == int(uFace.x) - 1){ if(vL.z > .06 && vL.y < 1.623){ fc = 2; float b = vL.y > 1.603 ? smoothstep(.35, 1.15, brow(vec2(abs(vL.x), vL.y)) + 1.1 * (texture(uGrain, vL * vec3(90., 20., 60.)).r - .5)) : 0.; base = mix(vec3(.1022, .0612, .0437) * 2.1, vB.rgb * vec3(.86, .80, .76), b); } } else { fc = 1; base *= skin(vL, fract(vB.w) * 4., near * 3840., gl, gr); } }
    else if(t == int(uFace.y) - 1) fc = 3; else if(t == int(uFace.w) - 1){ fc = 4; base *= mix(vec3(.97, .955, .94), vec3(.93, .74, .69), .6 * smoothstep(.0070, .0125, abs(vL.x))); }
  }
#endif
  vec4 ta = uTa[t], tb = uTb[t]; int pat = int(ta.x + .5); float f = ta.y, h = 0., v = 0.;
  float px = length(fwidth(vL)) * f * 64.;                 // texels of noise under one pixel
  float keep = 1. - smoothstep(6., 40., px);
  if(uDetail > 0. && keep > 0.){
    vec3 p = vL;
    if(pat == 1){
      vec3 F = normalize(vF - N * dot(vF, N) + 1e-5);
      float wa = 1. - smoothstep(1.5, 7., px), a = 0., b, end = smoothstep(.72, .92, abs(dot(normalize(vF + 1e-6), N)));   // on the cut end of a fibre there is no direction to follow
      if(wa > 0.){ if(px > 2.) a = lic7h(p, F, f) - .5; else a = lic7(p, F, f) - .5; } if(px > 6.) b = lic6h(p + 7.31 * uUnit, F, f * .30) - .5; else b = lic6(p + 7.31 * uUnit, F, f * .30) - .5;
      v = a * 1.9 * wa + b * 1.9; if(end > 0.){ vec4 n = texture(uNoise, p * f); v = mix(v, (n.a - .5) + (n.r - .5) * .6, end); } h = v;
    } else if(pat == 2){
      vec4 n = texture(uNoise, p * f); float e = smoothstep(.0, .35, n.b);
      v = (e - .8) * .8 + (n.r - .5) * .7; h = (1. - n.g) * .7 + e * .5;
    } else if(pat == 3){
      vec4 n = texture(uNoise, p * f), m = texture(uNoise, p * f * 3.1);
      v = (n.r - .5) * .9 + (m.g - .45) * .5; h = m.g * -.5 + n.r * .3;
    } else if(pat == 4){
      vec4 n = texture(uNoise, p * f), m = texture(uNoise, p * f * 3.7);
      float pit = smoothstep(.30, .08, m.g) * smoothstep(.45, .7, n.r);
      v = (n.r - .5) * .9 + (m.a - .5) * .18 - pit * .8; h = n.r * .25 + m.r * .22 - pit * .6;
    } else if(pat == 5){
      vec4 n = texture(uNoise, p * f), m = texture(uNoise, p * f + n.rgr * .09);
      float r = 1. - smoothstep(.0, .055, abs(m.r - .5)); float r2 = 1. - smoothstep(.0, .05, abs(texture(uNoise, p * f * 2.3 + .37).r - .5));
      v = (n.r - .5) * .35; base = mix(base, base * vec3(.80, .38, .36), (r * .42 + r2 * .20) * ta.w * 3.2 * keep); h = r * .25;
    } else if(pat == 6){
      vec4 n = texture(uNoise, p * f), m = texture(uNoise, p * f * 6.); v = (n.r - .5) * .7 + (m.a - .5) * .25; h = m.g * .28 + m.a * .10;
    } else if(pat == 7){
      vec4 n = texture(uNoise, p * f); v = (n.a - .5) + (n.r - .5) * .6; h = n.r * .3;
    } else {
      vec4 n = texture(uNoise, p * f); v = n.r - .5; h = n.r * .5;
    }
#ifndef GHOST
    if(uFace.x > 0. && sk > .5){ if(t == int(uFace.x) - 1) v *= .5; else { v *= .45; h *= gr; } }
#endif
    v *= keep * uDetail; h *= keep * uDetail;
    base *= 1. + v * ta.w * 2.2;
    N = bump(N, vW, h * ta.z * .012 / f * .09);
  }
  /*op:base*/ float ao = mix(1., clamp(vWA.y, 0., 1.), .88); if(back) ao *= .72;
  int fk = (vFl >> 6) & 7; float fl = fk > 0 ? crest(vS, uFlow[fk]) : 0.;
#ifdef GHOST
#ifndef BACK
  if(gl_FragCoord.z > texture(uDepth, gl_FragCoord.xy / uRes).r + 1e-6) discard;
#endif
  // glass on a light ground: almost clear in the middle, dark where one looks along the wall. Porcelain, and the body while a layer comes or goes, is the same all over
  float e = (vFl & 8) != 0 ? 0. : max(C, uEven), nv = abs(dot(normalize(vN), V)), fr = pow(1. - nv, 2.2), a = clamp(vAl * (uGlass.x + uGlass.y * fr) * 1.25, 0., 1.); a = mix(mix(a, 1., smoothstep(.75, 1., vAl)), vAl, e);
  vec3 c = lit(mix(base, vec3(.92, .94, .96), .22 * (1. - e)), N, V, mix(1., ao, e), mix(.22, tb.x, e), mix(.8, tb.y, e), mix(.7, tb.z, e), C, sk); c = mix(c, uGlassE.rgb, uGlassE.w * fr * (1. - e)); if((vFl & 4) != 0){ c = mix(c, base * vec3(.30, .52, .62), .35 + .5 * fr); a = mix(a, 1., .7 * fr); }   // something clear that is held
#ifndef BACK
  float near = length(fwidth(vL)); if(uFace.z > 0. && t == int(uFace.z) - 1 && (vFl & 4) == 0){ if(vAl < .15) discard; vec4 g = wet(vL, V, near * 100.); c = mix(g.rgb, c, C); a = mix(g.a, a, C); if(a > 0.) c /= max(a, 1e-3) * (1. - C) + C; }
#endif
#ifdef BACK
  if(uWrap > 0.){ vec3 g = pow(max(c, 0.), vec3(1. / 2.2)), q = pow(uShell.x + uShell.y * g, vec3(2.2)); if(uEdge.w > 0.) q *= mix(vec3(1.), vec3(.46, .50, .58), smoothstep(.45, .92, 1. - nv)); if(uQuiet.w > 0.) q = mix(q, uQuiet.rgb * (.45 + .75 * dot(g, vec3(.3, .55, .15))) + uShellR.rgb * pow(1. - nv, uShellR.w), uQuiet.w); c = mix(c, q, uWrap * C); }
#else
  if(uEdge.w > 0. && (vFl & 8) == 0){ float r = uEdge.w * (1. - C) * smoothstep(.42, .80, 1. - nv); c = mix(c, uEdge.rgb, r); a = mix(a, .96, r); }
#endif
  if(fk > 0 && fk != 7 && uFlow[fk].y != 0.){ c += uFlowC[fk].rgb * fl; a = max(a, fl * .8); }   // the air is seen in its pipes: the lungs round them stay pink
  int wv = (vFl >> 13) & 3; if(wv > 0){ vec3 g = front(wv); c += g; a = max(a, min(.85, max(g.r, max(g.g, g.b)))); } /*op:glass*/
#else
  if(fc == 2){ tb = vec4(.95, .06, .40, 0.); ao = mix(ao, 1., .6); }
  vec3 c = lit(base, N, V, ao, tb.x, tb.y, tb.z, C, sk); if(fc == 1) c = mix(glow(c, base, N, V, ao, gl), c, C); else if(fc == 3) c = mix(iris(vL) * ao, c, C); else if(fc == 4) c *= 1. - .34 * (1. - C) * smoothstep(.0005, .0070, vL.y); if(uLift > 0. && fract(vB.w) > 0. && sk < .5) c = mix(c, base * (.70 + .54 * abs(dot(N, V))), .75 * (1. - C)); if(bed > 0.) c = mix(c, mix(c * .72 * (1. - .44 * rim), vec3(.034, .025, .027), .2), bed); if(uOut > 0.) c *= 1. - .22 * uOut * C * texture(uSoftT, sq + uPxl * vec2(-8., 14.)).r; if(uVeilC.w > 0.) c = mix(c, uVeilC.rgb, uVeilC.w * C);
  if(fk > 0 && uFlow[fk].y != 0.) c = c * (1. - uFlowC[fk].w * (1. - fl)) + uFlowC[fk].rgb * fl * (.55 + .45 * abs(dot(N, V)));
  int wv = (vFl >> 13) & 3; if(wv > 0) c += front(wv) * (.6 + .4 * abs(dot(N, V)));
  float a = 1.; /*op:light*/
#endif
  if((vFl & 1) != 0){ c *= uHover; c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, 1.06); }        // under the pointer: a little brighter. What is picked needs no mark: it alone has its colour
  o = vec4(c * a, a);
}`;

// only the depth
export const depthFrag = /* glsl */`
precision highp float; precision highp int; centroid in vec3 vC; flat in int vFl; in float vS; ${CLIP}${YIELD}
/*op:decl*/ void main(){ /*op:cut*/
#ifdef CUT
  if((vFl & 4096) == 0 && clipped(vC)) discard;
  if((vFl & 512) != 0 && yields(vS) > grain(gl_FragCoord.xy)) discard;
#endif
}`;

// part id in rg, distance in ba: read back once the camera rests, used for hover, picking and label anchors
export const idFrag = /* glsl */`
precision highp float; precision highp int;
in vec3 vW; in float vZ, vS; flat in uint vPart; flat in int vFl;
uniform vec2 uZ; uniform int uFig; ${CLIP}${YIELD}
out vec4 o;
#define vC vW
/*op:decl*/ void main(){ /*op:cut*/
#ifdef CUT
  if((vFl & 4096) == 0 && clipped(vW)) discard;
  if((vFl & 512) != 0 && yields(vS) > .5) discard;
#endif
  uint i = vPart + 1u + uint(uFig) * 4096u; float z = clamp((vZ - uZ.x) / (uZ.y - uZ.x), 0., 1.) * 65535.; uint d = uint(z);
  o = vec4(float(i & 255u), float(i >> 8), float(d >> 8), float(d & 255u)) / 255.;
}`;

export const fsVert = /* glsl */`
precision highp float; in vec3 position; out vec2 uv; void main(){ uv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

const S = 18;   // places looked at around every point
export const aoFrag = /* glsl */`
precision highp float; precision highp int;
in vec2 uv; out vec4 o;
uniform highp sampler2D uDepth, uCoarse; uniform ivec3 uCell; uniform mat4 uPI; uniform vec2 uPx; uniform float uRad, uPs, uSeed; uniform vec2 uZ;
// this picture is half as fine as the depth: its points fall on the border between two depth pixels, so they are moved to the middle of one (else rounding draws fine stripes)
vec3 at(vec2 q, float d){ return vec3((q * 2. - 1.) * vec2(uPI[0][0], uPI[1][1]) + uPI[3].xy, uPI[3].z) / (uPI[2].w * (d * 2. - 1.) + uPI[3].w); }   // uPI undoes a perspective: most of it is zero
vec3 vp(vec2 q){ q = (floor(q / uPx - .25) + .5) * uPx; return at(q, textureLod(uDepth, q, 0.).r); }
// the places around it come from the depth of every second pixel (uCell.x): they lie far apart, and reading them all over the large picture is what took the time
vec3 vq(vec2 q){ float c = float(uCell.x); vec2 k = floor(q / uPx / c); return at((k * c + c * .5 - .5) * uPx, texelFetch(uCoarse, clamp(ivec2(k), ivec2(0), uCell.yz), 0).r); }   // outside the picture its edge goes on
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float sq(float t){ return t * t; } vec2 turn2(vec2 a, vec2 b){ return vec2(a.x * b.x - a.y * b.y, a.y * b.x + a.x * b.y); }
float tap(vec2 q, vec3 P, vec3 N, float i2, float lift){ vec3 v = vq(q) - P; float vv = dot(v, v), f = max(1. - vv * i2, 0.); return f * f * max(dot(v, N) - lift, 0.) / (sqrt(vv) + 1e-6); }
void main(){
  float d0 = textureLod(uDepth, uv, 0.).r; if(d0 >= 1.){ o = vec4(1., 0., 0., 1.); return; }
  vec3 P = vp(uv), a = vp(uv + vec2(uPx.x, 0.)) - P, b = P - vp(uv - vec2(uPx.x, 0.)), c = vp(uv + vec2(0., uPx.y)) - P, d = P - vp(uv - vec2(0., uPx.y));
  vec3 dx = abs(a.z) < abs(b.z) ? a : b, dy = abs(c.z) < abs(d.z) ? c : d; vec3 N = normalize(cross(dx, dy));
  float r = fract(ign(gl_FragCoord.xy) + uSeed), sum = 0.;
  float R = uRad, rp = min(R * uPs / -P.z, .22), i2 = 1. / (R * R), lift = .0012 * -P.z, ang = r * 6.2832; vec2 e = vec2(cos(ang), sin(ang)), k = vec2(uPx.x / uPx.y, 1.) * rp;
  ${each(0, S - 1, i => `sum += tap(uv + k * turn2(e, vec2(${num(Math.cos(i * 2.39996))}, ${num(Math.sin(i * 2.39996))})) * sq((${num(i)} + r) * ${num(1 / S)}), P, N, i2, lift);`)}
  float ao = max(0., 1. - sum * 2.6 / ${num(S)}); ao = ao * ao * .55 + ao * .45;
  o = vec4(ao, (-P.z - uZ.x) / (uZ.y - uZ.x), 0., 1.);
}`;

// one pixel of the depth out of 2 x 2 or 4 x 4
export const coarseFrag = /* glsl */`
precision highp float; uniform highp sampler2D uDepth; uniform ivec3 uCell; out vec4 o;
void main(){ o = vec4(0.); gl_FragDepth = texelFetch(uDepth, min(ivec2(gl_FragCoord.xy) * uCell.x + uCell.x / 2 - 1, textureSize(uDepth, 0) - 1), 0).r; }`;

export const blurFrag = /* glsl */`
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uT; uniform vec2 uDir;
void main(){
  vec2 c = texture(uT, uv).rg; float s = c.r * .24, w = .24;
  vec2 t; float q; ${each(1, 4, i => each(0, 1, k => `t = texture(uT, uv + uDir * ${num(k ? i : -i)}).rg; q = ${num(Math.exp(-i * i / 9) * .24)} * exp(-abs(t.g - c.g) * 260.); s += t.r * q; w += q;`))}
  o = vec4(s / w, c.g, 0., 1.);
}`;

// The outline of what floats, very small: once out of the picture, then softened to both sides. s: standard deviation in points of the small picture
export const castFrag = /* glsl */`
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uT, uGhost; uniform vec2 uDir; uniform float uOn;
void main(){ vec2 e = uDir; float a = 0., g = 0.; for(int y = 0; y < 4; y++) for(int x = 0; x < 4; x++){ vec2 q = uv + e * (vec2(float(x), float(y)) - 1.5) * .25; a += texture(uT, q).a; if(uOn > 0.) g += texture(uGhost, q).a; } a /= 16.; o = vec4(1. - (1. - a) * (1. - g / 16. * .7)); }`;
export const softFrag = /* glsl */`
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uT; uniform vec2 uDir;
void main(){ float s = 0., w = 0.; for(int i = -5; i <= 5; i++){ float d = float(i) * 2., k = exp(-d * d / 32.); s += k * texture(uT, uv + uDir * (d + .5 * sign(d))).r; w += k; } o = vec4(s / w); }`;

// The ground is the sweep of the css (page and picture meet without a seam), so it is laid down in the colours of the screen, as a page does it, and the
// model is laid on it there too. tone() is for the model alone: over the ground it would turn the white of the page grey.
const TONE = /* glsl */`
vec3 tone(vec3 c){ // neutral: keeps hue, compresses highlights only
  float st = .72, ds = .18;
  float pk = max(c.r, max(c.g, c.b)); if(pk < st) return c; float d = 1. - st, np = 1. - d * d / (pk + d - st); c *= np / pk;
  float g = 1. - 1. / (ds * (pk - np) + 1.); return mix(c, vec3(np), g);
}
vec3 srgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
`;
// the finished picture out of several (Stage.refine)
export const copyFrag = /* glsl */`
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uT; void main(){ o = vec4(texture(uT, uv).rgb, 1.); }`;
// what stands outside, as an outline for its shadow
export const flatFrag = /* glsl */`precision highp float; out vec4 o; void main(){ o = vec4(1.); }`;
// a portrait in the colours of the screen, on nothing
export const faceFrag = /* glsl */`
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uT; ${TONE}
void main(){ vec4 c = texture(uT, uv); o = c.a > .003 ? vec4(srgb(tone(c.rgb / c.a)) * c.a, c.a) : vec4(0.); }`;
export const compFrag = /* glsl */`
precision highp float; precision highp int; in vec2 uv; out vec4 o;
uniform sampler2D uColor, uAO, uGhost, uGlow; uniform vec2 uPx; uniform vec4 uOn; // uPx: one css pixel; ao, ghost, -, glow
uniform vec3 uBg0, uBg1, uBg2, uBg3, uPool, uRimC; uniform vec2 uC, uSink; uniform sampler2D uWas; uniform vec4 uWarp; uniform float uMix, uFlat, uPoolA, uRim, uFade, uSinkA; uniform sampler2D uSoftT; uniform vec4 uSoft, uFeet; uniform float uPart, uFeetA; /* this picture is one of several that are added up */   // pool of light, ground, floor, wall, deeper pool; uSink: between these heights (from the top) the figure sinks into the light
${TONE}
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float cover(vec2 q){ float a = texture(uColor, q).a; return uOn.y > 0. ? 1. - (1. - a) * (1. - texture(uGhost, q).a) : a; }
void main(){
  float y = 1. - uv.y; vec3 bg = mix(uBg3, uBg1, min(y / .45, 1.)); bg = mix(bg, uBg3, clamp((y - .45) / .33, 0., 1.)); bg = mix(bg, uBg2, clamp((y - .78) / .22, 0., 1.));
  vec2 q = uv - vec2(uC.x, .58); bg = mix(uBg0, bg, min(length(q / vec2(.56, .64)), 1.)); if(uPoolA > 0.) bg = mix(bg, uPool, uPoolA * max(1. - length(q / vec2(.48, .56)), 0.)); vec3 bare = bg;
  float keep = uFade * (1. - uSinkA * clamp((y - uSink.x) / max(uSink.y - uSink.x, 1e-4), 0., 1.));
  if(uFeetA > 0.){ float d = clamp(1. - length((uv - uFeet.xy) * uFeet.zw), 0., 1.); d = min(d * 1.7, 1.); bg += uFeetA * keep * vec3(.92, 1., 1.12) * d * d * (3. - 2. * d); }   // on a dark page the floor at the feet is a little lighter, else the figure would hang in the air
  // On a light ground the outline of a dark body shows every step of a two-sample edge. Where the ground is near, the colour is taken from the points around, too; inside the body nothing is softened
  vec4 c = texture(uColor, uv); { vec2 t = .5 / vec2(textureSize(uColor, 0)); vec4 b = .25 * (texture(uColor, uv + t) + texture(uColor, uv - t) + texture(uColor, uv + vec2(t.x, -t.y)) + texture(uColor, uv + vec2(-t.x, t.y))); if(b.a > 0. && b.a < .999) c = mix(c, b, .75); }
  if(uOn.x > 0. && c.a > 0.){ float ao = mix(1., texture(uAO, uv).r, uOn.x); c.rgb *= mix(vec3(ao), pow(vec3(ao), vec3(.85, 1.05, 1.08)), .6); }
  if(uOn.y > 0.){ vec4 g = texture(uGhost, uv); c = g + c * (1. - g.a); }
  if(uOn.w > 0.){ vec4 g = texture(uGlow, uv); float a = .6 * min(g.a, 1.); c = vec4(g.rgb, a) + c * (1. - a); }
  float rim = 0.; if(uRim > 0. && c.a < .999){ vec2 e = uPx; rim = uRim * .175 * (cover(uv + vec2(e.x, 0.)) + cover(uv - vec2(e.x, 0.)) + cover(uv + vec2(0., e.y)) + cover(uv - vec2(0., e.y))); }   // pale things: a hair of shadow round the outline
  float a = c.a; vec4 f = vec4(0., 0., 0., a); if(a > 0.) f.rgb = srgb(tone(c.rgb / a)) * a; f += vec4(uRimC, 1.) * rim * (1. - a);   // the figure and its rim, in the colours of the screen, without the ground
  // one layer over another: the picture before the change lies over the new one and goes. It is moved and scaled with the camera; where it ends, its edge is soft
  if(uMix > 0.){ vec2 p = uv * uWarp.x + uWarp.yz, e = min(p, 1. - p); f = mix(f, texture(uWas, p), uMix * (uWarp.w > 0. ? smoothstep(0., uWarp.w, min(e.x, e.y)) : 1.)); }
  if(uFlat == 1.){ o = f; return; }
  if(uSoft.x > 0.) bg = mix(bg, vec3(.082, .094, .118) * uSoft.z, uSoft.x * keep * texture(uSoftT, uv + vec2(0., uSoft.y)).r);   // what floats throws its own outline softly down on the ground
  f *= keep; vec3 col = bg * (1. - f.a) + f.rgb;
  // what stands, taken off the empty ground: as little veil as gives the same over it (Stage.still). 3: out of the finished picture, which keeps in a how much of a point the figure covers
  if(uFlat > 1.){ vec4 k = uFlat > 2. ? texture(uWas, uv) : vec4(col, f.a); vec3 d = k.rgb - bare; d = sign(d) * max(abs(d) - .003, 0.); vec3 n = max(d / max(1. - bare, 1e-3), -d / max(bare, 1e-3)); float A = clamp(max(k.a, max(n.r, max(n.g, n.b))), 0., 1.); o = A > .002 ? vec4(clamp(k.rgb - bare * (1. - A), 0., A), A) : vec4(0.); return; }
  o = vec4(col + (ign(gl_FragCoord.xy) - .5) / 255., uPart < 1. ? f.a : 1.) * uPart;
}`;

// The cutting plane, drawn over the finished picture with the colours of the page.
// The half towards the viewer lies over the body, the rim behind it is hidden by the body.
export const planeVert = /* glsl */`
precision highp float; in vec3 position; in vec2 aQ; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uO, uX, uY; out vec2 vQ; void main(){ vQ = aQ; gl_Position = projectionMatrix * viewMatrix * vec4(uO + uX * aQ.x + uY * aQ.y, 1.); }`;
export const planeFrag = /* glsl */`
precision highp float; in vec2 vQ; out vec4 o; uniform vec4 uInk; uniform vec2 uRes; uniform float uRound, uFill, uW, uA; uniform highp sampler2D uDepth;   // uFill: how strong the sheet is; uW: width of the line in points of the screen; uA: all of it
void main(){
  float z = texture(uDepth, gl_FragCoord.xy / uRes).r, a;
  if(uRound > .5){ float r = length(vQ), e = (r - 1.) / max(fwidth(r), 1e-9), line = clamp(uW * .5 + .5 - abs(e), 0., 1.); a = max(uFill * clamp(.5 - e, 0., 1.), line * (vQ.y > 0. ? .5 * step(1., z) : 1.)); }
  else { vec2 p = (abs(vQ) - 1.) / max(fwidth(vQ), vec2(1e-9)); float e = max(p.x, p.y); a = max(uFill * clamp(.5 - e, 0., 1.), .7 * min(uW, 1.) * clamp(uW * .5 + .5 - abs(e), 0., 1.)) * step(gl_FragCoord.z, z + 1e-6); }
  o = vec4(uInk.rgb, a * uA);
}`;
