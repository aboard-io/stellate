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
(function (root) {
'use strict';
const O = () => root.S88Ops, L = () => root.S88Lock, mod = (x, n) => ((x % n) + n) % n;
const LONGEST = 256, CROWD = 4096, MOST = 64, KEPT = 16, BETTER = .15; // (steps in a pattern, and notes; patterns in a track; drawings kept with one; how much more of the notes must fit for them to be moved)
const stepOf = tr => root.S88._internal.DIV_STEPS[tr.div ?? 1] || 1; // sixteenths in a step
/** whether the chords take a track's notes along */
const goes = tr => tr.mode < 3 && (tr.follow || 'DEGREE') === 'OFF' && !tr.still && tr.clock !== 'FREE';
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

const progOf = (s, sc) => (s.progs || []).find(p => p.id === sc?.prog) || (s.progs || [])[0];
/** what of a sequence is heard: not its name */
const heardOf = p => JSON.stringify({ ...p, name: 0, id: 0, home: 0 }); // (nor the chord that other tracks' notes are written against)
/** the same whatever order it is written in, and whether what is not there is left out or nought */
const plain = x => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).filter(k => v[k]).sort().map(k => [k, v[k]])) : v));
const chordsOf = p => plain({ ...p, name: 0, id: 0, home: 0 });
/** a mangle of its own moves these notes with the chords */
const turns = pat => (pat.mangles || []).some(m => m.on !== 0 && /^(FOLLOW|PROGRESSION|THEME)$/.test(m.type));
/** which of the squares that change from round to round a note stands in */
const squares = (pat, n) => (pat.subs || []).map(q => (n.s >= q.s && n.s < q.s + q.len && n.n >= q.lo && n.n <= q.hi ? 1 : 0)).join('');
/** where a scene first comes in the song, and how long it plays at the longest */
function places(s) {
  const out = new Map(); let at = 0;
  for (const q of s.sections) {
    const long = q.bars * (q.repeat || 1) * 16, had = out.get(q.scene);
    if (!had || long > had.long) out.set(q.scene, { at, long });
    at += long;
  }
  return out;
}
/** how much of some notes the chord explains, 0..1: long ones and the first ones say more */
function fits(notes, ch, per) {
  let all = 0, in_ = 0;
  for (const q of notes) { const w = (Math.min(4, q.l ?? 1) + 1) * (q.first ? 1.5 : 1); all += w; if (ch.tones.some(x => mod(x + ch.root - q.n, per) === 0)) in_ += w; }
  return all ? in_ / all : 0;
}

/** (what of a pattern lies past the end of its part goes with the part's own chords, never with the next part's) */
const within = (at, long) => (long > 0 && at >= long ? at % long : at);
/** how many sixteenths the chords of a place take before they come round */
const turnOf = place => (place.prog?.chords || []).reduce((n, c) => n + (c.beats || 4) * 4, 0);

/** the notes of a pattern under the chords, from the notes as they were written and the chords they were written over:
 *  { len, notes } or null where they stay. SRC: { len, notes, over: the chord at each step } */
function under(s, tr, src, place, had) {
  const lock = L(), D = stepOf(tr), per = tr.tuning || s.tuning ? root.S88.octave(s, tr)?.per || 12 : 12;
  const now = step => lock.chordFor(s, tr, place.at + within(step * D, place.long)), passes = Math.max(1, Math.ceil(place.long / D / src.len));
  // the chord a stretch of the notes is really in: the one it was written over, or the new one there if it says more of them
  const groups = [], byKey = new Map();
  src.notes.forEach((n, i) => { const ch = src.over[Math.min(src.len - 1, Math.floor(n.s))], to = now(n.s), key = ch.id + '|' + to.id + '|' + to.from; if (!byKey.has(key)) { byKey.set(key, groups.length); groups.push({ was: ch, to, at: [] }); } groups[byKey.get(key)].at.push(i); });
  const as = (at, move, ch) => at.map(i => { const n = src.notes[i]; return { n: move ? move(n.n) : n.n, l: (n.l ?? 1) * D, first: Math.abs((place.at + n.s * D) - ch.from) < .5 }; });
  for (const g of groups) { const a = fits(as(g.at, null, g.was), g.was, per), b = fits(as(g.at, null, g.to), g.to, per); g.base = b > a ? g.to : g.was; }
  const base = []; for (const g of groups) for (const i of g.at) base[i] = g.base;
  const pass = k => {
    const out = src.notes.map(n => n.n), here = new Map();
    src.notes.forEach((n, i) => { const to = now(k * src.len + n.s), key = to.id + '|' + to.from + '|' + base[i].id; if (!here.has(key)) here.set(key, { to, from: base[i], at: [] }); here.get(key).at.push(i); });
    for (const { to, from, at } of here.values()) {
      if (to.id === from.id) continue;
      const move = n => lock.moved(s, tr, n, from, to), put = as(at, move, to);
      if (fits(put, to, per) > fits(as(at, null, to), to, per) + BETTER) at.forEach((i, j) => { if (put[j].n >= 0 && put[j].n < 128) out[i] = put[j].n; });
    }
    return out;
  };
  const all = []; for (let k = 0; k < passes; ++k) all.push(pass(k));
  // as few times round as say it all
  let round = 1; while (round < passes && !all.every((x, k) => same(x, all[k % round]))) ++round;
  // (they never meet inside of a pattern: then it is as long as the chords are, once or more often, and begins again with them. Never
  // so short that a note is left out)
  let len = round * src.len; if (len > LONGEST) { const long = turnOf(place) / D; len = long > 0 && long % 1 === 0 ? long * Math.ceil(src.len / long) : 0; if (!len || len > LONGEST) return null; }
  if (Math.ceil(len / src.len) * src.notes.length > CROWD) return null;
  const notes = [], was = []; for (let k = 0; k * src.len < len; ++k) src.notes.forEach((n, i) => { const s = n.s + k * src.len; if (s < len) { notes.push({ ...n, s, n: all[k][i] }); was.push(n.n); } });
  return { len, notes: apart(notes, was, had, tr.mode) };
}

