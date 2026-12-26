// The clips of a track in the parts of a song: moved, copied, trimmed, split and taken away where they are, anywhere on
// the bars. A part plays a pattern of each track from its first bar. A clip that starts later, stops earlier or stands
// across two parts is written as a pattern of that part alone: what is heard, step for step, with rests around it. Its
// `spans` say where in the pattern a clip is, so the song shows it as long as it is. A place that is the plain pattern
// again (moved back, copied to a part's start) names the pattern itself, so that its notes are still written once.
//
// A clip is a window on its MUSIC: a pattern that goes round for ever, before and after. from, to: where the window is,
// in steps of the track from the start of the song; at: the step of the music its first step plays. An edit moves the
// window or the music under it, and no more, so nothing of a clip is lost by it. What the window does not show is kept
// beside the notes: a span has the length of the music (loop) and where it starts in it (at), and where the notes of the
// span are not all of the music, the pattern has the rest in `srcs`. Notes edited by hand since are part of the music.
//
// Each function takes the song (never changes it) and gives { ops }, or { why } in words. Bars and beats count from 0, in
// bars. Defines window.S88Cells.
(function (root) {
'use strict';
const O = root.S88Ops || require('./ops.js'), E = root.S88Edits || require('./edits.js');
const TYPES = root.S88SubTypes || require('./sub-types.js');
const M = () => root.S88;
/** @typedef {{ len: number, notes: any[], subs?: any[], lanes?: any[], mangles?: any[], padSteps?: number[] }} Music a pattern, its name aside */
/** @typedef {{ from: number, to: number, pat: any, p: number, k: number, i: number, span: number, name: string, phase: number, go: number, at: number, loop: number, plays: number, free: boolean,
 *   on?: number, more?: number, src?: number, stop?: number, nat?: number, rest?: number }} Piece what a part has of a clip. pat: the pattern the part plays, p its place, go the
 * step of it that plays first (phase: that, inside the pattern). at, loop: the same in the clip's music. span: which of the pattern's spans it is, -1 the whole pattern. on: it goes on from the part before; more: into the next */
/** @typedef {{ from: number, to: number, list: Piece[] }} Seen a clip as the song has it */
/** @typedef {{ from: number, to: number, src: Music, at: number, plays: number, name: string, p: number, stop?: number, nat?: number, rest?: number, mended?: boolean }} Clip a clip with its
 * music. plays: how often the music had played before its step 0 (a LIFE SUB goes on from there). stop: the step of the music where a note still sounding is cut; none: it
 * rings, as a pattern's do. nat: where the clip ended before that end was moved, and rest, where its notes were cut then: put back there, it is as it was */
const MOST = 256, NOTES = 4096, BARS = 256, SECTIONS = 512; // (a pattern's steps and notes, a section's bars, a song's sections: schema.js)
const mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n;
/** @param {any} tr */
const steps = tr => Math.round(16 / (M()._internal.DIV_STEPS[tr.div ?? 1] || 1));
/** @param {any} x */
const bars = x => x.bars * (x.repeat || 1);
/** @param {Song} s @param {number} k @param {number} t */
const patOf = (s, k, t) => { const p = E.sceneOf(s, k)?.pats[t] ?? -1; return p >= 0 && s.tracks[t].patterns[p] ? p : -1; };
const lives = (/** @type {Music} */ src) => (src.subs || []).some(u => TYPES.of(u).own);
const freely = (/** @type {Song} */ s, /** @type {number} */ t) => /** @type {any} */ (s.tracks[t]).clock === 'FREE';

// ======================================================================= the clips there are
/** where in a pattern its clips are: null, it is one from end to end. (A note put where there was none is in no span: then
 * the whole pattern is shown) @param {any} pat */
function spans(pat) {
  const l = pat.spans;
  if (!l?.length || !pat.notes.every((/** @type {any} */ n) => l.some((/** @type {any} */ q) => n.s >= q.s && n.s < q.s + q.len))) return null;
  return l;
}
/** the clips of one part, in the order they play @param {Song} s @param {number} t @param {number} k @returns {Piece[]} */
function inPart(s, t, k) {
  const p = patOf(s, k, t);
  if (p < 0) return [];
  const tr = s.tracks[t], spb = steps(tr), began = E.sectionStart(s, k) * spb, long = bars(s.sections[k]) * spb, pat = tr.patterns[p], l = spans(pat);
  // (a track that runs FREE counts its patterns from the start of the song)
  const go = freely(s, t) ? began : 0, all = [], base = { pat, p, k, free: go !== 0 };
  if (!l) return [{ ...base, i: 0, span: -1, from: began, to: began + long, go, at: go, phase: mod(go, pat.len), loop: pat.len, name: pat.name, plays: lives(pat) ? E.playsBefore(s, t, k) : 0 }];
  for (let o = go - mod(go, pat.len); o < go + long; o += pat.len) for (const [span, q] of l.entries()) {
    const end = o + Math.min(pat.len, q.s + q.len), a = Math.max(go, o + q.s), b = Math.min(go + long, end);
    if (a >= b) continue;
    all.push({ ...base, i: all.length, span, from: began + a - go, to: began + b - go, go: a, phase: mod(a, pat.len), at: (q.at ?? q.s) + a - o - q.s, loop: q.loop || pat.len, name: q.name || pat.name, plays: q.plays || 0,
      ...q.on && a === o + q.s ? { on: 1 } : {}, ...q.more && b === end ? { more: 1 } : {}, ...q.src != null ? { src: q.src } : {}, ...q.stop != null ? { stop: q.stop } : {}, ...q.nat != null ? { nat: q.nat, rest: q.rest } : {} });
  }
  return all;
}
/** every clip of a track, each part's by itself @param {Song} s @param {number} t */
const of = (s, t) => s.tracks[t]?.mode === 4 ? [] : s.sections.flatMap((_, k) => inPart(s, t, k));
/** b goes on where a stops, as one clip: both say so. In a part that was cut from the one before it (section.on), a pattern goes on by itself
 * @param {Song} s @param {Piece} a @param {Piece} b */
const joins = (s, a, b) => a.to === b.from && (a.more && b.on ? a.loop === b.loop && a.at + a.to - a.from === b.at
  : !!s.sections[b.k].on && a.k === b.k - 1 && a.p === b.p && !spans(b.pat) && (b.free || mod(a.to - a.from, b.pat.len) === 0));
/** every clip of a track as it is seen: one that stands in two parts is one @param {Song} s @param {number} t @returns {Seen[]} */
const clips = (s, t) => of(s, t).reduce((/** @type {Seen[]} */ l, c) => { const q = l.at(-1); if (q && joins(s, /** @type {Piece} */ (q.list.at(-1)), c)) { q.to = c.to; q.list.push(c); } else l.push({ from: c.from, to: c.to, list: [c] }); return l; }, []);
/** the clip that is there: its pieces, one for each part it stands in @param {Song} s @param {number} t @param {number} where in bars @returns {Seen | null} */
function at(s, t, where) {
  if (!s.tracks[t]) return null;
  const q = (where + 1e-6) * steps(s.tracks[t]);
  return clips(s, t).find(c => q >= c.from && q < c.to) || null;
}

// ======================================================================= what is heard, as notes
/** @typedef {{ x: number, q: any, u: number, n: number }} Heard a note where it starts: q, on step x; of which SUB (u, -1 none) on which time round (n) */
/** a note without its step, and without what only the others of its SUB know it by */
const bare = (/** @type {any} */ n) => { const { s, id, lines, group, place, ...rest } = n; return rest; };
/** the notes of a pattern on its nth time round, as the engine has them (Mangles.cpp buildBar): a SUB's variant by the time round alone,
 * and a LIFE SUB's picture by the times before too @returns {{ q: any, u: number }[]} */
function round(/** @type {Song} */ s, /** @type {number} */ t, /** @type {Music} */ pat, /** @type {number} */ n, /** @type {number} */ plays) {
  const subs = pat.subs || [], drum = s.tracks[t].mode === 3, now = subs.map(u => E.variantAt(u, n));
  const out = pat.notes.map(q => ({ q, u: subs.findIndex(u => E.subInside(u, q)) })).filter(x => x.u < 0 || now[x.u] === (subs[x.u].sel || 0));
  subs.forEach((u, k) => { for (const q of TYPES.of(u).own ? TYPES.of(u).notes(s, drum, u, plays + n) : now[k] === (u.sel || 0) ? [] : E.variantNotes(/** @type {any} */ (pat), k, now[k])) out.push({ q, u: k }); });
  return out;
}
/** the notes of some music that start on its steps a to b, each with its condition answered @returns {Heard[]} */
function heard(/** @type {Song} */ s, /** @type {number} */ t, /** @type {Music} */ src, /** @type {number} */ a, /** @type {number} */ b, plays = 0) {
  const { len } = src, own = s.tracks[t].mode === 3 && src.padSteps || [], /** @type {Heard[]} */ out = [];
  const same = !src.subs?.length ? round(s, t, src, 0, 0) : null;
  for (let n = Math.floor(a / len); n * len < b; ++n) for (const { q, u } of same || round(s, t, src, n, plays)) {
    const each = own[q.n] || len; // (a pad with a length of its own goes round by itself)
    if (q.s >= each) continue;
    for (let x = n * len + mod(q.s - n * len, each); x < (n + 1) * len; x += each) {
      if (x < a || x >= b) continue;
      const sometimes = q.c >= 1 && q.c <= 3; // (every second, third or fourth time round)
      if (!sometimes || mod(Math.floor(x / each), q.c + 1) === 0) out.push({ x, q: sometimes ? { ...q, c: 0 } : q, u, n });
    }
  }
  return out;
}
/** where a note that starts at x ends @param {any} q @param {number} x @param {number | undefined} stop */
const cut = (q, x, stop) => stop != null && x + (q.l ?? 1) > stop ? { ...q, l: Math.max(0.01, stop - x) } : q;
/** a note sounds across this step of the music */
function across(/** @type {Song} */ s, /** @type {number} */ t, /** @type {Music} */ src, /** @type {number} */ plays, /** @type {number} */ x) {
  const most = Math.max(src.len, ...src.notes.concat(...(src.subs || []).flatMap(u => u.vars.map((/** @type {any} */ v) => v.notes))).map(q => q.l ?? 1));
  return heard(s, t, src, x - Math.ceil(most), x, plays).some(h => h.x + (h.q.l ?? 1) > x + 1e-9);
}
/** a lane's value on a step (Song3.cpp laneValue), -1 none @param {any} l @param {number} x */
function laneAt(l, x) {
  const n = l.vals.length, turn = Math.floor(x / n);
  if (!n) return -1;
  if (l.play === 'ONCE' && turn > 0) return l.vals.findLast((/** @type {number} */ v) => v >= 0) ?? -1;
  return l.vals[l.play === 'PINGPONG' && mod(turn, 2) ? n - 1 - mod(x, n) : mod(x, n)];
}
/** a lane by what it moves, and whether it is on */
const laneKey = (/** @type {any} */ l) => l.dst + (l.on === 0 ? ' off' : '');
const written = (/** @type {any} */ o) => JSON.stringify(Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => [k, o[k]]));
const inOrder = (/** @type {{ x: number, q: any }[]} */ l) => l.map(h => h.x + ' ' + written(bare(h.q))).sort();
/** two stretches of music sound the same, step for step and lane for lane */
function alike(/** @type {Song} */ s, /** @type {number} */ t, /** @type {Music} */ a, /** @type {number} */ x, /** @type {number} */ px, /** @type {Music} */ b, /** @type {number} */ y, /** @type {number} */ py, /** @type {number} */ long) {
  const notes = (/** @type {Music} */ m, /** @type {number} */ at, /** @type {number} */ plays) => inOrder(heard(s, t, m, at, at + long, plays).map(h => ({ ...h, x: h.x - at })));
  const keys = [...new Set([...a.lanes || [], ...b.lanes || []].map(laneKey))], lane = (/** @type {Music} */ m, /** @type {string} */ k) => (m.lanes || []).find(l => laneKey(l) === k);
  return O.equal(a.mangles || [], b.mangles || []) && O.equal(notes(a, x, px), notes(b, y, py)) && keys.every(k => {
    const l = lane(a, k), m = lane(b, k);
    return !!l && !!m && (l.shape || 'STEP') === (m.shape || 'STEP') && (l.intensity ?? 50) === (m.intensity ?? 50) && Array.from({ length: long }, (_, i) => laneAt(l, x + i) === laneAt(m, y + i)).every(Boolean);
  });
}

// ======================================================================= the music of a clip
const NONE = { subs: [], lanes: [], mangles: [], padSteps: [] };
/** a pattern without what belongs to its place: only what is there is written @param {any} q @returns {Music} */
const music = q => ({ len: q.len, notes: q.notes, ...Object.fromEntries(Object.keys(NONE).filter(f => q[f]?.length).map(f => [f, q[f]])) });
const lane = (/** @type {any} */ l) => ({ play: 'LOOP', on: 1, shape: 'STEP', intensity: 50, ...l });
/** the same music, however it is written */
function sameMusic(/** @type {any} */ a, /** @type {any} */ b) {
  if (a === b) return true;
  const tidy = (/** @type {any} */ q) => ({ ...NONE, ...music(q), lanes: (q.lanes || []).map(lane), notes: q.notes.map((/** @type {any} */ n) => n.s + ' ' + written(n)).sort() });
  return a.len === b.len && a.notes.length === b.notes.length && O.equal(tidy(a), tidy(b));
}
/** it goes round as it is written, each time the same */
const plain = (/** @type {Music} */ src) => !src.subs?.length && !src.padSteps?.some(Boolean) && !src.notes.some(q => q.c >= 1 && q.c <= 3 || q.s >= src.len) && (src.lanes || []).every(l => l.vals.length === src.len && (l.play || 'LOOP') === 'LOOP');
/** after how many steps it is all the same again: every variant, condition, pad and lane */
function period(/** @type {Music} */ src) {
  const gcd = (/** @type {number} */ a, /** @type {number} */ b) => { while (b) [a, b] = [b, a % b]; return a; }, turns = (/** @type {number} */ n) => n * src.len;
  const all = [src.len, ...(src.subs || []).filter(u => !TYPES.of(u).own).map(u => turns(u.vars.reduce((/** @type {number} */ n, /** @type {any} */ v) => n + (v.rep || 1), 0))),
    ...src.notes.concat(...(src.subs || []).flatMap(u => u.vars.map((/** @type {any} */ v) => v.notes))).filter(q => q.c >= 1 && q.c <= 3).map(q => (src.padSteps?.[q.n] || src.len) * (q.c + 1)),
    ...(src.padSteps || []).filter(Boolean), ...(src.lanes || []).filter(l => l.vals.length).map(l => (l.play === 'ONCE' ? Infinity : l.vals.length * (l.play === 'PINGPONG' ? 2 : 1)))];
  return all.reduce((a, b) => (b === Infinity || a === Infinity ? Infinity : a / gcd(a, b) * b), 1);
}
/** the music under a clip: what is kept of it, and over that what its patterns play now. A note changed by hand is changed in the
 * music. Where the times round are no longer alike, the music is as long as all of them @param {Song} s @param {number} t @param {Seen} c @returns {Clip} */
function known(s, t, c) {
  const one = c.list[0], last = /** @type {Piece} */ (c.list.at(-1)), { at, plays } = one, end = at + c.to - c.from, own = c.list.find(q => q.src != null && q.pat.srcs?.[q.src]);
  const tail = { ...last.stop != null ? { stop: last.stop } : {}, ...last.nat != null ? { nat: last.nat, rest: last.rest } : {} };
  const as = { from: c.from, to: c.to, at, plays, name: one.name, p: one.p, ...tail };
  if (!spans(one.pat) && c.list.length === 1) return { ...as, src: one.pat };
  const kept = own ? own.pat.srcs[/** @type {number} */ (own.src)] : null;
  /** @type {Music} */ const was = !spans(one.pat) ? one.pat : kept || { len: one.loop, notes: [], mangles: one.pat.mangles };
  // (its mangles, unless they are of another clip in the part)
  const chain = one.pat.srcs?.some((/** @type {any} */ q) => O.equal(q.mangles || [], one.pat.mangles || [])) ? was.mangles || [] : one.pat.mangles || [];
  const put = (/** @type {Piece} */ q) => at + q.from - c.from - q.go, now = c.list.flatMap(q => heard(s, t, music(q.pat), q.go, q.go + q.to - q.from, q.plays * +!spans(q.pat)).map(h => ({ x: h.x + put(q), q: bare(h.q) })));
  const then = heard(s, t, was, at, end, plays).map(h => ({ x: h.x, q: bare(h.q) }));
  // a note that is as it was has its whole length again, also where the clip cuts it
  const old = new Map();
  for (const h of then) { const k = h.x + written(cut(h.q, h.x, last.stop)); old.set(k, [...old.get(k) || [], h.q]); }
  let changed = now.length !== then.length || !O.equal(chain, was.mangles || []);
  const whole = now.map(h => { const q = old.get(h.x + written(h.q))?.pop(); if (!q) changed = true; return { x: h.x, q: q || h.q }; });
  // the lanes of its steps
  const keys = new Map((was.lanes || []).map(l => [laneKey(l), l])), values = new Map();
  for (const q of c.list) for (const l of q.pat.lanes || []) {
    if (l.dst.startsWith('MANGLE ') && !O.equal(q.pat.mangles || [], chain)) continue;
    const k = laneKey(l), v = values.get(k) || values.set(k, { l, vals: Array(end - at).fill(-1) }).get(k);
    for (let i = 0; i < q.to - q.from; ++i) v.vals[q.from - c.from + i] = laneAt(l, q.go + i);
  }
  for (const [k, v] of values) { const l = keys.get(k); if (!l && v.vals.every((/** @type {number} */ x) => x < 0)) values.delete(k); else if (!l || v.vals.some((/** @type {number} */ x, /** @type {number} */ i) => x !== laneAt(l, at + i))) changed = true; }
  for (const [k, l] of keys) if (!values.has(k) && !l.dst.startsWith('MANGLE ')) { if (Array.from({ length: end - at }, (_, i) => laneAt(l, at + i)).some(x => x >= 0)) changed = true; }
  if (!changed) return { ...as, src: was };
  const once = plain(was) ? folded(was, at, end, whole, values, last.stop) : null, mangles = chain.length ? { mangles: chain } : {};
  if (once) return { ...as, src: { ...music(was), ...once, ...mangles }, mended: c.list.length > 1 && !!kept };
  // (all the times round that it is heard in, one after another)
  const from = Math.floor(at / was.len) * was.len, to = Math.ceil(end / was.len) * was.len, back = (/** @type {number | undefined} */ x) => (x == null ? x : x - from);
  const around = [...heard(s, t, was, from, at, plays), ...whole, ...heard(s, t, was, end, to, plays)].map(h => ({ ...bare(h.q), s: h.x - from }));
  const all = [...new Set([...keys.keys(), ...values.keys()])].map(k => { const l = keys.get(k), v = values.get(k); return unlaned(v?.l || l, Array.from({ length: to - from }, (_, i) => (v && i >= at - from && i < end - from ? v.vals[i - at + from] : l ? laneAt(l, from + i) : -1))); });
  return { ...as, src: { len: to - from, notes: around.sort((a, b) => a.s - b.s || a.n - b.n), ...all.length ? { lanes: all } : {}, ...mangles }, at: at - from, plays: 0, ...last.stop != null ? { stop: back(last.stop) } : {}, ...last.nat != null ? { nat: back(last.nat), rest: back(last.rest) } : {}, mended: true };
}
/** a lane with a value for each step of its pattern @param {any} l @param {number[]} vals */
const unlaned = (l, vals) => ({ dst: l.dst, vals, play: 'LOOP', on: l.on ?? 1, ...l.shape ? { shape: l.shape } : {}, ...l.intensity != null ? { intensity: l.intensity } : {} });
/** what is heard on steps at to end, as one time round of a pattern: null, the times are not alike */
function folded(/** @type {Music} */ was, /** @type {number} */ at, /** @type {number} */ end, /** @type {{ x: number, q: any }[]} */ whole, /** @type {Map<string, any>} */ values, /** @type {number | undefined} */ stop) {
  const { len } = was, /** @type {Map<number, any[]>} */ on = new Map(), /** @type {any[]} */ notes = [], lanes = new Map((was.lanes || []).map(l => [laneKey(l), l]));
  for (const h of whole) on.set(h.x, [...on.get(h.x) || [], h.q]);
  const sort = (/** @type {any[]} */ l) => l.slice().sort((a, b) => a.n - b.n || (written({ ...a, l: 0 }) < written({ ...b, l: 0 }) ? -1 : 1) || a.l - b.l);
  for (let r = 0; r < len; ++r) {
    /** @type {any[] | null} */ let mine = null;
    for (let x = at + mod(r - at, len); x < end; x += len) {
      const l = sort(on.get(x) || []);
      if (!mine) { mine = l; continue; }
      if (l.length !== mine.length) return null;
      // (a note the clip's end cuts is as long as it is the other times)
      for (let i = 0; i < l.length; ++i) {
        if (written({ ...l[i], l: 0 }) !== written({ ...mine[i], l: 0 })) return null;
        if (l[i].l !== mine[i].l) { if (stop == null || Math.abs(x + l[i].l - stop) > 1e-9 || l[i].l > mine[i].l) return null; }
      }
    }
    notes.push(...mine ? mine.map(q => ({ ...q, s: r })) : was.notes.filter(q => q.s === r));
  }
  for (const [k, v] of values) {
    const l = lanes.get(k), vals = l ? l.vals.slice() : Array(len).fill(-1), seen = new Set();
    for (let i = 0; i < end - at; ++i) { const r = mod(at + i, len); if (seen.has(r) && vals[r] !== v.vals[i]) return null; seen.add(r); vals[r] = v.vals[i]; }
    lanes.set(k, l && O.equal(vals, l.vals) ? l : unlaned(v.l, vals));
  }
  return { len, notes: notes.sort((a, b) => a.s - b.s || a.n - b.n), ...lanes.size ? { lanes: [...lanes.values()] } : {} };
}

// ======================================================================= a part, written as one pattern
/** a clip, or as much of it as a part has */
/** @typedef {{ from: number, to: number, clip: Clip }} Bit */
/** the clips of a part as one pattern as long as the part @param {Song} s @param {number} t @param {Bit[]} list @param {number} began @param {number} long */
function composed(s, t, list, began, long) {
  const most = list.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a)), mangles = most.clip.src.mangles || [], turn = freely(s, t) ? mod(began, long) : 0;
  /** @type {any[]} */ const notes = [], /** @type {any[]} */ subs = [], /** @type {any[]} */ all = [], /** @type {Bit[]} */ whose = [], lanes = new Map();
  for (const bit of list) {
    const c = bit.clip, src = c.src, a = c.at + bit.from - c.from, b = a + bit.to - bit.from, here = (/** @type {number} */ x) => mod(x - a + bit.from - began + turn, long);
    // a SUB whose notes choose each other is a SUB here too, one for each time round that is all here
    const chosen = new Set(), rounds = heard(s, t, src, a, b, c.plays);
    (src.subs || []).forEach((u, k) => {
      if (TYPES.of(u).id !== 'LINKS') return;
      for (let n = Math.floor(a / src.len); n * src.len < b; ++n) {
        const x = n * src.len + u.s, v = u.vars[E.variantAt(u, n)];
        if (subs.length >= E.SUB_MAX || x < a || x + u.len > b || here(x) + u.len > long || !rounds.some(h => h.u === k && h.n === n && (h.q.lines?.length || h.q.group))) continue;
        chosen.add(k + ' ' + n);
        subs.push({ type: 'LINKS', s: here(x), len: u.len, lo: u.lo, hi: u.hi, sel: 0, vars: [{ rep: 1, notes: [], ...v.groups ? { groups: v.groups } : {} }] });
      }
    });
    for (const h of rounds) notes.push({ ...cut(chosen.has(h.u + ' ' + h.n) ? h.q : bare(h.q), h.x, c.stop), s: here(h.x) });
    for (const l of src.lanes || []) {
      if (l.dst.startsWith('MANGLE ') && !O.equal(src.mangles || [], mangles)) continue; // (it moves a mangle that is not here)
      const k = laneKey(l), row = lanes.get(k) || lanes.set(k, unlaned(l, Array(long).fill(-1))).get(k);
      for (let i = 0; i < b - a; ++i) row.vals[here(a + i)] = laneAt(l, a + i);
    }
    // (where a FREE track's pattern comes round inside the part, the clip is two spans)
    for (let x = a; x < b;) {
      const s0 = here(x), end = Math.min(b, x + long - s0);
      all.push({ s: s0, len: end - x, name: c.name, at: x, loop: src.len, ...bit.from > c.from || x > a ? { on: 1 } : {}, ...bit.to < c.to || end < b ? { more: 1 } : {},
        ...lives(src) && c.plays ? { plays: c.plays } : {}, ...c.stop != null ? { stop: c.stop } : {}, ...c.nat != null ? { nat: c.nat, ...c.rest != null ? { rest: c.rest } : {} } : {} });
      whose.push(bit);
      x = end;
    }
  }
  const pat = { len: long, notes: notes.sort((a, b) => a.s - b.s || a.n - b.n), mangles: O.clone(mangles), lanes: [...lanes.values()], ...subs.length ? { subs } : {}, spans: all };
  // the music a clip's own notes here do not tell is written beside them, once
  const mixed = list.some(b => !O.equal(b.clip.src.mangles || [], mangles)), /** @type {Music[]} */ srcs = [];
  all.forEach((q, i) => {
    const { src } = whose[i].clip;
    if (!mixed && plain(src) && q.len >= src.len && sameMusic(known(s, t, { from: 0, to: q.len, list: [{ .../** @type {any} */ (q), from: 0, to: q.len, pat, p: -1, k: 0, i: 0, phase: q.s, go: q.s, plays: 0 }] }).src, src)) return;
    let n = srcs.findIndex(x => sameMusic(x, src));
    if (n < 0) n = srcs.push(music(src)) - 1;
    q.src = n;
  });
  all.sort((a, b) => a.s - b.s);
  return { ...pat, ...srcs.length ? { srcs } : {} };
}
/** a name no other pattern of the track has */
function fresh(/** @type {any} */ tr, /** @type {string} */ name) {
  const names = new Set(tr.patterns.map((/** @type {any} */ p) => p.name)), stem = name.replace(/ \d+$/, '');
  if (!names.has(name)) return name;
  for (let n = 2; ; ++n) { const x = stem.slice(0, 16 - String(n).length - 1) + ' ' + n; if (!names.has(x)) return x; }
}

