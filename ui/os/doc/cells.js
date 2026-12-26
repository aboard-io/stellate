// The clips of a track in the parts of a song: moved, copied, trimmed, split and taken away where they are, anywhere on
// the bars. A part plays a pattern of each track from its first bar. A clip that starts later, stops earlier or stands
// across two parts is written as a pattern of that part alone: what is heard, step for step, with rests around it. Its
// `spans` say where in the pattern a clip is, so the song shows it as long as it is. A place that is the plain pattern
// again (moved back, copied to a part's start) names the pattern itself, so that its notes are still written once.
// Each function takes the song (never changes it) and gives { ops }, or { why } in words. Bars and beats count from 0, in
// bars. Defines window.S88Cells.
(function (root) {
'use strict';
const O = root.S88Ops || require('./ops.js'), E = root.S88Edits || require('./edits.js');
const TYPES = root.S88SubTypes || require('./sub-types.js');
const M = () => root.S88;
/** @typedef {{ from: number, to: number, pat: any, p: number, phase: number, plays: number, name: string, on?: number, till?: number }} Piece where a clip is, in steps of
 * the track; the pattern it plays (p: its place in the track, -1 none), from which step of it, and how often it has played before.
 * on: it goes on from the one before it, in the part before. till: where the whole clip ends, and its last note */
const MOST = 256; // (steps in a pattern: schema.js)
const mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n;
/** @param {any} tr */
const steps = tr => 16 / (M()._internal.DIV_STEPS[tr.div ?? 1] || 1);
/** @param {any} x */
const bars = x => x.bars * (x.repeat || 1);
/** @param {Song} s @param {number} k @param {number} t */
const patOf = (s, k, t) => { const p = E.sceneOf(s, k)?.pats[t] ?? -1; return p >= 0 && s.tracks[t].patterns[p] ? p : -1; };

/** where in a pattern its clips are: null, it is one from end to end. (A note put where there was none is in no span: then
 * the whole pattern is shown) @param {any} pat */
function spans(pat) {
  const l = pat.spans;
  if (!l?.length || !pat.notes.every((/** @type {any} */ n) => l.some((/** @type {any} */ q) => n.s >= q.s && n.s < q.s + q.len))) return null;
  return l;
}
/** the clips of one part, in the order they play @param {Song} s @param {number} t @param {number} k @returns {(Piece & { k: number, i: number })[]} */
function inPart(s, t, k) {
  const p = patOf(s, k, t);
  if (p < 0) return [];
  const tr = s.tracks[t], spb = steps(tr), began = E.sectionStart(s, k) * spb, long = bars(s.sections[k]) * spb, pat = tr.patterns[p], l = spans(pat);
  const plays = E.playsBefore(s, t, k), all = [];
  if (!l) all.push({ from: began, to: began + long, phase: 0, name: pat.name });
  else for (let o = 0; o < long; o += pat.len) for (const q of l) if (o + q.s < long) all.push({ from: began + o + q.s, to: began + Math.min(long, o + q.s + q.len), phase: o + q.s, name: q.name || pat.name, ...q.on && !o && !q.s ? { on: 1 } : {} });
  return all.map((x, i) => ({ ...x, pat, p, plays, k, i }));
}
/** every clip of a track @param {Song} s @param {number} t */
const of = (s, t) => s.tracks[t]?.mode === 4 ? [] : s.sections.flatMap((_, k) => inPart(s, t, k));
/** every clip of a track as it is seen: one that stands in two parts is one @param {Song} s @param {number} t
 * @returns {{ from: number, to: number, list: (Piece & { k: number, i: number })[] }[]} */
const clips = (s, t) => of(s, t).reduce((/** @type {any[]} */ l, c) => { const q = l.at(-1); if (q && c.on && q.to === c.from) { q.to = c.to; q.list.push(c); } else l.push({ from: c.from, to: c.to, list: [c] }); return l; }, []);
/** the clip that is there: its pieces, one for each part it stands in @param {Song} s @param {number} t @param {number} where in bars
 * @returns {{ from: number, to: number, list: (Piece & { k: number, i: number })[] } | null} */
function at(s, t, where) {
  if (!s.tracks[t]) return null;
  const q = (where + 1e-6) * steps(s.tracks[t]);
  return clips(s, t).find(c => q >= c.from && q < c.to) || null;
}

// ======================================================================= what is heard, as notes
const bare = (/** @type {any} */ n) => { const { id, lines, group, place, ...rest } = n; return rest; };
/** the notes of a pattern on its nth time round, SUBs and all */
function round(/** @type {Song} */ s, /** @type {number} */ t, /** @type {any} */ pat, /** @type {number} */ n) {
  const subs = pat.subs || [];
  if (!subs.length) return pat.notes;
  const out = pat.notes.filter((/** @type {any} */ q) => !subs.some((/** @type {any} */ u) => !TYPES.of(u).own && E.subInside(u, q)));
  subs.forEach((/** @type {any} */ u, /** @type {number} */ k) => out.push(...TYPES.of(u).own ? TYPES.of(u).notes(s, s.tracks[t].mode === 3, u, n) : E.variantNotes(pat, k, E.variantAt(u, n))));
  return out;
}
/** the notes of a clip, on the steps of the part it is in */
function heard(/** @type {Song} */ s, /** @type {number} */ t, /** @type {Piece} */ c, /** @type {number} */ began) {
  const pat = c.pat, long = c.to - c.from, out = [], own = pat.padSteps || [], drum = s.tracks[t].mode === 3;
  const add = (/** @type {any} */ q, /** @type {number} */ x) => { if (x >= 0 && x < long - 1e-6) out.push({ ...bare(q), s: x + c.from - began, l: Math.max(0.01, Math.min(q.l ?? 1, (c.till ?? c.to) - c.from - x)) }); };
  for (let n = Math.floor(c.phase / pat.len); n * pat.len < c.phase + long; ++n) for (const q of round(s, t, pat, c.plays + n)) if (!(drum && own[q.n])) add(q, n * pat.len + q.s - c.phase);
  // (a pad with a length of its own goes round by itself)
  if (drum) for (const q of pat.notes) { const len = own[q.n]; if (len && q.s < len) for (let x = q.s + Math.floor(c.phase / len) * len; x < c.phase + long; x += len) add(q, x - c.phase); }
  return out;
}
/** a lane of a clip, a value for each step of the part */
function lanes(/** @type {Piece[]} */ list, /** @type {number} */ began, /** @type {number} */ long) {
  const out = new Map();
  for (const c of list) for (const l of c.pat.lanes || []) {
    const n = l.steps || c.pat.len || 16, was = out.get(l.dst) || { dst: l.dst, vals: Array(long).fill(-1), play: 'LOOP', on: l.on ?? 1, ...l.shape ? { shape: l.shape } : {}, ...l.intensity != null ? { intensity: l.intensity } : {} };
    for (let i = 0; i < c.to - c.from; ++i) {
      const x = c.phase + i, turn = Math.floor(x / n), y = l.play === 'ONCE' && turn ? n - 1 : l.play === 'PINGPONG' && turn % 2 ? n - 1 - x % n : x % n;
      was.vals[c.from - began + i] = l.vals[y] ?? -1;
    }
    out.set(l.dst, was);
  }
  return [...out.values()];
}
/** the clips of a part as one pattern as long as the part */
function composed(/** @type {Song} */ s, /** @type {number} */ t, /** @type {Piece[]} */ list, /** @type {number} */ began, /** @type {number} */ long, /** @type {string} */ name) {
  const most = list.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a));
  return { name, len: long, notes: list.flatMap(c => heard(s, t, c, began)).sort((a, b) => a.s - b.s || a.n - b.n), mangles: O.clone(most.pat.mangles || []), lanes: lanes(list, began, long),
    spans: list.map(c => ({ s: c.from - began, len: c.to - c.from, name: c.name, ...c.from === began && c.on ? { on: 1 } : {} })) };
}
/** a name no other pattern of the track has */
function fresh(/** @type {any} */ tr, /** @type {string} */ name) {
  const names = new Set(tr.patterns.map((/** @type {any} */ p) => p.name)), stem = name.replace(/ \d+$/, '');
  if (!names.has(name)) return name;
  for (let n = 2; ; ++n) { const x = stem.slice(0, 16 - String(n).length - 1) + ' ' + n; if (!names.has(x)) return x; }
}

