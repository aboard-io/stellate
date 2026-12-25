// STELLATE 88 app: THE SURFACE OF THE LESSONS ON WORDS AND ON WRITING (docs/THEORY-PLAN.md). A short line of the theory shelf goes
// round, sung or played. Its syllables are blocks you can move, lift, make longer, spread over several notes, turn to the
// other voice; or its signs are written and read (ui/os/app/writing-room.js gives those). Every check is of what you did to it.
// The song is made from the line each time, and the line is found again from the song: undo, and Show me's putting back, need
// nothing of their own.
//   A.lineRooms.words / .writing     { now, at, taps, flash, hands, targets, made, soft }
//   checks   sung {…} or written {…}: tap, onbeat, top, longest, push, notes, plain, tones, weigh, flips, is, both, between, made, kept
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, E = window.S88Edits, Doc = window.S88Doc, L = window.S88L, W = window.S88World;
const wait = (/** @type {number} */ ms) => new Promise(res => setTimeout(res, ms)), copy = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const TAP = 7, BEATS = [0, 1, 2]; // (pads of the kit on track 0: your hand, and what counts for you)
A.lineRooms = A.lineRooms || {};

// ---- the singers. The measured singers as their presets have them are close and bright. These sing at half voice: the plain
// style, consonants at half, more breath, little vibrato, and the top rolled off
const SINGERS = /** @type {Record<string, any>} */ ({
  'Alto, sung': { cons: 50, vib: 16, cut: 80 }, 'Cantor, sung': { cons: 50, vib: 14, cut: 82 }, 'Soprano, sung': { cons: 45, vib: 30, cut: 76 }, 'Low chant, sung': { cons: 45, vib: 12, cut: 78 } });
/** a sung preset, softened @param {string} name @param {Record<string, any>} [more] of its voice */
const soft = (name, more) => {
  const p = L.presetNamed('patches', name), s = SINGERS[name]; if (!p || !L.patchFrom) return null; const q = L.patchFrom(p); if (!s) return q;
  const op = q.ops.find((/** @type {any} */ o) => o && o.type === 'VOICE'); if (!op) return q; Object.assign(op, { style: 0, choir: 1, harmony: 0, cons: s.cons, breath: 50 }, more || {}); delete q.lyric;
  Object.assign(q, { filter: 1, cut: s.cut, res: 0, speech: Object.assign({}, q.speech, { vib: s.vib, glide: 50 }) }); return q; };

// ---- a line, from a record of the shelf: its parts, each with its syllables. A part has `text`, and beside it a word for each note:
//   words   "The 'riv- er 'runs"    ' before a strong one; "-" the syllable before goes on
//   tones   "H M L"   weights "1 2 2"   voices "c h" (chest, head)   rhymes "0 a"   say {riv: "R IH1 V"} its sounds, where the dictionary has none
const list = (/** @type {any} */ t) => String(t || '').split(/\s+/).filter(x => x && x !== '|');
/** @param {any} p a part @returns {any} */
function voiceOf(p) {
  const got = W.voice(p.text), words = list(p.words), tones = list(p.tones), weights = list(p.weights), regs = list(p.voices), rhymes = list(p.rhymes), cells = /** @type {any[]} */ ([]); let k = -1;
  got.notes.forEach((n, i) => { const w = words[i] == null ? '' : words[i], last = cells[cells.length - 1];
    if (w === '-' && last) { last.notes.push({ n: n.n, l: n.l }); return; } ++k; const strong = w[0] === '\'', word = strong ? w.slice(1) : w, bare = word.replace(/-$/, '');
    cells.push({ w: word, s: n.s, notes: [{ n: n.n, l: n.l }], ...(strong ? { strong: 1 } : {}), ...(p.say && p.say[bare] ? { ph: p.say[bare] } : {}), ...(tones[k] ? { tone: tones[k] } : {}), ...(weights[k] ? { weight: +weights[k] } : {}), ...(regs[k] ? { reg: regs[k] } : {}), ...(rhymes[k] && rhymes[k] !== '0' ? { rhyme: rhymes[k] } : {}) }); });
  return { name: p.name, sound: p.sound, ...(p.level ? { level: p.level } : {}), lang: p.lang || 'EN', len: got.len, cells, ...(p.rows ? { rows: p.rows.map((/** @type {string} */ x) => W.voice(x + '@1').notes[0].n), labels: p.labels || [] } : {}), ...(p.grid ? { grid: p.grid } : {}), ...(p.flat ? { flat: 1 } : {}), ...(p.bar ? { bar: p.bar } : {}) };
}
const lenOf = (/** @type {any} */ c) => c.notes.reduce((/** @type {number} */ a, /** @type {any} */ n) => a + n.l, 0);
const SCALE = [0, 2, 4, 5, 7, 9, 11];
/** the places a note may stand, low to high: the part's own, or the seven notes of C from a step below its lowest */
const rowsOf = (/** @type {any} */ v) => { if (v.rows) return v.rows; const l = v.cells.flatMap((/** @type {any} */ c) => c.notes.map((/** @type {any} */ n) => n.n)), lo = Math.min(...l, 127) - 2, hi = Math.max(...l, 0) + 2, out = []; for (let n = lo; n <= hi; ++n) if (SCALE.includes(n % 12) || l.includes(n)) out.push(n); return out; };

/** a room of lines: one for the words, one for the signs
 * @param {string} NAME @param {string} KEY @param {any} own what is its own: { start(v, x), ops, plan(v), checks, score(c, api) } */
