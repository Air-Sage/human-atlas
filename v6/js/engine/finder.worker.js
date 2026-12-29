// Runs the finder beside the page, so that typing never waits for it.
import { Finder } from './finder.js';

// each file is asked for up to three times
const J = async (n, k = 0) => { try { const r = await fetch(new URL('../../data/' + n, import.meta.url), { priority: 'low' }); if(!r.ok) throw new Error(n + ' ' + r.status); return await r.json(); } catch(e){ if(k > 1) throw e; await new Promise(r => setTimeout(r, 700 * 3 ** k)); return J(n, k + 1); } };
const F = Promise.all(['body.json', 'info.json', 'scenes.json', 'scene-cards.json', 'ask.json', 'near.json'].map(n => n === 'near.json' ? J(n).catch(() => null) : J(n))).then(([body, cards, index, scenes, ask, near]) => new Finder({ body, cards, index, scenes, ask, near }));
F.then(() => postMessage({ ready: true }), e => postMessage({ fail: String(e) }));
onmessage = async e => { const { id, q, op = 'reply', how } = e.data; try { postMessage({ id, r: (await (await F).ready(op === 'reply' ? q : ''))[['reply', 'dig', 'read', 'labels'].includes(op) ? op : 'reply'](q, how) }); } catch(x){ postMessage({ id, fail: String(x) }); } };
