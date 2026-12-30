// 目录: ten chapters at the left, covers on the bare ground. Everything in it is listed and counted from the data: a scene that comes into scenes.json stands here, in its chapter, in 全部 and under its organ system, without a word of code.
import { $, h, icon, fill, store, calm } from './dom.js';
import { db, LEVELS, levelName, count, span } from './data.js';
import { app, shell, L } from './shell.js';
import { route } from './route.js';
import { shown, act, seg, h2 } from './words.js';
import { load, short } from './tours.js';
import { setup } from './quiz.js';
import { MOVES } from '../engine/body-motion.js';
import { JOINTS } from '../engine/joints.js';

const CH = [['organ', '器官'], ['tissue', '组织'], ['cell', '细胞'], ['organelle', '细胞器'], ['molecule', '分子'], ['tours', '导览'], ['ops', '手术', '', 'surgery'], ['moves', '会动的'], ['quiz', '测验'], ['sources', '资料来源'], ['set', '设置', 'set']];
// ---- organ systems: what a scene is about. A scene that is not named here belongs where the parts lie that lead into it, else to 细胞 ------------------------------
const SYS = Object.entries({ 心与血: 'heart artery vein-valve capillary blood clot heart-muscle cardiomyocyte red-cell platelet hemoglobin marrow iron', 呼吸: 'nose lung airway alveoli air-blood larynx cilium cftr', 消化: 'mouth tooth salivary gastric parietal villi villus enterocyte tongue colon liver liver-lobule hepatocyte islet beta-cell insulin', 脑与神经: 'brain cerebellum cortex neuron glia synapse myelin nerve brain-barrier gaba sodium-channel ach-receptor spine junction', 眼与耳: 'nose tongue eye retina photoreceptor rhodopsin ear cochlea hair-cell', 肌肉: 'muscle muscle-fibre sarcomere actomyosin thick-filament junction tendon tendon-fibre fascia ach-receptor', 骨与关节: 'knee hip shoulder ankle carpal-tunnel spine neck bone bone-remodel osteocyte cartilage collagen marrow', 皮肤: 'skin epidermis hair keratin', 泌尿: 'kidney kidney-cortex nephron glomerulus filter bladder aquaporin', 生育: 'female-body breast mammary uterus endometrium placenta prostate ovary testis sperm-egg embryo', 免疫与激素: 'lymph-node lymph-vessel spleen thymus immune antibody t-receptor thyroid adrenal pituitary hormone', 细胞: 'cell' }).map(([n, l]) => [n, new Set(l.split(' '))]);
const OF = { heart: 0, artery: 0, vein: 0, resp: 1, digest: 2, cns: 3, pns: 3, sense: 4, muscle: 5, fascia: 5, bone: 6, ligament: 6, bursa: 6, skin: 7, urinary: 8, genital: 9, lymph: 10, endocrine: 10 }, known = new Map();
export function systems(id, deep = 0){
  if(known.has(id)) return known.get(id); let r = SYS.filter(([, l]) => l.has(id)).map(x => x[0]); const s = db.byId.get(id);
  if(!r.length && s && deep < 5){ const got = new Set(); for(const [up, list] of s.up){ if(up !== 'body') for(const n of systems(up, deep + 1)) got.add(n); else if(Array.isArray(list) && db.body) for(const p of db.body.parts) for(let i = 0; i < list.length; i += 2) if(p.c >= list[i] && p.c < list[i] + list[i+1]){ const k = OF[db.body.layers[p.L].id]; k === undefined || got.add(SYS[k][0]); break; } } r = got.has('细胞') || !got.size ? ['细胞'] : [...got].slice(0, 3); }
  known.set(id, r); return r;
}

