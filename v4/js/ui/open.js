// A system of the body taken apart where it stands: #layer/<id>/region (按部位: its blocks), #layer/<id>/region/<block> (one of them alone), #layer/<id>/far (向四周).
// The column and the words stay, the figure opens in the room between them and closes again on the same page. out says how far everything is open, over how far it has gone from one arrangement
// to the next: so opening, changing the way and closing are one movement, whenever they are asked for. The camera is reckoned for the open state, so nothing changes its size under the slider.
import { $, h, clamp, calm } from './dom.js';
import { db, count, roundOf, WAYS, waysOf, blocksOf, standing, slug } from './data.js';
import { app, shell, L, Spring, move } from './shell.js';
import { route } from './route.js';
import { words, act } from './words.js';
import { shots, HOME, axes } from './shots.js';
import { marks } from './marks.js';
import { Shots } from '../engine/shots.js';
import { MID, FAR, TAN } from '../engine/camera.js';

let E = null; const eng = () => E ||= new Shots(app.stage), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], X = axes(HOME), M0 = [dot(MID, X.r), dot(MID, X.u)], PER = FAR * TAN / 650;   // PER: metres to a unit of the frame, in the plane through the middle of the body
const zhOf = i => db.body.concepts[db.body.parts[i].c][1] || '', layerOf = i => db.body.layers[db.body.parts[i].L].id;

// ---- the blocks ---------------------------------------------------------------------------------------------------------------
// In which one a part lies: the number in the list of data.js
const WITH = { neck: 0, head: 0, trunk: 1, armR: 2, handR: 2, armL: 3, handL: 3, legR: 4, footR: 4, legL: 5, footL: 5 };
const limbOf = i => { const p = db.body.parts[i]; return /^(neck|head)$/.test(p.r) && p.sz[1] > .3 ? 1 : WITH[p.r] ?? 1; };   // what runs from the neck down the whole back stays with the back
const caveOf = i => { const p = db.body.parts[i], l = layerOf(i), z = zhOf(i); return l === 'heart' || /肺|支气管|气管|胸膜|食管|胸腺/.test(z) ? 1 : l === 'urinary' || /肾上腺/.test(z) ? 4 : p.r !== 'trunk' ? 0 : /空肠|回肠|结肠|直肠|阑尾|盲肠/.test(z) ? 3 : 2; };
const kindOf = id => ({ list: blocksOf(id), of: id === 'organ' ? caveOf : limbOf });

// ---- where the parts lie in the picture ---------------------------------------------------------------------------------------
// f(x, y, part) for points of the parts at home, in metres right and up in the picture from HOME
function trace(list, most, f){
  const m = app.view.m, was = m.offT, zero = trace.zero ||= new Float32Array(was.length); m.offT = zero; try { eng().walk(m, list, HOME, most, (x, y, i) => f((x - 310) * PER + M0[0], (650 - y) * PER + M0[1], i)); } finally { m.offT = was; }
  for(const i of list) if(!m.ready[i]){ const p = m.parts[i]; for(let n = 0; n < 8; n++){ const q = [0, 1, 2].map(j => p.ce[j] + (n >> j & 1 ? .4 : -.4) * p.sz[j]); f(dot(q, X.r), dot(q, X.u), i); } }   // not here yet: its box says where it will be
}
const seen = () => { const m = app.view.m, l = []; for(let i = 0; i < m.N; i++) if(m.alT[i] >= .5) l.push(i); return l; };
const solid = l => l.filter(i => app.view.m.alT[i] > .995);

// the room between the columns, above the slider and the bar, css px
const NAME = () => 30 * L.u;
const ground = far => L.ph ? { x0: 14, x1: L.W - 74, y0: 104, y1: L.H - 188 } : L.low ? { x0: L.left + 6, x1: L.right - 18, y0: far ? 58 : 12, y1: L.H - 72 } : { x0: L.left + 12 * L.u, x1: L.right - 22 * L.u, y0: (far ? 60 : 42) * L.u, y1: L.H - 138 * L.u };   // far: pieces also stand at the edge, under the words of the top line

