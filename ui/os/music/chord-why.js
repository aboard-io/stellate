// STELLATE 88 system software: WHY THIS CHORD. What a move to a chord does, said from the notes that sound: which stay,
// which move and how far, what the bass does, and the one musical reason that fits best. The chord editor shows it with
// every chord it offers and with every inversion. What a chord does by its place in the key is S88ChordHelp's to say;
// here are the moves between chords, the chords worth offering, and the order of the inversions.
//   S88ChordWhy.at(list, key, i, o)          why chord I of a list is there
//   S88ChordWhy.offers(list, key, i, o)      chords to add after I, or to put in its place: six to eight, of several kinds
//   S88ChordWhy.inversions(list, key, i, o)  its inversions by their lowest note, each with its reason, the best marked
//   S88ChordWhy.smooth(list, key)            the inversions that give the whole list the smoothest bass
// KEY is a song, or { key, scale }. O: { turns } whether the list goes round, so that its last chord leads to its first;
// { set } offers a chord for I's own place. A reason is { id, head, says, a, kind }: two messages of ui/locales and their
// words. Pure: no engine, no drawing, and what it is given is only read. Defines window.S88ChordWhy.
(function (root) {
'use strict';
const M = window.S88, H = window.S88Chords;
/** names in a sentence: C, E and G @param {string[]} l @returns {string} */
const listed = l => { const words = /** @type {any} */ (root).S88L10n; return words ? words.list(l) : l.join(', '); };
const mod = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
/** the chords as they lie, in half steps: what is said of a move is said of its sound, whatever the keys of the tuning @param {any[]} l @param {any} s @returns {any[]} */
const voiced = (l, s) => {
  const v = H.voiced(l, s), o = s.tuning ? M.octave(s) : null, at = (/** @type {number | null} */ n) => (n == null ? n : Math.round(/** @type {any} */ (o).pitch(n)));
  return o ? v.map((/** @type {any} */ x) => ({ ...x, tones: x.tones.map(at), notes: x.notes.map(at), bass: at(x.bass), pedal: at(x.pedal) })) : v;
};
const family = (/** @type {string} */ q) => H.family(q).name;
const NOTE = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }), LETTERS = 'CDEFGAB';
const STEP = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

