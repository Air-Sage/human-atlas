// One dissectable scene (body, organ, tissue, cell or molecule): geometry per layer plus a state row per part.
import * as THREE from 'three';
import { looksOf, hex2lin, PATH } from './tissues.js';
import { blocks, owners } from './blocks.js';
import { towards } from './sight.js';

const W = 1024, DUCT = /^(lacrimal (sac|canaliculus|papilla|punctum)|ampulla of lacrimal)/i, EAR = /heli|tragic|tragus|auric|conch|scapha|triangular/i;
const spin = (v, a, b, c, w) => { const x = b * v[2] - c * v[1] + w * v[0], y = c * v[0] - a * v[2] + w * v[1], z = a * v[1] - b * v[0] + w * v[2]; return [v[0] + 2 * (b * z - c * y), v[1] + 2 * (c * x - a * z), v[2] + 2 * (a * y - b * x)]; };
export const F = { HOVER: 1, SELECT: 2, GLASS: 8 };   // dim (cannot be picked) has no look any more; 8 now marks what is glass by nature: the cornea, the lens, a membrane
// index ranges for one multi-draw call; ranges that follow each other become one
class Runs {
  constructor(n, bytes){ this.s = new Int32Array(n); this.c = new Int32Array(n); this.b = bytes; this.clear(); }
  clear(){ this.n = 0; this.e = -1; }
  add(s, c){ if(this.e === s) this.c[this.n-1] += c; else { this.s[this.n] = s * this.b; this.c[this.n++] = c; } this.e = s + c; }
}
const LISTS = ['opaque', 'part', 'faint', 'before', 'back', 'ghost', 'id', 'clear', 'home'], lists = (n, bytes) => Object.fromEntries(LISTS.map(k => [k, new Runs(n, bytes)]));

