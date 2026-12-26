// Where every shape, picture and word comes from.
import { h, icon } from './dom.js';
import { db } from './data.js';

const L = (u, t) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t), D = d => L('https://doi.org/' + d, d);
// [name, address, what it is, licence, credit line asked for by the owner, only shown if this list of credits.json has entries]
const SRC = [
  ['全身模型', [
    ['BodyParts3D 4.0', 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/', '日本生命科学数据库中心。依据一位志愿者的全身磁共振影像，由解剖学者逐块分割。', 'CC BY-SA 2.1 JP', 'BodyParts3D – The Database Center for Life Science – CC-BY-SA 2.1 Japan'],
    ['Z-Anatomy', 'https://www.z-anatomy.com/', '在 BodyParts3D 基础上修整、补充和命名的开源解剖图谱。本图谱的骨骼、肌肉、血管、神经、韧带和筋膜都取自这里。本图谱简化了网格，重新上色，并改正了几处位置和名称。', 'CC BY-SA 4.0', 'Z-Anatomy – The open source atlas of anatomy – CC-BY-SA 4.0'],
    ['其中引用的模型', '', '脑的表面：Brainder（Anderson Winkler），CC BY-SA 3.0。脑白质：华盛顿大学，Z-Anatomy 没有写明它的授权。颅神经和颅底孔道：邓迪大学 CAHID，CC BY 4.0。内耳：邓迪大学医学院，CC BY-NC-SA 4.0。肾：lissiecowley，CC BY-NC 4.0。Z-Anatomy 没有逐件标明出处，本图谱把内耳和肾整个当作限非商业使用的部分。']]],
  ['器官和组织', [
    ['人体参考图谱 HRA v2.6', 'https://humanatlas.io', '美国 HuBMAP 计划。三维器官由 Kristen Browne、Heidi Schlehlein 和 Li Yao 制作，多数按“可视人”影像分割；大脑按艾伦人脑参考图谱（Ding 等，2016）。组织单元插图由 Rachel Bajema 绘制。本图谱合并、简化了网格，重新上色，并把插图转成了多边形。', 'CC BY 4.0'],
    ['人体器官图谱 Human Organ Atlas', 'https://human-organ-atlas.esrf.fr', '欧洲同步辐射光源、伦敦大学学院及合作者对完整人体器官做的显微 X 射线扫描。本图谱截取其中的小块，分割后做成立体模型。', 'CC BY 4.0', ['论文：', D('10.1126/sciadv.adz2240')], 'scan'],
    ['可视人计划', 'https://www.nlm.nih.gov/research/visible/visible_human.html', '切面旁边的真人断面照片和 CT。照片经本图谱处理，美国国家医学图书馆不为本图谱背书；这里的数据不一定是该馆最新、最准确的版本。', '公开数据', 'Courtesy of the U.S. National Library of Medicine']]],
  ['细胞和分子', [
    ['H01 人脑皮层', 'https://h01-release.storage.googleapis.com/landing.html', '哈佛大学利希特曼实验室与谷歌。一立方毫米人脑皮层的电子显微镜重建，神经元、胶质细胞和突触的形状都是真的。本图谱做了简化，按部位上色。', 'CC BY 4.0', ['论文：Shapson-Coe 等，Science 2024，', D('10.1126/science.adk4858')]],
    ['OpenOrganelle', 'https://openorganelle.janelia.org', '霍华德·休斯医学研究所珍利亚园区。整个人体细胞的电子显微镜立体成像和细胞器分割。这里用的是实验室长期培养的细胞株，不是从健康人身上取的细胞。', 'CC BY 4.0', ['论文：Heinrich 等，Nature 2021，', D('10.1038/s41586-021-03977-3'), '；Xu 等，Nature 2021，', D('10.1038/s41586-021-03992-4')]],
    ['NeuroMorpho.Org', 'https://neuromorpho.org', '各实验室描画并公开的单个神经元，RRID:SCR_002145。粗细由描线计算得出，不是测量的表面。', 'CC BY 4.0', ['论文：Tecuatl 等，FASEB BioAdvances 2024，', D('10.1096/fba.2024-00048')], 'cell'],
    ['蛋白质数据库 PDB', 'https://www.rcsb.org', '用 X 射线晶体学和冷冻电镜测得的分子原子坐标。个别分子没有人的结构，用的是其他动物的，清单里逐个注明。', 'CC0', ['论文：Berman 等，Nucleic Acids Research 2000，', D('10.1093/nar/28.1.235')]]]],
  ['名称', [
    ['中文名', '', 'Z-Anatomy 中文版（Dean Song，CC BY-SA 4.0，有修改）、维基数据（CC0）、中文维基百科（CC BY-SA 4.0）、CC-CEDICT（CC BY-SA 4.0）、国家教育研究院学术名词（台湾政府资料开放授权条款第 1 版）。部分名称由本图谱补充。名称表按 CC BY-SA 4.0 共享。'],
    ['拉丁名和英文名', 'https://cdn.dal.ca/content/dam/dalhousie/pdf/library/FIPAT/TA2/FIPAT-TA2-Front-Matter.pdf', '国际解剖学术语委员会《解剖学名词》第 2 版（FIPAT, Terminologia Anatomica, 2019）；同义词参考 UBERON（CC BY 3.0）。']]],
];
const FIXED = ['斜方肌上部和下部的名称贴反了，已经对调。', '两侧肺底的前段动脉和外侧段动脉贴反了，已经对调；左肺一条后基底段支气管标成了内侧，已改名。', '颏下淋巴结和下颌下淋巴结贴反了，已经对调。', '颅内的直窦和枕窦向前偏了 4.5 厘米，已经放回原处。', '主动脉旁、下腔静脉旁、膈上、心包前和腋窝尖的几组淋巴结位置不对，按教科书移到了血管旁。', '肌皮神经的起点悬在半空，补画了从臂丛外侧束下来的一段。', '一侧晶状体的悬韧带是空的，用另一侧镜像补上。'];
const list = (t, A, f) => A && A.length ? h('details', null, h('summary', null, `${t}，${A.length} 个`, icon('next')), h('ul', null, A.map(x => h('li', null, h('b', null, x.zh), f(x), h('small', null, `用在：${x.in.join('、')}`))))) : null;

// the whole page as one element (目录, 资料来源)
export async function sources(){
  const S = db.index.scenes, n = k => S.filter(s => s.kind === k).length; let C = {}, V = []; try { C = await (await fetch('./data/credits.json')).json(); } catch { /* the page is complete enough without the long lists */ } try { V = await (await fetch('./data/versions.json')).json(); } catch { /* nor does it need the list of versions */ }
  const src = ([a, u, s, lic, by, need]) => need && !(C[need] || []).length ? null : h('div', { class: 'one' }, u ? L(u, a) : h('b', null, a), h('p', null, s), Array.isArray(by) && h('small', null, by), (lic || typeof by === 'string') && h('small', null, [typeof by === 'string' && by, lic && `授权：${lic}`].filter(Boolean).join('　')));
  return h('div', { class: 'src' },
    h('section', null, h('dl', { class: 'wide' }, [['real', '来自扫描或测量'], ['mixed', '一部分测量，一部分按文献制作'], ['model', '按教科书和论文制作']].map(([k, t]) => [h('dt', null, `${n(k)} 个场景`), h('dd', null, t)]))),
    h('section', { class: 'thanks' }, h('p', null, '全身模型来自一位志愿者的磁共振影像。断面照片、器官扫描和大部分组织样本来自匿名遗体捐献者；人脑皮层的那一小块是在脑部手术中取下的，胎盘来自匿名捐赠。没有他们，就没有这些形状。')),
    SRC.map(([t, A]) => h('section', null, h('h2', null, t), A.map(src))),
    h('section', null, h('h2', null, '逐项清单'), h('p', null, '每个分子和每块组织都能查到原始论文或数据集。每个场景的文字末尾，也写着它自己的出处。'),
      list('分子结构', C.mol, x => ['。', L('https://www.rcsb.org/structure/' + x.pdb, 'PDB ' + x.pdb), x.from && `，${x.from}`, `。${x.by}，`, D(x.doi)]),
      list('组织扫描', C.scan, x => [`。${x.by}，`, D(x.doi), `，${x.lic}`]),
      list('描画的神经元', C.cell, x => [`。${x.by} `, D(x.doi)])),
    h('section', null, h('h2', null, '改正了什么'), h('p', null, '逐块核对位置时，发现原模型有几处错误，这里已经改正：'), h('ul', null, FIXED.map(t => h('li', null, t)))),
    h('section', null, h('h2', null, '动起来的部分'), h('p', null, '关节的转动轴按骨头关节面的真实形状算出，骨头整块转动。肌肉、血管和皮肤跟着变形，是计算出来的近似。'), h('p', null, '血流、神经冲动和食物沿着模型里真实的血管、神经和消化道走，圆点的大小和快慢是示意。')),
    h('section', null, h('h2', null, '文字和回答'), h('p', null, '说明文字由人工智能依据解剖学、组织学和生理学的通行教材写成，部分参考维基百科，再由另一批人工智能逐条核对。它们没有经过医生审定；和正式教材不一致时，以教材为准。'),
      h('p', null, '搜索框里的回答是人工智能事先写好的，只有一部分逐条查过出处，都没有经过医生审定，可能有错，也可能答非所问，不能代替医生。'),
      h('p', null, '问题在你自己的设备上查，不写进地址栏。分享一条回答时，链接里会带上那句话。'),
      globalThis.claude && h('p', null, '按下“让 Claude 在图谱里找”时，回答由 Claude 现场写成，只能指向图谱里有的部件，但仍可能说错。')),
    V.length > 0 && h('section', null, h('h2', null, '版本'), h('p', null, '每次发布都留下单独的一版，旧版不会被覆盖。'), h('ul', null, V.map((v, i) => h('li', null, v.url && i ? L(v.url, `第 ${v.v} 版`) : h('b', null, `第 ${v.v} 版`), i ? '，' : '（现在这一版），', v.date, '。', v.zh)))),
    h('section', null, h('h2', null, '使用范围'), h('p', null, '用于学习和科普，不能用来诊断或治疗。每个人的身体都有差异，这里只是其中几个人的样子。回答里说的“打 120”，是中国大陆的急救电话；在别的地方，请打当地的号码。'), h('p', null, '由公开数据加工而来的模型按 CC BY-SA 4.0 继续共享。例外有两处，都限非商业使用：内耳按 CC BY-NC-SA 4.0，肾按 CC BY-NC 4.0。'), h('p', null, '各项授权的网址，以及程序用到的 three.js、meshoptimizer（MIT）和 earcut（ISC）的许可文字，都在', L('./LICENSES.txt', '授权说明'), '里。')));
}