A.makeLineRoom = (NAME, KEY, own) => {
  const mine = () => { const r = A.room(); return !!r && r.surface === NAME && !!U.room.id; }, step = () => /** @type {any} */ (A.roomStep());
  const st = { v: /** @type {any} */ (null), laid: /** @type {any} */ (null), was: -1, kept: false, lag: 0, run: { n: 0, last: -1 }, taps: /** @type {any[]} */ ([]), raw: /** @type {number[]} */ ([]), flash: 0, count: 0, first: '', seen: /** @type {Set<string>} */ (new Set()) };
  /** the lines a song has been made from, by its notes: undo and redo find theirs */
  const known = /** @type {Map<string, string>} */ (new Map());
  const sig = () => M.song.tracks.map((t, i) => i ? t.patterns[0].notes.map(n => [n.s, n.n, n.l, n.w, n.o].join()).join(';') + (t.patch ? t.patch.name : '') : t.name).join('|') + M.song.bpm + JSON.stringify(M.song.tuning || 0);
  /** the line as the song stands */
  const now = () => { if (st.laid !== M.song.tracks && st.v) { st.laid = M.song.tracks; const l = known.get(sig()); if (l) st.v = JSON.parse(l); } return st.v; };
  const dispatch = (/** @type {Op[]} */ ops, /** @type {string} */ label, keep = true) => { if (ops.length) Doc.dispatch(ops, { label, history: keep }); };
  const going = () => A.playing() || (!!A.chart && A.chart().state === 'PLAYING');
  const go = () => { if (going()) return; if (!C.describe('transport.loop').on) C.exec('transport.loop', {}); C.exec('transport.play'); };
  const msStep = () => 15000 / (M.song.bpm || 120);
  const place = () => { if (!A.playing() || !M.heardSteps || !st.v) return null; const p = M.heardSteps() - st.lag / msStep(); return ((p % st.v.len) + st.v.len) % st.v.len; };

  // ---- the song made from the line. Track 0 counts and has your hand; each voice has a track after it
  /** @param {string} label @param {boolean} [keep] */
  function lay(label, keep = true) {
    const v = st.v, plan = own.plan(v), ops = /** @type {Op[]} */ ([]), len = v.len;
    M.song.tracks.forEach((t, i) => { if (!i) return; const q = plan.parts[i - 1], P = ['tracks', i], notes = q ? q.notes : [];
      if (q) { if (t.name !== q.name) ops.push(O.set(P.concat('name'), q.name)); if (t.mode !== q.mode) ops.push(O.set(P.concat('mode'), q.mode), O.set(P.concat('kit'), null)); const patch = q.patch(); if (patch && JSON.stringify(patch) !== JSON.stringify(t.patch)) ops.push(O.set(P.concat('patch'), patch));
        ops.push(O.set(P.concat('lang'), q.lang || 'EN'), O.set(P.concat('level'), q.level || 80), O.set(P.concat('sends'), [0, 0, q.hall == null ? 16 : q.hall]), O.set(P.concat('div'), q.div || 1)); }
      if (q || t.patterns[0].notes.length) { const plen = q && q.div === 3 ? len * 3 / 4 : len; ops.push(O.set(P.concat('patterns', 0, 'notes'), []), O.set(P.concat('patterns', 0, 'len'), plen), O.set(P.concat('patterns', 0, 'notes'), notes.map((/** @type {any} */ n) => M.note(n)))); } });
    const beat = v.o.beat || '', hits = []; for (let b = 0; b * 4 < len; ++b) { if (beat === 'pulse') hits.push({ s: b * 4, n: BEATS[0], l: 1, v: b % 4 ? 46 : 74 }); if (beat === 'backbeat') { if (b % 2 === 0) hits.push({ s: b * 4, n: BEATS[1], l: 1, v: 92 }); else hits.push({ s: b * 4, n: BEATS[2], l: 1, v: 78 }); if (b % 4 === 2) hits.push({ s: b * 4 + 2, n: BEATS[1], l: 1, v: 70 }); } }
    // (the counting track is named after the line, so undo finds a change that is only on paper)
    let id = 7; for (const x of JSON.stringify(v)) id = (id * 31 + x.charCodeAt(0)) >>> 0;
    ops.push(O.set(['tracks', 0, 'name'], 'COUNT ' + id.toString(36).toUpperCase()), O.set(['tracks', 0, 'patterns', 0, 'notes'], []), O.set(['tracks', 0, 'patterns', 0, 'len'], len), O.set(['tracks', 0, 'patterns', 0, 'notes'], hits.map(n => M.note(n))), O.set(['bpm'], v.bpm), O.set(['sections', 0, 'bars'], len / 16), O.set(['tuning'], plan.tuning || null));
    dispatch(ops, label, keep); st.laid = M.song.tracks; known.set(sig(), JSON.stringify(v));
  }
  /** what is done to a line, by name. A change that comes to nothing makes no song */
  function change(/** @type {string} */ op, /** @type {any} */ a, /** @type {string} */ label, keep = true) { now(); const was = JSON.stringify(st.v); st.v = JSON.parse(was); own.ops[op](st.v, a, api); if (JSON.stringify(st.v) === was) return false; lay(label, keep); look(); return true; }
  const look = () => { const v = st.v; for (const [k, x] of Object.entries(v.o)) st.seen.add(k + ':' + x); st.seen.add('use:' + v.id); };
  /** a line of the shelf, or one said in the lesson @param {any} x its id, or the thing itself @param {boolean} [keep] */
  function use(x, keep = true) { const r = typeof x === 'string' ? W.get(x) : x; if (!r) throw new Error('The shelf has no ' + x); const o = st.v ? st.v.o : {}, parts = (r.parts || []).map(voiceOf);
    st.v = { id: typeof x === 'string' ? x : '', name: r.name, bpm: r.bpm, len: Math.max(...parts.map((/** @type {any} */ p) => p.len * (p.grid === 3 ? 4 / 3 : 1))), voices: parts, o: { beat: o.beat || '' } }; if (own.start) own.start(st.v, r); lay(r.name, keep); look(); }

  // ---- tapping, as the rhythm lessons judge it: the nearest place, and how far off in thousandths of a second
  const targets = (/** @type {any} */ on) => { const v = now(), l = on === 'beats' ? Array.from({ length: Math.ceil(v.len / 4) }, (_, i) => i * 4) : Array.isArray(on) ? on.map(k => k * 1) : own.places(v, on); return { at: l.sort((/** @type {number} */ a, /** @type {number} */ b) => a - b), len: v.len }; };
  const want = () => { const s = step(), c = s && s.check && s.check[KEY]; return c && c.tap || null; };
  function tap(/** @type {number | null} */ at) {
    st.flash = Date.now(); const w = want(); if (at == null || !w) return; const g = targets(w.on); if (!g.at.length) return;
    const ms = msStep(), here = ((at % g.len) + g.len) % g.len; let best = 0, off = 1e9; g.at.forEach((/** @type {number} */ q, /** @type {number} */ i) => { for (const lap of [-g.len, 0, g.len]) if (Math.abs(here - q - lap) < Math.abs(off)) { off = here - q - lap; best = i; } });
    const gaps = g.at.map((/** @type {number} */ q, /** @type {number} */ i) => (g.at[(i + 1) % g.at.length] - q + g.len) % g.len || g.len), least = Math.min(...gaps) * ms, by = off * ms, ok = Math.abs(by) <= Math.min(w.within || 130, least * 0.45), r = st.run;
    st.taps.push({ ms: Math.round(by), ok, id: ++st.count }); if (st.taps.length > 12) st.taps.shift(); const jump = r.last < 0 ? 1 : (best - r.last + g.at.length) % g.at.length || (g.at.length === 1 ? 1 : 0);
    r.n = ok && jump === 1 ? r.n + 1 : ok && jump ? Math.max(1, r.n + 1 - jump) : Math.max(0, r.n - 1); if (ok) r.last = best;
    if (least > 320) { st.raw.push(by); if (st.raw.length > 6) st.raw.shift(); const mean = st.raw.reduce((a, b) => a + b, 0) / st.raw.length; if (st.raw.length === 6 && mean > 70 && st.raw.every(x => Math.abs(x - mean) < 45)) { st.lag += mean; st.raw = []; } }
  }
  const knock = () => { try { if (M.start) M.start(); M.noteOn(0, TAP, 104); setTimeout(() => { try { M.noteOff(0, TAP); } catch (e) { /* no engine */ } }, 110); } catch (e) { /* no engine */ } };
  const press = (/** @type {number | null} */ at) => { knock(); tap(at == null ? place() : at); };

  // ---- what a step starts from, and its answer, for one that comes after it
  const set = (/** @type {any} */ x) => { if (!x) return; if (x.use) use(x.use, false); const v = st.v; if (!v) return; const was = JSON.stringify(v); st.v = JSON.parse(was); if (x.bpm) st.v.bpm = x.bpm; Object.assign(st.v.o, x.o || {}); if (own.read) own.read(st.v); for (const m of x.moves || []) own.ops[m.do](st.v, m, api); if (JSON.stringify(st.v) !== was) lay('THE STEP', false); };
  const moves = (/** @type {any} */ s, keep = false) => { for (const m of (s && s.moves) || []) if (m.do === 'use') use(m.id, keep); else change(m.do, m, 'THE ANSWER', keep); };
  const api = { rowsOf, lenOf, copy, step };

  A.lineRooms[NAME] = { now, at: place, taps: () => st.taps, flash: () => st.flash, targets, hands: () => want(), rowsOf, lenOf, kept: () => st.kept, seen: (/** @type {string} */ k) => st.seen.has(k),
    /** the line as you have made it, as an example of your own */
    made: () => { const v = now(), plan = own.plan(v), name = (v.name + ', mine').slice(0, 40), spell = (/** @type {any[]} */ l) => { const by = new Map(); for (const n of l) by.set(n.s, (by.get(n.s) || []).concat(n)); const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'], out = /** @type {string[]} */ ([]), words = /** @type {string[]} */ ([]), say = /** @type {Record<string, string>} */ ({}); let at = 0;
        for (const s of [...by.keys()].sort((a, b) => a - b)) { const q = by.get(s); if (s < at) continue; if (s > at) out.push('-@' + (s - at)); const next = [...by.keys()].filter(x => x > s).sort((a, b) => a - b)[0] ?? v.len, l0 = Math.max(1, Math.min(Math.round(q[0].l), next - s, v.len - s)), key = q.map((/** @type {any} */ n) => NAMES[n.n % 12] + (Math.floor(n.n / 12) - 1)); out.push((key.length > 1 ? '[' + key.join(',') + ']' : key[0]) + '@' + l0); if (q[0].w) { words.push(q[0].w); if (q[0].ph) say[q[0].w.replace(/-$/, '')] = q[0].ph; } at = s + l0; }
        if (at < v.len) out.push('-@' + (v.len - at)); return { text: out.join(' '), ...(words.length ? { words: words.join(' ') } : {}), ...(Object.keys(say).length ? { say } : {}) }; };
      return { id: NAME + '/mine/' + (v.id.split('/')[2] || 'line'), thing: { name, kind: NAME, bpm: v.bpm, parts: plan.parts.filter((/** @type {any} */ p) => p.notes.length && p.div !== 3).slice(0, 8).map((/** @type {any} */ p) => ({ name: String(p.name).toUpperCase().slice(0, 16), sound: p.sound, lang: p.lang, ...spell(p.notes.map((/** @type {any} */ n) => p.whole ? n : n)) })), marks: [] } }; } };

  const live = () => mine() && U.room.phase !== 'show';
  const score = (/** @type {any} */ c0) => { const c = c0[KEY]; if (!c) return undefined; const n = A.roomCount, v = now(); if (!v) return n(0, 1, '');
    if (c.tap) return n(st.run.n, c.tap.n, 'IN TIME');
    if (c.between) { const x = c.between, q = c.between.what === 'bpm' ? v.bpm : v.o[x.what] || 0, lo = x.lo, hi = x.hi, a = x.from || 0, z = x.to; return A.roomMeter(q + (x.unit ? ' ' + x.unit : '') + ', WANT ' + lo + ' TO ' + hi, (q - a) / (z - a), (lo - a) / (z - a), (hi - a) / (z - a), q >= lo && q <= hi); }
    if (c.both) { const got = c.both.values.filter((/** @type {any} */ x) => st.seen.has(c.both.what + ':' + x)).length; return n(got, c.both.values.length, c.both.word || 'HEARD'); }
    if (c.made) { const a = JSON.parse(st.first || 'null'); return n(a ? own.apart(a, v, api) : 0, c.made, c.made === 1 ? 'CHANGE' : 'CHANGES'); }
    if (c.is || c.use || c.kept) return null; return own.score(c, v, api); };
  const ready = () => { st.first = JSON.stringify(now()); st.seen = new Set(); look(); };
  A.roomKinds[NAME] = /** @type {any} */ ({
    replay: true,
    async open(/** @type {any} */ room) {
      if (A.playing()) C.exec('transport.stop'); await Promise.all([A.worldReady(), L.presetsReady('kits'), L.presetsReady('patches')]); const s = A.INIT.song(); s.tracks.forEach((/** @type {any} */ t) => { t.level = 80; }); A.setSong(JSON.stringify(s), null, { label: room.title });
      const lib = L.presets.kits || [], pad = (/** @type {string} */ kit, /** @type {string} */ name, /** @type {number} */ by, /** @type {number} */ level) => { const k = window.S88Library.named(lib, kit), p = k && (k.kit || []).find((/** @type {any} */ x) => String(x.name).toUpperCase() === name); return M.patch(Object.assign({ note: 60 }, A.clone(p || {}), { name, level, note: Math.max(0, Math.min(127, ((p && p.note) || 60) + by)) })); };
      dispatch([O.set(['tracks', 0, 'kit', 0], pad('World kit, model', 'FRAME DRUM', 0, 62)), O.set(['tracks', 0, 'kit', 1], pad('Room kit, model', 'ROOM KICK', 0, 82)), O.set(['tracks', 0, 'kit', 2], pad('Room kit, model', 'SIDE STICK', 0, 66)), O.set(['tracks', 0, 'kit', TAP], pad('World kit, model', 'WOODBLOCK', 5, 76))], 'YOUR HAND', false);
      Object.assign(st, { v: null, was: -1, kept: false, lag: 0 }); known.clear(); set((room.lesson.find((/** @type {any} */ s) => s.set && s.set.use) || { set: {} }).set); U.room.track = 1;
    },
    step() {
      const k = U.room.step, l = A.room().lesson; U.room.busy++;
      try { if (k !== st.was + 1 && k !== st.was || k === 0 || k === st.was + 1 && l[k - 1].moves && !done(l[k - 1]) && !(l[k].set && l[k].set.use)) { let from = k; while (from > 0 && !(l[from].set && l[from].set.use)) --from; for (let i = from; i < k; ++i) { set(l[i].set); if (!done(l[i])) moves(l[i]); } }
        if (k !== st.was || k === 0) set(l[k].set); } finally { U.room.busy--; }
      st.was = k; ready();
    },
    begin() { st.run = { n: 0, last: -1 }; st.taps = []; st.raw = []; st.kept = false; ready(); },
    loop() { go(); },
    met(/** @type {any} */ c0) { const c = c0[KEY]; if (!c) return undefined; const v = now(); if (!v) return false; if (c.kept) return st.kept; if (c.use) return v.id === c.use; if (c.is) return Object.entries(c.is).every(([k, x]) => (k === 'bpm' ? v.bpm : v.o[k]) === x); const s = score(c0); return !!s && s.ok; },
    score: (/** @type {any} */ c0) => c0[KEY] ? score(c0) : undefined,
    async act(/** @type {any} */ x) {
      if (!mine()) return false; go();
      if (x.do === 'taps') { const w = want() || { on: 'beats' }, end = Date.now() + Math.min(9000, Math.max(3500, st.v.len * msStep() * 1.1)); let last = /** @type {number | null} */ (null); await wait(200);
        while (Date.now() < end && mine()) { const at = place(), g = targets(w.on); if (at != null) { for (const q of g.at) if (last != null && at !== last && (last <= at ? q > last && q <= at : q > last || q <= at)) { st.flash = Date.now(); knock(); } last = at; } await wait(8); } return true; }
      if (x.do === 'moves') { const s = step(); for (const m of (s && s.moves) || []) { if (m.do === 'use') use(m.id); else change(m.do, m, 'SHOWN'); await wait(m.wait || 420); } await wait(Math.min(9000, Math.max(2500, st.v.len * msStep()))); return true; }
      return false;
    },
  });
  const done = (/** @type {any} */ s) => { const c = s.check; return !!c && !!c[KEY] && !c[KEY].tap && !c[KEY].kept && !c[KEY].made && !c[KEY].both && /** @type {any} */ (A.roomKinds[NAME]).met(c); };
  return { live, now, change, use, press, step, mine, keep: () => { st.kept = true; } };
};

