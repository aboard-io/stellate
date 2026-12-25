// STELLATE 88 app: THE PITCH LESSONS' SURFACE (docs/THEORY-PLAN.md; the words are ui/spl/libraries/tune.spl, the lessons
// ui/spl/studios/theory-pitch). Everything here is in cents, hundredths of a piano's half step. A row of notes (a thing of the
// theory shelf, or one you stack up from fifths) is played on bars or strings; under it a chord or a drone is held; and one note
// more can be slid anywhere, until it stops beating against the others. What is heard is written in the lesson's song from ST, the
// whole of what is going on, so a step can be set up, shown and put back by changing ST alone.
//   checks   near [lo, hi]   stopped [a, b]   rang [2, 3]   path {up, down}   wide [lo, hi]   went [0, 2, 4]   chose ID
//            home K   rung [0, 1]   told N   shifted K   wrote N   taken
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, E = window.S88Edits, Doc = window.S88Doc, L = window.S88L, W = window.S88World;
const step = () => /** @type {any} */ (A.roomStep()), mine = () => { const r = A.room(); return !!r && r.surface === 'pitch' && !!U.room.id; };
const wait = (/** @type {number} */ ms) => new Promise(res => setTimeout(res, ms));
const PURE5 = 1200 * Math.log2(3 / 2), PURE3 = 1200 * Math.log2(5 / 4), BEAT = 100, MIDDLE = 261.6256;
const LETTERS = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
/** what is going on. id: the shelf's thing, or '' and the row is what PATH stacks up (u: up a fifth, d: down a pure third) */
const fresh = () => ({ id: '', bend: /** @type {[number, number][]} */ ([]), path: '', fifth: PURE5, from: 'C', home: 0, walk: '', line: /** @type {{ d: number[], l: number }[]} */ ([]), shift: 0,
  hold: /** @type {number[]} */ ([]), move: /** @type {number | null} */ (null), range: [0, 1200], string: /** @type {number | null} */ (null), touch: 0, chords: /** @type {{ name: string, notes: number[] }[]} */ ([]), chord: -1,
  tell: -1, sound: 'Harp, model', held: 'reed', low: 0, high: /** @type {number | null} */ (null) });
let st = fresh();
/** what you did in this step */
const did = { went: /** @type {number[]} */ ([]), rang: /** @type {number[]} */ ([]), chords: /** @type {number[]} */ ([]), told: 0, order: 0, wrong: 0, moved: 0, since: 0, met: false, taken: false, lit: /** @type {{ d: number, at: number }[]} */ ([]), was: -1 };
let T = [0, 1, 2], wrote = /** @type {Record<string, string>} */ ({}), quiet = false, plucked = 0, len = 64;

// ---- the row of notes
const letter = (/** @type {number} */ k) => { const q = k + LETTERS.indexOf(st.from), n = Math.floor(q / 7); return LETTERS[((q % 7) + 7) % 7] + (n > 0 ? ' ' + Array(n).fill('sharp').join(' ') : n < 0 ? ' ' + Array(-n).fill('flat').join(' ') : ''); };
/** the notes you have stacked, in the order they came: each in the first octave, and how far it is from where it began, octaves put aside */
const stacked = () => { let c = 0, k = 0; const out = [{ cents: 0, name: letter(0), far: 0 }]; for (const w of st.path) { c += w === 'u' ? st.fifth : -PURE3; k += w === 'u' ? 1 : -4; const r = ((c % 1200) + 1200) % 1200; out.push({ cents: r, name: letter(k), far: r > 600 ? r - 1200 : r }); } return out; };
/** @returns {{ steps: number[], period: number, names: string[], name: string, thing: any }} */
function row() {
  const x = st.id ? W.get(st.id) : null;
  if (!x) { const l = stacked().map((q, i) => Object.assign({ i }, q)).sort((a, b) => a.cents - b.cents || a.i - b.i); return { steps: l.map(q => q.cents), period: 1200, names: l.map(q => q.name), name: '', thing: null }; }
  const steps = (x.steps || [0]).slice(); for (const [k, c] of st.bend) steps[k] = c;
  return { steps, period: x.period || 1200, names: (x.names || []).map(String), name: x.name, thing: x };
}
const centsOf = (/** @type {number} */ d, r = row()) => { const n = r.steps.length; return r.steps[((d % n) + n) % n] + r.period * Math.floor(d / n); };
/** the order the notes of the stack stand in the row: which bar the k-th of them is */
const barOf = (/** @type {number} */ k) => { const l = stacked(); return l.map((q, i) => ({ c: q.cents, i })).sort((a, b) => a.c - b.c || a.i - b.i).findIndex(q => q.i === k); };
const barsOf = (r = row()) => { const lo = st.low, hi = st.high == null ? r.steps.length : st.high; return hi - lo > 24 ? [] : Array.from({ length: hi - lo + 1 }, (_, i) => lo + i); };

