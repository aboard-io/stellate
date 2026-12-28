// STELLATE 88 app: THE RHYTHM LESSONS' SURFACE (docs/THEORY-PLAN.md; the words are ui/spl/libraries/beat.spl, the lessons
// ui/spl/studios/theory-rhythm). A cycle of the theory shelf goes round, and you do things to it: tap it in time and see how
// early or late you were, put hits in and take them out, hear one drum alone, move a drum behind the beat, turn the pattern
// round to start elsewhere, change to another cycle. Every check is of what you did. A step says what it starts from (`set`), so
// a lesson can be taken up at any step.
//   checks   tapped {n, on, pad}   put {row, at, only}   cycle ID   heard [rows]   late {row, lo, hi}   made N   turned K   kept
//   ON is what to tap: "beats", "parts" (where each part starts), "claps", "one", a drum's name, or a list of pulses from 1
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, Doc = window.S88Doc, L = window.S88L, W = window.S88World;
const step = () => /** @type {any} */ (A.roomStep()), mine = () => { const r = A.room(); return !!r && r.surface === 'rhythm' && !!U.room.id; };
const wait = (/** @type {number} */ ms) => A.roomWait(ms);
const TAPS = [6, 7]; // (the two last pads of the kit are your own hands: no rhythm here has so many drums)
/** what is going on: the cycle, its track, the hits of the drums not heard now, how the pattern has been turned, your taps */
const st = { id: '', t: 0, away: /** @type {Record<string, Note[]>} */ ({}), first: /** @type {string[]} */ ([]), turn: 0, was: -1, kept: false, lag: 0,
  run: /** @type {{ pad: number, on: any, n: number, last: number }[]} */ ([]), taps: /** @type {{ ms: number, ok: boolean, pad: number, id: number }[]} */ ([]), raw: /** @type {number[]} */ ([]), flash: [0, 0], count: 0 };
const thing = () => W.get(st.id), unit = () => { const r = thing(); return r && r.triple ? 4 / 3 : 1; }, size = () => { const r = thing(); return r ? r.step || 1 : 1; };
const pat = () => { const tr = M.song.tracks[st.t]; return tr ? tr.patterns[tr.cur || 0] : null; };
const rowOf = (/** @type {any} */ name) => { const r = thing(); return r ? W.rows(r).indexOf(String(name)) : -1; };
const total = () => { const r = thing(); return r ? W.steps(r) : 16; };
const write = (/** @type {Op[]} */ ops, /** @type {string} */ label, keep = true) => {
  if (ops.length) A.roomDispatch(ops, { label, history: keep });
};
const notes = (/** @type {Note[]} */ l) => { const tr = M.song.tracks[st.t]; return O.set(['tracks', st.t, 'patterns', tr.cur || 0, 'notes'], l.slice().sort((a, b) => a.s - b.s || a.n - b.n)); };
/** where the music is, in the pattern's own steps, or null @returns {number | null} */
const place = () => { if (!A.playing() || !M.heardSteps) return null; return (M.heardSteps() - st.lag / msStep() / unit()) / unit(); };
const msStep = () => 15000 / (M.song.bpm || 120); // (a sixteenth: the song's own step)

