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
const H = createRequire(import.meta.url)('./headless.js').boot(), w = globalThis.window;
await H.ready;
const { S88Cells: K, S88Ops: O, S88: M, S88C: C, S88Schema: Z, S88Doc: Doc, S88SubTypes: TYPES, S88App: A } = w;
const mod = (a, n) => ((a % n) + n) % n, sum = l => l.reduce((a, b) => a + b, 0);
const STEPS = [8, 16, 32, 12, 24]; // (the steps of a bar for each division)
/** numbers by chance, the same for the same seed */
const dice = seed => { let x = (seed * 2654435761) >>> 0 || 1; const r = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; for (let i = 0; i < 8; ++i) r(); return r; };

// ======================================================================= how the engine plays a pattern (Mangles.cpp, Sequencer.cpp)
/** the notes of a pattern on its nth time round. plays: the times it went round before this part, which only LIFE counts */
function round(s, t, pat, n, plays) {
  const subs = pat.subs || [], drum = s.tracks[t].mode === 3, inside = (u, q) => q.s >= u.s && q.s < u.s + u.len && q.n >= u.lo && q.n <= u.hi;
  const out = pat.notes.filter(q => !subs.some(u => inside(u, q)));
  for (const u of subs) {
    if (u.type === 'LIFE') { out.push(...TYPES.of(u).notes(s, drum, u, plays + n)); continue; }
    const chain = u.vars.flatMap((v, i) => Array(v.rep).fill(i)), v = chain[mod(n, chain.length)];
    out.push(...v === (u.sel || 0) ? pat.notes.filter(q => inside(u, q)) : u.vars[v].notes.map(q => ({ ...q, s: q.s + u.s, n: q.n + u.lo })));
  }
  return out;
}
/** a pattern going round for ever: the notes on its steps a to b, as [step, key, length, the rest] */
function tape(s, t, pat, a, b, plays = 0) {
  const out = [], own = s.tracks[t].mode === 3 && pat.padSteps || [];
  for (let n = Math.floor(a / pat.len); n * pat.len < b; ++n) for (const q of round(s, t, pat, n, plays)) for (let x = n * pat.len; x < (n + 1) * pat.len; ++x) {
    const long = own[q.n] || pat.len;
    if (x < a || x >= b || mod(x, long) !== q.s) continue;
    if (q.c >= 1 && q.c <= 3 && mod(Math.floor(x / long), q.c + 1)) continue;
    out.push([x, q.n, q.l, q.v, q.p ?? 100, q.c > 3 ? q.c : 0]);
  }
  return out;
}
/** the lanes that move something on a step of it */
function lanesAt(pat, x) {
  const out = {};
  for (const l of pat.lanes || []) {
    const n = l.vals.length, turn = Math.floor(x / n), i = mod(x, n);
    const v = l.play === 'ONCE' && turn > 0 ? l.vals.findLast(q => q >= 0) ?? -1 : l.play === 'PINGPONG' && mod(turn, 2) ? l.vals[n - 1 - i] : l.vals[i];
    if (v >= 0) out[l.dst] = v;
  }
  return out;
}
const barsOf = x => x.bars * (x.repeat || 1), songBars = s => sum(s.sections.map(barsOf));
const patAt = (s, t, k) => s.scenes.find(q => q.id === s.sections[k].scene).pats[t] ?? -1;
/** what each part of a song has a track play, and how it is put on the line of time: every pattern as if it were a clip */
function parts(s, t) {
  const tr = s.tracks[t], spb = STEPS[tr.div ?? 1], times = {}, out = [];
  let from = 0;
  s.sections.forEach((x, k) => {
    const to = from + barsOf(x) * spb, p = patAt(s, t, k), pat = tr.patterns[p];
    if (pat) { const free = tr.clock === 'FREE'; out.push({ from, to, pat, at: free ? from : 0, plays: free ? 0 : times[p] || 0 }); times[p] = (times[p] || 0) + Math.ceil((to - from) / pat.len); }
    from = to;
  });
  return out;
}
const hear = (s, t, c) => tape(s, t, c.pat, c.at, c.at + c.to - c.from, c.plays).map(([x, n, l, ...more]) => [x - c.at + c.from, n, +(c.stop != null && x + l > c.stop ? c.stop - x : l).toFixed(4), ...more].join(':'));
/** all that is heard of a track, and what its lanes do */
const heard = (s, t, clips) => clips.flatMap(c => hear(s, t, c)).sort();
const moved = clips => clips.flatMap(c => Array.from({ length: c.to - c.from }, (_, i) => [c.from + i, JSON.stringify(Object.entries(lanesAt(c.pat, c.at + i)).sort())]).filter(x => x[1] !== '[]').map(x => x.join(' '))).sort();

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
/** what each command does to the list. A word: why it cannot. undefined: it can */
const PLAIN = {
  'cell.move'(m, { t, at, to, toT = t, copy }) {
    const c = m.pick(t, at), a = m.tracks[t], b = m.tracks[toT];
    if (!c) return 'no clip';
    if (toT !== t && (a.drum !== b.drum || a.spb !== b.spb)) return 'another kind of track';
    const from = Math.round(to * a.spb), put = { ...c, from, to: from + c.to - c.from };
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
    const from = Math.round(at * tr.spb), { drum, spb, ...c } = q, put = { ...c, from, to: from + c.to - c.from };
    tr.clips = order([...cover(tr.clips, put.from, put.to), put]);
  },
  // recordings, in sixteenths. (They may lie over each other)
  'clip.move'(m, { t, k, at }) { const l = m.tracks[t].audio; l[k] = { at, long: l[k].long }; l.sort((a, b) => a.at - b.at); },
  'clip.dup'(m, { t, k }) { const l = m.tracks[t].audio; l.push({ at: l[k].at + l[k].long, long: l[k].long }); l.sort((a, b) => a.at - b.at); },
  'clip.add'(m, { t, clip }) { const l = m.tracks[t].audio; l.push({ at: clip.at, long: LONG }); l.sort((a, b) => a.at - b.at); },
  'clip.remove'(m, { t, k }) { m.tracks[t].audio.splice(k, 1); },
};
/** the list as a song has it */
function listed(s) {
  const m = { kept: null, tracks: s.tracks.map((tr, t) => ({ drum: tr.mode === 3, spb: STEPS[tr.div ?? 1], clips: tr.mode === 4 ? [] : parts(s, t), audio: tr.mode === 4 ? tr.clips.map(c => ({ at: c.at, long: LONG })) : null })) };
  m.pick = (t, bar) => m.tracks[t].clips.find(c => bar * m.tracks[t].spb + 1e-6 >= c.from && bar * m.tracks[t].spb + 1e-6 < c.to);
  return m;
}
const copyOf = m => { const n = { ...m, tracks: m.tracks.map(x => ({ ...x, clips: x.clips.slice(), audio: x.audio && x.audio.slice() })) }; n.pick = (t, bar) => n.tracks[t].clips.find(c => bar * n.tracks[t].spb + 1e-6 >= c.from && bar * n.tracks[t].spb + 1e-6 < c.to); return n; };

