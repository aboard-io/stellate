// STELLATE 88 app: THE VOICE LESSONS' SURFACE (docs/THEORY-PLAN.md; the words are ui/spl/libraries/voicing.spl, the lessons
// ui/spl/studios/theory-harmony/voices-*). An example of the theory shelf goes round, a voice a track, and you do things to it:
// leave a voice out, sing one yourself on a pad, hold the drone, say where a voice comes in, move a voice nearer or further off,
// write its notes, tune it against another. What you have made is kept here (m) and the song is written from it, so a
// demonstration is taken back by putting m back.
//   checks   voices [names]   sung {n, on}   held {secs, on}   enters {VOICE: step}   apart {voice, by}   wrote {voice, text}
//            mirrors {a, b, n}   rubs {a, b, n}   cents {voice, lo, hi}   piece ID   own N   taken
// Places are steps, sixteen a bar; `slot` in a step is how many of them one place of the picture is.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, Doc = window.S88Doc, E = window.S88Edits, L = window.S88L, W = window.S88World;
/** @typedef {{ s: number, n: number, l: number, v: number }} Sung */
/** @typedef {{ name: string, sound: string, notes: Sung[], on: boolean, cents: number, shift: number, moved: number }} Voice */
/** @typedef {{ id: string, name: string, bpm: number, len: number, voices: Voice[] }} Made */
const step = () => /** @type {any} */ (A.roomStep()), mine = () => { const r = A.room(); return !!r && r.surface === 'voices' && !!U.room.id; };
const wait = (/** @type {number} */ ms) => new Promise(res => setTimeout(res, ms));
const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const st = { m: /** @type {Made} */ ({ id: '', name: '', bpm: 90, len: 16, voices: [] }), at: /** @type {number[]} */ ([]), vib: /** @type {number[][]} */ ([]), you: -1, youIs: '', was: -1, taken: false, lag: 0, snap: /** @type {Made | null} */ (null), first: /** @type {string[]} */ ([]),
  taps: /** @type {{ ms: number, ok: boolean, id: number }[]} */ ([]), raw: /** @type {number[]} */ ([]), count: 0, run: 0, last: -1, down: false, note: -1, held: 0, heldAt: 0, flash: 0, got: /** @type {Record<number, number>} */ ({}) };
const thing = () => W.get(st.m.id), voice = (/** @type {any} */ name) => st.m.voices.find(v => v.name === String(name)), slot = () => (step() && step().slot) || 8, span = () => (step() && step().span) || st.m.len; // (a piece that goes round more than once is written in one round, and all the others follow)
const write = (/** @type {Op[]} */ ops) => { if (ops.length) Doc.dispatch(ops, { label: 'THE VOICES', history: false }); };
const msStep = () => 15000 / (M.song.bpm || 120);
/** where the music is, in steps of the piece, or null @returns {number | null} */
const place = () => { if (!A.playing() || !M.heardSteps) return null; const q = M.heardSteps() - st.lag / msStep(), n = st.m.len; return ((q % n) + n) % n; };
const going = () => A.playing() || (!!A.chart && A.chart().state === 'PLAYING'); // (asked to play counts: the engine says so a moment later)
const go = () => { if (going()) return; if (!C.describe('transport.loop').on) C.exec('transport.loop', {}); C.exec('transport.play'); };

// ---- the notes a voice moves among: the white keys, with the black ones the piece has in place of their neighbours
const ladder = (() => { let key = '', got = /** @type {number[]} */ ([]); return () => {
  const s = step(), own = s && s.scale, used = new Set(own || [].concat(.../** @type {any} */ (st.m.voices.map(v => v.notes.map(n => n.n % 12))))), k = [...used].join() + (own ? 'o' : ''); if (k === key) return got; key = k;
  const pcs = own ? own.slice() : [0, 2, 4, 5, 7, 9, 11].map(p => p); if (!own) for (const p of used) if (!pcs.includes(p)) { const swap = used.has((p + 11) % 12) && !used.has((p + 1) % 12) ? (p + 1) % 12 : (p + 11) % 12, i = pcs.indexOf(swap); if (i >= 0) pcs[i] = p; else pcs.push(p); }
  const all = new Set(pcs); got = Array.from({ length: 128 }, (_, n) => n).filter(n => all.has(n % 12)); return got; }; })();