// ======================================================================= the song, being written again
/** the song so far (w), and the ops that made it @param {Song} s */
function pen(s) {
  const g = { s, w: s, ops: /** @type {Op[]} */ ([]), run: (/** @type {Op[]} */ l) => { g.ops.push(...l); g.w = O.applyAll(g.w, l); } };
  return g;
}
/** @typedef {ReturnType<typeof pen>} Pen */
// A scene that was made here says of which (made), or 'rest': a part put after the end of the song. A section that was cut from
// the one before it says how many bars that had (on), and one that was put after the end for a clip, that it was (grown)
const inUse = (/** @type {Song} */ s, /** @type {string} */ id) => s.sections.some(x => x.scene === id);
/** there is room for one more scene: one that was made here and plays nowhere goes first @param {Pen} g */
function room(g) {
  if (!E.sceneRoom(g.w)) { const k = g.w.scenes.findIndex(x => x.made && !inUse(g.w, x.id)); if (k >= 0) g.run(E.deleteScene(g.w, k)); }
  return E.sceneRoom(g.w);
}
/** two scenes play the same. A number after the name is not a difference: a copy has one */
function sameScene(/** @type {any} */ a, /** @type {any} */ b) {
  const what = (/** @type {any} */ x) => ({ ...x, id: '', made: '', color: '', name: String(x.name || '').replace(/ \d+$/, '').slice(0, 13) });
  return O.equal(what(a), what(b));
}
/** section k alone plays pattern p. false: the song has no room for its scene @param {Pen} g @param {number} k @param {number} t @param {number} p */
function assign(g, k, t, p) {
  const sc = /** @type {Scene} */ (E.sceneOf(g.w, k));
  // (a part that was cut: its scene stays as it was, for when the part is whole again)
  const cutOff = g.w.sections[k].on && !sc.made && g.w.scenes.some(x => x.made === sc.id);
  if (E.sceneSections(g.w, k).length < 2 && !cutOff) { g.run(E.setCell(g.w, k, t, p, false)); return true; }
  if (!room(g)) {
    const pats = sc.pats.slice(); pats[t] = p;
    const like = g.w.scenes.find(x => sameScene(x, { ...sc, pats }));
    if (like) g.run([O.set(['sections', k, 'scene'], like.id)]);
    return !!like;
  }
  const [put, ...then] = E.setCell(g.w, k, t, p, true), made = sc.made && sc.made !== 'rest' ? sc.made : sc.id;
  g.run([{ .../** @type {any} */ (put), items: /** @type {any} */ (put).items.map((/** @type {Scene} */ x) => ({ ...x, made })) }, ...then]);
  return true;
}
/** where a recording ends, in bars (one that is not here is as long as the song shows it) @param {Song} s @param {any} c */
function lasts(s, c) {
  const K = root.S88Clips, take = (M().takes || []).find((/** @type {any} */ x) => x.id === c.media);
  if (!K || !take?.frames) return (c.at + 32) / 16;
  return K.geo(c, { rate: () => take.rate || 48000, len: () => take.frames }, K.clock(s, M().tempoMap ? M().tempoMap(s) : null)).end / 16;
}
/** the song made as long as `to` bars: a part where every track rests, and from bar `from` on a part for what is put there. '' or why not
 * @param {Pen} g @param {number} from @param {number} to */
