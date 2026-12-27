// The piece as a composer has it: two hands, bars counted from 1 in the song's own metre, and nothing else to know. What a
// pattern, a section or a scene is stays below (os/doc/piece.js). A line of notes is written as for phrase.put
// (os/music/phrase.js); here each hand has its line, and a bar is as long as the metre says.
//   score.begin   an empty piece: metre, key, tempo, a sound for two hands
//   score.write   a line for the right hand, the left, or both, at a bar
//   score.copy    bars again somewhere else, moved by steps of the scale if wanted (a sequence)
//   score.change  bars moved, turned upside down or backwards, doubled by a third, emptied
//   score.under   a left hand for a tune: chords that are given, or found
//   score.quicken long notes made into quicker lines
//   score.shade   soft and loud, the first beat of a bar, the tune over what goes with it
//   score.read    bars as the line they would be written with
// Each is one step to undo, says what it did, and what goes well after it (docs/GRAPH.md, "Help").
(function () {
'use strict';
const C = window.S88C, O = window.S88Ops, M = window.S88, Host = window.S88Host, L = window.S88L, A = window.S88App;
const U = window.S88State.U, E = window.S88Edits, P = window.S88Phrase, Q = window.S88Piece, Acc = window.S88Accompany;
const LOUD = /** @type {Record<string, number>} */ ({ ppp: 24, pp: 36, p: 50, mp: 64, mf: 78, f: 94, ff: 110, fff: 124 });
const NONE = 'Drums have no hands. Choose a track that plays notes';
const HANDS = ['right', 'left', 'both'], EACH = /** @type {Record<string, number>} */ ({ eighths: 2, sixteenths: 1 });
const WAYS = ['up', 'down', 'octave', 'step', 'flip', 'reverse', 'third', 'sixth', 'empty'];
/** @typedef {Record<string, any>} Args */

// ======================================================================= what it is about
const keyOf = (/** @type {any} */ s) => ({ key: s.key | 0, scale: String(s.scale || 'MAJOR') });
const count = (/** @type {number} */ n, /** @type {string} */ one) => n + ' ' + one + (n === 1 ? '' : 's');
const line0 = '~';
const named = (/** @type {{ from: number, to: number }} */ w) => (w.from === w.to ? 'Bar ' + w.from : `Bars ${w.from} to ${w.to}`);
/** the tracks a command is for @param {any} s @param {Args} a @param {string} [other] the hand meant when none is said @returns {{ hand: string, t: number }[]} */
function parts(s, a, other = 'both') {
  if (a.t != null) return [{ hand: s.tracks[a.t]?.name || 'track', t: a.t }];
  const h = Q.hands(s, U.track), hand = a.hand || other;
  return [{ hand: 'right', t: h.right }, { hand: 'left', t: h.left }].filter(x => x.t >= 0 && (hand === 'both' || hand === x.hand));
}
/** the bars, the hands and their notes, or why not @param {any} s @param {Args} a @param {string} [other] @returns {any} */
function about(s, a, other) {
  const w = Q.span(s, a.bars), on = parts(s, a, other);
  if (w.why) return { why: w.why };
  if (a.hand && !HANDS.includes(a.hand)) return { why: 'A hand is right, left or both' };
  if (!on.length || !s.tracks[on[0].t]) return { why: a.hand === 'left' && Q.hands(s, U.track).right >= 0 ? 'There is no left hand yet' : NONE };
  if (s.tracks[on[0].t].mode === 3) return { why: 'A drum track has no hands' };
  if (w.from > Q.bars(s)) return { why: `The piece has ${count(Q.bars(s), 'bar')}` };
  const l = on.map(x => ({ ...x, notes: Q.notes(s, x.t, w.a, w.b) }));
  return { ...w, m: Q.metre(s), k: keyOf(s), parts: l, some: l.some(x => x.notes.length) };
}
const empty = (/** @type {any} */ x) => x.why || (x.some ? '' : `${named(x)} ${x.from === x.to ? 'has' : 'have'} no notes${x.parts.length === 1 ? ` in the ${x.parts[0].hand} hand` : ''}`);
/** where there are no notes at all, notes come first @param {any} s @param {Args} [a] @returns {[string, Args] | null} */
const first = (s, a = {}) => { const x = about(s, a); return x.why || x.some ? null : ['score.write', { bar: x.from, [a.hand === 'left' ? 'left' : 'right']: a.hand === 'left' ? 'c3 g3' : 'c5 e5 g5' }]; };
/** what was written, said; and the changes @param {{ ops: Op[], why?: string }} r @param {string} says */
const done = (r, says) => { if (r.why) { Host.say(r.why); return false; } if (r.ops.length) Host.say(says); return r.ops; };
/** the chords of the song from one step to another, as the sections have them one after another @param {any} s @param {number} a @param {number} b
 * @returns {{ s: number, l: number, chord: any }[]} */
function lane(s, a, b) {
  /** @type {{ s: number, l: number, chord: any }[]} */ const out = [];
  let from = 0;
  s.sections.forEach((/** @type {any} */ q, /** @type {number} */ k) => {
    const end = from + q.bars * (q.repeat || 1) * 16, id = E.sceneOf(s, k)?.prog, l = (s.progs.find((/** @type {any} */ p) => p.id === id) || {}).chords || [];
    for (let at = from, i = 0; l.length && at < end && at < b; ++i) {
      const c = l[i % l.length], next = Math.min(end, at + c.beats * 4), lo = Math.max(a, at), hi = Math.min(b, next);
      if (hi > lo) out.push({ s: lo, l: hi - lo, chord: c });
      at = next;
    }
    from = end;
  });
  return out;
}
/** chords written over a stretch of the song: each section there has a sequence of its own, and keeps what it had around them
 * @param {{ s: any, add: (l: Op[]) => any }} d @param {{ s: number, l: number, chord: any }[]} spans */
function layChords(d, spans) {
  if (!spans.length) return;
  const a = spans[0].s, z = spans[spans.length - 1], b = z.s + z.l;
  let from = 0;
  for (let k = 0; k < d.s.sections.length; ++k) {
    const q = d.s.sections[k], start = from, end = from + q.bars * (q.repeat || 1) * 16, scene = E.sceneOf(d.s, k), i = E.sceneIndex(d.s, scene.id);
    from = end;
    if (end <= a || start >= b) continue;
    const all = [...lane(d.s, start, Math.max(start, a)), ...spans.filter(x => x.s < end && x.s + x.l > start), ...lane(d.s, Math.min(end, b), end)];
    // (what is said of no chord yet goes on with the one before; before the first there is that one already)
    const chords = all.map((x, n) => { const s0 = n ? Math.max(start, x.s) : start, next = all[n + 1]; return { ...x.chord, beats: ((next ? next.s : end) - s0) / 4 }; }).filter(x => x.beats >= 0.25);
    const now = d.s.progs.findIndex((/** @type {any} */ p) => p.id === scene.prog), own = now >= 0 && d.s.scenes.every((/** @type {any} */ x) => x === scene || x.prog !== scene.prog);
    if (own) d.add([O.set(['progs', now, 'chords'], chords)]);
    else if (d.s.progs.length < 64) {
      let n = 1;
      while (d.s.progs.some((/** @type {any} */ p) => p.id === 'p' + n)) ++n;
      d.add([O.insert(['progs'], d.s.progs.length, { id: 'p' + n, name: scene.name, chords }), O.set(['scenes', i, 'prog'], 'p' + n)]);
    }
  }
  const text = window.S88Chords.toText(d.s.progs[0].chords), bars = Math.max(1, Math.min(16, Math.round((d.s.progs[0].chords[0]?.beats || 8) / 4)));
  if (d.s.prog?.text !== text || d.s.prog?.bars !== bars) d.add([O.set(['prog'], { text, bars })]);
}
/** a left hand made where there is none: a track that plays the same instrument @param {any} s @param {number} right @returns {{ s: any, ops: Op[], t: number, why?: string }} */
function withLeft(s, right) {
  const d = Q.draft(s), t = s.tracks.length, one = s.tracks[right];
  d.add(E.addTrack(s, { name: 'LEFT HAND', mode: 0, patch: O.clone(one.patch) }));
  if (d.s.tracks.length === t) return { s, ops: [], t: -1, why: 'The song has all its tracks. Remove one for the left hand' };
  d.add(E.playInto(d.s, t, right));
  return { s: d.s, ops: d.ops, t };
}

// ======================================================================= the plans: what each would write, or why not
/** @param {any} s @param {Args} a @returns {any} */
function writing(s, a) {
  const m = Q.metre(s), k = keyOf(s), from = a.bar ?? 1, at = (from - 1) * m.bar;
  if (from < 1) return { why: 'Bars count from 1' };
  if (!a.right && !a.left && !a.notes) return { why: 'Write a line for the right hand or the left: right="g4 b4 d5"' };
  const on = a.t != null ? a.t : Q.hands(s, U.track).right;
  if (on < 0 || !s.tracks[on] || s.tracks[on].mode === 3) return { why: NONE };
  /** @type {{ hand: string, notes: any[], steps: number }[]} */ const lines = [];
  for (const [hand, text] of /** @type {[string, string][]} */ ([['right', a.right ?? a.notes], ['left', a.left]])) {
    if (!text) continue;
    const r = P.read(text, { ...k, bar: m.bar, oct: hand === 'left' ? 3 : 4 });
    if (!r.ok) return { why: `${hand === 'left' ? 'Left' : 'Right'} hand, bar ${from + (r.bar || 1) - 1}: ${String(r.error).toLowerCase()}` };
    lines.push({ hand, notes: r.notes.map(n => ({ ...n, s: n.s + at })), steps: r.steps });
  }
  return { from, at, on, m, lines, bars: Math.max(...lines.map(l => l.steps)) / m.bar };
}
/** a line that was read, changed and written again: a note that reads as it did stays itself, with how loud it is and how it was
 * played @param {any} s @param {number} t @param {any[]} notes @param {any} w @param {number} steps */
function kept(s, t, notes, w, steps) {
  const own = Q.notes(s, t, w.at, w.at + steps).map(n => ({ n, q: Math.round(n.s) })), k = keyOf(s);
  if (!own.length) return notes;
  const r = P.read(line(own.map(x => x.n), { a: w.at, b: w.at + steps, from: w.from, to: w.from + steps / w.m.bar - 1, m: w.m, k }), { ...k, bar: w.m.bar });
  if (!r.ok) return notes;
  /** what the line makes of each @type {Map<string, any>} */ const was = new Map();
  for (const x of r.notes) {
    const near = own.filter(o => o.n.n === x.n && Math.abs(o.n.s - w.at - x.s) < 1).sort((o, q) => Math.abs(o.n.s - w.at - x.s) - Math.abs(q.n.s - w.at - x.s))[0];
    if (near) was.set([x.s, x.n, x.l].join(), near.n);
  }
  return notes.map(x => was.get([x.s - w.at, x.n, x.l].join()) || x);
}
/** @param {any} s @param {Args} a */
const write = (s, a) => {
  const w = writing(s, a), d = Q.draft(s);
  let left = a.t != null ? -1 : Q.hands(s, U.track).left;
  if (w.lines.some((/** @type {any} */ l) => l.hand === 'left') && left < 0) { const n = withLeft(s, w.on); if (n.why) return done({ ops: [], why: n.why }, ''); d.add(n.ops); left = n.t; }
  for (const l of w.lines) {
    const t = l.hand === 'left' ? left : w.on, r = Q.put(d.s, [{ t, notes: kept(d.s, t, l.notes, w, l.steps) }], w.at, w.at + l.steps);
    if (r.why) return done(r, '');
    d.add(r.ops);
  }
  const who = (/** @type {string} */ hand) => (left < 0 ? s.tracks[w.on].name : `the ${hand} hand`);
  const n = w.lines.map((/** @type {any} */ l) => `${count(l.notes.length, 'note')} in ${who(l.hand)}`).join(', ');
  return done({ ops: d.ops }, `${named({ from: w.from, to: w.from + w.bars - 1 })}: ${n}`);
};
/** @param {any} s @param {Args} a */
const copying = (s, a) => {
  const x = about(s, a), no = empty(x);
  if (no) return { why: no };
  if (a.into && (!['right', 'left'].includes(a.into) || x.parts.length !== 1 || a.t != null)) return { why: 'Say which hand is copied into the other: hand="right" into="left"' };
  const to = a.to ?? x.to + 1, n = x.to - x.from + 1, times = a.times ?? 1;
  if (to < 1 || times < 1 || times > 16) return { why: 'Copy to a bar from 1 on, 1 to 16 times' };
  return { ...x, to, n, times };
};
/** notes as a change leaves them @type {Record<string, (l: any[], by: number | undefined, k: { key: number, scale: string }, w: { a: number, b: number }) => any[]>} */
const CHANGE = {
  up: (l, by) => P.transpose(l, by ?? 1), down: (l, by) => P.transpose(l, -(by ?? 1)), octave: (l, by) => P.transpose(l, 12 * (by ?? 1)),
  step: (l, by, k) => P.diatonic(l, by ?? 1, k.key, k.scale), flip: (l, _, k) => P.invert(l, k.key, k.scale), reverse: (l, _, __, w) => P.retro(l, w.a, w.b - w.a),
  third: (l, _, k) => P.harmonize(l, -2, k.key, k.scale), sixth: (l, _, k) => P.harmonize(l, -5, k.key, k.scale), empty: () => [],
};
/** @param {any} s @param {Args} a */
const harmony = (s, a) => {
  const x = about(s, { ...a, t: undefined, hand: 'right' });
  if (x.why) return x;
  // (no bars said: as far as the tune goes, or the chords)
  const ends = a.bars != null ? x.to : a.chords ? Infinity : Math.max(1, ...x.parts[0].notes.map((/** @type {any} */ q) => Math.ceil((q.s + q.l) / x.m.bar))), n = Math.min(ends, x.to) - x.from + 1;
  if (a.style && !Acc.STYLES.includes(a.style)) return { why: 'A style is ' + Acc.STYLES.join(', ') };
  if (!a.chords && !x.some) return { why: empty(x) + '. Write the tune first, or say the chords' };
  const c = a.chords ? Acc.chords(a.chords) : { bars: Acc.harmonise(x.parts[0].notes, { from: x.a, bars: n, bar: x.m.bar, beat: x.m.beat, ...x.k }) };
  if ('error' in c && c.error) return { why: c.error };
  if (c.bars.length !== n && a.bars != null) return { why: `${count(c.bars.length, 'bar')} of chords for ${count(n, 'bar')}` };
  return { ...x, chords: c.bars, b: x.a + c.bars.length * x.m.bar, to: x.from + c.bars.length - 1 };
};
/** a sound by its name in the library, or a General MIDI instrument by some of its name @param {string} text @returns {any} */
function soundOf(text) {
  const G = window.S88GmTable, named = L.presetNamed('patches', text || 'Grand piano, model');
  if (named) return named;
  const want = text.toLowerCase().split(/\W+/).filter(Boolean), says = (/** @type {any} */ e) => `${e.name} ${e.label} ${e.preset || ''}`.toLowerCase();
  const e = want.length && G.entries.find((/** @type {any} */ x) => want.every(w => says(x).includes(w)));
  return e ? G.patch(e.prog, { patches: L.presets.patches, name: e.name }) : null;
}
/** a key in words: G, Em, F# minor, D dorian @param {string} text @returns {{ key: number, scale: string } | null} */
function readKey(text) {
  const m = /^\s*([A-Ga-g])(#|b)?\s*(m|min|minor|maj|major|[a-z ]+)?\s*$/.exec(text), c = m && Acc.chord(m[1].toUpperCase() + (m[2] || ''));
  if (!m || !c) return null;
  const word = (m[3] || 'major').trim().toUpperCase(), scale = /^(M|MIN|MINOR)$/.test(word) ? 'MINOR' : /^MAJ/.test(word) ? 'MAJOR' : word;
  return M.SCALE_NAMES.includes(scale) ? { key: c.root, scale } : null;
}
const readMeter = (/** @type {string} */ text) => { const m = /^\s*(\d+)\s*\/\s*(1|2|4|8|16)\s*$/.exec(text); return m && +m[1] >= 1 && +m[1] <= 32 ? { num: +m[1], den: +m[2] } : null; };
/** @param {Args} a */
const beginning = a => (a.meter && !readMeter(a.meter) ? 'A metre is written 3/4, 4/4 or 6/8' : a.key && !readKey(a.key) ? 'A key is written G, Em or D dorian' : a.bpm != null && !(a.bpm >= 1 && a.bpm <= 1000) ? 'A tempo is 1 to 1000 beats a minute' : a.bars != null && !(a.bars >= 1 && a.bars <= 64) ? 'A piece begins with 1 to 64 bars' : '');

// ======================================================================= the commands
const WHERE = { bars: 'str|int?', hand: 'str?', t: 'int?' };
C.about({
  'score.bars': { tip: 'Which bars, from 1: 9 or 9-16. None: all of them' }, 'score.hand': { tip: 'Which hand', choices: HANDS }, 'score.t': { tip: 'A track by itself, from 0, in the place of a hand' },
  'score.begin.bars': { tip: 'How many bars it begins with', min: 1, max: 64 }, 'score.meter': { tip: 'The metre: 3/4' }, 'score.key': { tip: 'The key: G, Em, D dorian' }, 'score.bpm': { tip: 'The tempo', min: 1, max: 1000 }, 'score.name': { tip: 'What it is called' },
  'score.sound': { tip: 'What both hands play: a General MIDI instrument by name' }, 'score.bar': { tip: 'The bar it starts at, from 1', min: 1 }, 'score.right': { tip: 'The right hand’s notes, | between bars: d5 [g5 a5] b5 | c6@3' }, 'score.left': { tip: 'The left hand’s notes, written the same way' },
  'score.notes': { tip: 'The notes for the track t' }, 'score.to': { tip: 'The bar it goes to. None: right after', min: 1 }, 'score.times': { tip: 'How many times', min: 1, max: 16 }, 'score.copy.step': { tip: 'Each copy moved by so many steps of the scale' },
  'score.into': { tip: 'The hand that has the copy, when it is not the same: an octave away', choices: ['right', 'left'] },
  'score.how': { tip: 'What to do with them', choices: WAYS }, 'score.by': { tip: 'By how much: semitones, octaves or steps' }, 'score.chords': { tip: 'A chord a bar: G C F#dim Bm, or G | C D | Em. None: found from the tune' }, 'score.style': { tip: 'How the left hand plays them', choices: Acc.STYLES },
  'score.each': { tip: 'How quick', choices: Object.keys(EACH) }, 'score.beat': { tip: 'Only the notes on this beat of each bar, from 1', min: 1 }, 'score.from': { tip: 'How loud it begins', choices: Object.keys(LOUD) }, 'score.shade.to': { tip: 'How loud it ends. None: as it began', choices: Object.keys(LOUD) },
  'score.arch': { tip: 'Up to the louder end two thirds of the way, and back' }, 'score.every': { tip: 'The same shape again every so many bars', min: 1 },
  'score.accent': { tip: 'The first beat of each bar a little stronger' },
});
const some = (/** @type {() => number} */ r, /** @type {any[]} */ l) => l[Math.floor(r() * l.length)];
// ---- the base stays alive: chords that were laid under a tune can be changed one by one, or played another way, and what somebody
// has changed by hand in it is kept. Nothing is remembered for that: a bar that is as a style lays it is of that style
/** the chords of each bar, by the lane @param {any} s @param {{ bar: number }} m @returns {any[][]} */
const named1 = (s, m) => Array.from({ length: Q.bars(s) }, (_, b) => lane(s, b * m.bar, (b + 1) * m.bar).map(x => Acc.chord(window.S88Chords.toText([x.chord]).trim())).filter(Boolean));
/** the left hand of all bars in a style. Bars without a chord break the line @param {any} s @param {any[][]} bars @param {string} style @param {any[]} tune */
function laid(s, bars, style, tune) {
  const m = Q.metre(s), k = keyOf(s), /** @type {any[]} */ out = [];
  for (let a = 0; a < bars.length;) {
    if (!bars[a].length) { ++a; continue; }
    let z = a; while (z < bars.length && bars[z].length) ++z;
    out.push(...Acc.under(bars.slice(a, z), { from: a * m.bar, bar: m.bar, beat: m.beat, style, tune, ...k }));
    a = z;
  }
  return out;
}
const same = (/** @type {any[]} */ x, /** @type {any[]} */ y) => { const f = (/** @type {any[]} */ l) => l.map(n => [Math.round(n.s * 100), n.n % 12, Math.round(n.l * 10)].join()).sort().join(' '); return x.length === y.length && x.length > 0 && f(x) === f(y); };
/** the style that each bar of the left hand is laid in, or '' for one that somebody wrote or changed @param {any} s @returns {string[]} */
function styles(s) {
  const h = Q.hands(s, U.track), m = Q.metre(s), end = Q.long(s), bars = named1(s, m);
  if (h.left < 0) return bars.map(() => '');
  const left = Q.notes(s, h.left, 0, end), tune = Q.notes(s, h.right, 0, end), of = (/** @type {any[]} */ l, /** @type {number} */ b) => l.filter(n => n.s >= b * m.bar && n.s < (b + 1) * m.bar);
  const ways = /** @type {[string, any[]][]} */ (Acc.STYLES.flatMap((/** @type {string} */ st) => [tune, []].map(t => [st, laid(s, bars, st, t)])));
  return bars.map((_, b) => { const mine = of(left, b); return mine.length ? (ways.find((/** @type {any} */ w) => same(mine, of(w[1], b))) || [''])[0] : ''; });
}
/** the style that most of it is in @param {any} s */
const usual = s => { const l = styles(s).filter(Boolean); return l.sort((a, b) => l.filter(x => x === b).length - l.filter(x => x === a).length)[0]; };
/** what is asked of the base, or why not @param {any} s @param {Args} a @returns {any} */
function rebase(s, a) {
  const h = Q.hands(s, U.track), x = about(s, { bars: a.bars });
  if (x.why) return x;
  if (h.left < 0 || h.right < 0) return { why: 'There is no left hand yet. Put chords under the tune first' };
  if (!a.chords && !a.style) return { why: 'Say a chord, or a style' };
  if (a.style && !Acc.STYLES.includes(a.style)) return { why: 'A style is ' + Acc.STYLES.join(', ') };
  const bars = named1(s, x.m), n = x.to - x.from + 1;
  if (bars.slice(x.from - 1, x.to).some(l => !l.length)) return { why: `${named(x)} ${n === 1 ? 'has' : 'have'} no chords to change. Put chords under the tune first` };
  const c = a.chords ? Acc.chords(a.chords) : null;
  if (c?.error) return { why: c.error };
  if (c && c.bars.length !== n) return { why: `${count(c.bars.length, 'bar')} of chords for ${count(n, 'bar')}` };
  return { ...x, left: h.left, right: h.right, bars, next: bars.map((l, b) => (c && b >= x.from - 1 && b < x.to ? c.bars[b - x.from + 1] : l)) };
}
/** @param {any} s @param {Args} a */
function relay(s, a) { // (what it gives: { ops, why?, x })
  const x = rebase(s, a), d = Q.draft(s), m = x.m, end = Q.long(s), was = styles(s), tune = Q.notes(s, x.right, 0, end), left = Q.notes(s, x.left, 0, end);
  /** @type {Record<string, any[]>} */ const made = {};
  const as = (/** @type {string} */ st) => (made[st] ||= laid(s, x.next, st, tune));
  for (let b = 0; b < x.next.length; ++b) {
    const lo = b * m.bar, hi = lo + m.bar, here = b >= x.from - 1 && b < x.to, mine = left.filter((/** @type {any} */ n) => n.s >= lo && n.s < hi), st = here && a.style || was[b];
    if (!st && !(here && a.chords)) continue;
    const c = x.next[b].at(-1), near = (/** @type {number} */ n) => { for (let q = 0; q < 7; ++q) for (const w of [n - q, n + q]) if (c.tones.some((/** @type {number} */ t) => (c.root + t - w) % 12 === 0)) return w; return n; };
    // (a bar that is as it was laid is laid again; one with a hand in it keeps its shape, and goes to the nearest notes of the new chord)
    const v = mine.length ? Math.round(mine.reduce((/** @type {number} */ q, /** @type {any} */ n) => q + n.v, 0) / mine.length) : 90;
    const notes = st ? as(st).filter(n => n.s >= lo && n.s < hi).map(n => ({ ...n, v })) : mine.map((/** @type {any} */ n) => ({ ...n, n: near(n.n) }));
    const r = Q.put(d.s, [{ t: x.left, notes }], lo, hi);
    if (r.why) return { ops: [], why: r.why, x };
    d.add(r.ops);
  }
  if (a.chords) layChords(d, x.next.slice(x.from - 1, x.to).flatMap((/** @type {any[]} */ l, /** @type {number} */ i) => l.map((q, j) => ({ s: x.a + i * m.bar + j * m.bar / l.length, l: m.bar / l.length, chord: { ...window.S88Chords.fromText(q.name, 1, s)[0] } }))));
  return { ops: d.ops, x };
}
/** a bar where the tune leans on notes that its chord has not, and the chord of the key that has them @param {any} s @returns {any} */
function rubs(s) {
  const h = Q.hands(s, U.track), m = Q.metre(s), k = keyOf(s), tune = Q.notes(s, h.right, 0, Q.long(s)), bars = named1(s, m);
  if (P.scaleOf(0, k.scale).length !== 7) return null;
  for (let b = 0; b < bars.length; ++b) {
    if (bars[b].length !== 1) continue;
    const l = tune.filter((/** @type {any} */ n) => n.s >= b * m.bar && n.s < (b + 1) * m.bar).map((/** @type {any} */ n) => ({ n: n.n, w: n.l * (n.s % m.bar === 0 ? 2 : n.s % m.beat === 0 ? 1.3 : 0.5) })), all = l.reduce((/** @type {number} */ v, /** @type {any} */ n) => v + n.w, 0);
    if (!all) continue;
    const fits = (/** @type {any} */ c) => l.reduce((/** @type {number} */ v, /** @type {any} */ n) => v + (c.tones.some((/** @type {number} */ t) => (c.root + t - n.n) % 12 === 0) ? n.w : 0), 0) / all;
    const now = fits(bars[b][0]), best = Acc.inKey(k.key, k.scale).filter((/** @type {any} */ c) => c.tones[2] === 7).map((/** @type {any} */ c) => ({ c, f: fits(c) })).sort((/** @type {any} */ p, /** @type {any} */ q) => q.f - p.f)[0];
    if (now < 0.4 && best && best.f - now > 0.4) return { bar: b + 1, was: bars[b][0].name, chord: best.c.name, note: P.name(l.sort((/** @type {any} */ p, /** @type {any} */ q) => q.w - p.w)[0].n, s.key, s.scale).replace(/-?\d+$/, '').toUpperCase() };
  }
  return null;
}
/** four chords to begin over, in the key @param {any} s */
function begins(s) { const l = Acc.inKey(s.key, s.scale).map((/** @type {any} */ c) => c.name), minor = l[0].endsWith('m'), four = l.length === 7 ? (minor ? [0, 5, 2, 6] : [0, 3, 4, 0]).map(i => l[i]) : []; return four.length ? Array.from({ length: Q.bars(s) }, (_, b) => four[b % 4]).join(' ') : ''; }
/** something to write over, offered @param {any} s */
const base = s => { const m = Q.metre(s); return { command: 'score.under', args: { bars: `1-${Q.bars(s)}`, chords: begins(s), style: m.bar / m.beat === 3 ? 'waltz' : 'broken' }, why: 'Something to play over. It is only a start: every chord in it can be changed as you go' }; };
/** when what is heard is to stop @type {any} */ let ending = 0;
/** the bars said, or the two that the last note was written in; null: there are none @param {any} s @param {string} [bars] @returns {[number, number] | null} */
function near(s, bars) {
  const m = Q.metre(s), all = Q.bars(s);
  if (bars) { const q = /^(\d+)(?:-(\d+))?$/.exec(String(bars)); if (!q) return null; const a = +q[1], b = +(q[2] || q[1]); return a >= 1 && b >= a && b <= all ? [a, b] : null; }
  // (the hand in front, else the other one)
  const k = U.arrange?.at || 0, sec = s.sections[k], h = Q.hands(s, U.track), last = [U.track, h.left, h.right].map(t => sec && s.tracks[t]?.patterns?.[E.sceneOf(s, k)?.pats[t] ?? -1]?.notes?.at(-1)).find(Boolean);
  if (!last) return null;
  const from = s.sections.slice(0, k).reduce((/** @type {number} */ v, /** @type {any} */ q) => v + q.bars * 16, 0), b = Math.floor((from + last.s) / m.bar), a = b - b % 2;
  return [a + 1, Math.min(all, a + 2)];
}
C.defs('global', [
  { id: 'score.begin', args: { meter: 'str?', key: 'str?', bpm: 'num?', bars: 'int?', sound: 'str?', name: 'str?' }, label: 'BEGIN A PIECE', icon: 'newdoc',
    tip: 'An empty piece for two hands on one instrument, in a metre, a key and a tempo. Undo brings the last song back',
    words: ['new', 'start', 'compose', 'piano', 'two hands', 'minuet', 'waltz', 'song', 'empty'], spares: ['song.meter', 'song.key', 'song.scale', 'song.bpm', 'track.playsInto'],
    examples: [{ say: 'a minuet in G', args: { meter: '3/4', key: 'G', bpm: 112, bars: 8 } }, { say: 'a nocturne in E minor', args: { meter: '6/8', key: 'Em', bpm: 60 } }],
    when: (c, a) => !beginning(a), whyNot: (c, a) => beginning(a), gen: (c, r) => ({ meter: some(r, ['3/4', '4/4', '6/8']), key: some(r, ['C', 'G', 'Em']), bars: 8 }),
    next: c => [...begins(c.s) ? [base(c.s)] : [], { command: 'score.write', args: { bar: 1 }, ask: ['right'], why: 'Or begin with the tune: two or four bars for the right hand' }],
    run: async (c, a) => {
      const s = O.clone(A.INIT.song()), m = readMeter(a.meter || '4/4') || { num: 4, den: 4 }, k = readKey(a.key || 'C') || { key: 0, scale: 'MAJOR' };
      Object.assign(s, { meter: m, bpm: a.bpm ?? 100, ...k, name: String(a.name || 'NEW PIECE').slice(0, 24) });
      await L.presetsReady('patches');
      const p = soundOf(a.sound || '');
      if (!p) { Host.say(`No instrument is called ${a.sound}`); return false; }
      const n = Math.ceil((a.bars ?? 8) / Q.unit(s)) * Q.unit(s), len = Q.metre(s).bar;
      const hand = (/** @type {string} */ title, /** @type {number} */ i) => ({ ...M.newTrack(i, { patch: M.patch(O.clone(p.patch || p)) }), name: title, mode: 0, midiCh: i + 1, follow: 'OFF' }); // (written as it sounds: a chord put over it moves nothing)
      s.tracks = [hand('RIGHT HAND', 0), hand('LEFT HAND', 1)];
      s.tracks[1].playsInto = 0;
      s.sections = []; s.scenes = []; s.progs = [{ id: 'p1', name: 'CHORDS', chords: [] }]; s.prog = { text: '', bars: 2 };
      for (let at = 0; at < n; at += 8) {
        const l = Math.min(8, n - at), id = 's' + (s.scenes.length + 1), title = `BARS ${at + 1}-${at + l}`;
        s.scenes.push({ id, name: title, color: 't' + (s.scenes.length % 8), pats: s.tracks.map(() => s.scenes.length), prog: s.progs?.[0]?.id || '' });
        s.sections.push({ scene: id, bars: l * len / 16 });
        for (const tr of s.tracks) { if (!at) tr.patterns = []; tr.patterns.push(E.newPattern(title, l * len)); }
      }
      s.curScene = 0; U.track = 0; U.arrange.at = 0;
      Host.say(`${s.name}: ${count(n, 'bar')} of ${m.num}/${m.den} in ${M.NOTE_NAMES[s.key]} ${s.scale.toLowerCase()}, for two hands`);
      return [O.set([], window.S88Schema.migrate(s))];
    } },
  { id: 'score.hear', args: { bars: 'str?' }, label: (c, a) => { const b = near(c.s, a.bars); return b ? `HEAR ${b[0] === b[1] ? 'BAR ' + b[0] : `BARS ${b[0]}-${b[1]}`}` : 'HEAR IT'; }, icon: 'play', keys: ['alt+space'], goes: true,
    tip: 'Play the bars just written, once, and stop', words: ['listen', 'play', 'check', 'phrase', 'again'], examples: [{ say: 'the first four bars', args: { bars: '1-4' } }],
    when: (c, a) => !!near(c.s, a.bars), whyNot: (c, a) => a.bars ? 'Bars are written 3 or 1-4, and are in the song' : 'Nothing is written yet', gen: () => ({}),
    run: (c, a) => {
      const [from, to] = /** @type {[number, number]} */ (near(c.s, a.bars)), bar = Q.metre(c.s).bar;
      C.exec('transport.from', { bar: (from - 1) * bar / 16 });
      clearTimeout(ending);
      const mine = ending = setTimeout(() => { if (mine === ending && M.transport?.playing) C.exec('transport.stop', {}); }, (to - from + 1) * bar * 15000 / c.s.bpm);
    } },
  { id: 'score.write', args: { bar: 'int?', right: 'str?', left: 'str?', notes: 'str?', t: 'int?' }, label: 'WRITE NOTES', icon: 'pencil', writes: ['tracks', 'scenes', 'sections'],
    tip: 'A line of notes for the right hand, the left, or both, from a bar on. Bars that are not there yet are made', words: ['compose', 'melody', 'tune', 'type', 'enter', 'add notes', 'piano', 'both hands', 'left hand', 'right hand', 'bass'],
    spares: ['note.add', 'phrase.put', 'track.select', 'pattern.new', 'pattern.len', 'section.add', 'cell.set'],
    examples: [{ say: 'a bar for both hands', args: { bar: 1, right: 'd5 [g5 f#5] [g5 a5]', left: 'g3 [b3 d4] b3' } }, { say: 'three bars of a tune', args: { bar: 1, right: 'c5 d5 e5 g5 | e5@2 d5@2 | c5@4' } }],
    when: (c, a) => !writing(c.s, a).why, whyNot: (c, a) => writing(c.s, a).why, gen: (c, r) => ({ bar: 1 + Math.floor(r() * 12), right: some(r, ['c5 e5 g5', '[c5 d5] e5 ~', 'c5@3 | d5@3']), ...r() < 0.5 ? { left: 'c3 g3' } : {} }), run: (c, a) => write(c.s, a) },
  { id: 'score.copy', args: { ...WHERE, to: 'int?', times: 'int?', step: 'int?', into: 'str?' }, label: 'COPY BARS', icon: 'dup', writes: ['tracks', 'scenes', 'sections', 'progs', 'prog'],
    tip: 'Bars again somewhere else, in both hands or one. With step, each copy is that many steps of the scale further: a sequence', words: ['repeat', 'again', 'duplicate', 'sequence', 'paste', 'strain'], spares: ['cell.repeat', 'section.own', 'pattern.dup'],
    examples: [{ say: 'say the first eight bars again', args: { bars: '1-8' } }, { say: 'the left hand answers the right, a bar later', args: { bars: '1', to: 2, hand: 'right', into: 'left' } }, { say: 'two bars again, a step lower each time', args: { bars: '1-2', to: 3, times: 3, step: -1, hand: 'right' } }],
    when: (c, a) => !copying(c.s, a).why, whyNot: (c, a) => copying(c.s, a).why, needs: (c, a) => first(c.s, a), gen: (c, r) => ({ bars: '1-2', times: 1 + Math.floor(r() * 2), step: Math.floor(r() * 3) - 1 }),
    run: (c, a) => {
      const x = copying(c.s, a), d = Q.draft(c.s), n = x.n * x.m.bar;
      if (a.into) {
        // (the other hand has it an octave away)
        const h = Q.hands(c.s, U.track), n = a.into === 'left' && h.left < 0 ? withLeft(c.s, h.right) : null, far = a.into === x.parts[0].hand ? 0 : a.into === 'left' ? -12 : 12;
        if (n?.why) return done({ ops: [], why: n.why }, '');
        if (n) d.add(n.ops);
        x.parts = [{ ...x.parts[0], t: n ? n.t : a.into === 'left' ? h.left : h.right, notes: P.transpose(x.parts[0].notes, far) }];
      }
      for (let i = 0; i < x.times; ++i) {
        const at = (x.to - 1 + i * x.n) * x.m.bar, by = (a.step || 0) * (i + 1);
        const r = Q.put(d.s, x.parts.map((/** @type {any} */ p) => ({ t: p.t, notes: (by ? P.diatonic(p.notes, by, x.k.key, x.k.scale) : p.notes).map((/** @type {any} */ q) => ({ ...q, s: q.s - x.a + at })) })), at, at + n);
        if (r.why) return done(r, '');
        d.add(r.ops);
      }
      // (both hands as they are: their chords too)
      if (x.parts.length > 1 && !a.step) for (let i = 0; i < x.times; ++i) layChords(d, lane(c.s, x.a, x.b).map(q => ({ ...q, s: q.s - x.a + (x.to - 1 + i * x.n) * x.m.bar })));
      return done({ ops: d.ops }, `${named({ from: x.to, to: x.to + x.n * x.times - 1 })}: copied from bar ${x.from}${a.step ? ', ' + count(Math.abs(a.step), 'step') + (a.step < 0 ? ' down' : ' up') + (x.times > 1 ? ' each time' : '') : ''}`);
    } },
  { id: 'score.change', args: { ...WHERE, how: 'str', by: 'int?' }, label: 'CHANGE BARS', icon: 'npitch', writes: ['tracks', 'scenes', 'sections'], tip: 'Bars moved up or down, by octaves or steps of the scale, turned upside down or backwards, with a third or a sixth under them, or emptied',
    words: ['transpose', 'invert', 'retrograde', 'octave', 'harmonise', 'thirds', 'sixths', 'delete', 'clear'], spares: ['note.edit', 'note.remove'], examples: [{ say: 'the left hand an octave lower', args: { bars: '1-8', hand: 'left', how: 'octave', by: -1 } }, { say: 'thirds under the tune', args: { bars: 4, hand: 'right', how: 'third' } }],
    when: (c, a) => WAYS.includes(a.how) && !empty(about(c.s, a)), whyNot: (c, a) => (WAYS.includes(a.how) ? empty(about(c.s, a)) : 'It can be ' + WAYS.join(', ')), needs: (c, a) => first(c.s, a), gen: (c, r) => ({ how: some(r, WAYS), bars: 1 }), next: (c, a) => [hear(c.s, Q.span(c.s, a.bars).from)],
    run: (c, a) => {
      const x = about(c.s, a), to = x.parts.map((/** @type {any} */ p) => ({ t: p.t, notes: CHANGE[a.how](p.notes, a.by, x.k, x).filter((/** @type {any} */ q) => q.n >= 0 && q.n <= 127) }));
      return done(Q.put(c.s, to, x.a, Math.min(x.b, Q.long(c.s))), `${named(x)}: ${a.how}${a.by != null ? ' ' + a.by : ''}`);
    } },
  { id: 'score.under', args: { bars: 'str|int?', chords: 'str?', style: 'str?' }, label: 'PUT CHORDS UNDER', icon: 'chord', writes: ['tracks', 'scenes', 'sections', 'progs', 'prog'], tip: 'A left hand for a tune: a chord a bar, played as broken chords, a waltz, alberti, blocks, octaves or a walking bass. Without chords, ones that suit the tune are found',
    words: ['accompany', 'accompaniment', 'harmonise', 'harmonize', 'bass', 'left hand', 'chords', 'waltz', 'alberti'], examples: [{ say: 'a left hand found from the tune', args: { style: 'broken' } }, { say: 'these chords as a waltz', args: { bars: '1-4', chords: 'G C D7 G', style: 'waltz' } }],
    when: (c, a) => !harmony(c.s, a).why, whyNot: (c, a) => harmony(c.s, a).why, needs: (c, a) => first(c.s, a), gen: (c, r) => ({ style: some(r, Acc.STYLES), chords: 'C F G C', bars: '1-4' }),
    run: (c, a) => {
      const x = harmony(c.s, a), d = Q.draft(c.s);
      let t = Q.hands(c.s, U.track).left;
      if (t < 0) { const n = withLeft(c.s, x.parts[0].t); if (n.why) return done({ ops: [], why: n.why }, ''); d.add(n.ops); t = n.t; }
      const notes = Acc.under(x.chords, { from: x.a, bar: x.m.bar, beat: x.m.beat, style: a.style || usual(c.s), tune: x.parts[0].notes, ...x.k }), r = Q.put(d.s, [{ t, notes }], x.a, x.b);
      if (r.why) return done(r, '');
      d.add(r.ops);
      layChords(d, x.chords.flatMap((/** @type {any[]} */ l, /** @type {number} */ i) => l.map((q, j) => ({ s: x.a + i * x.m.bar + j * x.m.bar / l.length, l: x.m.bar / l.length, chord: { ...window.S88Chords.fromText(q.name, 1, c.s)[0] } }))));
      return done({ ops: d.ops }, `${named(x)}: ${x.chords.map((/** @type {any[]} */ l) => l.map(q => q.name).join(' ')).join(' | ')}`);
    } },
  { id: 'score.chord', args: { bars: 'str|int', chords: 'str?', style: 'str?' }, label: (c, a) => (a?.chords && a.bars ? `${a.chords} IN BAR${/-/.test(String(a.bars)) ? 'S' : ''} ${a.bars}` : 'CHANGE THE CHORDS'), icon: 'chord', writes: ['tracks', 'scenes', 'sections', 'progs', 'prog'], tip: 'Another chord under a bar, or another way to play it. The left hand follows, and what you changed in it by hand keeps its shape',
    words: ['swap', 'replace', 'reharmonise', 'other chord', 'base', 'left hand', 'adjust', 'style', 'pattern'], examples: [{ say: 'E minor in bar 4', args: { bars: 4, chords: 'Em' } }, { say: 'bars 5 to 8 as a waltz', args: { bars: '5-8', style: 'waltz' } }],
    when: (c, a) => !rebase(c.s, a).why, whyNot: (c, a) => rebase(c.s, a).why, gen: (c, r) => ({ bars: 1 + Math.floor(r() * 4), ...r() < 0.6 ? { chords: some(r, ['C', 'Em', 'D7', 'F']) } : { style: some(r, Acc.STYLES) } }),
    run: (c, a) => { const r = relay(c.s, a); return done(r, !r.why ? `${named(r.x)}: ${r.x.next.slice(r.x.from - 1, r.x.to).map((/** @type {any[]} */ l) => l.map(q => q.name).join(' ')).join(' | ')}${a.style ? ', ' + a.style : ''}` : ''); } },
  { id: 'score.quicken', args: { ...WHERE, each: 'str?', beat: 'int?' }, label: 'MAKE IT QUICKER', icon: 'ntime', writes: ['tracks', 'scenes', 'sections'], tip: 'Long notes become lines of eighths or sixteenths that arrive at the next note by a step. The last note of a phrase stays long',
    words: ['ornament', 'decorate', 'variation', 'vary', 'faster', 'runs', 'sixteenths', 'eighths', 'embellish', 'complex'], spares: ['note.split', 'sel.split'], examples: [{ say: 'sixteenths on the first beat of the repeat', args: { bars: '9-16', hand: 'right', beat: 1 } }, { say: 'the tune in eighths', args: { hand: 'right', each: 'eighths' } }],
    when: (c, a) => (!a.each || !!EACH[a.each]) && !empty(about(c.s, a, 'right')), whyNot: (c, a) => (a.each && !EACH[a.each] ? 'It can be ' + Object.keys(EACH).join(' or ') : empty(about(c.s, a, 'right'))), needs: (c, a) => first(c.s, a),
    gen: (c, r) => ({ each: some(r, Object.keys(EACH)), hand: 'right' }),
    next: (c, a) => [hear(c.s, Q.span(c.s, a.bars).from), ...a.bars != null && a.hand !== 'left' ? [{ command: 'score.under', args: { bars: a.bars, style: 'alberti' }, why: 'The left hand can be busier here too' }] : []],
    run: (c, a) => {
      const x = about(c.s, a, 'right'), on = a.beat ? (/** @type {any} */ n) => Math.floor((n.s % x.m.bar) / x.m.beat) === a.beat - 1 : undefined;
      const to = x.parts.map((/** @type {any} */ p) => ({ t: p.t, was: p.notes.length, notes: Acc.quicken(p.notes, { each: EACH[a.each] || 1, ...x.k, only: on }) })), more = to.reduce((/** @type {number} */ n, /** @type {any} */ p) => n + p.notes.length - p.was, 0);
      if (!more) { Host.say('No note there is long enough'); return false; }
      return done(Q.put(c.s, to, x.a, Math.min(x.b, Q.long(c.s))), `${named(x)}: ${count(more, 'more note')}`);
    } },
  { id: 'score.shade', args: { ...WHERE, from: 'str?', to: 'str?', arch: 'bool?', every: 'int?', accent: 'bool?' }, label: 'SOFT AND LOUD', icon: 'nloud', writes: ['tracks', 'scenes', 'sections'], tip: 'How loud bars begin and end, with everything between. The first beat of a bar is a little stronger, and the left hand a little softer than the right',
    words: ['dynamics', 'velocity', 'crescendo', 'diminuendo', 'swell', 'forte', 'piano', 'expression', 'accent'], spares: ['sel.louder', 'note.vel', 'sel.set'], examples: [{ say: 'grow from soft to loud over eight bars', args: { bars: '1-8', from: 'p', to: 'f' } }, { say: 'each phrase of eight bars rises and falls', args: { from: 'mp', to: 'f', arch: true, every: 8 } }, { say: 'all of it moderately loud', args: { from: 'mf' } }],
    when: (c, a) => [a.from, a.to].every(v => v == null || !!LOUD[v]) && !empty(about(c.s, a)), whyNot: (c, a) => ([a.from, a.to].every(v => v == null || !!LOUD[v]) ? empty(about(c.s, a)) : 'How loud is written ' + Object.keys(LOUD).join(', ')), needs: (c, a) => first(c.s, a),
    gen: (c, r) => ({ from: some(r, Object.keys(LOUD)), to: some(r, Object.keys(LOUD)) }), next: (c, a) => [hear(c.s, Q.span(c.s, a.bars).from)],
    run: (c, a) => {
      const x = about(c.s, a), v0 = LOUD[a.from || 'mf'], v1 = LOUD[a.to || a.from || 'mf'], long = Math.min(x.b - x.a, a.every > 0 ? a.every * x.m.bar : Infinity), two = x.parts.length > 1 || x.parts[0].hand === 'left';
      // (how far along: from one end to the other, or up to two thirds and back)
      const far = (/** @type {number} */ s) => { const q = (s % long) / long; return !a.arch ? q : q < 2 / 3 ? q * 1.5 : (1 - q) * 3; };
      const loud = (/** @type {any} */ n, /** @type {boolean} */ low) => { const at = n.s % x.m.bar, on = a.accent === false ? 0 : at === 0 ? 8 : at % x.m.beat ? -5 : 0; return Math.max(1, Math.min(127, Math.round(v0 + (v1 - v0) * far(n.s - x.a) + on - (low && two ? 14 : 0)))); };
      const to = x.parts.map((/** @type {any} */ p) => ({ t: p.t, notes: p.notes.map((/** @type {any} */ n) => ({ ...n, v: loud(n, p.hand === 'left') })) }));
      return done(Q.put(c.s, to, x.a, Math.min(x.b, Q.long(c.s))), `${named(x)}: ${a.from || 'mf'}${a.to && a.to !== a.from ? ' to ' + a.to : ''}`);
    } },
  { id: 'score.read', args: WHERE, label: 'READ BARS', noIcon: 'words', writes: [], goes: true, tip: 'Bars as the lines they are written with, a hand at a time: what score.write takes', words: ['show', 'print', 'list notes', 'what is there'], examples: [{ say: 'the first four bars', args: { bars: '1-4' } }],
    when: (c, a) => !about(c.s, a).why, whyNot: (c, a) => about(c.s, a).why, gen: () => ({ bars: 1 }),
    run: (c, a) => Object.fromEntries(about(c.s, a).parts.map((/** @type {any} */ p) => { const x = about(c.s, a); return [p.hand, line(p.notes, x)]; })) },
]);
/** notes as their line, a bar between bars @param {any[]} notes @param {any} x */
const line = (notes, x) => (!notes.length ? Array(Math.max(1, x.to - x.from + 1)).fill(line0).join(' | ') : P.write(notes.map(n => ({ s: n.s, n: n.n, l: n.l })), { ...x.k, from: x.a, steps: x.b - x.a, bar: x.m.bar }));

// ======================================================================= what it would do now
// A composer's next move, seen in the piece itself: the first of these that is so
C.hints('score', c => {
  const s = c.s, h = Q.hands(s, U.track);
  if (h.right < 0 || h.left < 0) return [];
  const m = Q.metre(s), all = Q.bars(s), end = Q.long(s), right = Q.notes(s, h.right, 0, end), left = Q.notes(s, h.left, 0, end), /** @type {any[]} */ l = [];
  const has = (/** @type {any[]} */ list, /** @type {number} */ b) => list.some(n => n.s < (b + 1) * m.bar && n.s + n.l > b * m.bar);
  /** rows of bars that a test is true of, from 1 @param {(b: number) => boolean} f */
  const rows = f => { /** @type {[number, number][]} */ const out = []; for (let b = 0; b < all; ++b) if (f(b)) { const q = out.at(-1); if (q && q[1] === b) q[1] = b + 1; else out.push([b + 1, b + 1]); } return out; };
  const say = (/** @type {[number, number]} */ q) => (q[0] === q[1] ? String(q[0]) : q[0] + '-' + q[1]);
  const have = (/** @type {[number, number]} */ q) => (q[0] === q[1] ? `Bar ${q[0]} has` : `Bars ${say(q)} have`);
  const bare = rows(b => has(right, b) && !has(left, b))[0], alone = rows(b => has(left, b) && !has(right, b))[0], blank = rows(b => !has(left, b) && !has(right, b))[0];
  // (nothing is there: something to write over comes first, rough, and each bar of it can be changed later)
  if (!right.length && !left.length && begins(s)) return [base(s)];
  const rub = rubs(s);
  if (rub) l.push({ command: 'score.chord', args: { bars: rub.bar, chords: rub.chord }, why: `The tune leans on ${rub.note}, which ${rub.was} does not have` });
  if (bare) l.push({ command: 'score.under', args: { bars: say(bare) }, why: `${have(bare)} a tune and nothing under it` });
  if (alone) l.push({ command: 'score.write', args: { bar: alone[0] }, ask: ['right'], why: `${have(alone)} a left hand and no tune` });
  // (a bar that is still being written is not one to go on from)
  const whole = (/** @type {number} */ b) => Math.max(0, ...right.filter(n => n.s >= (b - 1) * m.bar && n.s < b * m.bar).map(n => n.s + n.l)) >= b * m.bar - 0.1;
  if (blank && right.length && blank[0] > 1 && whole(blank[0] - 1)) {
    // (two bars before the end of a strain are where it closes; before that, the last figure can go on)
    const at = blank[0], left = Math.min(blank[1], Math.ceil(at / 8) * 8) - at + 1, n = Math.min(2, at - 1);
    l.push(left <= 2 ? { command: 'score.write', args: { bar: at }, ask: ['right'], why: `${left === 1 ? 'One bar is' : 'Two bars are'} left in this strain: time to close it, on ${M.NOTE_NAMES[s.key]}` }
      : { command: 'score.copy', args: { bars: n === 1 ? String(at - 1) : `${at - 2}-${at - 1}`, to: at, step: -1 }, why: `${n === 1 ? `Bar ${at - 1}` : `Bars ${at - 2}-${at - 1}`} again, a step lower. This is a sequence: the ear follows it because it knows the shape` });
  }
  if (!right.length || bare || alone) return l;
  const same = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ n) => { const pick = (/** @type {number} */ x) => JSON.stringify(right.filter(q => q.s >= x * m.bar && q.s < (x + n) * m.bar).map(q => [q.s - x * m.bar, q.n, q.l])); const one = pick(a); return one !== '[]' && one === pick(b); };
  const part = Math.min(8, all);
  for (let b = part; b + part <= all; b += part) if (same(b - part, b, part)) { l.push({ command: 'score.quicken', args: { bars: `${b + 1}-${b + part}`, hand: 'right', beat: 1 }, why: `Bars ${b + 1}-${b + part} say again what came before. A repeat is the place for quicker notes` }); break; }
  // (two strains on the same harmony: time for something else)
  const low = (/** @type {number} */ b) => JSON.stringify(left.filter(q => q.s >= b * m.bar && q.s < (b + part) * m.bar && q.s % m.bar === 0).map(q => [q.s - b * m.bar, q.n % 12]));
  if (!blank && all === part * 2 && low(0) === low(part)) l.push({ command: 'score.write', args: { bar: all + 1 }, ask: ['right'], why: `Both strains have the same harmony. A third, higher or in ${relative(s)}, makes it welcome to come back` });
  if (!blank && all <= part) l.push({ command: 'score.copy', args: { bars: `1-${all}` }, why: `Bars 1-${all} again. Say it once more before you change it, so that the change is heard` });
  if (right.length > 8 && right.every(n => n.v === right[0].v)) l.push({ command: 'score.shade', args: { from: 'mp', to: 'f', arch: true, every: part }, why: `Every note is as loud as every other. Let each ${part} bars rise and fall` });
  const last = right.at(-1);
  if (!blank && all > part && last && last.n % 12 !== s.key % 12) l.push({ command: 'score.write', args: { bar: all }, ask: ['right'], why: `It stops on ${P.name(last.n, s.key, s.scale).toUpperCase()}. An ending on ${M.NOTE_NAMES[s.key]} would close it` });
  return l;
});
/** the key next door: a third lower for a major key, a third higher for a minor one @param {any} s */
function relative(s) { const k = keyOf(s), minor = P.scaleOf(0, k.scale).includes(3); return M.NOTE_NAMES[(k.key + (minor ? 3 : 9)) % 12] + (minor ? ' major' : ' minor'); }
/** hear it from a bar on @param {any} s @param {number} bar */
const hear = (s, bar) => ({ command: 'transport.from', args: { bar: (bar - 1) * Q.metre(s).bar / 16 }, why: `Hear it from bar ${bar}` });
/** what lies under the tune: the chord and the style of each bar, and the chords of the key by how much of the tune they have. null: nothing was laid @param {any} s */
function under(s) {
  const h = Q.hands(s, U.track), m = Q.metre(s);
  if (h.left < 0 || h.right < 0) return null;
  const bars = named1(s, m), k = keyOf(s);
  if (!bars.some(l => l.length)) return null;
  const st = styles(s), tune = Q.notes(s, h.right, 0, Q.long(s));
  return { styles: Acc.STYLES, bars: bars.map((l, b) => ({ name: l.map(c => c.name).join(' '), style: st[b] })),
    near(/** @type {number} */ b) {
      const mine = tune.filter((/** @type {any} */ n) => n.s < (b + 1) * m.bar && n.s + n.l > b * m.bar && n.s % m.beat === 0), own = P.scaleOf(0, k.scale).length === 7 ? Acc.inKey(k.key, k.scale) : [];
      const l = [...bars[b].filter(c => !own.some((/** @type {any} */ o) => o.name === c.name)), ...own];
      return l.map(c => ({ name: c.name, all: mine.length > 0 && mine.every((/** @type {any} */ n) => c.tones.some((/** @type {number} */ t) => (c.root + t - n.n) % 12 === 0)) }));
    } };
}
A.score = { about, line, write: writing, base: under };
})();
