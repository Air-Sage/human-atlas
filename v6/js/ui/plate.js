// The photographs and the CT of a real body (the Visible Human Project of the U.S. National Library of Medicine), cut free from their ground and laid to the height of our body. This file runs in a worker, away from the picture;
// a browser without one does the same work here. film({ kind: 'axial' | 'sagittal' | 'coronal', d: metres, ct, dark }) → { im, w, h, box } | { none: true } | { lost: true }
// box: [left, bottom, width, height] in metres of the model for the upright ones (height is what fits; their width is that of the photograph). trunk: the large pieces of the picture (without the hands beside them), in pixels:
// at 横切 it gets the width it has in the drawing. pm: pixels to the metre of the model, by the scale of the photograph alone.
const K = 1.13, DIR = new URL('../../../v1/data/vh/', import.meta.url), PX = .9;   // the photographs are at a larger scale than the model; pixels to the millimetre of an upright picture
let IX = null; const packs = new Map(), done = new Map();
const index = () => IX ||= fetch(new URL('index.json', DIR)).then(r => { if(!r.ok) throw new Error('index'); return r.json(); }).catch(e => { IX = null; throw e; });
// files of .2 to 1 MB: the ten used last stay
const pack = n => { let p = packs.get(n); if(p) packs.delete(n); else p = fetch(new URL(n + '.bin', DIR)).then(r => { if(!r.ok) throw new Error(n); return r.arrayBuffer(); }).catch(e => { packs.delete(n); throw e; }); packs.set(n, p); if(packs.size > 10) packs.delete(packs.keys().next().value); return p; };
const near = (v, list) => { let b = 0; for(let i = 1; i < list.length; i++) if(Math.abs(list[i][0] - v) < Math.abs(list[b][0] - v)) b = i; return b; };
// height in our body → depth below the crown in the photographs, by the same vertebrae and joints
const deep = (map, v) => { for(let i = 1; i < map.length; i++){ const p = map[i-1], q = map[i]; if((v - p[0]) * (v - q[0]) <= 0) return p[1] + (q[1] - p[1]) * (v - p[0]) / (q[0] - p[0]); } return v > map[0][0] ? map[0][1] : map.at(-1)[1]; };
const cnv = (w, h) => typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
const get = async (k, [f, o, n]) => createImageBitmap(new Blob([new Uint8Array(await pack(k + f), o, n)], { type: 'image/webp' }));

// the ground of the photograph (blue gel, black air) goes: everything of that kind that can be reached from the edge
function free(a, w, h){
  const S = new Uint8Array(w * h), q = new Int32Array(w * h), L = new Int32Array(w * h), size = [0]; let n = 0;
  const bg = p => { p *= 4; const r = a[p], g = a[p+1], b = a[p+2]; return a[p+3] < 40 || b > r * 1.06 && b >= g * .86 || r + g + b < 70; }, add = p => { if(!S[p] && bg(p)){ S[p] = 1; q[n++] = p; } };
  for(let i = 0; i < w; i++){ add(i); add((h - 1) * w + i); } for(let j = 0; j < h; j++){ add(j * w); add(j * w + w - 1); }
  while(n){ const p = q[--n], x = p % w; if(x) add(p - 1); if(x < w - 1) add(p + 1); if(p >= w) add(p - w); if(p < w * (h - 1)) add(p + w); }
  let k = 0; for(let s = 0; s < w * h; s++) if(!S[s] && !L[s]){ k++; let c = 0; q[n++] = s; L[s] = k; const go = t => { if(!S[t] && !L[t]){ L[t] = k; q[n++] = t; } }; while(n){ const p = q[--n], x = p % w; c++; if(x) go(p - 1); if(x < w - 1) go(p + 1); if(p >= w) go(p - w); if(p < w * (h - 1)) go(p + w); } size.push(c); }
  let top = 1; for(let i = 2; i < size.length; i++) if(size[i] > size[top]) top = i; const big = size[top] * .04, T = [w, h, 0, 0], A = new Float32Array(w * h); for(let p = 0; p < w * h; p++) { A[p] = L[p] && size[L[p]] > big ? 1 : 0; }   // crumbs go, too
  soft(A, w, h); const b = [w, h, 0, 0]; for(let p = 0; p < w * h; p++){ const v = Math.min(1, Math.max(0, (A[p] - .55) / .3)), o = p * 4; a[o+3] = v * 255; if(v > .2) reach(b, p % w, p / w | 0); if(v > .5 && size[L[p]] > size[top] * .5) reach(T, p % w, p / w | 0);
    const r = a[o], g = a[o+1], B = a[o+2]; if(B > r * 1.18 && B > g * 1.04){ const m = Math.min(1, (B / Math.max(1, r) - 1.18) * 3), l = 205 + (r * .3 + g * .59 + B * .11) * .12; a[o] = r + (l - r) * m; a[o+1] = g + (l + 2 - g) * m; a[o+2] = B + (l + 7 - B) * m; } }   // blue gel that fills a hollow becomes a quiet grey
  return [b, T];
}
const reach = (b, x, y) => { if(x < b[0]) b[0] = x; if(x > b[2]) b[2] = x; if(y < b[1]) b[1] = y; if(y > b[3]) b[3] = y; };
// the edge one and a half pixels soft: three times the mean of three
function soft(A, w, h){ const B = new Float32Array(A.length); for(let t = 0; t < 3; t++){ for(let p = 0; p < A.length; p++){ const x = p % w; B[p] = (A[p] + A[x ? p - 1 : p] + A[x < w - 1 ? p + 1 : p]) / 3; } for(let p = 0; p < A.length; p++) A[p] = (B[p] + B[p < w ? p : p - w] + B[p >= A.length - w ? p : p + w]) / 3; } }
// CT: bright is dense. Turned round, so that it stands on the light page: bones dark, air clear. On the dark page as it is
function dense(a, w, h, dark){ const b = [w, h, 0, 0], ink = dark ? [226, 230, 238] : [30, 36, 48], S = new Uint8Array(w * h), q = new Int32Array(w * h); let T = b, best = 0; const all = []; for(let s = 0; s < w * h; s++) if(!S[s] && a[s * 4] > 22){ let n = 1, c = 0; q[0] = s; S[s] = 1; const t = [w, h, 0, 0], go = p => { if(!S[p] && a[p * 4] > 22){ S[p] = 1; q[n++] = p; } }; while(n){ const p = q[--n], x = p % w; c++; reach(t, x, p / w | 0); if(x) go(p - 1); if(x < w - 1) go(p + 1); if(p >= w) go(p - w); if(p < w * (h - 1)) go(p + w); } if(c > best) best = c; all.push([c, t]); } T = [w, h, 0, 0]; for(const [c, t] of all) if(c > best * .5){ reach(T, t[0], t[1]); reach(T, t[2], t[3]); }
  for(let p = 0; p < w * h; p++){ const o = p * 4, v = a[o]; a[o] = ink[0]; a[o+1] = ink[1]; a[o+2] = ink[2]; a[o+3] = Math.min(1, Math.max(0, (v - 9) / 205)) ** .7 * 255; if(v > 24) reach(b, p % w, p / w | 0); } return [b, T]; }

