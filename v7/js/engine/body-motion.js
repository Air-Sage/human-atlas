// The living body. Every vessel, nerve, gut and airway vertex knows how far along its pathway it lies (data/body/flow.bin; the light body of the phones has its own, data/lite/flow.bin);
// a wave is drawn wherever that distance matches the front. Heartbeat and breathing bend the surrounding space.
import { Joints, JOINTS } from './joints.js';
import { ROUND } from './tissues.js';
const MAX = 16, K = { artery: 1, vein: 2, pulmA: 3, pulmV: 4, nerve: 5, gut: 6, air: 7 };
const bump = (x, a, b, c, d) => { const s = (p, q, v) => { const t = Math.min(1, Math.max(0, (v - p) / (q - p))); return t * t * (3 - 2 * t); }; return s(a, b, x) * (1 - s(c, d, x)); };
// sub: the second line of its card in 目录; round: the round layer whose picture it stands in; at: seconds of a telling moment, for a reader who wants nothing to move; view: x, y (frame of the design), scale
export const MOVES = [
  { id: 'beat', zh: '心跳', sub: '每分钟 60 到 100 次', round: 'vessel', at: .3, view: [322, 432, 2.2], note: '心房先收缩，把血压进心室；约十分之一秒后心室收缩，把血送出去。安静时每分钟跳 60 到 100 次。', layers: { '*': 0, heart: 1, artery: 1, vein: 1, bone: 2 }, near: 'heart', hide: /internal thoracic|intercostal|musculophrenic|epigastric|pericardiacophrenic|azygos|perforating|mammary/i },
  { id: 'blood', zh: '血液循环', sub: '一圈约一分钟', round: 'vessel', at: 2.6, note: '每跳一次，左心室把约 70 毫升血推进主动脉，脉搏沿动脉传到手脚，血再从静脉回到右心。真实的脉搏波每秒走 5 到 10 米，这里放慢了。', layers: { '*': 0, heart: 1, artery: 1, vein: 1, bone: 2 }, dir: [.16, .05, 1] },
  { id: 'breath', zh: '呼吸', sub: '每分钟 12 到 20 次', round: 'organ', at: 3.4, view: [312, 440, 1.32], note: '膈下降、肋骨抬起，胸腔变大，空气被吸进来；放松时又被挤出去。安静时每分钟约 12 到 20 次，每次约半升。', layers: { '*': 0, resp: 1, bone: 2 }, near: 'chest', also: /^(Diaphragm|Thyroid cartilage|Cricoid cartilage|Arytenoid cartilage|Corniculate cartilage|Nasopharynx|Oropharynx|Hyoid bone)$/, hide: /^Pleura$/, soft: /lobe of (left|right) lung$/ },
  { id: 'nerve', zh: '神经冲动', sub: '最快每秒 120 米', round: 'nerve', at: .96, note: '黄色是大脑发往肌肉的命令，青色是身体送回大脑的感觉。最快的神经每秒传 120 米，从脚尖到大脑只要百分之几秒，这里放慢了。', layers: { '*': 0, cns: 1, pns: 1, sense: 1, bone: 2 }, dir: [.16, .05, 1] },
  { id: 'meal', zh: '一口饭的行程', sub: '一到三天', round: 'organ', at: 15, view: [314, 440, 1.24], note: '食团从口腔到胃只要几秒，在胃里停几小时，走完约 6 米长的小肠要 3 到 5 小时，在大肠里常常停一天以上。这里压缩成半分钟。', layers: { '*': 0, digest: 1, bone: 2 }, near: 'belly', hide: /^(Greater omentum|Lesser omentum|Mesocolon|Meso-appendix|Gingiva)$/, clear: [[2, /segment of liver|^Liver$/], [7, /^Jejunum$/]] },
];
// how long the meal takes through each stretch: name of its last part, seconds on screen, words; the lengths come from the data
const MEAL = [['Laryngopharynx', 1.8, '口腔和咽：嚼碎，咽下，约 1 秒通过咽'], ['Oesophagus', 3, '食管：肌肉一节一节收缩，约 8 秒到胃'], ['Stomach', 5, '胃：胃酸和蛋白酶把食物搅成糊，停 2 到 4 小时'], ['Duodenum', 2.6, '十二指肠：混入胆汁和胰液'], ['Jejunum', 9, '空肠和回肠：养分在这里被吸收，约 3 到 5 小时'], ['Ascending colon', 2.6, '升结肠：吸收水分'], ['Transverse colon', 2.4, '横结肠：残渣慢慢变稠'], ['Descending colon', 2.6, '降结肠和乙状结肠：推向盆腔'], ['Sigmoid colon', 2, '直肠：存着，等待排出。全程常要一到三天']];

