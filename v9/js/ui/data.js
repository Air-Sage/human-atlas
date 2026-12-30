// Everything the page knows: the body, the index of the scenes below it, the info cards.
import { json } from '../engine/loader.js';
import { many } from './dom.js';
export const db = { body: null, index: null, byId: new Map(), cards: null };
// the three questions that stand on the first page
export const FIRST = ['小腿抽筋是哪块肌肉？', '心脏靠什么供血？', '脉搏摸的是哪条动脉？'];
export const LEVELS = [['body', '人体'], ['organ', '器官'], ['tissue', '组织'], ['cell', '细胞'], ['organelle', '细胞器'], ['molecule', '分子']];
export const levelName = l => (LEVELS.find(x => x[0] === l) || ['', ''])[1];
export async function loadIndex(){ db.index = await json('./data/scenes.json'); for(const s of db.index.scenes) db.byId.set(s.id, s); return db.index; }
export async function loadBody(){ return db.body = await json('./data/body.json'); }
// cards of the body, fetched once in the background; if they do not come (json has tried three times), whoever needs them after a few seconds asks again
let cardsP = null;
export function cards(){ return cardsP ||= json('./data/info.json').then(j => db.cards = j, () => { const none = db.cards = {}; cardsP = null; setTimeout(() => { if(db.cards === none) db.cards = null; }, 8000); return none; }); }

export const K = { key: 0, zh: 1, en: 2, la: 3, py: 4, al: 5, imp: 6 };
export const nameOf = (def, c) => { const x = def.concepts[c]; return x[1] || x[2]; };
export const SIDE = { l: '左侧', r: '右侧' };
export function info(def, c){ const k = def.concepts[c][0]; return def.id === 'body' ? (db.cards && db.cards[k]) || null : (def.info && def.info[k]) || null; }

// What everybody calls one thing and the data only know in pieces: the four chambers, the valves and the vessels that lie on it are the heart. It is held, pulled out and spoken of as a part
export const WHOLE = { heart: { zh: '心脏', la: 'Cor', en: 'Heart', layer: 'heart', with: /coronary (artery|sinus)|coronary$|cardiac vein|interventricular (artery|vein)|circumflex artery of heart|(vein|branch).* of (left |right )?(coronary|ventricle)/i, first: 'Septal papillary muscle of right ventricle', scene: 'heart', by: ['Superior lobe of right lung', 'Body of sternum', 'Liver'],
  s: '心脏是一台泵，推着血在全身转圈。', fn: '一缩一张，推着血在全身转圈：右边把血送进肺里换氧，左边把换好氧的血送往全身。', pos: '在胸腔中间偏左，胸骨体和第 2 到第 6 肋软骨后面，夹在两肺之间，坐在膈上。约三分之二在正中线左侧。', b: '左、右两条冠状动脉', num: [['大小', '和本人的拳头一样大，成年男性约 300 克']] },
  // skin: its first part is the whole surface, the others are pieces of the same body: they go where it goes, but of the two only the surface is drawn. Its words are those of the card
  liver: { zh: '肝', skin: true, scene: 'liver', parts: ['Liver', 'Posterior medial segment of liver (VIII)', 'Anterior medial segment of liver (V)', 'Posterior lateral segment of liver (VII)', 'Anterior lateral segment of liver (VI)', 'Posterior segment of liver (I)', 'Left medial segment of liver (IV)', 'Left posterior lateral segment of liver (II)', 'Left anterior lateral segment of liver (III)'] },
  lung: { zh: '肺', front: true, la: 'Pulmones', en: 'Lungs', scene: 'lung', parts: ['Middle lobe of right lung', 'Superior lobe of right lung', 'Inferior lobe of right lung', 'Superior lobe of left lung', 'Inferior lobe of left lung'], by: ['Trachea', 'Diaphragm', 'Body of sternum'],
    s: '左右各一个，吸进空气，给血液换气。', fn: '吸入的氧在肺泡里进入血液，血液里的二氧化碳排到空气中。', pos: '在胸腔两侧，把心脏夹在中间。上端叫肺尖，高出锁骨；底面坐在膈上。', form: '右肺分三叶，左肺分两叶，质地像海绵。左肺前缘凹进去一块，给心脏让位置。', num: [['肺泡', '两肺共有几亿个，全部摊平约有 130 平方米']] } };
