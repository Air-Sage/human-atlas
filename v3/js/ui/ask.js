// A question and its answer. The finder runs beside the page (js/engine/finder.worker.js); ask.find(q) gives what it found. The question never stands in the address: it travels in the state of the history entry.
// ask.go(q) answers on the page, or does what was ordered (orders.js). A question that nothing fits can be handed to Claude (agent.js). Both files come when the finder is started for the first time.
import { h, icon, store, calm, coarse, many } from './dom.js';
import { db, cards, FIRST, ROUNDS, brk as brk0, count, slug, roundFor } from './data.js';
import { app, shell, L } from './shell.js';
import { route } from './route.js';
import { act, asks, h2, near, link, note, acts, facts, groupParts, locator } from './words.js';
import { hold, partsOf } from './hand.js';
import { shots, HOME, extent } from './shots.js';
import { way } from './way.js';
import { midline } from '../engine/midline.js';
import { groundOf } from '../engine/scene-loader.js';
import { net } from '../engine/loader.js';

// 考考我, 考考我骨头, 测一下我: said to a book that has a quiz it is an order, not a question
const EXAM = /^(?:请|来)?(?:考(?:考|一考|一下)?我|出题考我|测(?:试|验)?(?:一下)?我)/, FIELD = [[/骨|牙/, 'bone'], [/关节|韧带/, 'joint'], [/肌/, 'muscle'], [/内脏|器官/, 'organ'], [/血管|动脉|静脉/, 'vessel'], [/神经|脑/, 'nerve']];
const exam = q => { const t = q.replace(/[\s，,。！!？?]/g, ''), rest = t.replace(EXAM, ''), f = FIELD.find(x => x[0].test(rest)); if(rest === t || rest.length > 8 || rest.replace(/[吧呀啊嘛]$/, '') && !f || !act.round) return false; store.set('q-set', f ? f[1] : 'all'); act.round(); return true; };
export const TRY = [...FIRST, '手指发麻是哪条神经', '崴脚伤的是哪里', '膝盖下面那根筋叫什么', '吞咽时怎么不呛到', '胆汁从哪里来', '抬胳膊用哪些肌肉', '腰疼往腿上窜是怎么回事', '耳朵里最小的骨头', '打嗝是哪里在抽', '眼睛怎么看清远近', '麻筋在哪里', '说话靠哪里发声', '肌肉怎么缩短', '细胞的能量从哪来', '胰岛素怎么起作用', '脸歪了是哪条神经', '岔气疼的是哪里'];
const CARE = '情况急、拿不准，先打 120。', CALM = '身体不舒服，情况急先打 120，不急也别拖，去看医生。', HAN = /[\u3400-\u9fff]/, open = new Map(); let n = 0, helper = null, orders = null;
// answers that were given stay: going back to one must not ask again. The same words mean something else when another part was held (它多长)
const memo = new Map(), key = (q, c) => q + '\n' + (c || ''), keep = (q, c, r) => { if(memo.size > 60) memo.delete(memo.keys().next().value); r && r.type ? memo.set(key(q, c), tidy({ to: [], with: [], n: {}, ...r, q0: q })) : memo.delete(key(q, c)); return memo.get(key(q, c)); };
// whatever is wrong with the references of an answer: its words are still worth reading
const tidy = r => { try { return heart(called(named(r))); } catch(e){ console.error(e); return { ...r, to: [], with: [] }; } };
// what an answer does may be one deed or a list of them: the first one counts
const deedOf = r => String((r && (Array.isArray(r.do) ? r.do[0] : r.do)) || ''), apart = r => /^explode/.test(deedOf(r));
// Of the things an answer lights up only those keep the colour that the question names; where it names none (膝盖为什么疼), all of them do. The others stand there pale, with their names
export const meant = r => { const T = ((r && r.to) || []).filter(x => r.n[x]), q = r && r.q0 || '', N = T.filter(x => { const z = r.n[x].zh; return z && (r.n[x].kind !== 'scene' || r.n[T[0]].kind === 'scene') && q.includes(z) && !T.some(y => { const w = r.n[y].zh; return y !== x && w && w.length > z.length && w.includes(z) && q.includes(w); }); }); return N.length ? N : T; }, others = r => [...((r && r.to) || []), ...((r && r.with) || [])].filter(x => r.n[x] && !meant(r).includes(x));