// ---- beating: two notes near a simple ratio, and how many times a second their waves come together
const RATIOS = [[1, 1], [2, 1], [3, 1], [3, 2], [4, 3], [5, 3], [5, 4], [6, 5], [7, 4], [8, 5]], ODD = [[1, 1], [3, 1], [5, 3], [7, 3], [7, 5], [9, 5], [9, 7]]; // (the second where the row goes round at a twelfth)
const hz = (/** @type {number} */ c) => MIDDLE * Math.pow(2, c / 1200);
/** @param {number} a @param {number} b in cents @param {number} [period] */
const beats = (a, b, period = 1200) => { const d = Math.abs(b - a), lo = Math.min(a, b); let best = /** @type {number[] | null} */ (null), off = 46; for (const [p, q] of period > 1201 ? ODD : RATIOS) { const x = Math.abs(d - 1200 * Math.log2(p / q)); if (x < off - 6 || (x < off && !best)) { off = x; best = [p, q]; } }
  return best ? { of: best, rate: Math.abs(best[1] * hz(lo + d) - best[0] * hz(lo)), off } : null; };
/** the pairs that sound together now: the slid note with each held one, or a chord's third and fifth with its lowest */
const pairs = () => { const h = heldNow(); if (st.string != null) return []; if (st.move != null) return h.slice(0, 2).map(c => ({ a: c, b: /** @type {number} */ (st.move) })); return h.length > 1 && h.length < 5 ? h.slice(1).map(c => ({ a: h[0], b: c })) : []; };
const heldNow = () => { const s = step(); if (st.tell >= 0 && s && s.tell) return s.tell[st.tell].cents.slice(); if (st.chord >= 0 && st.chords[st.chord]) return st.chords[st.chord].notes.map(d => centsOf(d)).sort((a, b) => a - b); return st.hold.slice(); };