export class Model {
  constructor(def){
    this.def = def; this.id = def.id; this.unit = def.unit || 1;
    const P = this.parts = def.parts, N = this.N = P.length;
    const rows = Math.max(1, Math.ceil(N * 6 / W));
    this.packs = def.packs || def.layers;
    this.S = new Float32Array(W * rows * 4);
    this.tex = new THREE.DataTexture(this.S, W, rows, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.needsUpdate = true;
    this.ch = new Float32Array(N); this.chT = new Float32Array(N);   // 0 own colour, 1 porcelain: now, and where it goes
    this.al = new Float32Array(N); this.alT = new Float32Array(N).fill(1); this.op = new Float32Array(N).fill(1);
    this.off = new Float32Array(N * 3); this.offT = new Float32Array(N * 3); this.drag = new Float32Array(N * 3);
    this.ce = new Float32Array(N * 3); this.hs = new Float32Array(N * 3); this.lev = new Uint8Array(N); this.rad = new Float32Array(N); this.cls = new Uint8Array(N); this.hi = new Uint8Array(N); this.dim = new Uint8Array(N); if(def.id === 'body'){ const k = def.layers.findIndex(l => l.id === 'skin'); this.over = Uint8Array.from(def.parts, p => +(p.L === k)); }
    this.ready = new Uint8Array(N); this.whole = P.some(p => p.nocut) ? Uint8Array.from(P, p => p.nocut ? 1 : 0) : null;   // parts that a cutting plane leaves in one piece
    this.tissue = looksOf(def);
    P.forEach((p, i) => {
      this.ce.set(p.ce, i * 3); for(let q = 0; q < 3; q++) this.hs[i*3+q] = p.sz[q] / 2; this.rad[i] = Math.hypot(...p.sz) / 2;
      this.S.set(p.ce, i * 24 + 12); this.S[i * 24 + 19] = 1; this.S[i * 24 + 20] = this.S[i * 24 + 21] = this.S[i * 24 + 22] = 1; if(p.op) this.op[i] = p.op;
    });
    this.jit = def.jitter ?? (def.id === 'body' ? .07 : .16);
    this.colorNatural();
    this.layers = []; this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false;
    this.extra = new THREE.Scene();                       // section cap, flow particles, scan slices
    this.ex = { radial: 0, system: 0, region: 0 };
    this.moving = true; this.speed = 7;
    this.byLayer = def.layers.map(() => []); this.byPack = this.packs.map(() => []); P.forEach((p, i) => { this.byLayer[p.L].push(i); this.byPack[def.packs ? p.k || 0 : p.L].push(i); });
  }

  // DUCT: the ways of the tears lie open in the corner of the eye; there the skin is pale pink, not the red of the inside of the body
  // ---- colours -------------------------------------------------------------------------------------------------
  setColor(i, a, b){
    const p = this.parts[i], S = this.S, ta = this.tissue[p.t[0]], tb = this.tissue[p.t[1]], o = i * 24;
    const ca = a || hex2lin(p.col || this.id === 'body' && DUCT.test(this.def.concepts[p.c][0]) && '#dba294' || ta.hex), cb = b || a || hex2lin(p.colB || p.col || tb.hex), h = Math.sin((this.def.id === 'body' ? p.c : i) * 12.9898 + 4.1) * 43758.5453, v = a || ta.name === 'skin' ? 1 : 1 + (h - Math.floor(h) - .5) * this.jit;
    this.tint = (this.tint || 0) + 1; S[o+4] = ca[0] * v; S[o+5] = ca[1] * v; S[o+6] = ca[2] * v; S[o+7] = ta.i + this.ch[i] * .49; S[o+8] = cb[0] * v; S[o+9] = cb[1] * v; S[o+10] = cb[2] * v; S[o+11] = tb.i + (this.slim ||= this.paths())[i]; this.dirty = true;
  }
  // (.25 on a piece of skin: it belongs to the ear, where no hair grows and the blood shines through)
  // Vessels and nerves of the body: how thick each is, as a fraction behind the number of its second tissue (.49: 1 cm or more, 0: no path). The shader keeps them from getting thinner than a line (uPath)
  paths(){ const F = new Float32Array(this.N); if(this.id === 'body') this.parts.forEach((p, i) => { if(PATH.has(this.tissue[p.t[0]].name)) F[i] = Math.max(.002, Math.min(1, this.thick([i]) / .01) * .49); else if(EAR.test(this.def.concepts[p.c][0]) && p.r === 'head' && this.def.layers[p.L].id === 'skin') F[i] = .25; }); return F; }
  // who is porcelain: f(part) gives 0 (own colour) or 1. The number travels in the fraction of the tissue index, so it costs neither room nor reading; it runs in
  // a straight line of .34 s, which the shader makes soft
  setChalk(f, now){ for(let i = 0; i < this.N; i++){ const v = +f(i); if(this.chT[i] !== v){ this.chT[i] = v; this.moving = true; } if(now && this.ch[i] !== v) this.ch[i] = v; } if(now) this.dirty = true; }
  colorNatural(){ for(let i = 0; i < this.N; i++) this.setColor(i); }

  // ---- geometry ------------------------------------------------------------------------------------------------
  addLayer(L, g){
    if(!g.blocks) Object.assign(g, blocks(g.index, g.ranges)); const ids = this.byPack[L], n = ids.length, B = g.blocks, layer = { L, ids, ranges: g.ranges, g, wide: !g.near, base: new Int32Array(n), blocks: [] };
    for(let b = 0; b < B.length; b += 2){ const a = B[b], e = b + 2 < B.length ? B[b+2] : n; layer.base.fill(B[b+1], a, e); layer.blocks.push({ a, e, v: B[b+1], full: null, fine: null, list: lists(e - a, layer.wide ? 4 : 2), less: null }); }
    this.dress(layer); this.layers[L] = layer;
    for(const i of ids) this.ready[i] = 1; this.came = (this.came || 0) + 1;
    this.moving = true; this.dirty = true; this.fresh = true;
    return layer;
  }
  // What the graphics card needs of a layer. Point owners and short point numbers are only needed there, so they are let go once they have
  // arrived; if the card forgets everything (lost context), they are made again.
  dress(l){
    const { g } = l; if(!g.part) g.part = owners(l.ids, l.ranges, g.pos.length / 3); if(!l.wide && !g.near) g.near = blocks(g.index, g.ranges).near;
    const at = (a, n, norm) => { const b = new THREE.InterleavedBuffer(a, n); return v => new THREE.InterleavedBufferAttribute(b, n, v * n, norm); }, P = at(g.pos, 3), N = at(g.nf, 4, true), W = at(g.wa, 4, true), O = at(g.part, 1), ix = new THREE.BufferAttribute(g.near || g.index, 1);
    const cut = v => { const o = O(v); o.gpuType = THREE.IntType; return { position: P(v), aNF: N(v), aWA: W(v), aPart: o }; };
    l.up = false; O(0).data.onUpload(function(){ this.array = null; l.up = true; }); g.part = null; if(g.near){ ix.onUpload(function(){ this.array = null; }); g.near = null; }
    for(const b of l.blocks){ for(const k of ['full', 'fine']) if(b[k]){ this.scene.remove(b[k]); b[k] = null; } b.full = this.sheaf(cut(b.v), ix); b.less = null; } l.mesh = l.blocks[0].full; l.lv = l.er = null;
  }
  // a mesh that is drawn with one multi-draw call listing the index ranges of the parts that are on
  sheaf(points, ix){
    const geo = new THREE.BufferGeometry(); for(const k in points) geo.setAttribute(k, points[k]); geo.setIndex(ix); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); const m = new THREE.Mesh(geo); m.frustumCulled = false; m.matrixAutoUpdate = false; m.isBatchedMesh = true; m._colorsTexture = null; m._matricesTexture = null; m._indirectTexture = null;
    m._multiDrawStarts = null; m._multiDrawCounts = null; m._multiDrawCount = 0; m._multiDrawInstances = null; this.scene.add(m); return m;
  }
  // coarser copies of the parts of a layer (lod.js): ix their point numbers, lv start and count for every part and level (count 0: no copy, the full mesh is meant), er the errors
  addLevels(l, ix, lv, er, K){ for(const b of l.blocks){ b.fine = this.sheaf(b.full.geometry.attributes, ix); b.less = lists(b.e - b.a, l.wide ? 4 : 2); b.less2 = null; } l.lv = lv; l.er = er; l.K = K; }
  // the graphics card has forgotten everything
  renew(){ for(const l of this.layers) if(l) this.dress(l); this.fresh = true; }
  // CPU copies are only needed for sections and measuring; ranges stay
  partGeometry(i){
    const p = this.parts[i], l = this.layers[this.def.packs ? p.k || 0 : p.L]; if(!l) return null; const k = (l.row ||= new Map(l.ids.map((v, j) => [v, j]))).get(i) * 4, r = l.ranges;
    return { index: l.g.index.subarray(r[k], r[k] + r[k+1]), pos: l.g.pos, wa: l.g.wa, nf: l.g.nf, v0: r[k+2], vn: r[k+3] };
  }