// Every arrangement says how large the blocks can be in it: columns (each a stack, from above) or shelves (rows). The one with the largest blocks is taken, so the room decides and not the kind of device
function arrange(B, z, organs){
  const w = b => B[b] ? B[b][1] - B[b][0] : 0, e = b => B[b] ? B[b][3] - B[b][2] : 0, W = z.x1 - z.x0, H = z.y1 - z.y0, n = NAME(), g = (L.ph ? 14 : 26) * L.u, sum = l => l.reduce((a, b) => a + b, 0); let best = null;
  const take = q => { if(q.s > 0 && (!best || q.s > best.s * 1.001)) best = q; };
  const columns = (C, middle, top = 0) => { C = C.map(c => c.filter(b => B[b])).filter(c => c.length); const wide = C.map(c => Math.max(...c.map(w))), h1 = H - top, s = Math.min((W - g * (C.length - 1)) / sum(wide), ...C.map(c => (h1 - c.length * n - (c.length - 1) * g * .5) / sum(c.map(e)))); if(!C.length) return;
    take({ s, lay(){ const at = {}, room = W - sum(wide) * s, gap = Math.min(room / Math.max(1, C.length - 1), g * 2.4), tall = Math.max(...C.map(c => sum(c.map(e)) * s + c.length * n + (c.length - 1) * g * .5)); let x = (z.x0 + z.x1) / 2 - (sum(wide) * s + gap * (C.length - 1)) / 2; const foot = z.y1 - (H - top - tall) / 2;
      C.forEach((c, k) => { const own = sum(c.map(e)) * s + c.length * n, mid = middle && c.length > 1 && k > 0 && k < C.length - 1, free = tall - own, step = c.length > 1 ? mid ? Math.min(free, g * .5) : free / (c.length - 1) : 0; let y = foot - (mid ? (free - step * (c.length - 1)) / 2 : 0); for(let q = c.length - 1; q >= 0; q--){ at[c[q]] = [x + wide[k] * s / 2, y - n]; y -= e(c[q]) * s + n + step; } x += wide[k] * s + gap; }); return at; } }); };
  const shelves = R => { const s = Math.min(...R.map(r => (W - g * (r.length - 1)) / sum(r.map(w))), (H - R.length * n - (R.length - 1) * g * .4) / sum(R.map(r => Math.max(...r.map(e)))));
    take({ s, lay(){ const at = {}, tall = sum(R.map(r => Math.max(...r.map(e)))) * s + R.length * n, step = Math.min((H - tall) / Math.max(1, R.length - 1), g * 1.6); let y = (z.y0 + z.y1) / 2 - (tall + step * (R.length - 1)) / 2; for(const r of R){ const gap = Math.min((W - sum(r.map(w)) * s) / Math.max(1, r.length - 1), g * 2.6); y += Math.max(...r.map(e)) * s + n; let x = (z.x0 + z.x1) / 2 - (sum(r.map(w)) * s + gap * (r.length - 1)) / 2; for(const b of r){ at[b] = [x + w(b) * s / 2, y - n]; x += w(b) * s + gap; } y += step; } return at; } }); };
  if(organs){ const l = Object.keys(B); for(let k = 0; k < 1 << l.length - 1; k++){ const R = [[l[0]]]; l.slice(1).forEach((b, i) => k >> i & 1 ? R.push([b]) : R.at(-1).push(b)); shelves(R); } }
  else { columns([['arm-right'], ['leg-right'], ['head', 'trunk'], ['leg-left'], ['arm-left']]); columns([['arm-right', 'leg-right'], ['head', 'trunk'], ['arm-left', 'leg-left']], true, L.ph ? 0 : 34 * L.u); columns([['head'], ['arm-right'], ['trunk'], ['arm-left'], ['leg-right'], ['leg-left']]); }
  return { s: best.s, at: best.lay() };
}

