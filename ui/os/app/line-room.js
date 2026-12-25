// STELLATE 88 app: THE MELODY LESSONS' SURFACE (docs/THEORY-PLAN.md; the words are ui/spl/libraries/line.spl, the lessons
// ui/spl/studios/theory-melody). A line in a scale of the theory shelf goes round, and you do things to it: play it on the
// scale's own notes, move a note, leave one out, wait on one, change the note that is held under it, slide into a note, put an
// ornament on it, set a note's exact pitch, lay phrases one after another, hear one player of two. The line is kept here in the
// scale's own notes, and written into the song each time it changes. A step says what it starts from (`set`), so a lesson can be
// taken up at any step. What a line is, and how a note bends, is os/music/line.js.
//   check {line: {ONE THING}}, or {all: [{line: …}, …]}:
//   sung [notes]   at [[place, note], …]   shape {is, of}   leaps N   quiet [places]   long {note, n}   low N   scale ID
//   pitch {note, lo, hi} cents   laid [names]   slid {i, from, lo, hi} ms   graced {i, is}   rate {lo, hi} a second   parts [names]
//   behind {lo, hi} ms   picked NAME   made N   kept
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, Doc = window.S88Doc, L = window.S88L, W = window.S88World, N = window.S88Line, E = window.S88Edits;
const step = () => /** @type {any} */ (A.roomStep()), mine = () => { const r = A.room(); return !!r && r.surface === 'line' && !!U.room.id; };
const wait = (/** @type {number} */ ms) => new Promise(res => setTimeout(res, ms)), copy = (/** @type {any} */ v) => JSON.parse(JSON.stringify(v));
const PARTS = ['TUNE', 'SECOND', 'LOW NOTE'], ROOT = 60;
const fresh = () => ({ id: '', line: /** @type {LineNote[]} */ ([]), other: /** @type {LineNote[]} */ ([]), low: 0, exact: /** @type {Record<string, number>} */ ({}), sound: 'Flute, model', sound2: 'Koto, model', lowSound: 'Harmonium, model',
  hear: ['TUNE', 'SECOND', 'LOW NOTE'], slide: 240, rate: 0, behind: 0, laid: /** @type {string[]} */ ([]), picked: '' });
/** everything of the lesson that you change */
let st = fresh();
/** and what is only of the moment */
const now = { track: 0, was: -1, kept: false, sung: /** @type {number[]} */ ([]), flash: /** @type {Record<string, number>} */ ({}), first: '', shown: /** @type {any} */ (null), len: 0 };
/** the scale, with the notes you have moved */
const thing = () => { const r = W.get(st.id); if (!r) return null; const l = Object.entries(st.exact); return l.length ? Object.assign({}, r, { steps: (r.steps || []).map((c, i) => st.exact[i + 1] == null ? c : st.exact[i + 1]) }) : r; };
const msStep = () => 15000 / (M.song.bpm || 120);
const place = () => { if (!A.playing() || !M.heardSteps || !now.len) return null; return M.heardSteps() % now.len; };
const going = () => A.playing() || (!!A.chart && A.chart().state === 'PLAYING');
const go = () => { if (going()) return; if (!C.describe('transport.loop').on) C.exec('transport.loop', {}); C.exec('transport.play'); };
const write = (/** @type {Op[]} */ ops, /** @type {string} */ label, keep = true) => { if (ops.length) Doc.dispatch(ops, { label, history: keep }); };
const size = () => { const n = Math.max(N.size(st.line), N.size(st.other), 16); return Math.min(256, Math.ceil(n / 16) * 16); };

