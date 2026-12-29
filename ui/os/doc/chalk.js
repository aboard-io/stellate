// What is drawn on the sheet of the Handwriting room (docs/HANDWRITING.md), and the notes it is. A track has a drawing of its
// own, and a lock (lock.js). Pen edits write real pattern notes.
// Playback and export always read the pattern.
//   chalk   { how: 'slide' | 'keys', hide, strokes, put: [bar, bars, ...], sum }     put, sum: bars and signature of the written notes
//   stroke  { k: 0 line, 1 dots, 2 shade, 3 scribble; m: [x, y, p, ...]; q: how far it is straightened, 0..100 }
//           x in 1/32 of a sixteenth from the start of the song (pattern start when parked); y in cents (6000 is C4), and on drums in 1/100 of a line of
//           the kit, counted from its first pad; p how hard, 1..127
(function (root) {
'use strict';
const O = root.S88Ops || require('./ops.js'), K = root.S88Lock || require('./lock.js');
const Cells = () => root.S88Cells || require('./cells.js'), Music = () => root.S88CellMusic || require('./cell-music.js');
const M = () => root.S88;
const FINE = 32, KINDS = ['line', 'dots', 'shade', 'scribble'], MOST = 1200, POINTS = 12000, LONG = 400, FAR = 1 << 20;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), mix = (a, b, f) => a + (b - a) * f;
const INK = { how: 'slide', hide: 0, strokes: [], put: [], sum: 0, lines: [] };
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
/** what a mark is read against */
function paper(s, t) {
  const tr = s.tracks[t], ink = of(tr), drum = tr.mode === 3;
  return { s, t, tr, drum, how: ink.how, lock: K.of(tr), rows: drum ? M().padsOf(tr) : 0, slow: 2 }; // One eighth note at every tempo.
}
/** the lock as a mark has it: straightened, it is nearer to its lines and its grid than the rest of the sheet */
const lockOf = (P, q) => (q.q ? { ...P.lock, pull: Math.max(P.lock.pull, q.q), time: Math.max(P.lock.time, q.q) } : P.lock);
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
function snap(k,x) {
  const origin = Math.floor(x/16)*16;
  return origin + K.quantise(x-origin,k.grid,k.time);
}
/** a dot, or each of a row of them */
function dot(P, k, at, y, p, long) {
  const on = Math.max(0, snap(k,at));
  if (P.drum) return { at: on, len: 1, pad: clamp(Math.floor(y / 100), 0, P.rows - 1), v: vel(p) };
  const lines = K.linesAt(P.s, P.tr, k, on);
  return { at: on, len: long, c: tone(P, k, lines, y), v: vel(p) };
}
/** a pitch that is struck: a key's own on a chalk of keys, else drawn to the lines */
function tone(P, k, lines, y) {
  if (!lines.length) return P.how === 'keys' ? Math.round(y / 100) * 100 : y;
  const c = lines[K.nearest(lines, y)].c, off = clamp(y - c, -60, 60) * (1 - k.pull / 100);
  return P.how === 'keys' ? c : c + off;
}
/** hits in even time along a line */
function row(P, k, l, each) {
  const f = sampler(l), out = [];
  for (let x = l[0][0], i = 0; x <= l.at(-1)[0] + each * .2 && i < 2048; x += each, ++i) { const [, y, p] = f(Math.min(x, l.at(-1)[0])); out.push(dot(P, k, x, y, p, each * .8)); }
  // (two that the grid brought to one place are one)
  return out.filter((q, i) => !i || q.at - out[i - 1].at > .02 || q.pad !== out[i - 1].pad);
}
function rolled(P, k, l, T) {
  const n = T.at.length, xs = l.map(q => q[0]), a = Math.min(...xs), b = Math.max(...xs), from = Math.max(0, snap(k,a));
  const to = Math.max(from + .25, snap(k,b)), even = i => mix(from, to, i / Math.max(1, n - (T.side ? 0 : 1)));
  const hits = T.at.map((j, i) => {
    const own = T.side ? even(i) : from + (l[j][0] - a) * (to - from) / Math.max(1e-6, b - a);
    return { at: mix(own, even(i), k.time / 100), y: l[j][1], p: l[j][2] };
  }).slice(0, T.side ? -1 : undefined);
  hits.sort((x, y) => x.at - y.at);
  const gap = i => Math.max(.12, (hits[i + 1]?.at ?? hits[i].at + (to - from) / Math.max(1, hits.length - 1)) - hits[i].at);
  const flatK = { ...k, time: 0 };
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
    return { notes: [hit], dots: [hit] };
  }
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
  if (was && was.key.every((x, i) => x === key[i])) return was.list;
  const P = paper(s, t);
  const list = ink.strokes.map((q, i) => { let r = each.get(q); if (!r || !r.key.every((x, j) => x === key[j])) each.set(q, r = { key, is: read(P, q) }); return { q, i, ...r.is }; });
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
const due = (s, tr, z) => clamp(Math.round(z.at / divOf(tr)), 0, Math.round(root.S88Edits.songBars(s) * 16 / divOf(tr)) - 1);
/** a note as a pattern keeps it: from the pattern's first step, in the track's own steps. Its curves are what was drawn */
function kept(s, tr, z, start) {
  const div = divOf(tr), step = due(s, tr, z) - Math.round(start / div), o = clamp(Math.round(((z.at - start) / div - step) * 100), -50, 50);
  const base = { s: step, o, l: clamp(Math.round(z.len / div * 1000) / 1000, .05, 256), v: z.v, ink: 1 };
  if (z.pad != null) return M().note({ ...base, n: z.pad, l: 1 });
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
/** a number for some notes: another number, other notes */
function sum(list) { let h = 2166136261; const text = JSON.stringify(list); for (let i = 0; i < text.length; ++i) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 1; }
/** the drawing is in the grid as it is now */
// Compare the written notes. A DEGREE track can need a different key for
// exactly the same sounding pitch after an edit to the chord beneath it.
const signatures = new WeakMap();
function signature(s, t) {
  const list = all(s, t);
  if (!signatures.has(list)) {
    const heard = notes(s, t), written = heard.map(z => kept(s, s.tracks[t], z, 0)).filter(Boolean);
    signatures.set(list, { sum: sum(written), heard, written });
  }
  return signatures.get(list);
}
/** the steps the drawing was written to: drawn notes copied to other bars are a part like any other */
const own = tr => { const { put } = of(tr), spb = Cells().steps(tr); return at => put.some((from, i) => !(i % 2) && at >= from * spb && at < (from + put[i + 1]) * spb); };
function saved(s, t) {
  const tr = s.tracks[t], c = of(tr);
  if (!c.put.length) return !c.strokes.length || !signature(s, t).heard.length;
  const sig = signature(s, t);
  // Older songs hashed sounding pitches. Both stamps also need matching grid notes.
  if (c.sum !== sig.sum && c.sum !== (sig.legacy ??= sum(sig.heard))) return false;
  if (sig.patterns !== tr.patterns) {
    const keys = l => l.map(q => M().note({ ...Music().bare(q), s: q.s })).sort((a, b) => a.s - b.s || a.n - b.n || (a.o||0) - (b.o||0));
    const ours = own(tr), ink = [];
    // (a copy put in other bars is an ordinary part by now; a drawn note that chance leaves out is missing)
    for (const l of Cells().clips(s, t)) for (const h of Cells().notes(s, t, l)) if (h.note.ink && !h.quiet && ours(h.at)) ink.push({ ...h.note, s: h.at });
    sig.matches = O.equal(keys(sig.written), keys(ink));
    sig.patterns = tr.patterns;
  }
  return sig.matches;
}
// When harmony or lock settings have changed, show the actual pattern
// until a pen edit writes the new interpretation of the line.
const visibleInk = (s,t) => saved(s,t) ? own(s.tracks[t]) : () => false;
/** what a track plays in some bars but the notes that were drawn, with its lanes: what the drawing is put beside */
function beside(s, t, from, to) {
  const tr = s.tracks[t], spb = Cells().steps(tr), a = from * spb, b = to * spb, out = [], lanes = new Map(), ours = own(tr);
  let mangles = [], most = 0;
  for (const c of Cells().clips(s, t)) {
    if (c.to <= a || c.from >= b) continue;
    for (const h of Cells().notes(s, t, c)) if (!h.quiet && h.at >= a && h.at < b && !(h.note.ink && ours(h.at))) { const { ink, ...q } = Music().bare(h.note); out.push({ ...q, s: h.at - a }); }
    const q = Cells().kept(s, t, c.from / spb), lo = Math.max(a, c.from), hi = Math.min(b, c.to), at = q.notes.at - c.from;
    if (hi - lo > most) { most = hi - lo; mangles = q.notes.src.mangles || []; }
    for (const { l, key, vals } of Music().lanesOf(q.notes.src, at + lo, at + hi)) {
      const row1 = lanes.get(key) || Music().unlaned(l, Array(b - a).fill(-1));
      vals.forEach((v, i) => { row1.vals[lo - a + i] = v; });
      lanes.set(key, row1);
    }
  }
  return { notes: out, lanes: [...lanes.values()], mangles };
}
/** the drawing of a track written in its clips: { ops, bars: [from, to] } or { why } */
function write(s, t, before = s) {
  const tr = s.tracks[t], ink = of(tr), list = signature(s, t).heard, bars = new Set(), spb = Cells().steps(tr);
  for (let i = 0; i < ink.put.length; i += 2) for (let b = 0; b < ink.put[i + 1]; ++b) bars.add(ink.put[i] + b);
  const now = new Set();
  const first = z => Math.floor(due(s, tr, z) / spb);
  for (const z of list) for (let b = first(z); b < Math.max(first(z) + 1, Math.ceil((z.at + z.len - .3) / 16)); ++b) { bars.add(b); now.add(b); }
  const group = set => { const l = []; for (const b of [...set].sort((x, y) => x - y)) { const q = l.at(-1); if (q && q[0] + q[1] === b && q[1] < Math.floor(256 / spb)) q[1]++; else l.push([b, 1]); } return l; };
  let w = s; const ops = [], add = l => { ops.push(...l); w = O.applyAll(w, l); };
  for (const [from, n] of group(bars)) {
    const rest = beside(w, t, from, from + n), mine = list.filter(z => first(z) >= from && first(z) < from + n).map(z => kept(s, tr, z, from * 16)).filter(Boolean).filter(q => q.s < n * spb);
    const src = { len: n * spb, notes: [...rest.notes, ...mine].sort((a, b) => a.s - b.s || a.n - b.n), mangles: rest.mangles, lanes: rest.lanes };
    if (src.notes.length > 4096) return { why: 'full' };
    const r = Cells().paste(w, t, from, { long: n * spb, drum: tr.mode === 3, steps: spb, notes: { from: 0, to: n * spb, src, at: 0, plays: 0, die: [1, t, 0, 0], name: String(tr.name).slice(0, 16) } }, true);
    if ('why' in r) return { why: r.why };
    add(r.ops);
  }
  // A shared pattern can be left behind when paste gives each section
  // its own copy. Keep its original hand with the untouched notes.
  const playing = new Set(layout(w,t).map(q => q.p));
  if (layout(before,t).some(q => q.p >= 0 && !playing.has(q.p))) {
    const bank = originals(before,w,t,of(before.tracks[t]));
    for (const [p,local] of bank) {
      const pat = w.tracks[t].patterns[p];
      if (!playing.has(p) && !pat.chalk && pat.notes.some(n => n.ink))
        add([O.set(['tracks',t,'patterns',p,'chalk'],local)]);
    }
  }
  if (list.some(z => z.gain)) add(listens(w, t));
  const strokes = ink.strokes.map(q => {
    if (!('lock' in q)) return q;
    const {lock,...mark} = q;
    return mark;
  });
  add([O.set(['tracks', t, 'chalk'], { ...ink, strokes, put: group(now).flat(), sum: signature(s, t).sum, lock:tr.lock || null })]);
  const at = [...now];
  return { ops, bars: at.length ? [Math.min(...at), Math.max(...at) + 1] : null };
}
/** does a clip of a track (its first sixteenth, its end) have notes that were drawn, and is the drawing still there? */
const inked = (s, t, from, to) => { const spb = Cells().steps(s.tracks[t]) / 16; return !!of(s.tracks[t]).strokes.length && Cells().clips(s, t).some(c => c.from < to * spb && c.to > from * spb && Cells().notes(s, t, c).some(h => h.note.ink)); };
const played = s => s;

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

// Resizing a part clips held lines and carries the originals of intact
// slices with them. All of this belongs to the same undo step.
function resize(before,s,t,pieces) {
  const tr = s.tracks[t], ink = of(tr), strokes = [], put = [], lines = [];
  let start = 0;
  for (const piece of pieces) {
    const a = piece.a/16, b = a + piece.len/16, by = start-a;
    start += piece.len/16;
    if (piece.blank) continue;
    const part = fragment(ink,a,b,by);
    put.push(...part.put);
    lines.push(...part.lines);
    for (const q of ink.strokes) cutStroke(q,a*512,b*512,by*512,strokes);
  }
  const op = O.set(['tracks',t,'chalk'],{...ink,strokes,put,lines});
  const next = O.apply(s,op);
  if (tr.mode === 4 || !ink.put.length || !saved(before,t) || saved(next,t)) return [op];
  return [op,...(write(next,t,before).ops || [])];
}

// One drawing per pattern, in bars from its beginning. The sheet is the
// projection of those drawings at the sections that actually play them.
function layout(s,t) {
  let end = 0;
  return s.sections.map((sec,k) => {
    const start = end;
    end += sec.bars*(sec.repeat || 1);
    return { start,end,p:root.S88Edits.sceneOf(s,k)?.pats[t] };
  });
}
function fragment(ink,start,end,by,used = new Set()) {
  const move = q => ({ ...q,m:q.m.map((v,i) => i%3 ? v : clamp(v + by*16*FINE,0,FAR)) });
  const inside = q => start*16*FINE <= q.m[0] && q.m[0] < end*16*FINE;
  const strokes = ink.strokes.filter(inside).map(move);
  const lock = strokes.length && 'lock' in strokes[0] ? strokes[0].lock : ink.lock;
  const ids = new Set(strokes.map(q => q.sid)), lines = [], put = [], remap = new Map();
  for (const l of ink.lines) if (ids.has(l.id)) {
    let id = l.id;
    while (used.has(id)) ++id;
    used.add(id);
    lines.push({id,orig:move(l.orig)});
    remap.set(l.id,id);
  }
  for (const q of strokes) if (q.sid) q.sid = remap.get(q.sid);
  for (let i=0;i<ink.put.length;i+=2) {
    const a = Math.max(start,ink.put[i]), b = Math.min(end,ink.put[i]+ink.put[i+1]);
    if (a<b) put.push(a+by,b-a);
  }
  return { ...ink,lock,strokes,lines,put };
}
// Match unchanged patterns by identity through insertions and removals.
function originals(before,s,t,ink) {
  const tr = before.tracks[t], patterns = s.tracks[t].patterns, bank = new Map();
  const indices = new Map(patterns.map((pat,i) => [pat,i]));
  patterns.forEach((pat,p) => { if (pat.chalk) bank.set(p,pat.chalk); });
  for (const {p,start,end} of layout(before,t)) {
    const old = tr.patterns[p];
    if (!old) continue;
    const i = indices.get(old) ?? (patterns.length < tr.patterns.length ? -1 : p);
    if (i<0) continue;
    const bars = old.len/Cells().steps(tr);
    const part = fragment(ink,start,Math.min(end,start+bars),-start);
    // Shared occurrences describe the same attacks. Keep the fullest pass.
    if (part.strokes.length > (bank.get(i)?.strokes.length || 0)) bank.set(i,part);
  }
  return bank;
}
function switchInk(before,s,t) {
  const now = layout(s,t), old = before.tracks[t], tr = s.tracks[t];
  const added = tr.patterns.length > old.patterns.length;
  if (!added && O.equal(layout(before,t),now)) return [];
  const ink = of(tr), path = ['tracks',t], ops = [];
  const bank = originals(before,s,t,ink);
  // Copy Notes gives a pattern its own clip IDs and name. Its attacks
  // still have the same drawing, even when the copy starts offstage.
  if (added) tr.patterns.forEach((pat,p) => {
    if (bank.has(p) || old.patterns.includes(pat) || !pat.notes.some(n => n.ink)) return;
    for (const [i,local] of bank) {
      const src = tr.patterns[i];
      if (pat.len === src.len && O.equal(pat.notes,src.notes)) {
        bank.set(p,local);
        break;
      }
    }
  });
  const used = new Set(), visible = new Set();
  let sheet = { ...ink,strokes:[],lines:[],put:[] };
  for (const {p,start,end} of now) {
    const local = bank.get(p);
    if (!local) continue;
    const bars = tr.patterns[p].len/Cells().steps(tr);
    for (let at=start;at<end;at+=bars) {
      const part = fragment(local,0,Math.min(bars,end-at),at,used);
      if (part.strokes.length === local.strokes.length) visible.add(p);
      if (!sheet.strokes.length) sheet = part;
      else {
        // Two loops can have been written with different time locks.
        if (!O.equal(sheet.lock,part.lock))
          for (const q of part.strokes) if (!('lock' in q)) q.lock = part.lock;
        sheet.strokes.push(...part.strokes);
        sheet.lines.push(...part.lines);
        sheet.put.push(...part.put);
      }
    }
  }
  for (const [p,local] of bank) {
    const parked = visible.has(p) ? undefined : local;
    if (tr.patterns[p]?.chalk !== parked)
      ops.push(O.set([...path,'patterns',p,'chalk'],parked));
  }
  const next = O.apply(s,O.set([...path,'chalk'],sheet));
  ops.push(O.set([...path,'chalk'],{...sheet,sum:signature(next,t).sum}));
  return ops;
}
function gridEdit(before,s,t) {
  const tr = s.tracks[t], old = before.tracks[t], ops = [];
  // A grid edit belongs to the pattern, even if this dispatch also
  // changes where it plays. Compare both versions on the old timeline.
  if (tr.patterns !== old.patterns && tr.patterns.length >= old.patterns.length) {
    const patterns = old.patterns.map((pat,p) => tr.patterns.includes(pat) ? pat : tr.patterns[p]);
    const edited = O.apply(before,O.set(['tracks',t],{...tr,patterns}));
    ops.push(...cutsFor(before,edited,t));
    for (const [p,pat] of patterns.entries()) {
      const parked = pat.chalk;
      if (!parked || old.patterns[p].notes === pat.notes) continue;
      const bars = Math.ceil(pat.len/Cells().steps(tr));
      const show = song => O.applyAll(song,[
        O.set(['sections'],[{scene:song.scenes[0].id,bars}]),
        O.set(['scenes',0,'pats',t],p), O.set(['tracks',t,'chalk'],parked)
      ]);
      for (const op of cutsFor(show(before),show(edited),t)) {
        if (op.path[2] === 'chalk') op.path = ['tracks',t,'patterns',p,'chalk'];
        ops.push(op);
      }
    }
  }
  return ops.concat(switchInk(before,O.applyAll(s,ops),t));
}
// A return to the original line must never restore an erased attack.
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
function cutsFor(before,s,t) {
  const tr = s.tracks[t], old = before.tracks[t], ink = of(old);
  const ours = own(old);
  const keyOf = n => JSON.stringify(M().note({ ...Music().bare(n), s:n.s }));
  const events = song => {
    const out = new Map();
    for (const c of Cells().clips(song,t)) for (const h of Cells().notes(song,t,c,true)) {
      if (!h.note.ink || !ours(h.at)) continue;
      const key = keyOf({...h.note,s:h.at});
      out.set(key,h);
    }
    return out;
  };
  const was = events(before), now = events(s);
  const cuts = new Set();
  const attack = n => [n.s,n.o || 0,n.n].join('/');
  for (const [key,h] of was) if (!now.has(key))
    cuts.add(attack({...h.note,s:h.at}));
  if (!cuts.size) return [];
  // Read the pen with the time lock that wrote the notes.
  const source = 'lock' in ink ? O.apply(before,O.set(['tracks',t,'lock'],ink.lock)) : before;
  const strokes = [], P = paper(source,t);
  const cut = z => {
    const n = kept(source,source.tracks[t],z,0);
    return n && (cuts.has(attack(n)) || (!now.size && ours(n.s)));
  };
  const matches = z => {
    const n = kept(source,source.tracks[t],z,0);
    if (!n) return false;
    const key = keyOf(n);
    return now.has(key) && was.has(key);
  };
  for (const r of written(source,t)) {
    const spans = r.notes.filter(cut).map(z => [z.at-.016,z.at+z.len-.005]);
    if (!spans.length) { strokes.push(r.q); continue; }
    const rest = r.notes.filter(z => !cut(z));
    if (!rest.length) continue;
    let left = [r.q];
    for (const [a,b] of spans)
      left = clearRange(left,a,b,P.drum,left[0] === r.q ? [r] : null);
    // Cutting the geometry can shift a row's first beat. In that case
    // retain its surviving attacks as individual marks at their old times.
    const hits = left.flatMap(q => read(P,q).notes);
    if (hits.length === rest.length && hits.every(matches)) strokes.push(...left);
    else for (const z of rest) {
      const q = exactHit(z.at,z.c ?? z.pad*100+50,z.v,z.len,P.drum);
      if (matches(read(P,q).notes[0])) strokes.push(q);
    }
  }
  const chalk = afterErase(ink,strokes);
  if (!strokes.length) chalk.put = [];
  const path = ['tracks',t], ops = [];
  const next = O.apply(source,O.set([...path,'chalk'],chalk));
  const notes = written(next,t).flatMap(r => r.notes).sort((a,b) => a.at-b.at);
  const grid = notes.map(z => kept(next,next.tracks[t],z,0)).filter(Boolean);
  ops.push(O.set([...path,'chalk'],{ ...chalk, sum:sum(grid) }));
  // Grid-owned notes must survive the next pen edit.
  const keep = new Set(grid.map(keyOf));
  const release = new Set();
  for (const [key,h] of now) {
    if (!was.has(key) || !keep.has(key)) release.add(h.note);
  }
  if (release.size) tr.patterns.forEach((p,i) => {
    p.notes.forEach((n,j) => {
      if (release.has(n)) ops.push(O.set([...path,'patterns',i,'notes',j,'ink'],undefined));
    });
  });
  return ops;
}

// ======================================================================= what is done to marks
const box = l => { const x = [], y = []; for (const q of l) for (let i = 0; i < q.m.length; i += 3) { x.push(q.m[i]); y.push(q.m[i + 1]); } return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) }; };
const every = (q, f) => ({ ...q, m: q.m.map((v, i) => (i % 3 === 2 ? v : i % 3 ? clamp(Math.round(f(q.m[i - 1], v)[1]), 0, 12800) : clamp(Math.round(f(v, q.m[i + 1])[0]), 0, FAR))) });
/** marks moved (by: sixteenths, up: cents), stretched in time (wide), turned over (flip: upside down; back: end first) */
function change(l, { by = 0, up = 0, wide = 1, flip = false, back = false } = {}) {
  const b = box(l), d = by * FINE;
  const edge = q => q.m[0]/FINE + (q.fine || 0);
  const end = q => q.len && q.k !== 1 ? edge(q)+q.len : edge(q);
  const right = back ? Math.max(...l.map(q => q.len ? end(q) : box([q]).x1/FINE)) : 0;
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
function clearRange(list, from, to, drum = false, readAll = null) {
  const out = [];
  list.forEach((q, i) => {
    const l = points(q), r = readAll?.[i];
    if (drum && q.k < 3 && r?.dots?.length > 1 && !r.roll) {
      const pts = r.dots.map(d => [d.at, d.pad * 100 + 50, d.v]);
      const gone = pts.map(p => p[0] >= from && p[0] < to);
      if (!gone.some(Boolean)) { out.push(q); return; }
      out.push(...emitRuns(q, pts, gone, true));
      return;
    }
    if (l.length < 2) {
      const x = drum && r?.dots?.length === 1 ? r.dots[0].at : l[0][0];
      if (x < from || x >= to) out.push(q);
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
  for (const r of all(s, t)) {
    for (const z of r.notes) {
      if (z.pad !== pad) continue;
      const d = Math.abs(z.at - step);
      if (d <= far) { far = d; best = { i: r.i, at: z.at, pad: z.pad, v: z.v }; }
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
  const m = flat(drum ? [[at,y,p]] : [[at,y,p],[at+len,y,p]]);
  return { k:drum ? 1 : 0, m, len, fine:at - m[0]/FINE };
}
/** cut a drawn line into discrete grid-quantized notes; pitch follows the line by key and scale */
function sliceStroke(s, t, q, opts = {}) {
  const P = paper(s, t), k = lockOf(P, q), l = onward(points(q));
  if (l.length < 2) return null;
  const x0 = l[0][0], x1 = l.at(-1)[0];
  if (x1 - x0 < 0.05) return null;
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
      out.push(exactHit(gx,pad*100+50,p,1,true));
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
  for (const q of l) if ((q?.len != null && !(Number.isFinite(q.len) && q.len >= 0 && q.len <= 256)) ||
    (q?.fine != null && !(Math.abs(q.fine) <= .5 && Number.isFinite(q.fine)))) return 'bad';
  for (const q of l) if (!q || !Number.isInteger(q.k) || q.k < 0 || q.k > 3 || !Array.isArray(q.m) || !q.m.length || q.m.length % 3 || q.m.length > LONG * 3 || !q.m.every((v, i) => Number.isInteger(v) && v >= (i % 3 === 2 ? 1 : 0) && v <= [FAR, 12800, 127][i % 3]) || (q.q != null && !(q.q >= 0 && q.q <= 100)) || (q.sid != null && !(Number.isInteger(q.sid) && q.sid >= 0))) return 'bad';
  return l.length > MOST || l.reduce((n, q) => n + q.m.length / 3, 0) > POINTS ? 'full' : '';
}

root.S88Chalk = { FINE, KINDS, MOST, POINTS, of, drawn, points, stroke, turns, paper, read, all, notes, kept, written, saved, inked, write, played, resize, gridEdit, afterErase, visibleInk, own, box, change, rub, clearRange, clearPad, drumHitAt, songGrid, sliceStroke, crosses, wrong };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Chalk;
})(typeof window !== 'undefined' ? window : globalThis);