// its parts; the first is one that nobody takes hold of alone, for what stands outside is known by its first part
export function wholeOf(id){ const W = WHOLE[id]; if(!W || !db.body) return []; if(W.list) return W.list; if(W.parts) return W.list = W.parts.flatMap(n => { const c = byName(n); return db.body.parts.flatMap((p, i) => p.c === c && db.body.layers[p.L].id !== 'attach' ? [i] : []); }); const d = db.body, L = d.parts.flatMap((p, i) => d.layers[p.L].id === W.layer || /^(artery|vein)$/.test(d.layers[p.L].id) && W.with.test(d.concepts[p.c][2]) ? [i] : []), first = L.find(i => d.concepts[d.parts[i].c][2] === W.first); return W.list = first === undefined ? L : [first, ...L.filter(i => i !== first)]; }
export const wholeId = list => list && list.length > 1 ? Object.keys(WHOLE).find(k => wholeOf(k)[0] === list[0] && list.length >= Math.min(9, wholeOf(k).length)) || '' : '';
// the whole a part belongs to, '' for most; what only lies on the heart is itself
export const wholeAt = i => { const m = wholeAt.memo ||= new Map(Object.keys(WHOLE).flatMap(k => wholeOf(k).filter(i => !WHOLE[k].layer || db.body.layers[db.body.parts[i].L].id === WHOLE[k].layer).map(i => [i, k]))); return m.get(i) || ''; };
// what of a list is drawn: of a surface and its pieces only the surface
export const drawn = list => { const k = wholeId(list); return k && WHOLE[k].skin ? list.slice(0, 1) : list; };

// scenes that open from a structure: most specific first within each level
export function below(sceneId, c){
  const key = sceneId + '|' + c, m = below.memo ||= new Map(); if(m.has(key)) return m.get(key);
  const r = []; for(const s of db.index.scenes) for(const [id, list] of s.up) if(id === sceneId && (list === '*' || (c !== null && c !== undefined && has(list, c)))) { r.push([s, list === '*' ? 1e6 : amount(list)]); break; }
  const lv = s => LEVELS.findIndex(l => l[0] === s.level); r.sort((a, b) => lv(a[0]) - lv(b[0]) || a[1] - b[1]); const out = r.map(x => x[0]); m.set(key, out); return out;
}
// what lies in the layer of the bones is not all bone: teeth, cartilage, and the hollows of the skull
const KIND = z => /牙$/.test(z) ? 1 : /软骨/.test(z) ? 2 : /窦$/.test(z) ? 3 : 0;
// The scene that 往里看 opens from a part, by its button, by the tool and by the wheel: for a bone what bone is made of and not the joint it has a share in, for a muscle, a vessel, a nerve its tissue, else the nearest below it
export function into(list){ const p = list && db.body.parts[list[0]]; if(!p) return null; const W = WHOLE[wholeId(list)]; if(W && W.scene) return db.byId.get(W.scene) || null; const S = below('body', p.c), lay = db.body.layers[p.L].id; return lay === 'bone' && !KIND(db.body.concepts[p.c][1]) && S.find(s => s.id === 'bone') || /^(muscle|artery|vein|pns|cns)$/.test(lay) && S.find(s => s.level === 'tissue') || S[0] || null; }
// the longer side of what one sees of a scene when it opens, in metres, and which one it is (measured: see in scenes.json)
export const span = s => s.see ? Math.max(...s.see) : s.size, upright = s => !!s.see && s.see[1] > s.see[0];
// lists are run-length coded: [start, count, start, count ...]
const has = (l, c) => { for(let i = 0; i < l.length; i += 2) if(c >= l[i] && c < l[i] + l[i+1]) return true; return false; };
const amount = l => { let n = 0; for(let i = 1; i < l.length; i += 2) n += l[i]; return n; };
export const expand = l => { const r = []; for(let i = 0; i < l.length; i += 2) for(let k = 0; k < l[i+1]; k++) r.push(l[i] + k); return r; };
// Every scene that has this scene as a parent, the best way on first: one scale further in, and shown by many parts of this scene rather than by one that the whole body shares.
// Where the numbers do not tell it, the table says which way a teacher would take
const BEST = { brain: 'cortex', 'female-body': 'uterus', knee: 'bone', breast: 'mammary', skin: 'epidermis', hair: 'keratin', artery: 'clot', 'tendon-fibre': 'collagen', 'beta-cell': 'insulin', nephron: 'glomerulus', capillary: 'red-cell', airway: 'cilium', blood: 'red-cell', 'red-cell': 'hemoglobin', cardiomyocyte: 'mitochondrion', mitochondrion: 'atp-synthase', nucleus: 'chromosome', chromosome: 'dna', sarcomere: 'actomyosin', synapse: 'gaba' };
export function children(id){
  const memo = children.memo ||= new Map(); if(memo.has(id)) return memo.get(id); const S = db.byId.get(id), lv = s => LEVELS.findIndex(l => l[0] === s.level), good = s => { if(s.id === BEST[id]) return 99; const u = s.up.find(u => u[0] === id)[1], d = lv(s) - (S ? lv(S) : 0); return (u === '*' ? -3 : (Array.isArray(u) ? amount(u) : 1) / Math.sqrt(s.up.length)) - 2.2 * Math.abs(d - 1) - (S && d <= 0 && s.size > S.size * .95 ? 40 : 0); };
  const r = db.index.scenes.filter(s => s.up.some(u => u[0] === id) || s.id === BEST[id]).map(s => [s, good(s)]).sort((a, b) => b[1] - a[1]).map(x => x[0]); memo.set(id, r); return r;
}
// one good way down from here: level -> scene
export function chain(sceneId, c){
  const out = {}, lv = l => LEVELS.findIndex(x => x[0] === l), seen = new Set([sceneId]);
  let front = c === null || c === undefined ? [] : below(sceneId, c); const queue = [...front];
  while(queue.length){ const s = queue.shift(); if(seen.has(s.id)) continue; seen.add(s.id); if(!out[s.level]) out[s.level] = s; if(out[s.level] === s) queue.push(...children(s.id).filter(x => lv(x.level) >= lv(s.level))); }
  return out;
}