  // ---- state ---------------------------------------------------------------------------------------------------
  setAlpha(i, a){ a = Math.fround(a); if(this.alT[i] !== a){ if(this.alT[i] < .01) this.fresh = true; this.alT[i] = a; this.moving = true; if(this.ready[i]) this.turned = true; } }   // turned: other parts are shown than before, the stage lays the old picture over the new one (Stage.cross)
  // layers switched off, or on, for the time an animation runs; the user's own choice is kept
  setVeil(hide, show){ if(!hide.size && !this.veil && !(show && show.size) && !this.lit) return; this.veil = hide.size ? hide : null; this.lit = show && show.size ? show : null; this.moving = this.turned = true; }
  aim(i){ const L = this.parts[i].L; return !this.ready[i] || this.veil && this.veil.has(L) ? 0 : (this.lit && this.lit.has(L) ? 1 : this.alT[i]) * (this.firm && this.firm[i] ? Math.max(this.op[i], .7) : this.op[i]); }
  // what is clear by nature (lens, cornea, water of the eye) has no colour to be known by: as long as it is held it gets a body, its own tint and an edge
  body4(on){ let was = this.firm, any = false; if(on) for(let i = 0; i < this.N; i++) if(this.op[i] < .995 && this.chT[i] < .5){ if(!any){ this.firm = new Uint8Array(this.N); any = true; } this.firm[i] = 1; } if(!any) this.firm = null; if(was || any) this.moving = this.dirty = true; }
  setExplode(o){ Object.assign(this.ex, o); this.targets(); }
  targets(){
    const { radial, system, region } = this.ex, P = this.parts, T = this.offT, R = this.def.regions || {}, cols = this.def.columns || {};
    const n = this.def.layers.length;
    for(let i = 0; i < this.N; i++){
      const p = P[i], e = p.ex || [0, 0, 0], r = R[p.r], k = i * 3;
      let x = e[0] * radial, y = e[1] * radial, z = e[2] * radial;
      if(region && r){ x += r[0] * region; y += r[1] * region; z += r[2] * region; }
      if(system){ const c = cols[p.L]; if(c !== undefined){ x += (c.x || 0) * system; y += (c.y || 0) * system; z += (c.z || 0) * system; } }
      T[k] = x + this.drag[k]; T[k+1] = y + this.drag[k+1]; T[k+2] = z + this.drag[k+2];
    }
    this.moving = true;
  }
  // pose of one part about its own centre: quaternion, scale and an extra shift (used by moving molecules and machines)
  setPose(i, q, s, d){ const o = i * 24, S = this.S; if(q) S.set(q, o + 16); if(s !== undefined){ if(typeof s === 'number') S[o+20] = S[o+21] = S[o+22] = s; else S.set(s, o + 20); } if(d){ const P = this.pose ||= new Float32Array(this.N * 3); P.set(d, i * 3); } this.dirty = true; }
  // parts that a moving joint bends (null: none), and how much a muscle swells (metres)
  setBend(b){ this.bend = b; this.dirty = true; }
  swell(i, v){ this.S[i * 24 + 23] = v; this.dirty = true; }
  setHi(list, kind){ // kind 1 hover, 2 select
    const on = new Set(list); let news = false; for(let i = 0; i < this.N; i++) if(!!(this.hi[i] & kind) !== on.has(i)){ this.hi[i] ^= kind; news = true; }
    if(news) this.dirty = true; return news;   // the same light once more is no news: else a pointer at rest asks for picture after picture (each one ends in "what lies under the pointer now?")
  }

