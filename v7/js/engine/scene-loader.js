// Opens any scene file (organ, tissue, cell, organelle, molecule) on a stage.
import { Model } from './model.js';
import { loadLayers, fetchBytes, decode, again, text, net, instances } from './loader.js';
import { Motion } from './motion.js';

// One ground for every scale, light or dark: pool of light, ground, floor, what it throws back, wall. These are the colours of the css, too.
export const LOOKS = {
  light: { bg: ['#fdfdfe', '#f5f6f8', '#e9ebef', '#c9ccd2', '#f1f2f5'], ink: 'dark', exposure: 1 },
  dark:  { bg: ['#272b33', '#191c21', '#101216', '#3a3f4a', '#16181d'], ink: 'light', exposure: 1 },
};
for(const k of ['body', 'organ', 'tissue', 'cell', 'organelle', 'molecule']) Object.defineProperty(LOOKS, k, { get: () => LOOKS.light });   // the names of the old page, until it is gone
// What pale things and threads need on the light ground (stage.ground). A list here and not in the data: whoever builds scenes does not have to know about it
export const GROUND = { thin: ['neuron', 'glia', 'cortex', 'synapse', 'gaba', 'dna'], rim: ['female-body', 'eye', 'lung', 'alveoli', 'uterus', 'myelin', 'red-cell', 'knee', 'retina', 'airway', 'cochlea', 'clot', 'gastric'] };
export const groundOf = id => GROUND.thin.includes(id) ? 'thin' : GROUND.rim.includes(id) ? 'rim' : '';
export function prepare(def){
  def.regions = def.regions || {};
  def.parts.forEach(p => { if(p.op === undefined) p.op = 0; });
  return def;
}
// The two files of a scene, asked for together. They are kept as they came (packed, some 1 to 2 MB), the last few dozen MB of them, so that a scene
// that was open before, or that was fetched ahead, needs no line at all. ahead: nobody has asked for it yet, so it makes way for everything else.
const kept = new Map(), ROOM = (typeof navigator !== 'undefined' && (navigator.deviceMemory || 8) <= 4 ? 12 : 32) * 1e6;
// where a file of a scene lies: beside the page. In a published version tools/site.mjs puts another line here: scenes that did not change since an older version are fetched from that one
const OLD = new Map(Object.entries({"1":"liver ankle knee placenta hip shoulder spine breast neck brain prostate heart kidney mouth larynx carpal-tunnel uterus eye vein-valve ovary nephron pituitary tooth lymph-node cartilage muscle tendon-fibre endometrium skin tongue cortex alveoli hair cochlea bladder artery bone kidney-cortex villi thymus thyroid cerebellum adrenal airway liver-lobule nerve spleen lymph-vessel bone-remodel fascia nose glomerulus mammary salivary colon retina villus gastric epidermis marrow testis capillary islet heart-muscle clot neuron glia embryo immune sperm-egg osteocyte blood photoreceptor air-blood division cell brain-barrier myelin hepatocyte enterocyte parietal cardiomyocyte red-cell junction beta-cell muscle-fibre platelet cytoskeleton nucleus secretion lysosome synapse sarcomere filter mitochondrion cilium membrane collagen keratin microtubule thick-filament actomyosin respiratory-chain hormone ribosome insulin t-receptor iron atp-synthase ach-receptor cftr pump antibody gaba sodium-channel nucleosome rhodopsin dna hemoglobin","3":"female-body lung ear tendon hair-cell chromosome aquaporin"}).flatMap(([v, l]) => l.split(' ').map(id => [id, v])));
const at = f => { const m = f.match(/^\.\/data\/scenes\/([\w-]+)\.(json|pack)$/), v = m && OLD.get(m[1]); return v ? `../v${v}/data/scenes/${m[1]}.${m[2]}` : f; };
export function fetchScene(base, file, ahead = false){
  const key = base + file, o = kept.get(key); if(o){ if(!ahead) o.ahead = false; kept.delete(key); kept.set(key, o); return o; }
  const F = { ahead, got: 0, size: 0, ls: new Set(), pause: () => F.ahead && net.held > 0 }, pack = file.replace(/\.json$/, '.pack'); kept.set(key, F);
  F.def = text(at(key)); F.pack = again(k => { F.got = 0; return fetchBytes(at(base + pack), n => { F.got += n; for(const f of F.ls) f(F.got); }, { pause: F.pause, fresh: k > 0 }); }).then(b => { F.size = b.byteLength; F.here = true; return b; });
  Promise.all([F.def, F.pack]).then(() => { let sum = 0; for(const [k, x] of [...kept].reverse()){ sum += x.size; if(sum > ROOM && x !== F && x.here) kept.delete(k); } }, () => { if(kept.get(key) === F) kept.delete(key); }); F.def.catch(() => {}); F.pack.catch(() => {}); return F;
}
export const isHere = (base, file) => { const F = kept.get(base + file); return !!F && !!F.here; };
// reads a scene and gets it ready without touching what is on the stage; onBytes(n): bytes of the pack so far
export async function loadScene(stage, base, file, { onBytes, alive = () => true } = {}){
  const F = fetchScene(base, file); if(onBytes){ F.got && onBytes(F.got); F.ls.add(onBytes); }
  try {
    const def = prepare(JSON.parse(await F.def)); if(!alive()) return null; const m = new Model(def); defaults(m);
    // one pack, named like the scene: that is how they are all written; anything else is read the long way
    if(m.packs.length === 1 && m.packs[0].file === file.replace(/\.json$/, '.pack')){ const b = await F.pack; if(!alive()) return null; const g = await decode(b.slice(0), instances(m, 0)); if(!alive()) return null; m.addLayer(0, g); }
    else { await loadLayers(m, base, null, { alive }); if(!alive()) return null; }
    if((def.motions && def.motions.length) || (def.flows && def.flows.length)) m.motion = new Motion(stage, m); return m;
  } catch(e){ kept.delete(base + file); throw e; } finally { onBytes && F.ls.delete(onBytes); }
}
export async function openScene(stage, base, file, { onBytes, alive = () => true, instant = true } = {}){
  const m = await loadScene(stage, base, file, { onBytes, alive }); if(!m) return null; const def = m.def;
  stage.setModel(m); stage.ground(groundOf(def.id), instant ? 0 : 500);
  stage.flyTo(home(def), { dir: def.cam.dir, margin: def.cam.margin, instant }); stage.invalidate();
  return m;
}
export function home(def){ const B = def.cam && def.cam.box; if(B){ const size = B.size || [1, 1, 1].map(() => 2 * (B.radius || 1) / Math.sqrt(3)); return { center: B.center || [0, 0, 0], size, radius: B.radius || Math.hypot(...size) / 2 }; } const lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30]; for(const p of def.parts){ if(def.layers[p.L].off) continue; for(let k = 0; k < 3; k++){ lo[k] = Math.min(lo[k], p.ce[k] - p.sz[k] / 2); hi[k] = Math.max(hi[k], p.ce[k] + p.sz[k] / 2); } } const size = lo.map((v, k) => hi[k] - v); return { center: lo.map((v, k) => (v + hi[k]) / 2), size, radius: Math.hypot(...size) / 2 }; }
// first look of a scene: hidden layers off, ghost layers thin
export function defaults(m){ m.def.parts.forEach((p, i) => { const l = m.def.layers[p.L]; m.setAlpha(i, l.off ? 0 : l.ghost && !p.op ? l.ghost : 1); }); }
