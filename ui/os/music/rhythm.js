// STELLATE 88 system software: the RHYTHM CUBE (docs/CUBE.md, part two, step 4, as "Where it stops working" cases 1, 3
// and 7 corrected it). A bar of n steps is read by RANK, not chance: each step has a rank, and density d plays the d
// lowest, so each density holds the one below and the same place gives the same bar every time. The axes are a
// drummer's: X DENSITY (how many hits), Y SYNCOPATION (the ranking moves from the bar's strong beats toward the 3-3-2
// and the off-beats), Z TURN (the whole bar turned, a circle). Corners hold rankings or recipes: METRIC, SYNC, Euclid's
// three numbers (EUCLID k, turned), or a bar's own hits (a pattern of the track); between two corners the ranks mix.
// FEEL is a kernel over the bar: an offset (hundredths of a step) and a weight (dB) a step, two feels mixed. Pure:
// no song, no engine, no drawing; the commands are os/app/notes.js's rhythm.*. Defines window.S88Rhythm.
(function (root) {
'use strict';
const R = /** @type {S88RhythmApi} */ ({});
const mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n;
const clampN = (/** @type {number} */ n) => Math.max(1, Math.min(256, Math.round(n) || 16));
// n's prime factors, smallest first: the bar divides by 2s before 3s (16: 2 2 2 2, 12: 2 2 3, 7: 7)
/** @param {number} n */
const factors = n => { const f = []; let m = n; for (let p = 2; p * p <= m; ++p) while (m % p === 0) { f.push(p); m /= p; } if (m > 1) f.push(m); return f; };
// the order of the bar's metric weight: the step's place written in the bar's divisions, coarsest digit last (for 16
// steps the bit reversal: 0 8 4 12 2 10 6 14 1 ...)
/** @param {number} n */
const digitRev = n => { const fs = factors(n), out = new Array(n).fill(0);
  for (let i = 0; i < n; ++i) { let rest = i, stride = n, r = 0, place = 1; for (const f of fs) { stride /= f; const d = Math.floor(rest / stride); rest -= d * stride; r += d * place; place *= f; } out[i] = r; }
  return out; };
// the farthest step first: each next step the one farthest round the circle from those chosen, ties to `prefer`'s lowest.
// Nested by construction; for 16 steps the metric order exactly
/** @param {number} n @param {number[]} seed @param {number[]} prefer */
const farthest = (n, seed, prefer) => {
  const rank = new Array(n).fill(-1), dist = new Array(n).fill(Infinity); let k = 0;
  const take = (/** @type {number} */ i) => { rank[i] = k++; for (let j = 0; j < n; ++j) { const d = Math.min(mod(j - i, n), mod(i - j, n)); if (d < dist[j]) dist[j] = d; } };
  seed.forEach(i => { if (rank[mod(i, n)] < 0) take(mod(i, n)); });
  if (!k) take(0);
  while (k < n) { let best = -1; for (let i = 0; i < n; ++i) if (rank[i] < 0 && (best < 0 || dist[i] > dist[best] || (dist[i] === dist[best] && prefer[i] < prefer[best]))) best = i; take(best); }
  return rank;
};
/** @type {Map<string, number[]>} */
const memo = new Map();
/** @param {string} id @param {() => number[]} make */
const once = (id, make) => { let r = memo.get(id); if (!r) { r = make(); memo.set(id, r); } return r.slice(); };
R.metric = n => { n = clampN(n); return once('m' + n, () => farthest(n, [0], digitRev(n))); };
// SYNC: the 3-3-2 first (Euclid's 3 in half the bar, doubled: x..x..x. twice over 16 is 0 6 12), then the gaps, the
// weakest steps first
R.syncopated = n => { n = clampN(n); return once('s' + n, () => { const m = R.metric(n), weak = m.map(r => n - r);
  const seed = n < 3 ? [0] : n % 2 === 0 ? R.euclid(n / 2, 3, 0).map(i => 2 * i) : R.euclid(n, 3, 0);
  return farthest(n, seed, weak); }); };
// Euclid's rhythm as euclid.spl writes it: K hits in N steps, turned ROT to the left; the steps it hits
R.euclid = (n, k, rot = 0) => { const out = []; for (let i = 0; i < n; ++i) { const j = mod(i + rot, n); if (Math.floor(j * k / n) !== Math.floor((j - 1) * k / n)) out.push(i); } return k <= 0 ? [] : out; };
// a ranking whose lowest ranks are these steps (in metric order among themselves), then the rest (metric order)
R.fromHits = (hits, n) => { n = clampN(n); const m = R.metric(n), on = new Set(hits.map(h => mod(Math.round(h), n)));
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => (on.has(a) ? 0 : 1) - (on.has(b) ? 0 : 1) || m[a] - m[b]);
  const rank = new Array(n).fill(0); order.forEach((i, r) => { rank[i] = r; }); return rank; };
// a corner by name: METRIC, SYNC, EUCLID k [turn], or a list of steps (a bar's hits); null when it is none of those
R.corner = (spec, n) => {
  n = clampN(n);
  if (Array.isArray(spec)) return R.fromHits(spec, n);
  const w = String(spec == null ? 'METRIC' : spec).trim().toUpperCase().split(/\s+/);
  if (w[0] === 'METRIC' || w[0] === '') return R.metric(n);
  if (w[0] === 'SYNC') return R.syncopated(n);
  if (w[0] === 'EUCLID' && Number.isFinite(+w[1])) return R.fromHits(R.euclid(n, Math.max(0, Math.min(n, Math.round(+w[1]))), Math.round(+w[2] || 0)), n);
  return null;
};
// two rankings mixed: each step's rank the weighted sum (ties to A's order), F 0..1
R.mix = (a, b, f) => { const n = a.length, g = Math.max(0, Math.min(1, +f || 0)), sc = a.map((r, i) => (1 - g) * r + g * (b[i] == null ? r : b[i]));
  const order = a.map((_, i) => i).sort((p, q) => sc[p] - sc[q] || a[p] - a[q]); const rank = new Array(n).fill(0); order.forEach((i, r) => { rank[i] = r; }); return rank; };
// the bar turned T steps later (a circle: step n is step 0)
R.turn = (rank, t) => { const n = rank.length, out = new Array(n).fill(0); rank.forEach((r, i) => { out[mod(i + t, n)] = r; }); return out; };
// the cube's axes in steps: X 0..127 the number of hits (0 none, 127 every step), Z 0..127 a turn (a wrapped axis:
// step k of n at 128k/n)
R.density = (x, n) => Math.max(0, Math.min(n, Math.round(x * n / 127)));
R.turnOf = (z, n) => mod(Math.round(z * n / 128), n);
// the ranking a place reads: corners A (SYNCOPATION 0) and B (127) mixed, then turned
R.rankAt = (cube, at) => { const n = clampN(cube.n), A = R.corner(cube.a, n) || R.metric(n), B = R.corner(cube.b == null ? 'SYNC' : cube.b, n) || R.syncopated(n);
  return R.turn(R.mix(A, B, (+at[1] || 0) / 127), R.turnOf(+at[2] || 0, n)); };
// the bar a place plays: its steps, in order
R.read = (cube, at) => { const n = clampN(cube.n), d = R.density(+at[0] || 0, n), rank = R.rankAt(cube, at); const out = []; for (let i = 0; i < n; ++i) if (rank[i] < d) out.push(i); return out; };
// the place nearest a bar: its density exact, the syncopation and turn that miss the fewest steps (ties: less
// syncopated, less turned)
R.nearest = (hits, cube) => {
  const n = clampN(cube.n), on = new Set(hits.map(h => mod(Math.round(h), n))), x = Math.round(on.size * 127 / n), turns = n <= 64 ? n : 64;
  let best = { at: [x, 0, 0], miss: Infinity };
  for (let t = 0; t < turns; ++t) { const z = Math.round(128 * Math.round(t * n / turns) / n) % 128;
    for (let y = 0; y <= 128; y += 4) { const yy = Math.min(127, y), got = R.read(cube, [x, yy, z]); let miss = 0; for (const s of got) if (!on.has(s)) ++miss;
      if (miss < best.miss) best = { at: [x, yy, z], miss }; } if (!best.miss) break; }
  return best;
};
// ---- FEEL: a kernel over the bar, a step's offset in hundredths of a step (the note's o, -50..50) and its weight in
// dB. Two feels mix (offsets in time, weights in dB). They add to the song's SWING and the track's LATE and HUMAN,
// which still play. A step is a sixteenth here (four a beat)
/** @type {Record<string, (i: number) => [number, number]>} */
const FEEL = {
  STRAIGHT: () => [0, 0],
  SWING: i => i % 2 ? [33, -3] : [0, 0],                                   // (every other step a triplet late, softer)
  PUSH: i => i % 2 ? [-12, -2] : i % 4 === 2 ? [-6, -1] : [0, 0],           // (the off-beats early: ahead of the beat)
  'LAID BACK': i => i % 16 === 0 ? [0, 0] : i % 8 === 4 ? [15, 0] : [6, -1], // (all behind the one, the backbeat most)
  ACCENT: i => [0, i % 16 === 0 ? 0 : i % 4 === 0 ? -2 : i % 2 === 0 ? -5 : -8], // (louder on the stronger steps)
};
R.FEELS = Object.keys(FEEL);
R.feel = (a, b, f, n) => { const A = FEEL[a] || FEEL.STRAIGHT, B = FEEL[b] || A, g = Math.max(0, Math.min(1, +f || 0)), off = [], db = [];
  for (let i = 0; i < clampN(n); ++i) { const p = A(i), q = B(i); off.push((1 - g) * p[0] + g * q[0]); db.push((1 - g) * p[1] + g * q[1]); }
  return { off, db }; };
// a hit's timing and velocity under a feel: the offset rounded, the velocity from 100 (120 accented) by the weight
R.feelNote = (feel, step, accent) => { const i = mod(step, feel.off.length);
  return { o: Math.max(-50, Math.min(50, Math.round(feel.off[i]))), v: Math.max(1, Math.min(127, Math.round((accent ? 120 : 100) * Math.pow(10, feel.db[i] / 20)))) }; };
// Grids count in song sixteenths. A cycle is also the portable snapshot
// stored with a stroke. A dot's weight multiplies the velocity of the pen.
const groups = {
  straight: ['','d','t','q'].flatMap(s=>['1','2','4','8','16','32'].map(d=>'1/'+d+s)).concat('offbeat','backbeat'),
  swung: ['swing55','swing60','swing65','shuffle','swing70','shuffle16','gallop','reverse-gallop','charleston'],
  world: ['son-32','son-23','rumba-32','rumba-23','tresillo','cinquillo','bossa','samba','cascara','bell-68','gahu','shiko','soukous'],
  drums: ['dembow','boom-bap','two-step','break-kick','break-snare','half-time']
};
R.grids=groups;
// Pulse positions, pulse count, number of written bars, accented pulses.
// See docs/HANDWRITING.md for orientations and the chosen drum parts.
/** @type {Record<string,[number[],number,number,number[]]>} */
const patterns={
  'son-32': [[0,3,6,10,12],16,2,[0,10]],
  'rumba-32': [[0,3,7,10,12],16,2,[0,10]],
  tresillo: [[0,3,6],8,1,[0]],
  cinquillo: [[0,2,3,5,6],8,1,[0,5]],
  bossa: [[0,3,6,10,13],16,1,[0,10]],
  samba: [[0,3,4,7,8,11,12,15],16,1,[4,12]],
  cascara: [[0,2,4,5,7,8,10,11,13,15],16,2,[0,4,7,11,13]],
  'bell-68': [[0,2,4,5,7,9,11],12,2,[0,7]],
  gahu: [[0,3,6,10,14],16,1,[0,10]],
  shiko: [[0,4,6,10,12],16,1,[0,10]],
  soukous: [[0,3,6,10,11],16,1,[0,10]],
  dembow: [[3,6,11,14],16,1,[6,14]],
  'boom-bap': [[0,6,8],16,1,[0,8]],
  'two-step': [[0,10],16,1,[0]],
  'break-kick': [[0,2,7,10],16,1,[0,10]],
  'break-snare': [[4,9,12,15],16,1,[4,12]],
  'half-time': [[8],16,1,[8]],
  charleston: [[0,3],8,1,[0]]
};
for(const kind of ['son','rumba']) {
  const turn=(/** @type {number[]} */ a)=>a.map(x=>(x+8)%16).sort((a,b)=>a-b);
  const p = patterns[kind+'-32'];
  if (!p) continue;
  const [h,n,b,w]=p;
  patterns[kind+'-23']=[turn(h),n,b,turn(w)];
}
/** @param {string} id */
function subdivision(id) {
  const part=/^1\/(1|2|4|8|16|32)([dtq]?)$/.exec(id);
  return part ? 16/+(part[1] || 1)*(part[2]==='d'?1.5:part[2]==='t'?2/3:part[2]==='q'?4/5:1) : 0;
}
R.regular=(each,bar)=>{
  const id=groups.straight.find(key=>Math.abs(subdivision(key)-each)<1e-7);
  return id?R.cycle(id,bar):{id:'grid',period:each,hits:[0],weights:[1]};
};
R.cycle=(id,bar,k=3,n=8,turn=0)=>{
  if (!(bar>0 && bar<=512)) return null;
  let period=bar;
  /** @type {number[]} */
  const hits=[];
  /** @type {number[]} */
  const weights=[];
  const hit=(/** @type {number} */ x,accent=false)=>{ if(x<period-1e-7) { hits.push(x); weights.push(accent?1.18:1); } };
  const each=subdivision(id);
  if (each) {
    // Dotted and long values carry across the bar. Short values restart.
    if (each>bar || /[dtq]$/.test(id) && Math.abs(bar/each-Math.round(bar/each))>1e-6) period=each*Math.ceil(bar/each);
    for(let i=0;i*each<period-1e-7;++i) hit(i*each);
  } else if(id==='euclid') {
    if (![n,k,turn].every(Number.isInteger)||n<1||n>64||k<1||k>n) return null;
    R.euclid(n,k,turn).forEach((x,i)=>hit(x*bar/n,!i));
  } else if(Object.hasOwn(patterns,id)) {
    const pat = patterns[id];
    if (!pat) return null;
    const [on,count,bars,strong]=pat;
    period=bars*bar;
    for(const x of on) hit(x*period/count,strong.includes(x));
  } else if(id==='backbeat') {
    period=16; hit(4); hit(12);
  } else if(id==='offbeat') {
    period=4; hit(2);
  } else if(groups.swung.includes(id)) {
    const unit=id==='shuffle16'?2:4;
    for(let x=0;x<bar;x+=unit) {
      hit(x,true);
      if(id.endsWith('gallop')) { hit(x+(id==='gallop'?2:1)); hit(x+(id==='gallop'?3:2)); }
      else hit(x+unit*(id.startsWith('swing')?+id.slice(5)/100:2/3));
    }
  } else return null;
  // Different wheel settings can produce the same attacks. Keep the controls too.
  return {id,period,hits,weights,...(id==='euclid'?{n,turn:mod(turn,n)}:{})};
};
// First attack at or beyond a position, indexed across repeats.
function lower(/** @type {BeatGrid} */ g, /** @type {number} */ at) {
  const pass=Math.floor(at/g.period), x=at-pass*g.period;
  let a=0,b=g.hits.length;
  while(a<b) { const i=(a+b)>>>1; if((g.hits[i] ?? 0)<x-1e-7) a=i+1; else b=i; }
  return pass*g.hits.length+a;
}
function beat(/** @type {BeatGrid} */ g, /** @type {number} */ i) {
  const n=g.hits.length, j=mod(i,n);
  return {at:Math.floor(i/n)*g.period+(g.hits[j] ?? 0),weight:g.weights[j] ?? 1};
}
R.nearBeat=(g,x,dir=0)=>{
  const i=lower(g,x+(dir>0?1e-6:0)), b=beat(g,i);
  if(dir>0||i<=0) return b;
  const a=beat(g,i-1);
  return dir<0||x-a.at<b.at-x?a:b;
};
R.beats=(g,from,to,limit=65536)=>{
  const end=lower(g,to), out=[];
  for(let i=lower(g,from);i<end && out.length<limit;++i) out.push(beat(g,i));
  return out;
};
root.S88Rhythm = R;
if (typeof module !== 'undefined' && module.exports) module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