// ---- the seven round layers of the column ---------------------------------------------------------------------------------
// of: what belongs to it (the number under its name); on: what the picture shows; shell: the body under the skin as a pale shell round it (never the skin itself: its hair would be a second outline); also: single parts out of other layers; less: parts that would hide all others, or hang there like a thread or a wedge without what they belong to (全部 19 层 has them all); first: 先看这几件; next: what lies under it
const SHELL = ['fascia', 'muscle', 'ligament', 'bone', 'sense'];
export const ROUNDS = [
  { id: 'skin', zh: '皮肤', of: ['skin'], on: ['skin', 'sense'], ways: ['region'], less: ['Hairs of head'], next: 'fascia', text: '包住全身的外层，成人约 1.5 到 2 平方米。从外到里是表皮、真皮和皮下脂肪。' },
  { id: 'fascia', zh: '筋膜', of: ['fascia'], on: ['fascia', 'muscle', 'ligament', 'bone', 'sense'], next: 'muscle', text: '裹着肌肉、血管和神经的结缔组织薄膜。浅层就在皮下，夹着脂肪；深层更结实，把肌肉分成一组组，让它们互相滑动。' },
  { id: 'muscle', zh: '肌肉', of: ['muscle'], on: ['muscle', 'ligament', 'bone', 'sense'], first: ['Rectus femoris muscle', 'Sternocostal head of pectoralis major muscle', 'Medial head of gastrocnemius', 'Long head of biceps brachii'], text: '能收缩的组织，分三种：骨骼肌听你指挥，拉着骨头动；心肌只在心脏，自己会跳；平滑肌在胃肠和血管壁里，自动工作。' },
  { id: 'vessel', zh: '血管', of: ['artery', 'vein', 'heart'], on: ['artery', 'vein', 'heart'], shell: SHELL, less: ['Deep artery of penis', 'Dorsal artery of penis', 'Superficial dorsal veins of penis', 'Deep dorsal vein of penis', 'Right testicular artery', 'Right testicular vein', 'Left testicular artery', 'Left testicular vein', 'Superficial external pudendal artery', 'Deep external pudendal artery', 'External pudendal veins'], first: ['@heart', 'Radial artery'], text: '分三种。动脉把血从心脏送出去，静脉把血送回心脏，毛细血管接在两者中间，又细又薄，氧和养分从这里交给组织。' },
  { id: 'nerve', zh: '神经', of: ['cns', 'pns', 'sense'], on: ['cns', 'pns', 'sense'], shell: SHELL, first: ['Sciatic nerve'], text: '脑和脊髓是中枢，负责处理信号；从它们伸到全身的神经是周围部分，把感觉送进来，把命令送出去。' },
  { id: 'organ', zh: '内脏', of: ['resp', 'digest', 'urinary', 'endocrine'], on: ['resp', 'digest', 'urinary', 'heart', 'endocrine'], also: ['Spleen', 'Thymus'], less: ['Greater omentum', 'Urethra'], shell: SHELL, first: ['@heart', 'Liver', 'Stomach', '@lung', 'Jejunum'], text: '胸腔里有心和肺，肚子里有肝、胃、小肠、大肠和膀胱。' },
  { id: 'bone', zh: '骨骼', of: ['bone', 'ligament'], on: ['bone', 'ligament'], first: ['Femur', 'Hip bone', 'Humerus', 'Body of sternum'], text: '活的硬组织：胶原给它韧性，钙盐给它硬度。外壳密实，里面像海绵，空隙里是骨髓。它撑起身体、护住内脏，还存钙、造血。' },
];
// The reader's own choice, made in 全部 19 层 or by an order typed into the field (view.own): it behaves like a round layer of its own, so a part that is held or a list that is opened does not
// throw it away. A round layer pressed ends it. on: which layers it shows, half: which as glass; layer, shell, also, less, thin, asked, strip: the state of the view; from: the round layer it was made of
export const OWN = { id: 'own', zh: '自选', of: [], on: null, half: [], from: 'muscle' };
export const roundOf = id => id === 'own' ? OWN.on && OWN : ROUNDS.find(r => r.id === id);
// The two ways in which a system opens where it stands (拆开, open.js): region 按部位, far 向四周. One that looks well in a single way says so with ways. BLOCKS: what 按部位 makes of it, six blocks of the
// whole body, and of the organs, which all lie in the trunk, the hollows they lie in: [address, name]
const BLOCKS = [['head', '头和颈'], ['trunk', '躯干'], ['arm-right', '右上肢'], ['arm-left', '左上肢'], ['leg-right', '右下肢'], ['leg-left', '左下肢']], CAVES = [['neck', '头颈'], ['chest', '胸腔'], ['belly', '上腹'], ['bowel', '肠'], ['urinary', '泌尿']];
export const WAYS = [['region', '按部位'], ['far', '向四周']], waysOf = id => (roundOf(id) || {}).ways || ['region', 'far'], blocksOf = id => id === 'organ' ? CAVES : BLOCKS;
// the address of a system, closed, or open in the way (and at the block) that is asked for; what it has not got falls away
export const standing = (id, way, block) => { const W = waysOf(id), w = !way ? '' : W.includes(way) ? way : W[0] || ''; return 'layer/' + id + (w ? '/' + w + (w === 'region' && blocksOf(id).some(b => b[0] === block) ? '/' + block : '') : ''); };
// 由表及里: what goes at every step from the skin to the bones. The seven stations carry the names of the seven round layers
export const PEEL = [['skin'], ['fascia'], ['muscle', 'bursa'], ['artery', 'vein', 'lymph'], ['pns', 'sense'], ['resp', 'digest', 'urinary', 'endocrine', 'heart', 'cns', 'genital'], ['bone', 'ligament']];
// the round layer in which a layer of the body is looked at. What belongs to none stands where it lies: sheaths and attachments with the muscles, lymph with the vessels, the reproductive organs with the organs
export const roundFor = layer => (ROUNDS.find(r => r.of.includes(layer)) || roundOf({ bursa: 'muscle', attach: 'muscle', lymph: 'vessel', genital: 'organ' }[layer]) || ROUNDS[2]).id;
// the eight things that can be taken apart on their own (拆开, 一个器官); the word in the address, the group in the body, a sentence for the page of the group
export const ORGANS = [['heart', '心脏'], ['brain', '脑', '上面是左右两个大脑半球，后下方是小脑，脑干往下连着脊髓。'], ['skull', '颅骨', '这些骨头拼成一个壳，护住脑，也撑起脸。只有下颌骨能动，其余的靠弯弯曲曲的骨缝咬在一起。'], ['hand', '手'], ['foot', '足', '跗骨、跖骨和趾骨拼成足弓，站着时像弹簧一样托住身体。'], ['spine', '脊柱', '一节一节的椎骨叠成柱子，撑起身体，中间的管子里走着脊髓。'], ['liver', '肝'], ['kidney', '肾']];

