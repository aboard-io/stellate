// The clips of a track in the parts of a song: moved, copied, trimmed, split and taken away where they are, anywhere on
// the bars. A part plays a pattern of each track from its first bar. A clip that starts later, stops earlier or stands
// across two parts is written as a pattern of that part alone: what is heard, step for step, with rests around it. Its
// `spans` say where in the pattern a clip is, so the song shows it as long as it is. A place that is the plain pattern
// again (moved back, copied to a part's start) names the pattern itself, so that its notes are still written once.
//
// A clip is a window on its MUSIC (cell-music.js): a pattern that goes round for ever, before and after. from, to: where the
// window is, in steps of the track from the start of the song; at: the step of the music its first step plays. An edit moves
// the window or the music under it, and no more, so nothing of a clip is lost by it. What the window does not show is kept
// beside the notes: a span has the length of the music (loop) and where it starts in it (at), and where the notes of the
// span are not all of the music, the pattern has the rest in `srcs`. Notes edited by hand since are part of the music.
//
// WHOSE a clip is stands in the song: a clip that was cut from a pattern names it (span.of, the pattern's id). It is that
// pattern again when it is whole, and no other that only sounds the same. A clip that was made different has a name of its own.
//
// Each function takes the song (never changes it) and gives { ops }, or { why } in words. Bars and beats count from 0, in
// bars. Defines window.S88Cells.
(function (root) {
'use strict';
const O = root.S88Ops || require('./ops.js'), E = root.S88Edits || require('./edits.js');
const { heard, across, read, music, sameMusic, alike, plain, period, chancy, choosy, lives, lanesOf, unlaned, laneKey, padsOf, bare, cut, spbOf: steps, mod } = root.S88CellMusic || require('./cell-music.js');
const M = () => root.S88;
/** @typedef {{ len: number, notes: any[], subs?: any[], lanes?: any[], mangles?: any[], padSteps?: number[], hand?: any[] }} Music a pattern, its name aside */
/** @typedef {{ from: number, to: number, pat: any, p: number, k: number, i: number, span: number, name: string, phase: number, go: number, at: number, loop: number, plays: number, free: boolean,
 *   on?: number, more?: number, src?: number, stop?: number, nat?: number, rest?: number, of?: number, die?: number[], mute?: number[] }} Piece what a part has of a clip. pat: the pattern the part plays, p its place, go the
 * step of it that plays first (phase: that, inside the pattern). at, loop: the same in the clip's music. span: which of the pattern's spans it is, -1 the whole pattern. on: it goes on from the part before; more: into the next */
/** @typedef {{ from: number, to: number, list: Piece[] }} Seen a clip as the song has it */
/** @typedef {[number, number][]} Mutes the pads that are silent in a clip, a bit each, from a step of its music on */
/** @typedef {{ from: number, to: number, src: Music, at: number, plays: number, die: number[], name: string, home?: [number, number], of?: number, mute?: Mutes, stop?: number, nat?: number, rest?: number, anew?: boolean, mended?: boolean }} Clip a clip with its
 * music. plays: how often the music had played before its step 0 (a LIFE SUB goes on from there). die: how its dice fall (cell-music.js); anew: they are thrown again where it lands. home: the track and place
 * of the pattern it is; of: the id of the one it was cut from. stop: the step of the music where a note still sounding is cut; none: it
 * rings, as a pattern's do. nat: where the clip ended before that end was moved, and rest, where its notes were cut then: put back there, it is as it was */
const MOST = 256, NOTES = 4096, BARS = 256, SECTIONS = 512; // (a pattern's steps and notes, a section's bars, a song's sections: schema.js)
/** @param {any} x */
const bars = x => x.bars * (x.repeat || 1);
/** @param {Song} s @param {number} k @param {number} t */
const patOf = (s, k, t) => { const p = E.sceneOf(s, k)?.pats[t] ?? -1; return p >= 0 && s.tracks[t].patterns[p] ? p : -1; };
const freely = (/** @type {Song} */ s, /** @type {number} */ t) => /** @type {any} */ (s.tracks[t]).clock === 'FREE';

// ======================================================================= the clips there are
/** where in a pattern its clips are: null, it is one from end to end. (A note put where there was none is in no span: then
 * the whole pattern is shown) @param {any} pat */
function spans(pat) {
  const l = pat.spans;
  if (!l?.length || !pat.notes.every((/** @type {any} */ n) => l.some((/** @type {any} */ q) => n.s >= q.s && n.s < q.s + q.len))) return null;
  return l;
}
/** the bar each part starts on, and after the last where the song ends @param {Song} s */
const startsOf = s => { let at = 0; const l = s.sections.map(x => { const from = at; at += bars(x); return from; }); return l.concat(at); };
/** the clips of one part, in the order they play @param {Song} s @param {number} t @param {number} k @param {number} [start] the bar it starts on @returns {Piece[]} */
function inPart(s, t, k, start = E.sectionStart(s, k)) {
  const p = patOf(s, k, t);
  if (p < 0) return [];
  const tr = s.tracks[t], spb = steps(tr), began = start * spb, long = bars(s.sections[k]) * spb, pat = tr.patterns[p], l = spans(pat);
  // (a track that runs FREE counts its patterns from the start of the song)
  const go = freely(s, t) ? began : 0, all = [], base = { pat, p, k, free: go !== 0 };
  if (!l) return [{ ...base, i: 0, span: -1, from: began, to: began + long, go, at: go, phase: mod(go, pat.len), loop: pat.len, name: pat.name, plays: lives(pat) ? E.playsBefore(s, t, k) : 0 }];
  for (let o = go - mod(go, pat.len); o < go + long; o += pat.len) for (const [span, q] of l.entries()) {
    const end = o + Math.min(pat.len, q.s + q.len), a = Math.max(go, o + q.s), b = Math.min(go + long, end);
    if (a >= b) continue;
    all.push({ ...base, i: all.length, span, from: began + a - go, to: began + b - go, go: a, phase: mod(a, pat.len), at: (q.at ?? q.s) + a - o - q.s, loop: q.loop || pat.len, name: q.name || pat.name, plays: q.plays || 0,
      ...q.on && a === o + q.s ? { on: 1 } : {}, ...q.more && b === end ? { more: 1 } : {}, ...q.src != null ? { src: q.src } : {}, ...q.stop != null ? { stop: q.stop } : {}, ...q.nat != null ? { nat: q.nat, rest: q.rest } : {}, ...q.of ? { of: q.of } : {}, ...q.die ? { die: q.die } : {}, ...q.mute ? { mute: q.mute } : {} });
  }
  return all;
}
/** every clip of a track, each part's by itself @param {Song} s @param {number} t */
const of = (s, t) => { if (s.tracks[t]?.mode === 4) return []; const at = startsOf(s); return s.sections.flatMap((_, k) => inPart(s, t, k, at[k])); };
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

// ======================================================================= the music of a clip
/** the pads a scene drops on a track */
const dropped = (/** @type {Song} */ s, /** @type {any} */ sc, /** @type {number} */ t) => s.tracks[t].mode === 3 ? sc?.padMute?.[t] || 0 : 0;
/** the pads that are mute on a step of a clip's music */
const muteAt = (/** @type {Mutes | undefined} */ l, /** @type {number} */ x) => l ? (l.filter(q => q[0] <= x).at(-1) || l[0])[1] : 0;
const pairs = (/** @type {number[]} */ l) => /** @type {Mutes} */ (l.flatMap((v, i) => (i % 2 ? [] : [[v, l[i + 1]]])));
/** the pads that are mute in a clip: by the scene of each part it is in, or left out of what was written @param {Song} s @param {number} t @param {Seen} c @param {number} at @returns {Mutes | undefined} */
function mutesOf(s, t, c, at) {
  if (s.tracks[t].mode !== 3) return undefined;
  /** @type {Mutes} */ const l = [];
  for (const q of c.list) {
    const by = dropped(s, E.sceneOf(s, q.k), t), x0 = at + q.from - c.from, own = q.mute ? pairs(q.mute) : undefined;
    for (const x of [x0, ...(own || []).map(z => z[0] - q.at + x0).filter(x => x > x0)]) { const v = by | muteAt(own, x - x0 + q.at); if (l.at(-1)?.[1] !== v) l.push([x, v]); }
  }
  return l.some(q => q[1]) ? l : undefined;
}
/** the music under a clip: what was kept of it, with what a hand has changed since in the notes that were written for it @param {Song} s @param {number} t @param {Seen} c @returns {Clip} */
function known(s, t, c) {
  const one = c.list[0], last = /** @type {Piece} */ (c.list.at(-1)), { at, plays } = one, end = at + c.to - c.from, own = c.list.find(q => q.src != null && q.pat.srcs?.[q.src]), written = one.span >= 0;
  /** @type {Omit<Clip, 'src'>} */ const as = { from: c.from, to: c.to, at, plays, name: one.name, die: one.die || [s.seed ?? 1, t, one.p, one.from - at], ...last.stop != null ? { stop: last.stop } : {}, ...last.nat != null ? { nat: last.nat, rest: last.rest } : {} };
  // (a clip in two parts, one of which was made different: it is that one's)
  if (written) as.of = Math.max(...c.list.map(q => q.of || 0)) || undefined; else as.home = [t, one.p];
  const mute = mutesOf(s, t, c, at);
  if (mute) as.mute = mute;
  if (!written) return { ...as, src: one.pat };
  const was = own ? own.pat.srcs[/** @type {number} */ (own.src)] : null, put = (/** @type {Piece} */ q) => at + q.from - c.from - q.go;
  // (its mangles, unless they are of another clip in the part)
  const mine = one.pat.mangles || [], chain = one.pat.srcs?.some((/** @type {any} */ q) => O.equal(q.mangles || [], mine)) && was ? was.mangles || [] : mine;
  const now = c.list.flatMap(q => heard(s, t, music(q.pat), q.go, q.go + q.to - q.from, { die: [s.seed ?? 1, t, q.p, q.from - q.go] }).map(h => {
    const luck = h.id >= 0 ? q.pat.notes[h.id]?.p ?? 100 : 100; // (a chance given by hand to a note that was written: it is the music's)
    return { ...h, x: h.x + put(q), q: luck < 100 ? { ...h.q, p: luck } : h.q };
  }));
  /** @type {Map<string, { l: any, vals: number[] }>} */ const rows = new Map();
  for (const q of c.list) for (const { l, key, vals } of lanesOf(music(q.pat), q.go, q.go + q.to - q.from)) {
    if (l.dst.startsWith('MANGLE ') && !O.equal(q.pat.mangles || [], chain)) continue;
    const row = rows.get(key) || { l, vals: Array(end - at).fill(-1) };
    rows.set(key, row);
    vals.forEach((/** @type {number} */ v, /** @type {number} */ i) => { row.vals[q.from - c.from + i] = v; });
  }
  // (what was left out of the notes that were written: a pad that is mute here and not in the scene)
  const out = c.list.some(q => q.mute) ? c.list.map(q => ({ a: put(q) + q.go, b: put(q) + q.go + q.to - q.from, by: put(q) + q.go - q.at, l: q.mute && pairs(q.mute) })) : null;
  const left = out ? (/** @type {number} */ x, /** @type {any} */ q) => { const z = out.find(o => x >= o.a && x < o.b); return !!z?.l && !!(muteAt(z.l, x - z.by) >> M().padOf(s.tracks[t], q.n) & 1); } : undefined;
  const src = read(s, t, was, { len: one.loop, at, end, plays, die: as.die, ...last.stop != null ? { stop: last.stop } : {}, ...left ? { left } : {}, skips: (/** @type {any} */ l) => l.dst.startsWith('MANGLE ') && c.list.some(q => !O.equal(q.pat.mangles || [], chain)) }, now, rows);
  const same = O.equal(chain, (was || src).mangles || []);
  return { ...as, src: same ? src : { ...src, mangles: chain }, ...c.list.length > 1 && (was ? src !== was || !same : src.hand) ? { mended: true } : {} };
}

// ======================================================================= a part, written as one pattern
/** a clip, or as much of it as a part has */
/** @typedef {{ from: number, to: number, clip: Clip }} Bit */
/** the pads that clips have mute here, but the part does not: their notes are left out of what is written. [step, pads] from a step of the music on, as a span has them
 * @param {Clip} c @param {number} a @param {number} b @param {number} pads @returns {Mutes} */
function silent(c, a, b, pads) {
  /** @type {Mutes} */ const l = [];
  for (const x of [a, ...(c.mute || []).map(q => q[0]).filter(x => x > a && x < b)]) { const v = muteAt(c.mute, x) & pads; if ((l.at(-1)?.[1] || 0) !== v) l.push([x, v]); }
  return l;
}
/** the clips of a part as one pattern as long as the part. drops: the pads that are mute in it @param {Song} s @param {number} t @param {Bit[]} list @param {number} began @param {number} long @param {number} drops */
function composed(s, t, list, began, long, drops) {
  const most = list.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a)), mangles = most.clip.src.mangles || [], turn = freely(s, t) ? mod(began, long) : 0, mixed = list.some(b => !O.equal(b.clip.src.mangles || [], mangles));
  /** @type {any[]} */ const notes = [], /** @type {any[]} */ all = [], lanes = new Map(), /** @type {Music[]} */ srcs = [];
  for (const bit of list) {
    const c = bit.clip, src = c.src, a = c.at + bit.from - c.from, b = a + bit.to - bit.from, here = (/** @type {number} */ x) => mod(x - a + bit.from - began + turn, long);
    const out = silent(c, a, b, c.mute ? padsOf(s, t, src) & ~drops : 0), gone = (/** @type {any} */ h) => !!out.length && out[0][0] <= h.x && !!(muteAt(out, h.x) >> M().padOf(s.tracks[t], h.q.n) & 1);
    const sounds = heard(s, t, src, a, b, c).filter((/** @type {any} */ h) => !h.quiet);
    // (the notes here are all of its music, whole, and it has nothing that they do not say)
    let told = !mixed && plain(src) && b - a >= src.len && !src.notes.some(q => q.id || q.group || q.lines) && (src.lanes || []).every(l => !l.handles && !l.tail && l.vals.some((/** @type {number} */ v) => v >= 0));
    for (const h of sounds) {
      if (gone(h)) { told = false; continue; }
      const q = cut(h.q, h.x, c.stop);
      if (q !== h.q && h.x < a + src.len) told = false;
      notes.push({ ...bare(q), s: here(h.x) });
    }
    for (const { l, key, vals } of lanesOf(src, a, b)) {
      if (l.dst.startsWith('MANGLE ') && !O.equal(src.mangles || [], mangles)) continue; // (it moves a mangle that is not here)
      const row = lanes.get(key) || lanes.set(key, unlaned(l, Array(long).fill(-1))).get(key);
      vals.forEach((/** @type {number} */ v, /** @type {number} */ i) => { row.vals[here(a + i)] = v; });
    }
    // the music a clip's own notes here do not tell is written beside them, once
    let n = told ? -1 : srcs.findIndex(x => sameMusic(x, src));
    if (n < 0 && !told) n = srcs.push(music(src)) - 1;
    // (where a FREE track's pattern comes round inside the part, the clip is two spans)
    for (let x = a; x < b;) {
      const s0 = here(x), end = Math.min(b, x + long - s0), hush = silent(c, x, end, c.mute ? padsOf(s, t, src) & ~drops : 0);
      all.push({ s: s0, len: end - x, name: c.name, at: x, loop: src.len, ...c.of ? { of: c.of } : {}, ...bit.from > c.from || x > a ? { on: 1 } : {}, ...bit.to < c.to || end < b ? { more: 1 } : {}, ...n >= 0 ? { src: n } : {},
        ...lives(src) && c.plays ? { plays: c.plays } : {}, ...chancy(src) ? { die: c.die } : {}, ...hush.length ? { mute: hush.flat() } : {}, ...c.stop != null ? { stop: c.stop } : {}, ...c.nat != null ? { nat: c.nat, ...c.rest != null ? { rest: c.rest } : {} } : {} });
      x = end;
    }
  }
  return { len: long, notes: notes.sort((a, b) => a.s - b.s || a.n - b.n), mangles: O.clone(mangles), lanes: [...lanes.values()], spans: all.sort((a, b) => a.s - b.s), ...srcs.length ? { srcs } : {} };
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
  const what = (/** @type {any} */ x) => ({ ...x, id: '', made: '', color: '', name: String(x.name || '').replace(/ \d+$/, '').slice(0, 13), padMute: (x.padMute || []).slice(0, (x.padMute || []).findLastIndex((/** @type {number} */ v) => v) + 1) });
  return O.equal(what(a), what(b));
}
/** the scene that one was copied from, for a clip */
const originOf = (/** @type {Song} */ s, /** @type {any} */ sc) => sc?.made && s.scenes.find(x => x.id === sc.made && x !== sc) || null;
/** the pads that a part drops of itself, whatever clip is there now */
const dropsOf = (/** @type {Song} */ s, /** @type {number} */ k, /** @type {number} */ t) => { const sc = E.sceneOf(s, k); return dropped(s, originOf(s, sc) || sc, t); };
/** section k alone plays pattern p, and drops these pads. false: the song has no room for its scene @param {Pen} g @param {number} k @param {number} t @param {number} p @param {number} drops */
function assign(g, k, t, p, drops) {
  const sc = /** @type {any} */ (E.sceneOf(g.w, k)), hush = dropped(g.w, sc, t) !== drops, padMute = Array.from({ length: Math.max(t + 1, sc.padMute?.length || 0) }, (_, i) => (i === t ? drops : sc.padMute?.[i] || 0));
  const pats = sc.pats.slice(); pats[t] = p;
  const want = { ...sc, pats, ...hush ? { padMute } : {} }, alone = E.sceneSections(g.w, k).length < 2;
  // (a part that was cut: its scene stays as it was, for when the part is whole again. So does one whose pads are not the clip's)
  const cutOff = g.w.sections[k].on && !sc.made && g.w.scenes.some(x => x.made === sc.id), stays = !alone || cutOff || hush && !sc.made;
  const made = stays ? sc.made && sc.made !== 'rest' ? sc.made : sc.id : sc.made;
  const like = made && g.w.scenes.find(x => x !== sc && x.made === made && sameScene(x, want)) || !E.sceneRoom(g.w) && stays && g.w.scenes.find(x => sameScene(x, want));
  if (like) { g.run([O.set(['sections', k, 'scene'], like.id)]); return true; }
  if (!stays) { g.run([...E.setCell(g.w, k, t, p, false), ...hush ? [O.set(['scenes', E.sceneIndex(g.w, sc.id), 'padMute'], padMute)] : []]); return true; }
  if (!room(g)) return false;
  const [put, ...then] = E.setCell(g.w, k, t, p, true);
  g.run([{ .../** @type {any} */ (put), items: /** @type {any} */ (put).items.map((/** @type {Scene} */ x) => ({ ...x, ...hush ? { padMute } : {}, made })) }, ...then]);
  return true;
}
/** where a recording ends, in bars (one that is not here is as long as the song shows it) @param {Song} s @param {any} c */
function lasts(s, c) {
  const K = root.S88Clips, take = (M().takes || []).find((/** @type {any} */ x) => x.id === c.media);
  if (!K || !take?.frames) return (c.at + 32) / 16;
  return K.geo(c, { rate: () => take.rate || 48000, len: () => take.frames }, K.clock(s, M().tempoMap ? M().tempoMap(s) : null)).end / 16;
}
/** where every recording ends @param {Song} s */
const endsOf = s => s.tracks.flatMap(tr => (tr.mode === 4 ? /** @type {any[]} */ (tr.clips || []).map(c => lasts(s, c)) : []));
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
  const ends = endsOf(g.w), start = startsOf(g.w);
  let n = g.w.sections.length;
  for (; n > 1; --n) {
    const x = g.w.sections[n - 1];
    if (!x.grown || Object.keys(x).some(k => !['scene', 'bars', 'grown', 'on'].includes(k)) || E.sceneOf(g.w, n - 1)?.pats.some(p => p >= 0) || ends.some(q => q > start[n - 1] + 1 / 16)) break;
  }
  if (n < g.w.sections.length) g.run([O.remove(['sections'], n, g.w.sections.length - n)]);
  for (let i = g.w.scenes.length - 1; i >= 0; --i) {
    const x = g.w.scenes[i], from = x.made && g.w.scenes.find(q => q.id === x.made && q !== x);
    if (from && inUse(g.w, x.id) && sameScene(x, from)) g.run(E.sceneSections(g.w, g.w.sections.findIndex(q => q.scene === x.id)).map(k => O.set(['sections', k, 'scene'], from.id)));
    // (one that played nowhere before this is somebody's)
    if (x.made && !inUse(g.w, x.id) && (inUse(g.s, x.id) || !g.s.scenes.some(q => q.id === x.id))) g.run(E.deleteScene(g.w, i));
  }
  if (!keep) for (const t of tracks) for (let p = g.w.tracks[t].patterns.length - 1; p >= 0; --p) {
    const l = g.w.tracks[t].patterns, played = (/** @type {Song} */ s, i = p) => s.scenes.some(x => x.pats[t] === i), { spans: written, made, spare } = /** @type {any} */ (l[p]);
    if (l[p].chalk || !written && !made && !spare || played(g.w) || !spare && !played(g.s) && p < g.s.tracks[t].patterns.length) continue;
    // (the dice of a pattern go by its place in the list: none that is thrown for moves up)
    if (!l.some((q, i) => i > p && chancy(q))) g.run(E.deletePattern(g.w, t, p));
    else if (!spare) g.run([O.set(['tracks', t, 'patterns', p], { ...M().pattern('SPARE', 16, []), spare: 1 })]);
  }
  // a pattern has an id only while something was cut from it
  /** @type {Set<number>} */ const said = new Set();
  /** @type {Map<number, number>} */ const has = new Map();
  for (const tr of g.w.tracks) for (const q of /** @type {any[]} */ (tr.patterns)) { for (const x of q.spans || []) if (x.of) said.add(x.of); if (q.id) has.set(q.id, (has.get(q.id) || 0) + 1); }
  if (has.size) g.w.tracks.forEach((tr, t) => tr.patterns.forEach((/** @type {any} */ q, p) => { if (q.id && !said.has(q.id) && has.get(q.id) === 1) g.run([O.set(['tracks', t, 'patterns', p, 'id'], undefined)]); }));
}