// ---- the line in the song
/** the note held under it: a string plucked again and again, or one long note */
function lowNotes(/** @type {WorldThing} */ x, /** @type {number} */ len) {
  if (!st.low) return []; const at = ROOT + W.degree(x, st.low), out = /** @type {any[]} */ ([]);
  if (/Tanpura/.test(st.lowSound)) { const five = st.low === 1 && (x.steps || []).includes(700); for (let s = 0; s < len; s += 16) [five ? at - 5 : at - 12, at, at, at - 12].forEach((n, i) => out.push({ s: s + i * 4, n, l: 4, v: 74 })); }
  else for (let s = 0; s < len; s += 32) out.push({ s, n: at - 12, l: Math.min(32, len - s), v: 58 });
  return out;
}
const how = () => ({ ms: msStep(), slide: st.slide, rate: st.rate || undefined, root: ROOT });
/** the notes of each part, heard or not */
function parts() {
  const x = thing(); if (!x) return []; const len = size(), late = st.behind / msStep(), second = N.notes(x, st.other, { ...how(), s: 0, v: 84 }).map(q => { const s = q.s + (q.o || 0) / 100 + late; return Object.assign(q, { s: Math.floor(s), o: Math.round((s % 1) * 100) }); }).filter(q => q.s < len);
  return [{ name: 'TUNE', sound: st.sound, notes: N.notes(x, st.line, { ...how(), v: 100 }) }, { name: 'SECOND', sound: st.sound2, notes: second }, { name: 'LOW NOTE', sound: st.lowSound, notes: lowNotes(x, len) }];
}
/** while a step before this one is being done for you: nothing is heard, and nothing is written */
let silent = false;
/** a step done without a sound, for one after it @param {any} s */
const quietly = s => { silent = true; try { for (const f of answer(s.check, s)) f(); } finally { silent = false; } };
/** the line written, as it now is @param {string} label @param {boolean} [keep] */
function lay(label, keep = true) {
  const x = thing(); if (!x || silent) return; const len = size(), ops = /** @type {Op[]} */ ([]), again = len !== now.len, on = again && going(); if (on) C.exec('transport.stop');
  let d = M.song; const add = (/** @type {Op[]} */ l) => { ops.push(...l); d = O.applyAll(d, l); };
  for (const p of parts()) { const t = trackOf(p.name); if (t < 0) continue; add(E.replacePattern(d, t, d.tracks[t].cur || 0, /** @type {any} */ ({ len, notes: st.hear.includes(p.name) ? p.notes.map(({ i, ...n }) => M.note(n)) : [] }))); }
  add([O.set(['tuning'], W.tuning(x)), O.set(['scale'], W.nearest(x, M.SCALES))]); if (again) add(d.sections.map((_, k) => O.set(['sections', k, 'bars'], len / 16)));
  now.len = len; write(ops, label, keep); if (on) go();
}
const trackOf = (/** @type {string} */ name) => M.song.tracks.findIndex(t => t.name === name);
/** the song the lesson is in: a track for each part, with its sound */
function build() {
  const ops = /** @type {Op[]} */ ([]); let d = M.song, k = 0; const add = (/** @type {Op[]} */ l) => { ops.push(...l); d = O.applyAll(d, l); };
  for (const [i, name] of PARTS.entries()) { while (k < d.tracks.length && d.tracks[k].mode > 1) ++k; if (k >= d.tracks.length) add(E.addTrack(d, { name, mode: 0 })); add([O.set(['tracks', k, 'name'], name), O.set(['tracks', k, 'div'], 1)]); if (!i) now.track = k; ++k; }
  add([O.set(['key'], 0), O.set(['swing'], 50)]); write(ops, 'THE LINE', false); sounds();
}
function sounds() { const ops = /** @type {Op[]} */ ([]); for (const [name, sound] of [['TUNE', st.sound], ['SECOND', st.sound2], ['LOW NOTE', st.lowSound]]) { const t = trackOf(name), p = L.presetNamed('patches', sound); if (t >= 0 && p && L.patchFrom) ops.push(O.set(['tracks', t, 'patch'], L.patchFrom(p))); } write(ops, 'THE SOUNDS', false); }

