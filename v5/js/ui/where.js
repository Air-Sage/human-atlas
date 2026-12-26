// A small figure beside the title of a part seen from near: where in the body it lies. Drawn with the real shape of the part, in the colour of what is held.
// Loaded with the first part that needs it. The outline is an svg, the part a mask, so both follow light and dark by themselves.
import { app, L } from './shell.js';
let P = null; const figure = () => P ||= fetch('./data/figure.json').then(r => r.json()).catch(() => (P = null)), TOP = -1745, TALL = 1762, EDGE = 2.5, FINE = 4;   // millimetres: the crown, the height, half the line around a part; cells to a screen pixel

// The parts laid flat. Handing nine thousand triangles to the canvas takes it 10 to 60 ms; here they are filled into a fine grid by hand, the grid is
// widened by half the line around the parts, and the share of filled cells becomes the cover of a pixel: one or two milliseconds, the same picture.
let ink = null, grid = new Uint8Array(0);
function flat(m, sel, ax, a, b, s, col){ // a, b: box in millimetres, s: screen pixels to a millimetre
  const f = s * FINE, pad = EDGE + 2 / s, x0 = Math.floor((a[0] - pad) * s) / s, y0 = Math.floor((a[1] - pad) * s) / s, w = Math.ceil((b[0] + pad - x0) * s), hh = Math.ceil((b[1] + pad - y0) * s), W = w * FINE, H = hh * FINE; if(!(W * H > 0 && W * H < 9e6)) return null;
  if(grid.length < W * H) grid = new Uint8Array(W * H); else grid.fill(0, 0, W * H); const B = grid, most = Math.max(1500, Math.min(20000, 90000 / sel.length)); let n = 0;
  const kx = (ax ? -1000 : 1000) * f, c = ax ? 2 : 0, ox = x0 * f, oy = y0 * f, wx = W - 1.01, wy = H - 1.01;
  for(const i of sel){ const G = m.partGeometry(i); if(!G) continue; const I = G.index, X = G.pos, tri = I.length / 3, step = Math.max(1, Math.ceil(tri / most)) * 3; n += tri;
    for(let t = 0; t < I.length; t += step){ let p = I[t] * 3, q = I[t+1] * 3, r = I[t+2] * 3, ay = -1000 * f * X[p+1] - oy, by = -1000 * f * X[q+1] - oy, cy = -1000 * f * X[r+1] - oy, k; if(ay > by){ k = ay; ay = by; by = k; k = p; p = q; q = k; } if(by > cy){ k = by; by = cy; cy = k; k = q; q = r; r = k; } if(ay > by){ k = ay; ay = by; by = k; k = p; p = q; q = k; }
      const px = kx * X[p+c] - ox, qx = kx * X[q+c] - ox, rx = kx * X[r+c] - ox; if(ay < 0 || cy > wy) continue; // rows from the upper to the lower corner; in each the stretch between the long side and one of the short ones
      for(let y = ay | 0, e = cy | 0; y <= e; y++){ const u = y < ay ? ay : y, v = y + 1 > cy ? cy : y + 1, L = cy - ay || 1; let l = px + (rx - px) * (u - ay) / L, g = px + (rx - px) * (v - ay) / L, z; if(l > g){ z = l; l = g; g = z; } const D = by - ay || 1, E = cy - by || 1; z = u < by ? px + (qx - px) * (u - ay) / D : qx + (rx - qx) * (u - by) / E; if(z < l) l = z; if(z > g) g = z; z = v < by ? px + (qx - px) * (v - ay) / D : qx + (rx - qx) * (v - by) / E; if(z < l) l = z; if(z > g) g = z; if(by >= u && by <= v){ if(qx < l) l = qx; if(qx > g) g = qx; }
        if(l < 0) l = 0; if(g > wx) g = wx; const o = y * W, h1 = o + (g | 0); for(let x = o + (l | 0); x <= h1; x++) B[x] = 1; } } }
  if(!n) return null; const R = EDGE * f - .5, disc = []; for(let y = -Math.floor(R); y <= R; y++) for(let x = -Math.floor(R); x <= R; x++) if((x || y) && x * x + y * y <= R * R) disc.push(y * W + x);
  for(let y = 3, e = W * 3; y < H - 3; y++, e += W) for(let o = e + 3, z = e + W - 3; o < z; o++) if(B[o] === 1 && !(B[o-1] & 1 && B[o+1] & 1 && B[o-W] & 1 && B[o+W] & 1)) for(const d of disc) if(!B[o+d]) B[o+d] = 2;
  const im = new ImageData(w, hh), A = im.data; for(let y = 0; y < hh; y++) for(let x = 0; x < w; x++){ let c = 0; for(let j = 0, o = (y * W + x) * FINE; j < FINE; j++, o += W) for(let i = 0; i < FINE; i++) if(B[o+i]) c++; if(c) A[(y * w + x) * 4 + 3] = c * 255 / (FINE * FINE); }
  ink ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true }); const C = ink.canvas; if(C.width < w || C.height < hh){ C.width = Math.max(C.width, w); C.height = Math.max(C.height, hh); } ink.globalCompositeOperation = 'copy'; ink.putImageData(im, 0, 0); ink.globalCompositeOperation = 'source-in'; ink.fillStyle = col; ink.fillRect(0, 0, w, hh); return { C, w, h: hh, x: x0 * s, y: y0 * s };
}


