// THE CHORDS MOVE THE NOTES. A part that is written by hand sounds as it is drawn (its `follow` is OFF). When a hand changes the
// chords, its notes go with them, in the note editor and in the same step of undo, so what is seen is what is heard.
//
//   - Notes that fit the new chord stay: who has played C, G, A minor and F and then writes those chords wants no other notes.
//   - The others go as far as the chord did, by steps of the scale. A note of the old chord becomes that note of the new one.
//   - A pattern that comes round under other chords is written out, as long as the chords are before they come round.
//   - What has rules of its own stays as it is drawn: a mangle that follows the chords, a track that runs free of the sections,
//     and, where it would have to be written out or a note would come into a variant's square, conditions and variants.
//
// It is worked out anew from the notes as the hand left them, until anything but a chord is changed. So a chord that is dragged
// past five others moves the notes once. A track with `still` keeps its notes whatever the chords do. No screen, no engine.
//   after(before, now)     the ops that take the notes along (a rule of S88Doc: rules.js)
//   forget()               something else was changed: from here on the notes are as they are now
//   doubled(song)          the tracks that play the chords already and are moved by them once more
// Defines window.S88ChordMove.
(function (root) {
'use strict';
const O = () => root.S88Ops, L = () => root.S88Lock, mod = (x, n) => ((x % n) + n) % n;
const LONGEST = 256, MOST = 64, BETTER = .15; // (steps in a pattern; patterns in a track; how much more of the notes must fit for them to be moved)
const stepOf = tr => root.S88._internal.DIV_STEPS[tr.div ?? 1] || 1; // sixteenths in a step
/** whether the chords take a track's notes along */
const goes = tr => tr.mode < 3 && (tr.follow || 'DEGREE') === 'OFF' && !tr.still && tr.clock !== 'FREE';
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

const progOf = (s, sc) => (s.progs || []).find(p => p.id === sc?.prog) || (s.progs || [])[0];
/** what of a sequence is heard: not its name */
const heardOf = p => JSON.stringify({ ...p, name: 0, id: 0 });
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
  for (const q of notes) { const w = (Math.min(4, q.l) + 1) * (q.first ? 1.5 : 1); all += w; if (ch.tones.some(x => mod(x + ch.root - q.n, per) === 0)) in_ += w; }
  return all ? in_ / all : 0;
}

/** how many sixteenths the chords of a place take before they come round */
const turnOf = place => (place.prog?.chords || []).reduce((n, c) => n + (c.beats || 4) * 4, 0);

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
  // (they never meet inside of a pattern: then it is as long as the chords are, once or more often, and begins again with them. Never
  // so short that a note is left out)
  let len = round * src.len; if (len > LONGEST) { const long = turnOf(place) / D; len = long > 0 && long % 1 === 0 ? long * Math.ceil(src.len / long) : 0; if (!len || len > LONGEST) return null; }
  const notes = []; for (let k = 0; k * src.len < len; ++k) src.notes.forEach((n, i) => { const s = n.s + k * src.len; if (s < len) notes.push({ ...n, s, n: all[k][i] }); });
  return { len, notes };
}

/** the notes as the hand left them, by the pattern they are in now: { out: what was made of them, prog: over these chords, src } */
let kept = new Map();
const keyOf = (t, p) => t + ':' + p, sum = p => p.len + JSON.stringify(p.notes);
const forget = () => { if (kept.size) kept = new Map(); };

