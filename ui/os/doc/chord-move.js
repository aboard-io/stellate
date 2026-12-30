// THE CHORDS MOVE THE NOTES. A part that is written by hand sounds as it is drawn (its `follow` is OFF). When a hand changes the
// chords, its notes go with them, in the note editor and in the same step of undo, so what is seen is what is heard.
//
//   - Notes that fit the new chord stay: who has played C, G, A minor and F and then writes those chords wants no other notes.
//   - The others go as far as the chord did, by steps of the scale. A note of the old chord becomes that note of the new one.
//   - A pattern that comes round under other chords is written out, as long as the chords are before they come round.
//   - What has rules of its own stays as it is drawn: a mangle that follows the chords, a track that runs free of the sections,
//     and, where it would have to be written out or a note would come into a variant's square, conditions and variants.
//
// It is worked out anew each time from the notes as the hand left them, so a chord that is dragged past five others moves the notes
// once, and chords that are as they were have the notes they had. Those notes are kept with the pattern (`drawn`), so undo, a copy and
// another person's hand have them too. They count until the notes or the key are changed by anything else.
// A track with `still` keeps its notes whatever the chords do. No screen, no engine.
//   after(before, now)     the ops that take the notes along (a rule of S88Doc: rules.js)
//   drawnAnew(before, now, ops)   the ops that forget what was drawn, where a hand has changed the notes
//   doubled(song)          the tracks that play the chords already and are moved by them once more
// Defines window.S88ChordMove.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const O = () => root.S88Ops, L = () => root.S88Lock;
/** @param {number} x @param {number} n */
const mod = (x, n) => ((x % n) + n) % n;
const LONGEST = 256, CROWD = 4096, MOST = 64, KEPT = 16, BETTER = .15;
/** @param {Track} tr */
const stepOf = tr => root.S88._internal.DIV_STEPS[tr.div ?? 1] || 1; // sixteenths in a step
/** whether the chords take a track's notes along @param {Track} tr */
const goes = tr => tr.mode < 3 && (tr.follow || 'DEGREE') === 'OFF' && !tr.still && tr.clock !== 'FREE';
/** @param {unknown} a @param {unknown} b */
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** @param {Song} s @param {Scene | undefined} sc @returns {Prog | undefined} */
const progOf = (s, sc) => (s.progs || []).find(p => p.id === sc?.prog) || (s.progs || [])[0];
/** what of a sequence is heard: not its name @param {Prog | undefined} p */
const heardOf = p => JSON.stringify({ ...p, name: 0, id: 0, home: 0 });
/** the same whatever order it is written in, and whether what is not there is left out or nought @param {unknown} x */
const plain = x => JSON.stringify(x, (_, v) => {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    return Object.fromEntries(Object.keys(v).filter(k => Reflect.get(v, k)).sort().map(k => [k, Reflect.get(v, k)]));
  }
  return v;
});
/** @param {Prog | undefined} p */
const chordsOf = p => plain({ ...p, name: 0, id: 0, home: 0 });
/** a mangle of its own moves these notes with the chords @param {Pattern} pat */
const turns = pat => (pat.mangles || []).some(m => m.on !== 0 && /^(FOLLOW|PROGRESSION|THEME)$/.test(m.type));
/** which of the squares that change from round to round a note stands in @param {Pattern} pat @param {Note} n */
const squares = (pat, n) => (pat.subs || []).map(q => (n.s >= q.s && n.s < q.s + q.len && n.n >= q.lo && n.n <= q.hi ? 1 : 0)).join('');
/** where a scene first comes in the song, and how long it plays at the longest @param {Song} s */
function places(s) {
  /** @type {Map<string, { at: number, long: number }>} */
  const out = new Map(); let at = 0;
  for (const q of s.sections) {
    const long = q.bars * (q.repeat || 1) * 16, had = out.get(q.scene);
    if (!had || long > had.long) out.set(q.scene, { at, long });
    at += long;
  }
  return out;
}
/** @typedef {{ root: number, tones: number[], lift: number, from: number, id: string }} LockChord */
/** how much of some notes the chord explains, 0..1: long ones and the first ones say more
 * @param {{ n: number, l: number, first: boolean }[]} notes @param {LockChord} ch @param {number} per */