// ---- what you do
const ok = (/** @type {number} */ i) => i >= 0 && i < st.line.length;
/** a note of the scale, heard at once @param {number} d @param {number} [ms] */
function hear(d, ms = 300) { const x = thing(); if (!x || silent) return; now.flash[d] = Date.now(); try { if (M.start) M.start(); const t = now.track, n = Math.max(0, Math.min(127, ROOT + W.degree(x, d))); M.noteOn(t, n, 104); setTimeout(() => { try { M.noteOff(t, n); } catch (e) { /* no engine */ } }, ms); } catch (e) { /* no engine */ } }
/** @param {number} i @param {any} a */
function change(i, a, label = 'THE TUNE') {
  const n = st.line[i]; if (!n) return; if (a.d != null) { n.d = a.d; delete n.rest; if (n.from === n.d) delete n.from; } if (a.on != null) n.on = !!a.on; if (a.from != null) { if (a.from === n.d) delete n.from; else n.from = a.from; } if (a.ms != null) n.ms = a.ms;
  if (a.long != null) { if (n.short == null && a.long) { n.short = n.len; n.len += 6; } else if (n.short != null && !a.long) { n.len = n.short; delete n.short; } }
  if (a.grace != null) { if (a.grace && a.grace !== n.grace) n.grace = a.grace; else delete n.grace; delete n.side; } lay(label);
}
const pieces = () => { const s = step(); return (s && s.pieces) || []; };
const piece = (/** @type {string} */ name) => pieces().find((/** @type {any} */ p) => p.name === name);
/** phrases one after another are the line */
function join() { st.line = st.laid.flatMap(name => { const p = piece(name); return p ? words(p.text, p.scale).map(n => Object.assign(n, { of: name })) : []; }); lay('THE PHRASES'); }
const words = (/** @type {string} */ text, /** @type {string} */ scale = '') => { const r = N.read(text); if (r.bad) throw Error('The line has ' + r.bad); const other = scale && scale !== st.id ? W.get(scale) : null; if (scale && !W.get(scale)) throw Error('The shelf has no ' + scale); return r.line.map(n => other ? Object.assign(n, { in: other }) : n); };
/** the notes that sound, in order */
const tune = (/** @type {number[]} */ of = []) => st.line.filter((n, i) => n.on && !n.rest && (!of.length || of.includes(i + 1))).map(n => n.d);