// ---- pieces -----------------------------------------------------------------------------------------------------------------------------------------------------
const NUM = '零一二三四五六七八九十', han = n => NUM[n] || String(n), blank = e => e.target.replaceWith(h('span', { class: 'pic ini' }, e.target.dataset.t));
// a browser starts a lazy picture inside a list that scrolls only when it is already in sight: here it is asked for two rows before
const soon = new IntersectionObserver(l => { for(const x of l) if(x.isIntersecting){ x.target.querySelector('img').loading = 'eager'; soon.unobserve(x.target); } }, { root: $('#index'), rootMargin: '480px 0px' });
const card = (go, p, t, s) => h('button', { class: 'card', data: { go } }, h('span', { class: 'cv' }, h('img', { src: `./pic/${p}.webp`, alt: '', loading: 'lazy', decoding: 'async', data: { t: t[0] }, onerror: blank })), h('b', null, t), s && h('small', { html: s.replace(/ /g, '&nbsp;').replace('，', '，<wbr>') }));
const head = (t, s, ...rest) => [h('button', { class: 'ix', id: 'shut', 'aria-label': '关上目录', title: '关上目录', data: { act: 'out' } }, icon('shut')), h('h1', null, t), s && h('p', { class: 'la' }, s), ...rest];
const KEYS = [['/', '问一句'], ['拖动', '转身体，或拖走一块'], ['滚轮', '走近；到底就往里看'], ['Shift 加点击', '多选几块'], ['[ 和 ]', '由表及里，退一层，进一层'], ['E', '拉出来，放回去'], ['X', '拿掉选中的'], ['I', '只看选中的'], ['G', '周围变透明'], ['F', '走到选中的跟前'], ['Z', '撤销'], ['R', '全部还原'], ['N', '名称'], ['空格', '动起来，停住'], ['← →', '导览的上一站和下一站'], ['Esc', '退一步']];
const choose = (k, list, now) => seg(list.map(([t, v]) => [t, { act: 'set', id: k, side: v }, now === v]));
const page = {
  scenes({ chapter: l, sys }){
    const S = db.index.scenes.filter(s => l === 'all' || s.level === l).sort((a, b) => span(b) - span(a)), have = SYS.map(x => x[0]).filter(n => S.some(s => systems(s.id).includes(n))), now = have.includes(sys) ? sys : '', at = 'index/' + l;
    return [...head(l === 'all' ? '微观场景' : levelName(l), l === 'all' ? `${S.length} 个，从大到小` : `${S.length} 个，共 ${count.scenes} 个微观场景`), have.length > 1 && h('div', { class: 'chips filt', role: 'group', 'aria-label': '按身体的系统挑' }, ['', ...have].map(n => h('button', { data: { go: n ? `${at}/${n}` : at }, 'aria-pressed': String(n === now) }, n || '全部'))),
      h('div', { class: 'grid' }, S.filter(s => !now || systems(s.id).includes(now)).map(s => card(s.id, 'k-' + s.id, s.zh, `${shown(s)}，${s.parts} 件`)))]; },
  async tours(){ const T = await load(); return [...head('导览', `${T.length} 条，跟着走，随时可以停`), h('div', { class: 'grid' }, T.map(t => card(`tour/${t.id}/1`, 't-' + t.id, t.zh, `${t.steps.length} 站，${short(t)}`)))]; },
  moves: () => [...head('会动的', `全身${han(MOVES.length)}种，关节${han(JOINTS.length)}个`), h2('全身'), h('div', { class: 'grid tall' }, MOVES.map(x => card('move/' + x.id, 'km-' + x.id, x.zh, x.sub))), h2('关节'), h('div', { class: 'grid jt' }, JOINTS.map(x => card('joint/' + x.id, 'kj-' + x.id, x.zh, x.sub)))],
  quiz: () => [...head('测验', '十题，每题三次机会'), h('div', { class: 'col2' }, setup(), h('img', { class: 'side', src: './pic/k-brain.webp', alt: '' }))],
  async sources(){ const { sources } = await import('./about.js'); return [...head('资料来源'), h('p', { class: 'lead' }, '形状尽量来自真实人体的扫描和测量。量不到的地方按教科书和论文里的尺寸制作，并在每个场景里注明。'), await sources()]; },
  set(){ const old = JSON.parse(store.get('asked') || '[]'); return [...head('设置'), h('div', { class: 'col2 sets' }, h('div', null, h2('颜色'), choose('theme', [['浅色', 'light'], ['深色', 'dark']], store.get('theme') === 'dark' ? 'dark' : 'light'), h2('动画'), choose('motion', [['照常', ''], ['少一点', 'less']], store.get('motion') || ''), h2('真人断面照片'), choose('photo', [['先问我', ''], ['直接显示', '1']], store.get('photo') || ''), old.length > 0 && [h2('问过的'), h('div', { class: 'asks' }, old.map(q => h('button', { data: { act: 'ask', ask: q } }, q))), h('button', { class: 'second', data: { act: 'forget' } }, '清除')]), h('div', { class: 'on-keys' }, h2('键盘'), h('dl', { class: 'keys' }, KEYS.map(([k, t]) => [h('dt', null, h('kbd', null, k)), h('dd', null, t)]))))]; },
};