function fits(notes, ch, per) {
  let all = 0, in_ = 0;
  for (const q of notes) { const w = (Math.min(4, q.l ?? 1) + 1) * (q.first ? 1.5 : 1); all += w; if (ch.tones.some(x => mod(x + ch.root - q.n, per) === 0)) in_ += w; }
  return all ? in_ / all : 0;
}

/** @param {number} at @param {number} long */
const within = (at, long) => (long > 0 && at >= long ? at % long : at);
/** @param {{ prog?: Prog | undefined }} place */
const turnOf = place => (place.prog?.chords || []).reduce((n, c) => n + (c.beats || 4) * 4, 0);

/** @param {Song} s @param {Track} tr @param {{ len: number, notes: Note[], over: LockChord[] }} src @param {{ at: number, long: number, prog?: Prog | undefined }} place @param {Note[]} had */
function under(s, tr, src, place, had) {
  const lock = L(), D = stepOf(tr), per = (tr.tuning || s.tuning) && root.S88.octave ? (root.S88.octave(s, tr)?.per || 12) : 12;
  /** @param {number} step @returns {LockChord} */
  const now = step => lock.chordFor(s, tr, place.at + within(step * D, place.long));
  const passes = Math.max(1, Math.ceil(place.long / D / src.len));
  /** @type {{ was: LockChord, to: LockChord, at: number[], base?: LockChord }[]} */
  const groups = [];
  /** @type {Map<string, number>} */
  const byKey = new Map();
  src.notes.forEach((n, i) => {
    const ch = src.over[Math.min(src.len - 1, Math.floor(n.s))] ?? now(n.s), to = now(n.s), key = ch.id + '|' + to.id + '|' + to.from;
    let idx = byKey.get(key);
    if (idx === undefined) { idx = groups.length; byKey.set(key, idx); groups.push({ was: ch, to, at: [] }); }
    groups[idx]?.at.push(i);
  });
  /** @param {number[]} at @param {((n: number) => number) | null} move @param {LockChord} ch */
  const as = (at, move, ch) => at.map(i => {
    const n = src.notes[i];
    if (!n) return { n: 60, l: D, first: false };
    return { n: move ? move(n.n) : n.n, l: (n.l ?? 1) * D, first: Math.abs((place.at + n.s * D) - ch.from) < .5 };
  });
  for (const g of groups) { const a = fits(as(g.at, null, g.was), g.was, per), b = fits(as(g.at, null, g.to), g.to, per); g.base = b > a ? g.to : g.was; }
  /** @type {LockChord[]} */
  const base = []; for (const g of groups) for (const i of g.at) if (g.base) base[i] = g.base;
  /** @param {number} k */
  const pass = k => {
    const out = src.notes.map(n => n.n);
    /** @type {Map<string, { to: LockChord, from: LockChord, at: number[] }>} */
    const here = new Map();
    src.notes.forEach((n, i) => {
      const to = now(k * src.len + n.s), from = base[i] ?? to, key = to.id + '|' + to.from + '|' + from.id;
      let entry = here.get(key);
      if (!entry) { entry = { to, from, at: [] }; here.set(key, entry); }
      entry.at.push(i);
    });
    for (const { to, from, at } of here.values()) {
      if (to.id === from.id) continue;
      const move = (/** @type {number} */ n) => lock.moved(s, tr, n, from, to), put = as(at, move, to);
      if (fits(put, to, per) > fits(as(at, null, to), to, per) + BETTER) {
        at.forEach((i, j) => { const pj = put[j]; if (pj && pj.n >= 0 && pj.n < 128) out[i] = pj.n; });
      }
    }
    return out;
  };
  /** @type {number[][]} */
  const all = []; for (let k = 0; k < passes; ++k) all.push(pass(k));
  let round = 1; while (round < passes && !all.every((x, k) => same(x, all[k % round]))) ++round;
  let len = round * src.len; if (len > LONGEST) { const long = turnOf(place) / D; len = long > 0 && long % 1 === 0 ? long * Math.ceil(src.len / long) : 0; if (!len || len > LONGEST) return null; }
  if (Math.ceil(len / src.len) * src.notes.length > CROWD) return null;
  /** @type {Note[]} */ const notes = [];
  /** @type {number[]} */ const was = [];
  for (let k = 0; k * src.len < len; ++k) src.notes.forEach((n, i) => {
    const stepVal = n.s + k * src.len;
    if (stepVal < len) { notes.push({ ...n, s: stepVal, n: all[k]?.[i] ?? n.n }); was.push(n.n); }
  });
  return { len, notes: apart(notes, was, had, tr.mode) };
}