/** a short sign of a long text */
const sign = text => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < text.length; ++i) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
/** what must be as it was for the notes that were kept to count: these notes, over these chords, in this key */
const signOf = (s, tr, prog, pat) => sign(plain([pat.len, pat.notes, chordsOf(prog), s.key, s.scale, s.tuning, tr.tuning, tr.div]));
/** the notes as the song will have them (edits.js, one note at a time on a key): of two that would come onto one key at one time the
 *  one that was moved stays where it was drawn. was: the key each was drawn on, had: the notes that are there now */
function apart(notes, was, had, mode) {
  const E = root.S88Edits;
  for (let k = 0; k <= notes.length; ++k) {
    const { cut, gone } = E.overlaps(had, notes, mode); if (!gone.length) { for (const [i, l] of cut) notes[i].l = l; break; }
    let back = 0; for (const i of gone) {
      const others = notes[i].n !== was[i] ? [i] : notes.map((_, j) => j).filter(j => j !== i && notes[j].n === notes[i].n && notes[j].n !== was[j] && Math.abs(E.noteStart(notes[j]) - E.noteStart(notes[i])) < .125);
      for (const j of others) { notes[j].n = was[j]; ++back; }
    }
    if (!back) break;
  }
  return notes;
}

/** the ops that take the notes along after an edit of the chords */
function after(was, s) {
  const lock = L(), ops = [], old = places(was), place = places(s);
  s.tracks.forEach((tr, t) => {
    if (!goes(tr)) return;
    const D = stepOf(tr), byPattern = new Map(), path = (...x) => ['tracks', t, 'patterns', ...x];
    // each scene by itself: they may play one pattern over different chords
    s.scenes.forEach((sc, k) => {
      const p = sc.pats?.[t], pat = tr.patterns[p], own = progOf(s, sc), before = progOf(was, was.scenes[k]), prog = chordsOf(own), changed = heardOf(own) !== heardOf(before); if (!pat || !pat.notes.length) return;
      const list = byPattern.get(p) || byPattern.set(p, []).get(p), at0 = place.get(sc.id);
      // (a part of the song that is not laid down anywhere goes with one that is, over the same chords)
      if (!changed || turns(pat)) { list.push({ k, own, made: null }); return; }
      if (!at0) { list.push({ k, own, prog, idle: true }); return; }
      const at = { ...at0, prog: own }, had = old.get(sc.id) || at, now = pat.drawn && signOf(was, tr, before, pat), known = pat.drawn?.find(q => q.sign === now);
      // (the notes as they were drawn, and the chords they were drawn over. No notes here: they are the pattern's own)
      const from = known || { chords: { ...before, name: '', id: '' } }, len = from.notes ? from.len : pat.len, notes = from.notes || pat.notes.filter(n => n.s < pat.len);
      const then = { ...was, progs: was.progs.map(p => (p === before ? { ...from.chords, name: p.name, id: p.id } : p)) };
      const src = { len, notes, over: Array.from({ length: Math.max(1, len) }, (_, q) => lock.chordFor(then, tr, had.at + within(q * D, had.long))) };
      // (what is not only notes keeps its length: words, variants, lanes and a score are laid along it)
      const bare = !(pat.subs || []).length && !(pat.lanes || []).length && !(pat.srcs || []).length && !tr.lyric && !(tr.voice && tr.words) && !src.notes.some(n => n.c);
      const made = known && chordsOf(from.chords) === prog ? { len, notes } : under(s, tr, src, at, pat.notes), whole = made && (bare || made.len === pat.len && src.len === pat.len && made.notes.every((n, i) => squares(pat, n) === squares(pat, src.notes[i])));
      // (what lies past the end is not heard, and stays there)
      const past = pat.notes.filter(n => n.s >= pat.len), q = { k, own, prog, from: { chords: from.chords, len, notes } };
      list.push(whole ? { ...q, apart: past.length > 0 && made.len > pat.len, made: made.len > pat.len ? made : { len: made.len, notes: made.notes.concat(past.filter(n => n.s >= made.len)) } } : { ...q, made: null });
    });
    let many = tr.patterns.length;
    for (const [p, list] of byPattern) {
      const pat = tr.patterns[p], forms = [], asIs = q => !q.made || q.made.len === pat.len && same(q.made.notes, pat.notes);
      for (const q of list) if (!q.idle) { let f = forms.find(x => asIs(x) && asIs(q) || same(x.made, q.made)); if (!f) forms.push(f = { made: q.made, apart: q.apart, prog: q.prog, of: [] }); f.of.push(q); }
      for (const q of list) if (q.idle) { let f = forms.find(f => f.of.some(x => x.prog === q.prog)) || forms.find(asIs); if (!f && forms.length) forms.push(f = { made: null, of: [] }); f?.of.push(q); }
      // (whoever keeps the notes keeps the pattern; so does what lies past the end of it)
      forms.sort((a, b) => Number(asIs(b)) - Number(asIs(a))); if (forms[0]?.apart) forms.unshift({ made: null, of: [] });
      // (what is kept with a pattern that plays now: for the chords of each part of the song that plays it, the notes that were drawn)
      const kept = (of, now) => {
        const out = new Map();
        // (first the parts whose chords stayed: what they have, or that nothing older is to be had, is so for all that are over the same)
        for (const q of of.slice().sort((a, b) => Number(!!a.from) - Number(!!b.from))) {
          const sign = signOf(s, tr, q.own, now), had = !q.from && now === pat && pat.drawn?.find(x => x.sign === sign); if (out.has(sign)) continue;
          if (q.from) out.set(sign, { sign, chords: q.from.chords, ...(q.from.len === now.len && same(q.from.notes, now.notes) ? {} : { len: q.from.len, notes: O().clone(q.from.notes) }) }); else if (now === pat) out.set(sign, had || null);
        }
        const all = [...out.values()].filter(Boolean); return all.length ? all.slice(0, KEPT) : null;
      };
      const keep = (to, drawn, had) => { if (!same(drawn, had || null)) ops.push(O().set(path(to, 'drawn'), drawn)); };
      // (room for all of them, or everything stays: half of it would be another part's music)
      if (many + forms.length - 1 > MOST) { keep(p, kept(list, pat), pat.drawn); continue; }
      forms.forEach((f, j) => {
        if (asIs(f)) { keep(p, kept(f.of, pat), pat.drawn); return; }
        const now = { ...pat, ...f.made }, drawn = kept(f.of, now);
        if (j) { const to = many++; ops.push(O().insert(path(), to, { ...O().clone(pat), len: now.len, notes: O().clone(now.notes), drawn })); for (const q of f.of) ops.push(O().set(['scenes', q.k, 'pats', t], to)); return; }
        if (now.len !== pat.len) ops.push(O().set(path(p, 'len'), now.len)); if (!same(now.notes, pat.notes)) ops.push(O().set(path(p, 'notes'), O().clone(now.notes)));
        keep(p, drawn, pat.drawn);
      });
    }
  });
  return ops;
}