// ---- 向四周 ----------------------------------------------------------------------------------------------------------------------
// What stays together, as [name, side]: a piece carries this name when it stands still, and where the atlas has a page of that name the name leads there. '' stays where it is, null goes with what it lies nearest to
const side = i => { const p = db.body.parts[i]; return p.s ? p.s : p.ce[0] > .012 ? 'l' : p.ce[0] < -.012 ? 'r' : ''; };
const MUSCLE = ['臀浅肌', '臀深肌', '髂腰肌', '大腿前群', '大腿内侧群', '大腿后群', '小腿前群', '小腿外侧群', '小腿后群', '足肌', '肩肱肌', '上臂前群', '上臂后群', '前臂前群', '前臂后群', '手肌', '胸大肌', '胸肌', '背浅层肌', '背固有肌', '腹肌', '盆肌', '颈肌', '头肌'], ONE = /^(盆肌|颈肌|头肌)$/, WHOLE = [['髋肌', /臀|髂腰/], ['大腿肌', /大腿/], ['小腿肌', /小腿|足肌/], ['上臂肌', /上臂/], ['前臂肌', /前臂|手肌/], ['胸肌', /胸/], ['背肌', /背/]];   // WHOLE: the larger groups they make where the figure is small
const NERVE = ['正中神经', '尺神经', '桡神经', '坐骨神经', '股神经'];
const root = i => { const P = db.body.parts; for(let n = 0; n < 12 && P[i].pa >= 0; n++) i = P[i].pa; return i; }, inside = (i, names) => { const G = db.body.groups; for(let g = db.body.parts[i].G; g >= 0; g = G[g][1]) if(names.includes(G[g][2])) return G[g][2]; return ''; };
const pieces = {
  muscle(i, small){ let n = layerOf(i) === 'muscle' && inside(i, MUSCLE); if(small && n) n = (WHOLE.find(w => w[1].test(n)) || [n])[0]; return n ? [n, ONE.test(n) ? '' : side(i)] : ''; },
  bone(i){ const p = db.body.parts[i], z = zhOf(i), s = side(i); if(layerOf(i) !== 'bone') return null; if(/^hand/.test(p.r)) return ['手骨', s]; if(/^foot/.test(p.r)) return ['足骨', s]; if(p.r === 'head') return z === '下颌骨' || /牙/.test(z) && p.ce[1] < 1.532 ? ['下颌骨', ''] : ['颅骨', '']; if(/椎|骶骨|尾骨/.test(z)) return ['脊柱', '']; if(/肋/.test(z)) return ['肋', s]; if(/胸骨/.test(z)) return ['胸骨', '']; if(p.r === 'neck') return ['喉软骨', '']; return [z, s]; },
  vessel(i){ const p = db.body.parts[i], l = layerOf(i), z = zhOf(i) + inside(i, ['冠状动脉', '心静脉', '肺动脉', '肺静脉', '肝门静脉']), k = l === 'artery' ? '动脉' : '静脉'; if(l === 'heart' || /冠状|心静脉/.test(z)) return ['心脏', '']; if(/^(arm|hand)/.test(p.r)) return ['上肢' + k, side(i)]; if(/^(leg|foot)/.test(p.r)) return ['下肢' + k, side(i)]; if(/^(head|neck)$/.test(p.r)) return ['头颈' + k, '']; if(/肺/.test(z)) return ['肺' + k, side(i)]; return l === 'artery' ? ['主动脉', ''] : ['腔静脉', '']; },
  nerve(i){ const p = db.body.parts[i], l = layerOf(i); if(l === 'cns') return [p.ce[1] < 1.5 ? '脊髓' : '脑', '']; if(l === 'sense') return ['脑神经', '']; const z = zhOf(root(i)), n = NERVE.find(x => z.startsWith(x)); if(/^arm/.test(p.r)) return [n || '臂丛', side(i)]; if(/^leg/.test(p.r)) return [n || '腰骶丛', side(i)]; return p.r === 'head' ? ['脑神经', ''] : ['脊髓', '']; },
  organ(i){ const l = layerOf(i), z = zhOf(i), s = side(i); if(l === 'heart') return ['心脏', '']; if(/肝|胆/.test(z)) return ['肝', '']; if(/左肺/.test(z)) return ['左肺', '']; if(/右肺/.test(z)) return ['右肺', '']; if(/气管|喉$|会厌|主支气管/.test(z)) return ['气管', '']; if(/胸膜/.test(z)) return ['左肺', '']; if(/胰|十二指肠/.test(z)) return ['胰腺', '']; if(/胃|小网膜/.test(z)) return ['胃', '']; if(/食管/.test(z)) return ['食管', '']; if(/空肠/.test(z)) return ['空肠', '']; if(/结肠|直肠|阑尾/.test(z)) return ['结肠', '']; if(/肾|输尿管/.test(z)) return ['肾', s]; if(/甲状/.test(z)) return ['甲状腺', '']; if(db.body.parts[i].r !== 'trunk') return ['口和咽', '']; return [z, '']; },
  fascia(i){ const z = zhOf(i), s = side(i), r = db.body.parts[i].r; if(layerOf(i) !== 'fascia' || /膈筋膜|髂腰|梨状|髂耻|腹横/.test(z)) return ''; if(/^head/.test(r)) return ['颞筋膜', s]; if(r === 'neck') return ['颈筋膜浅层', '']; if(/^arm/.test(r)) return [/三角肌/.test(z) ? '三角肌筋膜' : /^臂/.test(z) ? '臂筋膜' : '前臂筋膜', s]; if(/^leg/.test(r)) return [/^(阔|股)/.test(z) ? '阔筋膜' : '小腿筋膜', s]; return [/胸腰/.test(z) ? '胸腰筋膜后层' : /胸/.test(z) ? '胸肌筋膜' : '腹壁深筋膜', s]; },
};
// One block by itself is seen from nearer and has smaller pieces: its nerves by name, the bones of the skull one by one, the muscles of head and neck in their groups. What is tiny stays with its neighbour
const SMALL = ['正中神经', '尺神经', '桡神经', '肌皮神经', '腋神经', '前臂内侧皮神经', '臂内侧皮神经', '坐骨神经', '股神经', '闭孔神经', '股外侧皮神经', '三叉神经', '面神经', '前庭蜗神经', '迷走神经', '视神经', '副神经', '舌下神经', '舌咽神经'], long = i => Math.max(...db.body.parts[i].sz);
const closer = {
  nerve(i){ const l = layerOf(i), p = db.body.parts[i], z = zhOf(root(i)), n = SMALL.find(x => z.startsWith(x)) || /^下颌神经/.test(z) && '三叉神经'; if(l === 'sense') return null; if(l === 'cns' || n && /^(arm|leg)/.test(p.r)) return l === 'cns' ? pieces.nerve(i) : [n, side(i)]; if(p.r === 'trunk') return /肋间|肋下/.test(z) ? ['肋间神经', side(i)] : pieces.nerve(i); return p.r === 'head' || p.r === 'neck' ? n ? [n, side(i)] : null : pieces.nerve(i); },
  bone(i){ const p = db.body.parts[i], z = zhOf(i); if(layerOf(i) !== 'bone' || !/^(head|neck)$/.test(p.r)) return pieces.bone(i); if(/牙/.test(z)) return /^上/.test(z) ? ['上颌骨', side(i)] : ['下颌骨', '']; if(/椎/.test(z)) return ['颈椎', '']; if(p.r === 'neck' && z !== '舌骨') return ['喉软骨', '']; return long(i) < .043 ? null : [z, side(i)]; },
  muscle(i){ const n = layerOf(i) === 'muscle' && /^(head|neck)$/.test(db.body.parts[i].r) && inside(i, ['咀嚼肌', '头浅肌', '舌骨上肌', '舌骨下肌', '咽肌', '喉肌', '颈肌', '头肌']); return !n ? pieces.muscle(i) : n === '头肌' ? null : [n, /咀嚼|头浅/.test(n) ? side(i) : '']; },
  skin: i => long(i) < .09 ? null : [zhOf(i), side(i)],
};
// Every piece goes out until it lies free of all that lie nearer to the middle: to its own side, a little upwards from above and downwards from below (slope); in a high room everything is drawn apart upwards and downwards first (draw). What lies on the middle line to the side where
// it is free sooner, the lowest also downwards; the uppermost upwards (crown), so that the head stays over the body, and only in a low room to the side. The way that is shortest is taken, so nothing flies far off
const CELL = .014, SIDE = 420;
function free(Q, slope, crown, gap, tall, draw){
  const G = new Uint8Array(SIDE * SIDE), H = SIDE / 2; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, off = 0; const high = Math.max(...Q.map(q => q.Y));
  for(const q of [...Q].sort((a, b) => b.still - a.still || a.l - b.l)){
    const C = q.cells, n = C.length / 2, f = clamp(q.Y / tall, -1, 1), D = [], top = q.Y > high * .72 && Math.abs(q.X) < .05; if(!q.still){ const e = [1 / Math.hypot(1, f * slope), f * slope / Math.hypot(1, f * slope)]; if(!top || !crown){ if(q.X > -.03) D.push(e); if(q.X < .03) D.push([-e[0], e[1]]); } if(top) D.push([0, 1]); if(f < -.86) D.push([0, -1]); }
    const from = q.still ? 0 : q.Y * draw / CELL; let a = 0, b = Math.round(from), best = 1e9; for(const [u, v] of D) for(let s = CELL * 2; s < best; s += CELL){ const x = Math.round(u * s / CELL), y = Math.round(from + v * s / CELL); let hit = 0; for(let i = 0; i < n && hit <= n * .015; i++) if(G[(C[2*i+1] + y + H) * SIDE + C[2*i] + x + H]) hit++; if(hit <= n * .015){ best = s; a = x; b = y; } }
    q.to = [a * CELL, b * CELL]; if(a && top) off = 1; x0 = Math.min(x0, q.b[0] + q.to[0]); x1 = Math.max(x1, q.b[1] + q.to[0]); y0 = Math.min(y0, q.b[2] + q.to[1]); y1 = Math.max(y1, q.b[3] + q.to[1]); for(let i = 0; i < n; i++){ const u = C[2*i] + a, v = C[2*i+1] + b; for(let y = -gap; y <= gap; y++) for(let x = -gap; x <= gap; x++) G[(v + y + H) * SIDE + u + x + H] = 1; } }
  return [x0, x1, y0, y1, off];
}
function scatter(list, of, z, o = {}){
  const M = new Map(), P = db.body.parts, key = new Map(), loose = []; for(const i of list){ const k = of(i); if(k === null) loose.push(i); else key.set(i, k ? k.join('|') : ''); }
  if(loose.length){ const K = [...key.keys()]; for(const i of loose){ let b = '', d = 1e9; for(const j of K){ let e = 0; for(let q = 0; q < 3; q++) e += Math.max(0, Math.abs(P[i].ce[q] - P[j].ce[q]) - P[j].sz[q] / 2) ** 2; if(e < d){ d = e; b = key.get(j); } } key.set(i, b); } }   // a ligament goes with the bone it lies nearest to
  const S = new Map(), still = k => !k || !!o.still && o.still.includes(k.split('|')[0]); trace([...key.keys()], clamp(60000 / key.size, 150, 900), (x, y, i) => { const k = key.get(i); let q = S.get(k); if(!q) S.set(k, q = { key: k, still: +still(k), set: new Set(), b: [1e9, -1e9, 1e9, -1e9], x: 0, y: 0, n: 0 }); const b = q.b; if(x < b[0]) b[0] = x; if(x > b[1]) b[1] = x; if(y < b[2]) b[2] = y; if(y > b[3]) b[3] = y; q.x += x; q.y += y; q.n++; q.set.add((Math.round(y / CELL) + 999) * 4096 + Math.round(x / CELL) + 999); });
  const Q = [...S.values()]; for(const q of Q){ q.cells = Int32Array.from([...q.set].flatMap(v => [(v & 4095) - 999, (v >> 12) - 999])); q.x /= q.n; q.y /= q.n; q.set = null; } const at = o.at || [M0[0], 1], all = Q.flatMap(q => [q.y]); if(o.own) at[0] = Q.reduce((s, q) => s + q.x, 0) / Q.length, at[1] = (Math.min(...all) + Math.max(...all)) / 2; const tall = Math.max(.1, ...all.map(y => Math.abs(y - at[1]))); let best = null; for(const q of Q){ q.X = q.x - at[0]; q.Y = q.y - at[1]; q.l = Math.hypot(q.X, q.Y * .4); }
  for(const slope of [0, .5, 1]) for(const draw of [0, .2, .4, .7, 1]) for(const crown of slope < 1 && draw % .4 === 0 ? [1, 0] : [1]){ const b = free(Q, slope, crown, o.gap ?? 2, tall, draw), size = Math.min((z.x1 - z.x0) / (b[1] - b[0]), (z.y1 - z.y0) / (b[3] - b[2])); const s = size * (1 - .1 * slope) * (b[4] ? .75 : 1);   // a head beside the body looks wrong, unless it makes the picture much larger
    if(!best || s > best.s) best = { s, size, b, k: [slope, draw, crown], to: new Map(Q.map(q => [q.key, q.to])) }; }
  for(const [i, k] of key) M.set(i, best.to.get(k)); return { of: M, key, s: best.size, box: best.b, k: best.k };
}