// ----------------------------------------------------------------------- a part too long for one pattern
/** a pattern plays on across a cut c bars into a part, and every c bars, as if there were none */
function evenly(/** @type {Song} */ s, /** @type {number} */ k, /** @type {number} */ t, /** @type {number} */ c) {
  const p = patOf(s, k, t), q = s.tracks[t].patterns[p], spb = steps(s.tracks[t]), all = bars(s.sections[k]);
  if (p < 0 || s.tracks[t].mode === 4) return true;
  if (spans(q)) return false;
  if (freely(s, t)) return true;
  if (mod(c * spb, q.len)) return false;
  if (plain(q)) return true;
  const plays = lives(q) ? E.playsBefore(s, t, k) : 0, began = E.sectionStart(s, k) * spb, die = (/** @type {number} */ x) => [s.seed ?? 1, t, p, began + x];
  for (let o = c; o < all; o += c) if (!alike(s, t, q, o * spb, { plays, die: die(0) }, q, 0, { plays: plays + o * spb / q.len, die: die(o * spb) }, Math.min(c, all - o) * spb)) return false;
  return true;
}
/** where in a part its transition is, in beats from its start (Process.cpp). at the end of the part, if it says no beat */
function turning(/** @type {any} */ x) {
  const tx = x.transition, all = bars(x) * 4;
  if (!tx) return null;
  const long = Math.min(all, tx.beats || (M().REMIX_BARS[M().REMIX_LENGTHS.indexOf(tx.length || '1 BAR')] || 1) * 4);
  return { long, from: Math.min(tx.beat ?? all, all - long) };
}
/** a part cut into parts that a pattern of track t can fill. Where the patterns of the others do not come round at the cuts,
 * they are written again too: which. Or why not @param {Pen} g @param {number} k @param {number} t @returns {{ others: number[] } | { why: string }} */
