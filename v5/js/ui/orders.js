// What is typed as an order is done: 去掉皮肤, 从后面看, 把右肾拿出来看看, 把肋骨变透明看看心脏. The finder has read it (finder-order.js); r.orders holds one or several, in the order in which they are to be done.
// Every order leads to an address like any press does, all of them together are one step in the history, and one notice says what was done, with 撤销.
import { h, calm } from './dom.js';
import { db, ORGANS, ROUNDS, roundOf, roundFor, slug, standing } from './data.js';
import { ON, OFF, GHOST } from './view.js';
import { app, shell, L } from './shell.js';
import { route } from './route.js';
import { act, groupParts, said } from './words.js';
import { ask } from './ask.js';
import { hand, token } from './hand.js';
import { shots, VIEW, HOME } from './shots.js';
import { organParts, present } from './apart.js';
import { last as used } from './open.js';

const V = () => app.view, body = () => V() && V().body, layerOf = i => db.body.layers[db.body.parts[i].L].id, idx = id => db.body.layers.findIndex(l => l.id === id), round = () => { const v = V(); return body() && v.s.round || 'muscle'; };
let pushed = false, text = '', last = null, n = {};
// all steps of one order are one entry of the history
const page = async (address, state = {}) => { const o = { state, replace: pushed && address !== route.here().address }; const i = (history.state || {}).i; const r = await route.go(address, o); if((history.state || {}).i !== i) pushed = true; return r; };
const home = async () => { if(!body()) await page(''); return body(); };

// ---- which parts are meant: names, whole layers, regions of the body, one side; "it" is what is held ------------------------------
function meant(o, side = o.side){
  const v = V(), D = v.def, on = new Set(o.layers || []), W = o.where, R = new Set(); if(o.it) return shell.now.list ? [...shell.now.list] : [...v.s.sel];
  for(const x of o.refs || []){ const Q = ask.parts({ n, a: '', at: {}, to: [] }, x, side), one = o.side ? Q.filter(i => !D.parts[i].s || D.parts[i].s === o.side) : Q; for(const i of one.length ? one : Q) R.add(i); }
  if(v.body && (on.size || W)) D.parts.forEach((p, i) => { const l = D.layers[p.L].id; if(l === 'attach' || on.size && !on.has('*') && !on.has(l) || W && !W.includes((p.r || '').replace(/[LR]$/, '')) || o.side && p.s && p.s !== o.side) return; R.add(i); });
  const all = [...R], deep = v.body ? all.filter(i => !/^(skin|fascia)$/.test(layerOf(i))) : all; return deep.length && deep.length < all.length && !on.has('skin') ? deep : all;   // a field of the skin or its fat would lie over everything else that was meant
}
const one = P => P.length > 0 && P.every(i => db.body.parts[i].c === db.body.parts[P[0]].c), single = (o, P) => body() && one(P), group = o => { const R = o.refs || [], x = n[R[0]]; return x && x.kind === 'group' && !o.side && !(o.where || []).length && R.length === 1 ? x.g : -1; };
const part = P => 'part/' + token(P).replace('~', '/'), organ = P => { const s = new Set(P); let best = null, k = 0; for(const [id] of ORGANS){ const l = organParts(id), hit = l.filter(i => s.has(i)).length, f = hit / Math.max(l.length, P.length); if(f > k){ k = f; best = id; } } return k > .42 ? best : null; };
// where those parts are looked at: their own page, the page of their group, else a page made for them
async function to(P, o, mode = 'show', st = {}){
  if(!body()) return; if(/^(?:take|show)$/.test(mode) && organ(P) === 'heart') return page(mode === 'take' ? 'out/heart' : 'part/heart'); if(mode === 'show' && single(o, P)) return page(part(P), st); const g = group(o); if(mode === 'show' && g >= 0) return page('group/' + g, st);
  const q = '\u2060' + text + ' ' + mode; // bones that go take what holds them together with them: menisci and ligaments would hang in the air
  const S = new Set(P), D = db.body.parts, all = mode === 'take' && P.every(i => layerOf(i) === 'bone') ? new Set(P.map(i => D[i].r).filter(r => /^(?:arm|hand|leg|foot)/.test(r))) : new Set(); D.forEach((p, i) => { if(all.has(p.r) && !S.has(i) && layerOf(i) === 'bone') all.delete(p.r); }); const along = D.flatMap((p, i) => all.has(p.r) && layerOf(i) === 'ligament' ? [i] : []);   // of a limb that goes whole
  ask.keep(q, { type: 'set', mode, along: along.length ? along : null, list: P, title: name(o.say), organ: organ(P), to: [], with: [], n }, ''); return page('ask', { ask: q, ctx: '', shown: text });
}
const name = s => { const m = /^(?:只看|去看|去掉|显示|切开|放大看|把)(.+?)(?:取出来，放在身体旁边|拆开|变透明|放回去)?。$/.exec(s) || /看(.+)。$/.exec(s); return (m ? m[1] : s.replace(/。$/, '')).replace(/([左右])边的(大腿|小腿|腿|手臂|胳膊|上臂|前臂|手腕|手|脚踝|脚|肩膀|肩|膝盖|肘)上的/g, '$1$2的'); };

