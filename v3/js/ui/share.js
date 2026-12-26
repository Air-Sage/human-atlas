// A page has a name in the window, and it can be passed on. The link says after the address what the address bar never shows: the question (q), how the figure is turned and how near it is (v),
// which parts were taken away (x), in which round a part stands (l), from which side the page itself shows it (d) and where a hand has put the parts that stand outside (p). Nothing is sent anywhere: the link is copied, or handed to the system's own sheet on a phone.
import { h, $ } from './dom.js';
import { app, shell, L } from './shell.js';
import { route } from './route.js';
import { act } from './words.js';
import { hand, token } from './hand.js';
import { shots, facing, axes } from './shots.js';

const NAME = '人体图谱', MOST = 40, RAD = 180 / Math.PI, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], round = (x, d) => String(+x.toFixed(d));

// ---- the name: what stands over the page. Of an answer only that it is one: the browser keeps the names of all windows, and a question may be about somebody's illness ---------------
function called(p){
  if(!p || p.lay === 'home' && !p.address) return NAME; if(p.word === 'ask') return `回答 · ${NAME}`; const t = (p.lay === 'index' ? $('#index h1') : p.lay === 'full' ? $('#title') : $('#text > :not(.gone) h1')) || $('#title'), s = t ? t.textContent.trim().slice(0, 40) : ''; return s && s !== NAME ? `${s} · ${NAME}` : NAME;
}
const name = () => { const t = called(shell.now); if(document.title !== t) document.title = t; };