  step(dt){
    const S = this.S; let live = false;
    if(this.moving){
      const k = dt / .34, ko = 1 - Math.exp(-dt * this.speed * .8);
      for(let i = 0; i < this.N; i++){
        const t = this.aim(i), d = t - this.al[i], j = i * 3, g = this.chT[i] - this.ch[i];
        if(g !== 0){ if(this.al[i] < .004 || Math.abs(g) <= dt / .34) this.ch[i] = this.chT[i]; else { this.ch[i] += Math.sign(g) * dt / .34; live = true; } }
        if(d !== 0){ if(Math.abs(d) <= k) this.al[i] = t; else { this.al[i] += Math.sign(d) * k; live = true; } }
        for(let q = 0; q < 3; q++){
          const e = this.offT[j+q] - this.off[j+q];
          if(e !== 0){ if(Math.abs(e) < 2e-5 * this.unitScale()) this.off[j+q] = this.offT[j+q]; else { this.off[j+q] += e * ko; live = true; } }
        }
      }
      this.moving = live; this.dirty = true;
    }
    if(this.dirty){
      for(let i = 0; i < this.N; i++){
        const o = i * 24, j = i * 3; S[o] = this.off[j]; S[o+1] = this.off[j+1]; S[o+2] = this.off[j+2]; S[o+3] = this.fade ? this.al[i] * this.fade[i] : this.al[i]; S[o+7] = Math.floor(S[o+7]) + this.ch[i] * .49; if(this.pose){ S[o] += this.pose[j]; S[o+1] += this.pose[j+1]; S[o+2] += this.pose[j+2]; }
        S[o+15] = (this.hi[i] & 3) | (this.op[i] < .995 ? this.firm && this.firm[i] ? 4 : 8 : 0) | (this.cls[i] << 4) | (this.over && this.over[i] ? 1024 : 0) | (this.yields && this.yields[i] ? 512 : 0) | (this.bend && this.bend[i] ? 2048 : 0) | (this.whole && this.whole[i] ? 4096 : 0) | (this.wave ? this.wave[i] << 13 : 0);
      }
      // one number for the shape of the whole: which parts are shown and where; colours and marks do not count
      const I = this.ints ||= new Int32Array(S.buffer), mix = Math.imul; let q = 7; for(let i = 0; i < this.N; i++){ const o = i * 24; q = mix(q ^ I[o], 16777619); q = mix(q ^ I[o+1], 16777619); q = mix(q ^ I[o+2], 16777619); q = mix(q ^ (S[o+3] > .995 ? 2 : S[o+3] > .004 ? 1 : 0), 16777619); if(this.pose) for(let k = 16; k < 23; k++) q = mix(q ^ I[o+k], 16777619); } this.shape = q;
      this.tex.needsUpdate = true; this.dirty = false; this.touched = true; this.rev = (this.rev || 0) + 1;
    }
    return live;
  }
  // shown or not, and in which colour: there at once; what travels goes on travelling
  land(){ for(let i = 0; i < this.N; i++){ this.al[i] = this.aim(i); this.ch[i] = this.chT[i]; } this.turned = false; this.dirty = this.moving = true; }
  // jump to the target state (first picture, tests)
  snap(){ this.land(); this.off.set(this.offT); this.moving = false; }
  // how thick the listed parts are, taken all together: four times what they hold by their surface (a rod); where the content is not known, the surface by the length
  thick(list){ let v = 0, a = 0; for(const i of list){ const p = this.parts[i], A = (p.ar || 0) * 1e-4; if(!A) continue; v += p.vol ? p.vol * 1e-6 : A * A / (Math.hypot(...p.sz) * 21); a += A; } return a ? 4 * v / a : 1; }
  unitScale(){ return this.def.radius || 1; }