// ---- layers as a whole ----------------------------------------------------------------------------------------------------------
// what is seen now, layer by layer
const now = () => { const v = V(), M = {}; v.def.layers.forEach((l, i) => { if(l.id !== 'attach' && v.s.layer[i] !== OFF) M[l.id] = v.s.layer[i]; }); return M; };
const rank = l => ({ skin: 0, fascia: 1, muscle: 2 })[l] ?? 3, SAME = l => l !== 'sense' && l !== 'bursa';
// what lies outside the layers that are asked for goes, muscles become glass: else nothing of them would be seen
const outside = (ls, M) => { const r = Math.min(...ls.map(rank)), R = { ...M }; for(const l in R) if(rank(l) < r){ if(l === 'muscle') R[l] = GHOST; else delete R[l]; } return R; };
// a set of layers that is one of the round ones has its page; every other stands on the page with all nineteen, where each has its eye
async function layers(M, at){
  if(!await home()) return false; const v = V(), on = Object.keys(M), R = on.every(l => M[l] === ON) && ROUNDS.find(r => { const a = r.on.filter(SAME), b = on.filter(SAME); return a.length === b.length && a.every(l => M[l]); }); if(R) return page(R.id === 'muscle' ? '' : 'layer/' + R.id);
  v.keep(); if(at && at !== 'own') v.round(at); v.own(s => { if(M.bone) s.shell = null; v.def.layers.forEach((l, i) => { s.layer[i] = M[l.id] || OFF; }); s.also = new Set(); s.asked = new Set(on); }, true); v.s.free = true; return page('layers', { layer: v.s.round });
}

// ---- one order ----------------------------------------------------------------------------------------------------------------------
// an arm, a leg, the head or the trunk as a whole: a door of 按部位. Without a side it is the right one, as everywhere
// where 拆开 leads on the body: the system that is named, or the one on the page, in the way that is named, or the one used last; one part of the body as a block of it; a hand or a foot by itself. '': none of these
const opening = (o, Ls) => { const W = o.where || [], sys = shell.now.sys, R = (o.refs || []).map(r => n[r]), limb = R.length && R.every(x => x && x.kind === 'group' && / (?:upper|lower) limb$/.test(x.en)) ? / upper /.test(R[0].en) ? 'arm' : 'leg' : '', k = ['arm', 'leg', 'head', 'trunk', 'hand', 'foot'].find(w => W.includes(w)) || limb, way = { region: 'region', radial: 'far' }[o.by], id = Ls.length ? roundFor(Ls[0]) : R.length === 1 && limb ? roundFor(R[0].lay) : '';
  if(['resp', 'digest', 'urinary'].every(l => Ls.includes(l)) && !W.length && !o.side && o.by !== 'system') return standing('organ', way || used('organ'));   // the word 内脏 reads as all their layers and the spleen
  if(R.length && !k || o.by === 'system' || !W.length && Ls.length && Ls.every(l => l === 'genital')) return ''; if(/^(?:hand|foot)$/.test(k) && !id) return 'apart/organ/' + k;
  if(k && !/^(?:hand|foot)$/.test(k)){ const b = /^(?:arm|leg)$/.test(k) ? `${k}-${o.side === 'l' ? 'left' : 'right'}` : k, a = standing(id || present(b), 'region', b); return a.split('/').length > 3 ? a : ''; }
  return W.length || o.side ? '' : id ? standing(id, way || used(id)) : way ? standing(sys || present(), way) : sys ? standing(sys, used(sys)) : ''; };