async function make({ kind, d, ct, dark }){
  const ix = await index(); let c, g, k, v;
  if(kind === 'axial'){ const r = ix.axial[near(deep(ix.map, d), ix.axial)], l = ct ? r[2] : r[1]; if(!l) return { none: true }; const im = await get(ct ? 'c' : 'a', l); c = cnv(im.width, im.height); g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(1, 0, 0, -1, 0, c.height); g.drawImage(im, 0, 0); im.close?.(); }
  else {   // in strips, so that every joint lies at the height it has in the model
    const cor = kind === 'coronal', L = cor ? ix.cor : ix.sag, im = await get(cor ? 'k' : 's', L[near(d * 1000 * K, L)][1]), H = Math.round(1720 * PX), W = Math.round((cor ? ix.mm.w : ix.mm.h) / K * PX), zs = ix.z, row = z => { if(z <= zs[0]) return 0; for(let i = 1; i < zs.length; i++) if(z <= zs[i]) return i - 1 + (z - zs[i-1]) / (zs[i] - zs[i-1]); return zs.length - 1; };
    c = cnv(W, H); g = c.getContext('2d', { willReadFrequently: true }); if(!cor){ g.translate(W, 0); g.scale(-1, 1); } for(let i = 0; i < 120; i++){ const a = H * i / 120, b = H * (i + 1) / 120, p = row(deep(ix.map, 1.72 - a / PX / 1000)), q = row(deep(ix.map, 1.72 - b / PX / 1000)); if(q - p >= .01) g.drawImage(im, 0, p, im.width, q - p, 0, a, W, b - a + .6); } im.close?.(); }
  const w = c.width, h = c.height; g.setTransform(1, 0, 0, 1, 0, 0); k = g.getImageData(0, 0, w, h); const [b, T] = ct && kind === 'axial' ? dense(k.data, w, h, dark) : free(k.data, w, h); if(b[2] <= b[0]) return { none: true }; v = cnv(b[2] - b[0] + 1, b[3] - b[1] + 1); v.getContext('2d').putImageData(k, -b[0], -b[1]);
  return { im: v.transferToImageBitmap ? v.transferToImageBitmap() : await createImageBitmap(v), w: v.width, h: v.height, trunk: [T[0] - b[0], T[1] - b[1], T[2] - T[0] + 1, T[3] - T[1] + 1], pm: w / ix.mm.w * K * 1000, box: kind === 'axial' ? null : [0, 1.72 - (b[3] + 1) / PX / 1000, v.width / PX / 1000, v.height / PX / 1000] };
}
const safe = o => make(o).catch(() => ({ lost: true }));

let W = null, n = 0; const asks = new Map();
export function film(o){
  const key = [o.kind, Math.round(o.d * 1000), o.ct ? 1 : 0, o.dark ? 1 : 0].join(); let p = done.get(key); if(p) done.delete(key); else {
    if(!W) try { W = typeof OffscreenCanvas === 'function' && new Worker(new URL('./plate.js', import.meta.url), { type: 'module', name: 'plate' }); if(W){ W.onmessage = e => { asks.get(e.data.id)?.(e.data); asks.delete(e.data.id); }; W.onerror = () => { W = false; for(const [id, f] of asks) f({ again: id }); asks.clear(); }; } } catch { W = false; }
    p = W ? new Promise(f => { asks.set(++n, f); W.postMessage({ ...o, id: n }); }).then(r => r.again ? safe(o) : r) : safe(o); p.then(r => { if(r.lost) done.delete(key); }); }
  done.set(key, p); if(done.size > 16) done.delete(done.keys().next().value); return p;
}
if(typeof WorkerGlobalScope === 'function' && self instanceof WorkerGlobalScope && self.name === 'plate') self.onmessage = async e => { const { id, ...o } = e.data, r = await safe(o); self.postMessage({ ...r, id }, r.im ? [r.im] : []); };