/** the ops that take the notes along after an edit of the chords */
function after(was, s) {
  const lock = L(), ops = [], old = places(was), place = places(s), next = new Map(kept);
  s.tracks.forEach((tr, t) => {
    if (!goes(tr)) return;
    const D = stepOf(tr), byPattern = new Map();
    // each scene by itself: they may play one pattern over different chords
    s.scenes.forEach((sc, k) => {
      const p = sc.pats?.[t], pat = tr.patterns[p], own = progOf(s, sc), over = heardOf(progOf(was, was.scenes[k])), prog = heardOf(own), changed = prog !== over; if (!pat || !pat.notes.length) return;
      const list = byPattern.get(p) || byPattern.set(p, []).get(p), at0 = place.get(sc.id);
      // (a part of the song that is not laid down anywhere goes with one that is, over the same chords)
      if (!changed || turns(pat)) { list.push({ k, made: null }); return; }
      if (!at0) { list.push({ k, prog, idle: true }); return; }
      const at = { ...at0, prog: own };
      const known = kept.get(keyOf(t, p)), fresh = !known || known.out !== sum(pat) || known.prog !== over;
      const src = fresh ? { len: pat.len, notes: pat.notes.filter(n => n.s < pat.len), over: Array.from({ length: Math.max(1, pat.len) }, (_, q) => lock.chordFor(was, tr, (old.get(sc.id) || at).at + q * D)) } : known.src;
      // (what is not only notes keeps its length: words, variants, lanes and a score are laid along it)
      const bare = !(pat.subs || []).length && !(pat.lanes || []).length && !(pat.srcs || []).length && !tr.lyric && !(tr.voice && tr.words) && !src.notes.some(n => n.c);
      const made = under(s, tr, src, at), whole = made && (bare || made.len === pat.len && src.len === pat.len && made.notes.every((n, i) => squares(pat, n) === squares(pat, src.notes[i])));
      // (what lies past the end is not heard, and stays there)
      const past = pat.notes.filter(n => n.s >= pat.len);
      list.push(whole ? { k, src, prog, apart: past.length > 0 && made.len > pat.len, made: made.len > pat.len ? made : { len: made.len, notes: made.notes.concat(past.filter(n => n.s >= made.len)) } } : { k, src, prog, made: null });
    });
    let many = tr.patterns.length;
    for (const [p, list] of byPattern) {
      const pat = tr.patterns[p], forms = [], asIs = q => !q.made || q.made.len === pat.len && same(q.made.notes, pat.notes);
      for (const q of list) if (!q.idle) { let f = forms.find(x => asIs(x) && asIs(q) || same(x.made, q.made)); if (!f) forms.push(f = { ...q, ks: [] }); if (!f.src) Object.assign(f, { src: q.src, prog: q.prog }); f.ks.push(q.k); }
      for (const q of list) if (q.idle) { let f = forms.find(f => f.prog === q.prog) || forms.find(asIs); if (!f && forms.length) forms.push(f = { made: null, ks: [] }); f?.ks.push(q.k); }
      // (whoever keeps the notes keeps the pattern; so does what lies past the end of it)
      forms.sort((a, b) => Number(asIs(b)) - Number(asIs(a))); if (forms[0]?.apart) forms.unshift({ made: null, ks: [] });
      // (room for all of them, or everything stays: half of it would be another part's music)
      if (many + forms.length - 1 > MOST) { const q = list.find(x => x.src); if (q) next.set(keyOf(t, p), { out: sum(pat), src: q.src, prog: q.prog }); continue; }
      forms.forEach((f, j) => {
        if (asIs(f)) { if (f.src) next.set(keyOf(t, p), { out: sum(pat), src: f.src, prog: f.prog }); return; }
        let to = p;
        if (j) { to = many++; ops.push(O().insert(['tracks', t, 'patterns'], to, { ...O().clone(pat), len: f.made.len, notes: O().clone(f.made.notes) })); for (const k of f.ks) ops.push(O().set(['scenes', k, 'pats', t], to)); }
        else { if (f.made.len !== pat.len) ops.push(O().set(['tracks', t, 'patterns', p, 'len'], f.made.len)); if (!same(f.made.notes, pat.notes)) ops.push(O().set(['tracks', t, 'patterns', p, 'notes'], O().clone(f.made.notes))); }
        next.set(keyOf(t, to), { out: sum(f.made), src: f.src, prog: f.prog });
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

root.S88ChordMove = { after, forget, doubled, goes };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88ChordMove;
})(typeof window !== 'undefined' ? window : globalThis);
