// Clips edited at random (ui/os/doc/cells.js, ui/os/app/clips.js). A seed makes a song: parts of different lengths,
// scenes and patterns that several parts share, variants, pads and lanes with lengths of their own, notes that play every second time,
// triplet grids, other meters, recordings. Then it runs the real commands on it, and after each one compares what is heard, note by note, with a plain list of clips kept
// here: each a stretch of time over notes that go round for ever. It knows nothing of how a song writes a clip down.
//
//   node tests/cells-fuzz.test.mjs             the usual seeds
//   node tests/cells-fuzz.test.mjs 42          one seed, and the commands it runs
//   node tests/cells-fuzz.test.mjs 1 2000      so many seeds from there
//   node tests/cells-fuzz.test.mjs --songs     the songs the program comes with, each edited once
//   node tests/cells-fuzz.test.mjs --count ... every kind of failure counted, and not stopped at the first
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { STEPS, barsOf, events, full, hear, laneName, laneValue, mod, moved, parts, patAt, signs, songBars, variant } from './clip-notes.mjs';
const H = createRequire(import.meta.url)('./headless.js').boot(), w = globalThis.window;
await H.ready;
const { S88Cells: K, S88Ops: O, S88: M, S88C: C, S88Schema: Z, S88Doc: Doc, S88SubTypes: TYPES, S88App: A } = w;
/** numbers by chance, the same for the same seed */
const dice = seed => { let x = (seed * 2654435761) >>> 0 || 1; const r = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; for (let i = 0; i < 8; ++i) r(); return r; };

const heard = (s, t, clips) => clips.flatMap(c => hear(s, t, c));

// ======================================================================= the plain list of clips
/** one end of a clip moved, or both. A note that sounds across an end that was moved stops there; back where it was, it is as it was */
function ends(c, from, to) {
  const at = c.at + from - c.from, was = c.at + c.to - c.from, now = at + to - from;
  if (now === was) return { ...c, from, to, at };
  const { nat, rest } = c.nat == null ? { nat: was, rest: c.stop } : c;
  return { ...c, from, to, at, nat, rest, stop: now === nat ? rest : now };
}
const cover = (l, a, b) => l.flatMap(c => (c.to <= a || c.from >= b ? [c] : [...c.from < a ? [ends(c, c.from, a)] : [], ...c.to > b ? [ends(c, b, c.to)] : []]));
const order = l => l.sort((a, b) => a.from - b.from);
/** a clip somewhere else: the dice are thrown again there (put: where it lands says with which, see landed) */
const there = (c, from) => ({ ...c, from, to: from + c.to - c.from, die: { ...c.die, zero: from - c.at }, put: true });
/** what each command does to the list. A word: why it cannot. undefined: it can */
const PLAIN = {
  'cell.move'(m, { t, at, to, toT = t, copy }) {
    const c = m.pick(t, at), a = m.tracks[t], b = m.tracks[toT];
    if (!c) return 'no clip';
    if (toT !== t && (a.drum !== b.drum || a.spb !== b.spb)) return 'another kind of track';
    const from = Math.round(to * a.spb), put = there(c, from);
    if (toT === t && from === c.from) return;
    if (!copy) a.clips = a.clips.filter(x => x !== c);
    b.clips = order([...cover(b.clips, put.from, put.to), put]);
  },
  'cell.repeat'(m, { t, at }) { const c = m.pick(t, at); return c ? PLAIN['cell.move'](m, { t, at, to: c.to / m.tracks[t].spb, copy: true }) : 'no clip'; },
  'cell.trim'(m, { t, at, from, to }) {
    const c = m.pick(t, at), tr = m.tracks[t];
    if (!c) return 'no clip';
    const a = from == null ? c.from : Math.round(from * tr.spb), b = to == null ? c.to : Math.round(to * tr.spb);
    if (b <= a || a >= c.to || b <= c.from) return 'nothing left';
    tr.clips = order([...cover(tr.clips.filter(x => x !== c), a, b), ends(c, a, b)]);
  },
  'cell.split'(m, { t, at }) {
    const c = m.pick(t, at), tr = m.tracks[t];
    if (!c) return 'no clip';
    const x = Math.round(at * tr.spb);
    if (x <= c.from || x >= c.to) return 'at its edge';
    tr.clips = order([...tr.clips.filter(q => q !== c), { ...c, to: x, nat: undefined, rest: undefined }, ends(c, x, c.to)]);
  },
  'cell.clear'(m, { t, at }) { const c = m.pick(t, at); if (!c) return 'no clip'; m.tracks[t].clips = m.tracks[t].clips.filter(x => x !== c); },
  'cell.copy'(m, { t, at }) { const c = m.pick(t, at); if (!c) return 'no clip'; m.kept = { ...c, drum: m.tracks[t].drum, spb: m.tracks[t].spb }; },
  'cell.paste'(m, { t, at }) {
    const tr = m.tracks[t], q = m.kept;
    if (!q || q.drum !== tr.drum || q.spb !== tr.spb) return 'nothing to paste here';
    const from = Math.round(at * tr.spb), { drum, spb, ...c } = q, put = there(c, from);
    tr.clips = order([...cover(tr.clips, put.from, put.to), put]);
  },
  // recordings, in sixteenths. (They may lie over each other)
  'clip.move'(m, { t, k, at }) { const l = m.tracks[t].audio; l[k] = { ...l[k], at }; l.sort((a, b) => a.at - b.at); },
  'clip.dup'(m, { t, k }) { const l = m.tracks[t].audio; l.push({ ...l[k], at: l[k].at + l[k].long }); l.sort((a, b) => a.at - b.at); },
  'clip.add'(m, { t, clip }) { const l = m.tracks[t].audio; l.push({ at: clip.at, long: LONG[clip.media] }); l.sort((a, b) => a.at - b.at); },
  'clip.remove'(m, { t, k }) { m.tracks[t].audio.splice(k, 1); },
};
/** the list as a song has it */
function listed(s) {
  const m = { kept: null, signs: signs(s), tracks: s.tracks.map((tr, t) => ({ drum: tr.mode === 3, spb: STEPS[tr.div ?? 1], clips: tr.mode === 4 ? [] : parts(s, t), audio: tr.mode === 4 ? tr.clips.map(c => ({ at: c.at, long: LONG[c.media] })) : null })) };
  m.pick = pickIn(m);
  return m;
}
const pickIn = m => (t, bar) => m.tracks[t].clips.find(c => bar * m.tracks[t].spb + 1e-6 >= c.from && bar * m.tracks[t].spb + 1e-6 < c.to);
const copyOf = m => { const n = { ...m, tracks: m.tracks.map(x => ({ ...x, clips: x.clips.slice(), audio: x.audio && x.audio.slice() })) }; n.pick = pickIn(n); return n; };
/** a clip that was put somewhere and is a pattern from end to end there throws the dice of that pattern, as the engine does */
function landed(m, s) {
  m.tracks.forEach((x, t) => { x.clips = x.clips.map(c => { if (!c.put) return c; const { put, ...q } = c, p = parts(s, t).find(z => z.from === c.from && z.to === c.to && !z.pat.spans); return p ? { ...q, die: { ...p.die, zero: p.die.zero + p.at - c.at } } : q; }); });
}