/** a cycle of the shelf put in the lesson's song, heard from its first beat @param {string} id */
function use(id) {
  const r = W.get(id); if (!r) throw new Error(S88L10n.t('ui-rhythm-room-the-shelf-has-no-id-error', { id: String(id) }));
  const on = going(); if (on) A.roomExec('transport.stop');
  st.id = id; st.away = {}; st.turn = 0; U.track = st.t;
  const got = A.worldRhythmOps(M.song, r); if (!got) return; write(got.ops, r.name, false); st.t = got.t; U.room.track = got.t;
  const lib = L.presets.kits || [], pad = (/** @type {string} */ kit, /** @type {string} */ name, /** @type {number} */ by) => { const k = window.S88Library.named(lib, kit), p = k && (k.kit || []).find((/** @type {any} */ x) => String(x.name).toUpperCase() === name); return M.patch(Object.assign({ note: 60 }, A.clone(p || {}), { name: 'YOU', note: Math.max(0, Math.min(127, ((p && p.note) || 60) + by)) })); };
  write([O.set(['tracks', st.t, 'kit', TAPS[0]], pad(S88L10n.t('ui-rhythm-room-world-kit-model-notice'), 'WOODBLOCK', 5)), O.set(['tracks', st.t, 'kit', TAPS[1]], pad(S88L10n.t('ui-rhythm-room-world-kit-model-notice'), 'WOODBLOCK', -3))], S88L10n.t('ui-rhythm-room-your-hands-label'), false);
  st.first = keys(); U.track = st.t; if (on) go();
}
const going = () => A.playing() || (!!A.chart && A.chart().state === 'PLAYING'); // (asked to play counts: the engine says so a moment later)
const go = () => { if (going()) return; if (!C.describe('transport.loop').on) C.exec('transport.loop', {}); C.exec('transport.play'); };
const keys = () => { const p = pat(); return (p ? p.notes : []).concat(...Object.values(st.away)).map((/** @type {Note} */ n) => n.n + ':' + n.s); };

/** hear these drums and no others: the rest are put aside, and come back as they were @param {string[] | null} rows @param {boolean} [keep] */
function hear(rows, keep = true) {
  const r = thing(), p = pat(); if (!r || !p) return; const names = W.rows(r), all = p.notes.concat(...Object.values(st.away)), on = rows ? rows.map(String) : names; st.away = {};
  const now = all.filter((/** @type {Note} */ n) => { const name = names[n.n]; if (name == null || on.includes(name)) return true; (st.away[name] = st.away[name] || []).push(n); return false; });
  names.forEach(n => { if (!on.includes(n) && !st.away[n]) st.away[n] = []; }); write([notes(now)], S88L10n.t('ui-rhythm-room-the-drums-heard-label'), keep);
}
const heardRows = () => { const r = thing(); return r ? W.rows(r).filter(n => !(n in st.away)) : []; };
/** a hit put in, or taken out @param {number} row @param {number} pulse @param {boolean} [on] */
function put(row, pulse, on, keep = true) {
  const p = pat(), r = thing(); if (!p || !r || row < 0) return; const s = pulse * size(), has = p.notes.some((/** @type {Note} */ n) => n.n === row && Math.floor(n.s / size()) === pulse), want = on == null ? !has : on; if (want === has) return;
  const late = p.notes.find((/** @type {Note} */ n) => n.n === row)?.o || 0, level = Math.max(1, Math.min(127, ((r.kit || [])[row] || {}).level || 96));
  write([notes(want ? p.notes.concat([M.note({ s, n: row, l: 1, v: level, ...(late ? { o: late } : {}) })]) : p.notes.filter((/** @type {Note} */ n) => !(n.n === row && Math.floor(n.s / size()) === pulse)))], want ? S88L10n.t('ui-rhythm-room-a-hit-in-label') : S88L10n.t('ui-rhythm-room-a-hit-out-label'), keep);
}
/** all of a drum's hits this much behind (or ahead of) the beat, in hundredths of a step @param {number} row @param {number} by */
const late = (row, by) => { const p = pat(); if (!p || row < 0) return; const l = p.notes.map((/** @type {Note} */ n) => n.n === row ? Object.assign({}, n, { o: Math.max(-50, Math.min(99, Math.round(by))) }) : n); write([notes(l)], S88L10n.t('ui-rhythm-room-behind-the-beat-label')); };
const lateOf = (/** @type {number} */ row) => { const p = pat(), n = p && p.notes.find((/** @type {Note} */ x) => x.n === row); return n ? n.o || 0 : 0; };
/** the pattern started so many pulses further on @param {number} by */
function turn(by) {
  const p = pat(), r = thing(); if (!p || !r) return; const len = total(), d = by * size(), go1 = (/** @type {Note} */ n) => Object.assign({}, n, { s: ((n.s - d) % len + len) % len }); st.turn = ((st.turn + by) % (r.pulses || 1) + (r.pulses || 1)) % (r.pulses || 1);
  for (const k of Object.keys(st.away)) st.away[k] = st.away[k].map(go1); write([notes(p.notes.map(go1))], S88L10n.t('ui-rhythm-room-turned-label'));
}

