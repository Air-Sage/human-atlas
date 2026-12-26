// What stands at the right (on a phone: below): builders for its pieces, and the words of the pages that everybody needs. Every page gets one <div>; shell.js brings it in and out.
// A button says what it does in its data: data-go="address" (app.js calls route.go), data-act="name" (act[name](button)).
import { h, icon, pic, url, len, many, mb, volume, $ } from './dom.js';
import { ON, OFF } from './view.js';
import { db, FIRST, brk, count, ROUNDS, roundOf, roundFor, slug, bySlug, byName, below, into, span, upright, info, levelName, WHOLE, wholeOf, drawn, blocksOf } from './data.js';
import { app, shell, L } from './shell.js';
import { route } from './route.js';
import { shots } from './shots.js';

export const also = [];   // functions of other modules that give more for the first page, under the questions
export const act = {};   // name -> what a press does; every module adds its own
act.out = () => route.out();

// ---- pieces ------------------------------------------------------------------------------------------------------------------
export const shut = (say = '回到整个身体') => h('button', { id: 'shut', 'aria-label': say, title: say, data: { act: 'out' } }, icon('shut'));
export const h1 = (t, o = {}) => h('h1', { class: o.big && t.length < 12 ? 'big' : null, html: brk(t) });
export const la = (t, lang) => t && h('p', { class: 'la', lang: lang || null }, t);
export const lead = t => t && h('p', { class: 'lead', html: brk(t) });
export const body = t => t && h('p', { class: 'body', html: brk(t) });
export const note = t => t && h('p', { class: 'note', html: brk(t) });
// On a phone four lines at most stand over the button that leads on (on a short one two or three), whole sentences only, and the rest under it: else the button would lie in the soft edge over the bar
const inTwo = t => { const S = t.match(/[^。]+(?:。|$)/g) || [t], most = L.H < 700 ? 44 : 74; let a = S.shift(); while(S.length && a.length + S[0].length <= most) a += S.shift(); if(a.length > most && a.includes('；')){ const k = a.indexOf('；', 20); if(k > 0 && k < 60){ S.unshift(a.slice(k + 1)); a = a.slice(0, k) + '。'; } } return [a, S.join('')]; };
export const h2 = t => h('h2', null, t);
// buttons in a row: [text, { act | go, main }]; exactly one of them is ink
export const acts = (list, cls) => h('div', { class: 'acts' + (cls ? ' ' + cls : '') }, list.filter(Boolean).map(([t, o]) => h('button', { class: o.main ? 'main' : 'second', data: data(o) }, t)));
const data = o => { const d = {}; for(const k of ['go', 'act', 'id', 'side', 'ask']) if(o[k] !== undefined) d[k] = o[k]; return d; };
export const facts = rows => { const R = rows.filter(r => r && r[1]); return R.length > 0 && h('dl', null, R.map(([k, v]) => [h('dt', null, k), h('dd', { html: brk(v) })])); };
export const asks = list => h('div', { class: 'asks' }, list.map(q => h('button', { data: { act: 'ask', ask: q } }, q)));
// parts, layers or scenes with their round pictures, two in a row; an item: { zh, go, pic | face: list of parts, sub }
export const near = (list, one) => list.length > 0 && h('div', { class: 'near' + (one ? ' one' : '') }, list.map(x => h('button', { data: x.ask ? { act: 'ask', ask: x.ask } : { go: x.go } }, x.face ? face(x.face) : pic(x.pic, { letter: x.zh[0], or: x.or }), h('span', null, x.zh.replace(/([\u4e00-\u9fff])(\d+)(?=[\u4e00-\u9fff])/g, '$1\u00a0$2\u00a0'), x.sub && h('small', null, x.sub)))));
export const link = (t, o = {}) => h('button', { class: 'link' + (o.back ? '' : ' end'), data: data(o) }, o.back && icon('back'), t, !o.back && icon('next'));
export const seg = list => h('div', { class: 'seg', role: 'group' }, list.map(([t, o, on]) => h('button', { data: data(o), 'aria-pressed': String(!!on) }, t)));
// the portrait of single parts: the white disc stands at once, its picture comes when nothing moves (engine: portrait.js)
// until the engine has portraits, the picture of its layer stands for a part
export function face(list, dir){ const d = db.body, e = pic(!app.portrait && list.length ? 'l-' + d.layers[d.parts[list[0]].L].id : ''); app.portrait && app.portrait(list, dir, 96).then(u => { if(u) e.append(h('img', { src: u, alt: '' })); }, () => {}); return e; }
// a quiet row that stands as long as something is taken away or glass, with the way back beside it (what stands outside has a page of its own)
export function backRow(){
  const v = app.view, s = v && v.s; if(!s || !v.def) return null; const n = new Set([...s.cut].map(i => v.def.parts[i].c + (v.def.parts[i].s || ''))).size, soft = new Set([...s.soft].filter(i => !s.cut.has(i)).map(i => v.def.parts[i].c)).size, t = [n && `拿掉了 ${n} 件`, soft && `${soft} 件是透明的`, s.glass && '周围是透明的', s.solo && '只看它'].filter(Boolean).join('，');
  return t ? h('div', { class: 'back' }, h('span', null, t), v.can && h('button', { data: { act: 'undo' } }, '撤销'), h('button', { data: { act: 'restore' } }, n && !s.glass && !s.solo && !soft ? '全部放回' : '恢复')) : null;
}