// ----------------------------------------------------------------------- notes and lanes changed by hand, on the pattern that a part plays
// What was heard in the clip is as the hand left it. A note that was changed each time it is heard is changed in the music, and so
// also where the clip does not show it yet. One that was changed on some of the times round only is changed there.
/** the steps of the clips that pattern p of a track plays: [clip, step of its music, step of the pattern] */
function under(m, s, t, p) {
  const pat = s.tracks[t].patterns[p], free = s.tracks[t].clock === 'FREE';
  return parts(s, t).filter(z => z.p === p).flatMap(z => m.tracks[t].clips.filter(c => c.from < z.to && c.to > z.from).map(c => ({ c, k: z.k, at: Array.from({ length: Math.min(c.to, z.to) - Math.max(c.from, z.from) }, (_, i) => { const x = Math.max(c.from, z.from) + i; return [x - c.from + c.at, mod(x - (free ? 0 : z.from), pat.len)]; }) })));
}
const swap = (m, t, was, now) => { const l = m.tracks[t].clips; l[l.indexOf(was)] = now; };
/** notes changed: edit(note) is what a note is after it, null it is gone. on: the steps of the pattern where; add: a note put on one of them */
function byHand(m, s, t, p, edit, on, add) {
  const by = new Map();
  for (const { c, at } of under(m, s, t, p)) by.set(c, [...by.get(c) || [], ...at.filter(q => on(q[1]))]);
  for (const [c, steps] of by) {
    // (a hand sees a note as it is cut at the end of its clip; the rest of it is as it was)
    const told = q => { const z = c.stop != null && q.x + q.q.l > c.stop ? { ...q.q, l: c.stop - q.x } : q.q, e = edit(z); return !e ? null : e === z ? q.q : { ...q.q, n: e.n, v: e.v }; };
    const here = new Set(steps.map(q => q[0])), all = events(s, t, c), changed = h => here.has(h.x) && told(h) !== h.q, want = new Map(), pat = O.clone(c.pat);
    const put = (x, q) => want.set(x, [...want.get(x) || [], q]);
    for (const h of all) { const q = here.has(h.x) ? told(h) : h.q; if (q) put(h.x, q); }
    const ids = new Set(all.filter(changed).map(h => h.id)), gone = [];
    for (const id of ids) {
      if (id.startsWith('hand') || id === 'life' || !all.filter(h => h.id === id).every(changed)) continue;
      const [k, v, j] = id.startsWith('n') ? [] : id.split('/').map(Number), list = v == null ? pat.notes : pat.subs[k].vars[v].notes, i = v == null ? +id.slice(1) : j, h = all.find(q => q.id === id), q = told(h);
      if (!q) gone.push([list, list[i]]);
      else for (const f of ['n', 'v', 'l']) if (q[f] !== h.q[f]) list[i][f] += q[f] - h.q[f];
    }
    for (const [list, q] of gone) list.splice(list.indexOf(q), 1);
    if (add) {
      const each = s.tracks[t].mode === 3 && pat.padSteps?.[add.n] || pat.len, home = x => { const q = { ...add, s: mod(x, each) }, k = (pat.subs || []).findIndex(u => q.s >= u.s && q.s < u.s + u.len && q.n >= u.lo && q.n <= u.hi), v = k < 0 ? 0 : variant(pat.subs[k], Math.floor(x / pat.len)); return k < 0 || v === (pat.subs[k].sel || 0) ? 'n' : k + '/' + v; };
      for (const x of here) {
        put(x, add);
        const same = Array.from({ length: c.to - c.from }, (_, i) => c.at + i).filter(y => mod(y - x, each) === 0 && home(y) === home(x) && !c.hand?.[y]);
        if (c.hand?.[x] || !same.every(y => here.has(y)) || same[0] !== x) continue;
        const [k, v] = home(x).split('/').map(Number), u = pat.subs?.[k];
        if (home(x) === 'n') pat.notes.push({ ...add, s: mod(x, each) }); else u.vars[v].notes.push({ ...add, s: mod(x, each) - u.s, n: add.n - u.lo });
      }
    }
    // (where the music does not say what is heard now, the step is written for itself)
    const next = { ...c, pat, hand: undefined }, hand = Object.fromEntries(Object.entries(c.hand || {}).filter(([x]) => +x < c.at || +x >= c.at + c.to - c.from)), now = new Map();
    for (const h of events(s, t, next)) now.set(h.x, [...now.get(h.x) || [], h.q]);
    for (let x = c.at; x < c.at + c.to - c.from; ++x) if (JSON.stringify((now.get(x) || []).map(full).sort()) !== JSON.stringify((want.get(x) || []).map(full).sort())) hand[x] = want.get(x) || [];
    swap(m, t, c, { ...next, hand });
  }
}
/** a value of a lane changed. to(value) is what it is after it */
function drawn(m, s, t, p, l, to, on) {
  const by = new Map(), key = laneName(l);
  for (const { c, at } of under(m, s, t, p)) by.set(c, [...by.get(c) || [], ...at.filter(q => on(q[1]))]);
  for (const [c, steps] of by) {
    const all = Array.from({ length: c.to - c.from }, (_, i) => c.at + i), was = x => c.drawn?.[x]?.[key] ?? (lane ? laneValue(lane, c.pat.len, x) : -1), pat = O.clone(c.pat);
    let lane = (pat.lanes || []).find(q => laneName(q) === key);
    const want = new Map(all.map(x => [x, was(x)]));
    for (const [x] of steps) want.set(x, to(want.get(x)));
    if (all.every(x => want.get(x) === was(x))) continue;
    if (!lane) (pat.lanes ||= []).push(lane = { ...O.clone(l), play: 'LOOP', vals: Array(pat.len).fill(-1), steps: 0 });
    const n = lane.steps || pat.len, place = x => { const turn = Math.floor(x / n); return lane.play === 'ONCE' && turn > 0 ? null : lane.play === 'PINGPONG' && mod(turn, 2) ? n - 1 - mod(x, n) : mod(x, n); }, vals = lane.vals.slice();
    for (const x of all) { const i = place(x), same = i == null || c.drawn?.[x]?.[key] != null ? [] : all.filter(y => place(y) === i && c.drawn?.[y]?.[key] == null); if (same.length && same.every(y => want.get(y) === want.get(x))) vals[i] = want.get(x); }
    lane.vals = vals;
    const next = Object.fromEntries(Object.entries(c.drawn || {}).map(([x, o]) => [x, { ...o }]));
    for (const x of all) { if (next[x]) delete next[x][key]; if (laneValue(lane, pat.len, x) !== want.get(x)) (next[x] ||= {})[key] = want.get(x); }
    swap(m, t, c, { ...c, pat, drawn: next });
  }
}
const HAND = {
  // (a pattern that is not written for clips is all of the music: the clips that play it have it as it is now)
  notes(m, { t, p, i, add, ...set }) {
    const s = M.song, pat = s.tracks[t].patterns[p], one = pat.notes[i], edit = q => (i == null || q.n === one.n && full(q) === full(one) ? set.gone ? null : { ...q, ...set.up ? { n: q.n + set.up } : {}, ...set.v ? { v: set.v } : {} } : q);
    const l = pat.notes.flatMap((q, j) => (i != null && j !== i ? [q] : set.gone ? [] : [{ ...q, ...set.up ? { n: q.n + set.up } : {}, ...set.v ? { v: set.v } : {} }])).concat(add ? [M.note(add)] : []);
    if (pat.spans) byHand(m, s, t, p, add ? q => q : edit, x => (add ? x === add.s : i == null || x === one.s), add && M.note(add));
    return () => { Doc.dispatch([O.set(['tracks', t, 'patterns', p, 'notes'], l)], { label: 'NOTES' }); if (!pat.spans) again(m, t, p); };
  },
  lane(m, { t, p, j, at, v, gone }) {
    const s = M.song, pat = s.tracks[t].patterns[p], l = pat.lanes[j], T = ['tracks', t, 'patterns', p, 'lanes'];
    if (pat.spans) drawn(m, s, t, p, l, gone ? () => -1 : () => v, x => gone || x === at);
    return () => { Doc.dispatch([gone ? O.set(T, pat.lanes.filter(q => q !== l)) : O.set([...T, j, 'vals'], l.vals.map((q, i) => (i === at ? v : q)))], { label: 'LANE' }); if (!pat.spans) again(m, t, p); };
  },
  /** MAKE THIS ONE DIFFERENT: from here on it is nobody else's */
  own(m, { t, k }) {
    const s = M.song, p = patAt(s, t, k), mine = under(m, s, t, p).filter(q => q.k === k).map(q => q.c);
    // (its pattern has another place in the list, and the dice go by that)
    for (const c of mine) swap(m, t, c, { ...c, own: 'own ' + ++owners, ...s.tracks[t].patterns[p].spans ? {} : { die: { ...c.die, p: s.tracks[t].patterns.length } } });
    return () => { Doc.dispatch(w.S88Edits.copyCell(s, k, t), { label: 'OWN' }); };
  },
};
let owners = 0;
function again(m, t, p) { const s = M.song, z = parts(s, t).filter(q => q.p === p); m.tracks[t].clips = m.tracks[t].clips.map(c => (z.some(q => q.from >= c.from && q.to <= c.to) ? { ...c, pat: O.clone(s.tracks[t].patterns[p]), hand: undefined, drawn: undefined } : c)); }
/** an edit by hand that suits the song as it is */
// (a note that is written or moved cuts one it lies on at its own pitch, a rule of the document that tests/commands/note-overlap.js
// is about: here only notes that lie on none are changed so)
const lies = (a, b) => a !== b && a.n === b.n && a.s < b.s + b.l && b.s < a.s + a.l;
function handed(r, m) {
  const s = M.song, int = n => Math.floor(r() * n), some = q => r() < q, t = int(3), k = int(s.sections.length), p = patAt(s, t, k), pat = s.tracks[t].patterns[p];
  if (!pat) return null;
  const mine = under(m, s, t, p), whole = mine.every(({ c }) => parts(s, t).some(z => z.k === mine.find(q => q.c === c).k && z.from <= c.from && z.to >= c.to));
  // (a clip in two parts, one of them made its own: whose is it?)
  // (a LIFE SUB counts the times its own pattern played: a new pattern starts from its first picture)
  if (some(0.2)) return whole && (pat.spans || !(pat.subs || []).some(u => u.type === 'LIFE')) ? ['own', { t, k }] : null;
  if (some(0.3) && pat.lanes?.length) { const j = int(pat.lanes.length), at = int(pat.lanes[j].vals.length); return some(0.3) ? ['lane', { t, p, j, gone: true }] : !pat.spans || mine.some(q => q.at.some(z => z[1] === at)) ? ['lane', { t, p, j, at, v: int(128) }] : null; }
  if (!pat.notes.length) return null;
  const drum = s.tracks[t].mode === 3, i = int(pat.notes.length), q = pat.notes[i], mute = mine.some(({ c }) => c.mute.some(z => z[1]));
  // (notes that leave a SUB whose variants or LINKS they are of: what it does where it is not heard yet is the program's to say)
  const leaves = pat.spans && mine.some(({ c }) => (c.pat.subs || []).some(u => (u.vars.length > 1 || u.type === 'LINKS') && u.hi < 83));
  if (!drum && some(0.3)) return !leaves && pat.notes.every(z => z.n < 100 && !pat.notes.some(y => lies(y, z))) ? ['notes', { t, p, up: 12 }] : null;
  if (mute || pat.notes.some((z, j) => j !== i && z.s === q.s && full(z) === full(q))) return null;
  if (some(0.6)) return ['notes', { t, p, i, v: 1 + int(126) }];
  if (mine.some(({ c }) => c.pat.notes.concat(...(c.pat.subs || []).flatMap(u => u.vars.map(v => v.notes))).some(z => (z.p ?? 100) < 100 || z.group || z.lines?.length))) return null; // (the dice go by a note's place in the list)
  if (some(0.5)) return ['notes', { t, p, i, gone: true }];
  const s0 = int(pat.len), n = drum ? int(4) : 72 + int(12);
  return pat.notes.some(z => z.s === s0 && z.n === n || !drum && lies(z, { s: s0, n, l: 1 })) || pat.spans && !mine.some(z => z.at.some(y => y[1] === s0)) ? null : ['notes', { t, p, add: { s: s0, n, l: 1, v: 99 } }];
}