/** @param {string} text */
const sign = text => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < text.length; ++i) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
/** @param {Song} s @param {Track} tr @param {Prog | undefined} prog @param {Pattern} pat */
const signOf = (s, tr, prog, pat) => sign(plain([pat.len, pat.notes, chordsOf(prog), s.key, s.scale, s.tuning, tr.tuning, tr.div]));

/** @param {Note[]} notes @param {number[]} was @param {Note[]} had @param {number} mode */
function apart(notes, was, had, mode) {
  const E = root.S88Edits;
  for (let k = 0; k <= notes.length; ++k) {
    const { cut, gone } = E.overlaps(had, notes, mode);
    if (!gone.length) { for (const [i, l] of cut) { const ni = notes[i]; if (ni) ni.l = l; } break; }
    let back = 0;
    for (const i of gone) {
      const ni = notes[i]; if (!ni) continue;
      const others = ni.n !== was[i]
        ? [i]
        : notes.map((_, j) => j).filter(j => {
            const nj = notes[j];
            return j !== i && !!nj && nj.n === ni.n && nj.n !== was[j] && Math.abs(E.noteStart(nj) - E.noteStart(ni)) < .125;
          });
      for (const j of others) { const nj = notes[j], wj = was[j]; if (nj && wj !== undefined) { nj.n = wj; ++back; } }
    }
    if (!back) break;
  }
  return notes;
}

/** @typedef {{ k: number, own: Prog | undefined, prog?: string, idle?: boolean, apart?: boolean, from?: { chords: Prog, len: number, notes: Note[] }, made?: { len: number, notes: Note[] } | null }} PatternMoveItem */