// ---- the link -------------------------------------------------------------------------------------------------------------
// two angles and how much nearer than the page's own picture; where the figure was pushed aside as well, how far, in thousandths of the height of the window
function turned(){
  const st = app.stage, o = shots.last; if(shots.mine || !o || !o.p || !o.at || !st || !st.model) return ''; const d = facing(), c = st.camera.position, deep = dot([c.x - o.p[0], c.y - o.p[1], c.z - o.p[2]], d), k = st.eye.foc / deep / o.ppm, q = st.project(o.p), x = (q.x - o.at[0]) / L.H * 1000, y = (q.y - o.at[1]) / L.H * 1000;
  return [...angles(d, 2), round(k, 4), ...(Math.hypot(x, y) > .5 ? [round(x, 1), round(y, 1)] : [])].join('_');
}
// a direction as two angles, and back
const angles = (d, n) => [round(Math.atan2(d[0], d[2]) * RAD, n), round(Math.asin(Math.max(-1, Math.min(1, d[1]))) * RAD, n)], along = (a, e) => { const A = a / RAD, E = e / RAD; return [Math.sin(A) * Math.cos(E), Math.sin(E), Math.cos(A) * Math.cos(E)]; };
// the parts of #out/a,b,c in this order, each as far from its place in the body as the hand has carried it: three whole millimetres (right to left, up, forward). Nothing for one that the page itself has placed
const names = address => (/^out\/(.+)/.exec(address) || [, ''])[1].split(',').filter(Boolean);
const places = (address, at) => { const l = names(address).map(t => at && at[t] ? at[t].map(v => round(v * 1000, 0)).join('_') : ''); return l.some(Boolean) ? l.join('.') : ''; };
export function linkTo(){
  const { address, state } = route.here(), v = app.view, q = []; if(state.ask){ q.push('q=' + encodeURIComponent(state.ask)); if(state.ctx) q.push('c=' + encodeURIComponent(state.ctx)); }
  if(v && v.def && v.s && shell.now.scene === v.def.id){ if(v.body && state.layer && /^(part|out|group)$/.test(shell.now.word)) q.push('l=' + state.layer); if(v.body && state.dir) q.push('d=' + angles(state.dir, 2).join('_')); const w = places(address, state.at); if(w) q.push('p=' + w); const t = turned(), x = [...v.s.cut]; if(t) q.push('v=' + t); if(x.length && x.length <= MOST) q.push('x=' + [v.def.parts.length, ...x].map(i => i.toString(36)).join('.')); }
  return location.href.split('#')[0].split('?')[0] + (address || q.length ? '#' + address : '') + (q.length ? '?' + q.join('&') : '');
}
// what stands after the address, as the state of its entry. Whatever cannot be read is left out, and the page opens without it
export function read(s, address = ''){
  const o = {}, G = {}; for(const f of String(s).split('&')){ const i = f.indexOf('='); if(i > 0) try { G[f.slice(0, i)] = decodeURIComponent(f.slice(i + 1)); } catch { /* left out */ } }
  if(G.q && G.q.trim() && G.q.length <= 200){ o.ask = G.q.trim(); o.kept = true; if(G.c && G.c.length <= 200) o.ctx = G.c; } if(/^[a-z]{2,12}$/.test(G.l || '')) o.layer = G.l;
  const v = (G.v || '').split('_').map(x => x === '' ? NaN : +x); if((v.length === 3 || v.length === 5) && v.every(Number.isFinite) && Math.abs(v[0]) <= 360 && Math.abs(v[1]) <= 90 && v[2] >= .05 && v[2] <= 60 && v.slice(3).every(x => Math.abs(x) < 4000)) o.turned = v;
  const d = (G.d || '').split('_').map(x => x === '' ? NaN : +x); if(d.length === 2 && d.every(Number.isFinite) && Math.abs(d[0]) <= 360 && Math.abs(d[1]) <= 90) o.dir = along(...d);
  const N = names(address), p = (G.p || '').split('.'); if(G.p && p.length === N.length) p.forEach((t, i) => { const q = t.split('_'); if(q.length === 3 && q.every(x => /^-?\d{1,4}$/.test(x) && Math.abs(x) <= 2500)){ (o.at ||= {})[N[i]] = q.map(x => x / 1000); o.sent = true; } });
  const x = (G.x || '').split('.').map(t => /^[0-9a-z]{1,4}$/.test(t) ? parseInt(t, 36) : NaN); if(x.length > 1 && x.length <= MOST + 1 && x.every(Number.isFinite)) o.away = x; return o;
}
route.extra(read);
// While layers still come the page's own picture is not the last one: each of them moves it a little, so the turn is put on it anew, until a hand takes the figure
let mine = false, heard = false; const hear = () => { if(heard || !app.view || !app.stage) return; heard = true; app.stage.on('move', () => { if(app.stage.interacting) mine = false; }); app.view.on(why => { const p = shell.now; if(why === 'loaded' && mine && p && p.stage && route.here().state.turned && app.view.def && p.scene === app.view.def.id){ p.stage(app.stage, app.view, 'now'); put(p); } }); };
// the page stands: what was taken away goes, once, and the figure turns as the other one had it
function put(p){
  const st = route.here().state, v = app.view, S = app.stage; if(!st || !v || !v.def || !v.s || p.scene !== v.def.id || p.waiting) return;
  if(st.away){ const [n, ...l] = st.away; st.away = null; history.replaceState({ ...history.state, away: null }, ''); if(n === v.def.parts.length && l.every(i => i < n)){ v.gone([...new Set(l)]); return void route.again('now'); } }
  // the other one had another window: a part that would stand outside of this one, or under the words, stands where the page would put it
  if(st.sent && p.word === 'out'){
    delete st.sent; S.camera.updateMatrixWorld(); const lost = [...hand.out.values()].filter(f => { const d = st.at && st.at[token(f.list)]; if(!d) return false; const q = S.project(f.c.map((v, i) => v + d[i])), x0 = L.ph ? 16 : L.left + 16, x1 = L.ph ? L.W - 16 : L.right - 16; return !(q.x > x0 && q.x < x1 && q.y > 30 && q.y < (L.ph ? L.cl : L.H - 90 * L.u) - 10); }).map(f => token(f.list));
    for(const t of lost) delete st.at[t]; history.replaceState({ ...history.state, at: st.at || {}, sent: null }, ''); if(lost.length) return void route.again('now');
  }
  if(st.turned && !(p.word === 'ask' && !p.reply)){
    const o = shots.last, [a, e, k, x = 0, y = 0] = st.turned, dir = along(a, e); if(!o || !o.p || !o.at) return; shots.go(o, 'now');   // the page's own picture first: its lens and what it looks at turn with the figure, as under a hand
    const T = S.controls.target, F = S.eye.foc, A0 = axes(facing()), A1 = axes(dir), off = [T.x, T.y, T.z].map((x, i) => x - o.p[i]), q = ['r', 'u', 'd'].map(n => dot(off, A0[n])), X = x * L.H / 1000, Y = y * L.H / 1000, w = o.ppm * k, look = o.p.map((x, i) => x + A1.r[i] * (q[0] - X / w) + A1.u[i] * (q[1] + Y / w) + A1.d[i] * q[2]), dist = F / w - q[2];   // a hand moves the eye, not the picture in the window: so the shift goes into the place of the eye, and near and far things lie over each other as they did
    shots.go({ ...o, dir, ppm: F / dist, at: [o.at[0] + X, o.at[1] + Y], look, dist }, 'now'); shots.last = o; shots.mine = false; hear(); mine = true;
  }
}

// ---- the row under the words -------------------------------------------------------------------------------------------------
async function copy(t){ try { await navigator.clipboard.writeText(t); return true; } catch { const e = h('textarea', { style: { position: 'fixed', opacity: '0' }, readonly: true }); e.value = t; document.body.append(e); e.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* said below */ } e.remove(); return ok; } }
let back = 0;
act.share = async b => {
  const url = linkTo(); if(L.ph && navigator.share) try { return void await navigator.share({ title: document.title, url }); } catch(e){ if(e.name === 'AbortError') return; }
  if(!await copy(url)) return shell.tell('没能复制，请从地址栏里复制'); b.textContent = '链接已复制'; shell.live('链接已复制'); clearTimeout(back); back = setTimeout(() => { for(const x of document.querySelectorAll('.share')) x.textContent = '分享这一页'; }, 2000);
};
const row = p => { if(!p || p.lay !== 'words' || p.waiting || p.dead || /^(quiz|lost)$/.test(p.word)) return; const e = $('#text > div:not(.gone)'); if(!e || e.querySelector('.share, .wait') || !e.querySelector('h1, .say')) return; e.append(h('button', { class: 'share', data: { act: 'share' } }, '分享这一页')); shell.measure(); };
shell.on('words', p => { row(p); name(); }).on('head', name).on('shown', p => { name(); put(p); });