// ---- the movement -------------------------------------------------------------------------------------------------------------
const out = new Spring(0, 44, .96), over = new Spring(1, 44, 1); let ghost = [], on = null, id0 = '', A = null, B = null, ex = null, rest = null, heard = false;
const here = (i, q) => A[i*3+q] + (B[i*3+q] - A[i*3+q]) * over.v;
// the ways of the parts belong to this page as long as anything is open; rest: their own ones
function lend(){ const P = app.body.parts; if(rest) return; rest = P.map(p => p.ex); ex = P.map(() => [0, 0, 0]); P.forEach((p, i) => { p.ex = ex[i]; }); A = new Float32Array(P.length * 3); B = new Float32Array(P.length * 3); }
function back(){ if(!rest) return; ghost = []; app.body.parts.forEach((p, i) => { p.ex = rest[i]; }); rest = null; id0 = ''; out.set(0); over.set(1); app.stage.floorAt = undefined; soles(null); app.view.explode('radial', 0, true); if(calm()){ const m = app.body; m.off.set(m.offT); m.moving = m.dirty = true; } app.stage.invalidate(); }
// the pale body round the organs goes while they come out of it, and is there again when they are back: by its own strength, not as one picture over another
function veil(){ const m = app.body, a = .8 * clamp(1 - out.v * 2.5, 0, 1); for(const i of ghost){ m.alT[i] = m.al[i] = a; m.chT[i] = m.ch[i] = 1; } }
// less motion: nothing travels, the new picture comes through the old one in a moment
const fade = () => { const S = app.stage, c = S.calm; S.calm = false; S.cross(180); S.calm = c; }; let shut = false; shell.on('shown', p => { if(shut && p.scene === 'body') fade(); shut = false; });
shell.on('shown', p => { if(rest && ghost.length && !p.way && p.sys === 'organ'){ app.body.land(); veil(); } });
function pose(){
  const m = app.body, n = m.N; for(let i = 0; i < n; i++) for(let q = 0; q < 3; q++) ex[i][q] = here(i, q); veil(); app.view.explode('radial', out.v, true); m.off.set(m.offT); m.moving = m.dirty = true; app.stage.floorAt = out.v > .01 ? false : undefined; if(on && on.spots) spots(on); app.stage.invalidate();
}
function run(){ move('open', dt => { if(!rest) return false; const a = out.step(dt), b = over.step(dt); pose(); if(!on && out.v < .002 && out.t === 0){ back(); return false; } return a || b; }); }