// ---- tapping: which place you meant is the nearest one, and how far off you were is said in thousandths of a second
/** what there is to tap, in steps along a stretch of the pattern @param {any} on @returns {{ at: number[], len: number }} */
function targets(on) {
  const r = thing(), z = size(), len = total(); if (!r) return { at: [0], len: 16 };
  if (Array.isArray(on)) return { at: on.map(k => (k - 1) * z), len };
  if (on === 'beats') return { at: Array.from({ length: r.pulses || 1 }, (_, i) => i * z), len };
  const m = W.marks(r); if (on === 'parts') return { at: m.map(x => x.step), len }; if (on === 'one') return { at: [r.ends ? len - z : 0], len };
  if (on === 'claps') return { at: m.filter(x => x.sign !== 'wave').map(x => x.step), len };
  const row = rowOf(on), p = pat(), l = p && p.padSteps && p.padSteps[row] || len, from = (p ? p.notes : []).concat(st.away[String(on)] || []);
  return { at: from.filter((/** @type {Note} */ n) => n.n === row).map((/** @type {Note} */ n) => n.s + (n.o || 0) / 100).sort((/** @type {number} */ a, /** @type {number} */ b) => a - b), len: l };
}
const want = () => { const s = step(), c = s && s.check; return c ? (c.all || [c]).filter((/** @type {any} */ x) => x.tapped).map((/** @type {any} */ x) => x.tapped) : []; };
/** a tap @param {number} pad @param {number | null} at where the music is, in steps */
function tap(pad, at) {
  st.flash[pad] = Date.now(); const s = step(); if (at == null) return;
  if (s && s.write) { const r = thing(), n = (r && r.pulses) || 1; put(rowOf(s.write), ((Math.round(at / size()) % n) + n) % n, true); }
  const goals = want(), w = goals.find((/** @type {any} */ x) => (x.pad || 0) === pad) || (goals.length ? null : { on: s && s.free || 'beats', n: 0, pad }); if (!w) return;
  const g = targets(w.on); if (!g.at.length) return; const ms = msStep() * unit(), here = ((at % g.len) + g.len) % g.len; let best = 0, off = 1e9;
  g.at.forEach((q, i) => { for (const lap of [-g.len, 0, g.len]) if (Math.abs(here - q - lap) < Math.abs(off)) { off = here - q - lap; best = i; } });
  const gaps = g.at.map((q, i) => (g.at[(i + 1) % g.at.length] - q + g.len) % g.len || g.len), least = Math.min(...gaps) * ms, by = off * ms, within = Math.min(w.within || 110, least * 0.45), ok = Math.abs(by) <= within;
  st.taps.push({ ms: Math.round(by), ok, pad, id: ++st.count }); if (st.taps.length > 12) st.taps.shift();
  let run = st.run.find(x => x.pad === pad); if (!run) st.run.push(run = { pad, on: w.on, n: 0, last: -1 });
  const jump = run.last < 0 ? 1 : (best - run.last + g.at.length) % g.at.length || (g.at.length === 1 ? 1 : 0);
  run.n = ok && jump === 1 ? run.n + 1 : ok && jump ? Math.max(1, run.n + 1 - jump) : Math.max(0, run.n - 1); if (ok) run.last = best;
  // (sound that comes late from a speaker without a wire makes every tap late by the same: six alike, and it is allowed for)
  if (least > 320) { st.raw.push(by); if (st.raw.length > 6) st.raw.shift(); const mean = st.raw.reduce((a, b) => a + b, 0) / st.raw.length; if (st.raw.length === 6 && mean > 70 && st.raw.every(x => Math.abs(x - mean) < 45)) { st.lag += mean; st.raw = []; } }
}
/** you tap: heard at once @param {number} pad @param {number | null} [at] */
const press = (pad, at) => { const k = pad ? 1 : 0; try { if (M.start) M.start(); M.noteOn(st.t, TAPS[k], 112); setTimeout(() => { try { M.noteOff(st.t, TAPS[k]); } catch (e) { /* no engine */ } }, 120); } catch (e) { /* no engine */ } tap(k, at == null ? place() : at); };