  // ---- draw lists ----------------------------------------------------------------------------------------------
  // tau: the error in pixels that a coarser copy may have (0: full mesh). own: the levels of this view, kept from picture to picture, so that a
  // part near the border between two levels does not go back and forth. Parts that the cutting plane meets, or a joint bends, are drawn in full.
  // seen: from which sides every part can be seen, where that is known.
  build(planes, eye, pxPerRad, clip, clipN, tau = 0, own = null, seen = null){
    let ghosts = 0, backs = 0, tris = 0, area = 0, soft = 0, home = 0; const body = this.id === 'body'; this.clears = 0; const H = this.pose, h = this.hs, S = this.S;
    for(const l of this.layers){
      if(!l) continue; const r = l.ranges, ids = l.ids, K = l.K, lv = tau > 0 ? l.lv : null, er = l.er;
      for(const b of l.blocks){
        const A = b.list, Z = b.less; for(const k of LISTS){ A[k].clear(); Z && Z[k].clear(); }
        for(let k = b.a; k < b.e; k++){
          const i = ids[k], a = this.fade ? this.al[i] * this.fade[i] : this.al[i]; if(this.outs && this.outs.has(i)){ A.home.add(r[k*4], r[k*4+1]); home++; } if(a < .004) continue;
          const j = i * 3, x = this.ce[j] + this.off[j] + (H ? H[j] : 0), y = this.ce[j+1] + this.off[j+1] + (H ? H[j+1] : 0), z = this.ce[j+2] + this.off[j+2] + (H ? H[j+2] : 0), R = this.rad[i], bent = this.bend && this.bend[i];
          let out = false, met = false;
          if(!bent) for(let q = 0; q < 6; q++){ const p = planes[q]; if(p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -R){ out = true; break; } }
          if(!out && !(this.whole && this.whole[i])) for(let q = 0; q < clipN; q++){ const c = clip[q], e = c.x * x + c.y * y + c.z * z - c.w; if(e > R){ out = true; break; } if(e > -R) met = true; }
          if(out) continue;
          const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, dist = Math.sqrt(dx*dx + dy*dy + dz*dz);
          if(R * pxPerRad < dist * .45) continue;                       // smaller than half a pixel
          if(body && this.op[i] < .995 && a < .995 && !this.hi[i] && this.alT[i] > .9 && R * pxPerRad < dist * 14) continue;   // the clear parts of the eye, seen from as far as the whole body: a few points each, and one of them alone would cost a pass over the whole window
          let Q = A, s = r[k*4], c = r[k*4+1];
          if(lv && !met && !bent && !(this.exact && this.exact[i])){
            let near, big = 1; if(H){ const o = i * 24; big = Math.max(S[o+20], S[o+21], S[o+22]); near = dist - R * big; } else { const u = Math.max(0, Math.abs(dx) - h[j]), v = Math.max(0, Math.abs(dy) - h[j+1]), w = Math.max(0, Math.abs(dz) - h[j+2]); near = Math.sqrt(u*u + v*v + w*w); }
            const px = pxPerRad * big / Math.max(near, 1e-12), was = own ? own[i] : K, t = seen && a > .995 && !this.hi[i] && !(R < dist * .3 ? seen[i] & towards(-dx, -dy, -dz) : seen[i]) ? Math.max(tau, Math.min(tau * (seen[i] ? Model.BEHIND : Model.DEEP) * Math.min(1, dist / seen.far), R * pxPerRad / dist * Model.SHARE)) : this.shell && a < .995 ? tau * this.shell : tau; let v = K; while(v > 0 && er[k*K+v-1] * px > (v > was ? t * .8 : t)) v--; if(own) own[i] = v;
            if(v){ const q = (k * K + v - 1) * 2; if(lv[q+1]){ Q = Z; s = lv[q]; c = lv[q+1]; } }
          }
          tris += c; if(this.yields && this.yields[i]) soft++; if(a > .995){ const u = R * pxPerRad / dist; area += u * u; }
          if(a > .995){ (this.parted && this.parted[i] ? Q.part : Q.opaque).add(s, c); if(this.parted && this.parted[i] > 1) (this.parted[i] > 2 ? Q.before : Q.faint).add(s, c); if(!this.dim[i] || this.pickDim) Q.id.add(s, c); }
          // a body that stands see-through round something (the skin round the vessels, all round a held part) is laid behind what is solid, so that this keeps
          // its full colour; what comes or goes lies in front, as does the glass of the scenes: a membrane has its content inside. mist: a Set of parts that lie in front, too (the lungs over their airways)
          else { const v = this.alT[i], h = this.halves && this.op[i] > .995; if(v < .995 && v > .004 && (h ? v < .7 : body && !(this.mist && this.mist.has(i)))){ Q.back.add(s, c); backs++; if(h && (v > .17 || this.ahead && this.ahead[i] === 1)){ Q.ghost.add(s, c); ghosts++; } } else { Q.ghost.add(s, c); ghosts++; if(h && a > .88){ (this.parted && this.parted[i] ? Q.part : Q.opaque).add(s, c); if(this.parted && this.parted[i] > 1) (this.parted[i] > 2 ? Q.before : Q.faint).add(s, c); if(!this.pickGhost) Q.id.add(s, c); } } if(this.op[i] < .995 && this.alT[i] > .9 && !this.dim[i]){ Q.clear.add(s, c); this.clears++; } if(this.pickGhost) Q.id.add(s, c); }
        }
      }
    }
    return { ghosts, backs, tris: tris / 3, area, yields: soft, home };   // area: roughly the points that all parts together cover
  }
  // f draws something else than the picture on the screen: the lists of that one are kept for pointing
  apart(f){ const B = this.layers.flatMap(l => l ? l.blocks : []), n = this.clears, swap = () => { for(const b of B){ const l = b.list, z = b.less; b.list = b.list2 ||= lists(b.e - b.a, l.id.b); b.less = z && (b.less2 ||= lists(b.e - b.a, z.id.b)); b.list2 = l; if(z) b.less2 = z; } }; swap(); try { f(); } finally { swap(); this.clears = n; } }
  // the same with lists that stay: k = 0, 1, 2 … the figures of a row (Stage.row)
  slot(k, f){ const B = this.layers.flatMap(l => l ? l.blocks : []), n = this.clears, swap = () => { for(const b of B){ const R = b.row ||= [], q = R[k] ||= [lists(b.e - b.a, b.list.id.b), null], l = b.list, z = b.less; b.list = q[0]; if(z){ b.less = q[1] ||= lists(b.e - b.a, z.id.b); q[1] = z; } q[0] = l; } }; swap(); try { return f(); } finally { swap(); this.clears = n; } }
  // puts a layer that has not been shown yet on the card without drawing anything of it (Stage.fill)
  lift(l, mat, r, cam){ this.blank(); for(const b of l.blocks){ const x = b.full, L = b.list.id; x.material = mat; x._multiDrawStarts = L.s; x._multiDrawCounts = L.c; x._multiDrawCount = 0; x.visible = true; } r.render(this.scene, cam); this.blank(); l.up = true; }
  blank(){ for(const l of this.layers) if(l) for(const b of l.blocks) for(const m of [b.full, b.fine]) if(m) m.visible = false; }
  use(list, material){
    for(const l of this.layers) if(l) for(const b of l.blocks) for(const [m, L] of [[b.full, b.list], [b.fine, b.less]]){ if(!m) continue; const q = L[list]; m.material = material; m._multiDrawStarts = q.s; m._multiDrawCounts = q.c; m._multiDrawCount = q.n; m.visible = q.n > 0; }
  }
  // index lists handed to the graphics card for one picture, for measuring
  calls(list = 'opaque'){ let n = 0; for(const l of this.layers) if(l) for(const b of l.blocks) n += b.list[list].n + (b.less ? b.less[list].n : 0); return n; }