// ---- drawing it: what has the focus keeps it, and whoever comes back from a scene finds the list where he left it -----------------------------------------------
let turn = 0, gone = false, drawn = '', left = null;
const token = e => e && e.dataset ? JSON.stringify({ ...e.dataset }) : '';
async function draw(p){
  const my = ++turn, e = $('#index'), kids = await (page[p.chapter] || page.scenes)(p); if(my !== turn) return; const at = p.address, same = drawn === p.chapter, f = document.activeElement, had = e.contains(f) && token(f), row = $('.filt', e), x = same && row ? row.scrollLeft : 0, y = left && left.at === at ? left.y : same && p.chapter === 'set' ? e.scrollTop : 0; left = null; drawn = p.chapter;
  fill(e, h('div', { class: same ? 'same' : null }, kids)); e.scrollTop = y; shell.emit('head', p); soon.disconnect(); for(const c of e.querySelectorAll('.card')) soon.observe(c); const r = $('.filt', e), b = r && $('[aria-pressed=true]', r); if(r){ r.scrollLeft = x; if(L.ph && b && (b.offsetLeft < r.scrollLeft + 24 || b.offsetLeft + b.offsetWidth > r.scrollLeft + r.clientWidth - 40)) r.scrollLeft = b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2; }
  if(had){ const k = [...e.querySelectorAll('button')].find(q => token(q) === had); k && k.focus({ preventScroll: true }); }
}
route.on('index', ([ch = 'organ', sys = '']) => {
  if(ch === 'ops') return 'surgery'; if(!CH.some(c => c[0] === ch) && ch !== 'all') return null;
  return { tool: '', lay: 'index', scene: null, column: { kind: 'chapters', at: ch, list: CH.map(([id, zh, ic, go]) => ({ id, zh, go: go || 'index/' + id, ...(ic ? { ic } : { pic: 'c-' + id, cover: true }) })) }, words: null, up: '', key: 'index', chapter: ch, sys, stage(){ draw(this); } };
});
// the covers stand on the bare ground: the figure goes and comes back
shell.on('show', p => { const on = p.lay === 'index', st = app.stage, e = $('#index'); if(!on && e.classList.contains('on')) left = { at: was, y: e.scrollTop }; if(on) was = p.address; e.classList.toggle('on', on); if(on && !(app.view && app.view.def)) draw(p); if(!on){ turn++; drawn = ''; } if(st && on !== gone){ gone = on; calm() ? st.fadeTo(on ? 0 : 1, 1) : st.fadeTo(on ? 0 : 1, on ? 160 : 300); } }); let was = '';
const redraw = () => shell.now.lay === 'index' && draw(shell.now);
Object.assign(act, { set(b){ const { id, side } = b.dataset; store.set(id, side || null); if(id === 'theme') app.theme(side); if(id === 'motion'){ document.documentElement.classList.toggle('calm', side === 'less'); if(side) shell.tell('动画会减到最少：页面直接换，不飞行'); } redraw(); }, forget(){ store.set('asked', '[]'); redraw(); }, redraw });
