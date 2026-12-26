// How much the scenes that were open before may hold. A scene is let go when they get too heavy together, the one not seen for the longest time first;
// those on the way back to the body stay longer than the others. The body and the scene on the screen always stay. Opening one again takes a moment only:
// its packed file is still there (scene-loader.js).
import { light, coarse } from './dom.js';
const ROOM = (light() ? 32 : coarse() ? 56 : 96) * 1e6;
// points, normals and indices lie in the memory of the page and again in that of the graphics card
export function weight(m){ if(m.heavy) return m.heavy; let n = 0; for(const l of m.layers) if(l && l.g) for(const k in l.g){ const a = l.g[k]; if(ArrayBuffer.isView(a)) n += a.byteLength * 2; } return m.heavy = n + (m.S ? m.S.byteLength * 2 : 0); }
export function tidy(app, id){
  const M = app.models, L = [...M.keys()].filter(k => k !== 'body').sort((a, b) => (M.get(a).seen || 1e12) - (M.get(b).seen || 1e12)), way = app.trail; let sum = L.reduce((s, k) => s + weight(M.get(k)), 0); for(const near of [false, true]) for(const k of L){
    if(sum <= ROOM) return; const m = M.get(k); if(!m || k === id || m === app.view.m || m === app.stage.model || way.includes(k) !== near) continue; M.delete(k); sum -= weight(m); if(m.motion && m.motion.dispose) m.motion.dispose(); m.dispose(); }
}