// ---- what a step starts from. Taken in order, each adds its own to what you made; opened at another, all before it are done first
/** @param {any} x */
function set(x) { if (!x) return; if (x.use) use(x.use); if (x.bpm) write([O.set(['bpm'], x.bpm)], S88L10n.t('ui-rhythm-room-tempo-label'), false); if (x.swing) write([O.set(['swing'], x.swing)], S88L10n.t('ui-rhythm-room-swing-label'), false);
  if (x.empty) { const l = x.empty.map(rowOf), p = pat(); if (p) write([notes(p.notes.filter((/** @type {Note} */ n) => !l.includes(n.n)))], S88L10n.t('ui-rhythm-room-empty-label'), false); }
  for (const [row, at] of Object.entries(x.put || {})) for (const k of /** @type {number[]} */ (at)) put(rowOf(row), k - 1, true, false);
  if (x.hear) hear(x.hear.length ? x.hear : null, false); }
/** a step's answer, for one that comes after it @param {any} c */
function done(c) {
  for (const q of (c && c.all) || (c ? [c] : [])) {
    if (Array.isArray(q.heard)) hear(q.heard, false);
    if (q.put) {
      if (q.put.only !== false) set({ empty: [q.put.row] });
      set({ put: { [q.put.row]: q.put.at } });
    }
    if (q.cycle && q.cycle !== st.id) use(q.cycle);
    if (q.turned != null) turn(q.turned - st.turn);
    if (q.late) late(rowOf(q.late.row), (q.late.lo + q.late.hi) / 2);
  }
}

A.rhythmRoom = {
  now: () => { const r = thing(), p = pat(); return { id: st.id, t: st.t, thing: r, hits: p ? p.notes.filter((/** @type {Note} */ n) => n.n < TAPS[0]) : [], rows: r ? W.rows(r) : [], heard: heardRows(), turn: st.turn, kept: st.kept }; },
  at: () => place(), taps: () => st.taps, flash: () => st.flash, lag: () => st.lag, targets, late: name => lateOf(rowOf(name)), hands: () => { const l = want(); return l.length ? l : step() && (step().write || step().free) ? [{ on: step().write || step().free, pad: 0 }] : []; },
  /** the rhythm as you have made it: its name on the shelf, and its hits */
  made: () => { const p = pat(); return { id: st.id, notes: (p ? p.notes : []).filter((/** @type {Note} */ n) => n.n < TAPS[0]).concat(...Object.values(st.away)).sort((/** @type {Note} */ a, /** @type {Note} */ b) => a.s - b.s), swing: M.song.swing || 50 }; },
};