function longer(g, from, to) {
  const was = E.songBars(g.w), end = Math.ceil(to - 1e-6), start = Math.max(was, Math.min(end, Math.floor(from + 1e-6)));
  if (end <= was) return '';
  /** @type {number[]} */ const parts = [];
  for (const [a, b] of [[was, start], [start, end]]) for (let x = a; x < b; x += BARS) parts.push(Math.min(BARS, b - x));
  if (g.w.sections.length + parts.length > SECTIONS) return 'The song holds ' + SECTIONS + ' sections at most';
  const prog = E.sceneOf(g.w, g.w.sections.length - 1)?.prog || g.w.progs?.[0]?.id || '';
  let rest = g.w.scenes.find(x => x.made === 'rest' && x.prog === prog && x.pats.every(p => p < 0));
  if (!rest) {
    if (!room(g)) return E.SCENES_FULL;
    const names = new Set(g.w.scenes.map(x => x.name));
    let n = g.w.sections.length + 1;
    while (names.has('PART ' + n)) n++;
    rest = /** @type {Scene} */ ({ id: E.newSceneId(g.w), name: 'PART ' + n, color: 't' + g.w.scenes.length % 8, pats: g.w.tracks.map(() => -1), prog, made: 'rest' });
    g.run([O.insert(['scenes'], g.w.scenes.length, rest)]);
  }
  const { id } = rest;
  g.run([O.insert(['sections'], g.w.sections.length, ...parts.map(n => ({ scene: id, bars: n, grown: 1 })))]);
  return '';
}
/** what was made for clips that are gone from there goes too: the bars after the end, the scenes that are again as the one they came
 * from, and (keep: not these) the patterns that no scene plays now @param {Pen} g @param {number[]} tracks @param {boolean} [keep] */
