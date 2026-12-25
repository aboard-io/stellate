// STELLATE 88 app: THE CHORD LESSONS' SURFACE (docs/THEORY-PLAN.md, part 4; the words are ui/spl/libraries/changes.spl, the
// lessons ui/spl/studios/theory-harmony/chords-*). A few chords go round, each in a place of its own, and you do things to them:
// find one by ear, tap when home comes, put chords in, move one note of a chord by one key, slide the whole of it, play a line
// over it, choose between two, write the hand's rhythm, stack the partials of a low note. Every check is of what you did. What is
// played is made by S88Changes (os/music/changes.js) as an example of the theory shelf, and goes into a song as one.
//   check {changes: ...}   are [words]   found [places]   landed {at, n}   tones {at, want}   over {pairs, n}   notes {n, only, kinds}
//                          hits [steps]   partials [k]   answer I   key K   made {n, ends}   kept
// Places are counted from 1 in a lesson and from 0 here. A step says what it starts from (`set`), so each can be taken up by itself.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, E = window.S88Edits, Doc = window.S88Doc, L = window.S88L, W = window.S88World, X = window.S88Changes;
const step = () => /** @type {any} */ (A.roomStep()), mine = () => { const r = A.room(); return !!r && r.surface === 'changes' && !!U.room.id; };
const wait = (/** @type {number} */ ms) => new Promise(res => setTimeout(res, ms)), copy = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const TAP = 7, PARTS = ['CHORDS', 'BASS', 'TUNE'];
/** @typedef {{ word: string, notes?: number[], len: number }} Place */
const blank = () => ({ key: 'C', manner: 'held', bpm: 100, shape: false, tune: '', places: /** @type {Place[]} */ ([]), hits: /** @type {number[]} */ ([]), partials: /** @type {number[]} */ ([]), exact: false, full: false, hide: false, sel: -1 });
/** the music as it stands, and what you have done in this step */
let st = blank();
const did = { found: /** @type {number[]} */ ([]), wrong: 0, landed: 0, last: '', pads: /** @type {string[]} */ ([]), taps: /** @type {{ ms: number, ok: boolean, id: number }[]} */ ([]), version: 0, heard: /** @type {number[]} */ ([0]), answer: -1, kept: false, flash: 0, lit: '', hint: -1, said: '' };
let was = -1, first = '', count = 0, lag = 0, raw = /** @type {number[]} */ ([]), t0 = [0, 1, 2], drum = -1, size = 0;
const going = () => A.playing() || (!!A.chart && A.chart().state === 'PLAYING'); // (asked to play counts: the engine says so a moment later)
const go = () => { if (going()) return; if (!C.describe('transport.loop').on) C.exec('transport.loop', {}); C.exec('transport.play'); };
const write = (/** @type {Op[]} */ ops) => { if (ops.length) Doc.dispatch(ops, { label: 'CHORDS', history: false }); };
const band = () => Object.assign({ chords: 'Upright piano, model', bass: 'Upright bass, model', tune: 'Vibraphone, model' }, A.room() && A.room().band);