// ======================================================================= songs
const LONG = { 9001: 32, 9002: 16, 9003: 44 }; // (how long the recordings are, in sixteenths at the song's tempo)
const FIRST = O.clone(M.song);
function song(r) {
  const s = O.clone(FIRST), int = n => Math.floor(r() * n), any = l => l[int(l.length)], some = p => r() < p;
  const mangle = { type: 'EUCLID', on: 1, p: {} };
  s.bpm = 120; s.seed = int(1e6);
  s.meter = any([null, null, { num: 3, den: 4 }, { num: 7, den: 8, groups: [2, 2, 3] }]);
  const div = any([0, 1, 1, 2, 3, 4]), kinds = [0, 0, 3, 4], tracks = [], dicey = some(0.6);
  kinds.forEach((mode, t) => {
    const tr = O.clone(FIRST.tracks.find(q => (mode === 3) === (q.mode === 3)) || FIRST.tracks[0]), drum = mode === 3, chain = some(0.1) && M.MANGLES ? [mangle] : [];
    Object.assign(tr, { mode, div: t < 2 ? div : any([0, 1, 2, 3, 4]), clips: [], patterns: [], cur: 0 });
    if (some(0.1)) tr.clock = 'FREE'; else delete tr.clock;
    const spb = STEPS[tr.div], key = () => (drum ? int(4) : 48 + int(12));
    // (no two on the same step and key: of such a pair nobody could say which was changed)
    const apart = l => l.filter((q, i) => l.findIndex(z => z.s === q.s && z.n === q.n) === i);
    const notes = (len, lo, hi) => apart(Array.from({ length: 1 + int(5) }, () => ({ s: int(len), n: lo + int(hi - lo + 1), l: any([1, 1, 2, 5, 9, 0.5]), v: 60 + int(60), p: dicey && some(0.2) ? any([30, 50, 80]) : 100, ...some(0.15) ? { c: 1 + int(5) } : {}, ...some(0.1) ? { r: 2 + int(3) } : {}, ...some(0.15) ? { o: int(80) - 40 } : {} })));
    const linked = l => l.map((q, i) => ({ ...q, id: i + 1, ...some(0.5) ? { group: 1 + int(2), place: int(4) } : {}, ...some(0.3) ? { lines: [{ from: 1 + int(l.length), when: any(['PLAYS', 'RESTS']), then: any(['PLAY', 'STOP']) }] } : {} }));
    for (let p = 0, n = 2 + int(3); p < n; ++p) {
      const len = any([spb, spb, 2 * spb, Math.max(3, spb / 2), 3 + int(spb)]), pat = { ...M.pattern('P' + p, len, []), notes: [] };
      for (let i = int(8); i >= 0; --i) pat.notes.push({ ...notes(len, 0, 0)[0], n: key() });
      pat.notes = apart(pat.notes);
      if (some(0.4)) {
        const u = { s: 0, len: Math.max(1, len >> int(2)), lo: drum ? 0 : 48, hi: drum ? 3 : 59, sel: 0, vars: [{ rep: 1 + int(2), notes: [] }] }, links = dicey && some(0.4);
        if (some(0.2)) { u.type = 'LIFE'; u.life = w.S88SubLife.change({}, { rule: 'B3/S23', cells: w.S88SubLife.cellsFrom(s, drum, u, pat.notes, false) }); pat.notes = pat.notes.filter(q => q.s >= u.s + u.len); }
        else for (let i = int(4) || !links; i > 0; --i) u.vars.push({ rep: 1 + int(2), notes: (links ? linked : x => x)(notes(u.len, 0, u.hi - u.lo)) });
        if (links && u.type !== 'LIFE') { u.type = 'LINKS'; pat.notes = linked(pat.notes); for (const v of u.vars) v.groups = [0, 1].map(() => ({ how: any(['RANDOM', 'IN TURN', 'SHUFFLE']), n: 1 + int(2) })); }
        if (u.type !== 'LIFE' || u.life) pat.subs = [u];
      }
      if (drum && some(0.3)) pat.padSteps = [0, 0, 0, 0].map(() => (some(0.4) ? 3 + int(len) : 0));
      const row = dst => ({ dst, vals: Array.from({ length: some(0.7) ? len : 3 + int(8) }, () => int(129) - 1), play: any(['LOOP', 'LOOP', 'PINGPONG', 'ONCE']), on: some(0.1) ? 0 : 1, ...some(0.3) ? { shape: any(['GLIDE', 'CURVE']), intensity: any([20, 50, 80]) } : {} });
      pat.lanes = [...some(0.3) ? [row('CUTOFF')] : [], ...some(0.1) ? [row('SEND A')] : []];
      for (const l of pat.lanes) if (l.vals.length !== len) l.steps = l.vals.length;
      pat.mangles = chain;
      tr.patterns.push(pat);
    }
    if (mode === 4) tr.clips = Array.from({ length: 1 + int(3) }, () => ({ media: 9001 + int(3), at: 4 * int(16) })).sort((a, b) => a.at - b.at);
    tracks.push(tr);
  });
  s.tracks = tracks;
  s.scenes = Array.from({ length: 2 + int(3) }, (_, i) => ({ id: 's' + (i + 1), name: 'S' + i, color: 't' + i, pats: tracks.map(tr => (tr.mode === 4 ? -1 : some(0.2) ? -1 : int(tr.patterns.length))), prog: s.progs[0].id, ...some(0.25) ? { padMute: [0, 0, 1 + int(15)] } : {} }));
  s.sections = Array.from({ length: 2 + int(5) }, () => ({ scene: any(s.scenes).id, bars: any([1, 2, 3, 4, 4, 5, 8]), ...some(0.2) ? { repeat: 2 + int(2) } : {} }));
  if (some(0.15)) s.sections[int(s.sections.length)].bars = 36;
  for (const x of s.sections) {
    if (some(0.1)) x.pc = [-1, 0];
    if (some(0.2)) x.transition = { mode: 'STUTTER', length: any(['1/4 BAR', '1 BAR', '2 BARS']), mix: 100, seed: 1, ...some(0.6) ? { beat: int(barsOf(x) * 4) } : {}, ...some(0.2) ? { beats: 1 + int(4) } : {} };
  }
  s.curScene = 0;
  while (songBars(s) < 20) s.sections.push({ scene: s.scenes[0].id, bars: 4 }); // (the recordings end by there)
  return s;
}