const impossible = o => { shell.tell(`图上还做不了这一步：“${o.say.replace(/。$/, '')}”。`, { ms: 6000 }); return false; };
async function step(o){
  const x = n[(o.refs || [])[0]], whole = (o.layers || []).includes('*'), Ls = whole ? db.body.layers.map(q => q.id).filter(q => q !== 'attach' && q !== 'genital') : o.layers || [], all = Ls.length > 0 && !(o.where || []).length && !o.side && !(o.refs || []).length, does = /^(?:hide|show|only|side|ghost|solid|take|put|explode|peel)$/.test(o.act);
  if(app.dead && !/^(?:sources|contents|help|dark|light|body|up)$/.test(o.act)) return false;
  // into the scene the name belongs to; out of a scene when something of the body is meant
  if(x && x.s && !/^(?:play|go)$/.test(o.act)){ if(x.c === undefined || x.kind === 'scene') await page(x.s); else await page(`${x.s}/part/${slug(x.c, app.models.has(x.s) ? app.models.get(x.s).def : { concepts: { [x.c]: [0, 0, x.en] } })}`); if(!V().def || V().def.id !== x.s) return false; }
  else if(!body() && !o.it && (does && (Ls.length || (o.refs || []).length) || /^(?:cut|view|zoom)$/.test(o.act) && (o.refs || []).length || o.act === 'peel')){ if(!await home()) return false; }
  const v = V(), pairs = /^(?:hide|show|ghost|solid|only|put)$/.test(o.act) ? o.side || 'b' : o.side, P = all && !/^(?:take|put|view|zoom|cut)$/.test(o.act) ? [] : meant(o, pairs), some = P.length > 0, inside = !body(), dir = VIEW[o.dir];
  if(does && !all && !some && !(o.act === 'explode' || o.act === 'peel' || o.act === 'put' || o.act === 'solid')) return false;
  if(inside && some && does){ if(o.act === 'hide') v.gone(P); else if(o.act === 'only') v.only(P); else if(o.act === 'ghost' || o.act === 'solid'){ const Q = P.filter(i => v.s.soft.has(i) !== (o.act === 'ghost')); Q.length && v.soften(Q); } else if(o.act === 'put' || o.act === 'show') v.putBack(P); else if(o.act === 'take'){ v.hold(P); const a = [...HOME]; v.aside(P, a, [1, 0, 0]); shots.box(v.m.bounds(v.m.shown()), 'move'); } else return page(v.def.id + '/apart'); return shell.words(shell.now.words()); }
  switch(o.act){
    case 'hide': if(all){ const M = round() === 'skin' && !v.s.free ? { ...Object.fromEntries(roundOf('muscle').on.map(l => [l, ON])), skin: ON } : now(); if(Ls.every(l => !M[l] || v.shelled(idx(l)))){ o.none = `${name(o.say)}本来就收着。`; return; } for(const l of Ls) delete M[l]; if(!Object.keys(M).some(SAME)) return layers({ bone: ON, ligament: ON }); return layers(M, round() === 'skin' ? 'muscle' : undefined); }
      if(single(o, P)){ await page(part(P)); v.gone(P); shell.words(shell.now.words()); return; } if(!P.some(i => v.m.alT[i] > .03)) await page('layer/' + roundFor(layerOf(P[0]))); v.gone(P); return shell.words(shell.now.words());
    case 'show': if(!all){ v.s.cut.size && P.some(i => v.s.cut.has(i)) && v.putBack(P); return to(P, o); } if(whole){ v.allBack(); return layers(Object.fromEntries(Ls.map(l => [l, ON]))); } { const R = ROUNDS.find(r => Ls.every(l => r.of.includes(l)) && r.of.filter(l => l !== 'heart' && l !== 'ligament' && l !== 'sense').every(l => Ls.includes(l))); if(R && !v.s.free) return page(R.id === 'muscle' ? '' : 'layer/' + R.id); return layers({ ...outside(Ls, now()), ...Object.fromEntries(Ls.map(l => [l, ON])) }, Ls.some(l => rank(l) > 2) ? roundFor(Ls[0]) : undefined); }
    case 'only': case 'side': if(all){ if(whole) return page(''); const R = ROUNDS.find(r => Ls.every(l => r.of.includes(l)) && r.of.every(l => Ls.includes(l) || l === 'heart' || l === 'ligament' || l === 'sense' || l === 'cns')); if(R) return page(R.id === 'muscle' ? 'layer/muscle' : 'layer/' + R.id); return layers(Object.fromEntries(Ls.map(l => [l, ON])), roundFor(Ls[0])); }
      { const on = roundOf(round()).on, Q = o.side && whole ? P.filter(i => on.includes(layerOf(i))) : P; if(single(o, Q)){ await page(part(Q)); v.only(Q); return shell.words(shell.now.words()); } return to(Q, o, 'only'); }
    case 'ghost': case 'solid': { const G = o.act === 'ghost'; if(all || whole || !some){ if(!G){ if(v.s.soft.size) v.soften([...v.s.soft]); const M = now(); for(const l of Ls.length ? Ls : Object.keys(M)) if(M[l]) M[l] = ON; return layers(M); } const base = Ls.some(l => rank(l) > 2) && Ls.includes('bone') ? Object.fromEntries(roundOf('organ').on.map(l => [l, ON])) : now(), M = outside(Ls, base); if(Ls.includes('skin') && round() === 'skin') Object.assign(M, { muscle: ON, bone: ON, ligament: ON }); for(const l of Ls) M[l] = GHOST; return layers(M, Ls.includes('bone') ? 'organ' : round() === 'skin' ? 'muscle' : undefined); }
      const Q = P.filter(i => v.s.soft.has(i) !== G); o.more || await to(P, o); if(Q.length) v.soften(Q); return shell.words(shell.now.words()); }
    case 'take': { const Q = some ? P : meant({ ...o, side: '' }); if(!Q.length) return false; if(single(o, Q)) return hand.pull(Q); return to(Q, o, 'take'); }
    case 'put': if(some && P.some(i => v.s.cut.has(i))){ v.putBack(P); return route.again(); } v.allBack(); return /^(?:out|ask)$/.test(shell.now.word) ? page('') : route.again();
    case 'reset': if(shell.now.way && shell.now.shut && !/还原|恢复|复原|原样|重置|复位|重来/.test(text)){ o.act = 'up'; return shell.now.shut(); } v.reset(); return page('');
    case 'undo': for(let k = 0; k < Math.min(20, o.amount || 1); k++){ if(last && last.now === (history.state || {}).i + ' ' + route.here().address){ const b = last; last = null; back(b); } else if(v && v.s.undo.length) act.undo(); else history.back(); } return;
    case 'explode': { if(!inside){ const to = opening(o, whole ? [] : Ls); if(to) return page(to); } if(!some && !Ls.length){ return page(inside ? v.def.id + '/apart' : 'apart'); } const A = some ? P : meant({ ...o }), Q = A.filter(i => db.body.layers[db.body.parts[i].L].id !== 'genital'), g = organ(Q); if(!Q.length && A.length) return step({ ...o, act: 'only' }); return g ? page('apart/organ/' + g) : to(Q, o, 'apart'); }
    case 'peel': { if(Ls.length) return page(roundFor(Ls[0]) === 'muscle' ? 'layer/muscle' : 'layer/' + roundFor(Ls[0])); const i = ROUNDS.findIndex(r => r.id === round()), k = Math.min(ROUNDS.length - 1, i + (o.amount || 1)); o.done = i === ROUNDS.length - 1 ? '已经到骨头了，再往里就是微观场景' : `剥到${ROUNDS[k].zh}了`; return page(ROUNDS[k].id === 'muscle' ? 'layer/muscle' : 'layer/' + ROUNDS[k].id); }
    case 'cut': { if(o.plane === 'off'){ if(/^(?:cut|half)$/.test(shell.now.word) || shell.now.tool === 'cut') return route.out(); return; } const k = o.plane || 'axial'; if(inside) return page(`${v.def.id}/cut/${k}`); const c = some ? v.m.bounds(P).center : null, q = c && [c.x ?? c[0], c.y ?? c[1], c.z ?? c[2]][{ axial: 1, sagittal: 0, coronal: 2 }[k]]; return page(`cut/${k}` + (c ? '/' + Math.round(q * 1000) : '')); }
    case 'view': if(inside) return app.stage.view(dir); if(some && !(o.layers || []).length){ if(single(o, P)) return page(part(P), { dir }); await to(P, o); app.stage.view(dir); return; } if(shell.now.list && shell.now.word === 'part') return page(route.here().address, { dir }); { const R = Ls.length ? roundFor(Ls[0]) : round(); return o.dir === 'front' ? page(R === 'muscle' ? '' : 'layer/' + R) : page('view/' + o.dir, { layer: R }); }
    case 'zoom': { const k = 1.6 ** Math.min(3, o.amount || 1); if(some && !o.it) await to(P, o); if(o.dir === 'farther') return shots.nearer(null, null, 1 / k); if(!some || o.amount > 1 || o.it) setTimeout(() => shots.nearer(null, null, k), some && !o.it ? 700 : 0); return; }
    case 'turn': return spin(o.by !== 'off' && o.dir !== 'stop' && !/不再/.test(o.say));
    case 'play': return play(o, x);
    case 'stop': spin(false); if(app.section && app.section.on && !o.play) return route.out(); if(app.film && app.film.stop) app.film.stop(); { const m = v.m && v.m.motion; if(m && m.on) m.play(false); if(/^(?:move|joint)$/.test(shell.now.word)) shell.words(shell.now.words()); } return;
    case 'go': if(x && x.kind === 'scene') return page(x.s); if(x && x.s) return page(`${x.s}/part/${slug(x.c, app.models.has(x.s) ? app.models.get(x.s).def : { concepts: { [x.c]: [0, 0, x.en] } })}`); if(!await home()) return false; { const Q = meant(o); return Q.length ? to(Q, o) : false; }
    case 'up': return route.out(); case 'body': return page('');
    case 'tour': { const t = shell.now.word === 'tour' ? +route.here().args[1] || 1 : 0, id = route.here().args[0]; if(/^(?:next|previous|leave)$/.test(o.tour)){ if(!t) return page('index/tours'); return o.tour === 'leave' ? route.out() : route.go(`tour/${id}/${Math.max(1, t + (o.tour === 'next' ? 1 : -1))}`); } return page(!o.tour || o.tour === 'list' ? 'index/tours' : `tour/${o.tour}/1`); }
    case 'quiz': return page('quiz/1'); case 'sources': return page('index/sources'); case 'contents': return page('index/organ'); case 'help': return page('index/set');
    case 'names': if(!inside){ if((o.by !== 'off') === (shell.now.word === 'names')) return; return o.by === 'off' ? route.out() : page('names', { layer: roundFor(Ls[0] || roundOf(round()).of[0]) }); } if(app.labels && app.labels.on !== (o.by !== 'off')) act.names(); return;
    case 'colours': { const k = o.by || 'action'; if(some || !/^(?:natural|system|action|part)$/.test(k)) return false; return page(k === 'natural' ? '' : 'tint/' + k); }
    case 'photo': { if(o.by === 'mri') return false; const a = route.here(), in3 = a.word === 'cut', base = in3 ? a.address.replace(/\/(?:photo|ct)$/, '') : 'cut/axial'; if(o.by === 'off') return in3 ? page(base) : undefined; const [w, k = 'axial', mm] = base.split('/'); return page(`cut/${o.by === 'ct' ? 'axial' : k}/${o.by === 'ct' && k !== 'axial' || mm === undefined ? { axial: 1350, sagittal: 10, coronal: 20 }[o.by === 'ct' ? 'axial' : k] : mm}/${o.by === 'ct' ? 'ct' : 'photo'}`); }
    case 'dark': case 'light': o.was = document.documentElement.classList.contains('dark') ? 'dark' : 'light'; return app.theme(o.act);
    default: return false;   // compare: there is only one body
  }
}
// a movement: of the body, of a joint, of a scene
async function play(o, x){
  let k = o.play; if(o.it){ const b = document.querySelector('#text [data-go^="joint/"], #text [data-go*="/move/"]'); if(b) return page(b.dataset.go); if(/^(?:move|joint)$/.test(shell.now.word)) return act.pause(); return false; }
  if(x && x.s) return page(`${x.s}/move/${k}`); if(/^(?:beat|breath|blood|nerve|meal)$/.test(k)) return page('move/' + k); return page(`joint/${k}/${o.side || 'r'}`);
}
// 让它转起来: slowly round, until a hand touches the picture or the page changes
let spun = false; function spin(on){
  const st = app.stage; if(!on){ spun = false; st.stop('spin'); return; } if(calm()) return shots.turn(Math.PI / 2); spun = true; shots.mine = false; const c = st.camera.position, t = st.controls.target, a0 = Math.atan2(c.x - t.x, c.z - t.z), y = Math.max(-.6, Math.min(.6, (c.y - t.y) / c.distanceTo(t))), r = Math.sqrt(1 - y * y), t0 = performance.now();
  st.run('spin', 180000, () => { if(!spun) return; const a = a0 + (performance.now() - t0) / 1000 * .42; st.view([Math.sin(a) * r, y, Math.cos(a) * r], 0); }, () => { spun = false; });
}
document.getElementById('gl').addEventListener('pointerdown', () => spun && spin(false), true); shell.on('show', () => spun && spin(false));

