// Keeps the picture fluent on slow machines, and in full sharpness on all others. What counts is only whether pictures are missed: the time from one picture to the
// next, held against the rhythm of the screen. What a picture costs on the graphics card says little, for a card that is not pressed runs at a low clock and looks slow.
// A single missed picture never counts (memory being tidied, something being loaded). At rest everything is always drawn in full size.
// At best 60 pictures a second; where the smallest size cannot hold that, 30, and then again as large as 30 allow.
export const STEPS = [1, .85, .72, .6, .5];
const LATE = 1.4, NEAR = 10, WITHIN = 1000, EASY = 1000;   // a picture is missed after 1.4 beats; two within ten pictures are a stumble, two stumbles within a second a step down; a second without a miss a step up

export class Pace {
  constructor(gl){ this.gl = gl; this.reset(); }
  // forget everything: another scene, another window
  reset(){ this.scale = 1; this.rough = 1; this.half = false; this.wait = EASY; this.rose = -1e9; this.still = 0; this.skip = 2; this.beats = []; this.beat = 16.7; this.pause(); }
  pause(){ this.n = 0; this.miss = -99; this.stumble = -1e9; this.good = 0; this.since = 0; }
  floor(pr){ return STEPS.findLast(s => s >= Math.max(.5, Math.min(.72, .85 / pr)) - .01); }
  // a movement begins, with the size that was right for the last one. Only a card that needs several beats for one picture at rest starts smaller at once
  start(pr){ this.pause(); if(this.scale === 1 && this.still > 60) this.scale = STEPS.find(s => s <= this.floor(pr) || this.still * .6 * (.3 + .7 * s * s) <= 28); }
  // before every picture of it; gap: ms since the last one while pictures follow each other, else 0
  tick(now, pr, gap){
    if(!gap) return void (this.since = this.since && now); this.n++; if(!this.since) this.since = now;
    if(gap < 24){ const b = this.beats; b.push(gap); if(b.length > 40) b.shift(); if(b.length > 12 && this.n % 8 === 0) this.beat = Math.max(16.6, b.slice().sort((x, y) => x - y)[b.length >> 2]); }   // a screen with 120 beats is treated like one with 60: sharpness is worth more there
    const b = this.half ? 2 * this.beat : this.beat; this.good = gap < LATE * this.beat ? this.good + 1 : 0; if(this.half && this.good > 90) this.half = false;
    if(gap > LATE * b){ this.since = now; if(this.n - this.miss < NEAR){ this.miss = -99; if(now - this.stumble < WITHIN){ this.stumble = -1e9; this.less(now, pr); } else this.stumble = now; } else this.miss = this.n; }
    else if((this.scale < 1 || this.rough > 1) && now - this.since > this.wait){ this.since = this.rose = now; if(this.rough > 1) this.rough = this.rough > 3 ? 3 : 1; else this.scale = STEPS[STEPS.indexOf(this.scale) - 1] || 1; }
  }
  // smaller; at the smallest size half the rhythm will do; when that is missed too, the shapes may be a little coarser while they move. Whoever has just been larger waits longer the next time
  less(now, pr){ if(now - this.rose < 3000) this.wait = Math.min(16000, this.wait * 2.5); if(this.scale > this.floor(pr) + .01) this.scale = STEPS[STEPS.indexOf(this.scale) + 1]; else if(!this.half) this.half = true; else this.rough = this.rough > 1 ? 6 : 3; }
  // called right after a picture was handed over: how long the card takes for one at rest in full size
  watch(q, gap){
    const gl = this.gl; if(gap || q < 1 || this.busy || !gl.fenceSync || document.hidden) return; if(this.skip > 0){ this.skip--; return; } const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if(!s) return; gl.flush(); this.busy = true; const t0 = performance.now(), b = this.beats;
    const look = () => { if(gl.isContextLost()){ this.busy = false; return; } const t = performance.now() - t0, r = gl.clientWaitSync(s, 0, 0); if(r === gl.TIMEOUT_EXPIRED && t < 500) return void setTimeout(look, 2); gl.deleteSync(s); this.busy = false; if(b === this.beats) this.still = this.still ? Math.min(this.still * 1.3, t) : t; };
    setTimeout(look, 2);
  }
}