function tidy(g, tracks, keep) {
  const ends = g.w.tracks.flatMap(tr => tr.mode === 4 ? /** @type {any[]} */ (tr.clips || []).map(c => lasts(g.w, c)) : []);
  let n = g.w.sections.length;
  for (; n > 1; --n) {
    const x = g.w.sections[n - 1];
    if (!x.grown || Object.keys(x).some(k => !['scene', 'bars', 'grown', 'on'].includes(k)) || E.sceneOf(g.w, n - 1)?.pats.some(p => p >= 0) || ends.some(q => q > E.sectionStart(g.w, n - 1) + 1 / 16)) break;
  }
  if (n < g.w.sections.length) g.run([O.remove(['sections'], n, g.w.sections.length - n)]);
  for (let i = g.w.scenes.length - 1; i >= 0; --i) {
    const x = g.w.scenes[i], from = x.made && g.w.scenes.find(q => q.id === x.made && q !== x);
    if (from && inUse(g.w, x.id) && sameScene(x, from)) g.run(E.sceneSections(g.w, g.w.sections.findIndex(q => q.scene === x.id)).map(k => O.set(['sections', k, 'scene'], from.id)));
    // (one that played nowhere before this is somebody's)
    if (x.made && !inUse(g.w, x.id) && (inUse(g.s, x.id) || !g.s.scenes.some(q => q.id === x.id))) g.run(E.deleteScene(g.w, i));
  }
  if (keep) return;
  for (const t of tracks) for (let p = g.w.tracks[t].patterns.length - 1; p >= 0; --p) {
    const played = (/** @type {Song} */ s) => s.scenes.some(x => x.pats[t] === p);
    const { spans: written, made } = g.w.tracks[t].patterns[p];
    if ((written || made) && !played(g.w) && (played(g.s) || p >= g.s.tracks[t].patterns.length)) g.run(E.deletePattern(g.w, t, p));
  }
}