// ======================================================================= names
/** a pitch class under a letter: C# or Db; the plain name where that would need two signs @param {string} letter @param {number} pc */
const spelt = (letter, pc) => {
  const d = mod(pc - NOTE[letter] + 6) - 6;
  return Math.abs(d) > 1 ? M.NOTE_NAMES[pc] : letter + (d < 0 ? 'b' : d > 0 ? '#' : '');
};
/** the root of a chord, by the letter its degree has in the key: bII of C is Db, #I is C# @param {any} ch @param {any} s */
const rootName = (ch, s) => {
  const pcs = M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR'); if (!pcs) return '';
  if (ch.root && !pcs.lift) return ch.root;
  const m = /^[b#]*([ivIV]+)/.exec(ch.deg || ''), step = m && !pcs.lift ? STEP.indexOf(m[1].toUpperCase()) : -1;
  const home = H.rootNames(s)[s.key || 0];
  return step < 0 ? H.rootNames(s)[pcs.root] : spelt(LETTERS[(LETTERS.indexOf(home[0]) + step) % 7], pcs.root);
};
/** a chord's members, each spelt by its letter over the root @param {any} ch @param {any} s */
const members = (ch, s) => {
  const pcs = M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR'); if (!pcs) return [];
  return M.chordKeys({ root: rootName(ch, s), q: pcs.q }, s);
};
/** what a chord is called, with the note under it when that is not its root: Am7/E @param {any} ch @param {any} s */
const name = (ch, s) => {
  const keys = members(ch, s), pcs = M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR'); if (!pcs || !keys.length) return ch.deg || ch.root || '';
  const far = /[\^v]/.test(ch.bass || ''), under = pcs.bass === pcs.root && !far ? '' : '/' + (far ? H.rootShown(ch.bass, s) : keys.find(k => k.pc === pcs.bass)?.name ?? ch.bass ?? M.NOTE_NAMES[pcs.bass]);
  return keys[0].name + (M.CHORD_QUALITY_NAMES[pcs.q] ?? H.suffix(pcs.q)) + under; // (the usual kinds have their names by them)
};
/** so many semitones over home, as this key writes a chord @param {any} s @param {number} r @param {string} q @param {string} [as] its degree, when it is known */
const chord = (s, r, q, as) => {
  const all = M.scaleSteps(s.scale || 'MAJOR'), sc = all && all.length === 7 ? all : M.SCALES.MAJOR, at = mod(r);
  let d = sc.indexOf(at), sign = '';
  // (sharp or flat, by the side of the key it lies on in the circle of fifths: F# and C#m, but Bb and Fm in C)
  const major = H.fifths(s).pairs[0].pc, near = family(q) === 'dim' ? 1 : family(q) === 'minor' ? 3 : 0, sharp = as === '#' || mod((mod((s.key || 0) + at) + near - major) * 7) < 7;
  for (const way of sharp ? [-1, 1] : [1, -1]) if (d < 0) { d = sc.indexOf(mod(at + way)); sign = way < 0 ? '#' : 'b'; }
  return { deg: sign + STEP[Math.max(0, d)], q, inv: 0, beats: 4 };
};

// ======================================================================= what is read of a chord
/** @param {any} ch @param {any} s */
const read = (ch, s) => {
  const pcs = ch && M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR'); if (!pcs) return null;
  const has = new Set(pcs.tones.map(t => mod(pcs.root + t)));
  return { ch, q: pcs.q, pc: pcs.root, r: mod(pcs.root - (s.key || 0)), bass: pcs.bass, tones: pcs.tones, has, keys: members(ch, s), family: family(pcs.q), name: name(ch, s),
    /** without its bass @type {string} */ plain: name({ ...ch, inv: 0, bass: undefined }, s), seven: H.family(pcs.q).dominant && !H.family(pcs.q).sus };
};
/** @typedef {NonNullable<ReturnType<typeof read>>} Read */
const inScale = (/** @type {Read} */ x, /** @type {any} */ s) => [...x.has].every(pc => M.inScale(pc, { key: s.key || 0, scale: s.scale || 'MAJOR' }));
/** what a pitch is called in one of these chords @param {number} n @param {(Read | null)[]} of @param {any} s */
const called = (n, of, s) => {
  for (const x of of) { const k = x && x.keys.find(q => q.pc === mod(n)); if (k) return k.name; }
  return H.rootNames(s)[mod(n)];
};

// ======================================================================= the facts: which notes stay, move, come and go
/** Which note of the next chord each note goes to. A note that sounds in both stays; the rest are paired in order, none crossing
 *  another, by the smallest moves. A pair further apart than a fifth is no move: one note ends and another begins.
 *  @param {number[]} a @param {number[]} b both rising */
const pairs = (a, b) => {
  const left = a.slice(), right = b.slice(), stay = /** @type {number[]} */ ([]), ALONE = 4;
  for (const n of a) { const j = right.indexOf(n); if (j >= 0) { stay.push(n); right.splice(j, 1); left.splice(left.indexOf(n), 1); } }
  const cost = Array.from({ length: left.length + 1 }, () => new Array(right.length + 1).fill(0));
  for (let i = left.length; i >= 0; --i) for (let j = right.length; j >= 0; --j) {
    if (i === left.length || j === right.length) { cost[i][j] = (left.length - i + right.length - j) * ALONE; continue; }
    cost[i][j] = Math.min(Math.abs(left[i] - right[j]) + cost[i + 1][j + 1], ALONE + cost[i + 1][j], ALONE + cost[i][j + 1]);
  }
  const moves = /** @type {[number, number][]} */ ([]), gone = /** @type {number[]} */ ([]), come = /** @type {number[]} */ ([]);
  let i = 0, j = 0;
  while (i < left.length || j < right.length) {
    const both = i < left.length && j < right.length;
    if (both && cost[i][j] === Math.abs(left[i] - right[j]) + cost[i + 1][j + 1]) moves.push([left[i++], right[j++]]);
    else if (i < left.length && cost[i][j] === ALONE + cost[i + 1][j]) gone.push(left[i++]);
    else come.push(right[j++]);
  }
  return { stay, moves, gone, come };
};
/** the notes from one chord, as it sounds, to the next: the lowest note by itself, then those over it
 *  @param {number[]} a @param {number[]} b @param {Read | null} x @param {Read | null} y @param {any} s */
const factsOf = (a, b, x, y, s) => {
  const p = pairs(a.slice(1), b.slice(1)), from = (/** @type {number} */ n) => called(n, [x, y], s), to = (/** @type {number} */ n) => called(n, [y, x], s);
  return {
    stay: p.stay.map(to), moves: p.moves.map(([m, n]) => ({ from: from(m), to: to(n), by: n - m })), come: p.come.map(to), gone: p.gone.map(from),
    bass: { from: from(a[0]), to: to(b[0]), by: b[0] - a[0] },
    // (by name, whatever the octave: what the two chords share)
    shared: x && y ? y.keys.filter(k => x.has.has(k.pc)).map(k => k.name) : [], added: x && y ? y.keys.filter(k => !x.has.has(k.pc)).map(k => k.name) : [], left: x && y ? x.keys.filter(k => !y.has.has(k.pc)).map(k => k.name) : [],
  };
};

// ======================================================================= the reason
/** the chord before and the one after, if they are known @param {any[]} list @param {number} i @param {boolean} [turns] */
const around = (list, i, turns) => ({ b: i > 0 ? i - 1 : turns && list.length > 1 ? list.length - 1 : -1, n: i < list.length - 1 ? i + 1 : turns && list.length > 1 ? 0 : -1 });
/** the kinds of effect, for the reasons that name a place in the key */
const HELPS = /** @type {Record<string, string>} */ ({
  amen: 'away', away: 'away', 'back-door': 'tension', 'blues-five': 'tension', 'blues-four': 'away', 'blues-home': 'home', borrowed: 'surprise', 'borrowed-four': 'colour',
  'bright-four': 'colour', 'bright-two': 'colour', 'five-of-three': 'tension', 'five-soft': 'away', 'flat-two': 'tension', 'for-five': 'tension', 'four-minor': 'away',
  'home-major': 'home', 'home-minor': 'home', 'home-softly': 'home', leading: 'tension', leans: 'tension', 'not-home': 'tension', outside: 'surprise', prepares: 'away', pulls: 'tension',
  relative: 'away', sidestep: 'surprise', six: 'away', 'six-minor': 'away', slides: 'colour', 'slides-hand': 'colour', stays: 'colour', three: 'away', 'to-four': 'tension', two: 'away',
  'two-minor': 'away', 'whole-step': 'away', 'seven-below': 'away', 'two-above': 'tension', 'two-bright': 'colour', inside: 'away',
});
/** Why chord I of the list is there. The tests go from what happens between these chords to what the chord is in the key, and the
 *  first that holds is the one said: each is checked on the notes, so that no word is said of a note that is not there.
 *  @param {any[]} list @param {any} s @param {number} i @param {{ turns?: boolean }} [o] */
const at = (list, s, i, o = {}) => {
  const x = read(list[i], s); if (!x) return null;
  const { b, n } = around(list, i, o.turns), p = b < 0 ? null : read(list[b], s), y = n < 0 ? null : read(list[n], s);
  const V = voiced(list, s), facts = p ? factsOf(V[b].notes, V[i].notes, p, x, s) : null;
  const say = (/** @type {string} */ id, /** @type {string} */ kind, /** @type {Record<string, any>} */ a = {}, help = '') => ({ id, kind, head: 'chord-why-' + id, says: help || 'chord-why-' + id + '-says', a: { chord: x.plain, before: p ? p.plain : '', after: y ? y.plain : '', ...a }, facts, next: 'next' in a ? a.next : null });
  const word = (/** @type {number} */ pc) => called(pc, [x, p, y], s), home = s.key || 0, lead = home + 11, third = (/** @type {Read} */ c) => c.keys.find(k => k.interval === 3 || k.interval === 4);
  const help = root.S88ChordHelp.say({ key: s.key, scale: s.scale, progs: [{ id: 'x', chords: list }] }, { p: 0, i, turns: !!o.turns }), known = help ? help.does.slice(11) : 'inside', blues = known.startsWith('blues-');
  const place = () => say(known, HELPS[known] || 'away', { ...(help ? help.a : {}), next: help ? help.next[0] : null }, 'chord-help-' + known);

  if (p && facts) {
    const all = facts.added.length === 0 && facts.left.length === 0;
    if (all && facts.bass.by === 0) return say('again', 'colour');
    if (all) return say('under', 'colour', { from: facts.bass.from, to: facts.bass.to });
    if (V[b].pedal != null && V[i].pedal === V[b].pedal) return say('held', 'colour', { bass: facts.bass.to });
    if (H.family(p.q).sus && x.pc === p.pc && third(x)) return say('settles', 'home', { from: p.keys[1].name, to: third(x)?.name });
  }
  if (H.family(x.q).sus) {
    const hung = x.keys[1];
    if (y && y.pc === x.pc && third(y)) return say(p && p.has.has(hung.pc) ? 'waits' : 'hangs', 'tension', { note: hung.name, to: third(y)?.name });
    return say('open', 'colour', { note: hung.name });
  }
  if (x.family === 'dim' && p && y && x.bass === x.pc) {
    const up = V[i].notes[0] - V[b].notes[0], on = V[n].notes[0] - V[i].notes[0];
    if (Math.abs(up) === 1 && on === up) return say('slips', 'tension', { from: facts?.bass.from, bass: facts?.bass.to, to: called(V[n].notes[0], [y], s) });
  }
  if (!blues && p) {
    // the same root: one note turns it, or is added to it
    if (p.pc === x.pc && facts && facts.left.length === 1 && facts.added.length === 1 && p.family !== x.family && [p, x].every(c => c.family === 'major' || c.family === 'minor'))
      return say(x.family === 'minor' ? 'darkens' : 'brightens', 'colour', { from: third(p)?.name, to: third(x)?.name });
    if (p.pc === x.pc && facts && !facts.left.length && facts.added.length === 1) {
      const add = facts.added[0], over = x.keys.find(k => k.name === add)?.interval;
      if (over === 11) return say('shimmers', 'colour', { note: add, root: x.keys[0].name });
      if (over === 10 && x.seven) return say('leans-on', 'tension', { note: add, next: chord(s, x.r + 5, 'MAJ'), to: name(chord(s, x.r + 5, 'MAJ'), s) });
      return say(over === 10 ? 'widens' : 'colours', 'colour', { note: add, count: 1 });
    }
    if (p.pc === x.pc && facts && p.family === x.family) {
      if (!facts.left.length && facts.added.length) return say('colours', 'colour', { note: listed(facts.added), count: facts.added.length });
      if (!facts.added.length && facts.left.length) return say('lets-go', 'colour', { note: listed(facts.left), count: facts.left.length });
    }
  }
  // a pull on a chord that is not home: the third of this one lies a key under the root of that one
  if (!blues && x.seven && x.r !== 7 && !['flat-two', 'back-door', 'slides', 'bright-two', 'stays'].includes(known)) {
    const to = mod(x.pc + 5), a = { lead: word(x.pc + 4) };
    if (y && y.pc === to && (y.family === 'major' || y.family === 'minor')) return say('own-pull', 'tension', { ...a, to: y.keys[0].name });
    if (to !== mod(home)) { const own = triadOn(s, to), c = own || chord(s, to - home, 'MAJ'); return say('points', 'tension', { ...a, target: name(c, s), to: members(c, s)[0].name, next: c }); }
  }
  if (!blues && p && p.r === 7 && p.has.has(mod(lead)) && x.has.has(mod(home)) && p.family === 'major') {
    if (x.r === 0 && !x.seven && x.family !== 'dim') return say('arrives', 'home', { lead: called(lead, [p], s), home: word(home) });
    if (x.r === 9 && x.family === 'minor' || x.r === 8 && x.family === 'major') return say('not-yet', 'surprise', { lead: called(lead, [p], s), home: word(home), next: help && help.next[0] });
  }
  if (x.r === 7 && x.seven && !blues) {
    const rest = chord(s, 0, minorHome(s, list) ? 'MIN' : 'MAJ');
    return say('restless', 'tension', { up: word(lead), home: word(home), down: word(home + 5), next: rest, to: name(rest, s) });
  }
  if (!blues && p && facts && p.pc !== x.pc) {
    // every note of the one inside the other: C in Am7, Dm in Bbmaj7
    if (!facts.left.length && facts.added.length === 1 && p.tones.length > 2) return say('keeps-all', 'colour', { note: facts.added[0], turns: x.family });
    if (!facts.added.length && facts.left.length === 1 && x.tones.length > 2) return say('lets-go', 'colour', { note: facts.left[0], count: 1 });
    if (known === 'outside' || known === 'borrowed') {
      const far = mod(x.pc - p.pc), triads = p.tones.length === 3 && x.tones.length === 3;
      if (triads && p.family === x.family && [3, 4, 8, 9].includes(far) && facts.shared.length === 1) return say('one-thread', 'surprise', { note: facts.shared[0] });
      const by = facts.bass.by; // (every note one key the same way)
      if (Math.abs(by) === 1 && p.q === x.q && !facts.come.length && !facts.gone.length && !facts.stay.length && facts.moves.every(m => m.by === by)) return say('slid', 'surprise', { way: by > 0 ? 'up' : 'down' });
    }
  }
  if (x.q === 'AUG') return say('stretched', 'tension', { note: x.keys[2].name });
  if (known === 'outside' || known === 'borrowed') { const out = x.keys.filter(k => !M.inScale(k.pc, { key: home, scale: s.scale || 'MAJOR' })).map(k => k.name);
    if (known === 'outside' && x.r === 1 && x.family === 'major') return say('above-home', 'surprise', { note: x.keys[0].name, home: word(home) });
    if (known === 'outside' && out.length) return say('new-note', 'surprise', { count: out.length, notes: listed(out) }); }
  if (known === 'inside' && p && facts && facts.shared.length > 1) return say('one-moves', 'away', { count: facts.shared.length, notes: listed(facts.shared) });
  return place();
};
/** whether home is minor: as the list has it, and else as the scale does @param {any} s @param {any[]} [list] */
const minorHome = (s, list = []) => {
  const homes = list.map(c => read(c, s)).filter(x => x && x.r === 0 && (x.family === 'major' || x.family === 'minor')), l = M.scaleSteps(s.scale || 'MAJOR') || M.SCALES.MAJOR;
  return homes.length ? homes.filter(x => x && x.family === 'minor').length * 2 > homes.length : l.includes(3) && !l.includes(4);
};
/** the scale's own chord on a pitch class, as a degree, or null @param {any} s @param {number} pc */
const triadOn = (s, pc) => {
  const t = H.scaleTriads(s).find(q => H.rootPc(q, s) === mod(pc) && (q.q === 'MAJ' || q.q === 'MIN'));
  return t ? chord(s, pc - (s.key || 0), String(t.q)) : null;
};

// ======================================================================= inversions
const TURN = ['root', 'first', 'second', 'third'];
/** Why this note is the lowest: first what it does with the chords beside it, then what it is by itself.
 *  @param {any[]} list @param {any} s @param {number} i @param {{ turns?: boolean }} o */
const turnWhy = (list, s, i, o) => {
  const { b, n } = around(list, i, o.turns), V = voiced(list, s), x = /** @type {Read} */ (read(list[i], s)), p = b < 0 ? null : read(list[b], s), y = n < 0 ? null : read(list[n], s);
  const low = V[i].notes[0], u = b < 0 ? null : low - V[b].notes[0], v = n < 0 ? null : V[n].notes[0] - low, step = (/** @type {number | null} */ d) => d != null && Math.abs(d) > 0 && Math.abs(d) < 3;
  const member = x.tones.find(t => mod(x.pc + t) === mod(low)) ?? -1, triad = x.tones.length === 3;
  const upper = (/** @type {number} */ k) => V[k].notes.slice(1).join(), a = { bass: called(low, [x], s), before: p ? called(V[b].notes[0], [p], s) : '', after: y ? called(V[n].notes[0], [y], s) : '', chord: x.plain, next: y ? y.plain : '', way: v != null && v > 0 ? 'up' : 'down', in: u != null && u > 0 ? 'up' : 'down' };
  const say = (/** @type {string} */ id) => ({ id, head: 'chord-turn-' + id, says: 'chord-turn-' + id + '-says', brief: 'chord-turn-' + id + '-brief', a, u, v, low });
  const same = p && y && p.pc === y.pc && p.q === y.q, sixFour = triad && member === 7;
  if (sixFour && x.r === 0 && y && y.r === 7 && y.family === 'major' && v === 0) return say('waits'); // C/G, G: two notes fall over a bass that is there already
  if (sixFour && same && step(u) && step(v) && Math.sign(/** @type {number} */ (u)) === Math.sign(/** @type {number} */ (v))) return say('passes');
  if (sixFour && same && u === 0 && v === 0) return say('rocks');
  if ((member === 10 || member === 11) && (v === -1 || v === -2)) return say('seventh-falls');
  if (step(u) && step(v) && Math.sign(/** @type {number} */ (u)) === Math.sign(/** @type {number} */ (v))) return say(/** @type {number} */ (u) > 0 ? 'climbs' : 'descends');
  if (u === 0 && v === 0 && upper(b) !== upper(i) && upper(n) !== upper(i)) return say('holds');
  if (step(v)) return say('steps-on');
  if (u === 0 && b >= 0 && upper(b) !== upper(i)) return say('stays');
  if (v === 0 && n >= 0 && upper(n) !== upper(i)) return say('early');
  if (step(u)) return say('steps-in');
  return say(member === 0 ? 'root' : member === 3 || member === 4 ? 'third' : member === 6 || member === 7 || member === 8 ? 'fifth' : member > 8 && member < 12 ? 'seventh' : 'other');
};
/** how well a lowest note leads: what the bass travels, less what a line or a held note is worth. The root is the plain choice, and a
 *  chord on its fifth wants a reason @param {ReturnType<typeof turnWhy>} w @param {number} inv @param {boolean} triad */
const costOf = (w, inv, triad) => {
  const far = (/** @type {number | null} */ d) => d == null ? 0 : Math.min(9, Math.abs(d)) + (Math.abs(d) > 7 ? 3 : 0);
  const good = /** @type {Record<string, number>} */ ({ waits: 8, passes: 8, rocks: 6, 'seventh-falls': 5, climbs: 6, descends: 6, holds: 3 })[w.id] || 0;
  return far(w.u) + far(w.v) - good + (inv === 0 ? 0 : inv === 2 && triad && good < 6 ? 6 : 2);
};
/** a chord turned so that another of its notes is the lowest, with nothing left that would hide it @param {any} ch @param {number} inv */
const turned = (ch, inv) => { const c = { ...ch, inv }; delete c.bass; delete c.voicing; return c; };
/** @param {any[]} list @param {any} s @param {number} i @param {{ turns?: boolean }} [o] */
const inversions = (list, s, i, o = {}) => {
  const x = read(list[i], s); if (!x) return [];
  const { b, n } = around(list, i, o.turns), own = !list[i].bass && !list[i].voicing;
  // (a note over the octave is no lowest note to turn to; the song holds up to the third inversion)
  const all = x.tones.slice(0, 4).filter(t => t < 12).map((_, inv) => {
    const l = list.map((c, j) => j === i ? turned(c, inv) : c), w = turnWhy(l, s, i, o);
    return { inv, on: own && (list[i].inv || 0) === inv, turn: TURN[inv], name: name(l[i], s), chord: l[i], why: w, low: voiced(l, s)[i].tones[0], cost: costOf(w, inv, x.tones.length === 3), best: false };
  }).sort((p, q) => p.low - q.low);
  if (b >= 0 || n >= 0) { const top = all.reduce((p, q) => q.cost < p.cost || q.cost === p.cost && q.inv < p.inv ? q : p); top.best = true; }
  return all;
};
/** Whether a bass note already lies under the chord, so that turning it is not heard at the bottom: held through, or the root below
 *  @param {any[]} list @param {any} s @param {number} i */
const under = (list, s, i) => { const v = voiced(list, s)[i]; return !v ? null : v.pedal != null ? { how: 'held', note: called(v.pedal, [], s) } : v.bass != null ? { how: 'root', note: called(v.bass, [read(list[i], s)], s) } : null; };
/** The inversions for the whole list that ask the least of the bass, the first chord left as it is. A chord with notes, a slash or a
 *  held bass of its own is left alone: somebody chose it @param {any[]} list @param {any} s */
const smooth = (list, s) => {
  const o = M.octave(s);
  const free = (/** @type {number} */ i) => i > 0 && !list[i].bass && !list[i].voicing && !list[i].addBass && !H.pedalAt(list, i);
  /** @typedef {{ cost: number, low: number, inv: number, from: any }} Way */
  let ways = /** @type {Way[]} */ ([]);
  list.forEach((c, i) => {
    const x = read(c, s), invs = x && free(i) ? x.tones.slice(0, 4).filter(t => t < 12).map((_, k) => k) : [c.inv || 0];
    ways = invs.map(inv => {
      const plain = inv === 0 ? 0 : inv === 2 && x && x.tones.length === 3 ? 5 : 2, ch = free(i) ? turned(c, inv) : c;
      if (!ways.length) return { cost: 0, low: H.voiced([ch], s)[0].tones[0], inv, from: null };
      return ways.map(w => { const low = H.nextBass(ch, s, w.low), d = Math.abs(o ? o.pitch(low) - o.pitch(w.low) : low - w.low); return { cost: w.cost + d + (d > 7 ? 3 : 0) + plain, low, inv, from: w }; }).reduce((p, q) => q.cost < p.cost ? q : p);
    });
  });
  if (!ways.length) return [];
  const invs = []; for (let w = /** @type {Way | null} */ (ways.reduce((p, q) => q.cost < p.cost ? q : p)); w; w = w.from) invs.unshift(w.inv);
  return list.map((c, i) => free(i) && (c.inv || 0) !== invs[i] ? { ...c, inv: invs[i] } : c);
};

// ======================================================================= chords worth offering
/** a seventh, or more */ const rich = (/** @type {any} */ q) => H.family(q).rich;
/** how much less a chord is worth that is richer, or barer, than those it stands among */ const OTHER = 2.5;
/** how many chords to offer, and how many of one kind of effect */ const MOST = 8, ALIKE = 3;
const KINDS = ['home', 'away', 'tension', 'surprise', 'colour'];
/** how far roots move that sound close: a fourth up most of all */
const ROOTS = [1, 1.6, 2, 1.6, 2, 3, 0.6, 2.2, 1.6, 2, 1.6, 1.2];
/** how many of the offers are the likeliest: the others are each of another effect */ const LIKELY = 5;
/** how much what the chord's family does counts, where the chord itself is seldom met */ const KIN = 4;
/** what has followed a chord in the genres' own progressions (chord-habits.js), and how likely each is, from 0 to 1
 *  @param {Read | null} p @param {boolean} minor @returns {Map<string, number>} by root and kind, as '7 MIN' */
const follows = (p, minor) => {
  const after = /** @type {Map<string, number>} */ (new Map()), all = /** @type {Record<string, string>} */ (/** @type {any} */ (root).S88ChordHabits?.[minor ? 'minor' : 'major'] || {});
  if (!p) return after;
  const tally = (/** @type {string[]} */ rows) => {
    const n = /** @type {Record<string, number>} */ ({}); let sum = 0;
    for (const row of rows) for (const x of row.split(', ')) { const at = x.lastIndexOf(' '), to = x.slice(0, at), k = +x.slice(at + 1); n[to] = (n[to] || 0) + k; sum += k; }
    return { n, sum };
  };
  const own = tally([all[p.r + ' ' + p.q]].filter(Boolean)), kin = tally(Object.keys(all).filter(k => { const [r, q] = k.split(' '); return +r === p.r && family(q) === p.family; }).map(k => all[k]));
  for (const to of Object.keys(kin.n)) after.set(to, ((own.n[to] || 0) + KIN * kin.n[to] / kin.sum) / (own.sum + KIN));
  return after;
};
/** what may stand beside a chord: the scale's own, the same chord coloured, the chords that pull on others, the borrowed ones
 *  @param {any} s @param {Read | null} p @param {Read | null} y @returns {[any, number][]} */
const candidates = (s, p, y) => {
  const key = s.key || 0, own = H.scaleTriads(s).map(t => ({ r: mod(H.rootPc(t, s) - key), q: String(t.q) })), minor = minorHome(s, p ? [p.ch] : []), out = /** @type {[any, number][]} */ ([]);
  const add = (/** @type {number} */ r, /** @type {string} */ q, /** @type {number} */ worth, sign = '') => out.push([chord(s, r, q, sign), worth]);
  const fits = (/** @type {number} */ r, /** @type {string} */ q) => H.intervals(q).every(t => M.inScale(mod(key + r + t), { key, scale: s.scale || 'MAJOR' }));
  // (a triad that neither the major nor the minor scale has is what makes a mode sound like itself)
  const plain = minor ? M.SCALES.MINOR : M.SCALES.MAJOR, special = (/** @type {number} */ r, /** @type {string} */ q) => !H.intervals(q).every(t => plain.includes(mod(r + t)));
  for (const t of own) { add(t.r, t.q, (t.q === 'MAJ' || t.q === 'MIN' ? 4 : 1.5) + (special(t.r, t.q) && t.q !== 'DIM' ? 1.6 : 0)); for (const q of ['MAJ7', 'M7']) if (fits(t.r, q)) add(t.r, q, 2.6); }
  add(7, '7', 4.4); if (minor) { add(7, 'MAJ', 2.4); add(5, 'MAJ', 2); add(1, 'MAJ', 1.6); add(2, 'M7B5', 2.4); } else { add(5, 'MIN', 3); add(10, 'MAJ', 3); add(8, 'MAJ', 2.8); add(3, 'MAJ', 2.2); }
  // (a chord that pulls on one of the scale's own: strongest when that one comes next)
  for (const t of own) if (t.r && (t.q === 'MAJ' || t.q === 'MIN')) add(t.r + 7, '7', y && y.r === t.r ? 6 : t.r === 7 || t.r === 2 || t.r === 9 ? 2.4 : 1.4);
  if (y && y.r === 0) add(1, '7', 3);
  if (p) {
    const same = p.family === 'minor' ? ['M7', 'MIN9', 'SUS4'] : p.q === '7' ? ['9', '13'] : p.family === 'major' ? ['MAJ7', '7', 'SUS4', 'ADD9', 'MIN'] : ['MAJ', 'MIN'];
    for (const q of same) if (q !== p.q) add(p.r, q, fits(p.r, q) ? 2.4 : 1.6);
    if (p.q === 'MAJ') { add(p.r + 9, 'M7', 4.2); add(p.r + 4, 'MAJ', 1.2); add(p.r + 8, 'MAJ', 1.4); }
    if (p.q === 'MIN') { add(p.r + 8, 'MAJ7', 4); add(p.r + 4, 'MIN', 1, '#'); }
    if (p.seven && (p.r === 0 || p.r === 5)) { add(5, '7', 6); add(0, '7', 5); } // (a blues)
    const gap = y ? mod(y.pc - p.pc) : 0; if (gap === 2) add(p.r + 1, 'DIM', 5, '#'); if (gap === 10) add(p.r - 1, 'DIM', 4);
  }
  return out;
};
/** the chords to offer: those that most often come here, then the best of each kind of effect that is not among them, then the best of the rest
 *  @param {any[]} list @param {any} s @param {number} i @param {{ turns?: boolean, set?: boolean, most?: number }} [o] */
const offers = (list, s, i, o = {}) => {
  const where = o.set ? i : i + 1, rest = o.set ? list.filter((_, j) => j !== i) : list, now = o.set ? list[i] : list[i], beats = (now && now.beats) || 4;
  const put = (/** @type {any} */ c) => [...rest.slice(0, where), c, ...rest.slice(where)], shape = put({ deg: 'I', q: 'MAJ', beats }), { b, n } = around(shape, where, o.turns);
  const p = b < 0 ? null : read(shape[b], s), y = n < 0 ? null : read(shape[n], s), was = o.set && now ? read(now, s) : null, key = s.key || 0;
  const sevens = rest.filter(c => rich(read(c, s)?.q)).length * 2 > rest.length;
  const seen = new Set(), sound = (/** @type {Read} */ x) => x.pc + ':' + x.q; for (const c of [p, was, o.set ? null : y]) if (c) seen.add(sound(c));
  const found = [], minor = minorHome(s, rest), next = follows(p, minor);
  const often = [...next.keys()].map(k => { const [r, q] = k.split(' '); return /** @type {[any, number]} */ ([chord(s, +r, q), 1]); });
  for (const [c, worth] of [...candidates(s, p, y), ...often]) {
    const x = read(c, s); if (!x || seen.has(sound(x))) continue; seen.add(sound(x));
    const l = put({ ...c, beats }), why = at(l, s, where, o); if (!why) continue;
    let score = worth + (p ? ROOTS[mod(x.pc - p.pc)] : x.r === 0 ? 3 : 0) + (y ? ROOTS[mod(y.pc - x.pc)] * 0.7 : 0) + (inScale(x, s) ? 0.6 : 0);
    if (rest.length) score -= rich(x.q) === sevens ? 0 : OTHER; // (plain chords go on plain, and sevenths as sevenths)
    if (why.facts) score += why.facts.shared.length * 0.3; // (a chord that keeps something is easier to follow)
    let likely = next.get(x.r + ' ' + x.q) || 0; if (likely && y) likely *= 0.05 + (follows(x, minor).get(y.r + ' ' + y.q) || 0); // (and it has to lead on)
    found.push({ chord: l[where], why, score, likely, turn: null, name: '' });
  }
  // (as good as each other: the one nearer home by fifths, so that the order never changes by chance)
  const near = (/** @type {any} */ f) => mod((M.chordPcs(f.chord, key, s.scale || 'MAJOR')?.root ?? 0) - key) * 7 % 12;
  found.sort((a, b2) => b2.score - a.score || near(a) - near(b2));
  const most = o.most || MOST, chosen = /** @type {any[]} */ ([]), roots = /** @type {Record<string, number>} */ ({}), of = (/** @type {string} */ k) => chosen.filter(f => f.why.kind === k).length;
  const rootOf = (/** @type {any} */ f) => String(M.chordPcs(f.chord, key, s.scale || 'MAJOR')?.root), take = (/** @type {any} */ f) => { if (f) { chosen.push(f); const r = rootOf(f); roots[r] = (roots[r] || 0) + 1; } };
  const free = (/** @type {any} */ f, /** @type {number} */ alike) => !chosen.includes(f) && !chosen.some(c => c.why.id === f.why.id) && (roots[rootOf(f)] || 0) < alike;
  for (const f of [...found].sort((a, b2) => b2.likely - a.likely)) if (chosen.length < LIKELY && f.likely && !chosen.includes(f)) take(f);
  for (const k of KINDS) if (chosen.length < most && !of(k)) take(found.find(f => f.why.kind === k && free(f, 2)));
  for (const f of found) if (chosen.length < most && free(f, 1) && of(f.why.kind) < ALIKE) take(f);
  for (const f of found) if (chosen.length < 6 && !chosen.includes(f)) take(f);
  // the lowest note that leads best, where the chord after is known and it does more than the root would
  for (const f of chosen) {
    const l = put(f.chord), all = y ? inversions(l, s, where, o) : [], best = all.find(v => v.best), plain = all.find(v => v.inv === 0);
    if (best && plain && best.inv && plain.cost - best.cost >= 4) { f.chord = best.chord; f.turn = best; f.why = at(put(best.chord), s, where, o); }
    f.name = name(f.chord, s);
  }
  return chosen.sort((a, b2) => KINDS.indexOf(a.why.kind) - KINDS.indexOf(b2.why.kind));
};
root.S88ChordWhy = { voiced, at, chord, offers, inversions, smooth, under, name, members, pairs, facts: (/** @type {any[]} */ list, /** @type {any} */ s, /** @type {number} */ a, /** @type {number} */ b) => { const V = voiced(list, s); return factsOf(V[a].notes, V[b].notes, read(list[a], s), read(list[b], s), s); }, KINDS };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88ChordWhy;
})(typeof window !== 'undefined' ? window : globalThis);