// ---- the music: an example of the shelf, made from the places. (The bass comes first: a new song's first track plays one note at a time)
const partialNotes = () => st.partials.map(k => X.partial(k));
function parts() {
  const s = band();
  if (st.partials.length) { const len = 32, all = partialNotes().map(p => p.note), rest = all.slice(1); return [{ name: 'BASS', sound: s.chords, text: X.text(all.slice(0, 1), len) }, ...(rest.length ? [{ name: 'CHORDS', sound: s.chords, text: X.text(rest, len, '?') }] : [])]; }
  const q = X.play(st.places, st); return [{ name: 'BASS', sound: s.bass, text: q.bass }, { name: 'CHORDS', sound: s.chords, text: q.chords }, ...(st.tune ? [{ name: 'TUNE', sound: s.tune, text: st.tune }] : [])];
}
const total = () => st.partials.length ? 32 : st.places.reduce((a, p) => a + p.len, 0) || 16;
const from = (/** @type {number} */ i) => st.places.slice(0, i).reduce((a, p) => a + p.len, 0);
/** what is written played, and the music kept going. again: from its first beat @param {boolean} [again] */
function play(again) {
  const len = total(), l = parts(), on = going(); if ((again || len !== size) && on) C.exec('transport.stop'); const /** @type {Op[]} */ ops = []; let d = M.song; const put = (/** @type {Op[]} */ q) => { ops.push(...q); d = O.applyAll(d, q); };
  PARTS.forEach((name, i) => { const p = l.find(x => x.name === name), t = t0[i], notes = p ? W.voice(p.text).notes : [], cur = d.tracks[t].cur || 0; if (len !== size) put(E.replacePattern(d, t, cur, /** @type {any} */ ({ len, notes }))); else put([O.set(['tracks', t, 'patterns', cur, 'notes'], notes)]); });
  if (len !== size) put(d.sections.map((_, k) => O.set(['sections', k, 'bars'], len / 16)));
  const key = X.note(st.key).pc, tuning = st.partials.length && st.exact ? X.tuning() : null; if ((d.key || 0) !== key) put([O.set(['key'], key)]); if (d.bpm !== st.bpm) put([O.set(['bpm'], st.bpm)]); if (JSON.stringify(d.tuning || null) !== JSON.stringify(tuning)) put([O.set(['tuning'], tuning)]);
  // (bare sine waves lie too far apart to beat: full notes have partials of their own, which agree with each other or do not)
  if (st.partials.length && (A.room() || {}).sine) { const pos = M.genPos('BASICS', st.full ? 2 : 0); for (const t of t0.slice(0, 2)) if (d.tracks[t].patch.ops[0].pos !== pos) put([O.set(['tracks', t, 'patch', 'ops', 0, 'pos'], pos), O.set(['tracks', t, 'patch', 'ops', 0, 'level'], st.full ? 50 : 100)]); }
  write(ops); size = len; if ((again || !going()) && on) go();
}
/** the music taken up from this place, so that what was put there is heard now @param {number} i */
const hearAt = i => { if (!A.playing() || U.room.phase === 'show') return; try { C.exec('arrange.locate', { bar: Math.floor(from(i) / 16) }); } catch (e) { /* no engine */ } };
/** where the music is, in steps since it began, or null @returns {number | null} */
const time = () => { if (!A.playing() || !M.heardSteps) return null; return M.heardSteps() - lag / (15000 / (M.song.bpm || 120)); };
const placeAt = (/** @type {number | null} */ at) => { if (at == null || !st.places.length) return -1; let s = ((at % total()) + total()) % total(); return st.places.findIndex(p => { s -= p.len; return s < 0; }); };
const ring = (/** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ ms, v = 104) => { try { if (M.start) M.start(); M.noteOn(t, n, v); setTimeout(() => { try { M.noteOff(t, n); } catch (e) { /* no engine */ } }, ms); } catch (e) { /* no engine */ } };

// ---- what a step starts from, and its answer for a step that comes after it
const wordsOf = () => st.places.map(p => p.notes ? X.wordOf(p.notes, st.key) || '?' : p.word);
/** @param {any} x */
function set(x) {
  if (!x) return; const r = A.room() || {};
  if (x.chords || x.partials) { st = Object.assign(blank(), { key: r.key || 'C', manner: r.manner || 'held', bpm: r.bpm || 100 }); st.places = (x.chords || []).map((/** @type {string} */ w) => ({ word: w, len: x.len || 16 })); }
  for (const k of /** @type {const} */ (['key', 'manner', 'bpm', 'shape', 'tune', 'exact', 'full', 'hide', 'hits', 'partials'])) if (x[k] != null) /** @type {any} */ (st)[k] = copy(x[k]);
  if (x.open) { const i = x.open - 1; st.sel = i; st.places[i].notes = X.shape(X.tones(st.places[i].word, st.key)); } // (from its root up, as its notes are named)
  if (st.manner === 'bossa' && !st.hits.length && !x.hits) st.hits = [0, 6, 12, 20, 26];
}
/** @param {any} q the check's `changes` */
function done(q) {
  if (!q) return; if (q.are) q.are.forEach((/** @type {string} */ w, /** @type {number} */ i) => { if (st.places[i]) st.places[i] = { word: w, len: st.places[i].len }; });
  if (q.tones) st.places[q.tones.at - 1].notes = reach(q.tones); if (q.hits) st.hits = copy(q.hits); if (q.partials) st.partials = copy(q.partials); if (q.key) st.key = q.key; if (q.answer) version(q.answer - 1);
}
/** the chord with the notes asked for, its voices moved as little as may be @param {{ at: number, want: string }} q */
function reach(q) { const p = st.places[q.at - 1], now = p.notes || X.voices(p.word, st.key), want = q.want.split(' ').map(n => X.note(n).pc), out = /** @type {number[]} */ ([]), left = want.slice();
  for (const n of now) { const best = left.map(pc => ({ pc, by: ((pc - n + 18) % 12) - 6 })).sort((a, b) => Math.abs(a.by) - Math.abs(b.by))[0]; if (best) { out.push(n + best.by); left.splice(left.indexOf(best.pc), 1); } }
  for (const pc of left) { const top = Math.max(...out); out.push(top + 1 + ((pc - top - 1) % 12 + 12) % 12); } return out; }
