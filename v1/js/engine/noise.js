// Tiling 3D noise used by every tissue pattern. R: soft fractal noise, G: cell distance, B: cell border, A: fine grain.
import * as THREE from 'three';

// the soft noise of a whole row along x: three lattices, one twice as fine as the other
function octaves(oct, n, sm){
  const row = new Float64Array(n), W = [.5, .3, .2], X = oct.map(([p]) => Array.from({ length: n }, (_, x) => { const f = x / n * p, i = f | 0; return [i % p, (i + 1) % p, sm(f - i)]; })), I = X.map(L => Int32Array.from(L.flatMap(e => [e[0], e[1]]))), T = X.map(L => Float64Array.from(L, e => e[2]));
  return (y, z) => { row.fill(0); oct.forEach(([p, l], k) => {
    const fy = y / n * p, fz = z / n * p, iy = fy | 0, iz = fz | 0, ty = sm(fy - iy), tz = sm(fz - iz), y0 = (iy % p) * p, y1 = ((iy + 1) % p) * p, z0 = (iz % p) * p * p, z1 = ((iz + 1) % p) * p * p, A = y0 + z0, B = y1 + z0, C = y0 + z1, D = y1 + z1, J = I[k], S = T[k], w = W[k];
    for(let x = 0; x < n; x++){ const g = J[x*2], h = J[x*2+1], t = S[x], a = l[g+A] + (l[h+A] - l[g+A]) * t, b = l[g+B] + (l[h+B] - l[g+B]) * t, c = l[g+C] + (l[h+C] - l[g+C]) * t, d = l[g+D] + (l[h+D] - l[g+D]) * t, e = a + (b - a) * ty, f = c + (d - c) * ty; row[x] += (e + (f - e) * tz) * w; }
  }); return row; };
}

export function makeNoise(size = 64){
  const n = size, out = new Uint8Array(n * n * n * 4);
  let seed = 7; const rnd = () => ((seed = Math.imul(seed ^ seed >>> 15, 1 | seed) + 0x6D2B79F5 | 0, ((seed ^ seed >>> 14) >>> 0) / 4294967296));
  const P = 8;                                                       // lattice of the lowest octave
  const lattice = p => { const a = new Float32Array(p * p * p); for(let i = 0; i < a.length; i++) a[i] = rnd(); return a; };
  const oct = [P, P * 2, P * 4].map(p => [p, lattice(p)]);
  const sm = t => t * t * (3 - 2 * t);
  const C = 6, pts = new Float32Array(C * C * C * 3); for(let i = 0; i < pts.length; i++) pts[i] = rnd();
  const grain = lattice(n);
  // This runs before the first picture, so what is the same for a whole row is worked out once, the cell itself is looked at before its neighbours (SIDE),
  // and a point that lies farther off than the two nearest ones already found is passed over
  const SIDE = [0, -1, 1], soft = octaves(oct, n, sm), ring = new Int32Array(C * 3), PX = new Float64Array(27), PY = new Float64Array(27), PZ = new Float64Array(27), PE = new Float64Array(27); for(let i = 0; i < C; i++) for(let k = 0; k < 3; k++) ring[i * 3 + k] = (i + SIDE[k] + C) % C;
  let o = 0;
  for(let z = 0; z < n; z++) for(let y = 0; y < n; y++){
    const cy = y / n * C, cz = z / n * C, iy = cy | 0, iz = cz | 0, row = soft(y, z); let last = -1, m = 0;
    for(let x = 0; x < n; x++){
      const cx = x / n * C, ix = cx | 0; let d1 = 9, d2 = 9;
      if(ix !== last){ last = ix; m = 0; for(let k = 0; k < 3; k++) for(let j = 0; j < 3; j++) for(let i = 0; i < 3; i++){ const q = (ring[ix * 3 + i] + ring[iy * 3 + j] * C + ring[iz * 3 + k] * C * C) * 3, dy = iy + SIDE[j] + pts[q+1] - cy, dz = iz + SIDE[k] + pts[q+2] - cz; PX[m] = ix + SIDE[i] + pts[q]; PY[m] = dy * dy; PZ[m] = dz * dz; PE[m] = PY[m] + PZ[m++]; } }
      for(let q = 0; q < 27; q++){ if(PE[q] >= d2) continue; const dx = PX[q] - cx, d = dx * dx + PY[q] + PZ[q]; if(d < d1){ d2 = d1; d1 = d; } else if(d < d2) d2 = d; }
      d1 = Math.sqrt(d1); d2 = Math.sqrt(d2);
      out[o++] = Math.max(0, Math.min(255, ((row[x] - .5) * 1.7 + .5) * 255));
      out[o++] = Math.min(255, d1 * 230);
      out[o++] = Math.min(255, (d2 - d1) * 420);
      out[o++] = grain[x + y * n + z * n * n] * 255;
    }
  }
  const t = new THREE.Data3DTexture(out, n, n, n);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
