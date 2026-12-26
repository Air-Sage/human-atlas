// The finder's numbers, packed. The finder knows 61,000 ways of asking and 25,000 sentences; a Map or a Set for each of them took 230 MB. Here every token (one sign, a pair of signs,
// a Latin word, a number) is a whole number, and what belongs to tokens, phrasings and entries lies in plain arrays of numbers: a list of lists is one long row and the places where each begins.
const isHan = c => c >= 0x3400 && c <= 0x9fff;
// a row of numbers that grows
export class Row { constructor(T, n = 4096){ this.a = new T(n); this.n = 0; } push(v){ if(this.n === this.a.length){ const b = new this.a.constructor(this.n * 2); b.set(this.a); this.a = b; } this.a[this.n++] = v; } done(){ return this.a.length === this.n ? this.a : this.a.slice(0, this.n); } }

// token → number, in the order in which they came
export class Tokens {
  constructor(bits = 18){ this.size = 0; this.bits = bits; this.at = new Int32Array(1 << bits); this.key = new Uint32Array(1 << bits - 1); this.long = new Map(); this.word = new Map(); }
  slot(k){ const m = this.at.length - 1, K = this.key, A = this.at; let h = Math.imul(k ^ k >>> 15, 0x9e3779b1) >>> 32 - this.bits; while(A[h] && K[A[h] - 1] !== k) h = h + 1 & m; return h; }
  // k: the signs of a token of one or two signs as one number
  find(k){ return this.at[this.slot(k)] - 1; }
  put(k){ const h = this.slot(k); if(this.at[h]) return this.at[h] - 1; const i = this.size; this.next(k); this.at[h] = i + 1; if(this.size > this.at.length * .7){ this.bits++; this.at = new Int32Array(1 << this.bits); for(let j = 0; j < this.size; j++) if(this.key[j]) this.at[this.slot(this.key[j])] = j + 1; } return i; }
  next(k){ if(this.size === this.key.length){ const b = new Uint32Array(this.size * 2); b.set(this.key); this.key = b; } this.key[this.size++] = k; }
  get(t){ const n = t.length; return n === 2 ? this.find(t.charCodeAt(0) * 65536 + t.charCodeAt(1)) : n === 1 ? this.find(t.charCodeAt(0)) : n ? this.long.get(t) ?? -1 : -1; }
  add(t){ const n = t.length; if(n === 2) return this.put(t.charCodeAt(0) * 65536 + t.charCodeAt(1)); if(n === 1) return this.put(t.charCodeAt(0)); let i = this.long.get(t); if(i === undefined){ this.long.set(t, i = this.size); this.word.set(i, t); this.next(0); } return i; }
  text(i){ const k = this.key[i]; return k ? k < 65536 ? String.fromCharCode(k) : String.fromCharCode(k >>> 16, k & 65535) : this.word.get(i); }
  // the tokens of a text, in the order of grams() in finder.js: every sign and the pair it begins, then the Latin words and numbers. f(number of the token), add: new ones are taken in; pairs: only what has more than one sign
  each(s, f, add, pairs){
    let lat = false; for(let i = 0, n = s.length; i < n; i++){ const c = s.charCodeAt(i); if(!isHan(c)){ if(c >= 97 && c <= 122 || c >= 48 && c <= 57) lat = true; continue; } if(!pairs) f(add ? this.put(c) : this.find(c)); if(i + 1 < n){ const d = s.charCodeAt(i + 1); if(isHan(d)) f(add ? this.put(c * 65536 + d) : this.find(c * 65536 + d)); } }
    if(lat) for(const m of s.matchAll(/[a-z][a-z0-9]*|\d+/g)) if(!pairs || m[0].length > 1) f(add ? this.add(m[0]) : this.get(m[0]));
  }
}
// a list of numbers for each of n things: begin[i] to begin[i + 1] in row
export class Lists {
  constructor(begin, row){ this.begin = begin; this.row = row; }
  of(i){ return i < 0 || i + 1 >= this.begin.length ? [] : this.row.subarray(this.begin[i], this.begin[i + 1]); }
  // which of the lists hold the number v: the same the other way round
  turn(n){ const { begin, row } = this, b = new Uint32Array(n + 1), r = new Uint32Array(row.length), m = begin.length - 1; for(let k = 0; k < row.length; k++) b[row[k] + 1]++; for(let v = 0; v < n; v++) b[v + 1] += b[v]; const at = b.slice(0, n); for(let i = 0; i < m; i++) for(let k = begin[i]; k < begin[i + 1]; k++) r[at[row[k]]++] = i; return new Lists(b, r); }
}
const hash = s => { let h = 0x811c9dc5; for(let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h ^ h >>> 15; };
// text → numbers without keeping the text: only its hash. is(number, text) says whether the text really belongs to the number
export class Hashed {
  constructor(is, n = 1 << 16){ this.is = is; let b = 1; while(b < n) b *= 2; this.head = new Int32Array(b); this.next = new Row(Int32Array); this.hash = new Row(Int32Array); this.val = new Row(Int32Array); this.next.push(0); this.hash.push(0); this.val.push(0); }
  put(t, v){ const h = hash(t), b = h & this.head.length - 1; this.next.push(this.head[b]); this.hash.push(h); this.val.push(v); this.head[b] = this.val.n - 1; }
  first(t){ const h = hash(t); for(let j = this.head[h & this.head.length - 1]; j; j = this.next.a[j]) if(this.hash.a[j] === h && this.is(this.val.a[j], t)) return this.val.a[j]; return -1; }
  all(t){ const h = hash(t), L = []; for(let j = this.head[h & this.head.length - 1]; j; j = this.next.a[j]) if(this.hash.a[j] === h && this.is(this.val.a[j], t)) L.push(this.val.a[j]); return L.reverse(); }
}
// notes about things, thrown away when there are too many
export class Notes { constructor(max){ this.max = max; this.m = new Map(); } of(x){ let n = this.m.get(x); if(!n){ if(this.m.size >= this.max) this.m.clear(); this.m.set(x, n = {}); } return n; } }
