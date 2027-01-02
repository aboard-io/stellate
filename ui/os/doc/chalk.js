// What is drawn on the sheet of the Handwriting room (docs/HANDWRITING.md), and the notes it is. A track has a drawing of its
// own, and a lock (lock.js). Pen edits write real pattern notes.
// Playback and export always read the pattern.
//   chalk   { how: 'slide' | 'keys', hide, strokes, put: [bar, bars, ...] }
//   stroke  { k: 0 line, 1 dots, 2 shade, 3 scribble; m: [x, y, p, ...]; q: how far it is straightened, 0..100 }
//           x in 1/32 of a sixteenth from the start of the song (pattern start when parked); y in cents (6000 is C4), and on drums in 1/100 of a line of
//           the kit, counted from its first pad; p how hard, 1..127
(function (root) {
'use strict';
const O = root.S88Ops || require('./ops.js'), K = root.S88Lock || require('./lock.js');
const Cells = () => root.S88Cells || require('./cells.js'), Music = () => root.S88CellMusic || require('./cell-music.js');
const M = () => root.S88;
const FINE = 32, KINDS = ['line', 'dots', 'shade', 'scribble'], MOST = 1200, POINTS = 12000, LONG = 400, FAR = 512 * 256 * 64 * 16 * FINE;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), mix = (a, b, f) => a + (b - a) * f;
const INK = { how: 'slide', hide: 0, strokes: [], put: [], lines: [] };
const of = tr => ({ ...INK, ...tr?.chalk });
const drawn = s => s.tracks.flatMap((tr, t) => (tr.chalk && tr.mode !== 4 ? [t] : []));

// ======================================================================= the hand
/** the points as [x in sixteenths, y, p] */
const points = q => { const l = []; for (let i = 0; i < q.m.length; i += 3) l.push([q.m[i] / FINE, q.m[i + 1], q.m[i + 2]]); return l; };
const flat = l => l.flatMap(([x, y, p]) => [clamp(Math.round(x * FINE), 0, FAR), clamp(Math.round(y), 0, 12800), clamp(Math.round(p), 1, 127)]);
/** as few points as draw the same line. size: how much of x, y and p is nothing */
function thin(l, size) {
  if (l.length < 3) return l;
  const keep = new Uint8Array(l.length), todo = [[0, l.length - 1]];
  keep[0] = keep[l.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), A = l[a], B = l[b], d = size.map((u, j) => (u ? (B[j] - A[j]) / u : 0)), all = d.reduce((x, v) => x + v * v, 0);
    let far = 0, at = -1;
    for (let i = a + 1; i < b; ++i) {
      const e = size.map((u, j) => (u ? (l[i][j] - A[j]) / u : 0)), f = all ? clamp(e.reduce((x, v, j) => x + v * d[j], 0) / all, 0, 1) : 0;
      const off = e.reduce((x, v, j) => x + (v - f * d[j]) ** 2, 0);
      if (off > far) { far = off; at = i; }
    }
    if (far > 1) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return l.filter((_, i) => keep[i]);
}
/** a list of points thinned until there are no more than MANY */
function fewer(l, size, many) { let out = thin(l, size); for (let k = 2; out.length > many; k *= 1.7) out = thin(l, size.map(u => u * k)); return out; }
/** a mark as it is kept, from what a hand did: [[x, y, p], ...] in sixteenths, cents and 1..127 */
const stroke = (k, l) => ({ k, m: flat(fewer(l, [1 / 24, 4, 5], LONG)) });
/** time only goes on: the points of a line as a tune reads them. A loop's way back is not in it */
function onward(l) { const out = [l[0]]; for (const q of l) if (q[0] > out.at(-1)[0] + 1e-4) out.push(q); return out; }
function sampler(l) {
  let i = 0;
  return x => {
    while (i > 0 && l[i][0] > x) --i;
    while (i < l.length - 2 && l[i + 1][0] <= x) ++i;
    const a = l[i], b = l[i + 1] || a, f = b[0] > a[0] ? clamp((x - a[0]) / (b[0] - a[0]), 0, 1) : 0;
    return [x, mix(a[1], b[1], f), mix(a[2], b[2], f)];
  };
}
/** where the hand turns back, up and down or from side to side: places in the list, with both its ends */
function turns(l) {
  const by = j => {
    const v = l.map(q => q[j]), least = Math.max(j ? 30 : .06, (Math.max(...v) - Math.min(...v)) * .16), out = [0];
    let top = 0, low = 0, way = 0;
    v.forEach((x, i) => {
      if (x > v[top]) top = i;
      if (x < v[low]) low = i;
      if (way <= 0 && x - v[low] > least) { if (way) out.push(low); way = 1; top = i; }
      else if (way >= 0 && v[top] - x > least) { if (way) out.push(top); way = -1; low = i; }
    });
    if (l.length > 1) out.push(l.length - 1);
    return out;
  };
  const up = by(1), side = by(0);
  return side.length > up.length + 1 ? { side: true, at: side } : { side: false, at: up };
}

// ======================================================================= what a mark is, as notes
// A compact four-bar score for a pen. Learn the pulse, accents and number
// of simultaneous pitches from the parent's patterns. Never learn from
// ink. A stroke keeps its own cycle, even when the backing is rewritten.
const brushes = new WeakMap();
/** @param {Song} s @param {number} t @param {number} [turn] @returns {BeatGrid|null} */
function sketch(s,t,turn=0){
  const tr=s.tracks[t], band=s.band;
  if(!tr || tr.mode===4)return null;
  const drum=tr.mode===3, {bar,beat}=root.S88Piece.metre(s);
  if(!Number.isInteger(bar)||bar<1||bar>256)return null;
  const poly=tr.lock?.to==='chord' && tr.chalk?.layers?.[0]?.mono===0;
  const parent=band?.members?.[drum?0:poly?2:3];
  const own=tr.patterns.some(p=>p?.notes?.some(n=>!n.ink));
  const src=(!own && parent>=0 && s.tracks[parent]) || tr;
  const div=M()._internal.DIV_STEPS[src.div??1] || 1;
  const slots=Array.from({length:bar},()=>({count:0,accent:0,voices:0,pads:new Map()}));
  let measures=0;
  for(const pat of src.patterns){
    if(measures>=64)break;
    if(!pat?.len)continue;
    const groups=new Map();
    for(const note of pat.notes||[]){
      if(note.ink || note.v===0 || note.p===0)continue;
      const at=Math.round(note.s*div);
      if(!groups.has(at))groups.set(at,[]);
      groups.get(at).push(note);
    }
    if(!groups.size)continue;
    measures+=Math.ceil(pat.len*div/bar);
    for(const [at,notes] of groups){
      const slot=slots[at%bar];if(!slot)continue;
      slot.count++;
      slot.voices+=notes.length;
      slot.accent+=Math.max(...notes.map((/** @type {Note} */ n)=>n.v||90));
      if(drum)for(const n of notes){
        const pad=M().padOf(src,n.n);
        if(pad>=0 && pad<M().padsOf(tr))slot.pads.set(pad,(slot.pads.get(pad)||0)+1);
      }
    }
  }
  const R=root.S88Rhythm, strong=slots.flatMap((q,i)=>q.count?[i]:[]);
  const rank=R.fromHits(strong,bar), metric=R.metric(bar);
  const seed=(Number(band?.seed)||0)+turn*997+t*71;
  let state=seed|0;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const hits=[],weights=[],parts=[];
  const kick=Math.max(0,tr.kit?.findIndex(p=>/kick|bass drum|^bd/i.test(p?.name||''))??0);
  const hat=Math.max(0,tr.kit?.findIndex(p=>/hat|shaker|ride/i.test(p?.name||''))??0);
  const density=slots.reduce((a,q)=>a+q.count,0)/Math.max(1,measures);
  for(let b=0;b<4;b++){
    const order=slots.map((q,i)=>({
      i, score:q.count/Math.max(1,measures) + (i%beat===0?.65:0) +
        .45*(1-(rank[i]??0)/bar) + (i%(beat/2)===0?.26:0) + .65*random()
    })).sort((a,b)=>b.score-a.score);
    // Leave room for the hand to sing a line over a busy ornamented part.
    const count=clamp(Math.round((density||bar/beat*1.5)*(.75+random()*.4)),1,Math.ceil(bar/beat*1.65));
    const on=new Set(order.slice(0,count).map(o=>o.i));
    for(const [i,q] of slots.entries()){
      if(!drum&&!on.has(i))continue;
      const down=i%beat===0;
      const voices=poly?Math.max(3,Math.round(q.voices/q.count||1)):Math.round(q.voices/q.count||1);
      /** @type {NonNullable<BeatGrid['parts']>[number]} */
      const part={voices:drum?1:clamp(voices,1,6)};
      if(drum){
        // Rank the kit as well as the time slots. At every height the
        // quieter beat is a subset of the louder one.
        const pads=[...q.pads].sort((a,b)=>b[1]-a[1]);
        if(!pads.length)pads.push([down?kick:hat,0]);
        // Keep the often-played voices. A rare fill or crash in a
        // single pattern shouldn't become a permanent layer on every bar.
        const base=pads.findIndex(([pad])=>pad===kick);
        if(down && base>0)pads.unshift(...pads.splice(base,1));
        const limit=down || i%(beat/2)===0 && b===3?2:1;
        part.kit=pads.slice(0,limit).map(([pad,n],j)=>({
          pad, at:down && !j?0:Math.round(100*clamp(.64+.18*(metric[i]??0)/bar-
            .45*n/Math.max(1,measures)+j*.08+random()*.17,.09,.97))/100
        }));
      }
      hits.push(b*bar+i);
      weights.push(clamp((q.accent/q.count||(down?100:76))/92*(.95+.1*random()),.48,1.28));
      parts.push(part);
    }
  }
  return {id:'genre',turn,period:4*bar,hits,weights,parts};
}
/** The implicit brush is for new ink only. Hold and pad editing store
 * an explicit null, so going back to a free line survives a reload.
 * @param {Song} s @param {number} t @returns {BeatGrid|null} */
function brush(s,t){
  const tr=s.tracks[t];
  if(!tr)return null;
  if(tr.lock && 'rhythm' in tr.lock)return tr.lock.rhythm??null;
  if(!s.band?.genre)return null;
  let cache=brushes.get(s);
  if(!cache)brushes.set(s,cache=new Map());
  if(!cache.has(t))cache.set(t,tr.chalk?.strokes.find((/** @type {{lock?:ChalkLock}} */ q)=>q.lock?.rhythm?.id==='genre')?.lock?.rhythm||sketch(s,t));
  return cache.get(t);
}

/** what a mark is read against */
function paper(s, t) {
  const tr = s.tracks[t], ink = of(tr), drum = tr.mode === 3;
  return { s, t, tr, drum, how: ink.how, lock: K.of(tr), rows: drum ? M().padsOf(tr) : 0, slow: 2 }; // One eighth note at every tempo.
}
/** the lock as a mark has it: straightened, it is nearer to its lines and its grid than the rest of the sheet */
function lockOf(P,q) {
  const own=q.lock;
  const pinned='lock' in q && (q.straight || own?.rhythm || P.lock.rhythm);
  const k=pinned ? {...P.lock,grid:own?.grid??1,time:own?.time??0,rhythm:own?.rhythm} : P.lock;
  return q.q ? {...k,pull:Math.max(k.pull,q.q),time:Math.max(k.time,q.q)} : k;
}
/** the lines at a step, asked for along a mark */
function ruled(P, k, from, to) {
  const l = K.spans(P.s, P.tr, k, Math.min(from, to) - 8, Math.max(from, to) + 8);
  let i = 0;
  return at => { while (i > 0 && at < l[i].from) --i; while (i < l.length - 1 && at >= l[i].to - 1e-6) ++i; return l[i] || { lines: [], id: '' }; };
}
const vel = p => clamp(Math.round(p), 1, 127);
/** loudness along a note beside its own: 1 is as it was struck. null: it hardly changes */
function swell(list, start, v) {
  const l = list.map(([x, p]) => [x - start, clamp((Math.max(1, p) / v) ** 1.4, .04, 2)]);
  return l.every(q => Math.abs(q[1] - 1) < .1) ? null : fewer(l, [.25, .04], 60);
}
// Start a grid with its bar, even when a bar is not a multiple of it.
/** @param {ChalkLock} k @param {number} x */
function snap(k,x) {
  if (k.rhythm) return mix(x,root.S88Rhythm.nearBeat(k.rhythm,x).at,k.time/100);
  const origin = Math.floor(x/16)*16;
  return origin + K.quantise(x-origin,k.grid,k.time);
}
// Regular subdivisions have a written duration, even for one-shot pads.
// Patterns and rolls leave rests between their individual strikes.
function drumLength(/** @type {BeatGrid | null | undefined} */ g) {
  return g?.id.startsWith('1/') ? g.hits[1] ?? g.period : 1;
}
/** a dot, or each of a row of them @param {ChalkPaper} P @param {ChalkLock} k @param {number} at @param {number} y @param {number} p @param {number} long @returns {ChalkHit} */
function dot(P, k, at, y, p, long) {
  const on = Math.max(0, snap(k,at));
  if(k.rhythm && k.time) p*=root.S88Rhythm.nearBeat(k.rhythm,at).weight;
  if (P.drum) return { at: on, len: drumLength(k.rhythm), pad: clamp(Math.floor(y / 100), 0, P.rows - 1), v: vel(p) };
  const lines = K.linesAt(P.s, P.tr, k, on);
  return { at: on, len: long, c: tone(P, k, lines, y), v: vel(p) };
}
/** a pitch that is struck: a key's own on a chalk of keys, else drawn to the lines @param {ChalkPaper} P @param {ChalkLock} k @param {Array<{ c: number }>} lines @param {number} y */
function tone(P, k, lines, y) {
  if (!lines.length) return P.how === 'keys' ? Math.round(y / 100) * 100 : y;
  const c = lines[K.nearest(lines, y)]?.c ?? y, off = clamp(y - c, -60, 60) * (1 - k.pull / 100);
  return P.how === 'keys' ? c : c + off;
}
// A line has two handles regardless of the number of attacks. At full snap
// enumerate the actual crossings, never the pointer samples. Shift the
// figure as a unit at weaker snap, preserving its unequal spaces.
/** @typedef {{ s: Song; tr: Track; how: string; drum: boolean; rows: number; slow: number }} ChalkPaper */
/** @typedef {{ to: string; pull: number; grid: number; time: number; steps?:number[]; rhythm?: BeatGrid | null }} ChalkLock */
/** @param {ChalkPaper} P @param {ChalkLock} k @param {Array<[number, number, number]>} l @param {boolean} straight */
function ruledLine(P,k,l,straight) {
  const a=l[0] ?? [0, 0, 100], b=l.at(-1) ?? a, flat=a[1]===b[1];
  const g=k.rhythm, R=root.S88Rhythm;
  const pitch={...k,to:k.to==='free'?'semi':k.to,pull:100};
  const key=(/** @type {number} */ x, /** @type {number} */ y)=>tone(P,pitch,K.linesAt(P.s,P.tr,pitch,x),y);
  if (!g && straight && !P.drum && flat) {
    const from=snap(k,a[0]), to=Math.max(from+.05,snap(k,b[0])), c=key(from,a[1]);
    return {path:[[from,c,a[2]],[to,c,b[2]]],notes:[{at:from,c,len:to-from,v:a[2]}]};
  }
  const cycle=g || {id:'grid',period:k.grid,hits:[0],weights:[1]};
  const near=R.nearBeat(cycle,a[0]).at;
  // A cycle beginning with a rest must keep that rest. In particular,
  // never take a hit from the previous cycle to fill a silent downbeat.
  const origin=Math.floor(a[0]/cycle.period)*cycle.period;
  const rest=near<origin || a[0]===origin && near>origin;
  const offset=rest?0:(a[0]-near)*(1-k.time/100);
  const start=k.time===100?Math.max(0,a[0]-.016):rest?a[0]:near;
  // A pen point is rounded to 1/32 step. Accept that much uncertainty
  // at the boundaries so a tuplet ending exactly at a handle stays out.
  const beats=R.beats(cycle,start,b[0]-offset-.016);
  const f=sampler(l), fixed=flat && !P.drum?key(a[0],a[1]):null;
  const notes=beats.map(({at:x,weight},i)=>{
    const at=x+offset, [,y,p]=f(at), v=vel(p*weight);
    if (P.drum) return {at,pad:clamp(Math.floor((straight?a[1]:y)/100),0,P.rows-1),v,len:drumLength(g)};
    const gap=Math.min(b[0]-at,(beats[i+1]?.at??R.nearBeat(cycle,x,1).at)-x);
    return {at,c:fixed??key(at,y),v,len:Math.max(.05,gap*.82)};
  });
  return {notes,dots:notes,...(straight?{path:l}:{})};
}
/** hits in even time along a line @param {ChalkPaper} P @param {ChalkLock} k @param {Array<[number, number, number]>} l @param {number} each */
function row(P, k, l, each) {
  const f = sampler(l);
  /** @type {ChalkHit[]} */
  const out = [];
  const x0 = l[0]?.[0] ?? 0, x1 = l.at(-1)?.[0] ?? x0;
  for (let x = x0, i = 0; x <= x1 + each * .2 && i < 2048; x += each, ++i) { const [, y, p] = f(Math.min(x, x1)); out.push(dot(P, k, x, y, p, each * .8)); }
  // (two that the grid brought to one place are one)
  return out.filter((q, i) => !i || q.at - (out[i - 1]?.at ?? 0) > .02 || q.pad !== out[i - 1]?.pad);
}
/** @param {ChalkPaper} P @param {ChalkLock} k @param {Array<[number, number, number]>} l @param {{ at: number[]; side?: boolean }} T */
function rolled(P, k, l, T) {
  const n = T.at.length, xs = l.map(q => q[0]), a = Math.min(...xs), b = Math.max(...xs), from = Math.max(0, snap(k,a));
  const to = Math.max(from + .25, snap(k,b)), even = (/** @type {number} */ i) => mix(from, to, i / Math.max(1, n - (T.side ? 0 : 1)));
  const hits = T.at.map((j, i) => {
    const pt = l[j] ?? [0, 0, 100];
    const own = T.side ? even(i) : from + (pt[0] - a) * (to - from) / Math.max(1e-6, b - a);
    return { at: mix(own, even(i), k.time / 100), y: pt[1], p: pt[2] };
  }).slice(0, T.side ? -1 : undefined);
  hits.sort((x, y) => x.at - y.at);
  const gap = (/** @type {number} */ i) => {
    const cur = hits[i]?.at ?? 0;
    return Math.max(.12, (hits[i + 1]?.at ?? cur + (to - from) / Math.max(1, hits.length - 1)) - cur);
  };
  const flatK = { ...k, time: 0, rhythm: null };
  // (a roll on one pad stays on it, however high the hand goes; one that takes in three lines goes from pad to pad)
  const ys = hits.map(h => h.y), one = P.drum && Math.max(...ys) - Math.min(...ys) < 230, middle = ys.reduce((x, y) => x + y, 0) / ys.length;
  return hits.map((h, i) => dot(P, flatK, h.at, one ? middle : h.y, h.p * (P.drum && i % 2 ? .86 : 1), gap(i) * .95));
}
/** a roll spaced in score time (25 hits per second at 120 BPM). A scribble can be as thick as it likes, and a buzz of nearer strokes is a motor.
 *  The last one is always there, for a roll goes to somewhere */
function hands(P, l) {
  const least = .04 * P.slow * 4, out = [];
  l.forEach((z, i) => {
    const last = out.at(-1);
    if (!last || z.at - last.at >= least - 1e-6) out.push({ ...z }); else if (i === l.length - 1) { if (out.length > 1) out.pop(); out.push({ ...z }); } else last.v = Math.max(last.v, z.v);
  });
  out.forEach((z, i) => { if (out[i + 1] && z.pad == null) z.len = Math.max(z.len, (out[i + 1].at - z.at) * .95); });
  return out;
}
/** a line: where it is drawn to, point by point, and the notes it is */
function line(P, k, q, l) {
  const x0 = l[0][0], x1 = l.at(-1)[0], keys = P.how === 'keys';
  const from = Math.max(0, keys ? x0 : snap(k,x0)), to = keys ? x1 : Math.max(from + Math.min(.5, x1 - x0), snap(k,x1));
  const n = clamp(Math.ceil((x1 - x0) * 8), 8, 1600), dx = (x1 - x0) / n, f = sampler(l), raw = Array.from({ length: n + 1 }, (_, i) => f(x0 + i * dx));
  if (k.to === 'free' && q.q) raw.forEach((z, i) => { z[1] = mix(z[1], mix(l[0][1], l.at(-1)[1], i / n), q.q / 100); });
  // the slow line under the quick tremble of the hand: what is drawn to the paper is the slow one, and the tremble rides on it
  const sums = [0]; for (const z of raw) sums.push(sums.at(-1) + z[1]);
  const half = Math.round(P.slow / 2 / dx), slow = raw.map((_, i) => { const h = Math.min(half, i, n - i); return (sums[i + h + 1] - sums[i - h]) / (2 * h + 1); });
  const lines = ruled(P, k, from, to), path = [], h = Math.max(1, Math.round(1 / dx));
  raw.forEach(([, y, p], i) => {
    const at = mix(from, to, i / n), rise = slow[Math.min(n, i + h)] - slow[Math.max(0, i - h)], here = K.going(lines(at).lines, Math.abs(rise) > 30 ? Math.sign(rise) : 0);
    // (where the hand is on its way to another note the slow line is ahead of it, and what is over is no tremble: a tug the wrong way)
    const shake = y - slow[i], going1 = Math.abs(slow[Math.min(n, i + half)] - slow[Math.max(0, i - half)]), calm = clamp((140 - Math.abs(shake)) / 80, 0, 1) * clamp((100 - going1) / 60, 0, 1);
    path.push([at, calm * (K.pull(here, slow[i], k.pull) + shake) + (1 - calm) * K.pull(here, y, k.pull), p]);
  });
  if (!keys) {
    const v = vel(path.reduce((x, z) => x + z[2], 0) / path.length), at = path[0][0], thinned = fewer(path.map(z => [z[0], z[1]]), [.06, 4], 100);
    return { path, notes: [{ at, len: Math.max(.25, to - from), c: path[0][1], bend: thinned.map(z => [z[0] - at, z[1]]), gain: swell(path.map(z => [z[0], z[2]]), at, v), v }] };
  }
  // keys: a new note where the hand is well into the next line, so that one that trembles between two does not chatter
  const own = k.to === 'free' ? { ...k, to: 'semi' } : k, keysAt = ruled(P, own, x0, x1), found = [];
  let cur = null, id = null;
  raw.forEach(([x, , p], i) => {
    const span = keysAt(x), y = slow[i], rise = slow[Math.min(n, i + h)] - slow[Math.max(0, i - h)], here = K.going(span.lines, Math.abs(rise) > 30 ? Math.sign(rise) : 0);
    if (!here.length) return;
    let c = here[K.nearest(here, y)].c;
    if (cur != null && c !== cur && (span.id === id || here.some(z => z.c === cur)) && Math.abs(y - c) + Math.abs(c - cur) * .2 > Math.abs(y - cur)) c = cur;
    if (c !== cur) { const last = found.at(-1); if (last && x - last.x < .2) found.pop(); found.push({ x, y, p }); } else { const z = found.at(-1); z.p = Math.max(z.p, p); if (x - z.x < 1) z.y = y; }
    cur = c; id = span.id;
  });
  const notes = [];
  for (const [i, z] of found.entries()) {
    const at = Math.max(0, snap(k,z.x)), c = tone(P, own, K.linesAt(P.s, P.tr, own, at + .02), z.y), last = notes.at(-1);
    if (last && at - last.at < .05) { last.c = c; continue; }
    if (last) last.len = Math.max(.1, at - last.at);
    notes.push({ at, len: 0, c, v: vel(z.p) });
    if (i === found.length - 1) notes.at(-1).len = 0;
  }
  const end = notes.at(-1); if (end) end.len = Math.max(.5, snap(k,x1) - end.at);
  return { path, notes: notes.filter((z, i) => !i || z.c !== notes[i - 1].c || z.at - notes[i - 1].at > .05) };
}
/** a chord held under the broad side: three lines of the paper, round the hand */
function shade(P, k, l) {
  const x0 = l[0][0], x1 = l.at(-1)[0], from = Math.max(0, snap(k,x0)), to = Math.max(from + .5, snap(k,x1));
  const own = k.to === 'free' ? { ...k, to: 'key' } : k, lines = ruled(P, own, from, to), n = clamp(Math.ceil((x1 - x0) * 4), 2, 2048), f = sampler(l), apart = own.to === 'chord' ? 1 : own.to === 'semi' || own.steps?.length > 12 ? 4 : 2;
  const held = new Map(), done = [], bands = [], loud = [];
  let mid = null, id = null;
  for (let i = 0; i <= n; ++i) {
    const at = mix(from, to, i / n), [, y, p] = f(mix(x0, x1, i / n)), span = lines(at), here = span.lines;
    loud.push([at, p]);
    if (!here.length) continue;
    let j = K.nearest(here, y);
    if (mid != null && span.id === id && j !== mid && Math.abs(y - here[j].c) + Math.abs(here[j].c - here[mid].c) * .2 > Math.abs(y - here[mid].c)) j = mid;
    j = clamp(j, Math.min(apart, here.length - 1), Math.max(0, here.length - 1 - apart));
    if (j !== mid || span.id !== id) {
      const now = [...new Set([j - apart, j, j + apart].filter(z => here[z]).map(z => here[z].c))];
      for (const [c, z] of held) if (!now.includes(c)) { z.len = at - z.at; held.delete(c); done.push(z); }
      for (const c of now) if (!held.has(c)) held.set(c, { at, len: 0, c });
      if (bands.length) bands.at(-1).to = at;
      bands.push({ from: at, to, cs: now });
      mid = j; id = span.id;
    }
  }
  for (const z of held.values()) { z.len = to - z.at; done.push(z); }
  const notes = done.filter(z => z.len > .2).map(z => {
    const l1 = loud.filter(q => q[0] >= z.at - .01 && q[0] <= z.at + z.len + .01), v = vel(l1.reduce((x, q) => x + q[1], 0) / Math.max(1, l1.length));
    return { ...z, v: vel(v * .86), gain: swell(l1, z.at, v) };
  });
  return { bands, loud, notes };
}
/** @param {{lock?:unknown}} q */
const isSketch=({lock})=>!!lock && typeof lock==='object' && 'rhythm' in lock && !!lock.rhythm &&
  typeof lock.rhythm==='object' && 'id' in lock.rhythm && lock.rhythm.id==='genre';
// Sample the gesture at generated attacks, never at pointer frequency.
// Use the song's actual scale/tuning and consult the harmony at each attack.
/** @param {ChalkPaper} P @param {ChalkLock} k @param {Array<[number, number, number]>} l @param {BeatGrid} g */
function phrase(P,k,l,g){
  if(!l.length || !g.parts)return {notes:[],dots:[],path:l};
  const from=l[0]?.[0]??0, to=l.at(-1)?.[0]??0;
  // The height of a kit sketch is intensity, independent of pad order.
  const f=sampler(l);
  const beats=root.S88Rhythm.beats(g,from-.016,to-.016), notes=[];
  const first=g.hits.findIndex(x=>Math.abs(x-mod(beats[0]?.at??0,g.period))<1e-5);
  const scale=P.drum?null:ruled(P,{...k,to:k.to==='free'?'key':k.to},from,to);
  const chords=P.drum?null:ruled(P,{to:'chord'},from,to);
  const {beat}=root.S88Piece.metre(P.s);
  for(const [i,{at,weight}] of beats.entries()){
    if(at<0)continue;
    const part=g.parts[mod(first+i,g.hits.length)];
    const [,y,p]=f(at);
    if(P.drum){
      const height=clamp((y-50)/Math.max(1,100*(Math.min(P.rows,16)-1)),0,1);
      for(const voice of part?.kit||[])if(voice.pad<P.rows && height>=voice.at)
        notes.push({at,pad:voice.pad,len:1,v:vel(p*weight*(.55+height*.59))});
      continue;
    }
    const voices=part?.voices||1, harmony=chords?.(at).lines||[];
    const lines=harmony.length && (voices>1 || at%beat===0 && k.to==='key'&&!k.steps?.length)?harmony:scale?.(at).lines||[];
    const top=K.nearest(lines,y);
    const len=Math.max(.05,Math.min(to-at,(beats[i+1]?.at??root.S88Rhythm.nearBeat(g,at,1).at)-at)*.92);
    for(let j=0;j<voices && j<=top;j++)
      notes.push({at,c:lines[top-j].c,len,v:vel(p*weight*(j?.78:1))});
  }
  return {notes,dots:notes,path:l};
}

/** a mark: { notes, path | bands | dots }. notes: { at, len (sixteenths), c (cents) or pad, v, bend: [[t, cents], ...], gain: [[t, 0..2], ...] } */
function read(P, q) {
  const all = points(q), k = lockOf(P, q), l = onward(all), wide = l.at(-1)[0] - l[0][0], ys = all.map(z => z[1]), high = Math.max(...ys) - Math.min(...ys);
  // A cut already has its time and pitch. Keep the fraction of a pen
  // tick so thirds survive writing to a grid of hundredths.
  if (q.len) {
    const [x,y,p] = all[0];
    const hit = { at:x + (q.fine || 0), len:q.len, v:vel(p) };
    if (P.drum) hit.pad = clamp(Math.floor(y / 100), 0, P.rows - 1);
    else hit.c = y;
    if (q.q) {
      const straight=dot(P,{...k,time:q.q,pull:q.q},hit.at,y,p,q.len);
      straight.len=Math.max(.05,snap({...k,time:q.q},hit.at+hit.len)-straight.at);
      return {notes:[straight],dots:[straight]};
    }
    return { notes: [hit], dots: [hit] };
  }
  if (wide && (q.straight || wide>=.7 && q.k<=1) && q.lock?.rhythm?.parts && k.rhythm?.id==='genre')
    return phrase(P,k,l,k.rhythm);
  if (wide && (q.straight || k.rhythm && q.k===1)) return ruledLine(P,k,l,!!q.straight);
  const small = wide < (P.drum ? .7 : .3) && (P.drum || high < 60 || all.length < 2);
  const roll = q.k === 3 || P.drum && q.k < 2 ? turns(all) : null, rolls = roll && (q.k === 3 ? roll.at.length > 2 : roll.at.length > 4);
  if (rolls) { const notes = rolled(P, k, all, roll); return { notes: hands(P, notes), path: carried(P, all, notes, roll), roll: true }; }
  if (small || l.length < 2 && q.k !== 3) { const p = Math.max(...all.map(z => z[2])), y = P.drum ? (Math.max(...ys) + Math.min(...ys)) / 2 : all[0][1]; const one = dot(P, k, all[0][0], y, p, q.k === 2 ? 4 : 1); return { notes: [one], dots: [one] }; }
  if (P.drum) { const notes = row(P, k, l, q.k === 2 ? k.grid / 2 : k.grid); return { notes, dots: notes, path: l }; }
  if (q.k === 1) { const notes = row(P, k, l, k.grid); return { notes, dots: notes }; }
  if (q.k === 2) return shade(P, k, l);
  return line(P, k, q, l);
}
/** a scribble as it was drawn, carried to where its turns are heard */
function carried(P, all, notes, T) {
  if (T.side || notes.length !== T.at.length) return all;
  const out = [];
  for (let i = 0; i < T.at.length - 1; ++i) {
    const a = T.at[i], b = T.at[i + 1], A = notes[i], B = notes[i + 1], ya = P.drum ? all[a][1] : A.c, yb = P.drum ? all[b][1] : B.c, w = all[b][0] - all[a][0];
    for (let j = a; j < b + (i === T.at.length - 2 ? 1 : 0); ++j) {
      const f = Math.abs(w) > 1e-6 ? clamp((all[j][0] - all[a][0]) / w, 0, 1) : (j - a) / Math.max(1, b - a), g = (j - a) / Math.max(1, b - a);
      out.push([mix(A.at, B.at, f), all[j][1] + mix(ya - all[a][1], yb - all[b][1], g), all[j][2]]);
    }
  }
  return out;
}
// (a mark, a list of chords and a tuning are never changed, always made again: what was read of the same ones stands)
const reads = new WeakMap(), each = new WeakMap();
/** every mark of a track, read: [{ q, i, ...read }] */
function all(s, t) {
  const tr = s.tracks[t], ink = of(tr), key = [tr.lock, ink.how, tr.mode, tr.follow, tr.div, !!tr.patch, tr.kit?.length, tr.snap, tr.tuning, s.tuning, s.ref, s.key, s.scale, s.sections, s.scenes, s.progs], was = reads.get(ink.strokes);
  const fragments=ink.strokes.some(q=>q.fragment);
  if (fragments) key.push(tr.patterns);
  if (was && was.key.every((x, i) => x === key[i])) return was.list;
  const P = paper(s, t);
  const list = ink.strokes.map((q, i) => { let r = each.get(q); if (!r || !r.key.every((x, j) => x === key[j])) each.set(q, r = { key, is: read(P, q) }); return { q, i, ...r.is }; });
  // A fragment has lost the lead-in that set its rhythm and pitch.
  // Draw the clipped curve, but take its handles from the owning turn.
  if (fragments) project(s,t,(_k,id,by,i,turn,start,mark)=>{
    const r=list[i];
    if (!r?.q.fragment || r.q.id!==id || !O.equal(mark.m,r.q.m)) return;
    r.notes=turn.filter(n=>n.ink===id).map(n=>{
      const at=(start+by+n.s+(n.o||0)/100)*divOf(tr);
      const hit={at,len:n.l*divOf(tr),v:n.v};
      if (P.drum) return {...hit,pad:n.n};
      const pitch=K.tuned(s,tr,K.follow(s,tr,at+.01,n.n))??n.n*100;
      return {...hit,c:pitch+(n.x?.b?.[1]||0)*100};
    });
    if (r.dots || r.path && !r.roll) r.dots=r.notes;
  });
  reads.set(ink.strokes, { key, list });
  return list;
}
/** the notes of a track's drawing, in order */
function notes(s, t) {
  const end = root.S88Edits.songBars(s) * 16;
  return all(s, t).flatMap(r => r.notes).filter(z => z.at < end - 1e-6).sort((a, b) => a.at - b.at);
}

// ======================================================================= the notes, in the song
const LOUD = 'VOICE VOLUME', SLIDE = () => M().MOD_SRCS.indexOf('SLIDE');
const divOf = tr => M()._internal.DIV_STEPS[tr.div ?? 1];
/** the step a note is written on, of all the song's: the nearest, for the engine moves a note no more than half a step from its own.
 *  So a hit a moment before a bar is the bar's first, and early */
const due = (s, tr, z) => {
  const last = Math.round(root.S88Edits.songBars(s) * 16 / divOf(tr)) - 1;
  return clamp(Math.round(z.at / divOf(tr)), 0, Math.min(last, z.lastStep ?? last));
};
/** a note as a pattern keeps it: from the pattern's first step, in the track's own steps. Its curves are what was drawn */
function kept(s, tr, z, start) {
  const div = divOf(tr), step = due(s, tr, z) - Math.round(start / div), o = clamp(Math.round(((z.at - start) / div - step) * 100), -50, 50);
  const base = { s: step, o, l: clamp(Math.round(z.len / div * 1000) / 1000, .05, 256), v: z.v, ink: 1 };
  if (z.pad != null) return M().note({ ...base, n: z.pad });
  const w = K.write(s, tr, z.at + .01, z.c); if (!w) return null;
  const x = {}, t = v => Math.round(clamp(v / div, 0, 1000) * 1000) / 1000, r2 = v => Math.round(v * 1000) / 1000;
  if (z.bend) { const b = z.bend.map(([d, c]) => [t(d), r2(clamp((c - z.c + w.off) / 100, -96, 96))]); if (b.some(q => Math.abs(q[1]) > .02)) x.b = b.flat(); }
  else if (Math.abs(w.off) > 2) x.b = [0, r2(w.off / 100)];
  // (SLIDE is a note's own, and the sound's volume listens to it: 0 is silence, 64 as struck, 127 twice that)
  if (z.gain && tr.patch) x.y = z.gain.flatMap(([d, g]) => [t(d), Math.round(clamp(64 + 63 * (g - 1), 0, 127))]);
  return M().note({ ...base, n: w.n, ...Object.keys(x).length ? { x } : {} });
}
/** the sound listens to SLIDE as loudness: ops, none when it does or need not */
function listens(s, t) {
  const p = s.tracks[t].patch, mod = p?.mod || [];
  if (!p || mod.some(r => r.src === SLIDE() && r.dst === LOUD)) return [];
  const i = mod.findIndex(r => !r.src || r.dst === 'OFF'), route = { src: SLIDE(), dst: LOUD, amt: 100, via: 0 };
  if (i < 0 && mod.length >= (M().MAX_ROUTES || 32)) return [];
  return [O.set(['tracks', t, 'patch', 'mod'], i < 0 ? [...mod, route] : mod.map((r, j) => (j === i ? route : r)))];
}
const signatures = new WeakMap();
/** the steps the drawing was written to: drawn notes copied to other bars are a part like any other */
const own = tr => { const { put } = of(tr), spb = Cells().steps(tr); return at => put.some((from, i) => !(i % 2) && at >= from * spb && at < (from + put[i + 1]) * spb); };
function saved(s, t) {
  const tr = s.tracks[t];
  if (!tr.chalk?.strokes?.length && !tr.patterns.some(p=>p.chalk)) return true;
  const list=all(s,t), cached=signatures.get(list);
  if (cached?.patterns===tr.patterns) return cached.saved;
  // Clipping the preview changes its average pressure and duration.
  // Show it only while its attacks coincide with the grid.
  const attack=n=>[n.s,n.o||0,n.n,n.layer||0].join('/');
  const keys=l=>l.map(attack).sort();
  const grid=[];
  for (const c of Cells().clips(s,t)) for (const h of Cells().notes(s,t,c))
    if (h.note.ink && !h.quiet) grid.push({...h.note,s:h.at});
  const written=new Map();
  const end=root.S88Edits.songBars(s)*16;
  for (const r of list) for (const z of r.notes) {
    if (z.at>=end-1e-6) continue;
    const n=kept(s,tr,z,0);
    if (n) {
      n.layer=r.q.layer||0;
      const key=attack(n);
      if (!written.has(key)) written.set(key,n);
    }
  }
  const saved=O.equal(keys([...written.values()]),keys(grid));
  signatures.set(list,{patterns:tr.patterns,saved});
  return saved;
}
// When harmony or lock settings have changed, show the actual pattern
// until a pen edit writes the new interpretation of the line.
const visibleInk = (s,t) => saved(s,t) ? own(s.tracks[t]) : () => false;
/** does a clip of a track (its first sixteenth, its end) have notes that were drawn, and is the drawing still there? */
const inked = (s,t,from,to) => {
  const div=divOf(s.tracks[t]);
  return Cells().clips(s,t).some(c=>Cells().notes(s,t,c)
    .some(h=>h.note.ink && h.at*div>=from && h.at*div<to));
};
// A voice belongs to a pattern, so it keeps its shade on every pass. Reserve
// simultaneous block chords together. The highest free voice goes first.
/** @typedef {{ k: number; m: number[]; len?: number; fine?: number; layer?: number; straight?: number; q?: number; sid?: number; lock?: unknown; source?: { step: number; note: Note; at: number; pitch: number } }} ChalkStroke */
/** @typedef {{ at: number; len: number; v: number; pad?: number; c?: number; i?: number }} ChalkHit */
/** @typedef {{ q: ChalkStroke; i: number; notes: ChalkHit[]; dots?: ChalkHit[]; roll?: boolean; path?: number[][] }} ChalkRead */
/** @typedef {{ hide?: number; mute?: number; mono?: number }} ChalkLayer */
/** @typedef {{ key: unknown[]; list: ChalkRead[]; strokes: ChalkStroke[]; layers: ChalkLayer[]; hits: Map<string, ChalkHit[]>; bands: Set<number>; drawn: boolean; bars: Map<number, ChalkRead[]> }} ChalkBoard */
const assignments = new WeakMap();
/** @param {Pattern} pat @param {boolean} drum @returns {{ map: Map<Note, number>; bands: Set<number>; drum: boolean }} */
function voices(pat,drum) {
  const was=assignments.get(pat);
  if (was?.drum===drum) return was;
  /** @type {Map<Note, number>} */
  const map=new Map();
  /** @type {Set<number>} */
  const bands=new Set();
  /** @type {number[]} */
  const ends=[];
  /** @type {Note[]} */
  const chords=[];
  const at=(/** @type {Note} */ n)=>n.s+(n.o||0)/100;
  const notes=pat.notes.slice().sort((a,b)=>at(a)-at(b)||b.n-a.n);
  for (let i=0;i<notes.length;) {
    const first=notes[i];
    if (!first) break;
    const x=at(first);
    let j=i+1;
    while (j<notes.length) {
      const nj = notes[j];
      if (!nj || at(nj)!==x || nj.l!==first.l) break;
      j++;
    }
    const chord=!drum && j-i>=3 && notes.slice(i,j).every(n=>!n.ink && n.layer==null);
    if (chord) { chords.push(...notes.slice(i,j)); i=j; continue; }
    for (;i<j;i++) {
      const n=notes[i];
      if (!n) continue;
      let layer=n.layer ?? (drum || n.ink ? 0 : undefined);
      if (layer==null) {
        layer=0;
        while ((ends[layer] ?? -Infinity)>x+.00001) layer++;
      }
      if (n.band) bands.add(layer);
      map.set(n,layer);
      ends[layer]=Math.max(ends[layer]||0,x+(n.l||1));
    }
  }
  // A sustained lower voice may begin before the melody enters. Rank
  // inferred parts by register once, before assigning a band or saving IDs.
  if (ends.length>1 && !notes.some(n=>n.layer!=null || n.ink)) {
    const parts=ends.map((_,id)=>({id,total:0,count:0}));
    for (const [n,i] of map) { const p = parts[i]; if (p) { p.total+=n.n; p.count++; } }
    /** @type {number[]} */
    const rank=[];
    parts.sort((a,b)=>b.total/b.count-a.total/a.count).forEach((p,i)=>rank[p.id]=i);
    for (const [n,i] of map) map.set(n,rank[i] ?? i);
  }
  // A band does not make the melody polyphonic elsewhere on the track.
  if (chords.length) {
    const band=bands.values().next().value??ends.length;
    bands.add(band);
    for (const n of chords) map.set(n,band);
  }
  const result={map,bands,drum};
  assignments.set(pat,result);
  return result;
}
/** @param {Pattern} pat @param {boolean} drum */
function layered(pat,drum) {
  const {map,bands}=voices(pat,drum);
  return {...pat,notes:pat.notes.map(n=>{
    const layer=map.get(n) ?? 0;
    return {...n,layer,...(bands.has(layer)?{band:1}:{}),...(layer<4 && !n.vc?{vc:layer+1}:{})};
  })};
}
// Keep grid notes virtual until the user edits them. The source handle is
// transient, and points at one attack in song time, never every use of a slot.
const boards=new WeakMap();
/** @param {Song} s @param {number} t @returns {ChalkBoard} */
function board(s,t) {
  const view=cachedBoard(s,t);
  if (view) return view;
  const work=buildBoard(s,t);
  let step;
  do { step=work.next(); } while (!step.done);
  return step.value;
}
/** @param {Song} s @param {number} t */
function boardKey(s,t) {
  return [s.sections,s.scenes,s.progs,s.tuning,s.ref,s.key,s.scale,s.meter,s.seed,t];
}
/** @param {Song} s @param {number} t @returns {ChalkBoard | null} */
function cachedBoard(s,t) {
  const tr = s.tracks[t];
  const was = tr ? boards.get(tr) : null;
  return was && boardKey(s,t).every((x,i)=>x===was.key[i]) ? was : null;
}
// A long arrangement can have hundreds of thousands of starts. Its
// two-point paths are needed only for notes that actually reach the screen.
class ArrangedNote {
  /** @type {number[][] | undefined} */
  line;
  /** @param {ChalkStroke} q @param {number} i @param {ChalkHit} hit */
  constructor(q,i,hit) { this.q=q; this.i=i; this.notes=[hit]; }
  get path() { return this.line??=points(this.q); }
}
/** @param {Song} s @param {number} t @returns {Generator<void, ChalkBoard, void>} */
function* buildBoard(s,t) {
  const tr=s.tracks[t];
  const key=boardKey(s,t);
  if (!tr) return { key, list: [], strokes: [], layers: [{}], hits: new Map(), bands: new Set(), drawn: false, bars: new Map() };
  const ink=of(tr), drum=tr.mode===3, div=divOf(tr), drawn=saved(s,t);
  /** @type {ChalkRead[]} */
  const list=drawn?all(s,t).slice():[];
  /** @type {ChalkStroke[]} */
  const strokes=list.map(r=>r.q);
  /** @type {ChalkLayer[]} */
  const layers=(ink.layers||[]).slice();
  /** @type {Map<string, ChalkHit[]>} */
  const hits=new Map();
  /** @type {Set<number>} */
  const bands=new Set();
  /** @type {Map<Note, number>} */
  const table=new Map();
  for (const p of tr.patterns) {
    const v=voices(p,drum);
    for (const [n,l] of v.map) table.set(n,l);
    for (const l of v.bands) bands.add(l);
  }
  for (const c of Cells().clips(s,t)) for (const h of Cells().notes(s,t,c,true)) {
    const n=h.note;
    if (h.quiet || drawn && n.ink) continue;
    const at=(h.at+(n.o||0)/100)*div, len=(n.l||1)*div, layer=table.get(n)??n.layer??0;
    const pad=drum?M().padOf(tr,n.n):0;
    const pitch=drum?pad*100+50:K.tuned(s,tr,K.follow(s,tr,at,n.n));
    if (pitch==null) continue;
    /** @type {ChalkStroke} */
    const q=exactHit(at,pitch,n.v||100,len,drum);
    q.layer=layer;
    q.source={step:h.at,note:n,at,pitch};
    /** @type {ChalkHit} */
    const hit=drum?{at,len,v:n.v||100,pad}:{at,len,v:n.v||100,c:pitch};
    /** @type {ChalkRead} */
    const r=drum?{q,i:strokes.length,notes:[hit],dots:[hit]}:new ArrangedNote(q,strokes.length,hit);
    strokes.push(q); list.push(r);
    if (!(list.length%256)) yield;
  }
  let count=Math.max(1,layers.length);
  for (const r of list) {
    if (!(r.i%512)) yield;
    const l=r.q.layer||0;
    count=Math.max(count,l+1);
    if (drum && !layers[l]?.hide) for (const z of r.notes) {
      const k=z.pad+'/'+Math.floor(z.at);
      let bucket = hits.get(k);
      if (!bucket) { bucket = []; hits.set(k, bucket); }
      bucket.push({...z,i:r.i});
    }
  }
  for (let i=0;i<count;i++) layers[i]??={};
  /** @type {Map<number, ChalkRead[]>} */
  const bars=new Map();
  for (const r of list) {
    if (!(r.i%512)) yield;
    if (ink.hide || layers[r.q.layer||0]?.hide) continue;
    const note=r.q.source && r.notes[0], b=note?null:extent(r.q,r);
    const start=note?note.at:b.x0, end=note?note.at+note.len:b.x1;
    for (let i=Math.floor(start/16);i<=Math.floor(end/16);i++) {
      let bucket = bars.get(i);
      if (!bucket) { bucket = []; bars.set(i, bucket); }
      bucket.push(r);
    }
  }
  const result={key,list,strokes,layers,hits,bands,drawn,bars};
  boards.set(tr,result);
  return result;
}
/** @param {Song} s @param {number} t @param {number} from @param {number} to */
function visible(s,t,from,to) {
  const {bars}=board(s,t);
  /** @type {Set<ChalkRead>} */
  const out=new Set();
  const start=Math.floor(from/16), end=Math.floor(to/16);
  if (end-start>bars.size) {
    for (const [i,list] of bars) if (i>=start && i<=end) for (const r of list) out.add(r);
  } else for (let i=start;i<=end;i++) for (const r of bars.get(i)||[]) out.add(r);
  return out;
}
const sounding=new WeakMap();
/** @param {Song} s @returns {Song} */
function played(s) {
  if (sounding.has(s)) return sounding.get(s);
  if (!s.tracks.some(tr=>tr.chalk?.layers?.some((/** @type {ChalkLayer} */ l)=>l.mute))) return s;
  const result={...s,tracks:s.tracks.map(tr=>{
    const layers=tr.chalk?.layers;
    if (!layers?.some((/** @type {ChalkLayer} */ l)=>l.mute)) return tr;
    return {...tr,patterns:tr.patterns.map(p=>{
      const {map}=voices(p,tr.mode===3);
      return {...p,notes:p.notes.filter(n=>!layers[map.get(n) ?? 0]?.mute)};
    })};
  })};
  sounding.set(s,result);
  sounding.set(result,result);
  return result;
}


// Clip in the original integer units (32 per sixteenth). Interpolate pressure
// and pitch at a cut, and start another mark if a scribble doubles back.
/** @param {any} q @param {number} a @param {number} b @param {number} by @param {any[]} out */
function cutStroke(q, a, b, by, out) {
  const m = q.m, inside = (/** @type {number} */ x) => a <= x && x < b;
  let run = /** @type {number[]} */ ([]);
  // Samples on the boundary alone belong to the line that reaches it.
  // A dot or a vertical stroke drawn on the boundary starts the new piece.
  const flush = () => {
    if (run.length && (run.some((x, i) => i % 3 === 0 && x > a + by) || !m.some((x, i) => i % 3 === 0 && x < a))) out.push({ ...q, m: run });
    run = [];
  };
  if (inside(m[0])) run.push(m[0] + by, m[1], m[2]);
  for (let i = 3; i < m.length; i += 3) {
    const x = m[i - 3], y = m[i];
    if (x !== y && Math.min(x,y) < b && Math.max(x,y) > a) {
      for (const edge of x < y ? [a,b] : [b,a]) {
        if (edge <= Math.min(x,y) || edge > Math.max(x,y) || edge === a && edge === Math.max(x,y)) continue;
        const f = (edge - x) / (y - x);
        const sample = (/** @type {number} */ j) => Math.round(m[i+j-3] + f * (m[i+j] - m[i+j-3]));
        run.push(edge + by, sample(1), sample(2));
      }
    }
    if (inside(y)) run.push(y + by, m[i+1], m[i+2]); else flush();
  }
  flush();
}

// A pattern owns its strokes. Notes name a stroke within that pattern.
// The track sheet is just the visible windows, in song coordinates.
const E = () => root.S88Edits;
/** @param {number} x @param {number} n */
const mod = (x,n) => (x % n + n) % n;
const move = (q,by) => ({ ...q, m:q.m.map((v,i) =>
  i%3 ? v : clamp(Math.round(v+by*FINE),0,FAR)) });
const plain = ({ink,...n}) => n;
const bank = () => ({ strokes:[], lines:[], put:[] });
// A pinned rhythm moves with its stroke. The pattern boundary need
// not be a multiple of the rhythm period.
/** @param {BeatGrid} g @param {number} by */
function shiftedGrid(g,by) {
  if (!mod(by,g.period)) return g;
  const hits = g.hits.map((at,i) => ({
    at: mod(at+by,g.period), weight: g.weights[i] ?? 1, i
  })).sort((a,b) => a.at-b.at);
  const {parts}=g;
  return { ...g, hits:hits.map(h=>h.at), weights:hits.map(h=>h.weight),
    ...(parts?{parts:hits.map(h=>parts[h.i]??{voices:1})}:{}) };
}
function stamp(sheet,q,line,by,ids) {
  const g = q.lock?.rhythm;
  if (g && by) q.lock = { ...q.lock, rhythm:shiftedGrid(g,by) };
  if (q.sid && line) {
    if (!ids.has(q.sid)) {
      let id = q.sid;
      while (sheet.lines.some(l => l.id===id)) ++id;
      ids.set(q.sid,id);
      sheet.lines.push({ id, orig:move(line.orig,by) });
    }
    q.sid = ids.get(q.sid);
  } else delete q.sid;
  sheet.strokes.push(q);
}
function boundsOf(sheet,notes,div) {
  const bars = new Set();
  for (const n of notes) if (n.ink) {
    const a = Math.floor(n.s*div/16);
    const end = Math.ceil((n.s+(n.o||0)/100+n.l)*div/16);
    for (let i=a; i<Math.max(a+1,end); ++i) bars.add(i);
  }
  const put = sheet.put = [];
  for (const b of [...bars].sort((a,b)=>a-b)) {
    if (put.at(-2)+put.at(-1)===b) put[put.length-1]++;
    else put.push(b,1);
  }
  return sheet;
}
// Walk the actual turns of a pattern. A FREE clock starts at the
// absolute step. Neither moving a window nor clipping it calls read().
function turnsOf(tr,pat,at,len,visit) {
  K.turns(tr,pat,at,at+len,null,(origin,lo,hi,size,list,plays)=>{
    visit(origin-at,lo,hi,list.filter(plays),size);
  });
}
function marks(pat,notes,lo,hi,by,div,visit) {
  if (!pat.chalk) return;
  const shown = new Set(notes.map(n=>n.ink)), ids = new Map();
  for (const q of pat.chalk.strokes) {
    if (!shown.has(q.id)) continue;
    const out = [];
    cutStroke(q,Math.round(lo*div*FINE),Math.round(hi*div*FINE),
      Math.round(by*div*FINE),out);
    const mark = out[0] || move(q,by*div);
    if (mark.len) mark.len = Math.min(mark.len,(hi+by)*div-mark.m[0]/FINE);
    visit(mark,pat.chalk.lines.find(l=>l.id===q.sid),ids);
  }
}
function project(s,t,visit=(_k,_id,_by,_i,_list,_start,_mark)=>{}) {
  const tr=s.tracks[t], div=divOf(tr), sheet=bank(), hits=[];
  let start=0;
  s.sections.forEach((sec,k)=>{
    const len=sec.bars*(sec.repeat||1)*16/div;
    const p=E().sceneOf(s,k)?.pats[t], pat=tr.patterns[p];
    if (pat?.chalk) turnsOf(tr,pat,tr.clock==='FREE'?start:0,len,(by,lo,hi,list)=>{
      for (const n of list) if (n.ink)
        hits.push({...n,s:n.s+start+by,l:Math.min(n.l,len-by-n.s)});
      // A sustained line belongs to its one attack, even if the tail
      // crosses the end of a complete turn. A shortened window clips it.
      const edge=hi===pat.len ? Infinity : hi;
      marks(pat,list,lo,edge,start+by,div,(q,line,ids)=>{
        visit(k,q.id,by,sheet.strokes.length,list,start,q);
        stamp(sheet,q,line,(start+by)*div,ids);
      });
    });
    start+=len;
  });
  // A gesture can extend beyond the paper. Keep its handles outside
  // the song, with no owner and no notes to revive when the song grows.
  // A line that was cut out there keeps what it was, and can be one again.
  const own=of(tr), cut=new Map();
  for (const q of own.strokes) if (!q.id && q.m[0]>=start*div*FINE) {
    const line=q.sid && own.lines.find(l=>l.id===q.sid);
    if (line && !cut.has(q.sid)) {
      let id=q.sid;
      while (sheet.lines.some(l=>l.id===id)) ++id;
      cut.set(q.sid,id);
      sheet.lines.push(id===line.id ? line : {...line,id});
    }
    sheet.strokes.push(line && cut.get(q.sid)!==q.sid ? {...q,sid:cut.get(q.sid)} : q);
  }
  return boundsOf({...of(tr),...sheet},hits,div);
}

// Assemble a private window from pattern steps. A copied turn gets
// independent stroke and slice ids. Lanes travel by the same intervals.
function material(tr,len,pieces,phase=0,skip=(_id,_by)=>false) {
  const src=pieces.find(r=>r.pat)?.pat;
  const pat={...(src || E().newPattern('A',len)),len,notes:[],lanes:[]};
  delete pat.chalk;
  delete pat.hand;
  delete pat.spans;
  delete pat.srcs;
  delete pat.transform;
  const sheet=bank(), div=divOf(tr), lanes=new Map(), subs=[];
  let id=0;
  for (const {pat:p,at,size,dst,song,t,k} of pieces) {
    if (!p) continue;
    const pos=i=>mod(phase+dst+i,len);
    for (const [j,{l,key,vals}] of Music().lanesOf(p,at,at+size).entries()) {
      const name=j+'/'+key;
      if (pieces.length===1 && l.steps && phase===at && size===len) {
        lanes.set(name,l);
        continue;
      }
      if (!lanes.has(name)) {
        const lane=Music().unlaned(l,Array(len).fill(-1));
        if (l.steps) lane.steps=len;
        lanes.set(name,lane);
      }
      vals.forEach((v,i)=>lanes.get(name).vals[pos(i)]=v);
    }
    // A partial SUB or hand edit cannot keep its original pass coordinates.
    // Use the same performed turns as clips, leaving the source intact.
    if (song && (p.subs?.length || p.hand?.length) && !p.chalk) {
      const index=E().sceneOf(song,k).pats[t];
      const origin=tr.clock==='FREE'?0:E().sectionStart(song,k)*16/div;
      const when={plays:E().playsBefore(song,t,k),die:[song.seed??1,t,index,origin]};
      for (const h of Music().heard(song,t,p,at,at+size,when))
        if (!h.quiet) pat.notes.push({...Music().bare(h.q),s:pos(h.x-at)});
      continue;
    }
    turnsOf(tr,p,at,size,(by,lo,hi,list,period)=>{
      const shift=pos(by+lo)-lo, ids=new Map();
      marks(p,list,lo,hi,shift,div,(q,line,lines)=>{
        if (skip(q.id,by)) return;
        ids.set(q.id,++id);
        stamp(sheet,{...q,id},line,shift*div,lines);
      });
      for (const n of list) {
        if (n.ink && skip(n.ink,by)) continue;
        const x={...n,s:pos(n.s+by)};
        if (K.every(n)>1) delete x.c;
        if (ids.has(n.ink)) x.ink=ids.get(n.ink); else delete x.ink;
        pat.notes.push(x);
      }
      if (period!==p.len) return;
      for (const sub of p.subs||[]) {
        const a=Math.max(sub.s,lo), b=Math.min(sub.s+sub.len,hi);
        if (a<b) subs.push({...sub,s:pos(a+by),len:b-a});
      }
    });
  }
  if (subs.length || src?.subs) pat.subs=subs;
  if (tr.mode===3 && pat.padSteps) pat.padSteps=pat.padSteps.map(x=>x?len:0);
  pat.lanes=[...lanes.values()];
  if (sheet.strokes.length) pat.chalk=boundsOf({...INK,how:of(tr).how,...sheet},pat.notes,div);
  const bound=pieces.map(r=>{
    if (!r.pat) return null;
    if (r.song && r.t!=null && r.k!=null && r.song.transformLinks?.length) {
      const pi=E().sceneOf(r.song,r.k)?.pats?.[r.t];
      if (pi!=null && pi>=0 && r.song.tracks[r.t]?.patterns[pi]===r.pat) return E().boundPattern(r.song,r.t,pi);
    }
    return r.pat;
  });
  const tx=bound.find(b=>b?.transform?.live)?.transform;
  const restore=root.S88App?.transforms?.restoredNotes;
  if (tx && restore) {
    const before=pieces.map((r,i)=>{
      const b=bound[i], state=b?.transform;
      if (!r.pat || !state?.live) return r;
      const orig={...b,notes:restore(b.notes,state),len:state.origLen || b.len};
      delete orig.transform;
      return {...r,pat:orig};
    });
    const input=material(tr,len,before,phase,skip);
    pat.transform={program:tx.program,live:1,fragment:1,origLen:len,sourceFrom:0,sourceTo:len,sourceNotes:input.notes,outputs:[pat.notes]};
  }
  return pat;
}

// Only the pen and a structural splice can install a new drawing.
// Keep the baseline on the operation so later edits in the same
// dispatch are checked against the right pattern.
const installed = new WeakMap(), localCopies = new WeakSet();
function install(op,pat) {
  installed.set(op,pat);
  return op;
}
const periodOf=pat=>Music().period(pat);
// Only split sections that cannot fit this edit in a pattern. Points are
// played sixteenths. Unedited stretches can still run the original scene.
function windows(d,t,points,written=false,reserved=new Set()) {
  const E=root.S88Edits, s=d.s, Cut=root.S88SectionCut;
  // Explicit section boundaries need no private pattern for a pen.
  const limit=t==null?0:Math.floor(256*divOf(s.tracks[t])/16);
  if (!s.sections.some(x=>x.bars*(x.repeat||1)>limit)) return '';
  const map=root.S88Score.timeline(s), sections=[], pieces=[];
  const push=(sec,a,len)=>{
    sections.push(sec);
    pieces.push([{a,len}]);
  };
  let split=false;
  const edited=new Map();
  for (const {a,b,k,sec,sc} of map.sections) {
    const total=(b-a)/16, cuts=new Map();
    if (total>limit) for (const x of points) {
      if (x<a || x>=b) continue;
      if (t==null) { cuts.set((x-a)/16,(x-a)/16); continue; }
      const bar=Math.floor((x-a)/16), pass=bar-bar%sec.bars;
      const start=pass+Math.floor((bar-pass)/limit)*limit;
      cuts.set(start,Math.min(pass+sec.bars,start+limit));
    }
    if (!cuts.size) { push(sec,a,b-a); continue; }
    split=true;
    const edges=[...new Set([0,...cuts.keys(),...cuts.values(),total])].sort((x,y)=>x-y);
    for (let i=1;i<edges.length;i++) {
      const end=edges[i], edit=cuts.has(edges[i-1]);
      for (let start=edges[i-1];start<end;) {
        // A section clock restarts at the cut. Reuse it only at its
        // original phase. FREE tracks continue from absolute time.
        const spans=s.tracks.map((tr,u)=>{
          const pat=tr.patterns[sc.pats[u]], step=16/divOf(tr);
          const at=start*step;
          // LIFE cut inside a pass cannot count its generations from the cut.
          const alive=pat?.subs?.some(q=>root.S88SubTypes.of(q).own);
          const period=pat && (alive && at%pat.len ? Infinity : Music().period(pat));
          return {tr,pat,step,at,period,shift:pat && tr.clock!=='FREE' && at%period!==0};
        });
        let n=end-start;
        for (const r of spans) if (r.shift && r.period>256)
          n=Math.min(n,Math.floor(256/r.step));
        let bars=n, repeat=1;
        if (n>256) {
          bars=sec.bars;
          repeat=Math.floor(n/bars);
          n=bars*repeat;
        }
        const origin=a+start*16;
        const point=edit ? points.find(x=>x>=origin && x<origin+n*16) : undefined;
        const pats=sc.pats.slice();
        for (const [u,r] of spans.entries()) {
          const {tr,pat,step,period,shift}=r, own=point!=null && t===u;
          if (!own && !shift) continue;
          const phase=tr.clock==='FREE'?(a+start*16)/divOf(tr):0;
          const size=own?n*step:Math.min(n*step,period);
          const q=pat?material(tr,size,[{pat,at:phase||r.at,size,dst:0,song:s,t:u,k}],phase):
            E.newPattern(sc.name,size);
          if (q.notes.length>4096) return 'A pattern holds at most 4096 notes.';
          if (q.subs?.length>8) return 'A pattern holds at most 8 subpatterns.';
          const list=d.s.tracks[u].patterns;
          E.ownPattern(d.s,q);
          // Identical passes of a written run can share the new slot.
          // A pen edit always needs a private one.
          const key=written ? point-origin : origin;
          const candidates=edited.get(key)||[];
          let p=own ? candidates.find(j=>O.equal(list[j],q)) :
            list.findIndex((x,j)=>!reserved.has(u+'/'+j) && O.equal(x,q));
          if (p==null || p<0) {
            p=list.length;
            if (p>=E.PATTERNS_MAX) return 'This track already has 64 patterns.';
            d.add([install(O.insert(['tracks',u,'patterns'],p,q),q)]);
            if (own) {
              reserved.add(u+'/'+p);
              edited.set(key,[...candidates,p]);
            }
          }
          pats[u]=p;
        }
        const cut=Cut.part(sec,start*4,n*4);
        if (cut.why) return cut.why;
        const harmony=Cut.progression(d,[{sc,at:start*4}]);
        if (harmony.why) return harmony.why;
        const id=Cut.scene(d,{...sc,pats,prog:harmony.prog});
        if (!id) return E.SCENES_FULL;
        const part={...cut.sec,scene:id,bars,repeat};
        push(part,a+start*16,n*16);
        if (sections.length>512) return 'This edit would need more than 512 sections.';
        start+=n;
      }
    }
  }
  if (!split) return '';
  if (sections.length>512) return 'This edit would need more than 512 sections.';
  const op=O.splice(['sections'],0,s.sections.length,sections);
  root.S88ScoreFollow.pieces.set(op,pieces);
  d.add([op]);
  // The compact repeat signs used to live on the section itself.
  const score={...s.score};
  if (!score.playMap && map.repeats.length) {
    score.repeats=map.repeats;
    score.playMap=map.pm;
  }
  root.S88Score.remapMarks(s,d.s,score);
  if (Object.keys(score).length && !O.equal(score,s.score)) d.add([O.set(['score'],score)]);
  return '';
}
function write(s,t,before=s,grid={removed:[],added:[]}) {
  const tr=s.tracks[t], ink=of(tr), old=of(before.tracks[t]), div=divOf(tr);
  const d=root.S88Piece.draft(s), parts=new Map();
  // Retiring a sliced line also clears sid on its unedited siblings.
  // That bookkeeping must not quantize their notes again.
  const previous=new Map(old.strokes.map(q=>[q.m,q]));
  const present=new Set(), keptMarks=new Set();
  for (const q of ink.strokes) {
    const a=previous.get(q.m);
    if (a===q || a?.sid && !q.sid && a.id===q.id) {
      present.add(a);
      keptMarks.add(q);
    }
  }
  const part=k=>{
    if (!parts.has(k)) parts.set(k,{gone:new Set(),added:[],removed:new Set()});
    return parts.get(k);
  };
  const retired=new Set(), points=[], incoming=[];
  /** @param {Note} n @param {number} x */
  const attack=(n,x,layer=n.layer)=>[x,n.o||0,n.n,layer||0].join('/');
  project(before,t,(_k,id,by,i,list,start)=>{
    if (present.has(old.strokes[i])) return;
    for (const n of list) if (n.ink===id) {
      const x=start+by+n.s;
      retired.add(attack(n,x));
      points.push(x*div);
    }
  });
  const paperNow=paper(s,t), endStep=E().songBars(s)*16;
  for (const q of ink.strokes) if (!keptMarks.has(q)) {
    const hits=read(paperNow,q).notes.filter(z=>z.at<endStep);
    for (const z of hits) points.push(due(s,tr,z)*div);
    incoming.push({q,hits});
  }
  for (const q of grid.removed) points.push(q.source.step*div);
  for (const q of grid.added) {
    const z=read(paperNow,q).notes[0];
    if (q.source.lastStep!=null) z.lastStep=q.source.lastStep;
    if (z.at>=endStep) continue;
    points.push(due(s,tr,z)*div);
    incoming.push({q,hits:[z]});
  }
  const reserved=new Set(), why=windows(d,t,points,false,reserved);
  if (why) return {why};
  if (retired.size) project(d.s,t,(k,id,by,_i,list,start)=>{
    if (list.some(n=>n.ink===id && retired.has(attack(n,start+by+n.s))))
      part(k).gone.add(id+'/'+by);
  });
  let endAt=0;
  const ends=d.s.sections.map(sec=>endAt+=sec.bars*(sec.repeat||1)*16/div);
  // A sketch edits a whole generated part. Keep inferred voice numbers
  // transient on untouched notes so the next sketch can still distinguish
  // them from layers a musician explicitly wrote.
  const sketch=!!s.band?.genre && incoming.some(({q})=>isSketch(q)&&!q.layer);
  for (const {source:{step,note},layer} of grid.removed) {
    const k=ends.findIndex(end=>step<end);
    if (k>=0) part(k).removed.add(attack(note,step,sketch?undefined:layer));
  }
  for (const {q,hits} of incoming) {
    const groups=new Map();
    for (const z of hits) {
      const step=due(s,tr,z), k=ends.findIndex(end=>step<end);
      if (k<0) continue;
      if (!groups.has(k)) groups.set(k,[]);
      groups.get(k).push(z);
    }
    for (const [k,list] of groups) part(k).added.push({q,hits:list,single:hits.length===1});
  }
  for (const [k,{gone,added,removed}] of parts) {
    const sec=d.s.sections[k], start=E().sectionStart(d.s,k)*16;
    const size=sec.bars*(sec.repeat||1)*16/div;
    const sc=E().sceneOf(d.s,k), p=sc.pats[t], src=d.s.tracks[t].patterns[p];
    const at=tr.clock==='FREE'?start/div:0;
    const len=size;
    const skip=(id,by)=>gone.has(id+'/'+by);
    const pads=tr.mode===3 && src?.padSteps?.some(x=>x && x!==len);
    const base=sketch?src:src && layered(src,tr.mode===3);
    const pat=base && src.len===size && !pads ? {...base,notes:base.notes.filter(n=>
      !n.ink || !skip(n.ink,mod(n.s-at,len)-n.s))} :
      material(tr,len,[{pat:base,at,size,dst:0,song:d.s,t,k}],at,skip);
    if (removed.size) {
      const damaged=new Set();
      pat.notes=pat.notes.filter(n=>{
        if (!removed.has(attack(n,start/div+mod(n.s-at,len)))) return true;
        if (n.ink) damaged.add(n.ink);
        return false;
      });
      // If a lock changed while the pen was away, the visible attacks
      // are the grid's. Retire only a mark whose attacks were touched.
      if (damaged.size) pat.notes=pat.notes.map(n=>damaged.has(n.ink)?plain(n):n);
    }
    const ids=new Set(pat.notes.map(n=>n.ink));
    const sheet={...INK,how:ink.how,...bank()};
    for (const q of pat.chalk?.strokes||[]) {
      if (!ids.has(q.id)) continue;
      const line=pat.chalk.lines.find(l=>l.id===q.sid);
      if (line && pat.chalk.strokes.some(x=>x.sid===q.sid && !ids.has(x.id))) {
        const {sid,...rest}=q;
        sheet.strokes.push(rest);
        continue;
      }
      if (line && !sheet.lines.includes(line)) sheet.lines.push(line);
      sheet.strokes.push(q);
    }
    let id=Math.max(0,...sheet.strokes.map(q=>q.id));
    const lines=new Map(), occupied=new Set();
    const key=n=>[n.s,n.o||0,n.n,n.layer||0].join('/');
    for (const n of pat.notes) occupied.add(key(n));
    for (const {q,hits,single} of added) {
      // Each turn owns a separate fragment. Cut in song coordinates,
      // before translating into the pattern (which cannot store x < 0).
      const turns=new Map();
      for (const z of hits) {
        const n=kept(s,tr,z,start);
        if (!n) continue;
        const step=mod(at+n.s,len);
        const origin=start+(n.s-step)*div;
        n.s=step;
        const layer=q.layer||0;
        n.layer=layer;
        if (layer<4) n.vc=layer+1;
        if (occupied.has(key(n))) continue;
        occupied.add(key(n));
        if (q.source) {
          const {ink:oldId,...source}=q.source.note;
          const moved={...source,s:step,o:n.o,l:n.l,v:n.v,...!sketch&&{layer},n:n.n};
          if (z.pad!=null && q.source.pitch===q.m[1]) moved.n=source.n;
          if (n.x?.b) moved.x={...source.x,b:n.x.b};
          if (!sketch && !source.vc && layer<4) moved.vc=layer+1;
          pat.notes.push(moved);
          continue;
        }
        if (!turns.has(origin)) turns.set(origin,++id);
        pat.notes.push({...n,ink:turns.get(origin)});
        if (z.gain) d.add(listens(d.s,t));
      }
      for (const [origin,id] of turns) {
        const a=Math.max(start,origin), b=Math.min(start+size*div,origin+len*div);
        const out=[];
        const sustain=single && !q.k && tr.mode!==3 && !q.len;
        cutStroke(q,Math.round(a*FINE),sustain || b===endStep?Infinity:Math.round(b*FINE),
          -Math.round(origin*FINE),out);
        const mark={...(out[0]||move(q,-origin)),id,lock:'lock' in q ? q.lock : tr.lock||null};
        if (!single && (q.m[0]<a*FINE || q.m.at(-3)>b*FINE)) mark.fragment=1;
        stamp(sheet,mark,ink.lines.find(l=>l.id===q.sid),-origin,lines);
      }
    }
    if (pat.notes.length>4096) return {why:'full'};
    pat.notes.sort((a,b)=>a.s-b.s || a.n-b.n);
    if (sheet.strokes.length) pat.chalk=boundsOf(sheet,pat.notes,div);
    else delete pat.chalk;
    const shared=E().sceneSections(d.s,k).length>1;
    const fresh=!src || src.len>size || !src.chalk && !src.notes.length && !reserved.has(t+'/'+p) || shared ||
      (pads || src.len<size) && src.notes.some(n=>n.s>=Math.min(size,src.len)) ||
      d.s.scenes.some(x=>x!==sc && x.pats[t]===p);
    const path=['tracks',t,'patterns'], pi=d.s.tracks[t].patterns.length;
    if (fresh) {
      if (pi>=64) return {why:'This track already has 64 patterns.'};
      if (shared && !E().sceneRoom(d.s)) return {why:E().SCENES_FULL};
      if (pat.spans) pat.spans=O.clone(pat.spans);
      E().ownPattern(d.s,pat);
      const insert=install(O.insert(path,pi,pat),pat);
      if (src?.notes.length) localCopies.add(insert);
      d.add([insert,...E().setCell(d.s,k,t,pi,shared)]);
    } else {
      const replace=install(O.splice(path,p,1,[pat]),pat);
      if (src.notes.length && src.len<size) localCopies.add(replace);
      d.add([replace]);
    }
  }
  const end=E().songBars(s)*16*FINE;
  if (ink.strokes.some(q=>q.id && q.m[0]>=end && !keptMarks.has(q)))
    d.add([O.set(['tracks',t,'chalk','strokes'],ink.strokes.map(q=>{
      if (keptMarks.has(q) || q.m[0]<end) return q;
      const {id,sid,...rest}=q;
      return rest;
    }))]);
  return {ops:d.ops};
}

// Consume each old attack at most once. Copies and altered notes
// are ordinary notes. Break a damaged row into the surviving hits.
function reconcile(tr,pat,was) {
  const old=was?.chalk, pool=new Map(), left=new Map();
  const key=n=>[n.ink,n.s,n.o||0,n.n,n.l,n.v,n.p,n.c,n.r].join('/');
  for (const n of was?.notes||[]) if (n.ink) pool.set(key(n),n);
  const notes=pat.notes.map(n=>{
    if (!n.ink) return n;
    if (!old || !pool.delete(key(n))) return plain(n);
    if (!left.has(n.ink)) left.set(n.ink,[]);
    const copy={...n};
    left.get(n.ink).push(copy);
    return copy;
  });
  const result={...pat,notes};
  delete result.chalk;
  if (!old) return result;
  let id=Math.max(0,...old.strokes.map(q=>q.id));
  const strokes=[], div=divOf(tr), damaged=new Set([...pool.values()].map(n=>n.ink));
  for (const q of old.strokes) {
    const hits=left.get(q.id);
    if (!hits) continue;
    if (!damaged.has(q.id)) { strokes.push(q); continue; }
    for (const n of hits) {
      const drum=tr.mode===3, y=n.n*100+(drum?50:0);
      const hit=exactHit((n.s+(n.o||0)/100)*div,y,n.v,n.l*div,drum);
      strokes.push({...hit,layer:n.layer||0,id:++id});
      n.ink=id;
    }
  }
  if (strokes.length) result.chalk=boundsOf(afterErase(old,strokes),notes,div);
  return result;
}
function gridEdit(before,s,ops) {
  const out=[];
  const previous=before.tracks.slice();
  function track(list,op,items) {
    if (op.op==='move') list.splice(op.to,0,...list.splice(op.at,op.n));
    if (op.op==='splice') list.splice(op.at,op.n,...(op.items||[]).map(()=>items));
  }
  for (const o of ops) if (o.path.length===1 && o.path[0]==='tracks') track(previous,o);
  s.tracks.forEach((tr,t)=>{
    const was=previous[t], path=['tracks',t,'patterns'];
    if (tr===was && before.sections===s.sections && before.scenes===s.scenes) return;
    const base=was?.patterns.slice()||[];
    for (const o of ops) {
      if (o.path[0]!=='tracks'||o.path[1]!==t||o.path[2]!=='patterns') continue;
      if (o.path.length===3) track(base,o,installed.get(o));
      if (installed.has(o) && o.path.length===4) base[o.path[3]]=installed.get(o);
    }
    let changed=false;
    const patterns=tr.patterns.map((p,i)=>{
      // Naming a clip source should not rewrite its parked drawing.
      const priorPattern=base[i];
      if (p.notes===priorPattern?.notes && p.chalk===priorPattern?.chalk) return p;
      if (!p.chalk && !p.notes.some(n=>n.ink)) return p;
      // A cell splice writes a new slot for a window on the old cell.
      // Only unchanged attacks in the original positions keep their ink.
      const k=s.sections.findIndex((_,k)=>E().sceneOf(s,k)?.pats[t]===i);
      const prior=k<0 || !was || !before.sections[k] ? null :
        was.patterns[E().sceneOf(before,k)?.pats[t]];
      const source=base[i] || (!p.chalk && prior);
      const next=reconcile(tr,p,source);
      if (O.equal(next,p)) return p;
      changed=true;
      out.push(O.set([...path,i,'notes'],next.notes));
      if (!O.equal(p.chalk,next.chalk)) out.push(O.set([...path,i,'chalk'],next.chalk));
      return next;
    });
    if (!tr.chalk && !changed && !patterns.some(p=>p.chalk)) return;
    const w=changed?O.apply(s,O.set(path,patterns)):s;
    const sheet=project(w,t);
    if (!O.equal(sheet,tr.chalk)) out.push(O.set(['tracks',t,'chalk'],sheet));
  });
  return out;
}
function afterErase(ink,strokes) {
  const kept = new Set(strokes);
  const lost = new Set(ink.strokes.filter(q => q.sid && !kept.has(q)).map(q => q.sid));
  if (!lost.size) return { ...ink,strokes };
  return { ...ink, lines:ink.lines.filter(l => !lost.has(l.id)),
    strokes:strokes.map(q => {
      if (!lost.has(q.sid)) return q;
      const {sid,...rest} = q;
      return rest;
    })
  };
}
// Read each mark under the lock that produced its existing grid notes.
function written(s,t) {
  const tr = s.tracks[t], ink = of(tr), P = paper(s,t);
  return ink.strokes.map(q => {
    const lock = 'lock' in q ? q.lock : ink.lock;
    return {q,...read({...P,lock:K.of({...tr,lock})},q)};
  });
}
// ======================================================================= what is done to marks
function box(list) {
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for (const {m} of list) for (let i=0;i<m.length;i+=3) {
    x0=Math.min(x0,m[i]); x1=Math.max(x1,m[i]);
    y0=Math.min(y0,m[i+1]); y1=Math.max(y1,m[i+1]);
  }
  return {x0,y0,x1,y1};
}
const every = (q, f) => ({ ...q, m: q.m.map((v, i) => (i % 3 === 2 ? v : i % 3 ? clamp(Math.round(f(q.m[i - 1], v)[1]), 0, 12800) : clamp(Math.round(f(v, q.m[i + 1])[0]), 0, FAR))) });
/** marks moved (by: sixteenths, up: cents), stretched in time (wide), turned over (flip: upside down; back: end first) */
function change(l, { by = 0, up = 0, wide = 1, flip = false, back = false } = {}) {
  const b = box(l), d = by * FINE;
  const edge = q => q.m[0]/FINE + (q.fine || 0);
  const end = q => q.len && q.k !== 1 ? edge(q)+q.len : edge(q);
  const right = back ? l.reduce((x,q)=>Math.max(x,q.len ? end(q) : box([q]).x1/FINE),0) : 0;
  return l.map(q => {
    const n = every(q, (x, y) => [b.x0 + ((back ? b.x1 - x : x - b.x0)) * wide + d, (flip ? b.y0 + b.y1 - y : y) + up]);
    if (q.len) {
      const delta = back ? right - end(q) : edge(q) - b.x0/FINE;
      const start = clamp(b.x0/FINE + by + delta*wide,0,FAR/FINE);
      const len = clamp(q.len * wide,.01,256);
      return { ...q,...exactHit(start,n.m[1],n.m[2],len,q.k === 1) };
    }
    if (back) { const p = []; for (let i = n.m.length - 3; i >= 0; i -= 3) p.push(n.m[i], n.m[i + 1], n.m[i + 2]); n.m = p; }
    return n;
  });
}
/** test whether point (x, y) is within ellipse (rx, ry) of any segment in path */
function nearSeg(x, y, path, rx, ry) {
  return path.some(([a, b], i) => {
    const [c, d] = path[i + 1] || [a, b], ux = (c - a) / rx, uy = (d - b) / ry;
    const vx = (x - a) / rx, vy = (y - b) / ry, uu = ux * ux + uy * uy;
    const f = uu ? clamp((ux * vx + uy * vy) / uu, 0, 1) : 0;
    return (vx - f * ux) ** 2 + (vy - f * uy) ** 2 < 1;
  });
}
/** split surviving items by boolean mask; emit valid strokes for each run */
function emitRuns(q, dense, gone, singleOk) {
  const out = [];
  const {len,fine,sid,...plain} = q;
  let run = [];
  const end = () => {
    if (run.length === 1 && singleOk) out.push({ ...plain, m: stroke(q.k, run).m });
    else if (run.length > 1 && (singleOk || run.at(-1)[0] - run[0][0] > .2 || q.k === 3)) out.push({ ...plain, m: stroke(q.k, run).m });
    run = [];
  };
  dense.forEach((z, j) => { if (gone[j]) end(); else run.push(z); });
  end();
  return out;
}
// Include the rendered positions as well as the raw hand. A path that
// doubles back can stray from the forward interpolation by its full height.
const bounds = new WeakMap();
function extent(q, r) {
  const key = r || q;
  if (bounds.has(key)) return bounds.get(key);
  const b = box([q]), spread = b.y1 - b.y0;
  b.x0 /= FINE; b.x1 /= FINE;
  const add = (x, y, margin = 0) => {
    b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x);
    b.y0 = Math.min(b.y0, y - margin); b.y1 = Math.max(b.y1, y + margin);
  };
  for (const [x,y] of r?.path || []) add(x, y, spread);
  for (const z of r?.notes || []) {
    const y = z.c ?? z.pad * 100 + 50;
    add(z.at, y, spread); add(z.at + z.len, y);
  }
  bounds.set(key, b);
  return b;
}
// Cut sustained grid notes in continuous song time. Intersect each swept
// ellipse with the note's horizontal line, including between pen samples.
/** @param {ReadonlyArray<[number, number]>} path @param {number} y @param {number} rx @param {number} ry @returns {Array<[number, number]>} */
function cuts(path,y,rx,ry) {
  /** @type {Array<[number, number]>} */
  const intervals=[];
  for (let i=0;i<path.length;i++) {
    const p0 = path[i];
    if (!p0) continue;
    const p1 = path[i+1] || p0;
    const [a,b]=p0, [c,d]=p1, h=(y-b)/ry;
    if (Math.abs(h)<=1) {
      const w=rx*Math.sqrt(1-h*h);
      intervals.push([a-w,a+w]);
    }
    if (a===c && b===d) continue;
    const u=(c-a)/rx, v=(d-b)/ry, len=Math.hypot(u,v);
    /** @type {number[]} */
    const xs=[];
    for (const side of [-1,1]) {
      const top=side*u/len;
      if (v && (h-top)/v>=0 && (h-top)/v<=1)
        xs.push(a+rx*((h-top)*u/v-side*v/len));
      for (const end of [0,1]) if (u && Math.abs(h-end*v)<=Math.abs(top))
        xs.push(a+rx*(end*u-(h-end*v)*v/u));
    }
    if (xs.length>1) intervals.push([Math.min(...xs),Math.max(...xs)]);
  }
  return intervals.sort((a,b)=>a[0]-b[0]);
}
/** @param {ChalkStroke} q @param {ReadonlyArray<[number, number]>} ranges @param {boolean} [whole] @returns {ChalkStroke[]} */
function subtract(q,ranges,whole=false) {
  const start=(q.m[0] ?? 0)/FINE+(q.fine||0), end=start+(q.len || 0);
  /** @type {ChalkStroke[]} */
  const out=[];
  const keep=(/** @type {number} */ a, /** @type {number} */ b)=>{
    if (b-a>=.05) out.push({...q,...exactHit(a,q.m[1] ?? 0,q.m[2] ?? 100,b-a,false)});
  };
  let x=start;
  for (const [a,b] of ranges) {
    if (a>=end || b<=x) continue;
    if (whole) return [];
    keep(x,a);
    x=Math.max(x,b);
  }
  if (x===start) return [q];
  keep(x,end);
  return out;
}
/** an eraser drawn along PATH ([[x, y], ...], sixteenths and cents), RX and RY wide each way: the marks that are left. What
 * is cut in two is two marks. seen: where the marks are seen, so that what is rubbed is what is under the hand.
 * opts: { whole?: boolean, drum?: boolean, all?: Array } */