/** the ops that take the notes along after an edit of the chords @param {Song} was @param {Song} s @returns {Op[]} */
function after(was, s) {
  const lock = L();
  /** @type {Op[]} */ const ops = [];
  const old = places(was), place = places(s);
  s.tracks.forEach((tr, t) => {
    if (!goes(tr)) return;
    const D = stepOf(tr);
    /** @type {Map<number, PatternMoveItem[]>} */ const byPattern = new Map();
    /** @param {...(string | number)} x @returns {Path} */
    const path = (...x) => ['tracks', t, 'patterns', ...x];
    s.scenes.forEach((sc, k) => {
      const p = sc.pats?.[t];
      if (p === undefined) return;
      const pat = tr.patterns[p], own = progOf(s, sc), before = progOf(was, was.scenes[k]), prog = chordsOf(own), changed = heardOf(own) !== heardOf(before);
      if (!pat || !pat.notes.length) return;
      let list = byPattern.get(p);
      if (!list) { list = []; byPattern.set(p, list); }
      const at0 = place.get(sc.id);
      if (!changed || turns(pat)) { list.push({ k, own, made: null }); return; }
      if (!at0) { list.push({ k, own, prog, idle: true }); return; }
      const at = { ...at0, prog: own }, had = old.get(sc.id) || at, nowSig = pat.drawn && signOf(was, tr, before, pat), known = pat.drawn?.find(q => q.sign === nowSig);
      const baseProg = before ?? { id: '', chords: [] };
      const from = known || { chords: { ...baseProg, name: '', id: '' } };
      const len = known?.notes ? (known.len ?? pat.len) : pat.len, notes = known?.notes || pat.notes.filter(n => n.s < pat.len);
      const then = { ...was, progs: was.progs.map(pr => (pr === before ? { ...from.chords, ...(pr.name !== undefined ? { name: pr.name } : {}), id: pr.id } : pr)) };
      /** @type {{ len: number, notes: Note[], over: LockChord[] }} */
      const src = { len, notes, over: Array.from({ length: Math.max(1, len) }, (_, q) => lock.chordFor(then, tr, had.at + within(q * D, had.long))) };
      // (what is not only notes keeps its length: words, variants, lanes and a score are laid along it)
      const bare = !(pat.subs || []).length && !(pat.lanes || []).length && !(pat.srcs || []).length && !tr.lyric && !(tr.wordsFrom != null && tr.wordsFrom >= 0) && !src.notes.some(n => n.c || n.w || n.ph);
      const made = known && chordsOf(from.chords) === prog ? { len, notes } : under(s, tr, src, at, pat.notes);
      const whole = !!made && (bare || (made.len === pat.len && src.len === pat.len && made.notes.every((/** @type {Note} */ n, /** @type {number} */ i) => { const sn = src.notes[i]; return !!sn && squares(pat, n) === squares(pat, sn); })));
      const past = pat.notes.filter(n => n.s >= pat.len), q = { k, own, prog, from: { chords: from.chords, len, notes } };
      list.push(whole && made ? { ...q, apart: past.length > 0 && made.len > pat.len, made: made.len > pat.len ? made : { len: made.len, notes: made.notes.concat(past.filter(n => n.s >= made.len)) } } : { ...q, made: null });
    });
    let many = tr.patterns.length;
    for (const [p, list] of byPattern) {
      const pat = tr.patterns[p]; if (!pat) continue;
      /** @type {{ made: { len: number, notes: Note[] } | null | undefined, apart?: boolean, prog?: string, of: PatternMoveItem[] }[]} */
      const forms = [];
      /** @param {{ made?: { len: number, notes: Note[] } | null | undefined }} q */
      const asIs = q => !q.made || (q.made.len === pat.len && same(q.made.notes, pat.notes));
      for (const q of list) if (!q.idle) {
        let f = forms.find(x => (asIs(x) && asIs(q)) || same(x.made, q.made));
        if (!f) forms.push(f = { made: q.made, ...(q.apart !== undefined ? { apart: q.apart } : {}), ...(q.prog !== undefined ? { prog: q.prog } : {}), of: [] });
        f.of.push(q);
      }
      for (const q of list) if (q.idle) {
        let f = forms.find(f0 => f0.of.some(x => x.prog === q.prog)) || forms.find(asIs);
        if (!f && forms.length) forms.push(f = { made: null, of: [] });
        f?.of.push(q);
      }
      forms.sort((a, b) => Number(asIs(b)) - Number(asIs(a))); if (forms[0]?.apart) forms.unshift({ made: null, of: [] });
      /** @param {PatternMoveItem[]} ofList @param {Pattern} nowPat */
      const kept = (ofList, nowPat) => {
        /** @type {Map<string, { sign: string, chords: Prog, len?: number, notes?: Note[] } | null>} */
        const out = new Map();
        for (const q of ofList.slice().sort((a, b) => Number(!!a.from) - Number(!!b.from))) {
          const sig = signOf(s, tr, q.own, nowPat), had = !q.from && nowPat === pat && pat.drawn?.find(x => x.sign === sig);
          if (out.has(sig)) continue;
          if (q.from) out.set(sig, { sign: sig, chords: q.from.chords, ...(q.from.len === nowPat.len && same(q.from.notes, nowPat.notes) ? {} : { len: q.from.len, notes: O().clone(q.from.notes) }) });
          else if (nowPat === pat) out.set(sig, had || null);
        }
        const all = [...out.values()].filter(x => x !== null);
        return all.length ? all.slice(0, KEPT) : null;
      };
      /** @param {number} to @param {Pattern['drawn']} drawn @param {Pattern['drawn']} had */
      const keep = (to, drawn, had) => { if (!same(drawn, had || null)) ops.push(O().set(path(to, 'drawn'), drawn)); };
      if (many + forms.length - 1 > MOST) { keep(p, kept(list, pat), pat.drawn); continue; }
      forms.forEach((f, j) => {
        if (asIs(f) || !f.made) { keep(p, kept(f.of, pat), pat.drawn); return; }
        const nowPat = { ...pat, ...f.made }, drawn = kept(f.of, nowPat);
        if (j) { const to = many++; ops.push(O().insert(path(), to, { ...O().clone(pat), len: nowPat.len, notes: O().clone(nowPat.notes), drawn })); for (const q of f.of) ops.push(O().set(['scenes', q.k, 'pats', t], to)); return; }
        if (nowPat.len !== pat.len) ops.push(O().set(path(p, 'len'), nowPat.len));
        if (!same(nowPat.notes, pat.notes)) ops.push(O().set(path(p, 'notes'), O().clone(nowPat.notes)));
        keep(p, drawn, pat.drawn);
      });
    }
  });
  return ops;
}