// ---- what is heard, as the song says it
const tones = {
  /** a held tone with its harmonics, which is what beats: no drift, no detune, no vibrato */
  reed: () => M.patch({ name: 'HELD', cut: 92, keytrack: 60, slop: 0, level: 62, ops: [{ type: 'OSC', wave: 2, detune: 0, vel: 0, env: { a: 30, d: 100, s: 100, r: 120 } }] }),
  odd: () => M.patch({ name: 'HOLLOW', cut: 104, keytrack: 60, slop: 0, level: 58, ops: [{ type: 'OSC', wave: 3, pw: 50, detune: 0, vel: 0, env: { a: 30, d: 100, s: 100, r: 120 } }] }),
  string: () => M.patch({ name: 'ONE STRING', cut: 108, keytrack: 40, slop: 0, level: 88, ops: [{ type: 'OSC', wave: 2, detune: 0, vel: 0, env: { a: 1, d: 1700, s: 0, r: 500 } }], fenv: 40, menv: { a: 0, d: 500, s: 0, r: 300 } }),
};
const preset = (/** @type {string} */ name) => { const p = L.presetNamed('patches', name); return p && L.patchFrom ? L.patchFrom(p) : null; };
const tone = (/** @type {string} */ name) => /** @type {any} */ (tones)[name] ? /** @type {any} */ (tones)[name]() : preset(name) || tones.reed();
/** a held sound that dies away is struck again each bar */
const struck = () => !/** @type {any} */ (tones)[st.held], again16 = () => struck() ? Array.from({ length: len / 16 }, (_, i) => i * 16) : [0];
/** the notes held, each {s, l, c}, in cents */
function heldLine() {
  if (st.string != null) return st.touch ? [{ s: 0, l: 12, c: 0 }] : [0, 16, 32, 48].map(s => ({ s, l: 7, c: 0 }));
  const h = heldNow(); if (h.length) return h.flatMap(c => again16().map(s => ({ s, l: struck() ? 16 : len, c })));
  const out = /** @type {{ s: number, l: number, c: number }[]} */ ([]); let s = 0; if (st.line.some(q => q.d.length > 1)) for (let k = 0; s < len && st.line.length; ++k) { const q = st.line[k % st.line.length]; for (const d of q.d) out.push({ s, l: q.l, c: centsOf(d) }); s += q.l; } return out;
}
/** the tune on the bars: yours, or the row walked up from its home, or the stack in the order it was made */
function tuneLine() {
  const out = /** @type {{ s: number, l: number, d: number }[]} */ ([]); let s = 0; const say = (/** @type {number} */ d, l = 2) => { out.push({ s, l, d }); s += l; };
  if (st.walk === 'path') { stacked().forEach((_, i, l) => say(barOf(i), i === l.length - 1 ? 4 : 2)); if (st.path) say(barOf(0), 4); }
  else if (st.walk) { const n = row().steps.length; if (n <= 24) { for (let i = 0; i <= n; ++i) say(st.home + i, i === n ? 4 : 2); if (st.walk === 'round') for (let i = n - 1; i >= 0; --i) say(st.home + i, i ? 2 : 4); } else { for (const d of row().thing.phrases[0]) say(d - 1, 4); } }
  else for (const q of st.line) { if (q.d.length === 1) say(q.d[0] + st.shift, q.l); else s += q.l; }
  return { notes: out, len: s };
}
/** the lesson's song, made to say what ST says. what is the same is not written again @param {boolean} [again] start from the top, so a held chord changes at once */
function render(again) {
  if (quiet) return;
  const t = tuneLine(), r = row(), /** @type {Op[]} */ ops = [], put = (/** @type {string} */ key, /** @type {any} */ v, /** @type {() => Op[]} */ make) => { const q = JSON.stringify(v); if (wrote[key] === q) return; wrote[key] = q; ops.push(...make()); };
  const lineLen = Math.max(16, Math.ceil((t.len || st.line.reduce((a, q) => a + q.l, 0)) / 16) * 16); len = Math.min(256, lineLen * Math.max(1, Math.ceil(64 / lineLen)));
  const pat = (/** @type {number} */ k, /** @type {any[]} */ notes) => put('pat' + k, [len, notes], () => E.replacePattern(M.song, T[k], M.song.tracks[T[k]].cur || 0, /** @type {any} */ ({ len, notes })));
  put('table', [r.steps, r.period], () => [O.set(['tuning'], { name: 'THE LESSON', scale: r.steps.slice(1).concat(r.period), root: 60 })]);
  put('sound0', st.sound, () => { const p = preset(st.sound); return p ? [O.set(['tracks', T[0], 'patch'], p)] : []; });
  const held = st.string != null ? 'string' : st.held; put('sound1', held, () => [O.set(['tracks', T[1], 'patch'], tone(held))]);
  const notes = []; for (let at = 0; at < len && t.notes.length; at += lineLen) for (const q of t.notes) notes.push(M.note({ s: at + q.s, n: Math.max(0, Math.min(127, 60 + q.d)), l: q.l, v: 92 })); pat(0, notes);
  // (the held notes have a tuning of their own: just the notes they are, so any chord can be held whatever the row)
  const h = heldLine(), cents = [...new Set(h.map(q => Math.round(q.c * 1000) / 1000).concat(0))].sort((a, b) => a - b), off = -Math.min(0, cents[0]);
  put('hold', cents, () => [O.set(['tracks', T[1], 'tuning'], { name: 'HELD', scale: cents.slice(1).map(c => c + off).concat(cents[cents.length - 1] + off + 1200), root: 60 })]); pat(1, h.map(q => M.note({ s: q.s, n: 60 + cents.indexOf(Math.round(q.c * 1000) / 1000), l: q.l, v: struck() ? 122 : 90 })));
  // the note that is slid: one key, and how far from it
  const c = st.string != null ? stringCents() : st.move, hi = c != null && c > 2400 ? 2400 : 0;
  put('sound2', held, () => [O.set(['tracks', T[2], 'patch'], Object.assign(tone(held), {}))]); if (ops.length) flush(ops.splice(0));
  if (c != null) put('fine', [held, c - hi], () => M.song.tracks[T[2]].patch.ops.map((/** @type {any} */ o, /** @type {number} */ i) => o.type === 'OFF' ? null : O.set(['tracks', T[2], 'patch', 'ops', i, 'fine'], Math.max(-2400, Math.min(2400, c - hi)))).filter(Boolean));
  pat(2, c == null ? [] : st.string != null ? (st.touch ? [] : [8, 24, 40, 56].map(s => M.note({ s, n: 60, l: 7, v: 96 }))) : again16().map(s => M.note({ s, n: 60, l: struck() ? 16 : len, v: struck() ? 122 : 90 })));
  put('bars', len, () => M.song.sections.map((_, k) => O.set(['sections', k, 'bars'], len / 16)));
  flush(ops); if (again && going()) { C.exec('transport.stop'); go(); }
}
const flush = (/** @type {Op[]} */ ops) => { if (ops.length) Doc.dispatch(ops, { label: 'THE LESSON', history: false }); };
const going = () => A.playing() || (!!A.chart && A.chart().state === 'PLAYING');
const go = () => { if (going()) return; if (!C.describe('transport.loop').on) C.exec('transport.loop', {}); C.exec('transport.play'); };
const strike = (/** @type {number} */ t, /** @type {number} */ n, ms = 500) => { try { if (M.start) M.start(); M.noteOn(T[t], n, 104); setTimeout(() => { try { M.noteOff(T[t], n); } catch (e) { /* no engine */ } }, ms); } catch (e) { /* no engine */ } };
const place = () => A.playing() && M.heardSteps ? ((M.heardSteps() % len) + len) % len : null;