export class BodyMotion {
  constructor(stage, m){ this.stage = stage; this.m = m; this.on = false; this.still = false; this.speed = 1; this.solo = null; this.t = 0; this.text = ''; this.U = stage.U; this.joint = new Joints(stage, m); this.find(); }
  find(){
    const d = this.m.def, by = re => d.parts.map((p, i) => i).filter(i => re.test(d.concepts[d.parts[i].c][0])), b = this.m.bounds(by(/^(Left|Right) (ventricle|atrium)$/)); if(!b) return; const c = b.center;
    // axis from the base of the heart to its tip: down, to the left and forwards
    this.C = [c[0], c[1], c[2], b.radius * .92]; const a = [.52, -.66, .54], l = Math.hypot(...a); this.A = a.map(v => v / l);
  }
  list(){ return MOVES; }
  joints(){ return JOINTS; }
  // what should be on the table for one of these: layer states, extra parts, camera box
  look(id, side){ if(this.joint.has(id)) return this.joint.look(id, side); const x = MOVES.find(q => q.id === id), d = this.m.def, pick = re => re ? d.parts.map((p, i) => i).filter(i => re.test(d.concepts[d.parts[i].c][0]) && d.layers[d.parts[i].L].id !== 'attach' && (re.global || x.layers[d.layers[d.parts[i].L].id] || re === x.also)) : []; const box = { heart: this.C && { center: this.C.slice(0, 3), size: [.13, .13, .11], radius: .1 }, chest: { center: [0, 1.33, .01], size: [.34, .5, .24], radius: .33 }, belly: { center: [0, 1.17, .02], size: [.34, .78, .24], radius: .44 } }[x.near]; return { id, round: x.round, view: x.view, layers: x.layers, also: pick(x.also), hide: pick(x.hide), soft: pick(x.soft), clear: !!x.clear, box, dir: x.dir || [.2, .06, 1] }; }
  // what stands before the stretch the meal has come to turns into glass and stays so to the end: the liver from the stomach on, the small bowel from the descending colon on
  clear(){ const x = MOVES.find(q => q.id === this.solo), n = this.stretch || 0, d = this.m.def; return x && x.clear ? d.parts.map((p, i) => i).filter(i => x.clear.some(([from, re]) => n >= from && re.test(d.concepts[d.parts[i].c][0]))) : []; }
  load(){
    const file = this.m.def.layers.some(l => /^lite\//.test(l.file)) ? 'lite' : 'body';
    return this.loading ||= fetch(`./data/${file}/flow.bin`).then(r => { if(!r.ok) throw new Error('flow'); return r.body.pipeThrough(new DecompressionStream('gzip')); }).then(s => new Response(s).arrayBuffer()).then(buf => {
      const n = new DataView(buf).getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), B = new Uint8Array(buf, 8 + n); let o = 0; this.P = new Map(); for(const [i, k, a, z, vn, st = (z - a) / 255] of H.parts){ const b = B.subarray(o, o += vn); if(H.delta) for(let q = 1; q < vn; q++) b[q] += b[q-1]; this.P.set(i, { k, a, z, st, b }); } const d = this.m.def; this.way = MEAL.map(x => { const i = d.parts.findIndex((p, q) => this.P.has(q) && this.P.get(q).k === K.gut && d.concepts[p.c][0] === x[0]); return i < 0 ? 0 : this.P.get(i).z; }); this.way.forEach((z, k) => { const i = d.parts.findIndex((p, q) => k + 1 < MEAL.length && this.P.has(q) && this.P.get(q).k === K.gut && d.concepts[p.c][0] === MEAL[k+1][0]); if(i >= 0) this.way[k] = Math.min(z, this.P.get(i).a + .004); }); this.lay();
    }).catch(e => { this.loading = null; console.warn('no flow data', e); });
  }
  // write the distances into every layer that has arrived; a few layers per picture, step() comes back for the rest: all at once is 1.3 million numbers
  lay(ms = 3){
    if(!this.P) return; const m = this.m, done = this.done ||= new Set(), end = performance.now() + ms; for(const l of m.layers){ if(performance.now() > end) break; if(!l || done.has(l.L)) continue; let any = false; l.ids.forEach((i, k) => { const f = this.P.get(i); if(!f) return; const v0 = l.ranges[k*4+2], vn = l.ranges[k*4+3], wa = l.g.wa; if(f.b.length !== vn) return; any = true; const { a, b, st } = f; for(let q = 0, o = v0 * 4 + 2; q < vn; q++, o += 4){ const s = (a + st * b[q]) / MAX * 65535 + .5 | 0; wa[o] = s >> 8; wa[o+1] = s & 255; } m.cls[i] = m.cls[i] & 3 | f.k << 2; }); done.add(l.L); if(any) l.mesh.geometry.attributes.aWA.needsUpdate = true; } m.dirty = true;
  }
  play(on, solo = null, o = {}){
    if(on && this.joint.has(solo)){ this.stage.play = null; this.reset(); this.on = true; this.still = false; this.solo = solo; this.joint.start(solo, o.side || 'r', !o.still && o.to === undefined, o.to); return; } this.joint.stop(on);
    this.on = on; this.solo = on ? solo || 'blood' : null; this.still = !!(on && o.still); if(on) this.load().then(() => { if(this.still) this.rest(); this.stage.invalidate(); }); this.stretch = 0; this.t = on && o.still && (MOVES.find(q => q.id === this.solo) || {}).at || 0; this.text = ''; for(const f of this.U.uFlow.value) f.set(0, 0, 0, 0);
    this.stage.play = on && !o.still ? this.run : null; if(!on) this.reset(); else if(o.still) this.step(0); this.stage.invalidate();
  }
  get run(){ return (t, dt) => this.step(Math.min(dt, .05) * this.speed); }
  // stops where it is and goes on from there
  pause(p){ if(!this.on) return; this.still = p; if(this.joint.on) return this.joint.go(!p); this.stage.play = p ? null : this.run; if(p) this.rest(); this.stage.invalidate(); }
  // nothing runs, but layers may still be waiting for their distances
  rest(){ if(!this.on || !this.still || this.joint.on || !this.P) return; this.step(0); this.stage.invalidate(); if(this.m.layers.some(l => l && !this.done.has(l.L))) setTimeout(() => this.rest(), 16); }
  reset(){ const U = this.U; U.uBeat.value.set(0, 0, 0, 0); U.uBreath.value.set(0, 0, 0, 0); U.uEdge.value.w = 0; for(const f of U.uFlow.value) f.set(0, 0, 0, 0); this.text = ''; }
  flow(k, front, wave, tail, swell, rgb, dim){ const U = this.U; U.uFlow.value[k].set(front, wave, tail, swell); U.uFlowC.value[k].set(rgb[0], rgb[1], rgb[2], dim); }
  step(dt){
    if(this.m.layers.some(l => l && this.P && !this.done.has(l.L))) this.lay(); this.t += dt; const t = this.t, id = this.solo, U = this.U;
    if(id === 'blood' || id === 'beat'){
      const T = id === 'beat' ? 1.15 : 1.05, ph = t / T % 1, v = id === 'beat' ? .75 : 1.05, lam = v * T; if(this.C){ U.uHeartC.value.set(...this.C); U.uHeartA.value.set(...this.A, 0); }
      const atr = bump(ph, 0, .07, .09, .2), ven = bump(ph, .13, .24, .36, .52); U.uBeat.value.set(ven, atr, 0, 1); const s = Math.max(0, (Math.floor(t / T) + ph - .17) * lam);
      this.flow(K.artery, s, lam, id === 'beat' ? .10 : .20, id === 'beat' ? .0006 : .0011, [1.0, .30, .16], .42); this.flow(K.pulmA, s, lam, .10, .0005, [.32, .46, 1.0], .3);
      this.flow(K.vein, t * .34, -.26, .085, 0, [.20, .42, 1.0], .34); this.flow(K.pulmV, t * .34, -.20, .07, 0, [1.0, .24, .20], .3);
      this.text = id === 'beat' ? (ph < .13 ? '心房收缩，把血压进心室' : ph < .5 ? '心室收缩，把血送进动脉' : '全心舒张，血流回心脏') : '';
    }
    if(id === 'breath'){ const T = 4.6, ph = t / T % 1, a = ph < .42 ? .5 - .5 * Math.cos(Math.PI * ph / .42) : .5 + .5 * Math.cos(Math.PI * Math.min(1, (ph - .42) / .5)), into = ph < .42, still = ph > .92; U.uBreath.value.set(a, 1, 0, 0); U.uEdge.value.fromArray([...ROUND.edge[+this.stage.mode.dark], .8]); this.flow(K.air, (into ? a : 1 - a) * .72, into ? .16 : -.16, .05, 0, into ? [.36, .78, 1.0] : [.62, .50, .72], .22); if(still) this.flow(K.air, 0, 0, 0, 0, [0, 0, 0], 0); this.text = still ? '停一下' : into ? '吸气：膈下降，肋骨抬起' : '呼气：肌肉放松，肺回缩'; }
    if(id === 'nerve'){ const T = 5, k = Math.floor(t / T), out = k % 2 === 0, q = t % T, e = bump(q, 0, .35, T - .45, T - .05); this.flow(K.nerve, q * .85, out ? .62 : -.62, .10, .0005 * e, (out ? [1.25, .92, .16] : [.10, 1.15, 1.25]).map(v => v * e), .42); this.text = out ? '命令：从大脑传向肌肉' : '感觉：从身体传回大脑'; }
    if(id === 'meal' && this.way){ let q = t % (MEAL.reduce((s, x) => s + x[1], 0) + 1.5), n = 0; while(n < MEAL.length && q > MEAL[n][1]) q -= MEAL[n++][1]; if(n < MEAL.length){ const u = q / MEAL[n][1], from = n ? this.way[n-1] : 0, s = from + (this.way[n] - from) * u; this.flow(K.gut, s, 40, n === 2 ? .05 : .028, n === 4 ? .0022 : .0034, [1.0, .66, .12], .30); this.text = MEAL[n][2]; this.stretch = n; } else { this.flow(K.gut, 0, 0, 0, 0, [0, 0, 0], 0); this.stretch = 0; } }
  }
}