// the data says 心 for the whole heart; alone it reads like a slip
const named = r => { for(const k in r.n) if(r.n[k].zh === '心') r.n[k] = { ...r.n[k], zh: '心脏' }; return r; };
// who asks with the very name of a thing (心脏内部) finds that thing, too, whatever the answer speaks of
const called = r => { const x = !/^(order|none)$/.test(r.type) && (r.names || []).find(h => r.n[h.ref] && r.n[h.ref].zh === r.q0); if(x && r.type === 'maybe' && r.to[0] === x.ref && !r.sign && !r.care) return { ...r, type: 'answer', by: 'name' }; return !x || !r.to || r.to.includes(x.ref) || (r.with || []).includes(x.ref) ? r : { ...r, with: [x.ref, ...(r.with || [])] }; };
// in a warning the organ that the text speaks of is shown first (the heart), not the nerve that carries the pain
function heart(r){ if(!r.sign || !(r.with || []).length) return r; const says = x => { const z = r.n[x] && r.n[x].zh; return z && r.a.includes(z); }, w = r.with.filter(says); return !w.length || r.to.some(says) ? r : { ...r, to: w, with: [...r.to, ...r.with.filter(x => !w.includes(x))] }; }

export const ask = {
  up: null, ready: false, idle: 0, get helper(){ return helper; },
  // the worker starts when the field is touched for the first time; where workers fail, the same code runs on the page. The very first question is ten times slower than any other, so one that nobody waits for goes ahead
  start(){
    if(!ask.up){ import('./orders.js').then(m => { orders = m; }, () => {}); if(globalThis.claude) import('./agent.js').then(m => m.agent.begin(() => { helper = m.agent; if(shell.now.word === 'ask') route.again(); shell.emit('helper'); }), () => {}); }
    return ask.up ||= new Promise(done => { const ok = f => { ask.ready = !!f; done(f); };
      const here = async () => { try { const { Finder } = await import('../engine/finder.js'), get = n => fetch('./data/' + n).then(r => { if(!r.ok) throw new Error(n); return r.json(); }), [scenes, A, near] = await Promise.all([get('scene-cards.json'), get('ask.json'), get('near.json').catch(() => null), cards()]); const F = new Finder({ body: db.body, cards: db.cards, index: db.index, scenes, ask: A, near }); ok(async (q, op = 'reply', how) => (await F.ready(op === 'reply' ? q : ''))[op](q, how)); } catch(e){ console.error(e); ask.up = null; ok(null); } };
      let w; try { w = new Worker(new URL('../engine/finder.worker.js', import.meta.url), { type: 'module' }); } catch(e){ return here(); }
      const late = setTimeout(() => { w.terminate(); here(); }, 25000), stop = () => { clearTimeout(late); w.terminate(); for(const f of open.values()) f(null); open.clear(); here(); }; w.onerror = stop;
      w.onmessage = e => { const d = e.data; if(d.ready){ clearTimeout(late); setTimeout(() => { if(!n) for(const q of ['心脏', 'b']) w.postMessage({ id: 0, q }); }); if(coarse() && Math.min(screen.width, screen.height) < 700){ ask.rest = () => { clearTimeout(ask.idle); ask.idle = setTimeout(() => { if(open.size) return ask.rest(); w.terminate(); ask.up = ask.rest = null; ask.ready = false; }, 180000); }; ask.rest(); } return ok((q, op, how) => new Promise(r => { const id = ++n; open.set(id, r); w.postMessage({ id, q, op, how }); })); } if(d.id === undefined) return stop(); const f = open.get(d.id); open.delete(d.id); f && f(d.r || null); };
    });
  },
  // op: reply (the answer), or dig, read, labels for Claude
  async find(q, op, c = ctx()){ const f = await ask.start(); if(ask.rest) ask.rest(); return f ? await f(q, op, op ? undefined : { ctx: c }) : null; },
  // the answer to a question, from memory if it was given before. A written answer of Claude takes the place of the finder's
  async reply(q, c = ctx()){ return memo.get(key(q, c)) || keep(q, c, await ask.find(q, undefined, c)); },
  known: (q, c = ctx()) => memo.get(key(q, c)), keep: (q, r, c = ctx()) => keep(q, c, r), ctx: () => ctx(),
  asked(){ try { return JSON.parse(store.get('asked') || '[]').slice(0, 5); } catch { return []; } }, note(q){ store.set('asked', JSON.stringify([q, ...ask.asked().filter(x => x !== q)].slice(0, 5))); }, forget(){ store.set('asked', null); },
  // an order that is certain is done at once; everything else has a page
  async go(q, r, was){ if(exam(q)) return ask.note(q); const c = ctx(), old = memo.get(key(q, c)); if(old && old.by === 'claude') r = old; else if(r) r = keep(q, c, r); else if(ask.ready) r = await ask.reply(q, c); if(sure(r) && await ask.order(r)) return; ask.note(q); return route.go('ask', { state: { ask: q, ctx: c, ...(was ? { was } : {}) } }); },
  async order(r){ orders ||= await import('./orders.js').catch(() => null); if(!orders) return false; await orders.run(r); return true; },
  parts,
};
const sure = r => !!r && r.type === 'order' && r.sure >= .75;
// what "it" means in "how long is it": the held part, else the first one of the answer that stands there, else the scene that is open
function ctx(){ const v = app.view, d = v && v.def, p = shell.now; if(p && p.word === 'ask' && p.reply && p.reply.to && p.reply.to[0]) return p.reply.to[0]; if(!d) return undefined; const s = v.s.sel; if(s.length){ const c = d.concepts[d.parts[s[0]].c][0]; return d.id === 'body' ? c : d.id + '#' + c; } return d.id === 'body' ? undefined : 'scene:' + d.id; }