// ======================================================================= the track, written again
/** the pieces with a stretch of them cleared @param {Piece[]} list @param {number} from @param {number} to @returns {Piece[]} */
const cleared = (list, from, to) => list.flatMap(c => c.to <= from || c.from >= to ? [c]
  : [...c.from < from ? [{ ...c, to: from }] : [], ...c.to > to ? [{ ...c, from: to, phase: c.phase + to - c.from, on: 0 }] : []]);
/** what of them is in a part. What stood in the one before it too goes on @param {Piece[]} list @param {number} from @param {number} to @returns {Piece[]} */
const within = (list, from, to) => list.flatMap(c => c.to <= from || c.from >= to ? []
  : [{ ...c, from: Math.max(c.from, from), to: Math.min(c.to, to), phase: c.phase + Math.max(0, from - c.from), on: c.from < from || c.on ? 1 : 0 }]);
/** one clip that goes on from the other is the same clip */
const joins = (/** @type {Piece} */ a, /** @type {Piece} */ b) => b.on && a.pat === b.pat && a.to === b.from && a.phase + a.to - a.from === b.phase && a.plays === b.plays;
/**
 * A track's clips put as `next` has them: only the parts where they differ are written. @param {Song} s @param {{ t: number, next: Piece[] }[]} tracks
 * @returns {{ ops: Op[] } | { why: string }}
 */
