// Decodes a .pack off the main thread and lays the geometry out for one draw call per layer.
import { MeshoptDecoder } from '../vendor/meshopt_decoder.mjs';
import { blocks } from './blocks.js';

// where WebAssembly is blocked, the slower decoder in plain JavaScript does the work
let lib = null; const decoder = () => lib ||= (async () => { try { if(!MeshoptDecoder.supported) throw 0; await MeshoptDecoder.ready; return MeshoptDecoder; } catch { return (await import('../vendor/meshopt_decoder_reference.js')).MeshoptDecoder; } })();

async function inflate(buf){
  const ds = new DecompressionStream('gzip');
  return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(ds)).arrayBuffer());
}

export async function decodePack(buf){
  const MeshoptDecoder = await decoder();
  let raw = new Uint8Array(buf);
  if(raw[0] === 0x1f && raw[1] === 0x8b) raw = await inflate(buf);
  const dv = new DataView(raw.buffer, raw.byteOffset);
  const jl = dv.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(raw.subarray(8, 8 + jl)));
  let o = 8 + jl;
  const take = n => { const s = raw.subarray(o, o + n); o += n; return s; };
  const v = new Uint8Array(head.vn * 8), n = new Uint8Array(head.vn * 4), t = new Uint8Array(head.tn * 12);
  MeshoptDecoder.decodeVertexBuffer(v, head.vn, 8, take(head.s[0]));
  MeshoptDecoder.decodeVertexBuffer(n, head.vn, 4, take(head.s[1]));
  MeshoptDecoder.decodeIndexBuffer(t, head.tn * 3, 4, take(head.s[2]));
  return { head, v16: new Uint16Array(v.buffer), v8: v, n8: new Int8Array(n.buffer), idx: new Uint32Array(t.buffer) };
}

const oct = (x, y, z, o, k) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; if(z < 0){ const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1), b = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a; y = b; } o[k] = Math.round(x * 127); o[k+1] = Math.round(y * 127); };
const R = new Float32Array(3), T = new Float32Array(3);
const unoct = (a, b) => { let x = a / 127, y = b / 127; const z = 1 - Math.abs(x) - Math.abs(y); if(z < 0){ const t = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1), u = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = t; y = u; } R[0] = x; R[1] = y; R[2] = z; };
const turn = (x, y, z, q, s) => { const a = q[3], b = q[4], c = q[5], w = q[6], ux = b * z - c * y + w * x, uy = c * x - a * z + w * y, uz = a * y - b * x + w * z; T[0] = (x + 2 * (b * uz - c * uy)) * s; T[1] = (y + 2 * (c * ux - a * uz)) * s; T[2] = (z + 2 * (a * uy - b * ux)) * s; };

// instances: [{part, geo, mirror, xf}] -> merged arrays plus the index range of every part
export function layout(d, instances){
  const { head, v16, v8, n8, idx } = d;
  const vs = [], ts = []; let a = 0, b = 0;
  for(const g of head.geo){ vs.push(a); ts.push(b); a += g[0]; b += g[1]; }
  let vn = 0, tn = 0;
  for(const it of instances){ vn += head.geo[it.geo][0]; tn += head.geo[it.geo][1]; }
  const pos = new Float32Array(vn * 3), nf = new Int8Array(vn * 4), wa = new Uint8Array(vn * 4), part = new Uint32Array(vn), index = new Uint32Array(tn * 3);
  const ranges = new Uint32Array(instances.length * 4);
  let vo = 0, to = 0;
  instances.forEach((it, k) => {
    const [gn, gt, mx, my, mz, ext] = head.geo[it.geo], s = ext / 65535, src = vs[it.geo], m = it.mirror ? -1 : 1;
    for(let i = 0; i < gn; i++){
      const q = src + i, p = vo + i;
      pos[p*3] = m * (mx + v16[q*4] * s); pos[p*3+1] = my + v16[q*4+1] * s; pos[p*3+2] = mz + v16[q*4+2] * s;
      // mirroring x of an octahedral normal is a sign flip of its first component
      nf[p*4] = m * n8[q*4]; nf[p*4+1] = n8[q*4+1]; nf[p*4+2] = m * n8[q*4+2]; nf[p*4+3] = n8[q*4+3];
      if(it.xf){ const X = it.xf; turn(pos[p*3], pos[p*3+1], pos[p*3+2], X, X[7]); pos[p*3] = T[0] + X[0]; pos[p*3+1] = T[1] + X[1]; pos[p*3+2] = T[2] + X[2]; for(const e of [0, 2]){ if(!nf[p*4+e] && !nf[p*4+e+1] && e) continue; unoct(nf[p*4+e], nf[p*4+e+1]); turn(R[0], R[1], R[2], X, 1); oct(T[0], T[1], T[2], nf, p*4+e); } }
      wa[p*4] = v8[q*8+6]; wa[p*4+1] = v8[q*8+7];
      part[p] = it.part;
    }
    const t0 = ts[it.geo] * 3, d0 = vo - src;
    for(let i = 0; i < gt * 3; i += 3){
      const x = idx[t0+i] + d0, y = idx[t0+i+1] + d0, z = idx[t0+i+2] + d0;
      index[to*3+i] = x;
      if(m > 0){ index[to*3+i+1] = y; index[to*3+i+2] = z; } else { index[to*3+i+1] = z; index[to*3+i+2] = y; }
    }
    ranges.set([to * 3, gt * 3, vo, gn], k * 4);
    vo += gn; to += gt;
  });
  return { pos, nf, wa, part, index, ranges, ...blocks(index, ranges) };
}

if(typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope){
  self.onmessage = async e => {
    const { id, buf, instances } = e.data;
    try{
      const r = layout(await decodePack(buf), instances);
      self.postMessage({ id, ...r }, [r.pos.buffer, r.nf.buffer, r.wa.buffer, r.part.buffer, r.index.buffer, r.ranges.buffer, r.blocks.buffer, ...(r.near ? [r.near.buffer] : [])]);
    }catch(err){ self.postMessage({ id, error: String(err && err.stack || err) }); }
  };
  decoder().then(() => self.postMessage({ ready: true }));
}