const rung = (/** @type {number} */ n) => { const l = ladder(); let i = l.indexOf(n); if (i < 0) i = l.findIndex(q => q > n); return i; };
/** how far apart two notes are, counted as singers count: a unison is 1, a fifth 5, an octave 8 */
const apart = (/** @type {number} */ a, /** @type {number} */ b) => Math.abs(rung(a) - rung(b)) + 1;
const NAMES = ['c', 'c#', 'd', 'eb', 'e', 'f', 'f#', 'g', 'ab', 'a', 'bb', 'b'], nameOf = (/** @type {number} */ n) => NAMES[n % 12] + (Math.floor(n / 12) - 1);

/** a voice's notes as they sound: from where it comes in, round the end @param {Voice} v @returns {Sung[]} */
const heardOf = v => { const n = st.m.len; if (!v.shift) return v.notes; const out = /** @type {Sung[]} */ ([]);
  for (const q of v.notes) { const s = (q.s + v.shift) % n, l = Math.min(q.l, n - s); out.push({ ...q, s, l }); if (l < q.l) out.push({ ...q, s: 0, l: q.l - l }); } return out.sort((a, b) => a.s - b.s); };
/** the note a voice has at a place, or null @param {Voice | undefined} v @param {number} s */
const noteAt = (v, s) => v ? heardOf(v).find(q => q.s <= s && q.s + q.l > s) || null : null;

/** what m says, in the song: each voice's notes, whether it is heard, its tuning */
function sync() {
  const s = M.song, /** @type {Op[]} */ ops = []; st.m.voices.forEach((v, i) => {
    const t = st.at[i], tr = s.tracks[t]; if (!tr) return; const p = tr.cur || 0, notes = heardOf(v).map(q => M.note({ s: q.s, n: q.n, l: q.l, v: q.v || 96 }));
    if (JSON.stringify(tr.patterns[p].notes.map(q => [q.s, q.n, q.l])) !== JSON.stringify(notes.map((/** @type {Note} */ q) => [q.s, q.n, q.l]))) ops.push(O.set(['tracks', t, 'patterns', p, 'notes'], notes));
    if (!!tr.mute !== !v.on) ops.push(O.set(['tracks', t, 'mute'], v.on ? 0 : 1));
    (tr.patch.ops || []).forEach((q, k) => { if (q.type !== 'OFF' && (q.fine || 0) !== v.cents) ops.push(O.set(['tracks', t, 'patch', 'ops', k, 'fine'], v.cents)); });
    (st.vib[i] || []).forEach((amt, k) => { const q = (tr.patch.mod || [])[k], to = step() && step().tune ? 0 : amt; if (q && q.dst === 'PITCH' && q.amt !== to) ops.push(O.set(['tracks', t, 'patch', 'mod', k, 'amt'], to)); }); }); // (tuned with a still voice: a vibrato hides the beating)
  write(ops);
}
const tempo = (/** @type {number} */ b) => { st.m.bpm = b; if (M.song.bpm !== b) write([O.set(['bpm'], b)]); };
/** a song of m's voices, each on a track, with one more for you */
function lay() {
  const x = thing(), s0 = /** @type {Song} */ (clone(A.INIT.song())); if (!x) return; const got = A.worldExampleOps(s0, x); if (!got) return; let s = O.applyAll(s0, got.ops);
  st.at = st.m.voices.map(v => s.tracks.findIndex(t => t.name === v.name)); st.vib = st.at.map(t => (s.tracks[t].patch.mod || []).map((/** @type {any} */ q) => q.amt)); s = O.applyAll(s, E.addTrack(s, { name: 'YOU', mode: 0 })); st.you = s.tracks.length - 1; st.youIs = '';
  const on = going(); if (on) C.exec('transport.stop'); A.setSong(JSON.stringify(s), null, { label: st.m.name, quiet: true }); U.track = U.room.track = st.at[0]; sync(); yours(); if (on) go();
}
/** an example of the shelf, or one written in the lesson, taken as it stands @param {any} x */
function use(x) {
  const r = typeof x === 'string' ? W.get(x) : x; if (!r || W.sort(r) !== 'example') throw new Error('The shelf has no example ' + (x && x.id || x)); if (typeof x !== 'string') W.put([x]);
  const q = W.score(r);
  st.m = { id: r.id, name: r.name, bpm: r.bpm || 90, len: q.len,
    voices: q.parts.map(p => ({
      name: p.name, sound: p.sound, on: true, cents: p.tune, shift: 0, moved: 0,
      notes: p.notes.map(n => ({ ...n, v: n.v || 96 }))
    }))
  };
  lay();
  st.first = keys();
}
/** the voice you sing: your track has its sound */
const want = () => { const s = step(), c = s && s.check, l = c ? c.all || [c] : [], q = l.find((/** @type {any} */ x) => x.sung || x.held); return q ? { ...(q.sung || q.held), kind: q.sung ? 'sung' : 'held' } : null; };
function yours() { const w = want(), v = w && voice(w.on), tr = M.song.tracks[st.you]; if (!v || !tr || st.youIs === v.sound) return; const p = L.presetNamed('patches', v.sound); if (p && L.patchFrom) { write([O.set(['tracks', st.you, 'patch'], L.patchFrom(p))]); st.youIs = v.sound; } }
const keys = () => { const z = slot(), out = /** @type {string[]} */ ([]); st.m.voices.forEach((v, i) => { for (let s = 0; s < span(); s += z) { const q = noteAt(v, s); out.push(i + ':' + s + ':' + (q ? q.n : '-')); } }); return out; };
const changes = () => { const was = new Set(st.first); return keys().filter(k => !was.has(k)).length; };