// ----------------------------------------------------------------------- a part too long for one pattern
/** a pattern plays on across a cut c bars into a part, and every c bars, as if there were none */
function evenly(/** @type {Song} */ s, /** @type {number} */ k, /** @type {number} */ t, /** @type {number} */ c) {
  const p = patOf(s, k, t), q = s.tracks[t].patterns[p], spb = steps(s.tracks[t]), all = bars(s.sections[k]), plays = q && lives(q) ? E.playsBefore(s, t, k) : 0;
  if (p < 0 || s.tracks[t].mode === 4) return true;
  if (spans(q)) return false;
  if (freely(s, t)) return true;
  if (mod(c * spb, q.len)) return false;
  for (let o = c; o < all; o += c) if (!alike(s, t, q, o * spb, plays, q, 0, plays + o * spb / q.len, Math.min(c, all - o) * spb)) return false;
  return true;
}
/** a part cut into parts that a pattern of track t can fill. Where the patterns of the others do not come round at the cuts,
 * they are written again too: which. Or why not @param {Pen} g @param {number} k @param {number} t @returns {{ others: number[] } | { why: string }} */
function cutPart(g, k, t) {
  const { w } = g, x = w.sections[k], all = bars(x), most = Math.floor(MOST / steps(w.tracks[t])), sc = E.sceneOf(w, k);
  const chords = (w.progs || []).find(q => q.id === sc?.prog) || w.progs?.[0], beats = (chords?.chords || []).reduce((a, q) => a + q.beats, 0);
  // (the chords start again in each part, so they must come round there)
  const chorded = (/** @type {number} */ c) => !beats || !!x.grown || mod(c * 4, beats) === 0;
  // (whole times round of a part that repeats, or any bar of it where that will not do)
  const every = (/** @type {number} */ n) => Array.from({ length: Math.floor(most / n) }, (_, i) => (i + 1) * n).reverse().filter(chorded);
  const turns = (x.repeat || 1) > 1 ? every(x.bars) : [], can = turns.length ? turns : every(1), one = turns.length ? x.bars : 1;
  const others = (/** @type {number} */ c) => w.tracks.map((_, u) => u).filter(u => u !== t && !evenly(w, k, u, c));
  const c = can.find(q => !others(q).length) || can[0];
  if (!c) return { why: 'This part is too long for a clip that starts or stops inside it. Make the part shorter first' };
  // (one that was cut before is cut again as a piece of the same part)
  const long = x.on ?? w.sections[k + 1]?.on ?? x.bars, { transition, repeat, bars: _, ...rest } = x, /** @type {any[]} */ parts = [];
  for (let o = 0; o < all; o += c) {
    const n = Math.min(c, all - o), end = o + c >= all;
    parts.push({ ...o ? { scene: x.scene, ...x.picture ? { picture: x.picture } : {}, ...x.grown ? { grown: 1 } : {}, on: long } : rest, bars: one > 1 ? one : n, ...one > 1 ? { repeat: n / one } : repeat === 1 && !o ? { repeat } : {},
      ...end && transition ? { transition: { ...transition, ...transition.beat != null ? { beat: Math.max(0, transition.beat - o * 4) } : {} } } : {} });
  }
  if (w.sections.length + parts.length - 1 > SECTIONS) return { why: 'The song holds ' + SECTIONS + ' sections at most' };
  const list = others(c);
  g.run([O.splice(['sections'], k, 1, parts)]);
  return { others: list };
}
/** parts that were cut from one, put together again where nothing needs the cut @param {Pen} g @param {Job[]} jobs */
function rejoin(g, jobs) {
  for (let k = g.w.sections.length - 1; k > 0; --k) {
    const { w } = g, last = w.sections[k];
    let j = k;
    while (j > 0 && w.sections[j].on === last.on && last.on) j--;
    if (j === k) continue;
    const from = E.sectionStart(w, j), to = E.sectionStart(w, k) + bars(last), size = /** @type {number} */ (last.on), run = w.sections.slice(j, k + 1), first = run[0];
    const [a, ...more] = run.map(x => /** @type {any} */ (w.scenes.find(q => q.id === x.scene)));
    const near = jobs.some(q => q.marks.some(([x, y]) => x < to * steps(w.tracks[q.t]) && y > from * steps(w.tracks[q.t])));
    if (!near || mod(to - from, size)) { k = j; continue; }
    // a track can: its pattern plays on over the cuts, or one clip fills it all, and is a pattern by itself
    const one = { ...w, sections: [{ ...first, bars: to - from, repeat: 1 }] }, /** @type {Job[]} */ again = [];
    const fills = (/** @type {number} */ t, /** @type {(Seen | Clip)[]} */ next) => { const spb = steps(w.tracks[t]), l = next.filter(c => c.from < to * spb && c.to > from * spb); return !l.length || l.length === 1 && l[0].from === from * spb && l[0].to === to * spb && begins(g.s, t, whole(g.s, t, l[0]), from * spb); };
    const can = w.tracks.every((tr, t) => {
      const mine = jobs.find(q => q.t === t);
      if (mine) return fills(t, mine.next);
      if (tr.mode === 4 || run.every((_, i) => patOf(w, j + i, t) === patOf(w, j, t) && (!i || evenly(one, 0, t, E.sectionStart(w, j + i) - from)))) return true;
      const next = clips(g.s, t);
      return fills(t, next) && !!again.push({ t, next, marks: [] });
    });
    const pats = (/** @type {Scene} */ x) => ({ ...x, pats: x.pats.map((p, t) => (jobs.concat(again).some(q => q.t === t) ? 0 : p)) });
    const free = can && more.every(x => sameScene(pats(a), pats(x)));
    if (free) {
      jobs.push(...again);
      const { transition } = last, n = (to - from) / size, at = E.sectionStart(w, k) - from;
      g.run([O.splice(['sections'], j, k - j + 1, [{ ...first, bars: size, ...n > 1 || first.repeat ? { repeat: n } : {}, ...transition ? { transition: { ...transition, ...transition.beat != null ? { beat: transition.beat + at * 4 } : {} } } : {} }])]);
      for (const q of jobs) q.marks.push([from * steps(w.tracks[q.t]), to * steps(w.tracks[q.t])]);
    }
    k = j;
  }
}