// ---- which parts an answer means -------------------------------------------------------------------------------------------
const PAIRS = new Set(['digest', 'resp', 'urinary', 'genital', 'endocrine', 'sense', 'heart', 'cns', 'lymph']), sceneOf = r => { const x = r && r.n && r.to && r.to[0] && r.n[r.to[0]]; return x && x.s && db.byId.has(x.s) ? x.s : 'body'; };
const sideOf = r => { for(const t of [r.q0 || '', r.a || '']){ const l = /左|\bleft\b/i.test(t), x = /右|\bright\b/i.test(t); if(l !== x) return l ? 'l' : 'r'; } return ''; }, NEAR = .3;
// the group with this English name that has the most parts
function groupNamed(en){ const d = db.body, m = groupNamed.memo ||= new Map(); if(!m.size) d.groups.forEach((g, i) => { const k = g[3].toLowerCase(), o = m.get(k), n = groupParts(i).length - (d.layers[g[0]].id === 'attach' ? 1e6 : 0); if(!o || n > o[1]) m.set(k, [i, n]); }); return (m.get(en.toLowerCase()) || [-1])[0]; }
// The parts a reference means in the model that is open. Of limbs one side is enough, organs and whatever the answer says of both sides come whole. side: 'l' 'r' 'b' asked for by an order
export function parts(r, ref, side){
  const x = r.n[ref], m = app.body; if(!m || app.dead || !x || x.kind === 'scene') return []; if(x.s){ const v = app.view; return v.def && v.def.id === x.s ? v.lit(v.m.byConcept[x.c] || []) : []; }
  const P = m.def.parts, lay = i => m.def.layers[P[i].L].id; let l = x.kind === 'group' ? groupParts(x.g) : partsOf(x.c, 'b'); if(!l.length){ const g = groupNamed(ref); l = g >= 0 ? groupParts(g) : m.byConcept[x.c]; } if(!l.length) return l;
  const own = side || (r.at || {})[ref], told = sideOf(r), s = own || told || 'r'; if(!own && !told && l.length < 12 && m.bounds(l).radius < NEAR) return l;   // both calves stand in one picture, both hands do not
  if(s === 'b' || !own && (r.both || PAIRS.has(lay(l[0]))) || !l.some(i => P[i].s === 'l') || !l.some(i => P[i].s === 'r')) return l;
  const one = l.filter(i => !P[i].s || P[i].s === s || !own && (midline(m.def, i) || lay(i) === 'skin' && /两侧|两边|左右|双侧/.test(r.a || ''))); return !own && one.length > 11 && m.bounds(one).radius > .63 ? l : one;   // what runs through the whole body is not halved
}
const uniq = (r, refs) => [...new Set((refs || []).flatMap(x => parts(r, x)))];