// ---- what you can do to it
const hear = (/** @type {string[] | null} */ names) => { for (const v of st.m.voices) v.on = !names || names.includes(v.name); sync(); };
/** the whole voice, so many notes of the scale up or down @param {Voice} v @param {number} by */
function move(v, by) { const l = ladder(), to = v.notes.map(q => l[rung(q.n) + by]); if (to.some(n => n == null || n < 24 || n > 96)) return; v.notes = v.notes.map((q, i) => ({ ...q, n: to[i] })); v.moved += by; sync(); }
/** one place of a voice given a note, or none @param {Voice} v @param {number} at @param {number | null} n @param {number} z */
function put(v, at, n, z) {
  for (let lap = 0; lap < st.m.len; lap += span()) { const a = ((lap + at * z - v.shift) % st.m.len + st.m.len) % st.m.len, b = a + z, out = /** @type {Sung[]} */ ([]);
    for (const q of v.notes) { const e = q.s + q.l; if (e <= a || q.s >= b) { out.push(q); continue; } if (q.s < a) out.push({ ...q, l: a - q.s }); if (e > b) out.push({ ...q, s: b, l: e - b }); }
    if (n != null) out.push({ s: a, n, l: z, v: 96 }); v.notes = out.sort((x, y) => x.s - y.s); }
  if (step() && step().canon) for (const w of st.m.voices) if (w !== v) w.notes = clone(v.notes); // (a round: one tune, so all of them sing what you wrote)
  sync();
}
const enter = (/** @type {Voice} */ v, /** @type {number} */ s) => { const n = st.m.len; v.shift = ((Math.round(s / 4) * 4) % n + n) % n; v.on = true; sync(); };
const tune = (/** @type {Voice} */ v, /** @type {number} */ c) => { v.cents = Math.max(-100, Math.min(100, Math.round(c))); sync(); };
/** how many times a second two voices beat, for the interval they are meant to make: RATIO is the voice's speed to the other's @param {any} q */
function beating(q) { const v = voice(q && q.voice), w = voice(q && q.with); if (!v || !w || !v.notes[0] || !w.notes[0]) return 0; const hz = (/** @type {number} */ n, /** @type {number} */ c) => 440 * Math.pow(2, (n - 69 + c / 100) / 12), [p, r] = q.ratio || [1, 1]; return Math.abs(r * hz(v.notes[0].n, v.cents) - p * hz(w.notes[0].n, w.cents)); }