function write(s, tracks) {
  /** @type {Op[]} */ const ops = [];
  let w = s;
  const run = (/** @type {Op[]} */ l) => { ops.push(...l); w = O.applyAll(w, l); };
  // (a clip put after the end makes the song longer, by a part where the others rest)
  const end = Math.max(...tracks.map(x => Math.max(0, ...x.next.map(c => c.to / steps(s.tracks[x.t]))))), was = E.songBars(s);
  if (end > was + 1e-6) {
    if (!E.sceneRoom(w)) return { why: E.SCENES_FULL };
    const by = E.sceneOf(w, w.sections.length - 1), names = new Set(w.scenes.map(x => x.name));
    let n = w.sections.length + 1;
    while (names.has('PART ' + n)) n++;
    const sc = { id: E.newSceneId(w), name: 'PART ' + n, color: 't' + w.scenes.length % 8, pats: w.tracks.map(() => -1), prog: by?.prog || w.progs?.[0]?.id || '' };
    run([O.insert(['scenes'], w.scenes.length, sc), ...E.addSection(w, w.sections.length, sc.id, Math.ceil(end - was - 1e-6))]);
  }
  for (const { t, next: put } of tracks) {
    const next = put.slice().sort((a, b) => a.from - b.from);
    for (let i = next.length - 1; i >= 0; --i) { const c = next[i], d = next[i + 1]; next[i] = { ...c, till: d?.on && d.from === c.to ? d.till : c.to }; }
    const spb = steps(s.tracks[t]), had = of(s, t), key = (/** @type {Piece} */ c) => [c.p, c.from, c.to, c.phase, c.on ? 1 : 0].join();
    for (let k = 0; k < w.sections.length; ++k) {
      const began = E.sectionStart(w, k) * spb, long = Math.round(bars(w.sections[k]) * spb), inside = (/** @type {Piece[]} */ l) => within(l, began, began + long);
      const list = inside(next).reduce((/** @type {Piece[]} */ l, c) => { const q = l.at(-1); if (q && joins(q, c)) l[l.length - 1] = { ...q, to: c.to }; else l.push(c); return l; }, []);
      if (list.map(key).join('|') === inside(had).map(key).join('|')) continue;
      const tr = w.tracks[t], now = patOf(w, k, t), one = list[0];
      let p = -1;
      if (one && one.p >= 0 && one.pat === s.tracks[t].patterns[one.p] && list.every(c => c.p === one.p && c.phase % one.pat.len === (c.from - began) % one.pat.len)
        && (spans(one.pat) ? O.equal(shape(one.pat, long), list.map(c => [c.from - began, c.to - began, c.on ? 1 : 0])) : list.length === 1 && !one.on && one.from === began && one.to === began + long)) p = one.p;
      else if (one) {
        if (long > MOST) return { why: 'This part of the song is ' + long + ' steps, and a clip that starts or stops inside a part can have ' + MOST + '. Split the part first' };
        const pat = composed(w, t, list, began, long, one.name);
        if (pat.notes.length > 4096) return { why: 'A clip holds 4096 notes at most' };
        const same = (/** @type {any} */ q) => q.len === pat.len && O.equal(q.spans, pat.spans) && O.equal(q.notes, pat.notes) && O.equal(q.lanes || [], pat.lanes);
        p = tr.patterns.findIndex(same);
        if (p < 0) {
          // (a clip written for this part alone, in no other scene, is written over)
          const mine = now >= 0 && tr.patterns[now].spans && w.scenes.filter(x => x.pats[t] === now).length === 1 && E.sceneSections(w, k).length === 1 && !next.some(c => c.p === now && (c.to <= began || c.from >= began + long));
          if (mine) { p = now; run([O.set(['tracks', t, 'patterns', p], { ...pat, name: tr.patterns[now].name })]); }
          else if (tr.patterns.length >= E.PATTERNS_MAX) return { why: 'This track holds 64 patterns at most' };
          else { p = tr.patterns.length; run([O.insert(['tracks', t, 'patterns'], p, { ...pat, name: fresh(tr, pat.name) })]); }
        }
      }
      if (p === now) continue;
      const shared = E.sceneSections(w, k).length > 1;
      if (shared && !E.sceneRoom(w)) return { why: E.SCENES_FULL };
      run(E.setCell(w, k, t, p, shared));
    }
  }
  return { ops };
}
/** where a pattern's own spans fall in a part so long */
const shape = (/** @type {any} */ pat, /** @type {number} */ long) => { const out = []; for (let o = 0; o < long; o += pat.len) for (const q of spans(pat) || []) if (o + q.s < long) out.push([o + q.s, Math.min(long, o + q.s + q.len), q.on && !o && !q.s ? 1 : 0]); return out; };