// ---- the string: a finger that stops it, or touches it lightly where it can still shake in equal parts
const stringCents = () => st.touch ? 1200 * Math.log2(st.touch) : -1200 * Math.log2(Math.max(0.2, st.string || 1));
const partAt = (/** @type {number} */ at) => { for (let n = 2; n <= 8; ++n) { const k = Math.round(at * n); if (k > 0 && k < n && Math.abs(at - k / n) < 0.014) return n; } return 0; };
const pluck = () => { const c = stringCents(); strike(2, 60 + (c > 2400 ? 24 : 0), 900); };

// ---- what you do
const act = {
  play(/** @type {number} */ k) { strike(0, Math.max(0, Math.min(127, 60 + k))); did.went.push(k); if (did.went.length > 24) did.went.shift(); did.lit.push({ d: k, at: Date.now() }); if (did.lit.length > 6) did.lit.shift(); if (step() && step().write) act.add([k], 2); else if (st.walk && step() && step().bars) { st.walk = ''; render(); } },
  add(/** @type {number[]} */ d, /** @type {number} */ l) { if (st.line.length >= 16) return; st.line.push({ d, l }); st.walk = ''; render(); },
  back() { st.line.pop(); render(); },
  move(/** @type {number} */ c) { st.move = Math.max(st.range[0], Math.min(st.range[1], c)); did.moved = Date.now(); render(); },
  finger(/** @type {number} */ at) { st.string = Math.max(0.2, Math.min(1, at)); st.touch = 0; did.moved = Date.now(); render(); if (did.moved - plucked > 200) { plucked = did.moved; pluck(); } },
  touch(/** @type {number} */ at) { st.string = Math.max(0.05, Math.min(0.95, at)); st.touch = partAt(at) || 0; did.moved = Date.now(); if (!st.touch) { did.wrong = Date.now(); st.touch = 1; render(); strike(2, 60, 60); return; } render(); pluck(); if (!did.rang.includes(st.touch)) did.rang.push(st.touch); },
  stack(/** @type {string} */ way) { if (way === 'less') st.path = st.path.slice(0, -1); else if (st.path.length < 24) st.path += way; render(true); },
  size(/** @type {number} */ c) { st.fifth = Math.max(680, Math.min(720, c)); did.moved = Date.now(); render(); },
  home(/** @type {number} */ k) { st.home = k; if (st.hold.length) st.hold = [centsOf(k) > 700 ? centsOf(k) - row().period : centsOf(k)]; render(true); },
  use(/** @type {string} */ id) { if (!W.get(id)) throw new Error('The shelf has no ' + id); st.id = id; st.bend = []; const s = step(); if (s && s.pick && s.pick.includes(id)) st.home = 0; render(true); },
  chord(/** @type {number} */ k) { const q = st.chords[k]; if (!q) return; if (!did.chords.includes(k)) did.chords.push(k); if (step() && step().write) { st.chord = -1; q.notes.forEach(d => strike(0, 60 + d, 900)); act.add(q.notes.slice(), 8); did.lit.push(...q.notes.map(d => ({ d, at: Date.now() }))); return; } st.chord = k; render(true); },
  shift(/** @type {number} */ k) { st.shift = Math.max(0, Math.min(row().steps.length, k)); render(true); },
  hear(/** @type {number} */ k) { st.tell = k ^ did.order; render(true); },
  tell(/** @type {number} */ k) { const right = (k ^ did.order) === 0; if (right) did.told++; else did.wrong = Date.now(); if (right) { did.order = Math.random() < 0.5 ? 1 : 0; st.tell = did.order; render(true); } },
};

