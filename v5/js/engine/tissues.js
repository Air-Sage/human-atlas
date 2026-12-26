// One appearance table for every scale. Colours are the natural colour of the tissue as seen in fresh dissection
// or, below the light microscope, the colour convention named in the scene.
// pat: 0 smooth, 1 fibres, 2 lobules, 3 granular, 4 bone, 5 surface vessels, 6 skin, 7 stipple
//        colour     pat tile(mm) bump  vari  rough spec  sss
const D = {
  skin:      ['#d9a98a', 6,  26,  .35, .10, .62, .35, .55],
  fat:       ['#f2e0bb', 2,  34,  .70, .16, .42, .55, .60],
  fascia:    ['#d8dcd6', 1,  30,  .30, .10, .30, .75, .35],
  muscle:    ['#9c4038', 1,  20,  .95, .40, .46, .50, .40],
  tendon:    ['#e6dfd0', 1,  15,  .45, .12, .30, .85, .30],
  bone:      ['#e9dfc6', 4,  30,  .45, .14, .58, .30, .25],
  cartilage: ['#bfd3d6', 0,  30,  .05, .05, .28, .70, .55],
  ligament:  ['#dcd8c4', 1,  16,  .55, .14, .38, .60, .30],
  capsule:   ['#d3cfc4', 1,  26,  .40, .10, .40, .55, .35],
  bursa:     ['#7fc4cf', 0,  26,  .10, .08, .22, .85, .60],
  artery:    ['#c8282d', 0,  20,  .10, .08, .28, .80, .35],
  vein:      ['#3c5c9e', 0,  20,  .10, .08, .28, .80, .35],
  pulmA:     ['#6c6fc0', 0,  20,  .10, .08, .28, .80, .35],
  pulmV:     ['#d1495b', 0,  20,  .10, .08, .28, .80, .35],
  nerve:     ['#e9c84b', 0,  12,  .20, .10, .38, .60, .40],
  cortex:    ['#d9a79c', 5,  46,  .25, .16, .34, .75, .55],
  white:     ['#efe6d8', 1,  18,  .30, .08, .40, .55, .45],
  cerebellum:['#c98f84', 1,  14,  .50, .16, .38, .60, .50],
  nucleus:   ['#a8645c', 3,  20,  .20, .12, .45, .45, .45],
  dura:      ['#cfc8bc', 5,  60,  .20, .10, .36, .60, .35],
  csf:       ['#8fd0d6', 0,  30,  .05, .05, .14, .95, .70],
  heart:     ['#a63a35', 1,  18,  .70, .30, .34, .75, .40],
  valve:     ['#e8d9cc', 1,  14,  .30, .08, .28, .85, .60],
  lymph:     ['#6fa65a', 3,  18,  .30, .12, .36, .65, .45],
  thymus:    ['#e0a99a', 2,  16,  .60, .14, .42, .50, .50],
  spleen:    ['#6e2b3a', 3,  26,  .25, .16, .28, .85, .35],
  lung:      ['#d99a97', 2,  46,  .40, .07, .42, .55, .55],
  airway:    ['#e3d7c6', 0,  20,  .15, .08, .32, .70, .45],
  liver:     ['#7b2e22', 3,  18,  .18, .16, .24, .95, .30],
  bile:      ['#5b7f3a', 0,  20,  .10, .10, .24, .90, .45],
  gut:       ['#d98b7d', 5,  40,  .22, .16, .30, .85, .55],
  mucosa:    ['#c9605f', 3,  12,  .45, .14, .26, .90, .50],
  kidney:    ['#8e3b2f', 3,  22,  .18, .14, .26, .90, .35],
  bladder:   ['#d9a38c', 1,  26,  .35, .14, .34, .70, .50],
  serosa:    ['#e3b86f', 2,  26,  .80, .16, .34, .70, .55],
  gland:     ['#d9a05f', 2,  14,  .80, .16, .42, .55, .50],
  enamel:    ['#f4f0e6', 0,  12,  .04, .03, .12, 1.0, .55],
  dentine:   ['#e0cfa0', 0,  12,  .08, .06, .40, .50, .45],
  sclera:    ['#f3f1ec', 5,  22,  .05, .06, .16, 1.0, .55],
  lens:      ['#cfe3ea', 0,  12,  .00, .02, .08, 1.0, .70],
  iris:      ['#5a3a22', 1,   8,  .60, .30, .40, .50, .30],
  hair:      ['#2c2019', 1,  10,  .60, .24, .66, .22, .12],
  nail:      ['#ebc4b4', 0,  10,  .05, .04, .22, .80, .55],
  suture:    ['#c9a97e', 3,  12,  .30, .12, .60, .20, .20],
  stomach:   ['#d98f82', 5,  46,  .25, .16, .30, .85, .55],
  pancreas:  ['#e3b983', 2,  15,  .95, .16, .40, .60, .50],
  retina:    ['#d9783f', 5,  18,  .10, .20, .34, .60, .45],
  pleura:    ['#d8c3c6', 0,  30,  .05, .05, .16, 1.0, .60],
  omentum:   ['#efdcb6', 2,  26,  .60, .05, .34, .65, .55],
  thyroid:   ['#a5543f', 2,  12,  .45, .14, .34, .75, .45],
  adrenal:   ['#d9ad57', 3,  12,  .35, .12, .42, .55, .45],
  pituitary: ['#c48d7c', 3,  10,  .25, .10, .40, .55, .50],
  testis:    ['#e6d9cb', 5,  26,  .10, .06, .24, .90, .55],
  prostate:  ['#bf8f80', 3,  16,  .30, .12, .38, .60, .45],
  cornea:    ['#dfeef2', 0,  12,  .00, .01, .05, 1.0, .40],
  vitreous:  ['#cfe6ea', 0,  12,  .00, .02, .10, .90, .60],
  choroid:   ['#5c2f26', 5,  14,  .20, .20, .40, .50, .30],
  salivary:  ['#d3a184', 2,  12,  .75, .14, .40, .55, .50],
  pupil:     ['#0a0807', 0,  10,  .00, .00, .20, .30, .00],
  erectile:  ['#b5656b', 3,  18,  .25, .14, .40, .55, .45],
};
// Tissues that are paths through the body. ROUND: what they and the shell round them look like in the rounds 血管 神经 内脏. nerve: their colour, light and dark (the yellow of a nerve is lost on white);
// lift: in the dark every path is at least this light, whatever its hue; shell: how pale the shell is, a + b x; quiet: in the dark the shell has one colour of its own, and light runs along its edge; deep: how much of that colour is left behind red and blue, which are never as light as yellow; edge: the line along the outline of the lungs while they breathe, light and dark
export const PATH = new Set(['artery', 'vein', 'pulmA', 'pulmV', 'nerve']);
export const ROUND = { path: [1.5, 1.8], nerve: ['#b07d12', '#e6c25a'], lift: .39, shell: [.34, .72], behind: [.43, .64], quiet: '#3c4049', deep: .72, rim: '#8fa0bd', edge: [[.42, .115, .11], [.80, .46, .43]] };
const row = d => ({ hex: d[0], pat: d[1], tile: d[2], bump: d[3], vari: d[4], rough: d[5], spec: d[6], sss: d[7], ...(d[8] ? { cut: d[8] } : {}) });
export const TISSUES = {}; for(const k in D) TISSUES[k] = row(D[k]);

// The looks one scene uses, in the order the scene lists them. Its own ones (organelles, protein chains ...) win over the shared
// ones, and two scenes may use the same name for different looks, because every scene keeps its own table.
export const MAX_TISSUES = 64;
export function looksOf(def){
  if(def.looks) return def.looks; const own = def.tissueDefs || {}, L = def.tissues.map((k, i) => ({ ...(own[k] ? row(own[k]) : TISSUES[k] || TISSUES.fascia), i, name: k })); if(L.length > MAX_TISSUES) console.warn(def.id + ': more than ' + MAX_TISSUES + ' looks'); Object.defineProperty(def, 'looks', { value: L, enumerable: false }); return L;
}
export const s2l = c => c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4);
export const hex2lin = h => { const n = parseInt(h.slice(1), 16); return [s2l((n >> 16 & 255) / 255), s2l((n >> 8 & 255) / 255), s2l((n & 255) / 255)]; };