// ---- numbers: every one that the page shows is counted here from the files --------------------------------------------------
export const count = {
  /* what can be taken off: the fields where muscles are attached (layer attach) lie on the bones and are no parts of their own */ get parts(){ return db.body.parts.length - count.ofLayer('attach'); }, get layers(){ return db.body.layers.length; }, get groups(){ return db.body.groups.length; }, get scenes(){ return db.index.scenes.length; },
  ofLayer(id){ const k = db.body.layers.findIndex(l => l.id === id); return per()[k] || 0; },
  // bones, teeth, cartilages, hollows
  bones(){ const n = [0, 0, 0, 0], k = db.body.layers.findIndex(l => l.id === 'bone'); for(const p of db.body.parts) if(p.L === k) n[KIND(db.body.concepts[p.c][1])]++; return n; }, ofRound(id){ return roundOf(id).of.reduce((s, l) => s + count.ofLayer(l), 0); }, of(level){ return db.index.scenes.filter(s => s.level === level).length; },
};
// a left one and a right one
export const both = list => { const P = db.body.parts; return list.some(i => P[i].s === 'l') && list.some(i => P[i].s === 'r'); };
// ---- layer, groups, parts ------------------------------------------------------------------------------------------------------
// The groups of the body as a tree. One that holds nothing but one other group says nothing new: it is passed over on the way down and on the way up
let T = null; const trees = () => { if(T) return T; const { groups: G, parts: P } = db.body, own = G.map(() => []), all = G.map(() => []), kids = G.map(() => []); P.forEach((p, i) => { if(p.G >= 0) own[p.G].push(i); for(let g = p.G; g >= 0; g = G[g][1]) all[g].push(i); }); const high = n => all[n].reduce((s, i) => s + P[i].ce[1], 0) / all[n].length; G.forEach((g, i) => { if(g[1] >= 0 && all[i].length) kids[g[1]].push(i); }); for(const k of kids) k.sort((a, b) => high(b) - high(a)); return T = { own, all, kids, roots: db.body.layers.map((l, k) => G.map((g, i) => i).filter(i => G[i][0] === k && G[i][1] < 0 && all[i].length)) }; };
const thinG = n => !trees().own[n].length && trees().kids[n].length === 1, deep = n => { while(thinG(n)) n = trees().kids[n][0]; return n; };
export const tree = {
  all: n => trees().all[n] || [], name: n => { const G = db.body.groups, z = G[n][2] || G[n][3]; return z.length > 1 || !thinG(n) ? db.body.layers[G[n][0]].id === 'bursa' ? z.replace('的肌肉', '') : z : tree.name(trees().kids[n][0]); },   // 颅 holds 颅骨 and nothing else
  // what stands directly below a group: { groups: [n], parts: [i] }, from the head down
  under: n => { const d = deep(n); return { groups: trees().kids[d], parts: trees().own[d] }; },
  layer: k => { const R = trees().roots[k].map(tree.under); return { groups: R.flatMap(r => r.groups), parts: R.flatMap(r => r.parts) }; },
  // the next group around it that says something, -1: the layer itself
  up: n => { const G = db.body.groups; const out = u => { while(u >= 0 && G[u][1] >= 0 && thinG(G[u][1])) u = G[u][1]; return u; }, u = out(G[out(n)][1]); return u >= 0 && G[u][1] >= 0 ? u : -1; },
  root: n => db.body.groups[n][1] < 0,
  // the same name stands in more than one layer (下肢的肌肉: the muscles, and their sheaths)
  twice: n => { const G = db.body.groups; return G.some((g, i) => i !== n && g[2] === G[n][2] && g[0] !== G[n][0] && trees().all[i].length); },
};
// where a vessel, a nerve or an airway comes from (the nearest first) and what goes off from it, as parts; the same side is kept by the data
export function kin(i){ const P = db.body.parts, up = [], seen = new Set([i]); for(let q = P[i].pa; q !== undefined && q >= 0 && !seen.has(q); q = P[q].pa){ up.push(q); seen.add(q); } kin.memo ||= P.reduce((m, p, k) => { if(p.pa >= 0) (m.get(p.pa) || m.set(p.pa, []).get(p.pa)).push(k); return m; }, new Map()); return { up, down: kin.memo.get(i) || [] }; }
const per = () => { if(!per.memo){ per.memo = db.body.layers.map(() => 0); for(const p of db.body.parts) per.memo[p.L]++; } return per.memo; };