// ---- what a step starts from, and its answer for one that comes after it
/** @param {any} x */
function set(x) {
  if (!x) return; if (x.use != null) { st.id = x.use; st.bend = []; st.home = 0; st.shift = 0; } if (x.path != null) { st.path = x.path; st.id = ''; st.home = 0; }
  for (const k of /** @type {const} */ (['from', 'fifth', 'home', 'walk', 'shift', 'hold', 'move', 'range', 'string', 'touch', 'bend', 'sound', 'held', 'low', 'high'])) if (x[k] !== undefined) /** @type {any} */ (st)[k] = Array.isArray(x[k]) ? x[k].slice() : x[k];
  if (x.sliding === false) st.move = null; if (x.string === 0) st.string = null; if (x.chords) { st.chords = x.chords; st.chord = -1; } if (x.chord != null) st.chord = x.chord;
  if (x.line) { if (x.line.length) st.walk = ''; st.line = x.line.map((/** @type {any} */ q) => Array.isArray(q) ? { d: q, l: 8 } : { d: [q], l: 2 }); }
}
/** @param {any} c */
function done(c) { if (!c) return; if (c.near) st.move = (c.near[0] + c.near[1]) / 2; if (c.stopped) st.string = c.stopped[0] / c.stopped[1]; if (c.path) st.path = pathOf(c.path); if (c.wide) st.fifth = (c.wide[0] + c.wide[1]) / 2; if (c.rung) st.chord = c.rung[c.rung.length - 1]; if (c.chose) { st.id = c.chose; st.bend = []; st.home = 0; } if (c.home != null) st.home = c.home; if (c.shifted != null) st.shift = c.shifted; }
/** the moves that make so many up and so many down: four up, then one down, and again */
const pathOf = (/** @type {{ up: number, down?: number }} */ q) => { let s = '', d = q.down || 0; for (let i = 1; i <= q.up; ++i) { s += 'u'; if (i % 4 === 0 && d) { s += 'd'; --d; } } return s + 'd'.repeat(d); };
const count = (/** @type {string} */ w) => [...st.path].filter(x => x === w).length;

A.pitchRoom = {
  /** how long a thing done is left to be heard before the next is asked, as a part of the usual time */
  patience: 1,
  now: () => { const r = row(), at = place(), t = tuneLine(), lit = new Set(did.lit.filter(q => Date.now() - q.at < 350).map(q => q.d)), turn = Math.max(16, Math.ceil(t.len / 16) * 16);
    if (at != null) for (const q of t.notes) if (at % turn >= q.s && at % turn < q.s + q.l) lit.add(q.d);
    return { id: st.id, thing: r.thing, name: r.name, steps: r.steps, period: r.period, names: r.names, bars: barsOf(r), cents: (/** @type {number} */ d) => centsOf(d, r), lit, home: st.home, path: st.id ? '' : st.path, stack: stacked(), fifth: st.fifth, move: st.move, range: st.range, string: st.string, touch: st.touch, rang: did.rang.slice(), missed: Date.now() - did.wrong < 1600,
      held: heldNow(), pairs: pairs().map(p => Object.assign(p, { beat: beats(p.a, p.b, st.held === 'odd' ? 1902 : 1200) })), chords: st.chords, chord: st.chord, line: st.line, shift: st.shift, told: did.told, hearing: st.tell < 0 ? -1 : st.tell ^ did.order, taken: did.taken }; },
  at: place, beats,
  /** what you made, as a tuning with your tune in it */
  made: () => {
    const r = row(), per = r.period || 1200, name = String((A.room() || {}).title || 'Mine');
    const round3 = (/** @type {number} */ c) => Math.round(c * 1000) / 1000;
    const raw = r.steps.map((c, i) => {
      let v = round3(((c % per) + per) % per);
      if (v >= per) v = 0;
      return { c: v, name: r.names[i] || String(i + 1) };
    }).sort((a, b) => a.c - b.c);
    const clean = /** @type {{ c: number, name: string }[]} */ ([]);
    for (const q of raw) if (!clean.length || q.c - clean[clean.length - 1].c > 0.001) clean.push(q);
    if (!clean.length || clean[0].c > 0.001) clean.unshift({ c: 0, name: '1' });
    else clean[0].c = 0;
    const steps = clean.map(q => q.c), names = clean.map(q => q.name), n = steps.length, oldN = r.steps.length || 1;
    const remap = (/** @type {number} */ d) => {
      const oct = Math.floor(d / oldN), idx = ((d % oldN) + oldN) % oldN;
      let c = round3(((r.steps[idx] % per) + per) % per); if (c >= per) c = 0;
      let best = 0; steps.forEach((v, i) => { if (Math.abs(v - c) < Math.abs(steps[best] - c)) best = i; });
      return oct * n + best;
    };
    const fits = (/** @type {number} */ d) => Math.max(1 - n, Math.min(2 * n + 1, d + 1));
    const own = st.line.length
      ? [st.line.map(q => ({
          d: q.d.map(d => fits(remap(d + (q.d.length === 1 ? st.shift : 0)))),
          l: Math.max(1, Math.min(64, Math.round(q.l || 2)))
        }))]
      : [[1, Math.min(n, 3), n + 1]];
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mine';
    return {
      id: 'tuning/mine/' + slug,
      thing: /** @type {any} */ ({
        name: r.name || name, kind: 'tuning', place: 'Your own', region: 'New', who: 'You, in a lesson',
        steps, period: per, names, phrases: own, use: '', sure: 'own', source: ['A lesson of the program']
      }),
      play: true
    };
  },
};