// where the parts are at home, also when they stand outside
const box = (m, list) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for(const i of list){ const p = m.def.parts[i]; for(let q = 0; q < 3; q++){ lo[q] = Math.min(lo[q], p.ce[q] - p.sz[q] / 2); hi[q] = Math.max(hi[q], p.ce[q] + p.sz[q] / 2); } } return { lo, hi }; };
// host: the empty place in the words (56 x 120), list: parts of the body
export async function where(host, list){
  const m = app.body, F = await figure(); if(!F || !m || !host.isConnected) return; const [x0, x1] = F.front.x, H = innerHeight < 700 ? 88 : 120 * (L.u > 0 ? L.u : 1), k = H / TALL, W = (x1 - x0) * k; if(!(W > 0)) return; const pr = Math.min(3, Math.max(2, devicePixelRatio || 1)), { lo, hi } = box(m, list), z = hi.map((v, i) => v - lo[i]), c = hi.map((v, i) => (v + lo[i]) / 2); if(!(z[0] >= 0 && z[1] >= 0)) return; const M = flat(m, list, 0, [lo[0] * 1000, -hi[1] * 1000], [hi[0] * 1000, -lo[1] * 1000], k * pr, '#000'), r = Math.max(z[0], z[1]) * 500, X = c[0] * 1000, Y = -c[1] * 1000;
  host.setAttribute('role', 'img'); host.setAttribute('aria-label', say(c)); host.innerHTML = `<svg viewBox="${x0} ${TOP} ${x1 - x0} ${TALL}" width="${W}" height="${H}" aria-hidden="true"><path d="${F.front.d}"/>${r < 70 ? `<circle cx="${X}" cy="${Y}" r="${Math.max(70, r + 40)}"/>` : ''}</svg>`;   // something small gets a ring, so it can be found
  if(M){ const C = document.createElement('canvas'); C.width = M.w; C.height = M.h; C.getContext('2d').drawImage(M.C, 0, 0, M.w, M.h, 0, 0, M.w, M.h); const e = document.createElement('i'), q = `url(${C.toDataURL()})`; e.style.cssText = `left: ${M.x / pr - x0 * k}px; top: ${M.y / pr - TOP * k}px; width: ${M.w / pr}px; height: ${M.h / pr}px; -webkit-mask-image: ${q}; mask-image: ${q}`; host.append(e); }
}
// the same in words, for people who listen to the page
const say = ([x, y]) => { const side = Math.abs(x) < .015 ? '正中' : x > 0 ? '左侧' : '右侧', high = y > 1.49 ? '头部' : y > 1.41 ? '颈部' : y > 1.13 ? '胸部高度' : y > .95 ? '腹部高度' : y > .8 ? '盆部高度' : y > .47 ? '大腿高度' : y > .39 ? '膝部高度' : y > .09 ? '小腿高度' : '足部'; return `在身体中的位置：${side}，${high}`; };