// ======================================================================= what is run, and what must hold
/** a command that suits the song as it is */
function chosen(r, m, bars) {
  const int = n => Math.floor(r() * n), some = p => r() < p, t = int(m.tracks.length), tr = m.tracks[t];
  if (HANDS && some(0.25)) { const q = handed(r, m); return q && ['hand.' + q[0], q[1]]; }
  if (tr.audio && SONGS) return null; // (their recordings are not here)
  if (tr.audio) {
    const k = int(tr.audio.length), at = 2 * int(some(0.2) ? bars * 16 : bars * 8);
    if (!tr.audio.length || some(0.2)) return ['clip.add', { t, clip: { media: 9001 + int(3), at } }];
    return some(0.6) ? ['clip.move', { t, k, at }] : some(0.5) ? ['clip.dup', { t, k }] : ['clip.remove', { t, k }];
  }
  if (!tr.clips.length) return m.kept ? ['cell.paste', { t, at: int(bars) }] : null;
  const c = tr.clips[int(tr.clips.length)], x = tr.spb, at = c.from / x, near = v => Math.max(0, some(0.6) ? Math.round(v) : some(0.5) ? Math.round(v * 4) / 4 : Math.round(v * x) / x);
  const kind = int(12);
  if (kind < 4) return ['cell.move', { t, at, to: some(0.03) ? 300 + int(20) : near(r() * (bars + 3)), ...some(0.25) ? { toT: int(2) } : {}, ...some(0.3) ? { copy: true } : {} }];
  if (kind < 7) return ['cell.trim', { t, at, ...some(0.5) ? { from: near(at + (r() - 0.3) * (c.to - c.from) / x) } : { to: near(c.to / x + (r() - 0.5) * 6) } }];
  if (kind < 9) return ['cell.split', { t, at: near(at + r() * (c.to - c.from) / x) }];
  if (kind === 9) return some(0.5) ? ['cell.repeat', { t, at }] : ['cell.clear', { t, at }];
  return m.kept && some(0.6) ? ['cell.paste', { t: int(m.tracks.length - 1), at: near(r() * (bars + 2)) }] : ['cell.copy', { t, at }];
}
class Fault extends Error { constructor(kind, text) { super(kind + '\n' + text); this.kind = kind; } }
/** two lists say the same, each thing as many times */
const differ = (kind, now, want) => {
  const left = new Map();
  for (const x of want) left.set(x, (left.get(x) || 0) + 1);
  const a = now.filter(x => { const n = left.get(x) || 0; left.set(x, n - 1); return n < 1; }), b = [...left].flatMap(([x, n]) => Array(Math.max(0, n)).fill(x));
  if (a.length || b.length) throw new Fault(kind, '  only in the song: ' + a.slice(0, 6).join('  ') + '\n  missing from it:  ' + b.slice(0, 6).join('  '));
};
/** the song says what the list says */
function agree(m, id) {
  const s = M.song, bars = songBars(s);
  m.tracks.forEach((x, t) => {
    if (x.audio) {
      differ(id + ': a recording is elsewhere', s.tracks[t].clips.map(c => '' + c.at), x.audio.map(c => '' + c.at));
      if (x.audio.some(c => c.at + c.long > bars * 16 + 1)) throw new Fault(id + ': a recording lies past the end of the song', '  ' + bars + ' bars');
      return;
    }
    const now = parts(s, t);
    differ(id + ': other notes', heard(s, t, now), heard(s, t, x.clips));
    differ(id + ': other lanes', moved(now), moved(x.clips));
    const stem = q => q.replace(/( \d+)+$/, '');
    differ(id + ': other clips', K.clips(s, t).map(c => c.from + '-' + c.to + ' ' + stem(c.list[0].name)), x.clips.map(c => c.from + '-' + c.to + ' ' + stem(c.name)));
    // one pattern for two that were made different from each other would change both
    const whose = new Map();
    for (const z of now) { const own = x.clips.filter(c => c.from < z.to && c.to > z.from).map(c => c.own).join(', '), had = whose.get(z.p) ?? own; whose.set(z.p, had); if (had !== own) throw new Fault(id + ': a clip that was made different is one with another again', '  pattern ' + z.p + ': ' + had + ' and ' + own); }
  });
  differ(id + ': other transitions or sounds', signs(s), m.signs);
  const spare = s.scenes.filter(x => x.made && !s.sections.some(q => q.scene === x.id));
  if (spare.length) throw new Fault(id + ': a scene is left over', '  ' + spare.map(x => x.name).join(', '));
  const errs = [...Z.validate(s)];
  if (errs.length) throw new Fault(id + ': not in the schema', '  ' + errs.slice(0, 3).join('\n  '));
}
const alone = (l, c, a, b) => l.every(x => x === c || x.to <= a || x.from >= b);
/** the command that takes one back exactly, if there is one: the clip lay on nothing where it went */
function back([id, a], m, after) {
  if (id === 'clip.move') { const from = m.tracks[a.t].audio[a.k].at, k = after.tracks[a.t].audio.findIndex(x => x.at === a.at); return m.tracks[a.t].audio.filter(x => x.at === from || x.at === a.at).length > 1 ? null : [id, { t: a.t, k, at: from }]; }
  const tr = m.tracks[a.t], c = tr?.clips.length ? m.pick(a.t, a.at) : null;
  if (!c || id.startsWith('hand.')) return null;
  const x = tr.spb, from = c.from / x, to = c.to / x;
  if (id === 'cell.move' && !a.copy) { const toT = a.toT ?? a.t, go = Math.round(a.to * x), put = [go, go + c.to - c.from]; return alone(m.tracks[toT].clips, c, ...put) ? [id, { t: toT, at: a.to, to: from, toT: a.t }] : null; }
  if (id === 'cell.trim') { const n = [Math.round((a.from ?? from) * x), Math.round((a.to ?? to) * x)]; return alone(tr.clips, c, ...n) ? [id, { t: a.t, at: Math.max(n[0], c.from) / x, ...a.from != null ? { from } : { to } }] : null; }
  return null;
}
const line = ([id, a]) => id + ' ' + Object.entries(a).map(([k, v]) => k + '=' + (typeof v === 'object' ? JSON.stringify(v) : v)).join(' ');
let ran = 0, slowest = 0;
/** @type {string[]} */ const said = [];
w.S88Host.use({ say: t => said.push(String(t)) });
/** one command: the song and the list after it agree; undone, the song is what it was; done again, as before */
function doing(cmd, m) {
  const [id, a] = cmd, was = O.clone(M.song), next = copyOf(m), hand = id.startsWith('hand.') && HAND[id.slice(5)](next, a), why = !hand && PLAIN[id](next, a);
  ran++;
  H.errors.length = 0;
  const steps = JSON.stringify(was);
  if (a.t != null && id.startsWith('clip.')) C.exec('track.select', { t: a.t });
  const can = hand || C.when(id, a); // (C.can keeps its answer for a frame)
  said.length = 0;
  if (why) { if (can && id !== 'cell.move') C.exec(id, a); if (JSON.stringify(M.song) !== steps) throw new Fault(id + ': done, though it cannot be (' + why + ')', ''); return m; }
  if (!can) throw new Fault(id + ': refused, "' + String(C.whyNot(id, a)).replace(/\d+/g, 'N') + '"', '');
  const t0 = process.hrtime.bigint();
  if (hand) hand(); else C.exec(id, a);
  slowest = Math.max(slowest, Number(process.hrtime.bigint() - t0) / 1e6);
  if (Doc.errors.length) { const e = Doc.errors.splice(0); throw new Fault(id + ': the song would not take it', '  ' + e[0].slice(0, 400)); }
  if (said.some(x => x.startsWith('The transition of this part is in the way')) && O.equal(O.clone(M.song), was)) return m; // (it is: chords that come round nowhere else leave no other place for the cut)
  if (said.length && O.equal(O.clone(M.song), was)) throw new Fault(id + ': refused, "' + said[0].replace(/\d+/g, 'N') + '"', '');
  landed(next, M.song);
  agree(next, id);
  const after = O.clone(M.song);
  if (!O.equal(after, was)) {
    C.exec('edit.undo');
    if (!O.equal(O.clone(M.song), was)) throw new Fault(id + ': one undo is not enough', '');
    C.exec('edit.redo');
    if (!O.equal(O.clone(M.song), after)) throw new Fault(id + ': redo makes another song', '');
  }
  return next;
}
/** a song and its commands: those given, or `count` by chance. Throws a Fault, with what was run up to there */
function run(seed, given, count = 12) {
  const r = dice(seed), s = SONGS ? O.clone(SONGS[seed - 1].song) : song(r), list = [];
  M.takes = Object.entries(LONG).map(([id, long]) => ({ id: +id, kind: 'AUDIO', name: 'TAKE', rate: 48000, frames: long * 6000 }));
  A.clipKept = null;
  if (!Doc.load(s)) throw new Error('the song of seed ' + seed + ' is not a song: ' + Z.validate(s).slice(0, 3));
  Doc.errors.length = 0;
  const first = O.clone(M.song);
  let m = listed(M.song);
  try {
    // the songs are as they are said to be before anything is done
    agree(m, 'the song');
    for (let i = 0; i < (given ? given.length : count); ++i) {
      const cmd = given ? given[i] : chosen(r, m, songBars(M.song));
      if (!cmd) continue;
      list.push(cmd);
      const before = m, whole = O.clone(M.song), start = O.equal(whole, first);
      m = doing(cmd, m);
      // there and back
      const home = m !== before && back(cmd, before, m);
      if (home) {
        const after = O.clone(M.song);
        doing(home, m);
        if (start && !O.equal(O.clone(M.song), first)) throw new Fault(cmd[0] + ': there and back is another song', '  ' + O.diff(first, M.song).slice(0, 4).map(op => JSON.stringify(op).slice(0, 300)).join('\n  '));
        const grew = JSON.stringify(M.song).length / JSON.stringify(whole).length;
        if (grew > 2) throw new Fault(cmd[0] + ': there and back is a bigger song', '  ' + grew.toFixed(2) + ' times');
        if (!O.equal(O.clone(M.song), O.clone(after))) C.exec('edit.undo');
      }
    }
    // the patterns somebody wrote are as they were
    if (!list.some(q => q[0].startsWith('hand.'))) first.tracks.forEach((tr, t) => tr.patterns.forEach((p, i) => { if (!O.equal(p, without(M.song.tracks[t].patterns[i]))) throw new Fault('a pattern was changed', '  track ' + t + ' pattern ' + i); }));
  } catch (e) { if (!e.kind) e = new Fault('it threw: ' + e.message, String(e.stack).split('\n').slice(1, 5).join('\n')); e.list = list; throw e; }
  return list;
}
// (id: a number a pattern has while a clip that was cut from it says so)
const without = p => { const { id, ...q } = O.clone(p || {}); return q; };
const attempt = (seed, given, count) => { try { run(seed, given, count); return null; } catch (e) { return e; } };
/** fewer commands that fail in the same way */
function shrunk(seed, e) {
  let { list } = e, last = e;
  for (let again = true; again;) { again = false; for (let i = list.length - 1; i >= 0; --i) { const less = list.filter((_, j) => j !== i), q = attempt(seed, less); if (q && q.kind === last.kind) { list = q.list; last = q; again = true; } } }
  return last;
}

