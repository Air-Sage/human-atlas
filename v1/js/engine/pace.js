// Keeps the picture fluent on slow machines. After a picture the graphics card is asked when it was done with it; from that follows what a
// picture in full size costs here, and which size it may have while something moves. Pictures at rest are measured too, so the size is right from
// the first moment of a movement and does not have to be found by stuttering. At rest everything is always drawn in full size.
// At best 60 pictures a second with little loss, else 30: a dense screen gives up more points than a coarse one before that can be seen.
export const STEPS = [1, .85, .72, .6, .5];
const FIX = .3, share = q => FIX + (1 - FIX) * q * q;   // part of the cost that does not depend on the size
const FAST = 14, SLOW = 28;                             // ms a picture may take for 60 and for 30 a second, with some air

export class Pace {
  constructor(gl){ this.gl = gl; this.reset(); this.patience = 90; }
  // forget what was measured: another scene, another window
  reset(){ this.c = []; this.still = 0; this.scale = 1; this.rough = 1; this.up = this.down = 0; this.skip = 2; }
  get cost(){ const a = this.c.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; }
  // the size a picture may have, given its cost in full size; pr: points of the card per point of the page
  need(c, pr){
    if(!c) return 1; const soft = Math.max(.6, Math.min(.85, 1.2 / pr)), hard = Math.max(.5, Math.min(.72, .85 / pr));
    for(const s of STEPS) if(s >= soft - .01 && c * share(s) <= FAST) return s; for(const s of STEPS) if(s >= hard - .01 && c * share(s) <= SLOW) return s; return STEPS.findLast(s => s >= hard - .01);
  }
  // a movement begins
  start(pr){ const c = Math.max(this.still, this.cost); if(c) this.scale = this.need(c, pr); this.up = this.down = 0; this.rough = 1; this.strain(c); }
  // while it lasts: smaller after two slow pictures, larger only when it has been easy for a while; whoever has to go back waits longer the next time
  tick(now, pr){
    if(!this.fresh) return; this.fresh = false; const c = this.cost, lo = this.need(c / 1.12, pr), hi = this.need(c * 1.2, pr);
    if(lo < this.scale){ this.up = 0; if(++this.down >= 2){ this.down = 0; if(now - this.rose < 4000) this.patience = Math.min(4000, this.patience * 3); this.scale = lo; } }
    else if(hi > this.scale){ this.down = 0; if(++this.up >= this.patience){ this.up = 0; this.rose = now; this.scale = STEPS[STEPS.indexOf(this.scale) - 1] || 1; } } else this.up = this.down = 0; this.strain(c);
  }
  // when even the smallest size is too slow, the shapes may be a little coarser while they move
  strain(c){ const over = c * share(this.scale) / SLOW, r = over > 2 ? 6 : over > 1.15 ? 3 : 1; if(r > this.rough) this.rough = r; }
  // called right after a picture was handed over; q: its size, gap: ms since the last one while pictures follow each other, else 0
  watch(q, gap){
    const gl = this.gl; if(this.busy || !gl.fenceSync || document.hidden) return; if(this.skip > 0){ this.skip--; return; } const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if(!s) return; gl.flush(); this.busy = true; const t0 = performance.now(), c = this.c;
    const look = () => { if(gl.isContextLost()){ this.busy = false; return; } const t = performance.now() - t0, r = gl.clientWaitSync(s, 0, 0); if(r === gl.TIMEOUT_EXPIRED && t < 500) return void setTimeout(look, 1); gl.deleteSync(s); this.busy = false; if(c !== this.c) return;
      const v = (gap > 4 ? Math.min(t, gap) : t) / share(q); if(!gap && q === 1) this.still = v; c.push(v); if(c.length > 5) c.shift(); this.fresh = true; };   // pictures that queue up look slower than they are: then the pace itself tells
    setTimeout(look, 1);
  }
}