// ---- the words ----------------------------------------------------------------------------------------------------------------
// names of the lit parts stand out in the text; of a long name also its beginning (腓肠肌 of 腓肠肌内侧头)
const brk = t => brk0(t).replace(/打(?:<wbr>)? (?:<wbr>)?(?=1\d\d)/g, '打&nbsp;');   // 打 120 stands on one line
function mark(t, names){ const at = []; for(const w of names) for(let k = w.length; k >= Math.min(w.length, 3); k--){ const i = t.indexOf(w.slice(0, k)); if(i < 0) continue; if(!at.some(([a, b]) => i < b && i + k > a)) at.push([i, i + k]); break; } at.sort((a, b) => a[0] - b[0]); let s = '', p = 0; for(const [a, b] of at){ s += piece(t.slice(p, a), p) + (a ? '<wbr>' : '') + `<em>${brk(t.slice(a, b))}</em>`; p = b; } return s + piece(t.slice(p), p); }
const piece = (t, k) => t && (k && !/^[，。；：、？！）”的]/.test(t) ? '<wbr>' : '') + brk(t);
// what the text says to dial becomes a button, in the order of the text; the first one is ink if it stands at the beginning
const DIAL = /(?<![\d.])(120|110|119|12356)(?![\d.])/g, dials = t => [...new Set([...t.matchAll(DIAL)].filter(m => /打|拨|热线|[Cc]all|、|或/.test(t.slice(Math.max(0, m.index - 9), m.index))).map(m => m[1]))];
const calls = (list, main) => list.length > 0 && h('div', { class: 'acts call' }, list.slice(0, 2).map((k, i) => h('a', { class: main && !i ? 'main' : 'second', href: 'tel:' + k }, icon('call'), '拨打 ' + k)));
// the address of a part of a scene, also of one that is not here yet
export const inside = x => { const m = app.models.get(x.s); return m ? slug(x.c, m.def) : (x.en || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'c' + x.c; };
// of two small things far apart (both stapes) one makes the picture: of the two nothing would be seen
const lone = l => { const P = db.body.parts, R = l.filter(i => P[i].s !== 'l'); return R.length && R.length < l.length && app.body.bounds(l).radius > 3 * app.body.bounds(R).radius ? R : l; };
// one row for a part, a group or a scene. In an English question the English name stands first
function item(r, ref, en){
  const x = r.n[ref], P = parts(r, ref), s = (r.at || {})[ref], sd = s && P.length && x.kind === 'part' ? { l: '左侧', r: '右侧' }[s] : '', S = x.s && db.byId.get(x.s), F = lone(P), base = x.kind === 'scene' ? { zh: x.zh, go: x.s, pic: 'k-' + x.s } : x.kind === 'group' ? { zh: x.zh, go: 'group/' + x.g, ...(P.length ? { face: P } : { pic: 'r-' + roundFor(x.lay) }) } : x.s ? { zh: x.zh, go: `${x.s}/part/${inside(x)}`, pic: 'k-' + x.s, sub: app.view && app.view.def && app.view.def.id === x.s ? '' : S && S.zh } : { zh: x.zh, go: 'part/' + slug(x.c) + (s === 'l' || !s && P.length && P.every(i => db.body.parts[i].s === 'l') ? '/l' : ''), ...(P.length ? { face: F } : { pic: 'r-' + roundFor(x.lay) }), sub: sd };
  if(app.dead) base.ask = x.zh;   // without a picture there is no page of the part: its name is asked, and the answer is its card
  return en && x.en ? { ...base, zh: x.en, sub: x.zh } : base;
}
const claudeRow = (q, r) => helper && helper.can && r.by !== 'claude' && h('button', { class: 'ask-claude', data: { act: 'claude' } }, h('span', { class: 'pic ic' }, icon('spark')), h('span', null, '让 Claude 在图谱里找', h('small', null, '约半分钟，用你自己的 Claude 额度')));
const list = (r, refs, en, max = 6) => { const all = [...new Set(refs)].filter(x => r.n[x]), few = all.length > max + 1 && !r.wide; return all.length > 0 && [near((few ? all.slice(0, max) : all).map(x => item(r, x, en)), en || all.some(x => r.n[x].kind === 'scene' || r.n[x].s)), few && link(`全部 ${all.length} 处`, { act: 'wide' })]; };
const say = (t, names) => h('h1', { class: 'say' + (t.length > 46 ? ' long' : ''), html: HAN.test(t) ? names ? mark(t, []) : brk(t) : null }, HAN.test(t) ? null : t), text = (t, names) => t && t.split('\n').filter(x => x.trim()).map(x => h('p', { class: 'body', html: mark(x.trim(), names) }));
const more = (r, q) => { const seen = new Set([q, r.as, r.full]); return (r.more || []).map(m => m.q).filter(t => t && !seen.has(t) && seen.add(t)).slice(0, 3); };

// whatever goes wrong while the page of an answer is put together, its text stands there; without a text the way to help
function reply(q, r, small){ try { return answer(q, r, small); } catch(e){ console.error(e); const a = r && (r.a || r.say); return a ? h('div', null, say(a.slice(0, a.search(/[。！？\n]/) + 1 || a.length)), text(a.slice(a.search(/[。！？\n]/) + 1 || a.length), []), note(CALM)) : none(); } }
const none = () => h('div', null, say('没有找到现成的回答。'), h('p', { class: 'body' }, '可能是网络断了一下，可以再试一次。'), acts([['再试一次', { act: 'reask', main: true }]]), note(CARE), h2('可以这样问'), asks(FIRST));
function answer(q, r, small){
  if(!r) return none();
  const en = !HAN.test(q), T = r.type, was = route.here().state.was, out = was && was !== q && link(was, { back: true, act: 'prev' });   // the way out is the cross in the field
  if(T === 'set') return set(r);
  if(T === 'order') return h('div', null, out, h('p', { class: 'la up' }, '你想做的可能是：'), say(r.say.replace(/。$/, '')), acts([['就这么做', { act: 'order', main: true }]]), h2('不是这个意思'), asks(FIRST));
  // nothing found, or a question this atlas does not answer. Whoever is in danger reads what to do and nothing else
  if(T === 'none' || T === 'no'){
    const a = T === 'none' && r.why !== 'part' ? '图谱里没有找到这个问题的答案。' : r.a, i = a.search(/[。！？\n]/) + 1, grave = /calm|urgent/.test(r.why), D = dials(a), rest = a.slice(i).trim(), also = r.also && r.n[r.also], M = grave || T === 'none' && !((r.more || [])[0] || {}).s >= .3 ? [] : more(r, q), hurt = T === 'none' && /120|医/.test(r.a || '') ? r.a.replace(/^图谱里没有找到这个问题的答案。/, '').trim() : '';
    return h('div', null, out, r.zh && h('p', { class: 'la up' }, '理解为：' + r.zh), r.care && !grave && [say(CARE), calls(['120'], true)], r.care && !grave ? h('p', { class: 'body lone' }, a.slice(0, i)) : say(a.slice(0, i)), !(r.care && !grave) && calls(D, grave), text(rest, []), hurt && text(hurt, []), T === 'none' && r.why !== 'part' && h('p', { class: 'body' }, '这里只懂身体。换个说法试试，或者从下面这些开始。'),
      also && [h2('人体里的'), near([item(r, r.also, en)], true)], T === 'none' && r.why !== 'part' && claudeRow(q, r), said(r), !grave && [h2(M.length ? '也许你想问' : '可以这样问'), asks(M.length ? M : FIRST)], T === 'none' && !hurt && !r.care && r.why !== 'part' && note(CALM));
  }
  const part = T === 'part', maybe = T === 'maybe' || part, a = part ? r.say : r.a || '', i = a.search(/[。！？\n]/) + 1 || a.length, one = a.slice(0, i).trim(), two = a.slice(i).trim(), names = [...r.to, ...r.with].map(x => r.n[x] && r.n[x].zh).filter(x => x && x.length > 1), [deed, what] = deedOf(r).split(':');
  const D = dials(a).filter((x, i, l) => !maybe || a.search(DIAL) < 60), at = D.length ? a.search(DIAL) : -1, soon = at >= 0 && at < Math.max(60, i), first = r.care && !D.length, ink = soon || first, wth = r.with.filter(x => !r.to.includes(x)), M = more(r, q), src = r.by === 'claude' ? 'Claude 翻过图谱后写的回答，可能有错；标出的部件来自图谱。' : r.sign || /120|急诊|医院|医生|药师/.test(a) ? '这是人工智能写的科普，不是诊断，没有经过医生审定，不能代替医生。不舒服请去看医生。' : r.by === 'card' || r.by === 'text' || part ? '摘自这个结构的资料卡。' : '';
  const go = deed === 'play' ? sceneOf(r) !== 'body' ? `${sceneOf(r)}/move/${what}` : /^(?:beat|breath|blood|nerve|meal)$/.test(what) ? 'move/' + what : `joint/${what}/${sideOf(r) || 'r'}` : deed === 'cut' ? cutAt(r, what) : '';
  const R = ROUNDS.find(x => x.zh === q), layer = R && { zh: R.zh, go: 'layer/' + R.id, pic: 'r-' + R.id, sub: `${many(count.ofRound(R.id))} 件` };   // 皮肤, 肌肉: the round layer is meant, too
  return h('div', null, out, first && [say(CARE), calls(['120'], true)],
    maybe && !part && h('p', { class: 'la up' }, '没有把握。你问的可能是：' + (r.as || r.full || (r.of && r.n[r.of] ? r.n[r.of].zh + (r.f ? '，' + r.f : '') : ''))), !maybe && (r.zh || r.full) && (r.zh || r.full) !== q && h('p', { class: 'la up' }, '理解为：' + (r.zh || r.full)), !maybe && !r.full && !r.zh && r.of && r.n[r.of] && r.by !== 'name' && r.n[r.of].zh !== q && h('p', { class: 'la up' }, r.by === 'text' ? `资料里关于${r.n[r.of].zh}有这样一句` : r.n[r.of].zh + (r.f ? '，' + r.f : '')), r.by === 'name' && h('p', { class: 'la up' }, r.n[r.to[0]].zh + (r.n[r.to[0]].en ? '，' + r.n[r.to[0]].en : '')),
    small && locator(small), first ? h('p', { class: 'body lone', html: mark(one, names) }) : say(one, names), soon && calls(D, true), part && r.card && r.card.length > 0 ? r.card[0].t ? facts(r.card.map(c => [c.t, c.a])) : text(r.card[0].a, names) : text(two, names), D.length > 0 && !soon && calls(D),
    go && acts([[deed === 'cut' ? '切开看' : '看它动起来', { go, main: !ink }]]), maybe && claudeRow(q, r),
    r.to.length > 0 && [h2('说的就是'), layer && near([layer]), list(r, r.to, en)], wth.length > 0 && [h2('和它有关的'), list(r, wth, en, 4)], M.length > 0 && [h2(maybe ? '也有人这样问' : '接着问'), asks(M)], maybe && said(r),
    note(src), maybe && !r.sign && !r.care && !D.length && note(CALM), !maybe && helper && helper.can && r.by !== 'claude' && !soon && link('不是我要的，让 Claude 找', { act: 'claude' }));
}
// parts that an order has gathered: looked at alone, laid beside the body, or taken apart
function set(r){ const P = db.body.parts, one = new Map(); for(const i of r.list) one.set(P[i].c + (P[i].s || ''), one.has(P[i].c + (P[i].s || '')) ? [...one.get(P[i].c + (P[i].s || '')), i] : [i]); const all = [...one.values()].sort((a, b) => app.body.bounds(b).radius - app.body.bounds(a).radius), n = all.length, few = n > 9 && !r.wide, C = db.body.concepts, twice = new Set(all.map(l => P[l[0]].c)).size < n;
  return h('div', null, h('h1', null, { only: '只看', take: '', show: '', apart: '' }[r.mode] + r.title + (r.mode === 'take' ? '拿出来了' : r.mode === 'apart' ? '拆开了' : '')), h('p', { class: 'la' }, `${n} 件` + (r.mode === 'only' ? '，别的都收起来了' : r.along ? '，连着上面的韧带和软骨' : '')), acts([[{ take: '放回去', only: '都放回来', apart: '合拢' }[r.mode] || '回到刚才看的', { act: 'out', main: true }], r.organ && r.mode !== 'apart' && ['拆开看', { go: 'apart/organ/' + r.organ }]], 'first'), n < 60 && h2('这里有'), n < 60 && near((few ? all.slice(0, 8) : all).map(l => { const p = P[l[0]]; return { zh: C[p.c][1] || C[p.c][2], go: 'part/' + slug(p.c) + (p.s === 'l' && twice ? '/l' : ''), face: l, sub: twice && p.s ? { l: '左侧', r: '右侧' }[p.s] : '' }; })), few && n < 60 && link(`全部 ${n} 件`, { act: 'wide' })); }
// sentences of the cards in which the words of the question stand
const said = r => { const S = (r.said || []).filter(x => r.n[x.ref] && x.v).slice(0, 3); return S.length > 0 && [h2('资料里提到过'), h('div', { class: 'list' }, S.map(x => h('button', { data: { go: item(r, x.ref).go } }, h('b', null, r.n[x.ref].zh), h('small', { html: brk(x.v) }))))]; };
const cutAt = (r, k) => { const l = uniq(r, r.to), c = l.length ? app.body.bounds(l).center : null, i = { axial: 1, sagittal: 0, coronal: 2 }[k]; return `cut/${k}` + (c && c[i] !== undefined ? '/' + Math.round(c[i] * 1000) : ''); };

// ---- the picture --------------------------------------------------------------------------------------------------------------
const room = () => L.ph ? { x0: 24, x1: L.W - 24, y0: 76, y1: L.cl - 30 } : { x0: L.left + 40, x1: L.right - 40, y0: L.low ? 24 : 90 * L.u, y1: L.H - (L.low ? 90 : 130 * L.u) };
const SKIN = i => ['skin', 'fascia'].includes(db.body.layers[db.body.parts[i].L].id);
function show(r, S, v, how){
  if(!v.body){ if(v.s.ex.k) v.explode('radial', 0); S.ground(groundOf(v.def.id)); const l = uniq(r, meant(r)); v.hold(l.length && l.length < v.m.N * .5 ? l : null); if(apart(r)) v.explode('radial', .6); return shots.scene(how); }
  let all = r.list || uniq(r, meant(r)); if(!all.length) all = uniq(r, r.to); if(!all.length){ v.round('muscle'); S.porcelain(); v.hold(null); return shots.home(null, how); }
  const deep = all.filter(i => !SKIN(i)); if(deep.length && deep.length < all.length) all = deep;   // a field of the skin would lie over the very part that was meant
  const lay = i => db.body.layers[db.body.parts[i].L].id, round = roundFor(lay(all[0]));
  // beside the body, as one piece
  if(r.mode === 'take'){ const D = v.m.drag; if(r.along) all = [...all, ...r.along]; for(const i of all) D.fill(0, i * 3, i * 3 + 3); v.m.targets(); const o = shots.pulled(all, hold(all, { round, solid: true }).dir || HOME); for(const i of all) D.set(o.d, i * 3); v.m.targets(); v.m.moving = true; return shots.go(o, how); }
  if(apart(r) || /^(only|apart)$/.test(r.mode)){ v.round(round); S.porcelain({ layer: round }); v.bare(all, []); v.hold(r.mode === 'only' ? null : all); v.s.solo = new Set(all); v.s.ctx = false; v.apply(); if(r.mode !== 'only') v.explode('radial', .6); const b = v.m.bounds(all); return b && shots.box(b, how, HOME, room(), 1.04); }
  // Too little colour to be found: of the first thing one side alone, as near as its own page shows it; a small body beside the words says where that is (returned, for the words)
  let w = hold(all, { round }), tiny = null; const E = extent(all, HOME, true), few = 1500 * Math.min(1, L.W * L.H / 1296000), seen = (l, w, o) => flat(l, w.dir || HOME) * o.ppm ** 2 * (w.off && w.off.seen || 1);
  if(!r.list && E[3] - E[2] <= .9 && seen(all, w, shots.near(all, w.dir)) < few){ const l = parts(r, meant(r)[0]), P = db.body.parts, s = l.some(i => P[i].s === 'r') ? 'r' : 'l', one = l.filter(i => !P[i].s || P[i].s === s); if(one.length){ tiny = all = one; w = hold(all, { round }); } }
  const on = new Set(all), also = uniq(r, others(r)).filter(i => !on.has(i) && !/^(skin|fascia|muscle|bursa)$/.test(lay(i)) && v.m.alT[i] < .1 && !v.s.cut.has(i) && !v.s.win.hide.has(i));   // what goes with it stands there too, in porcelain, unless it was taken away to lay the meant part bare
  if(also.length && !w.clear){ v.bare([...all, ...also], [...v.s.win.hide]); v.hold(all); }
  if(E[3] - E[2] > .9) return shots.home(w.dir, how); shots.part(all, how, w.dir); if(tiny){ const k = Math.min(1.8, Math.sqrt(few * 1.15 / Math.max(1, seen(all, w, shots.last)))); if(k > 1.05) shots.go({ ...shots.last, ppm: shots.last.ppm * k }, how); } return tiny;
}
// square metres that parts take in a picture taken from d: half of what their triangles cover, front and back
function flat(list, d){ const m = app.body, n = Math.hypot(...d); let a = 0; for(const i of list){ const g = m.partGeometry(i); if(!g || !g.index) continue; const X = g.pos, I = g.index, s = Math.max(1, Math.ceil(I.length / 9000)) * 3; let b = 0; for(let t = 0; t + 2 < I.length; t += s){ const p = I[t] * 3, q = I[t+1] * 3, r = I[t+2] * 3, ux = X[q] - X[p], uy = X[q+1] - X[p+1], uz = X[q+2] - X[p+2], vx = X[r] - X[p], vy = X[r+1] - X[p+1], vz = X[r+2] - X[p+2]; b += Math.abs((uy * vz - uz * vy) * d[0] + (uz * vx - ux * vz) * d[1] + (ux * vy - uy * vx) * d[2]); } a += b * s / 3; } return a / 4 / n; }
route.on('ask', (a, st) => { const q = st.ask, c = st.ctx, back = () => { const p = shell.now; return p && p.word === 'ask' && route.here().state.ask === q; }; if(!q){ setTimeout(() => import('./search.js').then(x => x.search.open())); return null; }
  const r = memo.get(key(q, c)), job = helper && helper.job && helper.job.q === q ? helper.job : null, had = memo.has(key(q, c)) || failed === key(q, c), sc = job ? 'body' : sceneOf(r), here = app.view && app.view.def ? app.view.def.id : 'body', ready = sc === 'body' || app.models.has(sc), scene = !had ? here : ready ? sc : here;
  // no word for eight seconds: the page says so and offers to try again; what comes later still takes its place
  if(!had && !asking.has(key(q, c))){ const K = key(q, c), late = setTimeout(() => { asking.delete(K); if(!memo.has(K)){ failed = K; if(back()) route.again(); } }, 7500); asking.add(K); ask.find(q, undefined, c).catch(e => (console.error(e), null)).then(x => { clearTimeout(late); asking.delete(K); x = keep(q, c, x); if(x) failed = failed === K ? '' : failed; else failed = K; if(!back()) return; if(!sure(x) || st.kept) return route.again(); let once = true; shell.on('shown', () => { if(once){ once = false; ask.order(x); } }); history.back(); }); }   // an order typed before the finder was there: the page of the question goes again, and it is done
  if(had && !ready && !app.dead) fetchScene(sc, () => back() && route.again());   // the answer stands there at once; the place it speaks of comes when it is here
  const safe = (f, d) => { try { return f(); } catch(e){ console.error(e); return d; } }, l = r && !job && scene === 'body' ? safe(() => r.list || uniq(r, meant(r)), []) : [], at = l.length ? roundFor(db.body.layers[db.body.parts[l.find(i => !SKIN(i)) ?? l[0]].L].id) : 'muscle';
  const page = { tool: scene === 'body' ? 'whole' : 'micro', lay: 'words', scene, column: scene === 'body' ? { kind: 'layers', at } : way.column(scene), up: '', key: 'ask ' + q, question: st.shown || q, reply: r, live: job ? '' : r ? String(r.say || r.a || '').slice(0, 90) : '', slider: r && safe(() => apart(r)) && scene === sc ? { a: '合拢', b: '拆开', v: 1, on: x => app.view.explode('radial', .6 * x) } : null,
    words: () => job ? helper.words(job) : had ? reply(q, r, page.small) : h('div', null, h('p', { class: 'la wait' }, '正在翻资料')),
    stage(S, v, how){ if(!had){ if(L.ph && scene === 'body') setTimeout(() => back() && !memo.has(key(q, c)) && failed !== key(q, c) && shots.home(null, 'move'), 200); return; } /* the figure makes room for the words while the finder comes */ if(!ready) return; let s = null; try { s = show(job || !r ? { to: [], with: [], n: {} } : r, S, v, how) || null; } catch(e){ console.error(e); if(v.body){ v.round('muscle'); S.porcelain(); v.hold(null); shots.home(null, how); } } if(scene === 'body' && Array.isArray(s) !== !!page.small){ page.small = Array.isArray(s) ? s : null; shell.words(page.words()); } }, points: () => safe(() => names(r, scene), null), leave(){ if(helper && helper.job && helper.job.q === q) helper.stop(); const v = app.view; if(!v || !v.s) return; if(r && r.mode === 'take'){ for(const i of [...r.list, ...r.along || []]) v.m.drag.fill(0, i * 3, i * 3 + 3); v.m.targets(); v.m.moving = true; app.stage.invalidate(); } if(v.s.ex.k) v.explode('radial', 0); if(!v.s.ctx || v.s.solo && r && (r.mode || r.do)){ v.s.ctx = true; v.s.solo = null; } } }; return page; });
// what was opened from an answer has the way back to it over its title, as from a stop of a tour
let title = ''; act.toask = () => history.back();
shell.on('show', (p => q => { if(p && p.word === 'ask' && q.word !== 'ask') title = p.reply && p.reply.type === 'set' ? p.reply.title : ''; p = q; })(null)).on('words', p => {
  if(!p || p.word === 'ask' || p.lay !== 'words' || (history.state || {}).from !== 'ask') return; const d = document.querySelector('#text > div:not(.gone)'), at = d && d.querySelector('.link:has(.ico:first-child), h1'); if(!at || d.querySelector('[data-act=toask]')) return; at.before(link(title ? '回到' + title : '回到答案', { back: true, act: 'toask' })); shell.measure();
});
// the first things that are meant have their names beside the picture, and quieter those that go with them. What is less than 40 px across gets a ring
function names(r, scene){ if(!r || scene !== 'body' || !r.to || !r.to.length || r.mode) return null; const m = app.body, seen = new Set(), P = [], own = meant(r).slice(0, 4), st = app.stage, ppm = st.eye.foc / st.camera.position.distanceTo(st.controls.target); for(const x of [...own, ...(L.ph ? [] : others(r).slice(0, 4))]){ const dim = !own.includes(x), l = parts(r, x).filter(i => m.alT[i] > .5), few = P.filter(p => p.dim).length; if(!l.length || seen.has(x) || (dim ? few > 1 || P.length > 3 || m.bounds(l).radius > .25 : P.length > 2)) continue; seen.add(x); const v = i => (m.def.parts[i].vol || 0) - (m.def.parts[i].s === 'l' ? 0 : 1e6), i = l.reduce((a, b) => v(b) > v(a) ? b : a), q = i * 3, t = r.n[x].zh, wide = Math.max(...m.bounds(l.filter(j => m.def.parts[j].s === m.def.parts[i].s)).size) * ppm, twin = !dim && P.find(p => p.text.slice(0, 3) === t.slice(0, 3) && t.length > 3); if(twin){ let k = 3; while(k < t.length && twin.text[k] === t[k]) k++; twin.text = t.slice(0, k); continue; } if(dim){ const s = st.project([m.ce[q], m.ce[q+1], m.ce[q+2]]), h = st.idValid && st.pick(s.x, s.y, 3); if(!h || !l.includes(h.part)) continue; }   /* what lies hidden behind the meant part would have its dot on that */ if(t.length < 7 || !dim && wide < 40) P.push({ text: t, at: [m.ce[q], m.ce[q+1], m.ce[q+2]], dim, ring: !dim && wide < 40 }); } return P.filter(p => p.ring || p.text.length < (L.ph ? 4 : 6)); }
let failed = ''; const asking = new Set(), coming = new Set();
function fetchScene(id, f){ if(coming.has(id)) return; coming.add(id); net.hold(); app.model(id).then(f, () => {}).finally(() => { coming.delete(id); net.free(); }); }

Object.assign(act, {
  ask(b){ const p = shell.now; ask.go(b.dataset.ask, null, p.word === 'ask' ? p.question : ''); }, prev(){ history.back(); }, reask(){ const s = route.here().state; failed = ''; memo.delete(key(s.ask, s.ctx)); ask.up = null; route.again(); },
  wide(){ const r = shell.now.reply; if(r) r.wide = true; shell.words(shell.now.words()); }, async order(){ const r = shell.now.reply; if(r) await ask.order(r); },
  claude(){ const s = route.here().state; if(helper && helper.can) helper.run(s.ask, memo.get(key(s.ask, s.ctx)), s.ctx || ''); }, unclaude(){ if(helper) helper.stop(); route.again(); },
});
