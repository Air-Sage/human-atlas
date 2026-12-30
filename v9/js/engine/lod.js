// Level of detail. Seen from afar most triangles of the full mesh are smaller than a pixel: they cost time and show nothing. In the background a
// worker makes a few coarser copies of every part, and Model.build draws for each part the coarsest one whose error cannot be seen. The copies
// use the points of the full mesh, so only index lists are added, and only on the graphics card. Without workers, or while the copies are not
// there yet, the full mesh is drawn. Cutting, measuring and the joints always work with the full mesh.
import * as THREE from 'three';
import { home } from './scene-loader.js';

const STEPS = [.78, 1.5, 3.1, 6.3, 13], SLICE = 1 << 19, PORTION = 90000;   // errors, as shares of what cannot be seen in the opening view; bytes per upload; triangles handed over at a time
const idle = f => typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 400 }) : setTimeout(f, 30);

export class Lod {
  constructor(stage){ this.stage = stage; this.seq = 0; this.no = typeof Worker === 'undefined' || /[?&]lod=0\b/.test(location.search); this.steps = STEPS; this.weights = undefined; this.stats = { ms: 0, tris: 0, bytes: 0, packs: 0 }; }
  // called after every picture; the first work starts when the picture has stood for a moment
  poke(){ if(this.no || this.job || this.timer || this.model === this.stage.model && !this.stage.model.fresh) return; this.timer = setTimeout(() => { this.timer = 0; idle(() => this.next()); }, 250); }
  hire(){
    return this.w ||= new Promise(ok => {
      let w; const no = () => { w && w.terminate(); this.no = true; ok(null); }; try { w = new Worker(new URL('./lod.worker.js', import.meta.url), { type: 'module' }); } catch(e){ return no(); }
      const late = setTimeout(no, 20000); w.onerror = no; w.onmessage = e => { if(!e.data.ready) return no(); clearTimeout(late); w.onmessage = e => this.back(e.data); w.onerror = () => { this.no = true; this.job = null; }; ok(w); };
    });
  }
  // Packs with something to see come first, the largest of them first; hidden ones wait until they are shown. A scene of less than a million triangles
  // gets no copies: they would save a fiftieth of its time, and where two surfaces lie upon each other one would show through the other here and there.
  pick(m){ if(m.layers.reduce((n, l) => n + (l && l.g ? l.g.index.length : 0), 0) < 3e6) return null; let best = null, most = 0; for(const l of m.layers){ if(!l || l.lv || l.lodOff || !l.g) continue; let n = 0; l.ids.forEach((i, k) => { if(m.alT[i] > .01 && !(m.veil && m.veil.has(m.parts[i].L))) n += l.ranges[k*4+1]; }); if(n > most){ most = n; best = l; } } return best; }
  async next(){
    const st = this.stage, m = st.model; if(this.no || this.job || !m || st.lost) return; const l = this.pick(m); if(!l){ this.model = m; m.fresh = false; clearTimeout(this.rest); this.rest = setTimeout(() => this.leave(), 8000); st.sight.poke(); return; }
    clearTimeout(this.rest); const J = this.job = { id: ++this.seq, m, l }, w = await this.hire(); if(!w || this.job !== J || !l.g){ this.job = null; return w && this.poke2(); }   // let go while the worker was on its way
    const unit = m.lodUnit ||= Lod.TAU * st.homePixel(home(m.def), m.def.cam && m.def.cam.margin, m.def.cam && m.def.cam.dir), K = this.steps.length, r = l.ranges, N = l.ids.length, seen = new Map(), parts = new Int32Array(N * 3); J.K = K; J.errs = this.steps.map(s => s * unit); J.todo = [];
    // parts that are copies of one shape (left and right, the same molecule many times) need the work only once
    for(let k = 0; k < N; k++){ const p = m.parts[l.ids[k]], key = p.g + '|' + (p.x ? p.x[7] : 1); let s = seen.get(key); if(!s){ s = { n: seen.size, m: !!p.m, k }; seen.set(key, s); J.todo.push(k, s.n); } parts.set([s.n, r[k*4+2] - l.base[k], s.m === !!p.m ? 0 : 1], k * 3); }
    w.postMessage({ id: J.id, open: { parts, wide: l.wide, K, shapes: seen.size, weights: this.weights, bulk: this.bulk, px: unit / Lod.TAU } }, [parts.buffer]); this.send(w);
  }
  send(w){
    const J = this.job, { pos, nf, wa, index } = J.l.g, r = J.l.ranges, shapes = [], T = []; let n = 0;
    while(J.todo.length && n < PORTION){ const k = J.todo.shift(), s = J.todo.shift(), a = r[k*4], c = r[k*4+1], v = r[k*4+2], e = v + r[k*4+3], idx = index.slice(a, a + c); for(let q = 0; q < c; q++) idx[q] -= v; const x = { k: s, errs: J.errs, pos: pos.slice(v * 3, e * 3), nf: nf.slice(v * 4, e * 4), wa: wa.slice(v * 4, e * 4), idx }; shapes.push(x); T.push(x.pos.buffer, x.nf.buffer, x.wa.buffer, idx.buffer); n += c / 3; }
    w.postMessage({ id: J.id, shapes }, T);
  }
  async back(d){
    const J = this.job; if(!J || d.id !== J.id) return; const w = await this.w; if(d.error){ console.warn('level of detail:', d.error); J.l.lodOff = true; this.job = null; return this.poke2(); }
    if(!J.l.g || J.m !== this.stage.model && !d.ix) return this.quit(J, w);   // the reader is somewhere else now
    if(!d.ix) return idle(() => this.job === J && (J.l.g ? this.send(w) : this.quit(J, w)));
    this.upload(J, d);
  }
  quit(J, w){ w.postMessage({ id: J.id, drop: true }); this.job = null; this.poke2(); }
  poke2(){ this.model = null; idle(() => this.next()); }
  // onto the graphics card in slices, one per quiet moment
  upload(J, d){
    const st = this.stage, gl = st.renderer.getContext(), card = st.cards, { l, m } = J, b = gl.createBuffer(), v = gl.createVertexArray(), B = new Uint8Array(d.ix.buffer); let o = 0;
    gl.bindVertexArray(v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, B.length || 4, gl.STATIC_DRAW); gl.bindVertexArray(null); gl.deleteVertexArray(v); st.renderer.resetState();   // WebGL wants to know from the start that it holds point numbers
    const more = () => {
      if(st.lost || st.cards !== card || !l.g){ gl.deleteBuffer(b); this.job = null; return this.poke2(); } gl.bindBuffer(gl.COPY_WRITE_BUFFER, b); const e = Math.min(B.length, o + SLICE); if(e > o) gl.bufferSubData(gl.COPY_WRITE_BUFFER, o, B, o, e - o); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null); o = e; if(o < B.length) return idle(more);
      m.addLevels(l, new THREE.GLBufferAttribute(b, l.wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 1, l.wide ? 4 : 2, d.ix.length), d.lv, d.er, J.K);
      const s = this.stats; s.ms += d.ms; s.tris += d.ix.length / 3; s.bytes += B.length; s.packs++; this.job = null; this.poke2();
    }; idle(more);
  }
  leave(){ if(!this.w || this.job) return; const p = this.w; this.w = null; p.then(w => w && w.terminate()); }   // an idle worker gives its memory back
}
Lod.TAU = .165;   // the largest error that is let through, in pixels of the screen. With twice as much a third fewer triangles are drawn, which hardly makes a picture faster, but thirty times as many pixels come out differently, and what lies right under a thin sheet (tendon sheaths under the fascia of the palm) shows through it here and there