// ---- what a step starts from. Taken in order, each adds its own to what you made; opened at another, all before it are done first
/** @param {any} x */
function set(x) {
  if (!x) return; if (x.scale) { if (!W.get(x.scale)) throw Error('The shelf has no ' + x.scale); st.id = x.scale; st.exact = {}; } if (x.bpm) write([O.set(['bpm'], x.bpm)], 'TEMPO', false);
  for (const k of ['sound', 'sound2', 'lowSound']) if (x[k]) /** @type {any} */ (st)[k] = x[k]; if (x.sound || x.sound2 || x.lowSound) sounds();
  if (x.line != null) { st.line = words(x.line); st.laid = []; } if (x.other != null) st.other = words(x.other); if (x.low != null) st.low = x.low; if (x.slide) st.slide = x.slide; if (x.rate != null) st.rate = x.rate; if (x.behind != null) st.behind = x.behind;
  if (x.exact) Object.assign(st.exact, x.exact); if (x.hear) st.hear = x.hear.length ? x.hear.slice() : PARTS.slice();
}
/** a step's answer, for one that comes after it, a part at a time @param {any} c @param {any} s @returns {(() => void)[]} */
function answer(c, s) {
  const out = /** @type {(() => void)[]} */ ([]);
  for (const q of ((c && c.all) || (c ? [c] : [])).map((/** @type {any} */ y) => y.line).filter(Boolean)) {
    if (q.at) for (const [i, d] of q.at) out.push(() => { hear(d); change(i - 1, { d }); });
    if (q.quiet) st.line.forEach((n, i) => { if (!n.rest && n.on === q.quiet.includes(i + 1)) out.push(() => change(i, { on: !q.quiet.includes(i + 1) })); });
    if (q.long) { let left = q.long.n; st.line.forEach((n, i) => { const want = n.d === q.long.note && !n.rest && left-- > 0; if (want !== (n.short != null)) out.push(() => change(i, { long: want })); }); }
    if (q.low) out.push(() => { st.low = q.low; lay('THE LOW NOTE'); }); if (q.scale) out.push(() => { st.id = q.scale; st.exact = {}; lay('THE SCALE'); });
    if (q.pitch) { const from = st.exact[q.pitch.note] == null ? N.cents(/** @type {any} */ (thing()), q.pitch.note) : st.exact[q.pitch.note], to = Math.round((q.pitch.lo + q.pitch.hi) / 2); for (let i = 1; i <= 8; ++i) out.push(() => { st.exact[q.pitch.note] = Math.round(from + (to - from) * i / 8); lay('ITS PITCH'); }); }
    if (q.laid) { out.push(() => { st.laid = []; }); for (const name of q.laid) out.push(() => { st.laid.push(name); join(); }); }
    if (q.slid) out.push(() => change(q.slid.i - 1, { from: q.slid.from }), () => { st.slide = Math.round((q.slid.lo + q.slid.hi) / 2); lay('THE SLIDE'); });
    if (q.graced) out.push(() => { const n = st.line[q.graced.i - 1]; if (n && n.grace !== q.graced.is) change(q.graced.i - 1, { grace: q.graced.is }); });
    if (q.rate) out.push(() => { st.rate = (q.rate.lo + q.rate.hi) / 2; lay('HOW FAST'); }); if (q.behind) out.push(() => { st.behind = (q.behind.lo + q.behind.hi) / 2; lay('BEHIND'); });
    if (q.parts) out.push(() => { st.hear = q.parts.slice(); lay('WHO IS HEARD'); }); if (q.picked) out.push(() => { st.picked = q.picked; });
    if (q.shape && s && s.way) s.way.forEach((/** @type {number} */ d, /** @type {number} */ i) => out.push(() => { if (st.line[i] && st.line[i].d !== d) { hear(d); change(i, { d }); } }));
    if (q.leaps != null && s && s.way) s.way.forEach((/** @type {number} */ d, /** @type {number} */ i) => out.push(() => { if (st.line[i] && st.line[i].d !== d) { hear(d); change(i, { d }); } }));
  }
  return out;
}
const mark = () => JSON.stringify([st.line, st.id, st.low, st.exact, st.slide, st.rate, st.behind, st.hear]);
/** the changes since the step came up: each note that is not as it was, each phrase, and each other thing turned */
const changes = () => { const [l, ...rest] = JSON.parse(now.first || '[[]]'), [m, ...more] = JSON.parse(mark()); let n = 0; for (let i = 0; i < Math.max(l.length, m.length); ++i) if (JSON.stringify(l[i]) !== JSON.stringify(m[i])) ++n; return n + more.filter((/** @type {any} */ v, /** @type {number} */ i) => JSON.stringify(v) !== JSON.stringify(rest[i])).length; };