const partItem = (c, side) => { const d = db.body, v = app.body, P = d.parts, all = v && v.byConcept ? v.byConcept[c] : [], solid = all.filter(i => d.layers[P[i].L].id !== 'attach'), half = solid.filter(i => !P[i].s || P[i].s === (side || 'r')), one = half.length ? half : solid; return { zh: d.concepts[c][1] || d.concepts[c][2], go: 'part/' + slug(c) + (side === 'l' && one.some(i => P[i].s) ? '/l' : ''), face: one }; };
const firsts = r => (r.first || []).map(n => n === '@heart' ? { zh: '心脏', go: 'part/heart', pic: 'o-heart' } : n[0] === '@' ? { zh: WHOLE[n.slice(1)].zh, go: 'part/' + n.slice(1), face: wholeOf(n.slice(1)) } : partItem(byName(n))).filter(x => x.zh);
const all19 = () => `全部 ${count.layers} 层`;
// Z-Anatomy names two models that must not be used for business. It does not say which piece comes from which model, so the whole kidney and the whole inner ear count as such
export const SOURCE = en => /^(Kidney|Renal pelvis|Intrarenal )/.test(en) ? '模型：Z-Anatomy，其中列有 lissiecowley 的肾模型，按 CC BY-NC 4.0，限非商业使用' : /^(Cochlea$|Vestibule and semicircular canals)/.test(en) ? '模型：Z-Anatomy，其中列有邓迪大学医学院的内耳模型，按 CC BY-NC-SA 4.0，限非商业使用' : '模型：Z-Anatomy（源自 BodyParts3D），CC BY-SA 4.0';