// ----------------------------------------------------------------------- the clips of a track, put into its parts
/** @typedef {{ t: number, next: (Seen | Clip)[], marks: [number, number][] }} Job a track's clips as they are to be, and the steps where they are not as they were */
/** a clip with its music: one of the song's is looked up, one that is edited has it @param {Song} s @param {number} t @param {Seen | Clip} c @returns {Clip} */
const whole = (s, t, c) => 'src' in c ? c : known(s, t, c);
/** a clip starts as its pattern does, and ends as it does: it can be the pattern itself */
const begins = (/** @type {Song} */ s, /** @type {number} */ t, /** @type {Clip} */ c, /** @type {number} */ began) => c.stop == null && c.nat == null && c.src.len <= MOST && c.src.notes.length <= NOTES && mod(c.at - (freely(s, t) ? began : 0), c.src.len) === 0;
/** how often pattern p has played through before section k (E.playsBefore, for a pattern that is not there yet) */
const before = (/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ p, /** @type {number} */ k) => (p < 0 || freely(s, t) ? 0
  : s.sections.slice(0, k).reduce((n, x, i) => n + (patOf(s, i, t) === p ? Math.ceil(bars(x) * steps(s.tracks[t]) / s.tracks[t].patterns[p].len - 1e-9) : 0), 0));
/** a pattern put where section k plays it: one the track has, the one that is there if nothing else plays it, or a new one. -1: no room
 * @param {Pen} g @param {number} k @param {number} t @param {any} pat @param {string} name */