/** @param {any} q @returns {RoomScore | null | undefined} */
function scoreOf(q) {
  const n = A.roomCount, x = thing(); if (!x) return n(0, 1, '');
  if (q.sung) { let k = 0; for (let m = Math.min(q.sung.length, now.sung.length); m; --m) if (q.sung.slice(0, m).every((/** @type {number} */ d, /** @type {number} */ i) => now.sung[now.sung.length - m + i] === d)) { k = m; break; } return n(k, q.sung.length, 'NOTES'); }
  if (q.at) return n(q.at.filter((/** @type {number[]} */ [i, d]) => ok(i - 1) && st.line[i - 1].d === d && st.line[i - 1].on).length, q.at.length, 'IN PLACE');
  if (q.shape) { const [a, b] = N.fits(tune(q.shape.of), q.shape.is); return n(a, b, 'MOVES RIGHT'); }
  if (q.leaps != null) { const k = N.leaps(tune()), sc = n(k, q.leaps, q.leaps === 1 ? 'LEAP' : 'LEAPS'); if (k > q.leaps) { sc.ok = false; sc.text = k + ' LEAPS, WANT ' + q.leaps; } return sc; }
  if (q.quiet) { const l = st.line.map((v, i) => !v.rest && !v.on ? i + 1 : 0).filter(Boolean), right = q.quiet.filter((/** @type {number} */ i) => l.includes(i)).length, over = l.length - right, sc = n(right, q.quiet.length, 'LEFT OUT'); if (over) { sc.ok = false; sc.text += ', ' + over + ' TO PUT BACK'; } return sc; }
  if (q.long) { const l = st.line.filter(v => v.short != null), right = l.filter(v => v.d === q.long.note).length, sc = n(right, q.long.n, 'LONG'); if (l.length > right) { sc.ok = false; sc.text += ', ' + (l.length - right) + ' TO MAKE SHORT'; } return sc; }
  if (q.pitch) { const v = Math.round(N.cents(x, q.pitch.note)), lo = q.pitch.lo - 80, hi = q.pitch.hi + 80, f = (/** @type {number} */ c) => (c - lo) / (hi - lo); return A.roomMeter(v + ' CENTS, WANT ' + q.pitch.lo + ' TO ' + q.pitch.hi, f(v), f(q.pitch.lo), f(q.pitch.hi), v >= q.pitch.lo && v <= q.pitch.hi); }
  if (q.laid) { let k = 0; while (k < q.laid.length && st.laid[k] === q.laid[k]) ++k; const sc = n(k, q.laid.length, 'IN ORDER'); if (st.laid.length > k) { sc.ok = false; sc.text += ', ' + (st.laid.length - k) + ' TO TAKE OUT'; } return sc; }
  if (q.slid) { const v = st.line[q.slid.i - 1], from = v && v.from === q.slid.from, name = (x.names || [])[(q.slid.from - 1 + (x.steps || []).length) % (x.steps || []).length] || q.slid.from; if (!from) return n(0, 1, 'SLIDE FROM ' + name); if (!q.slid.lo) return n(1, 1, 'SLIDE FROM ' + name); return A.roomMeter(Math.round(st.slide) + ' MS, WANT ' + q.slid.lo + ' TO ' + q.slid.hi, st.slide / 900, q.slid.lo / 900, q.slid.hi / 900, st.slide >= q.slid.lo && st.slide <= q.slid.hi); }
  if (q.rate) return A.roomMeter((st.rate || 0).toFixed(1) + ' A SECOND, WANT ' + q.rate.lo + ' TO ' + q.rate.hi, st.rate / 10, q.rate.lo / 10, q.rate.hi / 10, st.rate >= q.rate.lo && st.rate <= q.rate.hi);
  if (q.behind) return A.roomMeter(Math.round(st.behind) + ' MS LATE, WANT ' + q.behind.lo + ' TO ' + q.behind.hi, st.behind / 300, q.behind.lo / 300, q.behind.hi / 300, st.behind >= q.behind.lo && st.behind <= q.behind.hi);
  if (q.parts) { const l = PARTS.filter(p => parts().some(y => y.name === p && y.notes.length)); return n(l.filter(p => st.hear.includes(p) === q.parts.includes(p)).length, l.length, 'PARTS AS ASKED'); }
  if (q.made != null) return n(changes(), q.made, q.made === 1 ? 'CHANGE' : 'CHANGES');
  return undefined;
}
/** @param {any} q */
const metOf = q => q.low ? st.low === q.low : q.scale ? st.id === q.scale : q.graced ? (st.line[q.graced.i - 1] || {}).grace === q.graced.is : q.picked ? st.picked === q.picked : q.kept ? now.kept : (s => s ? s.ok : undefined)(scoreOf(q));