// ---- the names -------------------------------------------------------------------------------------------------------------------
// the soft shadow every block stands on; it lies over the picture, for that brings its own ground: so it begins where the block ends
function soles(list, a){ let e = $('#soles'); if(!list){ if(e) e.style.display = 'none'; return; } if(!e){ e = h('div', { id: 'soles', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5, 6].map(() => h('i'))); $('#lines').before(e); } e.style.display = ''; [...e.children].forEach((c, i) => { const q = list[i], s = c.style; s.opacity = q ? a : 0; if(q) s.transform = `translate(${((q.x0 + q.x1) / 2 - 50).toFixed(1)}px, ${(q.y1 - 47).toFixed(1)}px) scale(${((q.x1 - q.x0) * 1.1 / 100).toFixed(3)}, ${(clamp((q.x1 - q.x0) * .18, 8, 26) / 100).toFixed(3)})`; }); }
const spot = (x, y) => app.stage.project([0, 1, 2].map(i => X.r[i] * x + X.u[i] * y));
// the blocks take their names with them; they are there from .7 of the way on. Name and block lead to the same page
function spots(p){
  const c = clamp((Math.min(out.v, over.v) - .7) / .3, 0, 1); p.spots = p.blocks.map(b => { const dx = X.r.reduce((s, v, q) => s + v * here(b.i, q), 0) * out.v, dy = X.u.reduce((s, v, q) => s + v * here(b.i, q), 0) * out.v, a = spot(b.box[0] + dx, b.box[3] + dy), e = spot(b.box[1] + dx, b.box[2] + dy); return { x0: a.x, y0: a.y, x1: e.x, y1: e.y }; });
  soles(p.spots, c); if(!c) return marks.clear(); marks.plain(p.blocks.map((b, i) => ({ text: b.zh, go: `layer/${p.round}/region/${b.id}`, x: (p.spots[i].x0 + p.spots[i].x1) / 2, y: p.spots[i].y1 + 8 * L.u, mid: true })), c);
}
// What stands still and is open gets its names, the largest pieces first, each in the free room right beside what it names: nothing lies on a name and no name on anything
// (the picture of the numbers tells where each stands; of a thin one the place on its edge that is nearest to its middle)
function tags(){
  const p = on, st = app.stage; if(!p || p.spots || !p.keys || shell.now !== p || out.v < .9 || over.v < .98 || st.eye.on || !st.idValid || !st.iw) return; const W = st.iw, H = st.ih, b = st.idBuf, k = st.cw / W, z = p.zone, g = 3, w = Math.ceil(st.cw / g) + 1, rows = Math.ceil(st.ch / g) + 1, O = new Uint16Array(w * rows), N = [null], num = new Map();
  for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){ const o = ((H - 1 - y) * W + x) * 4, i = (b[o] | b[o+1] << 8) - 1; if(i < 0) continue; const q = p.keys.get(i); let n = 65535; if(q){ n = num.get(q); if(!n){ num.set(q, n = N.length); N.push({ q, n: 0, x: 0, y: 0, x0: 1e9, x1: 0, y0: 1e9, y1: 0 }); } const e = N[n], X = x * k, Y = y * k; e.n++; e.x += X; e.y += Y; e.x0 = Math.min(e.x0, X); e.x1 = Math.max(e.x1, X); e.y0 = Math.min(e.y0, Y); e.y1 = Math.max(e.y1, Y); } O[(y * k / g | 0) * w + (x * k / g | 0)] = n; }
  const u = L.u, at = [], th = 20 * u, head = $('#list').getBoundingClientRect(), empty = (x0, x1, y0, y1) => { for(let r = Math.max(0, y0 / g | 0); r <= y1 / g; r++) for(let c = Math.max(0, x0 / g | 0); c <= x1 / g; c++) if(O[r * w + c]) return false; return true; }, clear = (x, y, tw) => { if(y < head.bottom + 4 && x < head.right + 8 || x < z.x0 - 4 || x + tw > z.x1 + (L.ph ? 0 : 8) || y < z.y0 - 24 * u || y + th > z.y1 + (L.low ? 8 : L.ph ? 24 * u : 5 * u)) return false; return empty(x - 4, x + tw + 4, y, y + th) && !at.some(a => x < a.x + a.w + 10 && x + tw + 10 > a.x && y < a.y + th && y + th > a.y); }, most = L.ph ? 7 : L.low ? 9 : 22;
  for(const [i, e] of N.map((e, i) => [i, e]).slice(1).sort((a, c) => c[1].n - a[1].n)){ if(at.length >= most) break; const [text, s] = e.q.split('|'), size = Math.max(e.x1 - e.x0, e.y1 - e.y0); if(!text || size < 18 * u) continue; if(at.some(a => a.text === text && (L.ph || L.low || a.s === s))) continue; const tw = text.length * 14 * u + 1, mx = e.x / e.n, my = e.y / e.n; let best = null, cost = 1e9;
    const take = (x, y, c) => { if(c < cost && clear(x, y, tw) && (c += (x > mx ? empty(x + tw, x + tw + 18 * u, y, y + th) : empty(x - 18 * u, x, y, y + th)) ? 0 : 40) < cost){ cost = c; best = { text, s, x, y, w: tw, e }; } }, own = (c, r) => O[r * w + c] === i;
    for(let t = 1; t < 12; t++){ const y = mix(e.y0, e.y1, t / 12), r = y / g | 0, far = Math.abs(y - my); let c = e.x1 / g | 0; while(c >= e.x0 / g && !own(c, r)) c--; if(own(c, r)) take(c * g + g + 7 * u, y - th / 2, far + (mx < (z.x0 + z.x1) / 2 ? 16 : 0)); c = e.x0 / g | 0; while(c <= e.x1 / g && !own(c, r)) c++; if(own(c, r)) take(c * g - 7 * u - tw, y - th / 2, far + (mx < (z.x0 + z.x1) / 2 ? 0 : 16)); }
    for(const t of [.5, .3, .7]){ const x = mix(e.x0, e.x1, t), far = 20 + Math.abs(x - mx); take(x - tw / 2, e.y0 - 5 * u - th, far + (my - e.y0) * .5); take(x - tw / 2, e.y1 + 5 * u, far + (e.y1 - my) * .5); }
    if(best) at.push(best); }
  marks.plain(at.map(q => ({ text: q.text, go: page(q.text, q.s), x: q.x, y: q.y })), 1);
}
const mix = (a, b, t) => a + (b - a) * t;
// the page of a piece: the group of that name, else the part of that name
const page = (zh, s) => { const D = db.body, n = D.groups.findIndex(g => g[2] === zh && D.layers[g[0]].id !== 'attach' && D.layers[g[0]].id !== 'skin'), i = D.parts.findIndex(p => D.concepts[p.c][1] === zh && (!s || !p.s || p.s === s)); return i >= 0 ? 'part/' + slug(D.parts[i].c) + (D.parts[i].s === 'l' ? '/l' : '') : n >= 0 ? 'group/' + n : null; };