const args = process.argv.slice(2);
const folder = new URL('../ui/songs/', import.meta.url);
const SONGS = args.includes('--songs') ? readdirSync(folder).filter(f => f.endsWith('.json')).map(f => ({ f, q: JSON.parse(readFileSync(new URL(f, folder), 'utf8')) })).map(({ f, q }) => ({ f, song: q.song || q })).filter(x => x.song.tracks) : null;
const count = args.includes('--count'), HANDS = !args.includes('--no-hands'), [one, many] = args.filter(x => /^\d+$/.test(x)).map(Number);
const from = one ?? 1, all = many ?? (one != null ? 1 : SONGS ? SONGS.length : 45), kinds = new Map(), began = process.hrtime.bigint();
let fell = 0;
for (let seed = from; seed < from + all; ++seed) {
  const e = attempt(seed);
  if (!e) continue;
  if (!count) {
    const q = shrunk(seed, e);
    console.log('seed ' + seed + (SONGS ? ' ' + SONGS[seed - 1].f : '') + ': ' + q.message + '\n' + q.list.map(x => '    ' + line(x)).join('\n'));
    console.log('again:  node tests/cells-fuzz.test.mjs ' + (SONGS ? '--songs ' : '') + seed);
    process.exit(1);
  }
  fell++;
  const k = kinds.get(e.kind) || kinds.set(e.kind, { n: 0, seed }).get(e.kind); k.n++;
}
for (const [k, v] of [...kinds].sort((a, b) => b[1].n - a[1].n)) console.log(String(v.n).padStart(4) + '  ' + k + '  (seed ' + v.seed + ')');
console.log((fell ? fell + ' of ' + all + ' songs failed' : 'ok   ' + all + ' songs') + ', ' + ran + ' commands (' + slowest.toFixed(0) + ' ms the slowest), ' + (Number(process.hrtime.bigint() - began) / 1e9).toFixed(1) + ' s');
process.exit(fell ? 1 : 0);