A.lineRoom = {
  now: () => ({ ...st, thing: thing(), kept: now.kept, len: now.len, parts: parts(), sung: now.sung }), at: place, flash: () => now.flash, how, msStep, changes,
  /** what goes in the open song: the parts that are heard, with their bends and their scale */
  made: () => { const x = /** @type {WorldThing} */ (thing()), room = A.room(), title = String((room && room.title) || x.name), len = size(), l = parts().filter(p => p.notes.length && (p.name === 'TUNE' || st.hear.includes(p.name))).map(p => ({ ...p, name: p.name === 'TUNE' ? (title.length > 16 ? x.name : title).toUpperCase().slice(0, 16) : p.name }));
    return { id: 'melody/mine/' + title.toLowerCase().replace(/[^a-z]+/g, '-'), thing: N.example({ name: title, kind: 'melody', place: 'Your lesson', region: 'New', who: 'You', use: 'The line you made in the lesson ' + title + '.', sure: 'own', source: ['Your own'] }, l, len, M.song.bpm, x) }; },
};

// ---- a line in the open song. theory.use takes an example of the shelf; one with bends and a scale of its own keeps them here:
// alone in a song it brings its scale, and beside other music the song's tuning stays and each note is bent to its place
const plain = A.worldExampleOps;
A.worldExampleOps = (s, x) => {
  const r = plain(s, x), y = /** @type {any} */ (x); if (!r || !y.bends) return r; let d = O.applyAll(s, r.ops); const alone = s.tracks.every(t => t.patterns.every(p => !p.notes.length)), scale = W.get(y.scale) || x, own = Object.assign({}, scale, { steps: y.steps || scale.steps }), tune = W.tuning(own), key = (s.key || 0) > 6 ? s.key - 12 : s.key || 0, used = new Set();
  const go = (/** @type {Op[]} */ l) => { r.ops.push(...l); d = O.applyAll(d, l); }, off = (/** @type {number} */ n) => { const k = ((n % 12) + 12) % 12; return alone || !tune || !k ? 0 : (tune.scale[k - 1] - k * 100) / 100; };
  for (const [name, list] of Object.entries(y.bends)) { let t = -1; d.tracks.forEach((q, i) => { if (q.name === name && !used.has(i) && r.ops.some((/** @type {any} */ o) => o.path && o.path[0] === 'tracks' && o.path[1] === i)) t = i; }); if (t < 0) t = d.tracks.findIndex((q, i) => q.name === name && !used.has(i)); if (t < 0) continue; used.add(t);
    const c = d.tracks[t].cur || 0, notes = d.tracks[t].patterns[c].notes; go([O.set(['tracks', t, 'patterns', c, 'notes'], notes.map((n, i) => { const [late, b] = /** @type {any[]} */ (list)[i] || [0, null], v = off(n.n), q = { ...n, n: Math.max(0, Math.min(127, n.n + key)) }; if (late) q.o = late; const bend = b ? b.map((/** @type {number} */ z, /** @type {number} */ k) => k % 2 ? Math.round((z + v) * 100) / 100 : z) : v ? [0, v] : null; if (bend) q.x = { ...(q.x || {}), b: bend }; return q; }))]); }
  if (alone) go(A.worldScaleOps(d, own)); return r;
};

