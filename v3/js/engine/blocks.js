// The graphics card gets short point numbers (half the memory), counted from the first point of a block of neighbouring parts with at most
// 65,535 points. blocks: first part, first point of each. A pack with a part that is larger than that keeps its long numbers: near is null.
export function blocks(index, ranges){
  const n = ranges.length >> 2, L = []; let base = -1; for(let k = 0; k < n; k++){ const v = ranges[k*4+2], c = ranges[k*4+3]; if(c > 65535) return { near: null, blocks: new Int32Array([0, 0]) }; if(base < 0 || v + c - base > 65535){ base = v; L.push(k, base); } }
  const near = new Uint16Array(index.length); for(let b = 0; b < L.length; b += 2){ const a = ranges[L[b]*4], e = b + 2 < L.length ? ranges[L[b+2]*4] : index.length, v = L[b+1]; for(let i = a; i < e; i++) near[i] = index[i] - v; }
  return { near, blocks: Int32Array.from(L.length ? L : [0, 0]) };
}
// whose point it is, for every point
export function owners(ids, ranges, n){ const a = new Uint32Array(n); ids.forEach((i, k) => a.fill(i, ranges[k*4+2], ranges[k*4+2] + ranges[k*4+3])); return a; }