// ---- singing: your pad sounds the note your voice has where the music is, and which note you meant is the nearest one
function sing(/** @type {boolean} */ on, /** @type {number | null} */ given) {
  const w = want(), v = w && voice(w.on); if (!w || !v) return; const off = () => { if (st.note >= 0) try { M.noteOff(st.you, st.note); } catch (e) { /* no engine */ } st.note = -1; };
  if (!on) { st.down = false; st.heldAt = 0; off(); return; }
  st.down = true; st.flash = Date.now(); off(); const at = given == null ? place() : given, l = heardOf(v), n = st.m.len; if (!l.length) return; let best = 0, by = 1e9;
  l.forEach((q, i) => { for (const lap of [-n, 0, n]) if (Math.abs((at || 0) - q.s - lap) < Math.abs(by)) { by = (at || 0) - q.s - lap; best = i; } });
  const under = noteAt(v, at || 0), q = w.kind === 'held' ? under || l[0] : l[best]; yours(); st.note = q.n;
  try { if (M.start) M.start(); M.noteOn(st.you, q.n, 108); } catch (e) { /* no engine */ }
  if (w.kind === 'held') { st.heldAt = Date.now(); return; } if (at == null) return;
  const gaps = l.map((x, i) => (l[(i + 1) % l.length].s - x.s + n) % n || n), least = Math.min(...gaps) * msStep(), ms = by * msStep(), ok = Math.abs(ms) <= Math.min(w.within || 170, least * 0.48), jump = st.last < 0 ? 1 : (best - st.last + l.length) % l.length || (l.length === 1 ? 1 : 0);
  st.taps.push({ ms: Math.round(ms), ok, id: ++st.count }); if (st.taps.length > 12) st.taps.shift(); st.run = ok && jump ? st.run + 1 : Math.max(0, st.run - 1); if (ok) { st.last = best; st.got[best] = Date.now(); }
  // (sound that comes late from a speaker without a wire makes every tap late by the same: six alike, and it is allowed for)
  if (least > 320) { st.raw.push(ms); if (st.raw.length > 6) st.raw.shift(); const mean = st.raw.reduce((a, b) => a + b, 0) / st.raw.length; if (st.raw.length === 6 && mean > 70 && st.raw.every(x => Math.abs(x - mean) < 45)) { st.lag += mean; st.raw = []; } }
}
/** the voice you hold goes to another note: yours goes with it */
function follow() { const w = want(), at = place(), q = w && at != null ? noteAt(voice(w.on), at) : null; if (!q || st.note < 0 || q.n === st.note) return; try { M.noteOff(st.you, st.note); M.noteOn(st.you, q.n, 108); } catch (e) { /* no engine */ } st.note = q.n; }
/** how long you have held it, counted while the music goes */
const heldFor = () => { if (st.heldAt && going()) { const now = Date.now(); st.held += now - st.heldAt; st.heldAt = now; follow(); } return st.held / 1000; };

// ---- what a step starts from, and its answer for a step that comes after it
/** @param {any} x */
function set(x) { if (!x) return; if (x.use) use(x.use); if (x.bpm) tempo(x.bpm);
  for (const [n, t] of Object.entries(x.write || {})) { const v = voice(n); if (v) v.notes = /** @type {any} */ (W.voice(String(t)).notes).map((/** @type {any} */ q) => ({ s: q.s, n: q.n, l: q.l, v: q.v || 96 })); }
  for (const [n, k] of Object.entries(x.move || {})) { const v = voice(n); if (v) { move(v, /** @type {number} */ (k)); v.moved = 0; } }
  for (const [n, k] of Object.entries(x.enter || {})) { const v = voice(n); if (v) enter(v, /** @type {number} */ (k)); }
  // Leave the note being tuned for the learner. Explicit starting cents still win.
  const target = step()?.tune?.voice;
  if (x.use && target) { const v = voice(target); if (v) tune(v, 0); }
  for (const [n, k] of Object.entries(x.cents || {})) { const v = voice(n); if (v) tune(v, /** @type {number} */ (k)); }
  if (x.hear) hear(x.hear.length ? x.hear : null); sync(); }
/** @param {any} c */
function done(c) { for (const q of (c && c.all) || (c ? [c] : [])) {
  if (q.voices) hear(q.voices); if (q.piece && q.piece !== st.m.id) use(q.piece); if (q.enters) set({ enter: q.enters }); if (q.cents) set({ cents: { [q.cents.voice]: (q.cents.lo + q.cents.hi) / 2 } });
  if (q.apart) { const v = voice(q.apart.voice); if (v) move(v, q.apart.by - v.moved); }
  const w = q.wrote || (q.mirrors || q.rubs || {}); if (w.text) set({ write: { [w.voice || w.b]: w.text } }); } }