const live = () => mine() && U.room.phase !== 'show', shut = () => 'Open a melody lesson first', first = () => (st.line.findIndex(n => !n.rest) + 1) || 1;
C.defs('studios', [
  { id: 'line.play', args: { d: 'int' }, label: 'PLAY A NOTE', noIcon: 'its name', tip: 'Play a note of the scale, counted from 1', when: (c, a) => live() && Math.abs(a.d) < 40, whyNot: shut, gen: () => ({ d: 1 }), run: (c, a) => { hear(a.d); now.sung.push(a.d); if (now.sung.length > 64) now.sung.shift(); } },
  { id: 'line.note', args: { i: 'int', d: 'int?', on: 'bool?', long: 'bool?', from: 'int?', grace: 'str?' }, label: 'CHANGE A NOTE', icon: 'pencil', tip: 'Change a note of the line: its pitch, whether it sounds, whether it waits, the note it slides from, its ornament',
    when: (c, a) => live() && ok(a.i - 1) && (!a.grace || Object.values(N.GRACES).includes(a.grace)), whyNot: () => 'No such note in the line', gen: () => ({ i: first(), d: 1 }), run: (c, a) => { if (a.d != null) hear(a.d, 220); change(a.i - 1, a); } },
  { id: 'line.set', args: { what: 'str', value: 'num', d: 'int?' }, label: 'SET THE LINE', noIcon: 'a bar', tip: 'Set how long a slide is, how many times a second an ornament goes, how late the second player is, or a note\'s exact pitch in cents',
    when: (c, a) => live() && ['slide', 'rate', 'behind', 'pitch'].includes(a.what) && (a.what !== 'pitch' || (a.d >= 1 && a.d <= ((thing() || {}).steps || []).length)), whyNot: () => 'It sets slide, rate, behind or pitch', gen: () => ({ what: 'slide', value: 300 }),
    run: (c, a) => { if (a.what === 'pitch') { const x = /** @type {any} */ (thing()), l = x.steps, i = a.d - 1; st.exact[a.d] = Math.round(Math.max((i ? l[i - 1] : 0) + (i ? 20 : 0), Math.min((l[i + 1] || 1200) - 20, a.value))); } else if (a.what === 'rate') st.rate = Math.max(0.5, Math.min(10, a.value)); else /** @type {any} */ (st)[a.what] = Math.max(a.what === 'slide' ? 20 : 0, Math.min(1500, a.value)); lay('THE LINE'); } },
  { id: 'line.low', args: { d: 'int' }, label: 'THE LOW NOTE', noIcon: 'its name', tip: 'Hold this note of the scale under the line. 0 for none', on: (c, a) => st.low === a.d, when: (c, a) => live() && a.d >= 0 && a.d < 13, whyNot: shut, gen: () => ({ d: 1 }), run: (c, a) => { st.low = a.d; lay('THE LOW NOTE'); } },
  { id: 'line.use', args: { id: 'str' }, label: (c, a) => { const r = W.get(a.id); return r ? r.name.toUpperCase() : 'ANOTHER SCALE'; }, noIcon: 'its name', tip: 'Play the same line in this scale', on: (c, a) => st.id === a.id, when: (c, a) => live() && !!W.get(a.id) && W.sort(/** @type {any} */ (W.get(a.id))) === 'scale', whyNot: () => 'The shelf has no such scale', gen: () => ({ id: st.id }), run: (c, a) => { st.id = a.id; st.exact = {}; lay('THE SCALE'); } },
  { id: 'line.lay', args: { name: 'str?', take: 'int?' }, label: (c, a) => a.name ? String(a.name) : 'TAKE OUT', noIcon: 'its name', tip: 'Lay a phrase at the end of the line, or take one out, counted from 1', when: (c, a) => live() && (a.take ? a.take <= st.laid.length : !!piece(a.name) && size() + 16 <= 256), whyNot: () => 'No such phrase here', gen: () => ({ name: (pieces()[0] || {}).name }), run: (c, a) => { if (a.take) st.laid.splice(a.take - 1, 1); else st.laid.push(a.name); join(); } },
  { id: 'line.hear', args: { part: 'str' }, label: (c, a) => String(a.part || 'A PART'), noIcon: 'its name', tip: 'Hear this player or leave it out', on: (c, a) => st.hear.includes(a.part), when: (c, a) => live() && PARTS.includes(a.part), whyNot: () => 'The parts are TUNE, SECOND and LOW NOTE', gen: () => ({ part: 'TUNE' }), run: (c, a) => { st.hear = st.hear.includes(a.part) ? st.hear.filter(x => x !== a.part) : st.hear.concat(a.part); lay('WHO IS HEARD'); } },
  { id: 'line.flip', args: { way: 'str' }, label: (c, a) => a.way === 'back' ? 'BACKWARDS' : 'UPSIDE DOWN', icon: 'loop', tip: 'Turn the line upside down round its first note, or play it from its end', when: (c, a) => live() && ['over', 'back'].includes(a.way), whyNot: () => 'It turns over or back', gen: () => ({ way: 'over' }), run: (c, a) => { const l = st.line, ds = l.map(n => n.d), a0 = tune()[0]; if (a.way === 'back') { ds.reverse(); l.forEach((n, i) => { n.d = ds[i]; }); } else l.forEach(n => { n.d = Math.max(-3, Math.min(14, 2 * a0 - n.d)); }); lay('TURNED'); } },
  { id: 'line.pick', args: { name: 'str' }, label: (c, a) => String(a.name || 'A SHAPE').toUpperCase(), noIcon: 'its picture', tip: 'Say which shape you hear', on: (c, a) => st.picked === a.name, when: (c, a) => live() && !!step() && (step().shapes || []).includes(a.name), whyNot: () => 'No such shape in this step', gen: () => ({ name: 'arch' }), run: (c, a) => { st.picked = a.name; } },
  { id: 'line.keep', args: {}, label: 'ADD TO MY SONG', icon: 'check', tip: 'Put the line, as you have made it, in the song you came from', when: () => mine() && !!st.id, whyNot: shut, gen: () => ({}), run: () => { now.kept = true; } },
]);