function lay(g, k, t, pat, name) {
  const { w } = g, tr = w.tracks[t], now = patOf(w, k, t), at = ['tracks', t, 'patterns'], uses = (/** @type {number} */ p) => w.scenes.filter(x => x.pats[t] === p).length;
  const same = pat.spans ? tr.patterns.findIndex(q => O.equal({ ...q, name: '' }, { ...pat, name: '' })) : -1;
  if (same >= 0) return same;
  const full = tr.patterns.length >= E.PATTERNS_MAX;
  // (a pattern written for clips, and played nowhere else now, is written over)
  const over = now >= 0 && tr.patterns[now].spans && uses(now) === 1 && E.sceneSections(w, k).length === 1 ? now : full ? tr.patterns.findIndex((q, p) => q.spans && !uses(p)) : -1;
  if (over < 0 && full) return -1;
  const p = over < 0 ? tr.patterns.length : over, called = pat.spans && over === now && over >= 0 ? tr.patterns[now].name : fresh({ patterns: tr.patterns.filter((_, i) => i !== over) }, name);
  const put = O.clone({ mangles: [], lanes: [], ...pat, name: called });
  g.run([over < 0 ? O.insert(at, p, put) : O.set([...at, p], put)]);
  return p;
}
/** the pattern that is a clip from its start to its end, in a part it fills: its place, or -1 @param {Pen} g @param {number} k @param {number} t @param {Clip} c @param {number} began @param {number} long */
function itself(g, k, t, c, began, long) {
  const { w } = g, { src } = c, go = freely(w, t) ? began : 0, l = w.tracks[t].patterns;
  if (!begins(w, t, c, began)) return -1;
  // the same for ever, and not only as far as it is heard: it may be made longer
  const on = c.at - go, sounds = (/** @type {number} */ p) => (!on || mod(on, period(src)) === 0) && (!lives(src) || c.plays + on / src.len === before(w, t, p, k));
  // two clips that touch stay two: in a part that was cut from the one before it, a pattern would go on as the clip there
  const apart = (/** @type {number} */ p, /** @type {number} */ j) => !w.sections[Math.max(k, j)]?.on || patOf(w, j, t) !== p;
  const same = (/** @type {number} */ p) => l[p] && !spans(l[p]) && sameMusic(l[p], src) && sounds(p);
  // (put on another track its name had a number after it)
  const stem = (/** @type {string} */ x) => x.replace(/ \d+$/, ''), named = l.findIndex((q, p) => q.name === c.name && same(p));
  const p = same(c.p) ? c.p : named >= 0 ? named : l.findIndex((q, p) => stem(q.name) === stem(c.name) && same(p));
  if (p >= 0) return apart(p, k - 1) && apart(p, k + 1) ? p : -1;
  return sounds(-1) ? lay(g, k, t, { ...music(src), made: 1 }, c.name) : -1;
}
/**
 * The clips of tracks put as `next` has them: only the parts where they differ are written. was: the clips there were, the same objects where one stays.
 * keep: a pattern that plays nowhere now stays in the track's list @param {Song} s @param {{ t: number, was: Seen[], next: (Seen | Clip)[] }[]} tracks @param {boolean} [keep]
 * @returns {{ ops: Op[] } | { why: string }}
 */
function write(s, tracks, keep) {
  const g = pen(s), all = E.songBars(s);
  /** @type {Job[]} */ const jobs = tracks.map(({ t, was, next }) => ({ t, next: next.slice().sort((a, b) => a.from - b.from), marks: [...was.filter(c => !next.includes(c)), ...next.filter(c => !was.includes(/** @type {any} */ (c)))].map(c => [c.from, c.to]) }));
  // (a clip put after the end makes the song longer)
  const past = tracks.flatMap(({ t, next }) => next.map(c => [c.from / steps(s.tracks[t]), c.to / steps(s.tracks[t])]).filter(c => c[1] > all + 1e-6));
  if (past.length) { const why = longer(g, Math.min(...past.map(c => c[0])), Math.max(...past.map(c => c[1]))); if (why) return { why }; }
  rejoin(g, jobs);
  for (const { t, next, marks } of jobs) { // (more may come, where a part is cut)
    const spb = steps(s.tracks[t]), meets = (/** @type {number} */ a, /** @type {number} */ b) => marks.some(([x, y]) => x < b && y > a);
    const mark = (/** @type {number} */ a, /** @type {number} */ b) => { if (!marks.some(([x, y]) => x <= a && y >= b)) marks.push([a, b]); };
    /** @type {Map<Seen | Clip, Clip>} */ const looked = new Map(), look = (/** @type {Seen | Clip} */ c) => looked.get(c) || /** @type {Clip} */ (looked.set(c, whole(s, t, c)).get(c));
    // a clip that was edited by hand, or is a pattern going on over a cut, is written again in all its parts if it is in one
    for (let n = -1; n !== marks.length;) {
      n = marks.length;
      g.w.sections.forEach((x, k) => { const a = E.sectionStart(g.w, k) * spb, b = a + bars(x) * spb; if (meets(a, b)) mark(a, b); });
      const parts = (/** @type {Seen} */ c) => g.w.sections.filter((x, k) => { const a = E.sectionStart(g.w, k) * spb; return a < c.to && a + bars(x) * spb > c.from; }).length;
      for (const c of next) if ('list' in c && meets(c.from, c.to) && parts(c) > 1 && (c.list.some(q => !spans(q.pat)) || c.list.length > 1 && look(c).mended)) mark(c.from, c.to);
    }
    for (let k = 0; k < g.w.sections.length; ++k) {
      const { w } = g, began = E.sectionStart(w, k) * spb, long = bars(w.sections[k]) * spb, end = began + long, now = patOf(w, k, t), tr = w.tracks[t];
      const here = next.filter(c => c.from < end && c.to > began);
      if (!meets(began, end)) {
        // (a LIFE SUB goes on from the times its pattern has played before. Those may be others now, or be again what they were)
        const c = here[0], pat = tr.patterns[now];
        if (!c || !('list' in c) || c.list.length > 1 || ![pat, ...pat.srcs || []].some(lives)) continue;
        if (!spans(pat) && c.list[0].plays === before(w, t, now, k)) continue;
      }
      /** @type {Bit[]} */ const list = here.map(c => ({ from: Math.max(c.from, began), to: Math.min(c.to, end), clip: look(c) }));
      const one = list.length === 1 && list[0].from === began && list[0].to === end && list[0].clip.from === began && list[0].clip.to === end ? list[0].clip : null;
      let p = one ? itself(g, k, t, one, began, long) : -1;
      if (list.length && p < 0) {
        if (long > MOST) {
          const r = cutPart(g, k, t);
          if ('why' in r) return r;
          for (const u of r.others) { const by = steps(s.tracks[u]) / spb; jobs.push({ t: u, next: jobs.find(q => q.t === u)?.next || clips(s, u), marks: [[began * by, end * by]] }); }
          --k;
          continue;
        }
        const pat = composed(w, t, list, began, long);
        if (pat.notes.length > NOTES) return { why: 'A clip holds ' + NOTES + ' notes at most' };
        p = lay(g, k, t, pat, list[0].clip.name);
        if (p < 0) return { why: 'This track holds ' + E.PATTERNS_MAX + ' patterns at most' };
      }
      if (p !== patOf(g.w, k, t) && !assign(g, k, t, p)) return { why: E.SCENES_FULL };
    }
  }
  tidy(g, [...new Set(jobs.map(q => q.t))], keep);
  return { ops: g.ops };
}
/** the song made longer for recordings that were put past its end, and short again where they have gone @param {Song} s @param {any[]} list the recordings that were put */
function around(s, list) {
  const g = pen(s), ends = list.map(c => lasts(s, c)), to = Math.max(0, ...ends);
  if (to > E.songBars(s) + 1 / 16) longer(g, Math.min(...list.filter((_, i) => ends[i] > E.songBars(s)).map(c => c.at / 16)), to);
  tidy(g, []);
  return g.ops;
}
/** ops that put or change recordings, and the ops that make the song as long as they need @param {Song} s @param {Op[]} ops @returns {Op[]} */
function fitted(s, ops) {
  const n = O.applyAll(s, ops), all = (/** @type {Song} */ x) => x.tracks.flatMap(tr => /** @type {any[]} */ (tr.mode === 4 && tr.clips || [])), was = new Set(all(s).map(c => JSON.stringify(c)));
  return ops.concat(around(n, all(n).filter(c => !was.has(JSON.stringify(c)))));
}
/** the notes of a clip as they are played, those too that its SUBs make: at, the step of the track where one starts, counted from
 * the start of the song; note: the note; sub: which SUB of its pattern made it, -1 none; time: on which time round of the
 * pattern. For a picture of a clip: ask again only when the song has changed @param {Song} s @param {number} t @param {Seen} c */