const slots = () => Math.floor(span() / slot());
/** moves where one voice goes up while the other goes down; places where two voices stand a second apart */
const mirrored = (/** @type {any} */ q) => { const z = slot(), a = voice(q.a), b = voice(q.b); let k = 0; for (let i = 1; i < slots(); ++i) { const [x, y, u, v] = [noteAt(a, (i - 1) * z), noteAt(a, i * z), noteAt(b, (i - 1) * z), noteAt(b, i * z)]; if (x && y && u && v && (y.n - x.n) * (v.n - u.n) < 0) ++k; } return k; };
const rubbing = (/** @type {any} */ q) => { const z = slot(), a = voice(q.a), b = voice(q.b); let k = 0; for (let i = 0; i < slots(); ++i) { const x = noteAt(a, i * z), y = noteAt(b, i * z); if (x && y && x.n !== y.n && Math.abs(x.n - y.n) < 3) ++k; } return k; };
/** places of a voice that are as asked @param {any} q */
const written = q => { const z = slot(), v = voice(q.voice), t = /** @type {Voice} */ (/** @type {any} */ ({ notes: W.voice(q.text).notes, shift: 0 })); let have = 0; for (let i = 0; i < slots(); ++i) { const x = noteAt(v, i * z), y = noteAt(t, i * z); if ((x ? x.n : -1) === (y ? y.n : -1)) ++have; } return { have, need: slots() }; };

A.voicesRoom = {
  now: () => ({ ...st.m, thing: thing(), taken: st.taken, youAre: want() }), at: place, heard: name => { const v = voice(name); return v ? heardOf(v) : []; }, noteAt: (name, s) => noteAt(voice(name), s), ladder, rung, apart, nameOf, slot, span, beating,
  taps: () => st.taps, down: () => st.down || Date.now() - st.flash < 90, got: () => st.got,
  /** the piece as you have made it, as a record: the voices you hear, with their notes written out */
  made: () => { const x = thing() || /** @type {any} */ ({}), text = (/** @type {Voice} */ v) => { let s = 0; const out = []; for (const q of heardOf(v)) { if (q.s > s) out.push('-@' + (q.s - s)); out.push(nameOf(q.n) + '@' + q.l); s = q.s + q.l; } if (s < st.m.len) out.push('-@' + (st.m.len - s)); return out.join(' '); };
    const parts = st.m.voices.filter(v => v.on && v.notes.length).map(v => ({
      name: v.name, sound: v.sound, tune: v.cents, text: text(v)
    }));
    return { id: 'harmony', thing: {
      name: st.m.name, kind: x.kind, place: x.place, region: x.region, who: x.who, use: x.use,
      sure: 'own', source: ['Made in a lesson'], bpm: Math.round(M.song.bpm), marks: [], parts
    } };
  },
};