/** tracks whose written notes play the chords by themselves and that the engine moves once more, so that they fit no longer @param {Song} s @returns {number[]} */
function doubled(s) {
  const lock = L(), place = places(s);
  /** @type {number[]} */ const out = [];
  s.tracks.forEach((tr, t) => {
    if (tr.mode >= 3 || (tr.follow || 'DEGREE') === 'OFF') return;
    const D = stepOf(tr); let written = 0, heard = 0, all = 0;
    for (const sc of s.scenes) {
      const pIdx = sc.pats?.[t];
      const pat = pIdx !== undefined ? tr.patterns[pIdx] : undefined, at = place.get(sc.id);
      if (!pat?.notes.length || !at || (pat.mangles || []).length) continue;
      for (let from = 0; from * D < at.long; from += pat.len) for (const n of pat.notes) {
        const step = at.at + (from + n.s) * D, ch = lock.chordFor(s, tr, step), w = Math.min(4, (n.l ?? 1) * D) + 1;
        const has = (/** @type {number} */ x) => ch.tones.some((/** @type {number} */ y) => mod(y + ch.root - x, 12) === 0);
        all += w; if (has(n.n)) written += w; if (has(lock.follow(s, tr, step, n.n))) heard += w;
      }
    }
    if (all && written / all > .7 && (written - heard) / all > .2) out.push(t);
  });
  return out;
}

/** what a hand has changed in the notes is what is drawn from here on: nothing older is kept with them. As ops
 * @param {Song} was @param {Song} s @param {Op[]} ops @returns {Op[]} */
function drawnAnew(was, s, ops) {
  /** @type {Op[]} */ const out = [];
  /** @type {Set<string>} */ const seen = new Set();
  for (const { path } of ops) {
    if (path[0] !== 'tracks' || path[2] !== 'patterns' || path.length < 4) continue;
    const t = path[1], p = path[3];
    if (typeof t !== 'number' || typeof p !== 'number') continue;
    const key = t + ':' + p, a = was.tracks[t]?.patterns[p], b = s.tracks[t]?.patterns[p];
    if (seen.has(key)) continue; seen.add(key);
    if (b?.drawn && a?.drawn === b.drawn && (!same(a.notes, b.notes) || a.len !== b.len)) out.push(O().set(['tracks', t, 'patterns', p, 'drawn'], null));
  }
  return out;
}

root.S88ChordMove = { after, drawnAnew, doubled, goes };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88ChordMove;
})(typeof window !== 'undefined' ? window : globalThis);