// ---- addresses of concepts ----------------------------------------------------------------------------------------------------
const slugs = new Map(), key = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// both ways: two things of one English name (α- and β-tubulin) get two addresses, the second ends in -2
const pairs = def => { let m = slugs.get(def); if(!m){ m = { to: new Map(), from: [] }; slugs.set(def, m); def.concepts.forEach((c, i) => { const w = key(c[2] || c[0]) || 'c' + i; let k = w, n = 1; while(m.to.has(k)) k = w + '-' + ++n; m.to.set(k, i); m.from[i] = k; }); } return m; };
export const slug = (c, def = db.body) => pairs(def).from[c];
export const bySlug = (s, def = db.body) => pairs(def).to.get(s) ?? -1;
export const byName = (en, def = db.body) => bySlug(key(en), def);

// ---- lines of Chinese ------------------------------------------------------------------------------------------------------------
// Lines break between words, never inside a term: the names of the atlas come first, then these, then the dictionary of the browser (where it has none: only after a mark)
const TERM = '腓肠肌 喘不上气 后背 腰椎 胸椎 颈椎 授权 清清楚楚 左胳膊 出冷汗 急救 压着疼 撕裂一样疼 心梗 主动脉 裂开 左臂 下巴 医生 网络 场景 结构 前后切 左右切 真人断面照片 每个细胞 小腿肚 脚后跟 膀胱 输尿管 红细胞 白细胞 血小板 神经元 肌肉 骨头 骨骼 器官 细胞 组织 分子 身体 皮肤 关节 大腿 小腿 心脏 大脑 肌球蛋白 肌动蛋白 抬大腿 股中间肌 横小管 肌质网 肌原纤维 电信号 三个头 孕晚期 出汗多 冠状动脉 教科书 组织学 平滑肌 骨骼肌 毛细血管 结缔组织 膝关节 髌骨 线粒体 微观场景 建模 扫描 拉动 成人约'.split(' ');
// a number stays with what it counts, and with nothing else: tied to its neighbours as well, half a sentence hung together and left a hole at the end of the line
const U = '(?=(?:<wbr>)?(?:平方米|平方|立方|厘米|毫米|微米|纳米|米|毫升|升|千克|公斤|毫克|克|吨|岁|年|月|周|天|小时|分钟|秒|个|件|块|条|根|层|对|节|次|倍|度|摄氏度|区|段|束|支|处|级|组|种|站|题|道|张|片|颗|头|肋|颈椎|胸椎|腰椎|胸节|颈节|万|亿|千|百|瓦|步|人|样|前支|横指|跖|掌|趾|指|MB|KB))', UNIT = new RegExp('(\\d)(?:<wbr>)? (?:<wbr>)?' + U, 'g'), CLOSE = new RegExp('(\\d)(?:<wbr>)?' + U, 'g');
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); let seg, terms = null;
// a text as html with <wbr> where it may break; a number stays with its unit. The result goes into h(…, { html: brk(text) })
// Without a chinese sign the browser's own breaking at blanks is right, and a bracket never stands alone
export function brk(t){
  if(!t) return ''; const S = String(t); if(!/[\u3400-\u9fff]/.test(S)) return esc(S); if(seg === undefined) try { seg = new Intl.Segmenter('zh', { granularity: 'word' }); } catch { seg = null; } if(!terms && db.body) terms = new Set([...TERM, ...db.body.concepts.map(c => c[1]).filter(n => n && n.length > 1 && n.length < 8)]);
  const ends = new Set(), out = []; if(seg) for(const w of seg.segment(S)) ends.add(w.index + w.segment.length);
  for(let i = 0; i < S.length;){
    let n = 0; if(terms) for(let k = Math.min(7, S.length - i); k > 1; k--) if(terms.has(S.substr(i, k))){ n = k; break; } if(!n){ n = 1; if(seg) while(i + n < S.length && !ends.has(i + n)) n++; } const w = S.substr(i, n), was = out.length ? out[out.length - 1] : ''; i += n;
    const glue = was && (/^[，。；：、？！）”》％%的了着过们里上下中]/.test(w) || /[（“《([]$/.test(was) || /^[)\]]/.test(w) || /[\w.,–-]$/.test(was) && /^[\w.,–-]/.test(w) || !seg && !/[，。；：、？！]$/.test(was)); glue ? out[out.length - 1] += w : out.push(w);
  }
  return out.map(esc).join('<wbr>').replace(/([\d.])(?:<wbr>)? (?:<wbr>)?(到|至)(?:<wbr>)? ?(?:<wbr>)?(?=\d)/g, '$1&nbsp;$2 ').replace(UNIT, '$1&nbsp;').replace(/([约第打])(?:<wbr>)? (?:<wbr>)?(?=\d)/g, '$1&nbsp;').replace(/(第(?:&nbsp;)?\d+)(?:&nbsp;|<wbr>)+(?=[\u4e00-\u9fff])/g, '$1&nbsp;').replace(CLOSE, '$1&#8288;').replace(/([约第近每])(?:<wbr>)?(?=\d)/g, '$1&#8288;');
}
export { many };