// ---- the page ----------------------------------------------------------------------------------------------------------------------
const key = 'open', kept = () => { const s = (history.state || {})[key]; return s && s.a === route.here().address ? s : null; };   // slider, side and nearness belong to this entry of the history: whoever comes back finds the figure as he left it
const keep = o => history.replaceState({ ...history.state, [key]: { ...(kept() || {}), a: route.here().address, ...o } }, '');
export function opened(id, way, block, st = {}){
  const r = roundOf(id), K = kindOf(id), q = block && K.list.find(b => b[0] === block), base = `layer/${id}`, n = count.ofRound(id), P = db.body.parts, s0 = st[key] && st[key].a === [base, way, block].filter(Boolean).join('/') ? st[key] : {}; let k = s0.k ?? 1; used = way;
  const p = { tool: 'apart', lay: 'home', scene: 'body', options: true, round: id, sys: id, way, block: q ? block : '', side: '', key: [base, way, block].join(' '), column: { kind: 'layers', at: id, way, block }, up: q ? base + '/region' : base, zone: null,
    words: () => words.layer(id, { way, block: q && q[1], n: q && P.filter((x, i) => r.of.includes(layerOf(i)) && K.of(i) === K.list.indexOf(q)).length }), live: q ? `${r.zh}，${q[1]}。` : `${r.zh}，${way === 'region' ? '按部位分开' : '向四周散开'}。`,
    slider: { a: '合拢', b: '拆开', v: k, on(v, done){ p.slider.v = k = v; out.to(v); calm() ? (out.set(v), pose(), tags()) : run(); if(v < .9) marks.clear(); if(done){ if(v < .005 && !q) return p.close(); keep({ k: v }); shell.live(v < .005 ? '合拢了。' : `拆开 ${Math.round(v * 100)}%。`); } } },
    // one step out: the way in taken back if it lies right before this, else what lies around it
    close(){ leaveTo(p.up); }, shut(){ leaveTo(base); },
    stage(S, v, how){
      const m = v.m, now = how === 'now', first = on !== p, other = first && rest && id0 && id0 !== id + block && out.v > .3;   // another one is open: the new one lies over it at once, in its own place
       if(!heard){ heard = true; S.on('settled', () => { tags(); if(on && !shots.mine && shell.now === on) keep({ cam: { W: L.W, H: L.H, ...eye() } }); }); S.on('move', () => { if(!on) return; if(on.spots) spots(on); else if(!S.eye.on) marks.clear(); }); v.on(why => { if(why === 'loaded' && on && shell.now === on){ clearTimeout(came); came = setTimeout(() => on && shell.now === on && on.stage(app.stage, app.view, 'now'), 120); } }); }
      on = p; lend(); v.round(id); if(q){ const mine = i => K.of(i) === K.list.indexOf(q); v.bare([], P.map((x, i) => i).filter(i => !mine(i))); } S.porcelain({ layer: id }); if(id === 'organ'){ const was = P.flatMap((x, i) => v.shelled(x.L) && m.alT[i] > .01 ? [i] : []), same = first && out.v < .5; v.s.shell = null; v.apply(); ghost = same ? was : []; if(same) m.land(); } else ghost = []; v.hold(null);   // the organs fill the room by themselves: a whole body round them would leave them small
      const N = new Float32Array(m.N * 3), all = seen(), z = p.zone = ground(way === 'far' || q), put = (i, [x, y]) => { for(let c = 0; c < 3; c++) N[i*3+c] = X.r[c] * x + X.u[c] * y; }; let shot;
      if(way === 'region' && !q){ const o = blocks(id, id === 'organ' ? solid(all) : all, K), a = arrange(o.B, z, id === 'organ'), x0 = (z.x0 + z.x1) / 2, to = {}; for(const b in a.at) to[b] = [(a.at[b][0] - x0) / a.s - (o.B[b][0] + o.B[b][1]) / 2, (z.y1 - a.at[b][1]) / a.s - o.B[b][2]]; P.forEach((x, i) => { const t = to[K.list[K.of(i)][0]]; if(t) put(i, t); }); p.blocks = K.list.filter(b => o.B[b[0]]).map(b => ({ id: b[0], zh: b[1], box: o.B[b[0]], i: o.of[b[0]] })); p.spots = []; shot = { p: [0, 0, 0], at: [x0, z.y1], ppm: a.s }; }
      else { const w = solid(all), a = q ? scatter(w, closer[id] || pieces[id], z, { ...FAR_[id], own: true }) : far(id, w, z); p.keys = a.key; for(const [i, t] of a.of) put(i, t); const [b0, b1, b2, b3] = a.box, g = [(b0 + b1) / 2, (b2 + b3) / 2]; shot = { p: [0, 1, 2].map(c => X.r[c] * g[0] + X.u[c] * g[1]), at: [(z.x0 + z.x1) / 2, (z.y0 + z.y1) / 2], ppm: a.s }; }
      if(first && id0 === id + block && out.v > .02){ for(let i = 0; i < A.length; i++) A[i] += (B[i] - A[i]) * over.v; over.set(0); over.to(1); } else { A.set(N); over.set(1); } B.set(N); id0 = id + block;
      const c = s0.cam; if(c && first){ shot = c.W === L.W && c.H === L.H ? c : { ...shot, dir: c.dir }; } pose(); shots.go(shot, how === 'now' || other ? 'now' : how); if(c && first) shots.mine = false; out.to(k); if(now){ out.set(k); over.set(1); pose(); if(first && calm()) fade(); } else run(); },
    leave(next){ on = null; marks.clear(); soles(null); app.stage.floorAt = undefined; if(next.way && next.scene === 'body') return; if(next.scene === 'body' && next.lay === 'home' && !calm()){ out.to(0); run(); } else { back(); shut = calm(); } } };
  // side by side every block is one thing: the pointer names it and a press opens it, also between its thin nerves and vessels. One block, and what lies all around, is pressed piece by piece
  if(way === 'region' && !q){ const at = (hit, x, y) => hit ? K.list[K.of(hit.part)] : out.v < .7 ? null : K.list.find(b => { const i = (p.blocks || []).findIndex(c => c.id === b[0]), s = (p.spots || [])[i]; return s && x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1; }); p.over = (hit, x, y) => (at(hit, x, y) || [])[1] || ''; p.pick = (hit, d) => { const b = at(hit, d.x, d.y); if(!b) return false; route.go(`${base}/region/${b[0]}`); }; }
  return p;
}
// one step out: the way in is taken back if it lies right before this, else the page itself is another step. Who has closed it with the slider stands on the first of the two ways then: the slider is gone
const leaveTo = a => { const S = history.state || {}; focus = $('#spread').contains(document.activeElement); S.from === a && !S.rose ? history.back() : route.go(a, { state: { rose: true } }); };
let focus = false; shell.on('shown', p => { if(!focus || p.way) return; focus = false; const b = $('#opts .opt'); if(b) b.focus({ preventScroll: true }); });
act.close = () => shell.now.close && shell.now.close();
// What the bar offers on the page of a system: its ways. The one that is open closes when it is pressed again. last: the way the reader has used last
let used = 'region'; export const last = id => waysOf(id).includes(used) ? used : waysOf(id)[0] || '';
export const ways = p => !p.sys ? [] : WAYS.filter(w => waysOf(p.sys).includes(w[0])).map(([w, text]) => ({ text, on: p.way === w, group: 'way', ...(p.way === w ? { act: () => p.close() } : { go: standing(p.sys, w) }) }));
// The way outwards takes a moment to find: it is looked for while the figure stands still, so the press is answered at once
const plans = new Map(); function far(id, w, z){ const k = [id, app.view.m.came, w.length, ...Object.values(z).map(Math.round)].join(); let a = plans.get(k); if(!a){ const small = Math.min((z.x1 - z.x0) / 2.2, (z.y1 - z.y0) / 2) < 400 * L.u; a = scatter(w, i => pieces[id](i, small), z, FAR_[id]); if(plans.size > 12) plans.clear(); plans.set(k, a); } return a; }
let soon = 0; shell.on('shown', p => { clearTimeout(soon); if(p.sys && !p.block && p.scene === 'body') soon = setTimeout(() => { const m = app.view && app.view.m; if(shell.now !== p || !m || m !== app.body) return; if(m.moving) return void(soon = setTimeout(() => shell.now === p && far1(p.sys), 900)); far1(p.sys); }, 900); });
const far1 = id => { waysOf(id).includes('far') && far(id, solid(seen()), ground(true)); if(waysOf(id).includes('region')) blocks(id, seen().filter(i => id !== 'organ' || app.view.m.alT[i] > .995), kindOf(id)); };
let came = 0; const FAR_ = { organ: { at: [M0[0], 1.15] }, nerve: { still: ['脊髓', '脑神经'] }, bone: { still: ['脊柱'] }, vessel: { still: ['主动脉'] } };
const eye = () => { const v = app.stage.place().v, y = v[11], a = v[10]; return { p: v.slice(0, 3), at: v.slice(3, 5), ppm: Math.exp(v[5]), look: v.slice(6, 9), dist: Math.exp(v[9]), dir: [Math.sin(y) * Math.sin(a), Math.cos(y), Math.sin(y) * Math.cos(a)] }; };
// where every block is at home (left, right, foot, head), and one part of each that says where it has gone
const boxes = new Map(); function blocks(id, all, K){ const m = app.view.m, k = [id, m.came, all.length].join(); let o = boxes.get(k); if(!o){ const B = {}, of = {}; trace(all, 60, (x, y, i) => { const n = K.list[K.of(i)][0], b = B[n] ||= [1e9, -1e9, 1e9, -1e9]; of[n] ??= i; if(x < b[0]) b[0] = x; if(x > b[1]) b[1] = x; if(y < b[2]) b[2] = y; if(y > b[3]) b[3] = y; }); boxes.size > 12 && boxes.clear(); boxes.set(k, o = { B: Object.fromEntries(K.list.filter(b => B[b[0]]).map(b => [b[0], B[b[0]]])), of }); } return o; }