/** one of the two (or more) ways a step offers @param {number} i */
function version(i) { const s = step(), v = s && s.versions && s.versions[i]; if (!v) return; const hide = st.hide; set(Object.assign({}, s.set, v, { hide })); did.version = i; }

const check = () => { const s = step(); return s && s.check && s.check.changes || {}; };
/** the notes a step offers to play: each name the first key at or over the one before it, from the middle up */
const pads = () => { const s = step(), l = s && s.pads || []; let n = 64; return l.map((/** @type {string} */ name) => { const pc = X.note(name).pc; n = n + ((pc - n) % 12 + 12) % 12; const at = n; ++n; return { name, n: at }; }); };
/** tapped: the nearest coming of a chord asked for, and how far from it @param {number | null} at */
function tap(at) {
  did.flash = Date.now(); if (drum >= 0) ring(drum, TAP, 90, 112); const q = check().landed; if (at == null || !q) return; const len = q.every || total(), goals = q.every ? [0] : q.at.map((/** @type {number} */ i) => from(i - 1)), ms = 15000 / (M.song.bpm || 120); let off = 1e9, which = 0;
  for (const g of goals) for (const lap of [0, 1]) { const d = at - g - (Math.floor((at - g) / len) + lap) * len; if (Math.abs(d) < Math.abs(off)) { off = d; which = at - d; } }
  const by = off * ms, ok = Math.abs(by) <= (q.within || 240), name = String(Math.round(which)); did.taps.push({ ms: Math.round(by), ok, id: ++count }); if (did.taps.length > 8) did.taps.shift(); if (!ok) did.landed = Math.max(0, did.landed - 1); else if (name !== did.last) { did.landed++; did.last = name; }
  if (ok && q.every) { raw.push(by); if (raw.length > 6) raw.shift(); const mean = raw.reduce((a, b) => a + b, 0) / raw.length; if (raw.length === 6 && mean > 70 && raw.every(x => Math.abs(x - mean) < 45)) { lag += mean; raw = []; } } // (a loudspeaker without a wire is late by the same each time)
}
/** a note of the row played over the chords @param {string} name @param {number | null} at */
function note(name, at) {
  const p = pads().find((/** @type {any} */ x) => x.name === name); if (!p) return; did.lit = name; did.flash = Date.now(); ring(t0[2], p.n, 420); if (at == null) return; const q = check(), i = placeAt(at);
  if (q.notes && (!q.notes.only || q.notes.only.includes(name))) did.pads.push(name);
  if (q.over) { const id = name + ':' + i + ':' + Math.floor(at / total()), ok = q.over.pairs.some((/** @type {any[]} */ x) => x[0] === name && x[1] - 1 === i); if (ok && !did.pads.includes(id)) did.pads.push(id); did.said = ok ? 'yes' : 'no'; }
}
/** a chord in a place, and on to the next one that is empty @param {string} word @param {number} [i] */
function put(word, i) { const k = i != null ? i : st.sel >= 0 ? st.sel : st.places.findIndex(p => !p.word && !p.notes); if (!st.places[k]) return -1; st.places[k] = { word, len: st.places[k].len }; const next = st.places.findIndex((p, j) => j > k && !p.word && !p.notes), any = st.places.findIndex(p => !p.word && !p.notes); st.sel = next >= 0 ? next : any >= 0 ? any : k; return k; }
const STAIR = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'], SMALL = ['i', 'ii°', 'bIII', 'iv', 'v', 'bVI', 'bVII'], NUM = ['I', 'bII', 'II', 'bIII', 'III', 'IV', 'bV', 'V', 'bVI', 'VI', 'bVII', 'VII'];
/** the whole chord moved: a step of the key's own notes, or one key with its shape kept @param {number} i @param {number} by @param {boolean} scale */
function slide(i, by, scale) { const p = st.places[i], c = p && X.read(p.word); if (!c) return;
  if (scale) { const l = STAIR.includes(p.word) ? STAIR : SMALL, k = l.indexOf(p.word); if (k >= 0) p.word = l[((k + by) % 7 + 7) % 7]; return; }
  const tail = p.word.replace(/^[b#]?[IViv]+/, ''), num = NUM[((c.root + by) % 12 + 12) % 12]; p.word = (c.small ? num.replace(/[IV]+/, x => x.toLowerCase()) : num) + tail; }

const snap = () => copy({ st, version: did.version, heard: did.heard }), back = (/** @type {any} */ q) => { st = q.st; did.version = q.version; did.heard = q.heard; };
const marks = () => { let s = 0; return st.places.map((p, i) => { const w = wordsOf()[i], m = { at: s, len: p.len, says: X.name(w, st.key) || X.show(w) || '-' }; s += p.len; return m; }); };
A.chordsRoom = {
  now: () => ({ key: st.key, manner: st.manner, bpm: st.bpm, hide: st.hide, sel: st.sel, places: st.places.map((p, i) => { const w = wordsOf()[i]; return { word: w === '?' ? '' : w, show: w === '?' ? '' : X.show(w), name: w === '?' ? X.names(p.notes || [], st.key).join(' ') : X.name(w, st.key), notes: p.notes || null, names: p.notes ? X.names(p.notes, st.key) : [], len: p.len }; }), hits: st.hits, partials: partialNotes(), exact: st.exact }),
  did: () => did, at: () => time(), place: () => placeAt(time()), pads, total,
  /** the keys that sound in a place @param {number} i */
  keys: i => { if (st.partials.length) return partialNotes().map(p => p.note); const p = st.places[i]; return p ? p.notes || X.play(st.places, st).voiced[i] || [] : []; }, name: w => ({ show: X.show(w), name: X.name(w, st.key) }),
  /** what you made, as an example of the shelf: theory.use puts it in the song you came from */
  made: () => { const r = A.room() || {}, name = String(r.title || 'Chords'); return { id: 'harmony/mine/' + String(U.room.id || 'chords'), thing: { name, kind: 'chords', place: 'A lesson', region: 'New', who: 'You', use: 'Made in the lesson ' + name + '.', sure: 'own', source: ['You'], bpm: st.bpm, parts: parts(), marks: st.partials.length ? [] : marks() } }; },
};

const live = () => mine() && U.room.phase !== 'show', why = () => 'Open a chord lesson first', at = (/** @type {number | undefined} */ i) => i != null ? i : st.sel;
C.defs('studios', [
  { id: 'changes.select', args: { i: 'int' }, label: (c, a) => 'PLACE ' + ((a.i | 0) + 1), noIcon: 'its number', tip: 'Choose this place. Where a step asks you to find a chord, this is your answer', on: (c, a) => st.sel === a.i, when: (c, a) => live() && !!st.places[a.i], whyNot: why, gen: () => ({ i: 0 }),
    run: (c, a) => { const q = check().found; if (!q) { st.sel = a.i; return; } if (q.includes(a.i + 1)) { if (!did.found.includes(a.i)) did.found.push(a.i); did.said = 'yes'; } else { did.wrong++; did.said = 'no'; } did.last = String(a.i); } },
  { id: 'changes.put', args: { word: 'str', i: 'int?' }, label: (c, a) => X.show(a.word || 'A CHORD'), noIcon: 'its numeral', tip: (c, a) => 'Put ' + X.show(a.word) + ' in the chosen place', when: (c, a) => live() && !!X.read(a.word) && (a.i == null || !!st.places[a.i]), whyNot: () => 'It takes a numeral such as IV or V7, in a chord lesson', gen: () => ({ word: 'I' }), run: (c, a) => { const k = put(a.word, a.i); play(); if (k >= 0) hearAt(k); } },
  { id: 'changes.move', args: { voice: 'int?', by: 'int', i: 'int?', scale: 'bool?' }, label: (c, a) => a.by < 0 ? 'LOWER' : 'RAISE', icon: 'up', tip: 'Move one note of the chosen chord by a key, or with no voice the whole chord', when: (c, a) => live() && !!st.places[at(a.i)] && Math.abs(a.by) <= 12 && (a.voice == null || !!((st.places[at(a.i)].notes || [])[a.voice])), whyNot: () => 'Choose a chord first', gen: () => ({ by: 1 }),
    run: (c, a) => { const i = at(a.i), p = st.places[i]; if (a.voice == null) { slide(i, a.by, !!a.scale); play(); hearAt(i); return; } const n = (p.notes || [])[a.voice] + a.by; if (n < 40 || n > 88 || (p.notes || []).includes(n)) return; if (p.notes) p.notes[a.voice] = n; play(); hearAt(i); } },
  { id: 'changes.grow', args: { off: 'bool?' }, label: (c, a) => a.off ? 'TAKE THE TOP NOTE OFF' : 'ADD A NOTE ON TOP', icon: 'plus', tip: 'Another note, four keys over the top one', when: (c, a) => { const p = st.places[st.sel]; return live() && !!p && !!p.notes && (a.off ? p.notes.length > 3 : p.notes.length < 5); }, whyNot: () => 'This step has no chord open', gen: () => ({}), run: (c, a) => { const l = st.places[st.sel].notes; if (!l) return; if (a.off) l.splice(l.indexOf(Math.max(...l)), 1); else l.push(Math.max(...l) + 4); play(); hearAt(st.sel); } },
  { id: 'changes.tap', args: { at: 'num?' }, label: 'TAP', icon: 'hand', tip: 'Tap as the chord arrives. How early or late you were is measured', when: live, whyNot: why, gen: () => ({}), run: (c, a) => { tap(a.at == null ? time() : a.at); } },
  { id: 'changes.note', args: { name: 'str', at: 'num?' }, label: (c, a) => X.show(a.name || 'A NOTE'), noIcon: 'its name', tip: 'Play this note over the chords', when: (c, a) => live() && pads().some((/** @type {any} */ p) => p.name === a.name), whyNot: () => 'This step has no such note', gen: () => ({ name: (pads()[0] || { name: 'C' }).name }), run: (c, a) => { note(a.name, a.at == null ? time() : a.at); } },
  { id: 'changes.hit', args: { s: 'int' }, label: (c, a) => 'HIT ' + ((a.s | 0) / 2 + 1), noIcon: 'its number', tip: 'The fingers play here, or not', on: (c, a) => st.hits.includes(a.s), when: (c, a) => live() && st.manner === 'bossa' && a.s >= 0 && a.s < 32, whyNot: () => 'This step has no hand to write for', gen: () => ({ s: 0 }), run: (c, a) => { st.hits = st.hits.includes(a.s) ? st.hits.filter(x => x !== a.s) : st.hits.concat(a.s).sort((x, y) => x - y); play(); } },
  { id: 'changes.partial', args: { k: 'int' }, label: (c, a) => 'PARTIAL ' + (a.k | 0), noIcon: 'its number', tip: 'Add this partial of the low note, or take it out', on: (c, a) => st.partials.includes(a.k), when: (c, a) => live() && st.partials.length > 0 && a.k >= 1 && a.k <= 16 && !(st.partials.length === 1 && st.partials[0] === a.k), whyNot: () => 'This step has no partials, or this is the last one', gen: () => ({ k: 3 }), run: (c, a) => { st.partials = st.partials.includes(a.k) ? st.partials.filter(x => x !== a.k) : st.partials.concat(a.k).sort((x, y) => x - y); play(); } },
  { id: 'changes.version', args: { i: 'int' }, label: (c, a) => { const v = step() && (step().versions || [])[a.i]; return v ? String(v.name).toUpperCase() : 'ANOTHER WAY'; }, noIcon: 'its name', tip: 'Hear it this way', on: (c, a) => did.version === a.i, when: (c, a) => live() && !!(step() && (step().versions || [])[a.i]), whyNot: () => 'This step has only one way', gen: () => ({ i: 0 }), run: (c, a) => { version(a.i); if (!did.heard.includes(a.i)) did.heard.push(a.i); did.said = ''; play(true); } },
  { id: 'changes.answer', args: {}, label: 'THIS ONE', icon: 'check', tip: 'The one you hear now is your answer', when: () => live() && !!check().answer && did.heard.length > 1, whyNot: () => 'Hear them all first', gen: () => ({}), run: () => { did.answer = did.version; did.said = did.answer === check().answer - 1 ? 'yes' : 'no'; } },
  { id: 'changes.key', args: { key: 'str' }, label: (c, a) => X.show(a.key || 'A KEY'), noIcon: 'its name', tip: 'Move everything to this home note', on: (c, a) => st.key === a.key, when: (c, a) => live() && /^[A-G][b#]?$/.test(a.key || ''), whyNot: why, gen: () => ({ key: 'C' }), run: (c, a) => { st.key = a.key; for (const p of st.places) delete p.notes; play(true); } },
  { id: 'changes.keep', args: {}, label: 'ADD TO MY SONG', icon: 'check', tip: 'Put the chords, as you have made them, in the song you came from', when: () => mine(), whyNot: why, gen: () => ({}), run: () => { did.kept = true; } },
]);

const same = () => JSON.stringify([wordsOf(), st.hits, st.partials]);
/** how many things are not as the step began */
const changes = () => { const [a, b, c] = JSON.parse(first || '[[],[],[]]'), far = (/** @type {any[]} */ x, /** @type {any[]} */ y) => x.filter(q => !y.includes(q)).length + y.filter(q => !x.includes(q)).length; return wordsOf().filter((w, i) => w && w !== a[i]).length + far(st.hits, b) + far(st.partials, c); };
/** @param {any} q @returns {RoomScore | null} */
function scoreOf(q) {
  const n = A.roomCount;
  if (q.are) return n(q.are.filter((/** @type {string} */ w, /** @type {number} */ i) => !w ? st.places[i] && st.places[i].word : wordsOf()[i] === w).length, q.are.length, 'IN PLACE');
  if (q.found) return n(did.found.length, q.found.length, 'FOUND'); if (q.landed) return n(did.landed, q.landed.n, 'IN TIME');
  if (q.over) return n(did.pads.length, q.over.n, 'LANDED'); if (q.notes) { const k = new Set(did.pads).size, r = n(did.pads.length, q.notes.n, 'NOTES'); if (q.notes.kinds && k < q.notes.kinds) { r.ok = false; if (did.pads.length >= q.notes.n) r.text += ', ' + k + ' OF ' + q.notes.kinds + ' DIFFERENT'; } return r; }
  if (q.tones) { const p = st.places[q.tones.at - 1], want = q.tones.want.split(' ').map((/** @type {string} */ x) => X.note(x).pc), now = [...new Set((p && p.notes || []).map(x => x % 12))], r = n(want.filter((/** @type {number} */ x) => now.includes(x)).length, want.length, 'NOTES RIGHT'); if (now.length !== want.length) r.ok = false; return r; }
  const all = (/** @type {number[]} */ want, /** @type {number[]} */ now) => { const right = want.filter(x => now.includes(x)).length, r = n(right, want.length, 'IN PLACE'); if (now.length > right) { r.ok = false; r.text += ', ' + (now.length - right) + ' TO TAKE OUT'; } return r; };
  if (q.hits) return all(q.hits, st.hits); if (q.partials) return all(q.partials, st.partials); if (q.made) { const r = n(changes(), q.made.n, q.made.n === 1 ? 'CHANGE' : 'CHANGES'), last = wordsOf()[st.places.length - 1]; if (st.places.some(p => !p.word && !p.notes)) { r.ok = false; if (r.have >= r.need) r.text += ', A PLACE IS EMPTY'; } else if (r.ok && q.made.ends && q.made.ends.length && !q.made.ends.includes(last)) { r.ok = false; r.text += ', THE END IS NOT HOME'; } return r; }
  return null;
}
A.roomKinds.changes = /** @type {any} */ ({
  replay: true,
  async open(/** @type {any} */ room) {
    if (going()) C.exec('transport.stop'); await Promise.all([L.presetsReady('kits'), L.presetsReady('patches')]); A.setSong(JSON.stringify(A.INIT.song()), null, { label: room.title }); was = -1; size = 0; lag = 0; raw = [];
    // (three parts and a wood block for your taps, each on a track of its own)
    const s = Object.assign({ chords: 'Upright piano, model', bass: 'Upright bass, model', tune: 'Vibraphone, model' }, room.band), got = A.worldExampleOps(M.song, /** @type {any} */ ({ name: room.title, bpm: room.bpm || 100, parts: [{ name: 'BASS', sound: s.bass, text: 'c2@16' }, { name: 'CHORDS', sound: s.chords, text: 'c4@16' }, { name: 'TUNE', sound: s.tune, text: 'c5@16' }] }));
    if (got) write(got.ops); t0 = PARTS.map(n => M.song.tracks.findIndex(t => t.name === n)); drum = M.song.tracks.findIndex(t => t.mode === 3);
    write(t0.flatMap(t => [O.set(['tracks', t, 'mode'], 0), ...(room.level ? [O.set(['tracks', t, 'level'], room.level)] : [])])); // (many notes at once)
    const kit = window.S88Library.named(L.presets.kits || [], 'World kit, model'), p = kit && (kit.kit || []).find((/** @type {any} */ x) => String(x.name).toUpperCase() === 'WOODBLOCK'); if (drum >= 0 && p) write([O.set(['tracks', drum, 'kit', TAP], M.patch(Object.assign({ note: 60 }, A.clone(p), { name: 'YOU' })))]);
    // (a partial is a bare sine wave: the instrument without its breath, and with nothing filtered away)
    if (room.sine) for (const t of t0.slice(0, 2)) { const patch = A.clone(M.song.tracks[t0[0]].patch); patch.filter = 0; patch.fenv = 0; patch.level = 26; patch.ops.forEach((/** @type {any} */ o, /** @type {number} */ i) => { if (i) o.type = 'OFF'; }); write([O.set(['tracks', t, 'patch'], patch)]); }
    U.track = U.room.track = t0[0]; st = blank();
  },
  step() {
    const k = U.room.step, l = A.room().lesson, whole = (/** @type {any} */ s) => s.set && (s.set.chords || s.set.partials); U.room.busy++; let again = !size;
    try { if (k !== was + 1 && k !== was || k === 0) { let f = k; while (f > 0 && !whole(l[f])) --f; for (let i = f; i < k; ++i) { set(l[i].set); done((l[i].check || {}).changes); } again = true; }
      if (k !== was || k === 0) { set(l[k].set); if (whole(l[k])) again = true; else { st.hide = false; st.tune = l[k].set && l[k].set.tune || ''; } if (st.sel < 0 || !l[k].set || !l[k].set.open) st.sel = l[k].set && l[k].set.open ? l[k].set.open - 1 : l[k].choose || l[k].slide ? Math.max(0, st.places.findIndex((p, i) => ((l[k].check.changes || {}).are || [])[i] && ((l[k].check.changes || {}).are || [])[i] !== p.word)) : -1; }
      if (l[k].versions) { version(0); did.heard = [0]; }
      play(again); } finally { U.room.busy--; }
    was = k; U.room.track = t0[0]; first = same();
  },
  begin() { Object.assign(did, { found: [], wrong: 0, landed: 0, last: '', pads: [], taps: [], version: did.version, answer: -1, kept: false, said: '', hint: -1 }); },
  keep() {
    const saved = snap(), len0 = size;
    return () => { back(saved); size = len0; did.hint = -1; };
  },
  loop() { go(); },
  met(/** @type {any} */ c) { const q = c.changes; if (!q) return undefined; if (q.kept) return did.kept; if (q.answer) return did.answer === q.answer - 1; if (q.key) return st.key === q.key; const r = scoreOf(q); return !!r && r.ok; },
  score(/** @type {any} */ c) { return c.changes ? scoreOf(c.changes) : undefined; },
  async act(/** @type {any} */ x) {
    if (!mine() || x.do !== 'changes') return false; go(); const q = check(), bar = 15000 / (M.song.bpm || 120) * total(), loop = (max = 7000) => wait(Math.min(max, Math.max(2200, bar)));
    if (q.are) { for (let i = 0; i < q.are.length; ++i) { const p = st.places[i]; if (!q.are[i] || p.word === q.are[i]) continue; st.sel = i; await wait(350); done({ are: st.places.map((_, j) => j === i ? q.are[i] : st.places[j].word) }); play(); await wait(350); } play(true); await loop(9000); }
    else if (q.tones) { const want = reach(q.tones), p = st.places[q.tones.at - 1], l = p.notes = p.notes || X.voices(p.word, st.key); await wait(700); while (l.length < want.length) { l.push(Math.max(...l) + 4); play(); await wait(900); } for (let v = 0; v < l.length; ++v) while (l[v] !== want[v]) { l[v] += Math.sign(want[v] - l[v]); play(); await wait(800); } await loop(); }
    else if (q.found) { play(true); const end = Date.now() + Math.min(20000, bar * 1.1); while (Date.now() < end && mine()) { const i = placeAt(time()); did.hint = q.found.includes(i + 1) ? i : -1; await wait(40); } did.hint = -1; }
    else if (q.landed) { let was1 = -1; if (!q.landed.every) play(true); const end = Date.now() + (q.landed.every ? 6000 : Math.min(20000, bar * 1.2)), one = () => { const t = time(); return t == null ? -1 : q.landed.every ? Math.floor(t / q.landed.every) : placeAt(t); }; while (Date.now() < end && mine()) { const i = one(); if (i >= 0 && i !== was1 && (q.landed.every || q.landed.at.includes(i + 1))) { did.flash = Date.now(); if (drum >= 0) ring(drum, TAP, 90, 112); } was1 = i; await wait(12); } }
    else if (q.over) { let was1 = -1; const end = Date.now() + Math.min(12000, bar * 1.5); while (Date.now() < end && mine()) { const i = placeAt(time()); if (i !== was1) { const w = q.over.pairs.find((/** @type {any[]} */ y) => y[1] - 1 === i), p = w && pads().find((/** @type {any} */ y) => y.name === w[0]); if (p) { did.lit = p.name; did.flash = Date.now(); ring(t0[2], p.n, 900); } } was1 = i; await wait(20); } }
    else if (q.notes) { const l = pads(), only = q.notes.only, w = [0, 2, 1, 3, 4, 2, 3, 1, 0, 2, 4, 3]; for (const k of w) { const all = only ? l.filter((/** @type {any} */ y) => only.includes(y.name)) : l, p = all[k % all.length]; if (!mine()) break; did.lit = p.name; did.flash = Date.now(); ring(t0[2], p.n, 380); await wait(60000 / (M.song.bpm || 120) * (k % 2 ? 0.5 : 1)); } }
    else if (q.answer) { for (let i = 0; i < step().versions.length; ++i) { version(i); play(true); go(); await loop(6500); } version(q.answer - 1); play(true); go(); await loop(4000); }
    else if (q.hits || q.partials) { const k = q.hits ? 'hits' : 'partials'; for (const n of new Set([...st[k], ...q[k]])) { const on = q[k].includes(n); if (on === st[k].includes(n)) continue; st[k] = on ? st[k].concat(n).sort((a, b) => a - b) : st[k].filter(y => y !== n); play(); await wait(700); } await loop(5000); }
    else if (q.key) { await wait(500); done(q); play(true); go(); await loop(); }
    return true;
  },
});
})();