function cutPart(g, k, t) {
  const { w } = g, x = /** @type {any} */ (w.sections[k]), all = bars(x), most = Math.floor(MOST / steps(w.tracks[t])), sc = E.sceneOf(w, k), turn = turning(x);
  const chords = (w.progs || []).find(q => q.id === sc?.prog) || w.progs?.[0], beats = (chords?.chords || []).reduce((a, q) => a + q.beats, 0);
  // (the chords start again in each part, so they must come round there)
  const chorded = (/** @type {number} */ c) => !beats || !!x.grown || mod(c * 4, beats) === 0;
  // (whole times round of a part that repeats, or any bar of it where that will not do)
  const every = (/** @type {number} */ n) => Array.from({ length: Math.floor(most / n) }, (_, i) => (i + 1) * n).reverse().filter(chorded);
  // (and no cut in a transition, if there is a way round it)
  const spared = (/** @type {number} */ c) => !turn || Math.floor(turn.from / 4 / c) === Math.floor((turn.from + turn.long - 0.25) / 4 / c);
  const turns = (x.repeat || 1) > 1 ? every(x.bars) : [], can = turns.some(spared) ? turns : every(1).some(spared) || !turns.length ? every(1) : turns, one = can === turns ? x.bars : 1;
  const others = (/** @type {number} */ c) => w.tracks.map((_, u) => u).filter(u => u !== t && !evenly(w, k, u, c)), good = can.some(spared) ? can.filter(spared) : can;
  const c = good.find(q => !others(q).length) || good[0];
  if (!c) return { why: 'This part is too long for a clip that starts or stops inside it. Make the part shorter first' };
  if (!spared(c)) return { why: 'The transition of this part is in the way: the part is too long for the clip in one piece. Make the part or its transition shorter first' };
  // (one that was cut before is cut again as a piece of the same part)
  const long = x.on ?? /** @type {any} */ (w.sections[k + 1])?.on ?? x.bars, { transition, repeat, bars: _, ...rest } = x, /** @type {any[]} */ parts = [];
  for (let o = 0; o < all; o += c) {
    const n = Math.min(c, all - o), end = o + c >= all, here = turn && turn.from >= o * 4 && turn.from < (o + c) * 4;
    parts.push({ ...o ? { scene: x.scene, ...x.picture ? { picture: x.picture } : {}, ...x.grown ? { grown: 1 } : {}, on: long } : rest, bars: one > 1 ? one : n, ...one > 1 ? { repeat: n / one } : repeat === 1 && !o ? { repeat } : {},
      ...here ? { transition: { ...transition, ...transition.beat == null && end ? {} : { beat: end && transition.beat != null ? transition.beat - o * 4 : turn.from - o * 4 } } } : {} });
  }
  if (w.sections.length + parts.length - 1 > SECTIONS) return { why: 'The song holds ' + SECTIONS + ' sections at most' };
  const list = others(c);
  g.run([O.splice(['sections'], k, 1, parts)]);
  return { others: list };
}
/** a run of parts has only what cutting one gave them: nothing was set on a later one since, and one transition at most is in it all
 * @param {any[]} run */