export const words = {
  // ---- first page, opening, faults ----------------------------------------------------------------------------------------
  home: () => h('div', null, backRow(), h('h1', { html: `人体，<wbr>拆成&nbsp;${many(count.parts)}&nbsp;件` }), h('div', { class: 'more' }, lead('点身上任何一块，看它是什么；再按住往外拖，它就离开身体。'), h('p', { class: 'body' }, `再往里还有 ${count.scenes} 个微观场景，一直看到分子。`), h2('可以这样问'), asks(FIRST), also.map(f => f()))),
  opening: bytes => h('div', null, h('h1', { html: `人体，<wbr>拆成&nbsp;${many(count.parts)}&nbsp;件` }), h('div', { class: 'more' }, lead('先来的是一具轻的身体，已经可以转、可以点。'), h('p', { class: 'body' }, h('span', { html: brk('颜色和细节一层一层跟上，') }), h('span', { data: { left: '' } }, `还差 ${mb(bytes)}`), '。'), h2('可以这样问'), asks(FIRST), also.map(f => f())), h('p', { class: 'la only-phone', data: { left: '' } }, `还差 ${mb(bytes)}`)),
  // kind: layer (o: { id, bytes, other }), start, webgl
  lost(kind, o = {}){
    if(kind === 'layer'){ const r = roundOf(o.id); return h('div', null, shut(), h1(`${r.zh}没有取到`), la(`${many(count.ofRound(r.id))} 件，${mb(o.bytes)}`), lead(`网络断了一下。其余${'一二三四五六'[ROUNDS.length - 2]}层都在，先看它们；网络一通，${r.zh}会自己再取一次。`), acts([['再试一次', { act: 'again', main: true }], o.other && [`先看${roundOf(o.other).zh}`, { go: 'layer/' + o.other }]])); }
    if(kind === 'start') return h('div', null, h1('身体还没有取到'), lead(o.off === false ? '网络可能断了，或者太慢。连上以后，这里会自己继续。' : '现在没有网络。连上以后，这里会自己继续。'), acts([['再试一次', { act: 'again', main: true }]]));
    return h('div', null, h1('这里画不出三维'), lead('浏览器没有打开 WebGL 2。更新浏览器，或者在设置里打开硬件加速，再回来。'), body('问答和文字不受影响，照样可以问。'), h2('可以这样问'), asks(FIRST));
  },

  // ---- a round layer: 1, 84, 85 --------------------------------------------------------------------------------------------
  // way, block, n: it stands open (open.js), 按部位 or 向四周, or one block of it alone with n pieces. The headline and the text stay, the small line says how it stands
  layer(id, { way, block, n: own } = {}){
    const r = roundOf(id), n = many(count.ofRound(id)) + ' 件', [b0, b1, b2, b3] = id === 'bone' ? count.bones() : [], bones = id === 'bone' ? L.ph ? `，其中骨 ${b0} 块` : `，其中骨 ${b0} 块，牙 ${b1} 颗，软骨 ${b2} 块，骨里的空腔 ${b3} 个` : '', F = firsts(r), x = r.next && roundOf(r.next), all = block && `回到${'〇一二三四五六'[blocksOf(id).length]}块`, line = block ? block + (own ? `，${own} 件` : '') : n + (way ? way === 'region' ? '，按部位分开' : '，向四周散开' : bones);
    return h('div', null, backRow(), h('h1', null, r.zh), L.ph ? h('button', { class: 'la', data: block ? { act: 'close' } : { go: 'layers' }, 'aria-label': `${line}，${all || all19()}` }, block ? `${block}，${all}` : line, icon(block ? 'back' : 'next')) : h('p', { class: 'la', html: brk(line) }), h('div', { class: 'more' }, all && link(all, { back: true, act: 'close' }), lead(r.text), F.length ? [h2('先看这几件'), near(F)] : x && [h2('揭开它，底下是'), near([{ zh: x.zh, go: 'layer/' + x.id, pic: 'r-' + x.id }])], link(all19(), { go: 'layers' })));
  },

  // ---- a part: 2, 3, 45, 70, 104, 105 ---------------------------------------------------------------------------------------
  // o: side ('l' 'r' 'b'), out: it stands outside, list: its parts, gone: how many were taken off to lay it bare, way: scenes below it, joint: { id, zh, own }
  part(s, o = {}){
    const d = db.body, c = bySlug(s), W = c < 0 ? WHOLE[s] : null, x = W ? [s, W.zh, W.en, W.la] : d.concepts[c], I = W || info(d, c) || {}, p = d.parts[o.list[0]], lay = d.layers[p.L].id, vein = lay === 'vein', S = W ? [db.byId.get(W.scene)].filter(Boolean) : below('body', c), zh = x[1] || x[2], v = app.view, away = o.list.every(i => v.s.cut.has(i));
    const vol = W ? 0 : drawn(o.list).reduce((a, i) => a + (d.parts[i].vol || 0), 0) / (o.side === 'b' ? 2 : 1), joint = o.joint, pair = o.pair, me = '#' + s, go = W ? S[0] : into(o.list);
    const how = [h2('换个看法'), seg([['只看它', { act: 'solo' }, v.s.solo], ['周围变透明', { act: 'glass' }, v.s.glass || o.clear], ['拿掉它', { act: 'gone' }, away]])], near6 = (o.near || []).map(q => partItem(q, o.side === 'l' ? 'l' : 'r')), G = W ? null : path(p);
    return h('div', null, backRow(), o.back && link(o.back[0], { back: true, go: o.back[1] }), shut(), h1(zh, { big: true }), locator(o.list), la(x[3] || x[2], x[3] ? 'la' : 'en'), lead(I.s),
      acts([[o.out || away ? '放回去' : '拉出来', { act: o.out || away ? 'home' : 'pull', main: true }], go && ['往里看', { go: go.id }], joint && [joint.own ? '看关节动' : '看它出力', { go: `joint/${joint.id}/${p.s || 'r'}` }]], 'first'),
      o.gone > 0 && !o.out && h('div', { class: 'back', style: { margin: '8px 0 -12px' } }, h('span', null, `为了露出它，拿开了 ${o.gone} 件`), h('button', { data: { act: 'cover' } }, '放回去')),
      o.clear && how, o.clear === 'deep' ? note(`它藏得很深，${o.behind ? '所以从背后看，' : ''}周围自动变透明。`) : o.clear === 'sole' ? note('它被骨头挡住，所以换到脚底来看，周围自动变透明。') : o.behind && behindNote(o.list),
      !away && !o.clear && note(o.out ? '拖回身体附近松手，它会自己归位。' : '也可以按住它，直接往外拖。'),
      facts([['作用', I.fn || I.a], ['位置', I.pos], ['形态', I.form], ['支配', I.n], ['血供', I.b], [vein ? '去向' : '来自', I.from], [vein ? '属支' : '分支', I.br], [vein ? '收集范围' : '供应范围', I.sup], ['节段', I.root], ['管哪些肌肉', I.motor], ['管哪里的感觉', I.sens], ['连接', I.conn], ['关节类型', I.jt], ['能做的运动', I.mv], ...(I.num || []), ['体积', vol > 0 && `约 ${vol >= 1 && vol < 10000 ? many(Math.round(vol)) + ' 毫升' : volume(vol)}`], ['说明', I.note]]),
      near6.length > 0 && [h2('挨着它的'), near(near6)], I.clin && [h2('生病或受伤时'), h('p', { class: 'body tight', html: brk(I.clin) }), h('p', { class: 'note' }, '只作科普，不能代替医生。')], I.fun && [h2('有意思的是'), h('p', { class: 'body tight', html: brk(I.fun) })],
      o.out && link('再拿出几件', { act: 'more' }), S.length > 0 && [h2('也可以往里看'), near(S.slice(0, 5).map(q => ({ zh: q.zh, go: q.id, pic: 'k-' + q.id, sub: `${levelName(q.level)}` })), true)],
      !o.clear && how,
      pair && [h2('哪一侧'), seg([['右', { act: 'side', side: 'r' }, o.side === 'r'], ['左', { act: 'side', side: 'l' }, o.side === 'l'], ['两侧', { act: 'side', side: 'b' }, o.side === 'b']])],
      (I.o || I.i) && [h2('连在哪里'), h('dl', { class: 'ends' }, I.o && [h('dt', null, '起点'), h('dd', { html: brk(I.o) })], I.i && [h('dt', { class: 'blue' }, '止点'), h('dd', { html: brk(I.i) })]), o.ends && seg([['在骨头上看', { act: 'bones' }, o.bones]])],
      joint && [h2(joint.own ? '看关节动' : '看它出力'), near([{ zh: joint.zh, go: `joint/${joint.id}/${p.s || 'r'}`, pic: 'j-' + joint.id }], true)], !W && kin(o.list[0], o.side === 'l' ? 'l' : 'r'), G && [h2('属于'), near([{ zh: G.zh, go: 'group/' + G.id, pic: 'r-' + roundFor(lay), sub: `${G.n} 件` }], true)],
      h('p', { class: 'note' }, SOURCE(x[2])));
  },

  // ---- several parts outside (44) -----------------------------------------------------------------------------------------
  outs(list, n, pieces){ return h('div', null, shut(), h1(`拿出来 ${pieces} 件`), la(`还在身上 ${many(count.parts - n)} 件`), acts([['全部放回', { act: 'homeall', main: true }]]), h2('一件一件放回'), h('div', { class: 'rows tree' }, list.map(q => h('div', null, h('button', { class: 'name', data: { go: q.go } }, face(q.face), h('b', null, q.zh)), h('button', { class: 'tiny', data: { act: 'homeone', id: q.id }, 'aria-label': `放回${q.zh}`, title: '放回' }, icon('undo'))))), note('按住身上任何一块往外拖，它就加进来。')); },
  // ---- a scene: 6, 32, 65, 66, 77 to 82, 90 to 93, 103 -------------------------------------------------------------------------
  scene(id, next){
    const s = db.byId.get(id), def = here(id), kids = db.index.scenes.filter(x => x.up.some(u => u[0] === id)).sort((a, b) => (b.id === next) - (a.id === next)), rest = kids.slice(1), wide = shell.now && shell.now.wide, films = app.films ? app.films(id) : [], things = def ? new Set(def.parts.map(p => p.c)).size : 0, S = def && def.source, src = S && S.text, [first, more] = L.ph && kids[0] ? inTwo(s.intro || (def && def.intro) || '') : [s.intro || (def && def.intro), ''];
    return h('div', null, backRow(), shut('退一步'), h1(s.zh), la(levelName(s.level) + (s.see ? `，画面约 ${shown(s)}${upright(s) ? '高' : '宽'}` : '')), lead(first), kids[0] && acts([[`再往里：${kids[0].zh.split('：')[0]}`, { go: kids[0].id, main: true }]], 'first'), body(more),
      rest.length > 0 && [h2('也可以往里看'), near((wide ? rest : rest.slice(0, 5)).map(x => ({ zh: x.zh, go: x.id, pic: 'k-' + x.id, sub: shown(x) })), true), !wide && rest.length > 5 && link(`全部 ${kids.length} 个`, { act: 'kids' })],
      films.length > 0 && [h2('会动的'), near(films.map(x => ({ zh: x.zh, go: x.go, ...(films.length > 1 ? { pic: `f-${id}-${x.id}`, or: 'k-' + id } : { pic: 'k-' + id }) })), films.some(x => x.zh.length > 9))], def && sheets(def, true), things > 0 && link(`这里有 ${things} 样东西`, { go: id + '/parts' }), things > 9 && link('考考我', { act: 'testme', id }),
      src && h('div', { class: 'srcn' }, note(src), h('button', { class: 'link', data: { act: 'src' }, 'aria-expanded': 'false' }, '资料', icon('next')), h('p', { class: 'note more' }, S.url && h('a', { href: S.url, target: '_blank', rel: 'noopener' }, S.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')), (S.lic || S.licence) && `${S.url ? '，' : ''}${S.lic || S.licence}`)));
  },
  wait(id, f){ const s = db.byId.get(id); return h('div', null, shut('不等了'), h1(s.zh), h('p', { class: 'la', data: { left: '' } }, `正在取，还差 ${mb((s.bytes || 0) * (1 - (f || 0)))}`), lead(s.intro), acts([['不等了', { act: 'out' }]], 'first')); },
  sceneLost(id, off){ const s = db.byId.get(id); return h('div', null, shut('回目录'), h1(s.zh), la('没有取到'), lead(`${off ? '网络断了一下' : '网络太慢，或者断了一下'}。身体和已经打开的场景都还在，可以先看它们。`), acts([['再试一次', { act: 'again', main: true }], ['回目录', { go: 'index/' + s.level }]], 'first')); },
  // ---- what is in a scene (28), one of its parts (29) ---------------------------------------------------------------------------
  sceneParts(id){ const s = db.byId.get(id), def = app.view.def, all = [...new Set(def.parts.map(p => p.c))]; return h('div', null, link(s.zh, { back: true, go: id }), shut('退一步'), h1(`这里有 ${all.length} 样东西`), h('div', { class: 'list' }, all.map(c => h('button', { data: { go: `${id}/part/${slug(c, def)}` } }, h('b', null, def.concepts[c][1] || def.concepts[c][2]), h('small', { html: brk((info(def, c) || {}).s || '') })))), sheets(def)); },
  scenePart(id, sl){
    const s = db.byId.get(id), def = app.view.def, c = bySlug(sl, def); if(c < 0) return words.sceneParts(id); const x = def.concepts[c], I = info(def, c) || {}, v = app.view, l = v.s.sel.filter(i => def.parts[i].c === c), away = l.length > 0 && l.every(i => v.s.cut.has(i)), n = def.parts.filter(p => p.c === c).length;
    return h('div', null, backRow(), link(s.zh, { back: true, go: id }), shut('退一步'), h1(x[1] || x[2]), x[1] && la(x[2], 'en'), lead(I.s), facts([['位置', I.pos], ['形态', I.form], ['作用', I.fn], ['起点', I.o], ['止点', I.i], ['支配', I.n], ['血供', I.b], ...(I.num || []), ['数量', n > 1 && `${n} 件`], ['说明', I.note]]),
      h2('换个看法'), seg([['只看它', { act: 'only3' }, v.s.solo], ['周围变透明', { act: 'glass3' }, v.s.glass], [away ? '放回去' : '拿掉它', { act: 'gone3' }, away]]), I.clin && [h2('生病或受伤时'), h('p', { class: 'body tight', html: brk(I.clin) }), h('p', { class: 'note' }, '只作科普，不能代替医生。')], I.fun && [h2('有意思的是'), h('p', { class: 'body tight', html: brk(I.fun) })], link(`这里的 ${new Set(def.parts.map(p => p.c)).size} 样东西`, { go: id + '/parts' }));
  },
};
// How deep the body is, every 4 cm from the floor up: the foremost and the hindmost point of its skin without the arms, in millimetres. What has its middle in the hindmost third lies at the back; whatever else is looked at from behind has something before it
const FORE = [146,79,11,-12,-9,-3,3,11,14,25,41,54,56,60,62,62,66,71,109,111,98,100,106,119,123,122,123,128,132,131,131,131,128,112,86,62,48,96,117,116,95,89,86], REAR = [-109,-107,-94,-91,-97,-104,-115,-118,-118,-112,-103,-87,-75,-87,-92,-97,-99,-102,-113,-134,-146,-148,-147,-133,-103,-96,-97,-102,-115,-127,-132,-134,-135,-136,-132,-122,-96,-70,-89,-125,-132,-127,-118];
export const rear = list => { const P = db.body.parts, lo = [1e9, 1e9], hi = [-1e9, -1e9]; for(const i of list) for(const k of [0, 1]){ const c = P[i].ce[k + 1], s = P[i].sz[k + 1] / 2; lo[k] = Math.min(lo[k], c - s); hi[k] = Math.max(hi[k], c + s); } const n = Math.min(FORE.length - 1, Math.max(0, Math.floor((lo[0] + hi[0]) / .08))), z = (lo[1] + hi[1]) * 500; return (z - REAR[n]) / (FORE[n] - REAR[n]) < 1 / 3; };
export const behindNote = list => note(rear(list) ? '它在身体背面，所以从背后看。' : '前面有别的器官挡着，所以从背后看。');
// Seen from near nobody knows any more which end of the body this is: a small figure beside the title shows it, as soon as less than 62 cm of the body is in the window
let whereJs = null; export function locator(list){ let o; try { o = app.view.body && shots.near(list); } catch{ return null; } if(!o || !(L.H / o.ppm < .62) || L.H < 500) return null; const e = h('div', { class: 'where' }); (whereJs ||= import('./where.js')).then(x => x.where(e, list), () => { whereJs = null; e.remove(); }); return e; }
const here = id => { const m = app.models.get(id); return m && m.def; };
// The layers of a scene, each with its eye. few: only those that lie aside when it opens (the front that was cut off, the changes of an illness); what is there for a film alone is not named
const FILM = /动画|播放|出现|走向|进来|进出|排出|更新中|一生|亮点|心电图/;
function sheets(def, few){ const st = app.view.def === def && app.view.s, L = def.layers.map((l, i) => [l, i]).filter(([l, i]) => !FILM.test(l.zh) && def.parts.some(p => p.L === i) && (!few || l.off)); return L.length > (few ? 0 : 1) && [h2(few ? '收着的图层' : '图层'), h('div', { class: 'rows sheets' }, L.map(([l, i]) => { const on = st ? st.layer[i] !== OFF : !l.off; return h('div', { class: on ? null : 'is-off' }, h('button', { class: 'name', data: { act: 'sheet', id: String(i) } }, h('b', null, l.zh)), h('button', { class: 'tiny', data: { act: 'sheet', id: String(i) }, 'aria-pressed': String(on), 'aria-label': (on ? '藏起' : '显示') + l.zh, title: on ? '藏起来' : '显示' }, icon(on ? 'eye' : 'closed'))); }))]; }
export const said = (t, o) => shell.tell(t, { ...o, here: true });
const one3 = (v, k) => { if(v.s[k]){ v.s[k] = null; v.apply(); } };   // one way to look at it at a time
const again = () => shell.words(shell.now.words()), nameHere = () => { const e = $('#text > :not(.gone) h1'); return e ? e.textContent : ''; };
Object.assign(act, {
  sheet(b){ const v = app.view, i = +b.dataset.id; v.layer(i, v.s.layer[i] === OFF ? ON : OFF); again(); }, kids(){ shell.now.wide = true; again(); }, src(b){ const e = b.closest('.srcn'); e.classList.add('open'); b.setAttribute('aria-expanded', 'true'); shell.measure(); },
  // the three ways to look at a part of a scene; the body has its own (hand.js)
  only3(){ const v = app.view, on = !!v.s.solo, n = nameHere(); v.only(on ? null : [...v.s.sel]); one3(v, 'glass'); again(); shell.tell(''); if(!on) said(`只看${n}`, { undo: () => act.undo() }); }, glass3(){ const v = app.view; v.glass(v.s.glass ? null : [...v.s.sel]); one3(v, 'solo'); again(); shell.tell(''); },
  gone3(){ const v = app.view, l = [...v.s.sel], n = nameHere(), was = l.length && l.every(i => v.s.cut.has(i)); if(!l.length) return; was ? v.back(l) : (v.gone(l), one3(v, 'solo'), one3(v, 'glass')); again(); said((was ? '已放回' : '已拿掉') + n, was ? {} : { undo: () => act.undo() }); },
});
// 只看它 and 周围变透明 last as long as the part is held; a part of a layer that lies aside is there while one looks at it
shell.on('show', p => { const v = app.view; if(!v || !v.s || v.body) return; const w = v.s.solo || v.s.glass; if(w && !(p.word === 'scene' && p.slug && v.def.parts.some((q, i) => w.has(i) && slug(q.c, v.def) === p.slug))){ v.s.solo = v.s.glass = null; v.apply(); } })
  .on('shown', p => { const v = app.view; if(!v || !v.s || v.body) return; const l = v.s.sel, hid = p.slug && l.length > 0 && l.every(i => v.m.alT[i] < .03 && !v.s.cut.has(i)); if(hid){ v.s.also = new Set(l); v.s.aside = true; v.apply(); } else if(v.s.aside && !l.some(i => v.s.also.has(i))){ v.s.aside = false; v.s.also = new Set(); v.apply(); } });
// how large what one sees is, to two figures: a scene says of itself what a ruler in it says
export const shown = s => s.see ? len(span(s)) : size(s.size);
export const size = v => v >= 1 ? `${+v.toFixed(1)} 米` : v >= .01 ? `${Math.round(v * 100)} 厘米` : v >= .001 ? `${Math.round(v * 1000)} 毫米` : v >= 1e-6 ? `${Math.round(v * 1e6)} 微米` : `${Math.round(v * 1e9)} 纳米`;
// all parts of a group of the body with everything below it
export function groupParts(n){ const d = db.body, m = groupParts.memo ||= new Map(); if(!m.has(n)){ const inside = g => { while(g >= 0){ if(g === n) return true; g = d.groups[g][1]; } return false; }, r = []; d.parts.forEach((p, i) => { if(p.G >= 0 && inside(p.G)) r.push(i); }); m.set(n, r); } return m.get(n); }
// the group a part is named after: the nearest one that is large enough to be a place in the body (下肢的肌肉, not the front of the thigh)
// what a vessel or nerve comes from and what leaves it: the parts it hangs on (pa of the data), of this side
let kids = null;
function kin(i, side){ const d = db.body, P = d.parts, me = P[i].c; if(!kids){ kids = new Map(); P.forEach((q, k) => { if(q.pa !== undefined) (kids.get(q.pa) || kids.set(q.pa, []).get(q.pa)).push(k); }); } const vein = d.layers[P[i].L].id === 'vein', item = l => [...new Set(l.map(k => P[k].c))].filter(c => c !== me).map(c => partItem(c, side)).filter(x => x.zh && x.face.length), up = item(P[i].pa === undefined ? [] : [P[i].pa]), of = item(kids.get(i) || []);
  return [up.length > 0 && [h2(vein ? '下一段' : '上一段'), near(up, true)], of.length > 0 && [h2(vein ? '汇入它的' : '从它分出的'), near(of.slice(0, 6)), of.length > 6 && note(`一共 ${of.length} 支，这里是前 6 支。`)]]; }
function path(p){ const d = db.body, G = d.groups; let g = p.G, best = -1; while(g >= 0){ const n = groupParts(g).length; if(n >= 8){ best = g; if(n >= 60) break; } g = G[g][1]; } return best < 0 ? null : { id: best, zh: G[best][2] || G[best][3], n: groupParts(best).length }; }