  // where a point of a part is now, given where it lies in the resting part, and the other way round
  placed(i, p){ const o = i * 24, j = i * 3, S = this.S, H = this.pose, c = this.ce, x = [0, 1, 2].map(k => (p[k] - c[j+k]) * S[o+20+k]), v = spin(x, S[o+16], S[o+17], S[o+18], S[o+19]); return [0, 1, 2].map(k => c[j+k] + v[k] + this.off[j+k] + (H ? H[j+k] : 0)); }
  resting(i, p){ const o = i * 24, j = i * 3, S = this.S, H = this.pose, c = this.ce, v = spin([0, 1, 2].map(k => p[k] - c[j+k] - this.off[j+k] - (H ? H[j+k] : 0)), -S[o+16], -S[o+17], -S[o+18], S[o+19]); return [0, 1, 2].map(k => c[j+k] + v[k] / (S[o+20+k] || 1)); }
  // sphere around the listed parts at their target (or current) place
  bounds(list, current){
    const O = current ? this.off : this.offT; let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], n = 0;
    for(const i of list){
      const p = this.parts[i], j = i * 3; n++;
      for(let q = 0; q < 3; q++){ const c = this.ce[j+q] + O[j+q] + (this.pose ? this.pose[j+q] : 0) + (this.lean ? this.lean[j+q] : 0), h = p.sz[q] / 2; if(c - h < a[q]) a[q] = c - h; if(c + h > b[q]) b[q] = c + h; }
    }
    if(!n) return null;
    return { m: this, list, O, min: a, max: b, center: [(a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2], size: [b[0]-a[0], b[1]-a[1], b[2]-a[2]], radius: Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2]) / 2 };
  }
  shown(min = .5){ const r = []; for(let i = 0; i < this.N; i++) if(this.alT[i] >= min && this.ready[i]) r.push(i); return r; }
  dispose(){ for(const l of this.layers) if(l){ for(const b of l.blocks) for(const x of [b.full, b.fine]) x && x.geometry.dispose(); l.g = l.lv = null; } this.tex.dispose(); }
}
Model.BEHIND = 8; Model.DEEP = 24; Model.SHARE = .1;   // how much coarser a part may be that cannot be seen from this side, and one that no side shows (sight.js). Less so close up, where one looks through gaps that the pictures from outside did not show, and never by more than a tenth of its own size: a lymph node stays a ball