const aRow = () => A.rhythmRoom.now().rows[0] || null; // (a drum there is, for what tries the commands)
const live = () => mine() && U.room.phase !== 'show';
C.defs('studios', [
  { id: 'beat.tap', args: { pad: 'int?', at: 'num?' }, label: (c, a) => a.pad ? S88L10n.t('command-beat-tap-label') : S88L10n.t('command-beat-tap-label-2'), icon: 'hand', copyKeys: 't', when: live, whyNot: () => S88L10n.t('command-beat-tap-why-1'), gen: () => ({ pad: 0 }), run: (c, a) => { press(a.pad || 0, a.at); } },
  { id: 'beat.put', args: { row: 'str', pulse: 'int', on: 'bool?' }, copyKeys: 'lt', icon: 'pencil', when: (c, a) => live() && rowOf(a.row) >= 0 && a.pulse >= 0 && a.pulse < ((thing() || {}).pulses || 0), whyNot: () => S88L10n.t('command-beat-put-why-1'), gen: () => aRow() && ({ row: aRow(), pulse: 0 }), run: (c, a) => { put(rowOf(a.row), a.pulse, a.on); } },
  { id: 'beat.row', args: { row: 'str', alone: 'bool?' }, label: (c, a) => String(a.row || S88L10n.t('command-beat-row-label')), noIcon: 'its name', copyKeys: 't', on: (c, a) => heardRows().includes(String(a.row)), when: (c, a) => live() && rowOf(a.row) >= 0, whyNot: () => S88L10n.t('command-beat-row-why-1'), gen: () => aRow() && ({ row: aRow() }), run: (c, a) => { const l = heardRows(), n = String(a.row); hear(a.alone ? [n] : l.includes(n) ? l.filter(x => x !== n) : l.concat(n)); } },
  { id: 'beat.late', args: { row: 'str', value: 'int' }, copyKeys: 'lt', noIcon: 'a bar', when: (c, a) => live() && rowOf(a.row) >= 0, whyNot: () => S88L10n.t('command-beat-late-why-1'), gen: () => aRow() && ({ row: aRow(), value: 20 }), run: (c, a) => { late(rowOf(a.row), a.value); } },
  { id: 'beat.turn', args: { by: 'int' }, label: (c, a) => a.by < 0 ? S88L10n.t('command-beat-turn-label') : S88L10n.t('command-beat-turn-label-2'), icon: 'right', copyKeys: 't', when: () => live(), whyNot: () => S88L10n.t('command-beat-turn-why-1'), gen: () => ({ by: 1 }), run: (c, a) => { turn(a.by); } },
  { id: 'beat.use', args: { id: 'str' }, label: (c, a) => { const r = W.get(a.id); return r ? r.name.toUpperCase() : S88L10n.t('command-beat-use-label'); }, noIcon: 'its name', copyKeys: 't', on: (c, a) => a.id === st.id, when: (c, a) => live() && !!W.get(a.id) && W.sort(/** @type {any} */ (W.get(a.id))) === 'rhythm', whyNot: () => S88L10n.t('command-beat-use-why-1'), gen: () => (st.id ? { id: st.id } : null), run: (c, a) => { use(a.id); } },
  { id: 'beat.keep', args: {}, copyKeys: 'lt', icon: 'check', when: () => mine() && !!st.id, whyNot: () => S88L10n.t('command-beat-keep-why-1'), gen: () => ({}), run: () => { st.kept = true; } },
]);