// ---- what was done, in words, and the way back -------------------------------------------------------------------------------------
const QUIET = /^(?:go|tour|quiz|contents|sources|help|up|body|undo|play|explode)$/, PLAIN = /^(?:stop|turn|zoom)$/;   // the page they open says it itself; what is moved by a hand anyway needs no way back
const done = o => { const s = o.say.replace(/。$/, ''), X = name(o.say); return o.done || { hide: `已拿掉${X}`, show: `${X}出来了`, only: `只看${X}`, side: `只看${X}`, ghost: `${X}变透明了`, solid: s, take: `${X}拿出来了`, put: X.startsWith('取出来') ? '都放回去了' : `${X}放回去了`, reset: '全部还原了', explode: `${X}拆开了`, cut: o.plane === 'off' ? '切面合上了' : `${X}切开了`, zoom: o.dir === 'farther' ? '拉远了' : '放大了', view: s.replace(/看.*$/, '') + '了', turn: spun ? '慢慢转着' : '停下来了', stop: '停下来了', names: o.by === 'off' ? '名称收起来了' : '名称标出来了', colours: '换了配色', photo: o.by === 'off' ? '图片收起来了' : o.by === 'ct' ? '换成了 CT' : '换成了照片', dark: '换成深色了', light: '换成浅色了' }[o.act] || s; };
function snap(){ const v = V(), s = v && v.s; return { i: (history.state || {}).i || 0, address: route.here().address, state: { ...route.here().state }, id: v && v.def && v.def.id, s: s && { u: v.now(), free: s.free, round: s.round, n: s.undo.length } }; }
function back(b){
  const put = () => { const v = V(); if(!b.s || !v || !v.def || v.def.id !== b.id) return route.again(); v.restore(b.s.u); v.s.undo.length = Math.min(v.s.undo.length, b.s.n); v.s.free = b.s.free; route.again(); }, d = ((history.state || {}).i || 0) - b.i; if(b.was) app.theme(b.was);
  if(d > 0){ let once = true; shell.on('shown', () => { if(once){ once = false; put(); } }); history.go(-d); } else put();
}
export const orders = {
  async run(r){
    n = r.n || {}; text = r.q0 || ''; pushed = false; const b = snap(), did = []; let bad = null; r.orders = r.orders.map(o => ({ ...o }));
    r.orders.forEach((o, i) => { o.more = r.orders.slice(i + 1).some(q => /^(?:go|view|zoom)$/.test(q.act)); });
    for(const o of r.orders){ let ok; try { ok = await step(o); } catch(e){ console.error(e); ok = false; } if(ok === false){ bad = o; break; } if(o.was) b.was = o.was; did.push(o); }
    ask.note(text); if(bad){ impossible(bad); return; } const say = did.filter(o => !QUIET.test(o.act)); if(!say.length || did.some(o => o.act === 'undo')) return;
    if(shell.now.reply && shell.now.reply.type === 'set'){ shell.live(say.map(done).join('，')); last = { ...b, now: (history.state || {}).i + ' ' + route.here().address }; return; }   // that page says it in its headline, with the way back under it
    const none = say.length === 1 && say[0].none; if(none) return shell.tell(none); const t = say.map(done).join('，'); last = { ...b, now: (history.state || {}).i + ' ' + route.here().address }; shell.live(t); said(t, spun ? { act: () => spin(false), label: '停住' } : say.every(o => PLAIN.test(o.act)) ? {} : { undo: () => back(b) });
  },
};
export const run = r => orders.run(r);