const live = () => mine() && U.room.phase !== 'show', has = (/** @type {any} */ c, /** @type {any} */ a) => live() && !!voice(a.voice), no = 'No such voice here', any = () => ({ voice: st.m.voices[0] ? st.m.voices[0].name : 'CHANT' });
C.defs('studios', [
  { id: 'voices.sing', args: { on: 'bool?', at: 'num?' }, label: 'SING', icon: 'singer', tip: 'Sing your voice\'s next note, for as long as you hold it', when: () => live() && !!want(), whyNot: () => 'This step gives you no voice to sing', gen: () => ({ on: true }), run: (c, a) => { sing(a.on !== false, a.at == null ? null : a.at); } },
  { id: 'voices.hear', args: { voice: 'str', alone: 'bool?' }, label: (c, a) => String(a.voice || 'A VOICE'), noIcon: 'its name', tip: 'Hear this voice or leave it out', on: (c, a) => { const v = voice(a.voice); return !!v && v.on; }, when: has, whyNot: () => no, gen: any, run: (c, a) => { const v = voice(a.voice); if (!v) return; if (a.alone) hear([v.name]); else { v.on = !v.on; sync(); } } },
  { id: 'voices.move', args: { voice: 'str', by: 'int' }, label: (c, a) => a.by < 0 ? 'A NOTE LOWER' : 'A NOTE HIGHER', icon: 'noteRaise', tip: 'Move the whole voice along the scale', when: has, whyNot: () => no, gen: () => ({ ...any(), by: 1 }), run: (c, a) => { const v = voice(a.voice); if (v) move(v, a.by); } },
  { id: 'voices.enter', args: { voice: 'str', at: 'num?', by: 'int?' }, label: 'COME IN', icon: 'singer', tip: 'Say where this voice comes in: now, at a step, or so many beats later', when: has, whyNot: () => no, gen: () => ({ ...any(), at: 16 }), run: (c, a) => { const v = voice(a.voice); if (v) enter(v, a.by != null ? v.shift + a.by * 4 : a.at != null ? a.at : place() || 0); } },
  { id: 'voices.write', args: { voice: 'str', place: 'int', note: 'int?' }, label: 'A NOTE OF THIS VOICE', icon: 'pencil', tip: 'Give the voice this note at a place, counted from 0. With no note, a rest', when: (c, a) => has(c, a) && a.place >= 0 && a.place < slots(), whyNot: () => 'No such voice or place here', gen: () => ({ ...any(), place: 0, note: 60 }), run: (c, a) => { const v = voice(a.voice); if (v) put(v, a.place, a.note == null ? null : a.note, slot()); } },
  { id: 'voices.tune', args: { voice: 'str', value: 'int' }, label: 'TUNE THIS VOICE', noIcon: 'a bar', tip: 'Tune the voice up or down, in hundredths of a half step', when: has, whyNot: () => no, gen: () => ({ ...any(), value: 0 }), run: (c, a) => { const v = voice(a.voice); if (v) tune(v, a.value); } },
  { id: 'voices.use', args: { id: 'str' }, label: (c, a) => { const r = W.get(a.id); return r ? r.name.toUpperCase() : 'ANOTHER PIECE'; }, noIcon: 'its name', tip: 'Change to this piece', on: (c, a) => a.id === st.m.id, when: (c, a) => { const x = W.get(a.id); return live() && !!x && W.sort(x) === 'example'; }, whyNot: () => 'The shelf has no such piece', gen: () => ({ id: st.m.id }), run: (c, a) => { use(a.id); } },
  { id: 'voices.keep', args: {}, label: 'ADD TO MY SONG', icon: 'check', tip: 'Put the voices, as you have made them, in the song you came from', when: () => mine() && !!st.m.id, whyNot: () => 'Open a lesson about voices first', gen: () => ({}), run: () => { st.taken = true; } },
]);