const notes = (s, t, c) => c.list.flatMap(q => heard(s, t, music(q.pat), q.go, q.go + q.to - q.from, spans(q.pat) ? 0 : q.plays)
  .map(h => ({ at: h.x - q.go + q.from, note: h.q, sub: h.u, time: h.n }))).sort((a, b) => a.at - b.at || a.note.n - b.note.n);

// ======================================================================= the edits
const step = (/** @type {number} */ v) => Math.round(v);
const PICK = { why: 'Choose a clip first' };
/** the window of a clip, its two ends somewhere else on the song and its music where it was. A note that sounds across an end that was moved stops there
 * @param {Song} s @param {number} t @param {Clip} c @param {number} from @param {number} to @returns {Clip} */
function reach(s, t, c, from, to) {
  const at = c.at + from - c.from, end = at + to - from, own = c.at + c.to - c.from;
  if (end === own) return { ...c, from, to, at };
  const { stop, nat, rest, ...q } = c, cuts = (/** @type {number | undefined} */ x) => x != null && across(s, t, c.src, c.plays, x);
  // where it ended first, and where its notes were cut then. (An end that was moved, and says no more, went from a place no note sounds across)
  const [first, then] = nat != null ? [nat, rest] : stop === own ? [undefined, undefined] : [own, stop], stops = end === first ? then : end;
  return { ...q, from, to, at, ...cuts(stops) ? { stop: stops } : {}, ...end !== first && cuts(first) ? { nat: first, ...then != null ? { rest: then } : {} } : {} };
}
/** the clips with a stretch of them cleared @param {Song} s @param {number} t @param {(Seen | Clip)[]} list @param {number} from @param {number} to @returns {(Seen | Clip)[]} */
const cleared = (s, t, list, from, to) => list.flatMap(c => {
  if (c.to <= from || c.from >= to) return [c];
  const q = whole(s, t, c);
  return [...c.from < from ? [reach(s, t, q, c.from, from)] : [], ...c.to > to ? [reach(s, t, q, to, c.to)] : []];
});
/** the clips of a track, and the one at a bar @param {Song} s @param {number} t @param {number} where @returns {{ all: Seen[], c?: Seen }} */
function pick(s, t, where) {
  const all = s.tracks[t] ? clips(s, t) : [], q = s.tracks[t] ? (where + 1e-6) * steps(s.tracks[t]) : 0;
  return { all, c: all.find(c => q >= c.from && q < c.to) };
}
/** @param {any} tr @param {boolean} drum @param {number} spb why its notes cannot go on this track; '' they can */
const wrong = (tr, drum, spb) => tr.mode === 4 || (tr.mode === 3) !== drum ? drum ? 'A drum clip goes on a drum track' : 'Notes go on a track that plays notes' : steps(tr) !== spb ? 'The two tracks have different step lengths' : '';
/** a clip put at a bar, on its own track or another; copy leaves the one there was */
function move(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ toT = t, /** @type {boolean} */ copy = false) {
  const { all, c } = pick(s, t, from), a = s.tracks[t], b = s.tracks[toT];
  if (!c || !b) return PICK;
  const why = toT === t ? '' : wrong(b, a.mode === 3, steps(a));
  if (why) return { why };
  const at = Math.max(0, step(to * steps(a))), put = { ...known(s, t, c), from: at, to: at + c.to - c.from }, left = copy ? all : all.filter(q => q !== c);
  if (toT === t) return at === c.from ? { ops: [] } : write(s, [{ t, was: all, next: [...cleared(s, t, left, put.from, put.to), put] }]);
  const there = clips(s, toT);
  return write(s, [...copy ? [] : [{ t, was: all, next: left }], { t: toT, was: there, next: [...cleared(s, toT, there, put.from, put.to), { ...put, p: -1 }] }]);
}
/** one end of a clip, or both, somewhere else: shorter, or longer, when it goes on round */
function trim(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ where, /** @type {number | null} */ from, /** @type {number | null} */ to) {
  const { all, c } = pick(s, t, where);
  if (!c) return PICK;
  const spb = steps(s.tracks[t]), a = from == null ? c.from : Math.max(0, step(from * spb)), b = to == null ? c.to : step(to * spb);
  if (b - a < 1) return { why: 'A clip is a step long at least' };
  if (a >= c.to || b <= c.from) return { why: 'A clip keeps some of itself' };
  if (a === c.from && b === c.to) return { ops: [] };
  return write(s, [{ t, was: all, next: [...cleared(s, t, all.filter(q => q !== c), a, b), reach(s, t, known(s, t, c), a, b)] }]);
}
/** a clip cut in two at a bar or a beat */
function split(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ where) {
  const { all, c } = pick(s, t, where), cutAt = c ? step(where * steps(s.tracks[t])) : 0;
  if (!c) return PICK;
  if (cutAt <= c.from || cutAt >= c.to) return { why: 'Put the playhead inside the clip' };
  // (a note that sounds across the cut goes on: nothing is heard of it)
  const q = known(s, t, c), { nat, rest, ...first } = q;
  return write(s, [{ t, was: all, next: [...all.filter(x => x !== c), { ...first, to: cutAt }, reach(s, t, q, cutAt, c.to)] }]);
}
/** a clip taken away. Its pattern stays in the track's list */
function clear(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ where) {
  const { all, c } = pick(s, t, where);
  return c ? write(s, [{ t, was: all, next: all.filter(q => q !== c) }], true) : PICK;
}
/** a clip as it can be kept and put down later, on another song too. (What is copied of a recording is a `clip`: daw-hands.js) */
function kept(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ where) {
  const { c } = pick(s, t, where);
  if (!c) return null;
  const q = known(s, t, c);
  return O.clone({ long: c.to - c.from, notes: { ...q, src: music(q.src), p: -1 }, drum: s.tracks[t].mode === 3, steps: steps(s.tracks[t]) });
}
function paste(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ where, /** @type {any} */ q) {
  const tr = s.tracks[t];
  if (!q || !tr) return { why: 'Copy a clip first' };
  const why = wrong(tr, q.drum, q.steps), from = Math.max(0, step(where * steps(tr)));
  if (why) return { why };
  const was = clips(s, t);
  return write(s, [{ t, was, next: [...cleared(s, t, was, from, from + q.long), { ...q.notes, from, to: from + q.long }] }]);
}
root.S88Cells = { of, clips, at, inPart, spans, steps, move, trim, split, clear, kept, paste, around, fitted, notes };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Cells;
})(typeof window !== 'undefined' ? window : globalThis);
