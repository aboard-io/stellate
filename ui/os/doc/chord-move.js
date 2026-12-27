// THE CHORDS MOVE THE NOTES. A part that is written by hand sounds as it is drawn (its `follow` is OFF). When a hand changes the
// chords, its notes go with them, in the note editor and in the same step of undo, so what is seen is what is heard.
//
//   - Notes that fit the new chord stay: who has played C, G, A minor and F and then writes those chords wants no other notes.
//   - The others go as far as the chord did, by steps of the scale. A note of the old chord becomes that note of the new one.
//   - A pattern that comes round under other chords is written out, as long as the chords are before they come round.
//
// It is worked out anew from the notes as the hand left them, for as long as nobody touches them. So a chord that is dragged
// past five others moves the notes once. A track with `still` keeps its notes whatever the chords do. No screen, no engine.
//   after(before, now)     the ops that take the notes along (a rule of S88Doc: rules.js)
//   doubled(song)          the tracks that play the chords already and are moved by them once more
// Defines window.S88ChordMove.
(function (root) {
'use strict';
const O = () => root.S88Ops, L = () => root.S88Lock, mod = (x, n) => ((x % n) + n) % n;
const LONGEST = 256, BETTER = .15; // (steps in a pattern; how much more of the notes must fit for them to be moved)
const stepOf = tr => root.S88._internal.DIV_STEPS[tr.div ?? 1] || 1; // sixteenths in a step
/** whether the chords take a track's notes along */
const goes = tr => tr.mode < 3 && (tr.follow || 'DEGREE') === 'OFF' && !tr.still;
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

const progOf = (s, sc) => (s.progs || []).find(p => p.id === sc?.prog) || (s.progs || [])[0];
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
  for (const q of notes) { const w = (Math.min(4, q.l) + 1) * (q.first ? 1.5 : 1); all += w; if (ch.tones.some(x => mod(x + ch.root - q.n, per) === 0)) in_ += w; }
  return all ? in_ / all : 0;
}

/** the notes of a pattern under the chords, from the notes as they were written and the chords they were written over:
 *  { len, notes } or null where they stay. SRC: { len, notes, over: the chord at each step } */
function under(s, tr, src, place) {
  const lock = L(), D = stepOf(tr), per = tr.tuning || s.tuning ? root.S88.octave(s, tr)?.per || 12 : 12;
  const now = step => lock.chordFor(s, tr, place.at + step * D), passes = Math.max(1, Math.ceil(place.long / D / src.len));
  // the chord a stretch of the notes is really in: the one it was written over, or the new one there if it says more of them
  const groups = [], byKey = new Map();
  src.notes.forEach((n, i) => { const ch = src.over[Math.min(src.len - 1, Math.floor(n.s))], to = now(n.s), key = ch.id + '|' + to.id + '|' + to.from; if (!byKey.has(key)) { byKey.set(key, groups.length); groups.push({ was: ch, to, at: [] }); } groups[byKey.get(key)].at.push(i); });
  const as = (at, move, ch) => at.map(i => { const n = src.notes[i]; return { n: move ? move(n.n) : n.n, l: n.l * D, first: Math.abs((place.at + n.s * D) - ch.from) < .5 }; });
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
  if (round * src.len > LONGEST) return null;
  const notes = []; for (let k = 0; k < round; ++k) src.notes.forEach((n, i) => notes.push({ ...n, s: n.s + k * src.len, n: all[k][i] }));
  return { len: round * src.len, notes };
}

/** the notes as the hand left them, by the pattern they are in now: { out: what was made of them, src } */
let kept = new Map();
const keyOf = (t, p) => t + ':' + p, sum = p => p.len + JSON.stringify(p.notes.map(n => [n.s, n.n, n.l]));

/** the ops that take the notes along after an edit of the chords */
function after(was, s) {
  const lock = L(), ops = [], old = places(was), place = places(s), next = new Map();
  s.tracks.forEach((tr, t) => {
    if (!goes(tr)) return;
    const D = stepOf(tr), byPattern = new Map();
    // each scene by itself: they may play one pattern over different chords
    s.scenes.forEach((sc, k) => {
      const p = sc.pats?.[t], pat = tr.patterns[p], at = place.get(sc.id); if (!pat || !at || !pat.notes.length) return;
      const known = kept.get(keyOf(t, p)), fresh = !known || known.out !== sum(pat);
      const src = fresh ? { len: pat.len, notes: pat.notes, over: Array.from({ length: Math.max(1, pat.len) }, (_, q) => lock.chordFor(was, tr, (old.get(sc.id) || at).at + q * D)) } : known.src;
      // (what is not only notes keeps its length: words, variants, lanes and a score are laid along it)
      const bare = !(pat.subs || []).length && !(pat.lanes || []).length && !(pat.srcs || []).length && !(pat.mangles || []).some(m => m.on !== 0 && /^(FOLLOW|PROGRESSION|THEME)$/.test(m.type)) && !tr.lyric && !(tr.voice && tr.words);
      const made = progOf(s, sc) !== progOf(was, was.scenes[k]) ? under(s, tr, src, at) : null;
      (byPattern.get(p) || byPattern.set(p, []).get(p)).push({ k, src, made: made && (bare || made.len === pat.len) ? made : { len: pat.len, notes: pat.notes } });
    });
    let many = tr.patterns.length;
    for (const [p, list] of byPattern) {
      const pat = tr.patterns[p], forms = [];
      for (const q of list) { let f = forms.find(x => same(x.made, q.made)); if (!f) forms.push(f = { ...q, ks: [] }); f.ks.push(q.k); }
      forms.forEach((f, j) => {
        let to = p;
        if (j && many < 64) { to = many++; ops.push(O().insert(['tracks', t, 'patterns'], to, { ...O().clone(pat), len: f.made.len, notes: O().clone(f.made.notes) })); for (const k of f.ks) ops.push(O().set(['scenes', k, 'pats', t], to)); }
        else if (!j) { if (f.made.len !== pat.len) ops.push(O().set(['tracks', t, 'patterns', p, 'len'], f.made.len)); if (!same(f.made.notes, pat.notes)) ops.push(O().set(['tracks', t, 'patterns', p, 'notes'], O().clone(f.made.notes))); }
        else return;
        next.set(keyOf(t, to), { out: sum(f.made), src: f.src });
      });
    }
  });
  kept = next;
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
        const step = at.at + (from + n.s) * D, ch = lock.chordFor(s, tr, step), w = Math.min(4, n.l * D) + 1, has = x => ch.tones.some(y => mod(y + ch.root - x, 12) === 0);
        all += w; if (has(n.n)) written += w; if (has(lock.follow(s, tr, step, n.n))) heard += w;
      }
    }
    if (all && written / all > .7 && (written - heard) / all > .2) out.push(t);
  });
  return out;
}

root.S88ChordMove = { after, doubled, goes };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88ChordMove;
})(typeof window !== 'undefined' ? window : globalThis);