/** tracks whose written notes play the chords by themselves and that the engine moves once more, so that they fit no longer */
function doubled(s) {
  const lock = L(), place = places(s), out = [];
  s.tracks.forEach((tr, t) => {
    if (tr.mode >= 3 || (tr.follow || 'DEGREE') === 'OFF') return;
    const D = stepOf(tr); let written = 0, heard = 0, all = 0;
    for (const sc of s.scenes) {
      const pat = tr.patterns[sc.pats?.[t]], at = place.get(sc.id); if (!pat?.notes.length || !at || (pat.mangles || []).length) continue;
      for (let from = 0; from * D < at.long; from += pat.len) for (const n of pat.notes) {
        const step = at.at + (from + n.s) * D, ch = lock.chordFor(s, tr, step), w = Math.min(4, (n.l ?? 1) * D) + 1, has = x => ch.tones.some(y => mod(y + ch.root - x, 12) === 0);
        all += w; if (has(n.n)) written += w; if (has(lock.follow(s, tr, step, n.n))) heard += w;
      }
    }
    if (all && written / all > .7 && (written - heard) / all > .2) out.push(t);
  });
  return out;
}

/** what a hand has changed in the notes is what is drawn from here on: nothing older is kept with them. As ops */
function drawnAnew(was, s, ops) {
  const out = [], seen = new Set();
  for (const { path } of ops) {
    if (path[0] !== 'tracks' || path[2] !== 'patterns' || path.length < 4) continue;
    const [, t, , p] = path, key = t + ':' + p, a = was.tracks[t]?.patterns[p], b = s.tracks[t]?.patterns[p]; if (seen.has(key)) continue; seen.add(key);
    if (b?.drawn && a?.drawn === b.drawn && (!same(a.notes, b.notes) || a.len !== b.len)) out.push(O().set(['tracks', t, 'patterns', p, 'drawn'], null));
  }
  return out;
}

root.S88ChordMove = { after, drawnAnew, doubled, goes };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88ChordMove;
})(typeof window !== 'undefined' ? window : globalThis);