// ======================================================================= songs
const LONG = 32; // (every recording is two bars long, at the song's tempo)
const FIRST = O.clone(M.song);
function song(r) {
  const s = O.clone(FIRST), int = n => Math.floor(r() * n), any = l => l[int(l.length)], some = p => r() < p;
  const mangle = { type: 'EUCLID', on: 1, p: {} };
  s.bpm = 120;
  s.meter = any([null, null, { num: 3, den: 4 }, { num: 7, den: 8, groups: [2, 2, 3] }]);
  const div = any([0, 1, 1, 2, 3, 4]), kinds = [0, 0, 3, 4], tracks = [];
  kinds.forEach((mode, t) => {
    const tr = O.clone(FIRST.tracks.find(q => (mode === 3) === (q.mode === 3)) || FIRST.tracks[0]), drum = mode === 3, chain = some(0.1) && M.MANGLES ? [mangle] : [];
    Object.assign(tr, { mode, div: t < 2 ? div : any([0, 1, 2, 3, 4]), clips: [], patterns: [], cur: 0 });
    if (some(0.1)) tr.clock = 'FREE'; else delete tr.clock;
    const spb = STEPS[tr.div], key = () => (drum ? int(4) : 48 + int(12));
    const notes = (len, lo, hi) => Array.from({ length: 1 + int(5) }, () => ({ s: int(len), n: lo + int(hi - lo + 1), l: any([1, 1, 2, 5, 9, 0.5]), v: 60 + int(60), p: some(0.1) ? 50 : 100, ...some(0.15) ? { c: 1 + int(5) } : {} }));
    for (let p = 0, n = 2 + int(3); p < n; ++p) {
      const len = any([spb, spb, 2 * spb, Math.max(3, spb / 2), 3 + int(spb)]), pat = { ...M.pattern('P' + p, len, []), notes: [] };
      for (let i = int(8); i >= 0; --i) pat.notes.push({ ...notes(len, 0, 0)[0], n: key() });
      if (some(0.4)) {
        const u = { s: 0, len: Math.max(1, len >> int(2)), lo: drum ? 0 : 48, hi: drum ? 3 : 59, sel: 0, vars: [{ rep: 1 + int(2), notes: [] }] };
        if (some(0.2)) { u.type = 'LIFE'; u.life = w.S88SubLife.change({}, { rule: 'B3/S23', cells: w.S88SubLife.cellsFrom(s, drum, u, pat.notes, false) }); pat.notes = pat.notes.filter(q => q.s >= u.s + u.len); }
        else for (let i = 1 + int(3); i > 0; --i) u.vars.push({ rep: 1 + int(2), notes: notes(u.len, 0, u.hi - u.lo) });
        if (u.type !== 'LIFE' || u.life) pat.subs = [u];
      }
      if (drum && some(0.3)) pat.padSteps = [0, 0, 0, 0].map(() => (some(0.4) ? 3 + int(len) : 0));
      if (some(0.3)) pat.lanes = [{ dst: 'CUTOFF', vals: Array.from({ length: some(0.7) ? len : 3 + int(8) }, () => int(129) - 1), play: any(['LOOP', 'LOOP', 'PINGPONG', 'ONCE']), on: 1 }];
      for (const l of pat.lanes || []) if (l.vals.length !== len) l.steps = l.vals.length;
      pat.mangles = chain;
      tr.patterns.push(pat);
    }
    if (mode === 4) tr.clips = Array.from({ length: 1 + int(3) }, () => ({ media: 9001, at: 4 * int(16) })).sort((a, b) => a.at - b.at);
    tracks.push(tr);
  });
  s.tracks = tracks;
  s.scenes = Array.from({ length: 2 + int(3) }, (_, i) => ({ id: 's' + (i + 1), name: 'S' + i, color: 't' + i, pats: tracks.map(tr => (tr.mode === 4 ? -1 : some(0.2) ? -1 : int(tr.patterns.length))), prog: s.progs[0].id }));
  s.sections = Array.from({ length: 2 + int(5) }, () => ({ scene: any(s.scenes).id, bars: any([1, 2, 3, 4, 4, 5, 8]), ...some(0.2) ? { repeat: 2 + int(2) } : {} }));
  if (some(0.1)) s.sections[int(s.sections.length)].bars = 36;
  s.curScene = 0;
  while (songBars(s) < 18) s.sections.push({ scene: s.scenes[0].id, bars: 4 }); // (the recordings end by there)
  return s;
}