/** @param {any} c @returns {RoomScore | null | undefined} */
function scoreOf(c) {
  const n = A.roomCount;
  if (c.sung) return n(st.run, c.sung.n, 'IN TIME');
  if (c.held) return n(Math.floor(heldFor()), c.held.secs, 'SECONDS HELD');
  if (c.voices) { const l = st.m.voices; return n(l.filter(v => v.on === c.voices.includes(v.name)).length, l.length, 'VOICES AS ASKED'); }
  if (c.enters) { const l = Object.entries(c.enters), miss = l.find(([k, s]) => { const v = voice(k); return !v || !v.on || v.shift !== s; }), beats = (/** @type {number} */ s) => s / 4 + ' BEATS';
    if (!miss) return n(l.length, l.length, 'IN PLACE'); const v = voice(miss[0]), to = /** @type {number} */ (miss[1]) / st.m.len; if (!v || !v.on) return n(l.filter(([k, s]) => { const x = voice(k); return !!x && x.on && x.shift === s; }).length, l.length, 'IN PLACE'); return A.roomMeter(miss[0] + ' COMES IN AFTER ' + beats(v.shift), v.shift / st.m.len, to - 0.012, to + 0.012, false); }
  if (c.apart) { const v = voice(c.apart.voice), k = v ? v.moved : 0, to = c.apart.by, at = (/** @type {number} */ q) => (q + 9) / 18; return A.roomMeter(k ? Math.abs(k) + (Math.abs(k) === 1 ? ' NOTE ' : ' NOTES ') + (k < 0 ? 'LOWER' : 'HIGHER') : 'NOT MOVED YET', at(k), at(to) - 0.02, at(to) + 0.02, k === to); }
  if (c.wrote) { const q = written(c.wrote); return n(q.have, q.need, 'IN PLACE'); }
  if (c.mirrors) return n(mirrored(c.mirrors), c.mirrors.n, 'MOVES OPPOSITE'); if (c.rubs) return n(rubbing(c.rubs), c.rubs.n, 'A SECOND APART');
  if (c.cents) { const v = voice(c.cents.voice), k = v ? v.cents : 0, at = (/** @type {number} */ q) => (q + 60) / 120; return A.roomMeter((k > 0 ? '+' : '') + k + ' CENTS', at(k), at(c.cents.lo), at(c.cents.hi), k >= c.cents.lo && k <= c.cents.hi); }
  if (c.own != null) return n(changes(), c.own, c.own === 1 ? 'CHANGE' : 'CHANGES');
  return undefined;
}
A.roomKinds.voices = /** @type {any} */ ({
  replay: true, // (each step can be set up by itself: a lesson left half way is taken up where it was)
  async open(/** @type {any} */ room) {
    if (A.playing()) C.exec('transport.stop'); await Promise.all([A.worldReady(), L.presetsReady('patches')]);
    Object.assign(st, { was: -1, taken: false, lag: 0, snap: null }); const f = room.lesson.find((/** @type {any} */ s) => s.set && s.set.use); use(f.set.use);
  },
  step() {
    const k = U.room.step, l = A.room().lesson; U.room.busy++; sing(false, null); st.snap = null;
    try { if (k !== st.was + 1 && k !== st.was || k === 0) { let from = k; while (from > 0 && !(l[from].set && l[from].set.use)) --from; for (let i = from; i < k; ++i) { set(l[i].set); done(l[i].check); } }
      if (k !== st.was || k === 0) set(l[k].set); yours(); } finally { U.room.busy--; }
    st.was = k; U.room.track = st.at[0]; st.first = keys();
  },
  begin() { sing(false, null); if (st.snap) { const was = st.snap, other = was.id !== st.m.id; st.snap = null; st.m = was; if (other) lay(); else { sync(); tempo(was.bpm); } } Object.assign(st, { taps: [], raw: [], run: 0, last: -1, held: 0, heldAt: 0, got: {}, taken: false }); },
  loop() { go(); },
  met(/** @type {any} */ c) { if (c.piece) return st.m.id === c.piece; if (c.taken) return st.taken; const s = scoreOf(c); return s ? s.ok : undefined; },
  score(/** @type {any} */ c) { if (c.piece || c.taken) return null; return scoreOf(c); },
  async act(/** @type {any} */ x) {
    if (!mine()) return false; if (!st.snap) { st.m.bpm = M.song.bpm; st.snap = clone(st.m); } go(); const round = st.m.len * msStep(), end = (/** @type {number} */ most) => Date.now() + Math.min(most, Math.max(4000, round * 1.05));
    if (x.do === 'sings') { // (the pad works by itself, in time, long enough to be followed)
      const w = want(), v = w && voice(w.on); if (!w || !v) return true; const l = heardOf(v), stop = end(11000); let was = /** @type {number | null} */ (null), till = 0; await wait(200);
      while (Date.now() < stop && mine()) { const at = place(); if (at != null) { if (w.kind === 'held') { if (!st.down) sing(true, at); } else { const q = l.find(y => was != null && (was <= at ? y.s > was && y.s <= at : y.s > was || y.s <= at)); if (q) { sing(true, q.s); till = Date.now() + q.l * msStep() * 0.9; } else if (st.down && Date.now() > till) sing(false, null); } was = at; } await wait(8); }
      sing(false, null); return true; }
    const c = step() && step().check;
    if (x.do === 'answers') { if (c && c.cents) { const v = voice(c.cents.voice), to = (c.cents.lo + c.cents.hi) / 2; if (v) { const from = v.cents; for (let i = 1; i <= 24; ++i) { tune(v, from + (to - from) * i / 24); await wait(110); } } }
      else if (c && c.apart) { const v = voice(c.apart.voice); while (v && v.moved !== c.apart.by && mine()) { const was = v.moved; move(v, Math.sign(c.apart.by - v.moved)); if (v.moved === was) break; await wait(350); } } else done(c);
      await wait(Math.min(9000, Math.max(3000, round))); return true; }
    return false;
  },
});
})();