const uncut = run => run.every((x, i) => !i || Object.keys(x).every(f => ['scene', 'bars', 'repeat', 'on', 'grown', 'transition'].includes(f) || x[f] == null || f === 'picture' && O.equal(x[f], run[0][f]))) && run.filter(x => x.transition).length < 2;
/** parts that were cut from one, put together again where nothing needs the cut @param {Pen} g @param {Job[]} jobs */
function rejoin(g, jobs) {
  for (let k = g.w.sections.length - 1; k > 0; --k) {
    const { w } = g, last = /** @type {any} */ (w.sections[k]);
    let j = k;
    while (j > 0 && /** @type {any} */ (w.sections[j]).on === last.on && last.on) j--;
    if (j === k) continue;
    const start = startsOf(w), from = start[j], to = start[k + 1], size = /** @type {number} */ (last.on), run = /** @type {any[]} */ (w.sections.slice(j, k + 1)), first = run[0];
    const [a, ...more] = run.map(x => /** @type {any} */ (w.scenes.find(q => q.id === x.scene)));
    const near = jobs.some(q => q.marks.some(([x, y]) => x < to * steps(w.tracks[q.t]) && y > from * steps(w.tracks[q.t])));
    if (!near || mod(to - from, size) || !uncut(run)) { k = j; continue; }
    // a track can: its pattern plays on over the cuts, or one clip fills it all, and is a pattern by itself
    const one = { ...w, sections: [...w.sections.slice(0, j), { ...first, bars: to - from, repeat: 1 }] }, /** @type {Job[]} */ again = [];
    const fills = (/** @type {number} */ t, /** @type {(Seen | Clip)[]} */ next) => { const spb = steps(w.tracks[t]), l = next.filter(c => c.from < to * spb && c.to > from * spb); return !l.length || l.length === 1 && l[0].from === from * spb && l[0].to === to * spb && begins(g.s, t, whole(g.s, t, l[0]), from * spb); };
    const can = w.tracks.every((tr, t) => {
      const mine = jobs.find(q => q.t === t);
      if (mine) return fills(t, mine.next);
      if (tr.mode === 4 || run.every((_, i) => patOf(w, j + i, t) === patOf(w, j, t) && (!i || evenly(one, j, t, start[j + i] - from)))) return true;
      const next = clips(g.s, t);
      return fills(t, next) && !!again.push({ t, next, marks: [] });
    });
    const theirs = new Set(jobs.concat(again).map(q => q.t)), pats = (/** @type {any} */ x) => ({ ...x, pats: x.pats.map((/** @type {number} */ p, /** @type {number} */ t) => (theirs.has(t) ? 0 : p)), padMute: (x.padMute || []).map((/** @type {number} */ v, /** @type {number} */ t) => (theirs.has(t) ? 0 : v)) });
    if (can && more.every(x => sameScene(pats(a), pats(x)))) {
      jobs.push(...again);
      const n = (to - from) / size, i = run.findIndex(x => x.transition), tx = run[i]?.transition, turn = i < 0 ? null : turning(run[i]), { transition: _, ...rest } = first;
      g.run([O.splice(['sections'], j, k - j + 1, [{ ...rest, bars: size, ...n > 1 || first.repeat ? { repeat: n } : {},
        ...tx && turn ? { transition: { ...tx, ...i === run.length - 1 && tx.beat == null ? {} : { beat: (start[j + i] - from) * 4 + (tx.beat ?? turn.from) } } } : {} }])]);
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
const begins = (/** @type {Song} */ s, /** @type {number} */ t, /** @type {Clip} */ c, /** @type {number} */ began) => c.stop == null && c.nat == null && c.src.len <= MOST && c.src.notes.length <= NOTES && !c.src.hand && mod(c.at - (freely(s, t) ? began : 0), c.src.len) === 0;
/** how often pattern p has played through before section k (E.playsBefore, for a pattern that is not there yet) */
const before = (/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ p, /** @type {number} */ k) => (p < 0 || freely(s, t) ? 0
  : s.sections.slice(0, k).reduce((n, x, i) => n + (patOf(s, i, t) === p ? Math.ceil(bars(x) * steps(s.tracks[t]) / s.tracks[t].patterns[p].len - 1e-9) : 0), 0));
/** a pattern put where section k plays it: one the track has, the one that is there if nothing else plays it, or a new one. -1: no room
 * @param {Pen} g @param {number} k @param {number} t @param {any} pat @param {string} name */
function lay(g, k, t, pat, name) {
  const { w } = g, tr = w.tracks[t], now = patOf(w, k, t), at = ['tracks', t, 'patterns'], uses = (/** @type {number} */ p) => w.scenes.filter(x => x.pats[t] === p).length;
  const same = pat.spans ? tr.patterns.findIndex(q => O.equal({ ...q, name: '' }, { ...pat, name: '' })) : -1;
  if (same >= 0) return same;
  // (a pattern written for clips, and played nowhere else now, is written over; or one that is only there to keep the place of others.
  // Never one that REMOVE CLIP has kept)
  // A short part may only show the beginning of a longer drawing.
  const current = tr.patterns[now];
  const over = current?.spans && !current.chalk && uses(now) === 1 && E.sceneSections(w,k).length === 1
    ? now : tr.patterns.findIndex(q => /** @type {any} */ (q).spare);
  if (over < 0 && tr.patterns.length >= E.PATTERNS_MAX) return -1;
  const p = over < 0 ? tr.patterns.length : over, called = pat.spans && over === now && over >= 0 ? tr.patterns[now].name : fresh({ patterns: tr.patterns.filter((_, i) => i !== over) }, name);
  const put = O.clone({ mangles: [], lanes: [], ...pat, name: called });
  g.run([over < 0 ? O.insert(at, p, put) : O.set([...at, p], put)]);
  return p;
}
/** the pattern that a clip was cut from is given an id, for the clip to name @param {Pen} g @param {Clip} c */
function named(g, c) {
  if (c.of) return;
  const q = c.home && /** @type {any} */ (g.w.tracks[c.home[0]].patterns[c.home[1]]), id = q?.id || E.freshId(g.w);
  if (q && !q.id && c.home) g.run([O.set(['tracks', c.home[0], 'patterns', c.home[1], 'id'], id)]);
  c.of = id;
}
/** the pattern that is a clip from its start to its end, in a part it fills: its place, or -1 @param {Pen} g @param {number} k @param {number} t @param {Clip} c @param {number} began */
function itself(g, k, t, c, began) {
  const { w } = g, { src } = c, go = freely(w, t) ? began : 0, l = /** @type {any[]} */ (w.tracks[t].patterns), on = c.at - go;
  if (!begins(w, t, c, began)) return -1;
  // the same for ever, and not only as far as it is heard: it may be made longer. And the dice as they fell, unless they are thrown again here
  const falls = (/** @type {number} */ p) => c.anew || !chancy(src) || O.equal(c.die, [w.seed ?? 1, t, p, began - c.at]);
  const sounds = (/** @type {number} */ p) => (!on || mod(on, period(src)) === 0) && (!lives(src) || c.plays + on / src.len === before(w, t, p, k));
  // two clips that touch stay two: in a part that was cut from the one before it, a pattern would go on as the clip there
  const apart = (/** @type {number} */ p, /** @type {number} */ j) => !(/** @type {any} */ (w.sections[Math.max(k, j)]))?.on || patOf(w, j, t) !== p;
  const same = (/** @type {number} */ p) => l[p] && !spans(l[p]) && sameMusic(l[p], src);
  // it is the pattern that it was cut from, or a copy of that on this track, and no other
  const id = c.of || c.home && /** @type {any} */ (w.tracks[c.home[0]].patterns[c.home[1]])?.id, mine = c.home?.[0] === t && same(c.home[1]) ? c.home[1] : id ? l.findIndex((q, p) => q.id === id && same(p)) : -1;
  if (mine >= 0) return falls(mine) && sounds(mine) && apart(mine, k - 1) && apart(mine, k + 1) ? mine : -1;
  if (!sounds(-1) || !falls(-1)) return -1;
  // (one that was changed since is a pattern of its own)
  named(g, c);
  const other = g.w.tracks.some(tr => tr.patterns.some((/** @type {any} */ q) => q.id === c.of && !sameMusic(q, src)));
  return lay(g, k, t, { ...music(src), ...other ? {} : { id: c.of }, made: 1 }, c.name);
}
/** the pads that a part has to drop, so that each clip in it is heard as it was: what the part drops anyway, but what a clip plays there.
 * (What is mute in one clip and heard in another is left out of the notes: composed) @param {Song} s @param {number} k @param {number} t @param {Bit[]} list */
function dropsFor(s, k, t, list) {
  let all = dropsOf(s, k, t);
  for (const { from, to, clip: c } of list) {
    const pads = padsOf(s, t, c.src), a = c.at + from - c.from, mutes = [muteAt(c.mute, a), ...(c.mute || []).filter(q => q[0] > a && q[0] < a + to - from).map(q => q[1])];
    if (list.length === 1 && mutes.length === 1) return all & ~pads | mutes[0] & pads;
    for (const m of mutes) all &= ~(pads & ~m);
  }
  return all;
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
    let start = startsOf(g.w).map(x => x * spb), of = g.w.sections;
    for (let n = -1; n !== marks.length;) {
      n = marks.length;
      of.forEach((_, k) => { if (meets(start[k], start[k + 1])) mark(start[k], start[k + 1]); });
      const parts = (/** @type {Seen} */ c) => of.filter((_, k) => start[k] < c.to && start[k + 1] > c.from).length;
      for (const c of next) if ('list' in c && meets(c.from, c.to) && parts(c) > 1 && (c.list.some(q => !spans(q.pat)) || c.list.length > 1 && look(c).mended)) mark(c.from, c.to);
    }
    for (let k = 0; k < g.w.sections.length; ++k) {
      if (g.w.sections !== of) { of = g.w.sections; start = startsOf(g.w).map(x => x * spb); }
      const { w } = g, began = start[k], end = start[k + 1], long = end - began, now = patOf(w, k, t), tr = w.tracks[t];
      const here = next.filter(c => c.from < end && c.to > began);
      if (!meets(began, end)) {
        // (a LIFE SUB goes on from the times its pattern has played before. Those may be others now, or be again what they were)
        const c = here[0], pat = tr.patterns[now];
        if (!c || !('list' in c) || ![pat, ...pat.srcs || []].some(lives)) continue;
        if (spans(pat) ? c.list.length > 1 : c.from !== began || c.list[0].plays === before(w, t, now, k)) continue;
        mark(c.from, c.to); // (in all the parts that it runs through)
      }
      /** @type {Bit[]} */ const list = here.map(c => ({ from: Math.max(c.from, began), to: Math.min(c.to, end), clip: look(c) }));
      const one = list.length === 1 && list[0].from === began && list[0].to === end && list[0].clip.from === began && list[0].clip.to === end ? list[0].clip : null;
      const drops = tr.mode === 3 ? dropsFor(w, k, t, list) : 0;
      let p = one ? itself(g, k, t, one, began) : -1;
      if (list.length && p < 0) {
        if (long > MOST) {
          const r = cutPart(g, k, t);
          if ('why' in r) return r;
          for (const u of r.others) { const by = steps(s.tracks[u]) / spb; jobs.push({ t: u, next: jobs.find(q => q.t === u)?.next || clips(s, u), marks: [[began * by, end * by]] }); }
          --k;
          continue;
        }
        for (const b of list) named(g, b.clip);
        const pat = composed(w, t, list, began, long, drops);
        if (pat.notes.length > NOTES) return { why: 'A clip holds ' + NOTES + ' notes at most' };
        p = lay(g, k, t, pat, list[0].clip.name);
        if (p < 0) return { why: 'This track holds ' + E.PATTERNS_MAX + ' patterns at most' };
      }
      if ((p !== patOf(g.w, k, t) || drops !== dropped(g.w, E.sceneOf(g.w, k), t)) && !assign(g, k, t, p, drops)) return { why: E.SCENES_FULL };
    }
  }
  tidy(g, [...new Set(jobs.map(q => q.t))], keep);
  return { ops: g.ops };
}
/** the song made longer for recordings that were put past its end, and short again where they have gone @param {Song} s @param {any[]} list the recordings that were put
 * @returns {{ ops: Op[] } | { why: string }} */
function around(s, list) {
  const g = pen(s), was = E.songBars(s);
  // (a longer song may play the bars after its old end at another tempo, and a recording there is more bars or fewer)
  let to = was;
  for (let i = 0; i < 16; ++i) {
    const x = to > was ? { ...s, sections: [...s.sections, { ...s.sections[0], bars: to - was, repeat: 1 }] } : s, end = Math.max(0, ...list.map(c => lasts(x, c)));
    if (end <= to + 1 / 16) break;
    to = Math.ceil(end - 1e-6);
  }
  if (to > was) { const why = longer(g, Math.min(...list.map(c => Math.max(was, c.at / 16)), to), to); if (why) return { why }; }
  tidy(g, []);
  return { ops: g.ops };
}
/** ops that put or change recordings, and the ops that make the song as long as they need. The song has no room for it: nothing, and `say` is told why
 * @param {Song} s @param {Op[]} ops @param {(why: string) => void} [say] @returns {Op[]} */
function fitted(s, ops, say) {
  const n = O.applyAll(s, ops), all = (/** @type {Song} */ x) => x.tracks.flatMap(tr => /** @type {any[]} */ (tr.mode === 4 && tr.clips || [])), was = new Set(all(s).map(c => JSON.stringify(c)));
  const r = around(n, all(n).filter(c => !was.has(JSON.stringify(c))));
  if ('ops' in r) return ops.concat(r.ops);
  say?.(r.why);
  return [];
}
/** the notes of a clip as they are played, those too that its SUBs make: at, the step of the track where one starts, counted from
 * the start of the song; note: the note; sub: which SUB of its pattern made it, -1 none; time: on which time round of the
 * pattern; quiet: it does not come up there (its chance, or the notes that it is linked to). For a picture of a clip: ask again
 * only when the song has changed @param {Song} s @param {number} t @param {Seen} c */
const notes = (s, t, c, source = false) => c.list.flatMap(q => heard(s, t, music(q.pat), q.go, q.go + q.to - q.from, { plays: q.span < 0 ? q.plays : 0, die: [s.seed ?? 1, t, q.p, q.from - q.go] })
  .map((/** @type {any} */ h) => ({ at: h.x - q.go + q.from, note: source ? q.pat.notes[h.id] || h.q : h.q, sub: h.u, time: h.n, quiet: h.quiet }))).sort((a, b) => a.at - b.at || a.note.n - b.note.n);

// ======================================================================= the edits
const step = (/** @type {number} */ v) => Math.round(v);
const PICK = { why: 'Choose a clip first' };
/** the window of a clip, its two ends somewhere else on the song and its music where it was. A note that sounds across an end that was moved stops there
 * @param {Song} s @param {number} t @param {Clip} c @param {number} from @param {number} to @returns {Clip} */
function reach(s, t, c, from, to) {
  const at = c.at + from - c.from, end = at + to - from, own = c.at + c.to - c.from;
  if (end === own) return { ...c, from, to, at };
  const { stop, nat, rest, ...q } = c, cuts = (/** @type {number | undefined} */ x) => x != null && across(s, t, c.src, { plays: c.plays }, x); // (those too that do not come up here: somewhere else they may)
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
/** a clip somewhere else, on the same music. By chance other notes may play there, as they would in its pattern @param {Song} s @param {Clip} c @param {number} from @returns {Clip} */
const put = (s, c, from) => ({ ...c, from, to: from + c.to - c.from, die: [s.seed ?? 1, c.die[1], c.die[2], from - c.at], anew: true });
/** why a clip cannot go where a drag has it, '' it can. Quick: it writes nothing, and what else may be in the way (a song that is full) the edit says
 * @param {Song} s @param {number} t @param {number} where @param {number} [toT] */
function fits(s, t, where, toT = t) {
  const a = s.tracks[t], b = s.tracks[toT];
  return !b || !at(s, t, where) ? PICK.why : toT === t ? '' : wrong(b, a.mode === 3, steps(a));
}
// A grid copy has no pen owners and cannot reuse the source slot.
/** @param {Clip} c */
function detached(c) {
  if (!c.src.notes.some(n=>n.ink)) return c;
  const {home,of,...q}=c;
  const notes=c.src.notes.map(({ink,...n})=>n);
  return {...q,src:{...q.src,notes}};
}
/** a clip put at a bar, on its own track or another; copy leaves the one there was */
function move(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ toT = t, /** @type {boolean} */ copy = false) {
  const why = fits(s, t, from, toT);
  if (why) return { why };
  const { all, c } = /** @type {{ all: Seen[], c: Seen }} */ (pick(s, t, from)), go = Math.max(0, step(to * steps(s.tracks[t])));
  if (toT === t && go === c.from) return { ops: [] };
  const orig=known(s,t,c), there=put(s,copy?detached(orig):orig,go);
  const left=copy?all:all.filter(q=>q!==c);
  if (toT === t) return write(s, [{ t, was: all, next: [...cleared(s, t, left, there.from, there.to), there] }]);
  const theirs = clips(s, toT);
  return write(s, [...copy ? [] : [{ t, was: all, next: left }], { t: toT, was: theirs, next: [...cleared(s, toT, theirs, there.from, there.to), there] }]);
}
/** where a clip would start and end, in steps, with its ends at other bars; or why it cannot @param {Song} s @param {number} t @param {number} where @param {number | null} from @param {number | null} to
 * @returns {{ why?: string, c: Seen | null, a: number, b: number }} */
function reaches(s, t, where, from, to) {
  const c = at(s, t, where);
  if (!c) return { ...PICK, c, a: 0, b: 0 };
  const spb = steps(s.tracks[t]), a = from == null ? c.from : Math.max(0, step(from * spb)), b = to == null ? c.to : step(to * spb);
  return { c, a, b, ...b - a < 1 ? { why: 'A clip is a step long at least' } : a >= c.to || b <= c.from ? { why: 'A clip keeps some of itself' } : {} };
}
/** one end of a clip, or both, somewhere else: shorter, or longer, when it goes on round */
function trim(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ where, /** @type {number | null} */ from, /** @type {number | null} */ to) {
  const { why, a, b } = reaches(s, t, where, from, to);
  if (why) return { why };
  const { all, c } = /** @type {{ all: Seen[], c: Seen }} */ (pick(s, t, where));
  return a === c.from && b === c.to ? { ops: [] } : write(s, [{ t, was: all, next: [...cleared(s, t, all.filter(q => q !== c), a, b), reach(s, t, known(s, t, c), a, b)] }]);
}
/** why a clip cannot be cut there, '' it can @param {Song} s @param {number} t @param {number} where */
function cuts(s, t, where) {
  const c = at(s, t, where), x = c ? step(where * steps(s.tracks[t])) : 0;
  return !c ? PICK.why : x <= c.from || x >= c.to ? 'Put the playhead inside the clip' : '';
}
/** a clip cut in two at a bar or a beat */
function split(/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ where) {
  const why = cuts(s, t, where);
  if (why) return { why };
  const { all, c } = /** @type {{ all: Seen[], c: Seen }} */ (pick(s, t, where)), cutAt = step(where * steps(s.tracks[t]));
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
  return O.clone({ long: c.to - c.from, notes: { ...q, src: music(q.src) }, drum: s.tracks[t].mode === 3, steps: steps(s.tracks[t]) });
}
/** why what was kept cannot go on a track, '' it can @param {Song} s @param {number} t @param {any} q */
const takes = (s, t, q) => !q || !s.tracks[t] ? 'Copy a clip first' : wrong(s.tracks[t], q.drum, q.steps);
/** other: it was copied in another song, so it is no pattern of this one @param {Song} s @param {number} t @param {number} where @param {any} q @param {boolean} [other] */
function paste(s, t, where, q, other) {
  const why = takes(s, t, q);
  if (why) return { why };
  const from = Math.max(0, step(where * steps(s.tracks[t]))), was = clips(s, t), { home, of, ...c } = detached(q.notes), pat = home && s.tracks[home[0]]?.patterns[home[1]];
  return write(s, [{ t, was, next: [...cleared(s, t, was, from, from + q.long), put(s, { ...c, ...!other && of ? { of } : {}, ...!other && pat && sameMusic(pat, c.src) ? { home } : {} }, from)] }]);
}
// Give one pass of a repeating clip its own notes. As with Split,
// keep the music sounding across both boundaries.
function local(/** @type {Song} */ s, /** @type {number} */ t, /** @type {Piece} */ part, /** @type {number} */ at) {
  const {all,c} = pick(s,t,at / steps(s.tracks[t]));
  if (!c) return PICK;
  const len = part.pat.len, start = at - mod(part.go + at - part.from,len);
  const cuts = [start,start+len].filter(x => x > c.from && x < c.to);
  if (!cuts.length) return {ops:E.copyCell(s,part.k,t)};
  const q = known(s,t,c), edges = [c.from,...cuts,c.to];
  const pieces = edges.slice(0,-1).map((from,i) => {
    const next = reach(s,t,q,from,c.to);
    if (edges[i+1] === c.to) return next;
    const {nat,rest,...first} = next;
    return {...first,to:edges[i+1]};
  });
  return write(s,[{t,was:all,next:[...all.filter(x => x !== c),...pieces]}]);
}
root.S88Cells = { local, of, clips, at, inPart, spans, steps, move, trim, split, clear, kept, paste, around, fitted, notes, fits, reaches, cuts, takes };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Cells;
})(typeof window !== 'undefined' ? window : globalThis);