const live = () => mine() && U.room.phase !== 'show', no = () => 'Open a pitch lesson first';
C.defs('studios', [
  { id: 'tune.play', args: { k: 'int' }, label: (c, a) => row().names[a.k] || 'NOTE ' + ((a.k | 0) + 1), noIcon: 'its name', tip: 'Play a note of the row. The first is 0', when: live, whyNot: no, gen: () => ({ k: 0 }), run: (c, a) => { act.play(a.k); } },
  { id: 'tune.move', args: { cents: 'num' }, label: 'SLIDE THE NOTE', noIcon: 'a bar', tip: 'Move the free note to so many cents above the lowest one', when: () => live() && st.move != null, whyNot: () => 'This step has no note to slide', gen: () => ({ cents: 702 }), run: (c, a) => { act.move(a.cents); } },
  { id: 'tune.finger', args: { at: 'num' }, label: 'STOP THE STRING', noIcon: 'the string', tip: 'Press the string so that this part of it sounds. A half is 0.5', when: () => live() && st.string != null, whyNot: () => 'This step has no string', gen: () => ({ at: 0.5 }), run: (c, a) => { act.finger(a.at); } },
  { id: 'tune.touch', args: { at: 'num' }, label: 'TOUCH THE STRING', noIcon: 'the string', tip: 'Touch the string lightly here and pluck it', when: () => live() && st.string != null, whyNot: () => 'This step has no string', gen: () => ({ at: 0.5 }), run: (c, a) => { act.touch(a.at); } },
  { id: 'tune.up', args: {}, label: 'UP A FIFTH', icon: 'up', tip: 'Add a note a fifth above the last one', when: () => live() && !st.id, whyNot: () => 'This step stacks nothing', gen: () => ({}), run: () => { act.stack('u'); } },
  { id: 'tune.down', args: {}, label: 'DOWN A THIRD', icon: 'down', tip: 'Add a note a pure third under the last one', when: () => live() && !st.id, whyNot: () => 'This step stacks nothing', gen: () => ({}), run: () => { act.stack('d'); } },
  { id: 'tune.less', args: {}, label: 'TAKE ONE OFF', icon: 'undo', tip: 'Take the last note off the stack, or off your tune', when: () => live() && (!st.id && !!st.path || st.line.length > 0), whyNot: () => 'There is nothing to take off', gen: () => ({}), run: () => { if (step() && step().write) act.back(); else act.stack('less'); } },
  { id: 'tune.size', args: { cents: 'num' }, label: 'SIZE OF THE FIFTH', noIcon: 'a bar', tip: 'Make every fifth of the stack this wide, in cents. A pure one is 702', when: () => live() && !st.id, whyNot: () => 'This step stacks nothing', gen: () => ({ cents: 700 }), run: (c, a) => { act.size(a.cents); } },
  { id: 'tune.home', args: { k: 'int' }, label: (c, a) => 'HOME ON ' + (row().names[a.k] || (a.k | 0) + 1), noIcon: 'its name', tip: 'Start the row from this note, and hold it underneath', on: (c, a) => st.home === a.k, when: (c, a) => live() && a.k >= 0 && a.k < row().steps.length, whyNot: () => 'The row has no such note', gen: () => ({ k: 0 }), run: (c, a) => { act.home(a.k); } },
  { id: 'tune.use', args: { id: 'str' }, label: (c, a) => { const r = W.get(a.id); return r ? r.name.toUpperCase() : 'ANOTHER TUNING'; }, noIcon: 'its name', tip: 'Change to this scale or tuning', on: (c, a) => a.id === st.id, when: (c, a) => live() && !!(W.get(a.id) || {}).steps, whyNot: () => 'The shelf has no such scale or tuning', gen: () => ({ id: 'tuning/europe/equal' }), run: (c, a) => { act.use(a.id); } },
  { id: 'tune.chord', args: { k: 'int' }, label: (c, a) => (st.chords[a.k] || { name: 'A CHORD' }).name, noIcon: 'its name', tip: 'Hold this chord', on: (c, a) => st.chord === a.k, when: (c, a) => live() && !!st.chords[a.k], whyNot: () => 'This step has no such chord', gen: () => ({ k: 0 }), run: (c, a) => { act.chord(a.k); } },
  { id: 'tune.shift', args: { by: 'int' }, label: (c, a) => a.by < 0 ? 'START LOWER' : 'START HIGHER', noIcon: 'its name', tip: 'Start the tune from another note of the row', when: live, whyNot: no, gen: () => ({ by: 1 }), run: (c, a) => { act.shift(st.shift + a.by); } },
  { id: 'tune.hear', args: { k: 'int' }, label: (c, a) => a.k ? 'THE SECOND' : 'THE FIRST', icon: 'play', tip: 'Hear one of the two sounds', on: (c, a) => A.pitchRoom.now().hearing === a.k, when: () => live() && !!(step() || {}).tell, whyNot: () => 'This step has nothing to compare', gen: () => ({ k: 0 }), run: (c, a) => { act.hear(a.k ? 1 : 0); } },
  { id: 'tune.tell', args: { k: 'int' }, label: 'THIS ONE', icon: 'check', tip: 'Say which of the two sounds it is', when: () => live() && !!(step() || {}).tell, whyNot: () => 'This step has nothing to compare', gen: () => ({ k: 0 }), run: (c, a) => { act.tell(a.k ? 1 : 0); } },
  { id: 'tune.keep', args: {}, label: 'ADD TO MY SONG', icon: 'check', tip: 'Put the tuning and your tune in the song you came from', when: mine, whyNot: no, gen: () => ({}), run: () => { did.taken = true; } },
]);

