// THE HOUSE LESSON'S EAR: what a draft is, the song it makes, and what a musician would say of it. Nothing here draws or plays.
//   blank()                    an empty draft
//   song(draft, make, words)   the Stellate song of a draft. make: { blank: () => an empty song, patch: name => its patch,
//                              kit: name => its pads }. words: { step } a loop of the layers so far, or {} for the whole song
//   listen(draft, layer)       remarks, the one that matters most first: { id, v, good, fix }. id: a message (house-ID),
//                              v: its values, fix: draft => the draft with it put right
//   interval(n)                what a distance in semitones is called, and what it does: a message (house-iv-NAME)
// Everything is in A minor: only white keys, and a low A at 55 Hz, just over a club's kick.
(function (root) {
'use strict';
const LAYERS = ['kick', 'clap', 'hats', 'bass', 'chords', 'hook'], BEATS = [0, 4, 8, 12], OFF = [2, 6, 10, 14], BLOCKS = 6;
const SCALE = [0, 2, 3, 5, 7, 8, 10], LETTERS = 'ABCDEFG', A1 = 33;
const has = (row, s) => row[s] != null, steps = row => Object.keys(row).map(Number).sort((a, b) => a - b), copy = x => JSON.parse(JSON.stringify(x));
const mod = (a, n) => ((a % n) + n) % n, letter = n => LETTERS[SCALE.indexOf(mod(n - 9, 12))];
const fill = (at, v = 1) => Object.fromEntries(at.map(s => [s, v]));

/** the second bar's chord: its root, as degrees of the scale over A and as the bass plays it, and its notes near the first chord's */
const SECOND = {
  A: { up: 0, low: 33, notes: null },
  F: { up: 5, low: 29, notes: [57, 60, 64, 67] },
  G: { up: 6, low: 31, notes: [57, 59, 62, 67] },
  D: { up: 3, low: 38, notes: [57, 60, 62, 65] },
  E: { up: 4, low: 28, notes: [59, 62, 64, 67] },
};
/** the first chord, plainer to richer. The richest leaves its A to the bass */
const COLOUR = { triad: [57, 60, 64], seventh: [57, 60, 64, 67], ninth: [60, 64, 67, 71] };
const SOUND = {
  kit: 'Club kit',
  bass: { round: 'Sub bass', rubber: 'GM synth bass 1', reed: 'FM bass' },
  chords: { organ: 'Percussion organ, model', piano: 'Grand piano, model', glass: 'FM organ' },
  hook: { pluck: 'Synth pluck', organ: 'Percussion organ, model', bars: 'Marimba, model' },
};
const blank = () => ({
  v: 2, at: 0, name: '', swing: 50,
  kick: {}, clap: {}, open: {}, closed: {},
  bass: {}, bassUp: 0, bassSound: 'round',
  colour: '', stab: {}, second: '', chordSound: 'organ',
  hook: {}, hookUp: 0, answer: 'same', hookSound: 'pluck',
  plan: null,
});
/** eight bars a block, one row a layer: it opens on the drums, adds, takes the floor away, and gives it back */
const PLAN = { kick: [1, 1, 1, 0, 1, 1], clap: [0, 1, 1, 0, 1, 1], hats: [1, 1, 1, 1, 1, 1], bass: [0, 1, 1, 0, 1, 0], chords: [0, 0, 1, 1, 1, 0], hook: [0, 0, 0, 1, 1, 0] };

/** a bass note is kept as degrees of the scale over the root, so that the same shape can stand on another chord */
const bassNote = (degree, chord, up) => {
  const c = SECOND[chord] || SECOND.A, step = mod(SCALE[(c.up + degree) % 7] - SCALE[c.up], 12);
  // (the one place where the shape would make a tritone, B over F, takes the fifth instead)
  return c.low + (step === 6 ? 7 : step) + (degree >= 7 ? 12 : 0) + 12 * up;
};
const BASS_ROWS = [7, 6, 4, 3, 2, 0], HOOK_ROWS = [81, 79, 77, 76, 74, 72, 71, 69];
const homeChord = d => COLOUR[d.colour] || [], secondChord = d => d.second && d.second !== 'A' ? SECOND[d.second].notes : homeChord(d);
/** the hook's second bar: the same again, the same with its last note taken home to A, or a silence */
function answer(d) {
  const at = steps(d.hook);
  if (!at.length || d.answer === 'rest') return {};
  return d.answer === 'home' ? { ...d.hook, [at.at(-1)]: at.length > 1 && d.hook[at.at(-2)] < 73 ? 69 : 81 } : d.hook;
}

// ----------------------------------------------------------------------- the song
const note = (s, n, l, v) => ({ s, n, l, v });
/** as long as it may be, and never into the next note */
const held = (at, i, most, end) => Math.min(most, (at[i + 1] ?? end) - at[i]);
function notesOf(d, layer) {
  const out = [], both = f => { f(0); f(16); };
  if (layer === 'kick') both(o => steps(d.kick).forEach(s => out.push(note(o + s, 0, 1, s % 4 ? 84 : 108))));
  if (layer === 'clap') both(o => steps(d.clap).forEach(s => out.push(note(o + s, 2, 1, s % 4 ? 70 : 98))));
  if (layer === 'hats') both(o => {
    steps(d.closed).forEach(s => has(d.open, s) || out.push(note(o + s, 3, 1, s % 4 === 0 ? 58 : s % 2 ? 72 : 82)));
    steps(d.open).forEach(s => out.push(note(o + s, 4, 1, 88)));
  });
  if (layer === 'bass') [d.second && 'A', d.second || 'A'].forEach((c, bar) => {
    const at = steps(d.bass);
    at.forEach((s, i) => out.push(note(16 * bar + s, bassNote(d.bass[s], c || 'A', d.bassUp), held(at, i, 2, 16), s % 4 === 2 ? 104 : 94)));
  });
  if (layer === 'chords') [homeChord(d), secondChord(d)].forEach((chord, bar) => {
    const at = steps(d.stab);
    at.forEach((s, i) => chord.forEach(n => out.push(note(16 * bar + s, n, held(at, i, d.chordSound === 'piano' ? 2 : 1.5, 16), s % 4 ? 88 : 78))));
  });
  if (layer === 'hook') [d.hook, answer(d)].forEach((row, bar) => {
    const at = steps(row);
    at.forEach((s, i) => out.push(note(16 * bar + s, row[s] + 12 * d.hookUp, held(at, i, 3, 16), i ? 84 : 94)));
  });
  return out;
}
/** a drum pushed a little, as a club record's are: some drive, and a compressor that lets the hit through */
const PUSH = [
  {type: "FUZZLAB",
    p: [58.248318,55,50,50,0,39,50,50,60,3.571429,0,0,58,100,100,39.232221,0,0,0,50,0,100,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,78,0],steps: 65535,mix: 90,on: 1},
  {type: "LIMITLAB",
    p: [40,75.633742,0.794328,5.011872,0,39,50,50,60,28.571429,0,50,50,50,100,50,0,0,50,50,50,100,50,0,0,50,50,50,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,90],steps: 65535,mix: 40,on: 1},
];
const MIX = {
  kick: { level: 74, sends: [0, 0, 0], inserts: PUSH }, clap: { level: 72, sends: [0, 0, 22], inserts: PUSH }, hats: { level: 78, sends: [0, 0, 6], pan: 8 },
  bass: { level: 88, sends: [0, 0, 0] }, chords: { level: 44, sends: [14, 0, 26], pan: -8 }, hook: { level: 46, sends: [34, 0, 24], pan: 10 },
};
/** how much louder or softer a sound is than the first of its layer: choosing one changes the colour and not the balance */
const TRIM = { rubber: -34, reed: -8, piano: -6, glass: 6, organ: 0, bars: 22 };
/** the layers a step has reached: earlier ones go on sounding, later ones wait */
const REACHED = [1, 2, 3, 4, 4, 5, 5, 6, 6, 6];
function song(d, make, { step, names = LAYERS, off = {}, scene = ['A', 'B'] } = {}) {
  const s = make.blank(), drum = s.tracks[0], voice = s.tracks[1], loop = step != null, reached = loop ? REACHED[step] : 6, plan = d.plan || PLAN;
  Object.assign(s, { bpm: 124, swing: d.swing, swingDiv: 16, key: 9, scale: 'MINOR', meter: { num: 4, den: 4 } });
  const sound = { bass: SOUND.bass[d.bassSound], chords: SOUND.chords[d.chordSound], hook: SOUND.hook[d.hookSound] };
  s.tracks = LAYERS.map((layer, i) => {
    const t = copy(i < 3 ? drum : voice), p = t.patterns[0], notes = i < reached ? notesOf(d, layer) : [];
    Object.assign(t, { name: names[i], mode: i < 3 ? 3 : layer === 'bass' ? 1 : 0, follow: 'OFF', cur: 0, pan: 0, mute: off[layer] ? 1 : 0, ...copy(MIX[layer]) });
    t.level += TRIM[layer === 'bass' ? d.bassSound : layer === 'chords' ? d.chordSound : layer === 'hook' ? d.hookSound : ''] || 0;
    if (i < 3) t.kit = copy(make.kit(SOUND.kit)); else t.patch = copy(make.patch(sound[layer]));
    t.patterns = [{ ...copy(p), name: 'A', len: 32, notes }, { ...copy(p), name: 'B', len: 32, notes: [] }];
    return t;
  });
  const q = { triad: 'MIN', seventh: 'M7', ninth: 'MIN9' }[d.colour] || 'MIN', two = { F: ['VI', 'MAJ7'], G: ['VII', 'ADD9'], D: ['iv', 'M7'], E: ['v', 'M7'] }[d.second];
  const chords = [{ deg: 'i', q, inv: 0, beats: 4 }, two ? { deg: two[0], q: two[1], inv: 0, beats: 4 } : { deg: 'i', q, inv: 0, beats: 4 }];
  Object.assign(s.progs[0], { chords, home: { ...chords[0] } });
  const base = s.scenes[0], blocks = loop ? [null] : Array.from({ length: BLOCKS }, (_, b) => b);
  s.scenes = blocks.map((b, i) => ({ ...copy(base), id: 's' + (i + 1), name: String.fromCharCode(65 + i), color: ['GREEN', 'BLUE', 'ORANGE'][i % 3], pats: LAYERS.map(l => (b == null || plan[l][b] ? 0 : 1)) }));
  s.sections = s.scenes.map(x => ({ scene: x.id, bars: loop ? 2 : 8 }));
  return s;
}

// ----------------------------------------------------------------------- what a musician hears
const NAMES = ['root', 'half', 'second', 'minor-third', 'third', 'fourth', 'tritone', 'fifth', 'flat-sixth', 'sixth', 'seventh', 'major-seventh'];
const interval = n => (n === 12 ? 'octave' : NAMES[mod(n, 12)]);
const say = (id, v = {}, fix = null) => ({ id, v, good: false, fix }), praise = (id, v = {}) => ({ id, v, good: true, fix: null });
const put = (key, value) => d => ({ ...d, [key]: value });
/** the draft's bass notes that sit on a kick */
const onKick = d => steps(d.bass).filter(s => has(d.kick, s));

const EAR = {
  kick(d) {
    const at = steps(d.kick), gone = BEATS.filter(b => !has(d.kick, b)), more = at.filter(s => s % 4);
    if (!at.length) return [say('kick-none', {}, put('kick', fill(BEATS)))];
    if (gone.length) return [say('kick-gone', { beat: gone[0] / 4 + 1, count: gone.length }, x => ({ ...x, kick: { ...fill(BEATS), ...x.kick } }))];
    if (more.length > 2) return [say('kick-busy', { count: more.length }, put('kick', fill(BEATS)))];
    return more.length ? [praise('kick-push')] : [praise('kick-four')];
  },
  clap(d) {
    const out = [], back = has(d.clap, 4) && has(d.clap, 12), up = OFF.filter(s => has(d.open, s));
    if (!back) out.push(say('clap-back', {}, x => ({ ...x, clap: { ...x.clap, 4: 1, 12: 1 } })));
    if (up.length < 4) out.push(say('open-off', { count: up.length }, x => ({ ...x, open: { ...x.open, ...fill(OFF) } })));
    const on = steps(d.open).filter(s => s % 4 === 0);
    if (on.length) out.push(say('open-on', {}, x => ({ ...x, open: Object.fromEntries(Object.entries(x.open).filter(([s]) => s % 4)) })));
    if (back && up.length === 4) out.push(praise('clap-good'));
    return out;
  },
  hats(d) {
    const n = steps(d.closed).filter(s => s % 2).length;
    if (!n) return [say('hats-none', {}, x => ({ ...x, closed: fill([...Array(16).keys()].filter(s => s % 4 !== 2)) }))];
    if (d.swing <= 50) return [say('hats-straight', {}, put('swing', 56))];
    return [praise(d.swing > 58 ? 'hats-far' : 'hats-swing')];
  },
  time(d) {
    const at = steps(d.bass), hit = onKick(d), late = at.filter(s => s % 4);
    if (!at.length) return [say('bass-none', {}, put('bass', fill(OFF, 0)))];
    if (hit.length >= 3 || hit.length === at.length) return [say('bass-kick', { count: hit.length }, x => ({ ...x, bass: Object.fromEntries(Object.entries(x.bass).map(([s, n]) => [has(x.kick, s) ? +s + 2 : s, n])) }))];
    if (at.length > 9) return [say('bass-busy', { count: at.length })];
    const gaps = OFF.every(s => has(d.bass, s)) && !hit.length;
    if (!late.some(s => s % 2)) return [...(gaps ? [praise('bass-off')] : []), say('bass-sixteenth', {}, x => ({ ...x, bass: { ...x.bass, 7: x.bass[6] ?? 0 } }))];
    return [praise('bass-pushed', { count: 16 - at.length })];
  },
  bass(d) {
    const at = steps(d.bass), n = at.map(s => d.bass[s]), out = [], first = steps(d.bass)[0];
    if (!n.length) return EAR.time(d);
    if (d.bassUp < 0) out.push(say('bass-low', {}, put('bassUp', 0)));
    if (d.bassUp > 0) out.push(say('bass-high', {}, put('bassUp', 0)));
    if (new Set(n).size === 1) out.push(say('bass-one', {}, x => ({ ...x, bass: Object.fromEntries(at.map((s, i) => [s, i % 2 ? (n[0] === 7 ? 0 : 7) : x.bass[s]])) })));
    if (d.bass[first] % 7) out.push(say('bass-first', { note: LETTERS[d.bass[first] % 7] }, x => ({ ...x, bass: { ...x.bass, [first]: 0 } })));
    if (n.includes(7) && n.includes(0)) out.push(praise('bass-octave'));
    if (n.includes(4)) out.push(praise('bass-fifth'));
    if (n.includes(6)) out.push(praise('bass-seventh'));
    if (n.includes(2)) out.push(praise('bass-third'));
    if (n.includes(3)) out.push(praise('bass-fourth'));
    return out;
  },
  chords(d) {
    const at = steps(d.stab), on = at.filter(s => s % 4 === 0), out = [];
    if (!d.colour) return [say('chord-none', {}, put('colour', 'seventh'))];
    if (!at.length) return [say('stab-none', {}, put('stab', fill([2, 5, 10, 13])))];
    if (on.length === at.length) out.push(say('stab-on', {}, put('stab', fill([2, 5, 10, 13]))));
    else if (at.length > 7) out.push(say('stab-busy', { count: at.length }, put('stab', fill([2, 5, 10, 13]))));
    else out.push(praise('stab-good'));
    if (d.bassUp > 0) out.push(say('bass-high', {}, put('bassUp', 0)));
    return out;
  },
  second(d) {
    if (!d.second) return [say('second-none', {}, put('second', 'F'))];
    if (d.second === 'A') return [praise('second-stay')];
    const a = homeChord(d), b = secondChord(d), stay = a.filter(n => b.includes(n)), move = b.filter(n => !a.includes(n));
    if (stay.length === a.length) return [move.length ? praise('second-joins', { was: stay.map(letter).join(', '), added: move.map(letter).join(', ') }) : praise('second-bass', { was: letter(33), now: letter(SECOND[d.second].low) }), praise('second-' + d.second.toLowerCase())];
    return [praise('second-moves', { chord: d.second, count: stay.length, stay: stay.map(letter).join(', '), move: move.map(letter).join(', ') }), praise('second-' + d.second.toLowerCase())];
  },
  hook(d) {
    const at = steps(d.hook), n = at.map(s => d.hook[s]), out = [], chord = homeChord(d).map(x => mod(x, 12)).concat(9);
    if (n.length < 2) return [say('hook-none', {}, put('hook', { 0: 76, 3: 79, 6: 76 }))];
    // (a passing note is spice: only one that sounds with the chord, or is held, is worth a word)
    const long = s => (at[at.indexOf(s) + 1] ?? 16) - s > 2;
    const rub = at.find(s => (has(d.stab, s) || long(s)) && !chord.includes(mod(d.hook[s], 12)) && chord.includes(mod(d.hook[s] - 1, 12)));
    if (rub != null) { const x = d.hook[rub]; out.push(say('hook-rub', { note: letter(x), under: letter(x - 1), step: rub }, y => ({ ...y, hook: { ...y.hook, [rub]: x - 1 } }))); }
    if (n.length > 7) out.push(say('hook-busy', { count: n.length }));
    const leap = n.findIndex((x, i) => i && Math.abs(x - n[i - 1]) > 7);
    if (leap > 0) out.push(praise('hook-leap', { from: letter(n[leap - 1]), to: letter(n[leap]) }));
    if (new Set(n).size === 1) out.push(praise('hook-one'));
    const two = answer(d), same = at.every(s => two[s] === d.hook[s]);
    out.push(praise(same ? 'hook-same' : d.answer === 'home' ? 'hook-home' : 'hook-rest'));
    if (d.hookUp < 0) out.push(say('hook-low', {}, put('hookUp', 0)));
    if (d.hookUp > 0) out.push(say('hook-high', {}, put('hookUp', 0)));
    return out;
  },
  plan(d) {
    const p = d.plan || PLAN, col = b => LAYERS.map(l => p[l][b]), sum = b => col(b).reduce((a, x) => a + x, 0), all = [...Array(BLOCKS).keys()], out = [];
    const full = all.find(b => sum(b) === 6), still = all.find(b => b && col(b).join() === col(b - 1).join()), empty = all.find(b => !sum(b));
    if (empty != null) out.push(say('plan-empty', { block: empty + 1 }, x => ({ ...x, plan: { ...p, hats: p.hats.map((v, b) => (b === empty ? 1 : v)) } })));
    if (sum(0) > 3) out.push(say('plan-all', {}, put('plan', copy(PLAN))));
    const back = all.some(b => !p.kick[b] && all.some(c => c < b && p.kick[c]) && all.some(c => c > b && p.kick[c]));
    if (!back) out.push(say('plan-floor', {}, x => ({ ...x, plan: { ...p, kick: p.kick.map((v, b) => (b === 3 ? 0 : b === 2 || b === 4 ? 1 : v)), bass: p.bass.map((v, b) => (b === 3 ? 0 : v)) } })));
    if (still != null) out.push(say('plan-still', { a: still, b: still + 1 }));
    if (full == null) out.push(say('plan-full', {}, x => ({ ...x, plan: Object.fromEntries(LAYERS.map(l => [l, p[l].map((v, b) => (b === 4 ? 1 : v))])) })));
    if (!out.length) out.push(praise('plan-good'));
    return out;
  },
};
const listen = (d, layer) => { const l = EAR[layer](d); return [...l.filter(x => !x.good), ...l.filter(x => x.good)]; };
/** the whole song: what is still worth changing, one from each layer, and then what holds it up */
function review(d) {
  const l = ['kick', 'clap', 'hats', 'time', 'bass', 'chords', 'second', 'hook', 'plan'].map(k => listen(d, k)), seen = new Set(), once = x => !seen.has(x.id) && seen.add(x.id);
  return [...l.map(x => x.find(y => !y.good)).filter(Boolean).filter(once), ...l.map(x => x.find(y => y.good)).filter(Boolean).filter(once)];
}
const api = { LAYERS, BEATS, OFF, BLOCKS, PLAN, SOUND, SECOND, COLOUR, BASS_ROWS, HOOK_ROWS, REACHED, blank, song, listen, review, interval, letter, bassNote, homeChord, secondChord, answer, steps, fill };
root.S88House = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'object' ? window : globalThis);