A.roomKinds.line = /** @type {any} */ ({
  replay: true, // (each step can be set up by itself: a lesson left half way is taken up where it was)
  async open(/** @type {any} */ room) {
    if (A.playing()) C.exec('transport.stop'); await Promise.all([A.worldReady(), L.presetsReady('patches')]);
    A.setSong(JSON.stringify(A.INIT.song()), null, { label: room.title }); st = fresh(); Object.assign(now, { was: -1, kept: false, len: 0, shown: null, sung: [] }); build(); set((room.lesson.find((/** @type {any} */ s) => s.set && s.set.scale) || { set: {} }).set); lay('THE LINE', false); U.room.track = now.track;
  },
  step() {
    const k = U.room.step, l = A.room().lesson; U.room.busy++; now.shown = null;
    try { if (k !== now.was + 1 && k !== now.was || k === 0) { let from = k; while (from > 0 && !(l[from].set && l[from].set.scale)) --from; st = Object.assign(fresh(), { id: st.id, hear: PARTS.slice() }); for (let i = from; i < k; ++i) { set(l[i].set); quietly(l[i]); } }
      if (k !== now.was || k === 0) set(l[k].set); st.picked = ''; if ((l[k].pieces || []).length && !(l[k].set || {}).keepLaid) { st.laid = ((l[k].set || {}).laid || []).slice(); if (st.laid.length || !(l[k].set || {}).line) st.line = st.laid.flatMap(name => { const p = piece(name); return words(p.text, p.scale).map(n => Object.assign(n, { of: name })); }); } lay('THE LINE', false); } finally { U.room.busy--; }
    now.was = k; U.room.track = now.track; now.first = mark();
  },
  begin() { now.sung = []; now.kept = false; if (now.shown) { st = now.shown; now.shown = null; lay('THE LINE', false); } },
  loop() { go(); },
  met(/** @type {any} */ c) { return c.line ? metOf(c.line) : undefined; },
  score(/** @type {any} */ c) { if (!c.line) return undefined; const q = c.line; return q.low || q.scale || q.graced || q.picked || q.kept ? null : scoreOf(q); },
  async act(/** @type {any} */ x) {
    if (!mine() || x.do !== 'line') return false; const s = step(), c = s && s.check; if (!s) return true; if (!now.shown) { now.shown = copy(st); now.shown.line.forEach((/** @type {any} */ n) => { if (n.in) n.in = W.get(n.in.id); }); } go();
    const sung = ((c && c.all) || [c]).map((/** @type {any} */ y) => y && y.line && y.line.sung).find(Boolean); if (sung) { for (const d of sung) { hear(d, 380); await wait(460); } return true; }
    const l = answer(c, s), each = Math.max(180, Math.min(620, 4200 / Math.max(1, l.length))); for (const f of l) { f(); await wait(each); } await wait(Math.min(7000, Math.max(2500, now.len * msStep()))); return true;
  },
});
})();