/** what the lessons on writing use too */
A.lineHelp = { soft, voiceOf, lenOf, list };

// ======================================================================= the words
const VEL = { strong: 74, weak: 60 };
/** the syllable before k and after it, in time */
const near = (/** @type {any[]} */ cells, /** @type {number} */ k) => { const l = cells.map((c, i) => ({ s: c.s, i })).sort((a, b) => a.s - b.s), at = l.findIndex(x => x.i === k); return { before: at > 0 ? cells[l[at - 1].i] : null, after: at < l.length - 1 ? cells[l[at + 1].i] : null }; };
const fit = (/** @type {any} */ c, /** @type {number} */ len) => { let over = lenOf(c) - len; while (over > 0) { const n = c.notes[c.notes.length - 1]; if (n.l > over || c.notes.length === 1) { n.l = Math.max(1, n.l - over); return; } over -= n.l; c.notes.pop(); } c.notes[c.notes.length - 1].l -= over; };
/** a line whose syllables follow one another, each as long as its weight says */
const flow = (/** @type {any} */ v, /** @type {any} */ q) => { const l = q.cells.slice().sort((/** @type {any} */ a, /** @type {any} */ b) => a.s - b.s); let s = l[0].s; for (const c of l) { c.s = s; fit(c, c.weight * v.each); s += lenOf(c); } };
/** the notes of the C chord, as rungs: a yodel's jumps go from one to another */
const CHORD = [36, 40, 43, 48, 52, 55, 60, 64, 67, 72, 76, 79, 84, 88], rung = (/** @type {number} */ n, /** @type {number} */ by) => { let i = 0; CHORD.forEach((x, k) => { if (Math.abs(x - n) < Math.abs(CHORD[i] - n)) i = k; }); return CHORD[Math.max(0, Math.min(CHORD.length - 1, i + by))]; };
const V0 = (/** @type {any} */ v, /** @type {any} */ a) => v.voices[(a && a.t) || 0];
const wordOps = /** @type {Record<string, (v: any, a: any, api: any) => void>} */ ({
  slide(v, a) { const q = V0(v, a), l = q.cells, lo = Math.min(...l.map((/** @type {any} */ c) => c.s)), hi = Math.max(...l.map((/** @type {any} */ c) => c.s + lenOf(c))), by = Math.max(-lo, Math.min(v.len - hi, a.by)); for (const c of l) c.s += by; },
  move(v, a) { const l = V0(v, a).cells, c = l[a.k]; if (!c) return; const { before, after } = near(l, a.k), end = c.s + lenOf(c), s = Math.max(before ? before.s + 1 : 0, Math.min((after ? after.s : v.len) - 1, c.s + a.by)); if (s === c.s) return;
    c.s = s; if (a.whole || v.loose) fit(c, Math.max(1, Math.min(end - s + (a.whole ? a.by : 0), (after ? after.s : v.len) - s))); else fit(c, Math.max(1, end - s)); if (before && before.s + lenOf(before) > s) fit(before, s - before.s); },
  pitch(v, a) { const q = V0(v, a), c = q.cells[a.k], rows = rowsOf(q); if (!c) return; const to = (/** @type {any} */ n) => { const i = rows.indexOf(n.n), at = i < 0 ? rows.findIndex((/** @type {number} */ r) => r > n.n) : i; n.n = rows[Math.max(0, Math.min(rows.length - 1, at + a.by))]; }; if (a.j != null && c.notes[a.j]) to(c.notes[a.j]); else c.notes.forEach(to); if (!q.rows) { q.rows = rows; q.labels = []; } },
  long(v, a) { const l = V0(v, a).cells, c = l[a.k]; if (!c) return; const by = Math.max(1 - lenOf(c), a.by), order = l.slice().sort((/** @type {any} */ x, /** @type {any} */ y) => x.s - y.s), i = order.indexOf(c), was = order.map((/** @type {any} */ x) => x.s), n = lenOf(c) + by; let end = c.s + n;
    for (let k = i + 1; k < order.length; ++k) { if (by < 0) { order[k].s += by; end = 0; continue; } if (order[k].s >= end) break; order[k].s = end; end += lenOf(order[k]); } const last = order[order.length - 1]; if (last.s + (last === c ? n : lenOf(last)) > v.len) { order.forEach((/** @type {any} */ x, /** @type {number} */ k) => { x.s = was[k]; }); return; } fit(c, n); },
  notes(v, a) { const q = V0(v, a), c = q.cells[a.k], rows = rowsOf(q); if (!c) return; for (let k = 0; k < Math.abs(a.by); ++k) { if (a.by > 0) { if (c.notes.length > 7) return; let i = 0; c.notes.forEach((/** @type {any} */ n, /** @type {number} */ j) => { if (n.l > c.notes[i].l || n.l === c.notes[i].l && j > i) i = j; }); const n = c.notes[i]; if (n.l < 2) return; const l2 = Math.floor(n.l / 2); n.l -= l2; const at = rows.indexOf(n.n), way = c.notes.length % 2 ? 1 : -1, to = rows[at + way] == null ? rows[at - way] : rows[at + way]; c.notes.splice(i + 1, 0, { n: to == null ? n.n : to, l: l2 }); if (!q.rows) { q.rows = rows; q.labels = []; } }
    else if (c.notes.length > 1) { const x = c.notes.pop(); c.notes[c.notes.length - 1].l += x.l; } } },
  join(v, a) { const l = V0(v, a).cells; for (const c of a.k == null ? l : [l[a.k]]) { c.notes = [{ n: c.notes[0].n, l: lenOf(c) }]; } },
  flip(v, a) { const c = V0(v, a).cells[a.k]; if (!c || !c.reg) return; const up = c.reg === 'c'; c.reg = up ? 'h' : 'c'; const leap = v.o.leap || 2; for (const n of c.notes) n.n = rung(n.n, up ? leap : -leap); },
  /** every syllable on one height, or one length, or in one voice: what some steps start from */
  level(v, a) { const q = V0(v, a), rows = rowsOf(q), n = rows[Math.min(rows.length - 1, a.row)]; for (const c of q.cells) c.notes = [{ n, l: lenOf(c) }]; if (!q.rows) { q.rows = rows; q.labels = []; } },
  even(v, a) { const q = V0(v, a); for (const c of q.cells) c.weight = a.to; flow(v, q); },
  low(v, a) { V0(v, a).cells.forEach((/** @type {any} */ c, /** @type {number} */ k) => { if (c.reg === 'h') wordOps.flip(v, { ...a, k }, null); }); },
  say(v, a) { const c = V0(v, a).cells[a.k], w = String(a.word || '').replace(/[^\p{L}\p{M}' -]/gu, '').trim().split(/\s+/)[0].slice(0, 16); if (!c || !w || w === c.w) return; c.w = w; delete c.ph; },
  weigh(v, a) { const q = V0(v, a), c = q.cells[a.k]; if (!c || !c.weight) return; c.weight = a.to || c.weight % (v.most || 2) + 1; flow(v, q); },
  set(v, a) { if (a.what === 'bpm') v.bpm = a.value; else { const was = v.o[a.what]; v.o[a.what] = a.value; if (a.what === 'leap') for (const q of v.voices) for (const c of q.cells) if (c.reg === 'h') for (const n of c.notes) n.n = rung(n.n, a.value - (was || 2)); } },
});
/** which steps are tapped, by a word @param {any} v @param {string} on @returns {number[]} */
const placesOf = (v, on) => { const l = v.voices[0].cells; if (on === 'enter') { const b = v.voices[1].cells.map((/** @type {any} */ c) => [c.s, c.s + lenOf(c)]); return b.filter((/** @type {number[]} */ x, /** @type {number} */ i) => !i || x[0] > b[i - 1][1]).map((/** @type {number[]} */ x) => x[0] + (v.o.after || 0)); }
  return l.filter((/** @type {any} */ c) => on === 'strong' ? c.strong : on === 'heavy' ? c.weight > 1 : on === 'rhymes' ? c.rhyme : on === 'flips' ? c.reg === 'h' : true).map((/** @type {any} */ c) => c.s * (v.voices[0].grid === 3 ? 4 / 3 : 1)); };
/** the group behind a leader: each of them in their own way, by how far apart they are and how much they add to the tune */
const answer = (/** @type {any} */ v) => { const o = v.o, q = v.voices[1], apart = o.apart || 0, after = o.after || 0; return [0, 1, 2].map(who => { const l = /** @type {any[]} */ ([]); q.cells.forEach((/** @type {any} */ c, /** @type {number} */ k) => { let s = c.s + after; const late = apart ? Math.round(((who * 37 + k * 53) % 100) / 100 * apart * 1.0) : 0, rows = rowsOf(q);
  c.notes.forEach((/** @type {any} */ n, /** @type {number} */ j) => { const first = !j, at = rows.indexOf(n.n); if (s >= v.len) return; const turn = o.turns && n.l >= 4 && (k + who) % 2 === 0 && rows[at + 1] != null; const from = s * 100 + late, step = Math.floor(from / 100), off = from % 100; const put = (/** @type {number} */ d, /** @type {number} */ key, /** @type {number} */ len, /** @type {boolean} */ word) => { if (step + d < v.len) l.push({ s: step + d, o: off, n: key, l: Math.min(len, v.len - step - d), v: 58, w: word ? c.w : '-', ...(word && c.ph ? { ph: c.ph } : {}) }); };
    if (turn) { put(0, n.n, 2, first); put(2, rows[at + 1], 1, false); put(3, n.n, n.l - 3, false); } else put(0, n.n, n.l, first); s += n.l; }); }); return l; }); };
const KIND = (/** @type {any} */ q) => !!SINGERS[q.sound];
/** what plays, from the line @param {any} v */
function planOf(v) {
  const o = v.o, parts = /** @type {any[]} */ ([]), key = o.key || 0, sung = (/** @type {any} */ q, /** @type {any[]} */ cells, off = 0) => cells.slice().sort((a, b) => a.s - b.s).flatMap(c => { let s = c.s; return c.notes.map((/** @type {any} */ n, /** @type {number} */ j) => { const x = { s, n: n.n + key + off, l: n.l, v: KIND(q) ? c.strong || c.rhyme ? VEL.strong : VEL.weak : c.strong ? 100 : 84, ...(KIND(q) ? { w: j ? '-' : c.w, ...(!j && (c.ph || o.vowel && c.reg) ? { ph: o.vowel && c.reg ? c.ph.replace(/[A-Z]+\d$/, '') + o.vowel.split(' ')[c.reg === 'h' ? 1 : 0] + '1' : c.ph } : {}) } : {}), ...(o.lag ? { o: o.lag } : {}) }; s += n.l; return x; }); }).filter(n => n.s < v.len);
  v.voices.forEach((/** @type {any} */ q, /** @type {number} */ i) => {
    if (o.only != null && o.only !== '' && !String(o.only).split('').includes(String(i))) return;
    const base = { name: q.name, sound: q.sound, lang: q.lang, mode: KIND(q) ? 1 : 0, div: q.grid === 3 ? 3 : 1, patch: () => KIND(q) ? soft(q.sound, q.more) : soft(q.sound) };
    if (v.group && i === 1) { answer(v).forEach((notes, w) => parts.push({ ...base, name: q.name + ' ' + (w + 1), sound: ['Alto, sung', 'Cantor, sung', 'Low chant, sung'][w], notes: notes.map(n => ({ ...n, n: n.n + (w === 2 ? -12 : 0) })), level: 62, hall: 30, patch: () => soft(['Alto, sung', 'Cantor, sung', 'Low chant, sung'][w]) })); return; }
    if (q.cells.some((/** @type {any} */ c) => c.reg)) { // (chest and head: two singers of one voice, for the sound of each is its own)
      parts.push({ ...base, name: 'CHEST', notes: sung(q, q.cells.filter((/** @type {any} */ c) => c.reg !== 'h')) }, { ...base, name: 'HEAD', sound: 'Soprano, sung', notes: sung(q, q.cells.filter((/** @type {any} */ c) => c.reg === 'h')), level: 70, patch: () => soft('Soprano, sung', { breath: 70 }) }); return; }
    parts.push({ ...base, notes: sung(q, q.cells), ...(q.level ? { level: q.level } : {}) }); });
  if (o.under && v.pure) { const q = v.voices[v.voices.length - 1]; parts.push({ name: 'UNDERTONE', sound: q.sound, lang: q.lang, mode: 1, div: 1, level: 66, patch: () => soft(q.sound), notes: sung(q, q.cells, -12) }); }
  // (a drone's own harmonics are pure: the keys above it are tuned to them)
  return { parts, tuning: v.pure ? { name: 'HARMONICS', scale: [100, 204, 300, 386, 500, 551, 702, 841, 906, 969, 1100, 1200], root: v.voices[v.voices.length - 1].cells[0].notes[0].n + key, keyed: 0 } : null };
}
const wayOf = (/** @type {number} */ a, /** @type {number} */ b) => Math.sign(b - a), TONE = /** @type {Record<string, number>} */ ({ L: 0, M: 1, H: 2 });
const R = A.makeLineRoom('words', 'sung', {
  ops: wordOps, plan: planOf, places: placesOf,
  start(/** @type {any} */ v, /** @type {any} */ r) { const x = r.room || {}; if (v.voices[0].cells.some((/** @type {any} */ c) => c.weight)) { const c = v.voices[0].cells[0]; v.each = lenOf(c) / c.weight; v.most = Math.max(...v.voices[0].cells.map((/** @type {any} */ q) => q.weight)); } if (v.voices.some((/** @type {any} */ q) => q.cells.some((/** @type {any} */ c) => c.reg))) v.o.leap = 2; if (/tuva/.test(v.id)) v.pure = 1; if (v.voices[1] && /THE REST/.test(v.voices[1].name)) { v.group = 1; Object.assign(v.o, { after: 0, apart: 0 }); } Object.assign(v, x); },
  /** in how many places two lines differ */
  apart(/** @type {any} */ a, /** @type {any} */ b) { let d = 0; a.voices.forEach((/** @type {any} */ q, /** @type {number} */ i) => q.cells.forEach((/** @type {any} */ c, /** @type {number} */ k) => { const x = b.voices[i] && b.voices[i].cells[k]; if (!x || c.notes.length !== x.notes.length || c.notes.some((/** @type {any} */ n, /** @type {number} */ j) => n.n !== x.notes[j].n) || lenOf(c) !== lenOf(x) || c.s !== x.s && !(k && c.s - x.s === q.cells[k - 1].s - b.voices[i].cells[k - 1].s) || c.weight !== x.weight || c.w !== x.w) ++d; })); for (const k of Object.keys({ ...a.o, ...b.o })) if (a.o[k] !== b.o[k]) ++d; return d; },
  score(/** @type {any} */ c, /** @type {any} */ v) {
    const n = A.roomCount, q = v.voices[c.t || 0], l = q.cells, strong = l.filter((/** @type {any} */ x) => x.strong), on = (/** @type {any} */ x) => x.s % 4 === 0;
    if (c.onbeat) return n(strong.filter(on).length, strong.length, 'STRONG ON A BEAT');
    if (c.longest) { const most = Math.max(...l.map(lenOf)), a = l.filter((/** @type {any} */ x) => lenOf(x) === most), ok = a.length === 1 && a[0].strong && most >= c.longest && (c.not == null || l.indexOf(a[0]) !== c.not); const best = Math.max(0, ...strong.filter((/** @type {any} */ x) => c.not == null || l.indexOf(x) !== c.not).map(lenOf)), r = n(best, c.longest, 'STEPS LONG'); r.ok = !!ok; return r; }
    if (c.top) { const hi = Math.max(...l.flatMap((/** @type {any} */ x) => x.notes.map((/** @type {any} */ y) => y.n))), a = l.filter((/** @type {any} */ x) => x.notes.some((/** @type {any} */ y) => y.n === hi)); return n(a.length === 1 && a[0].strong ? 1 : 0, 1, 'STRONG WORD ON TOP'); }
    if (c.push) { const a = strong.filter((/** @type {any} */ x) => { const e = (4 - x.s % 4) % 4; return e > 0 && e <= 2 && lenOf(x) > e; }).length; const r = n(Math.min(a, c.push), c.push, 'EARLY'); return r; }
    if (c.notes) { const x = l[c.notes.k], have = x.notes.length; return n(Math.min(have, c.notes.n), c.notes.n, 'NOTES'); }
    if (c.plain) return n(l.filter((/** @type {any} */ x) => x.notes.length === 1).length, l.length, 'WITH ONE NOTE');
    if (c.tones) { const of = (/** @type {any} */ x) => { const rows = rowsOf(q); return Math.max(0, Math.min(2, rows.indexOf(x.notes[0].n))); }; return n(l.filter((/** @type {any} */ x) => of(x) === TONE[x.tone]).length, l.length, 'RIGHT'); }
    if (c.stands) { const rows = rowsOf(q); return n(c.stands.filter((/** @type {number[]} */ [k, r]) => l[k].notes[0].n === rows[r]).length, c.stands.length, 'RIGHT'); }
    if (c.ways) { let ok = 0; for (let k = 1; k < l.length; ++k) if (wayOf(TONE[l[k - 1].tone], TONE[l[k].tone]) === wayOf(l[k - 1].notes[0].n, l[k].notes[0].n)) ++ok; return n(ok, l.length - 1, 'WAYS RIGHT'); }
    if (c.weigh) { const w = list(c.weigh).map(Number); return n(l.filter((/** @type {any} */ x, /** @type {number} */ k) => x.weight === w[k]).length, l.length, 'RIGHT'); }
    if (c.flips) { const w = list(c.flips); return n(l.filter((/** @type {any} */ x, /** @type {number} */ k) => x.reg === w[k]).length, l.length, 'IN THE RIGHT VOICE'); }
    if (c.at) { const got = c.at.filter((/** @type {number[]} */ [k, s]) => l[k].s === s).length; return n(got, c.at.length, 'IN PLACE'); }
    if (c.off) { const a = l.filter((/** @type {any} */ x) => x.rhyme && x.s % 4 !== 0).length; return n(Math.min(a, c.off), c.off, 'OFF THE BEAT'); }
    if (c.rows) { const rows = rowsOf(q), got = new Set(l.map((/** @type {any} */ x) => rows.indexOf(x.notes[0].n))); return n(Math.min(got.size, c.rows), c.rows, 'HARMONICS USED'); }
    return undefined;
  },
});
const inLine = (/** @type {any} */ a) => { const v = R.now(); return !!(R.live() && v && v.voices[a.t || 0] && v.voices[a.t || 0].cells[a.k]); }, noOne = () => 'No such syllable here';
C.defs('studios', [
  { id: 'verse.tap', args: { at: 'num?' }, label: 'TAP', icon: 'hand', tip: 'Tap in time with the words. How early or late you were is measured', when: R.live, whyNot: () => 'Open a lesson on words first', gen: () => ({}), run: (c, a) => { R.press(a.at == null ? null : a.at); } },
  { id: 'verse.slide', args: { by: 'int' }, label: (c, a) => a.by < 0 ? 'THE LINE SOONER' : 'THE LINE LATER', icon: 'right', tip: 'Start the whole line sooner or later, in steps', when: R.live, whyNot: () => 'Open a lesson on words first', gen: () => ({ by: 1 }), run: (c, a) => { R.change('slide', a, 'THE LINE MOVED'); } },
  { id: 'verse.move', args: { k: 'int', by: 'int', t: 'int?' }, label: (c, a) => a.by < 0 ? 'SOONER' : 'LATER', icon: 'right', tip: 'Start one syllable sooner or later. The one before makes room', when: (c, a) => inLine(a), whyNot: noOne, gen: () => ({ k: 0, by: 1 }), run: (c, a) => { R.change('move', a, 'A SYLLABLE MOVED'); } },
  { id: 'verse.pitch', args: { k: 'int', by: 'int', j: 'int?', t: 'int?' }, label: (c, a) => a.by < 0 ? 'LOWER' : 'HIGHER', icon: 'up', tip: 'Sing a syllable, or one of its notes, higher or lower', when: (c, a) => inLine(a), whyNot: noOne, gen: () => ({ k: 0, by: 1 }), run: (c, a) => { R.change('pitch', a, 'A SYLLABLE HIGHER OR LOWER'); } },
  { id: 'verse.long', args: { k: 'int', by: 'int', t: 'int?' }, label: (c, a) => a.by < 0 ? 'SHORTER' : 'LONGER', icon: 'ruler', tip: 'Hold a syllable longer or shorter. The ones after it make room', when: (c, a) => inLine(a), whyNot: noOne, gen: () => ({ k: 0, by: 1 }), run: (c, a) => { R.change('long', a, 'A SYLLABLE LONGER OR SHORTER'); } },
  { id: 'verse.notes', args: { k: 'int', by: 'int', t: 'int?' }, label: (c, a) => a.by < 0 ? 'A NOTE FEWER' : 'A NOTE MORE', icon: 'plus', tip: 'Spread a syllable over more notes, or fewer. It stays as long as it was', when: (c, a) => inLine(a), whyNot: noOne, gen: () => ({ k: 0, by: 1 }), run: (c, a) => { R.change('notes', a, 'NOTES TO A SYLLABLE'); } },
  { id: 'verse.flip', args: { k: 'int', t: 'int?' }, label: 'THE OTHER VOICE', icon: 'flip', tip: 'Turn a syllable from the chest voice to the head voice, or back', when: (c, a) => inLine(a), whyNot: noOne, gen: () => ({ k: 0 }), run: (c, a) => { R.change('flip', a, 'THE OTHER VOICE'); } },
  { id: 'verse.weigh', args: { k: 'int', to: 'int?', t: 'int?' }, label: 'SHORT OR LONG', icon: 'ruler', tip: 'Make a syllable short or long. A long one lasts two short ones', when: (c, a) => inLine(a), whyNot: noOne, gen: () => ({ k: 0 }), run: (c, a) => { R.change('weigh', a, 'SHORT OR LONG'); } },
  { id: 'verse.say', args: { k: 'int', word: 'str', t: 'int?' }, label: 'ANOTHER WORD', icon: 'pencil', tip: 'Sing another syllable here, in English. End it with - when the word goes on', when: (c, a) => inLine(a), whyNot: noOne, gen: () => ({ k: 0, word: 'la' }), run: (c, a) => { R.change('say', a, 'ANOTHER WORD'); } },
  { id: 'verse.set', args: { what: 'str', value: 'any' }, label: 'HOW IT IS SUNG', noIcon: 'a choice', tip: 'Set how the line is sung: its tempo, its key, how far apart the singers are', when: R.live, whyNot: () => 'Open a lesson on words first', gen: () => ({ what: 'bpm', value: 90 }), run: (c, a) => { R.change('set', a, 'HOW IT IS SUNG'); } },
  { id: 'verse.use', args: { id: 'str' }, label: (c, a) => { const r = W.get(a.id); return r ? r.name.toUpperCase() : 'ANOTHER LINE'; }, noIcon: 'its name', tip: 'Change to this line', on: (c, a) => { const v = R.now(); return !!v && v.id === a.id; }, when: (c, a) => R.live() && !!W.get(a.id), whyNot: () => 'The shelf has no such line', gen: () => ({ id: (R.now() || {}).id }), run: (c, a) => { R.use(a.id); } },
  { id: 'verse.keep', args: {}, label: 'ADD TO MY SONG', icon: 'check', tip: 'Put the line, as you have made it, in the song you came from', when: () => R.mine() && !!R.now(), whyNot: () => 'Open a lesson on words first', gen: () => ({}), run: () => { R.keep(); } },
]);

// ---- an example of the shelf whose parts have words is sung with them, by the softer singers (os/app/theory.js lays its notes)
const plain = A.worldExampleOps, notesOf = (/** @type {any} */ tr) => JSON.stringify(tr.patterns[tr.cur || 0].notes);
A.worldExampleOps = (s, x) => {
  const got = plain(s, x), parts = /** @type {any[]} */ (x.parts || []); if (!got || !parts.some(p => p.words)) return got; let d = O.applyAll(s, got.ops); const ops = got.ops.slice();
  parts.forEach(p => { if (!p.words) return; const t = d.tracks.findIndex((tr, i) => tr.name === p.name && notesOf(tr) !== '[]' && (!s.tracks[i] || notesOf(tr) !== notesOf(s.tracks[i]))); if (t < 0) return; const tr = d.tracks[t], cur = tr.cur || 0, words = list(p.words), v = voiceOf(p), say = new Map(v.cells.map((/** @type {any} */ c) => [c.s, c])), patch = soft(p.sound), strong = new Set(v.cells.filter((/** @type {any} */ c) => c.strong).map((/** @type {any} */ c) => c.s));
    const more = [O.set(['tracks', t, 'patterns', cur, 'notes'], tr.patterns[cur].notes.map((n, i) => { const c = /** @type {any} */ (say.get(n.s)); return M.note(Object.assign({}, n, { v: strong.has(n.s) ? VEL.strong : VEL.weak, w: c ? c.w : words[i] ? '-' : '' }, c && c.ph ? { ph: c.ph } : {})); })), O.set(['tracks', t, 'mode'], 1), O.set(['tracks', t, 'lang'], p.lang || 'EN'), O.set(['tracks', t, 'sends'], [0, 0, 16]), ...(patch ? [O.set(['tracks', t, 'patch'], patch)] : [])];
    ops.push(...more); d = O.applyAll(d, more); });
  return Object.assign({}, got, { ops });
};
})();
