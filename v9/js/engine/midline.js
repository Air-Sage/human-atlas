// A structure of the midline (navel, sphincter, lips) is stored as a left and a right half. It is one thing: shown whole, named once.
const MOST = { skin: .082, muscle: .046, bone: .046, ligament: .02 }, known = new WeakMap(); // how far out it may reach, in metres
export function midline(def, i){
  const p = def.parts[i], most = def.unit === 1 || !def.unit || def.id === 'body' ? MOST[(def.layers[p.L] || {}).id] : 0; if(!most || !p.s || !p.ce || !p.sz) return false;
  if(!known.has(def)) known.set(def, new Map()); const m = known.get(def), k = p.c + '|' + p.L;
  if(!m.has(k)){ let a = 9, b = 0; for(const q of def.parts) if(q.c === p.c && q.L === p.L && q.s === 'l'){ a = Math.min(a, q.ce[0] - q.sz[0] / 2); b = Math.max(b, q.ce[0] + q.sz[0] / 2); } m.set(k, a < .001 && b < most); }
  return m.get(k);
}