function rub(list, path, rx, ry, seen, opts = {}) {
  const { whole = false, drum = false, all: readAll = null } = opts || {};
  const effRy = drum ? Math.max(ry, 42) : ry;
  let left = Infinity, right = -Infinity, low = Infinity, high = -Infinity;
  for (const [x,y] of path) {
    left = Math.min(left,x); right = Math.max(right,x);
    low = Math.min(low,y); high = Math.max(high,y);
  }
  const near = (x, y, rY = effRy) => nearSeg(x, y, path, rx, rY);
  const out = [];
  list.forEach((q, i) => {
    const r = readAll?.[i], b = extent(q, r), h = q.k === 2 ? Math.max(35,effRy) : effRy;
    if ((!seen || r) && (b.x1 < left - rx || b.x0 > right + rx || b.y1 < low - h || b.y0 > high + h)) {
      out.push(q); return;
    }
    if ((q.straight || isSketch(q)) && r?.dots) {
      out.push(...withoutHits(q,r,z=>near(z.at,z.c??z.pad*100+50),whole));
      return;
    }
    if (q.len && !drum) {
      out.push(...subtract(q,cuts(path,q.m[1],rx,effRy),whole));
      return;
    }
    const l = points(q), off = (typeof seen === 'function' ? seen(r, l) : seen?.[i]) || (() => [0, 0]);
    const hit = (x, y, rY = effRy) => { const [dx, dy] = off(x, y); return near(x + dx, y + dy, rY); };
    // multi-hit drum row: test each rendered dot directly so quantized hits erase cleanly and single survivors remain
    if (drum && q.k < 3 && r?.dots?.length > 1 && !r.roll) {
      const pts = r.dots.map(d => [d.at, d.pad * 100 + 50, d.v]);
      const gone = pts.map(p => near(p[0], p[1], effRy));
      if (!gone.some(Boolean)) { out.push(q); return; }
      if (whole) return;
      out.push(...emitRuns(q, pts, gone, true));
      return;
    }
    // single hit or dot
    if (l.length < 2) {
      const singleHit = drum && r?.dots?.length === 1
        ? near(r.dots[0].at, r.dots[0].pad * 100 + 50, effRy)
        : hit(l[0][0], l[0][1], effRy);
      if (!singleHit) out.push(q);
      return;
    }
    // shaded chord: check rendered chord bands too so rubbing any voice catches the wash
    if (!drum && q.k === 2 && r?.notes?.length) {
      const bandRy = Math.max(ry, 35);
      const hitSpans = [];
      for (const z of r.notes) {
        const len = Math.max(.1, z.len), steps = clamp(Math.ceil(len / Math.max(.1, rx) * 2), 1, 120);
        for (let u = 0; u <= steps; ++u) {
          const x = mix(z.at, z.at + len, u / steps);
          if (near(x, z.c, bandRy)) hitSpans.push(x);
        }
      }
      if (hitSpans.length && whole) return;
      const dense = [];
      for (let j = 0; j < l.length - 1; ++j) {
        const [a, b] = [l[j], l[j + 1]], n = clamp(Math.ceil(Math.max(Math.abs(b[0] - a[0]) / rx, Math.abs(b[1] - a[1]) / bandRy) * 4), 1, 400);
        for (let u = 0; u < n; ++u) dense.push(a.map((v, z) => mix(v, b[z], u / n)));
      }
      dense.push(l.at(-1));
      const gone = dense.map(z => hit(z[0], z[1], bandRy) || hitSpans.some(hx => Math.abs(z[0] - hx) <= rx));
      if (!gone.some(Boolean)) { out.push(q); return; }
      if (whole) return;
      out.push(...emitRuns(q, dense, gone, false));
      return;
    }
    const dense = [];
    for (let j = 0; j < l.length - 1; ++j) { const [a, b] = [l[j], l[j + 1]], n = clamp(Math.ceil(Math.max(Math.abs(b[0] - a[0]) / rx, Math.abs(b[1] - a[1]) / effRy) * 4), 1, 400); for (let u = 0; u < n; ++u) dense.push(a.map((v, z) => mix(v, b[z], u / n))); }
    dense.push(l.at(-1));
    const gone = drum && r?.roll && r?.path?.length === dense.length
      ? dense.map((z, j) => near(r.path[j][0], r.path[j][1], effRy))
      : dense.map(z => hit(z[0], z[1], effRy));
    if (!gone.some(Boolean)) { out.push(q); return; }
    if (whole) return;
    out.push(...emitRuns(q, dense, gone, q.k === 1));
  });
  return out;
}
/** remove all strokes or stroke portions inside [from, to) sixteenths */
/** @param {ChalkStroke} q @param {ChalkRead} r @param {(z: ChalkHit) => boolean} gone @param {boolean} [whole] @returns {ChalkStroke[]} */
function withoutHits(q,r,gone,whole=false) {
  const kept=r.notes.filter(z=>!gone(z));
  if(kept.length===r.notes.length) return [q];
  return whole?[]:kept.map(z=>({...exactHit(z.at,z.c??(z.pad ?? 0)*100+50,z.v,z.len,z.pad!=null),layer:q.layer||0}));
}
/** @param {ChalkStroke[]} list @param {number} from @param {number} to @param {(ChalkRead|undefined)[]|null} readAll */
function clearRange(list, from, to, drum = false, readAll = null) {
  const out = [];
  list.forEach((q, i) => {
    if((q.straight || isSketch(q)) && readAll?.[i]?.dots) {
      out.push(...withoutHits(q,readAll[i],z=>z.at>=from&&z.at<to));
      return;
    }
    if (q.len && !drum) { out.push(...subtract(q,[[from,to]])); return; }
    const l = points(q), r = readAll?.[i];
    if (drum && q.k < 3 && r?.dots && r.dots.length > 1 && !r.roll) {
      const pts = r.dots.map(d => [d.at, (d.pad??0) * 100 + 50, d.v]);
      const gone = r.dots.map(d => d.at >= from && d.at < to);
      if (!gone.some(Boolean)) { out.push(q); return; }
      out.push(...emitRuns(q, pts, gone, true));
      return;
    }
    if (l.length < 2) {
      const x = (drum && r?.dots?.length === 1 ? r.dots.at(0)?.at : undefined) ?? l.at(0)?.[0] ?? 0;
      if (x < from || x >= to) out.push(q);
      return;
    }
    if (!q.k && !drum) {
      if (l[0][0]>=to || l.at(-1)[0]<=from) out.push(q);
      else {
        cutStroke(q,0,Math.round(from*FINE),0,out);
        cutStroke(q,Math.round(to*FINE),Infinity,0,out);
      }
      return;
    }
    const dense = [];
    for (let j = 0; j < l.length - 1; ++j) {
      const [a, b] = [l[j], l[j + 1]], n = clamp(Math.ceil(Math.abs(b[0] - a[0]) * 8), 1, 200);
      for (let u = 0; u < n; ++u) dense.push(a.map((v, z) => mix(v, b[z], u / n)));
    }
    dense.push(l.at(-1));
    const gone = dense.map(z => z[0] >= from && z[0] < to);
    if (!gone.some(Boolean)) { out.push(q); return; }
    out.push(...emitRuns(q, dense, gone, q.k === 1));
  });
  return out;
}
/** on a drum track, remove all hits on pad index PAD while preserving hits on other pads */
function clearPad(list, pad, readAll = null) {
  const out = [];
  list.forEach((q, i) => {
    const l = points(q), r = readAll?.[i];
    if (r?.dots?.length > 1 && !r.roll) {
      const pts = r.dots.map(d => [d.at, d.pad * 100 + 50, d.v]);
      const gone = r.dots.map(d => d.pad === pad);
      if (!gone.some(Boolean)) { out.push(q); return; }
      out.push(...emitRuns(q, pts, gone, true));
      return;
    }
    if (r?.notes?.length) {
      if (r.notes.every(n => n.pad === pad)) return;
      if (!r.notes.some(n => n.pad === pad)) { out.push(q); return; }
      if (q.k < 3 && !r.roll) {
        const pts = r.notes.map(n => [n.at, n.pad * 100 + 50, n.v]);
        const gone = r.notes.map(n => n.pad === pad);
        out.push(...emitRuns(q, pts, gone, true));
        return;
      }
      // roll spanning multiple pads: drop if majority or any point lies in pad
      const gone = l.map(p => clamp(Math.floor(p[1] / 100), 0, 127) === pad);
      if (!gone.some(Boolean)) { out.push(q); return; }
      out.push(...emitRuns(q, l, gone, false));
      return;
    }
    const gone = l.map(p => clamp(Math.floor(p[1] / 100), 0, 127) === pad);
    if (!gone.some(Boolean)) { out.push(q); return; }
    out.push(...emitRuns(q, l, gone, q.k === 1));
  });
  return out;
}
/** find rendered drum hit on track T near (step, pad) within tolX sixteenths: { i, at, pad, v } or null */
function drumHitAt(s, t, step, pad, tolX = .45) {
  let best = null, far = tolX;
  const hits=board(s,t).hits;
  for (let i=Math.floor(step-tolX);i<=step+tolX;i++) {
    for (const z of hits.get(pad+'/'+i)||[]) {
      const d = Math.abs(z.at - step);
      if (d <= far) { far = d; best = { i: z.i, at: z.at, pad: z.pad, v: z.v }; }
    }
  }
  return best;
}
/** grid step size in sixteenths derived from the song/track (supports straight and triplet grids) */
function songGrid(s, tr, opts = {}) {

  const trDiv = divOf(tr);
  // Triplet divisions in DIV_STEPS: 4/3 (12/bar = 8th triplets) or 2/3 (24/bar = 16th triplets)
  const lockGrid = K.of(tr).grid;
  let g = Math.abs(trDiv - 4 / 3) < 0.05 || Math.abs(trDiv - 2 / 3) < 0.05 ? trDiv : (lockGrid > 0 ? lockGrid : trDiv);
  if (Number.isFinite(opts.grid) && opts.grid > 0) g = opts.grid;
  if (opts?.triplets) {
    // Convert straight grid (1/16=1, 1/8=2, 1/4=4, 1/2=8) into triplets (2/3 of straight)
    if (Math.abs(g - 4 / 3) > 0.05 && Math.abs(g - 2 / 3) > 0.05 && Math.abs(g - 8 / 3) > 0.05) g = g * 2 / 3;
  }
  return clamp(g, 1 / 6, 16);
}
function exactHit(at,y,p,len,drum) {
  const time=clamp(Math.round(at*FINE),0,FAR), pitch=clamp(Math.round(y),0,12800), v=clamp(Math.round(p),1,127);
  const m=drum?[time,pitch,v]:[time,pitch,v,clamp(Math.round((at+len)*FINE),0,FAR),pitch,v];
  return { k:drum ? 1 : 0, m, len, fine:at - m[0]/FINE };
}
/** cut a drawn line into discrete grid-quantized notes; pitch follows the line by key and scale */
function sliceStroke(s, t, q, opts = {}) {
  const P = paper(s, t), k = lockOf(P, q), l = onward(points(q));
  if (l.length < 2) return null;
  const x0 = l[0][0], x1 = l.at(-1)[0];
  if (x1 - x0 < 0.05) return null;
  if(k.rhythm && opts.grid==null && !opts.triplets) {
    return ruledLine(P,{...k,time:100},l,false).notes.map(z=>({
      ...exactHit(z.at,z.c??z.pad*100+50,z.v,z.len,P.drum),layer:q.layer||0
    }));
  }
  const grid = songGrid(s, P.tr, opts);
  const pitchLock = { ...k, to: opts?.to || (k.to === 'free' ? 'key' : k.to), pull: 100 };
  const f = sampler(l);
  const out = [];
  const startCell = Math.max(0, Math.floor((x0 + 1e-6) / grid));
  const endCell = Math.ceil((x1 - 1e-4) / grid);
  if (endCell - startCell > 256) return { why: 'Slice up to 256 notes at once' };
  for (let ci = startCell; ci < endCell; ++ci) {
    const gx = ci * grid, cellEnd = (ci + 1) * grid;
    const segA = Math.max(gx, x0), segB = Math.min(cellEnd, x1);
    if (segB - segA < 0.02) continue;
    const mid = clamp((segA + segB) / 2, x0, x1);
    const [, y, p] = f(mid);
    if (P.drum) {
      const pad = clamp(Math.floor(y / 100), 0, P.rows - 1);
      out.push(exactHit(gx,pad*100+50,p,grid,true));
    } else {
      const lines = K.linesAt(s, P.tr, pitchLock, gx + 0.01);
      const c = lines.length ? lines[K.nearest(lines, y)].c : Math.round(y / 100) * 100;
      out.push(exactHit(gx,c,p,grid*.88,false));
    }
  }
  return out.length ? out : null;
}
/** 2D segment intersection test (segments [a,b] and [c,d]) */
function segHit(a, b, c, d) {
  const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  return false;
}
/** test whether a cut path ([[x,y],...] in sixteenths & cents) crosses stroke r */
function crosses(r, cutPath, tolX = 0.35, tolY = 80) {
  if (!cutPath || cutPath.length < 2) return false;
  const pts = r?.path || (r?.q ? onward(points(r.q)) : []);
  if (pts.length < 2) return false;
  for (let i = 0; i < cutPath.length - 1; ++i) {
    const c = cutPath[i], d = cutPath[i + 1];
    for (let j = 0; j < pts.length - 1; ++j) {
      if (segHit(pts[j], pts[j + 1], c, d)) return true;
    }
  }
  return pts.some(p => nearSeg(p[0], p[1], cutPath, tolX, tolY));
}
/** why a list is no list of marks; '' it is */
function wrong(l) {
  if (!Array.isArray(l)) return 'bad';
  for (const q of l) if (q?.source || (q?.layer!=null && (!Number.isInteger(q.layer)||q.layer<0||q.layer>4095)) || (q?.len != null && !(Number.isFinite(q.len) && q.len >= 0 && q.len <= 256)) ||
    (q?.fine != null && !(Math.abs(q.fine) <= .5 && Number.isFinite(q.fine)))) return 'bad';
  for (const q of l) if (!q || !Number.isInteger(q.k) || q.k < 0 || q.k > 3 || !Array.isArray(q.m) || !q.m.length || q.m.length % 3 || q.m.length > LONG * 3 || !q.m.every((v, i) => Number.isInteger(v) && v >= (i % 3 === 2 ? 1 : 0) && v <= [FAR, 12800, 127][i % 3]) || (q.q != null && !(q.q >= 0 && q.q <= 100)) || (q.sid != null && !(Number.isInteger(q.sid) && q.sid >= 0))) return 'bad';
  return l.length > MOST || l.reduce((n, q) => n + q.m.length / 3, 0) > POINTS ? 'full' : '';
}

root.S88Chalk = { brush, sketch, FINE, KINDS, MOST, POINTS, visible, board, cachedBoard, buildBoard, localCopy: (/** @type {Op} */ op)=>localCopies.has(op), exactHit, of, drawn, points, stroke, turns, paper, read, all, notes, kept, written, saved, inked, write, played, material, windows, periodOf, install, gridEdit, afterErase, visibleInk, own, box, change, rub, clearRange, clearPad, drumLength, drumHitAt, songGrid, sliceStroke, crosses, wrong };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Chalk;
})(typeof window !== 'undefined' ? window : globalThis);
