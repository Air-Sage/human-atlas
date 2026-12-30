// Small helpers for building the page. No name of a state and no text stands here.
export function h(tag, props, ...kids){
  const e = NS.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for(const k in props || {}){ const v = props[k]; if(v === undefined || v === null || v === false) continue;
    if(k === 'class') e.setAttribute('class', v); else if(k === 'style' && typeof v === 'object'){ for(const q in v) q.startsWith('--') ? e.style.setProperty(q, v[q]) : e.style[q] = v[q]; } else if(k.startsWith('on')) e.addEventListener(k.slice(2), v); else if(k === 'data') Object.assign(e.dataset, v); else if(k === 'html') e.innerHTML = v; else if(!NS.has(tag) && k in e && typeof v !== 'string' && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  if(tag === 'button' && !e.hasAttribute('type')) e.type = 'button'; add(e, kids); return e;
}
const NS = new Set(['svg', 'path', 'g', 'use', 'circle', 'rect']);
function add(e, kids){ for(const c of kids){ if(c === null || c === undefined || c === false || c === '') continue; Array.isArray(c) ? add(e, c) : e.append(c.nodeType ? c : document.createTextNode(c)); } }
export const $ = (s, r = document) => r.querySelector(s);
export const fill = (e, ...kids) => { e.replaceChildren(); add(e, kids); return e; };
// the signs are symbols in index.html, 20 × 20: find whole apart cut dive shut say move list back next eye closed half only undo yes call spark set
export const icon = n => h('svg', { class: 'ico', 'aria-hidden': 'true' }, h('use', { href: '#i-' + n }));
// a round picture of pic/ (letters: spec 8.11). Without a file the white disc stands with the first letter of the name
export const url = n => `url(./pic/${n}.webp)`;
// or: the picture that stands in for one that is not there
export const pic = (n, o = {}) => { const e = h('span', { class: 'pic' + (o.class ? ' ' + o.class : ''), style: n ? { backgroundImage: url(n) } : null, 'aria-hidden': 'true' }, !n && o.letter); if(o.or){ const i = new Image(); i.onerror = () => { e.style.backgroundImage = url(o.or); }; i.src = `./pic/${n}.webp`; } return e; };

// lengths in plain Chinese
export function len(m, d = 2){ const f = v => String(+v.toPrecision(d)); const a = Math.abs(m); return a >= 1 ? f(m) + ' 米' : a >= .01 ? f(m * 100) + ' 厘米' : a >= .001 ? f(m * 1e3) + ' 毫米' : a >= 1e-6 ? f(m * 1e6) + ' 微米' : f(m * 1e9) + ' 纳米'; }
export function volume(cm3, d = 2){ const f = v => String(+v.toPrecision(d)); return cm3 >= 1000 ? f(cm3 / 1000) + ' 升' : cm3 >= 1 ? f(cm3) + ' 毫升' : f(cm3 * 1000) + ' 立方毫米'; }
export const many = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
export const mb = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const store = { get(k){ try { return localStorage.getItem('atlas-' + k); } catch { return null; } }, set(k, v){ try { v === null ? localStorage.removeItem('atlas-' + k) : localStorage.setItem('atlas-' + k, v); } catch {} } };
export const coarse = () => matchMedia('(pointer: coarse)').matches;
// phones and computers with little memory get the body with a third of the triangles; ?lite=1 and ?lite=0 force it for tests
export const light = () => { const q = new URLSearchParams(location.search).get('lite'); return q ? q === '1' : coarse() && Math.min(screen.width, screen.height) < 700 || (navigator.deviceMemory || 8) <= 4; };
// 少一点: the system asks for it, or the reader did in 设置 (store key motion: less)
export const calm = () => store.get('motion') === 'less' || matchMedia('(prefers-reduced-motion: reduce)').matches;