// ======================================================================= what is run, and what must hold
/** a command that suits the song as it is */
function chosen(r, m, bars) {
  const int = n => Math.floor(r() * n), some = p => r() < p, t = int(m.tracks.length), tr = m.tracks[t];
  if (tr.audio && SONGS) return null; // (their recordings are not here)
  if (tr.audio) {
    const k = int(tr.audio.length), at = 2 * int(some(0.2) ? bars * 16 : bars * 8);
    if (!tr.audio.length || some(0.2)) return ['clip.add', { t, clip: { media: 9001, at } }];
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
const differ = (kind, now, want) => {
  const a = now.filter(x => !want.includes(x)), b = want.filter(x => !now.includes(x));
  if (now.length !== want.length || a.length || b.length) throw new Fault(kind, '  only in the song: ' + a.slice(0, 6).join('  ') + '\n  missing from it:  ' + b.slice(0, 6).join('  ') + (a.length + b.length ? '' : '  (one of them twice)'));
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
    differ(id + ': other notes', heard(s, t, parts(s, t)), heard(s, t, x.clips));
    differ(id + ': other lanes', moved(parts(s, t)), moved(x.clips));
    differ(id + ': other clips', K.clips(s, t).map(c => c.from + '-' + c.to), x.clips.map(c => c.from + '-' + c.to));
  });
  const errs = [...Z.validate(s)];
  if (errs.length) throw new Fault(id + ': not in the schema', '  ' + errs.slice(0, 3).join('\n  '));
}
const alone = (l, c, a, b) => l.every(x => x === c || x.to <= a || x.from >= b);
/** the command that takes one back exactly, if there is one: the clip lay on nothing where it went */
function back([id, a], m, after) {
  if (id === 'clip.move') { const from = m.tracks[a.t].audio[a.k].at, k = after.tracks[a.t].audio.findIndex(x => x.at === a.at); return m.tracks[a.t].audio.filter(x => x.at === from || x.at === a.at).length > 1 ? null : [id, { t: a.t, k, at: from }]; }
  const tr = m.tracks[a.t], c = tr?.clips.length ? m.pick(a.t, a.at) : null;
  if (!c) return null;
  const x = tr.spb, from = c.from / x, to = c.to / x;
  if (id === 'cell.move' && !a.copy) { const toT = a.toT ?? a.t, go = Math.round(a.to * x), put = [go, go + c.to - c.from]; return alone(m.tracks[toT].clips, c, ...put) ? [id, { t: toT, at: a.to, to: from, toT: a.t }] : null; }
  if (id === 'cell.trim') { const n = [Math.round((a.from ?? from) * x), Math.round((a.to ?? to) * x)]; return alone(tr.clips, c, ...n) ? [id, { t: a.t, at: Math.max(n[0], c.from) / x, ...a.from != null ? { from } : { to } }] : null; }
  return null;
}
const line = ([id, a]) => id + ' ' + Object.entries(a).map(([k, v]) => k + '=' + (typeof v === 'object' ? JSON.stringify(v) : v)).join(' ');
let ran = 0, slowest = 0;
/** one command: the song and the list after it agree; undone, the song is what it was; done again, as before */
function doing(cmd, m) {
  const [id, a] = cmd, was = O.clone(M.song), next = copyOf(m), why = PLAIN[id](next, a);
  ran++;
  H.errors.length = 0;
  const steps = JSON.stringify(was);
  if (a.t != null && id.startsWith('clip.')) C.exec('track.select', { t: a.t });
  const can = C.when(id, a); // (C.can keeps its answer for a frame)
  if (why) { if (can && id !== 'cell.move') C.exec(id, a); if (JSON.stringify(M.song) !== steps) throw new Fault(id + ': done, though it cannot be (' + why + ')', ''); return m; }
  if (!can) throw new Fault(id + ': refused, "' + String(C.whyNot(id, a)).replace(/\d+/g, 'N') + '"', '');
  const t0 = process.hrtime.bigint();
  C.exec(id, a);
  slowest = Math.max(slowest, Number(process.hrtime.bigint() - t0) / 1e6);
  if (Doc.errors.length) { const e = Doc.errors.splice(0); throw new Fault(id + ': the song would not take it', '  ' + e[0].slice(0, 400)); }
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
  M.takes = [{ id: 9001, kind: 'AUDIO', name: 'TAKE', rate: 48000, frames: LONG * 6000 }];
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
    first.tracks.forEach((tr, t) => tr.patterns.forEach((p, i) => { if (!O.equal(p, O.clone(M.song.tracks[t].patterns[i]))) throw new Fault('a pattern was changed', '  track ' + t + ' pattern ' + i); }));
  } catch (e) { if (!e.kind) e = new Fault('it threw: ' + e.message, String(e.stack).split('\n').slice(1, 5).join('\n')); e.list = list; throw e; }
  return list;
}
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
const count = args.includes('--count'), [one, many] = args.filter(x => /^\d+$/.test(x)).map(Number);
const from = one ?? 1, all = many ?? (one != null ? 1 : SONGS ? SONGS.length : 60), kinds = new Map(), began = process.hrtime.bigint();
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