/** how much of a list has been played, in order, up to now @param {number[]} want */
const inOrder = want => { for (let k = Math.min(want.length, did.went.length); k > 0; --k) if (want.slice(0, k).every((d, i) => did.went[did.went.length - k + i] === d)) return k; return 0; };
// a thing done is heard for a while before the next is asked
const HEARD = /** @type {Record<string, number>} */ ({ near: 1700, stopped: 1300, wide: 2400, rang: 1100, path: 2600, went: 900, chose: 3400, home: 3400, shifted: 3400, rung: 2000, told: 700 });
const heardOut = (/** @type {any} */ c, /** @type {boolean} */ ok) => { if (!ok) { did.since = 0; return false; } const now = Date.now(); if (!did.since) did.since = now; const kind = Object.keys(HEARD).find(k => c[k] != null); return did.met = now - Math.max(did.since, did.moved) >= (kind ? HEARD[kind] : 0) * A.pitchRoom.patience; };
/** @param {any} c @returns {RoomScore | null | undefined} */
function scoreOf(c) {
  const n = A.roomCount, meter = (/** @type {number} */ v, /** @type {number[]} */ w, /** @type {number[]} */ r, /** @type {string} */ text) => { const f = (/** @type {number} */ x) => Math.max(0, Math.min(1, (x - r[0]) / (r[1] - r[0]))); return A.roomMeter(text, f(v), f(w[0]), f(w[1]), v >= w[0] && v <= w[1]); };
  if (c.near) { const v = st.move == null ? -1e9 : st.move; return meter(v, c.near, st.range, (Math.round((v - (st.hold[0] || 0)) * 10) / 10) + ' CENTS'); }
  if (c.stopped) { const at = c.stopped[0] / c.stopped[1], v = st.string || 1, w = 0.006; return meter(v, [at - w, at + w], [0.2, 1], Math.round(v * 100) + ' PARTS IN 100'); }
  if (c.rang) return n(c.rang.filter((/** @type {number} */ q) => did.rang.includes(q)).length, c.rang.length, 'FOUND');
  if (c.path) { const u = count('u'), d = count('d'), want = c.path.up + (c.path.down || 0), over = Math.max(0, u - c.path.up) + Math.max(0, d - (c.path.down || 0)), s = n(Math.min(u, c.path.up) + Math.min(d, c.path.down || 0), want, want === 1 ? 'STEP' : 'STEPS'); if (over) { s.ok = false; s.text += ', ' + over + ' TOO MANY'; } return s; }
  if (c.wide) return meter(st.fifth, c.wide, [690, 706], (Math.round(st.fifth * 10) / 10) + ' CENTS');
  if (c.went) return n(inOrder(c.went), c.went.length, 'IN ORDER');
  if (c.rung) return n(c.rung.filter((/** @type {number} */ k) => did.chords.includes(k)).length, c.rung.length, c.rung.length === 1 ? 'CHORD' : 'CHORDS');
  if (c.told) return n(Math.min(did.told, c.told), c.told, 'RIGHT');
  if (c.wrote) return n(Math.min(st.line.length, c.wrote), c.wrote, st.chords.length ? 'CHORDS' : 'NOTES');
  return undefined;
}
A.roomKinds.pitch = /** @type {any} */ ({
  replay: true,
  async open(/** @type {any} */ room) {
    if (A.playing()) C.exec('transport.stop'); await Promise.all([A.worldReady(), L.presetsReady('patches')]);
    A.setSong(JSON.stringify(A.INIT.song()), null, { label: room.title }); flush([O.set(['bpm'], BEAT), O.set(['swing'], 50)]);
    T = M.song.tracks.map((/** @type {any} */ t, /** @type {number} */ i) => t.mode < 2 ? i : -1).filter((/** @type {number} */ i) => i >= 0).slice(0, 3); while (T.length < 3) { T.push(M.song.tracks.length); flush(E.addTrack(M.song, { name: 'NOTE', mode: 0 })); }
    flush([88, 74, 74].map((v, k) => O.set(['tracks', T[k], 'level'], v))); st = fresh(); wrote = {}; did.was = -1; U.room.track = T[0];
  },
  step() {
    const k = U.room.step, l = A.room().lesson; U.room.busy++; quiet = true;
    try { if (k !== did.was + 1 || k === 0) { st = fresh(); for (let i = 0; i < k; ++i) { set(l[i].set); done(l[i].check); } }
      else if (k === did.was + 1 && !did.met) done(l[did.was].check); // (passed over: the next is asked of what it would have left)
      st.tell = -1; st.touch = 0; set(l[k].set); if (l[k].write && !(l[k].set || {}).line) { st.line = []; st.walk = ''; } } finally { quiet = false; U.room.busy--; }
    did.was = k; did.met = false; did.order = Math.random() < 0.5 ? 1 : 0; if (l[k].tell) st.tell = did.order; U.room.track = T[0]; render(true);
  },
  begin() { Object.assign(did, { went: [], rang: [], chords: [], told: 0, wrong: 0, moved: 0, since: 0, taken: false, lit: [] }); },
  keep() {
    const was = JSON.stringify(st), w = Object.assign({}, wrote), len0 = len, ear = Object.assign({}, did);
    return () => { st = JSON.parse(was); wrote = w; len = len0; Object.assign(did, ear, { moved: 0, since: 0 }); };
  },
  loop() { go(); },
  met(/** @type {any} */ c) {
    if (!mine()) return undefined; if (c.taken) return did.taken;
    if (c.chose || c.home != null || c.shifted != null) return heardOut(c, c.chose ? st.id === c.chose : c.home != null ? st.home === c.home : st.shift === c.shifted);
    const s = scoreOf(c); return s ? heardOut(c, s.ok) : undefined;
  },
  score(/** @type {any} */ c) { if (!mine()) return undefined; if (c.chose || c.home != null || c.shifted != null || c.taken) return null; return scoreOf(c); },
  async act(/** @type {any} */ x) {
    if (!mine() || x.do !== 'answer') return false; go();
    const s = step(), c = s && s.check, here = () => mine() && step() === s; if (!c) return true;
    const slide = async (/** @type {(v: number) => void} */ put, /** @type {number} */ a, /** @type {number} */ b) => { for (let i = 1; i <= 24 && here(); ++i) { put(a + (b - a) * i / 24); await wait(110); } await wait(2400); };
    if (c.near) { await slide(act.move, st.move || 0, (c.near[0] + c.near[1]) / 2); }
    else if (c.stopped) await slide(act.finger, st.string || 1, c.stopped[0] / c.stopped[1]);
    else if (c.wide) await slide(act.size, st.fifth, (c.wide[0] + c.wide[1]) / 2);
    else if (c.rang) for (const n of c.rang) { act.touch(1 / n); await wait(1300); }
    else if (c.path) { const want = pathOf(c.path); if (!want.startsWith(st.path)) st.path = ''; while (st.path.length < want.length && here()) { act.stack(want[st.path.length]); await wait(700); } await wait(2600); }
    else if (c.went) for (const k of c.went) { act.play(k); await wait(480); }
    else if (c.chose) { await wait(1200); act.use(c.chose); await wait(4200); }
    else if (c.home != null) { await wait(1200); act.home(c.home); await wait(4200); }
    else if (c.shifted != null) { while (st.shift !== c.shifted && here()) { await wait(1000); act.shift(st.shift + Math.sign(c.shifted - st.shift)); } await wait(3600); }
    else if (c.rung) for (const k of c.rung) { act.chord(k); await wait(2300); }
    else if (c.told) for (const k of [0, 1, 0]) { U.room.said = s.tell[k].says; st.tell = k; render(true); await wait(2300); }
    return true;
  },
});
})();