const whole = (/** @type {number} */ v) => Math.round(v);
const NONE = { why: 'Choose a clip first' };
/** @param {{ list: Piece[] }} c @param {number} by @param {Partial<Piece>} [more] */
const shifted = (c, by, more = {}) => c.list.map((q, i) => ({ ...q, ...more, from: q.from + by, to: q.to + by, on: i ? 1 : 0 }));
/** @param {any} tr @param {boolean} drum @param {number} spb why its notes cannot go on this track; '' they can */
const wrong = (tr, drum, spb) => tr.mode === 4 || (tr.mode === 3) !== drum ? drum ? 'A drum clip goes on a drum track' : 'Notes go on a track that plays notes' : steps(tr) !== spb ? 'The two tracks have different step lengths' : '';
/** a clip put at a bar, on its own track or another; copy leaves the one there was */
function move(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ toT = t, /** @type {boolean} */ copy = false) {
  const c = at(s, t, from), a = s.tracks[t], b = s.tracks[toT];
  if (!c || !b) return NONE;
  const why = toT === t ? '' : wrong(b, a.mode === 3, steps(a));
  if (why) return { why };
  const by = Math.max(0, whole(to * steps(a))) - c.from, put = shifted(c, by, toT === t ? {} : { p: -1 }), left = copy ? of(s, t) : cleared(of(s, t), c.from, c.to);
  if (!by && toT === t) return { ops: [] };
  return write(s, toT === t ? [{ t, next: [...cleared(left, c.from + by, c.to + by), ...put] }] : [...copy ? [] : [{ t, next: left }], { t: toT, next: [...cleared(of(s, toT), c.from + by, c.to + by), ...put] }]);
}
/** one end of a clip, or both, somewhere else: shorter, or longer, when it goes on round */
function trim(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ where, /** @type {number | null} */ from, /** @type {number | null} */ to) {
  const c = at(s, t, where), spb = steps(s.tracks[t]);
  if (!c) return NONE;
  const a = from == null ? c.from : Math.max(0, whole(from * spb)), b = to == null ? c.to : whole(to * spb);
  if (b - a < 1) return { why: 'A clip is a step long at least' };
  const list = within(shifted(c, 0), a, b), first = list[0], last = list.at(-1);
  if (!first || !last) return { why: 'A clip keeps some of itself' };
  if (a < first.from) { const back = first.phase + a - first.from; first.phase = back < 0 ? mod(back, first.pat.len) : back; first.from = a; }
  last.to = b;
  return write(s, [{ t, next: [...cleared(cleared(of(s, t), c.from, c.to), a, b), ...list] }]);
}
/** a clip cut in two at a bar or a beat */
function split(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ where) {
  const c = at(s, t, where), cut = c ? whole(where * steps(s.tracks[t])) : 0;
  if (!c) return NONE;
  if (cut <= c.from || cut >= c.to) return { why: 'Put the playhead inside the clip' };
  // (the second is a clip by itself: the first does not run into it)
  const both = [...within(c.list, c.from, cut), ...within(c.list, cut, c.to).map((q, i) => i ? q : { ...q, pat: { ...q.pat }, p: -1, on: 0 })];
  return write(s, [{ t, next: [...cleared(of(s, t), c.from, c.to), ...both] }]);
}
/** a clip taken away */
function clear(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ where) {
  const c = at(s, t, where);
  return c ? write(s, [{ t, next: cleared(of(s, t), c.from, c.to) }]) : NONE;
}
/** a clip as it can be kept and put down later, on another song too */
function kept(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ where) {
  const c = at(s, t, where);
  return c && O.clone({ long: c.to - c.from, list: shifted(c, -c.from), drum: s.tracks[t].mode === 3, steps: steps(s.tracks[t]) });
}
function paste(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ where, /** @type {any} */ q) {
  const tr = s.tracks[t];
  if (!q || !tr) return { why: 'Copy a clip first' };
  const why = wrong(tr, q.drum, q.steps), from = Math.max(0, whole(where * steps(tr)));
  if (why) return { why };
  const put = shifted(q, from).map(c => { const p = tr.patterns.findIndex((/** @type {any} */ x) => O.equal(x, c.pat)); return { ...c, p, pat: p >= 0 ? tr.patterns[p] : c.pat }; });
  return write(s, [{ t, next: [...cleared(of(s, t), from, from + q.long), ...put] }]);
}
root.S88Cells = { of, clips, at, inPart, spans, steps, move, trim, split, clear, kept, paste };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Cells;
})(typeof window !== 'undefined' ? window : globalThis);
