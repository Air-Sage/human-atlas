// Brings files over the line, decodes packs on a few workers and hands finished layers to a model.
// Every worker has to say that it is ready before it gets work: a page may be shown where workers are blocked, and a pack that was handed
// over is gone. Without workers the same code runs on the page, one pack after the other.
let pool = null, seq = 0, queue = Promise.resolve(); const wait = new Map();
const hire = () => new Promise(ok => {
  let w; try { w = new Worker(new URL('./decode.worker.js', import.meta.url), { type: 'module' }); } catch(e){ return ok(null); }
  const no = () => { clearTimeout(late); w.terminate(); ok(null); }, late = setTimeout(no, 20000); w.busy = 0; w.onerror = no;
  w.onmessage = e => {
    if(!e.data.ready) return no(); clearTimeout(late);
    w.onmessage = e => { w.busy--; const j = wait.get(e.data.id); wait.delete(e.data.id); e.data.error ? j.no(new Error(e.data.error)) : j.ok(e.data); };
    w.onerror = e => { for(const [id, j] of wait) if(j.w === w){ wait.delete(id); j.no(new Error(e.message || 'worker failed')); } };
    ok(w);
  };
});
// work goes to whoever is ready: the first pack does not wait for the last worker
const crew = []; const workers = () => pool ||= new Promise(ok => { const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 2)); let left = n; for(let i = 0; i < n; i++) hire().then(w => { w && crew.push(w); if(w || !--left) ok(crew); else if(!left) ok(crew); }); });
if(typeof Worker !== 'undefined') workers();
export async function decode(buf, instances){
  const W = typeof Worker !== 'undefined' ? await workers() : [];
  if(!W.length) return queue = queue.catch(() => {}).then(async () => { const { decodePack, layout } = await import('./decode.worker.js'); await new Promise(r => setTimeout(r)); return layout(await decodePack(buf), instances); });
  const w = W.reduce((a, b) => b.busy < a.busy ? b : a); w.busy++; const id = ++seq;
  return new Promise((ok, no) => { wait.set(id, { ok, no, w }); w.postMessage({ id, buf, instances }, [buf]); });
}

// ---- the line --------------------------------------------------------------------------------------------------------
// How fast it is, learnt from what has come so far (bytes per ms), and who goes first: while something the reader waits for is on its way
// (hold … free), everything fetched in the background stands still. What has arrived of it is kept.
const C = typeof navigator !== 'undefined' && navigator.connection || {}, run = { t: 0, b: 0, open: 0, told: false };
export const net = {
  rate: 0, held: 0, ls: new Set(),
  count(n){ const t = performance.now(); if(!run.t){ run.t = t; run.b = 0; return; } run.b += n; if(t - run.t > 120){ this.learn(run.b / (t - run.t)); run.told = true; run.t = t; run.b = 0; } },
  learn(r){ this.rate = r > this.rate / 4 && this.rate ? (this.rate + r) / 2 : r; },   // much slower all of a sudden: another line, what was known counts for nothing
  // on a quick line a file is here before anything can be counted: then the browser's own record tells, unless the file came from its cache
  brief(url){ const e = performance.getEntriesByName(url).pop(); if(e && e.transferSize > 1e5) this.learn(e.encodedBodySize / Math.max(1, e.responseEnd - e.responseStart)); },
  // ms until so many bytes are here
  time(bytes){ return this.rate ? (C.rtt || 50) + bytes / this.rate : 1e9; },
  // fetching something nobody has asked for yet: only on a line that is quick and that the reader does not pay for by the megabyte
  good(){ return navigator.onLine !== false && !C.saveData && !/2g|3g/.test(C.effectiveType || '') && !(this.rate && this.rate < 300); },
  thrifty: !!C.saveData,   // the reader has asked the browser to load little
  cheap(){ return this.good() && C.type !== 'cellular'; },
  hold(){ this.held++; }, free(){ if(!--this.held) for(const f of this.ls) f(); },
};
const nap = ms => new Promise(r => setTimeout(r, ms));
// o.pause(): true while this file has to let others go first;   fresh: past the cache, for a file that arrived damaged
export async function fetchBytes(url, onBytes, o = {}){
  const stop = new AbortController(); let late = 0; const watch = () => { clearTimeout(late); late = setTimeout(() => stop.abort(new Error('nothing came for 20 s: ' + url)), 20000); };
  try {
    watch(); const r = await fetch(url, { signal: stop.signal, cache: o.fresh ? 'reload' : 'default', priority: o.pause && o.pause() ? 'low' : 'auto' }); if(!r.ok) throw Object.assign(new Error(`${r.status} ${url}`), { gone: r.status === 404 || r.status === 410 });
    if(!r.body){ const b = await r.arrayBuffer(); onBytes && onBytes(b.byteLength, new Uint8Array(b)); return b; }
    const rd = r.body.getReader(), parts = []; let n = 0; if(!run.open++){ run.t = 0; run.told = false; }
    try { for(;;){ if(o.pause && o.pause()){ clearTimeout(late); run.t = 0; while(o.pause()) await nap(60); watch(); } const { done, value } = await rd.read(); if(done) break; watch(); net.count(value.length); parts.push(value); n += value.length; onBytes && onBytes(value.length, value); } } finally { if(!--run.open && !run.told) setTimeout(() => net.brief(r.url), 60); }
    if(parts.length === 1 && parts[0].byteLength === parts[0].buffer.byteLength) return parts[0].buffer; const out = new Uint8Array(n); let at = 0; for(const p of parts){ out.set(p, at); at += p.length; } return out.buffer;
  } finally { clearTimeout(late); }
}
// tries again by itself: after a moment, or as soon as the line is back. A file that does not exist is not asked for twice
export async function again(f, tries = 3){
  for(let k = 0; ; k++) try { return await f(k); } catch(e){ if(e.gone || k + 1 >= tries) throw e; await new Promise(r => { const go = () => { clearTimeout(t); removeEventListener('online', go); r(); }, t = setTimeout(go, 600 * 3 ** k); addEventListener('online', go); }); }
}
const read = as => u => again(async k => { const r = await fetch(u, k ? { cache: 'reload' } : undefined); if(!r.ok) throw Object.assign(new Error(`${r.status} ${u}`), { gone: r.status === 404 }); return r[as](); });
export const json = read('json'), text = read('text');

export const instances = (m, k) => m.byPack[k].map(i => ({ part: i, geo: m.parts[i].g, mirror: !!m.parts[i].m, xf: m.parts[i].x }));
export async function loadLayers(model, base, order, { onBytes, onLayer, alive = () => true } = {}){
  const L = model.packs;
  await Promise.all((order || L.map((_, k) => k)).map(k => again(async n => {
    const buf = await fetchBytes(base + L[k].file, onBytes, { fresh: n > 0 }); if(!alive()) return;
    const g = await decode(buf, instances(model, k)); if(!alive()) return;
    model.addLayer(k, g); onLayer && onLayer(k);
  })));
}
