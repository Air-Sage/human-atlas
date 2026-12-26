# 授权说明

这个文件分两部分：一、模型和其他数据；二、程序里用到的开源库。文中的文件位置都从各版本的文件夹（如 `v1/`）算起。

## 一、模型和数据

由公开数据加工而来的模型按 **CC BY-SA 4.0** 继续共享：
<https://creativecommons.org/licenses/by-sa/4.0/>

所有数据都经过加工：合并、简化、平滑、切开、重新上色，部分移动过位置或补画过。

### 例外：只能用于非商业用途

| 部分 | 原模型 | 授权 | 在哪里 |
|---|---|---|---|
| 内耳（耳蜗、前庭和半规管） | Anatomy of the Inner Ear，University of Dundee School of Medicine，经 Z-Anatomy 改制 | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) | 全身模型的感觉器官一层（`data/body/sense.pack`、`data/lite/sense.pack`），耳的场景（`data/scenes/ear.*`），以及画着它们的图片 |
| 肾（连同肾盂和肾内的血管） | Kidney，lissiecowley，经 Z-Anatomy 改制 | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) | 全身模型的泌尿一层和动脉、静脉两层里的肾内血管（`data/body/` 和 `data/lite/` 里的 `urinary.pack`、`artery.pack`、`vein.pack`），肾的场景（`data/scenes/kidney.*`），以及画着它们的图片 |

Z-Anatomy 列出了这些原模型，但没有逐件标明哪一块取自哪个模型。这里从严处理，把内耳和肾整个算作非商业部分。
“耳蜗里的柯蒂器”场景里真实的小耳蜗、“一小块肾皮质”“一个肾单位”“肾小球”场景不是取自这两个模型，不在例外之内。

### 要保留的署名

再利用这些模型时，请保留对应的署名，并写明又做了哪些改动。

| 来源 | 署名 | 授权 |
|---|---|---|
| BodyParts3D | BodyParts3D – The Database Center for Life Science – CC-BY-SA 2.1 Japan | [CC BY-SA 2.1 JP](https://creativecommons.org/licenses/by-sa/2.1/jp/) |
| Z-Anatomy | Z-Anatomy – The open source atlas of anatomy – CC-BY-SA 4.0 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Z-Anatomy 引用的其他模型 | 脑的表面：Brainder（Anderson Winkler），[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。脑白质：华盛顿大学，Z-Anatomy 没有写明它的授权。颅神经和颅底孔道：Cranial Nerves and Foramina，University of Dundee, CAHID。内耳和肾：见上表 | 颅神经和颅底孔道：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 人体参考图谱 HRA v2.6 | HuBMAP，<https://humanatlas.io>。三维器官：Kristen Browne、Heidi Schlehlein、Li Yao。插图：Rachel Bajema。大脑按艾伦人脑参考图谱（Ding 等，2016） | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Human Organ Atlas | ESRF、伦敦大学学院及合作者，<https://human-organ-atlas.esrf.fr>。数据集 [ESRF-DC-572221364](https://doi.org/10.15151/ESRF-DC-572221364)、[572174012](https://doi.org/10.15151/ESRF-DC-572174012)、[2439258351](https://doi.org/10.15151/ESRF-DC-2439258351)、[572252431](https://doi.org/10.15151/ESRF-DC-572252431)、[2222688418](https://doi.org/10.15151/ESRF-DC-2222688418)；论文 [10.1126/sciadv.adz2240](https://doi.org/10.1126/sciadv.adz2240) | CC BY 4.0 |
| 密质骨 | B. Schacht，Zenodo，[10.5281/zenodo.22206385](https://doi.org/10.5281/zenodo.22206385) | CC BY 4.0 |
| 内耳骨迷路（真实的小耳蜗） | W. Wimmer 等，Zenodo，[10.5281/zenodo.3355272](https://doi.org/10.5281/zenodo.3355272) | CC BY 4.0 |
| 胎盘绒毛 | M. Darrow、S. Kersley、A. Pennington、D. Adebo，BioImage Archive，[10.6019/S-BIAD4303](https://doi.org/10.6019/S-BIAD4303) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| 可视人计划 | Courtesy of the U.S. National Library of Medicine。该馆不为本图谱背书；这里的数据不一定是该馆最新、最准确的版本 | 公开数据 |
| H01 人脑皮层 | 哈佛大学利希特曼实验室与谷歌；Shapson-Coe 等，Science 2024，[10.1126/science.adk4858](https://doi.org/10.1126/science.adk4858) | CC BY 4.0 |
| OpenOrganelle（jrc_hela-2） | HHMI 珍利亚园区；数据 [10.25378/janelia.13114211](https://doi.org/10.25378/janelia.13114211)；论文 [10.1038/s41586-021-03977-3](https://doi.org/10.1038/s41586-021-03977-3)、[10.1038/s41586-021-03992-4](https://doi.org/10.1038/s41586-021-03992-4) | CC BY 4.0 |
| NeuroMorpho.Org | RRID:SCR_002145；Tecuatl 等，FASEB BioAdvances 2024，[10.1096/fba.2024-00048](https://doi.org/10.1096/fba.2024-00048)；每个细胞的论文见 `data/credits.json` | CC BY 4.0 |
| 蛋白质数据库 PDB | Berman 等，Nucleic Acids Research 2000，[10.1093/nar/28.1.235](https://doi.org/10.1093/nar/28.1.235)；每个分子的编号和论文见 `data/credits.json` | CC0 |

取自 CC0 和公开数据的原始文件，不受上面 CC BY-SA 4.0 的限制；要用原始数据，请到来源网站下载。

### 名称

中文名取自 Z-Anatomy 中文版（Dean Song，CC BY-SA 4.0，有修改）、维基数据（CC0）、中文维基百科（CC BY-SA 4.0）、CC-CEDICT（CC BY-SA 4.0）和国家教育研究院学术名词（台湾[政府资料开放授权条款第 1 版](https://data.gov.tw/license)），部分由本图谱补充。名称表整体按 CC BY-SA 4.0 共享。

國家教育研究院《人體解剖學學術名詞》《醫學學術名詞》《兩岸對照名詞-醫學學術名詞》《比較解剖學學術名詞》《發生學學術名詞》。此開放資料依政府資料開放授權條款 (Open Government Data License) 進行公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。
拉丁名和英文名：FIPAT, Terminologia Anatomica, 第 2 版, 2019；同义词参考 UBERON（[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)）。

### 没有另行授权的部分

网页自己的程序、说明文字和问答没有另外声明授权。

## 二、程序里用到的开源库

### three.js r188，包括 OrbitControls

用在 `js/vendor/three.core.js`、`js/vendor/three.module.js`（去掉了注释，程序没有改）和 `js/vendor/OrbitControls.js`。<https://threejs.org>

```text
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

three.js 里带有 earcut 3.0.2（在 `js/vendor/three.core.js` 里）。<https://github.com/mapbox/earcut>

```text
ISC License

Copyright (c) 2024, Mapbox

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
```

### meshoptimizer 1.3

用在 `js/vendor/meshopt_decoder.mjs`、`js/vendor/meshopt_decoder_reference.js` 和 `js/vendor/meshopt_simplifier.js`。<https://github.com/zeux/meshoptimizer>

```text
MIT License

Copyright (c) 2016-2026 Arseny Kapoulkine

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