/** @param {any} c @returns {RoomScore | null | undefined} */
function scoreOf(c) {
  const n = A.roomCount;
  if (c.tapped) { const r = st.run.find(x => x.pad === (c.tapped.pad || 0)); return n(r ? r.n : 0, c.tapped.n, 'IN TIME'); }
  if (c.put) { const row = rowOf(c.put.row), p = pat(), on = new Set((p ? p.notes : []).filter((/** @type {Note} */ x) => x.n === row).map((/** @type {Note} */ x) => Math.floor(x.s / size()) + 1)), right = c.put.at.filter((/** @type {number} */ k) => on.has(k)).length, over = c.put.only === false ? 0 : on.size - right;
    const sc = n(right, c.put.at.length, 'IN PLACE'); if (over > 0) { sc.ok = false; sc.text += ', ' + over + ' TO TAKE OUT'; } return sc; }
  if (c.heard) { const h = heardRows(), r = A.rhythmRoom.now().rows, ok = r.filter((/** @type {string} */ x) => h.includes(x) === c.heard.includes(x)).length; return n(ok, r.length, 'DRUMS AS ASKED'); }
  if (c.late) { const v = lateOf(rowOf(c.late.row)), ms = (/** @type {number} */ q) => Math.round(q / 100 * msStep() * unit()); return A.roomMeter(ms(v) + ' MS LATE, WANT ' + ms(c.late.lo) + ' TO ' + ms(c.late.hi), v / 60, c.late.lo / 60, c.late.hi / 60, v >= c.late.lo && v <= c.late.hi); }
  if (c.made != null) { const now = new Set(keys()), was = new Set(st.first), d = [...now].filter(k => !was.has(k)).length + [...was].filter(k => !now.has(k)).length; return n(d, c.made, c.made === 1 ? 'CHANGE' : 'CHANGES'); }
  return undefined;
}
A.roomKinds.rhythm = /** @type {any} */ ({
  replay: true, // (each step can be set up by itself: a lesson left half way is taken up where it was)
  async open(/** @type {any} */ room) {
    if (A.playing()) A.roomExec('transport.stop'); await Promise.all([A.worldReady(), L.presetsReady('kits')]);
    A.setSong(JSON.stringify(A.INIT.song()), null, { label: room.title }); st.t = 0; st.was = -1; st.id = ''; st.kept = false; st.lag = 0; const first = (room.lesson.find((/** @type {any} */ s) => s.set && s.set.use) || { set: { use: room.cycle } }).set; use(first.use); U.room.track = st.t;
  },
  step() {
    const k = U.room.step, l = A.room().lesson; U.room.busy++;
    try { if (k !== st.was + 1 && k !== st.was || k === 0) { let from = k; while (from > 0 && !(l[from].set && l[from].set.use)) --from; for (let i = from; i < k; ++i) { set(l[i].set); done(l[i].check); } }
      if (k !== st.was || k === 0) set(l[k].set); } finally { U.room.busy--; }
    st.was = k; U.room.track = st.t; st.first = keys();
  },
  begin() { st.run = []; st.taps = []; st.raw = []; st.kept = false; },
  keep() {
    const back = A.roomKeep(st);
    return () => { back(); U.room.track = st.t; };
  },
  loop() { go(); },
  met(/** @type {any} */ c) { if (c.cycle) return st.id === c.cycle; if (c.turned != null) return st.turn === c.turned; if (c.kept) return st.kept; const s = scoreOf(c); return s ? s.ok : undefined; },
  score(/** @type {any} */ c) { if (c.cycle || c.turned != null || c.kept) return null; return scoreOf(c); },
  async act(/** @type {any} */ x) {
    if (!mine()) return false; go();
    if (x.do === 'taps') { // (the pads work by themselves, in time, long enough to be followed)
      const l = want(), last = new Map(), end = Date.now() + Math.min(9000, Math.max(3500, total() * msStep() * unit() * 1.1)); await wait(200);
      while (Date.now() < end && mine()) { const at = place(); if (at != null) for (const w of l) { const g = targets(w.on), here = ((at % g.len) + g.len) % g.len, p = w.pad || 0, was = last.get(p); if (was != null && here !== was) for (const q of g.at) if (was <= here ? q > was && q <= here : q > was || q <= here) { st.flash[p] = Date.now(); try { M.noteOn(st.t, TAPS[p], 112); setTimeout(() => M.noteOff(st.t, TAPS[p]), 90); } catch (e) { /* no engine */ } } last.set(p, here); } await wait(8); }
      return true; }
    if (x.do === 'puts') { for (const k of x.at || []) { put(rowOf(x.row), k - 1, true); await wait(320); } return true; }
    if (x.do === 'answer') {
      const c = step()?.check;
      if (c) done(c);
      await wait(Math.min(8000, Math.max(3000, total() * msStep() * unit())));
      return true;
    }
    if (x.do === 'lates') { for (let v = lateOf(rowOf(x.row)); v < x.value; v += 5) { late(rowOf(x.row), v); await wait(150); } late(rowOf(x.row), x.value); await wait(2500); return true; }
    return false;
  },
});
})();
