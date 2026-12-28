(() => {
'use strict';
// STELLATE 88: THE DRUM AND BASS ROOM (the room surface "dnb"; its lesson ui/spl/studios/drum-and-bass.spl, its
// instruments ui/spl/racks/dnb-rig.spl).
// A BREAK, cut into its hits: each SLICE is one moment of the break (a kick and the hat over it, a ghost snare...), made
// a pad of the drum track (its sounds layered on the pad, the pads one choke group, so a slice cuts the one before as
// a sampler's slices do). No recorded break ships with the machine, so the break is the drum machine's own: the slices
// played in their first order. You put the slices back on a grid in another order (ROLLING, two bars, and HALF-TIME,
// one), pitch the whole break up, and under it write a SUB (a sine), a REESE (two detuned saws through the ladder, a
// rack whose knobs the room shows big) and a STAB, each on a small roll in the key. THE SWITCH is eight blocks of two
// bars, each ROLL or HALF, made into one long pattern. No drawing here.
//
// Track 0's patterns: 0 THE BREAK, 1 ROLLING, 2 HALF-TIME, 3 THE SWITCH (its name keeps the blocks: "SWITCH RRRRHHRR",
// so an undo puts the plan back with the notes). A step says what it shows with `view`: "break", "grid", "half", "sub",
// "reese", "stab", "switch". Its checks are {dnb: WHAT, ...}; its SHOW actions {do: "slices" | "chop" | "pitch" |
// "notes" | "plan"}; `set: ["bar2"]` on a step copies bar one of ROLLING into a second bar as the step starts.
const A = window.S88App, C = window.S88C, U = window.S88State.U, M = window.S88, Doc = window.S88Doc, O = window.S88Ops, L = window.S88L;
const P_BREAK = 0, P_ROLL = 1, P_HALF = 2, P_SWITCH = 3, BLOCKS = 8, PEAKS = 640;
const VIEW_TRACK = /** @type {Record<string, number>} */ ({ sub: 1, reese: 2, stab: 3 });
/** @typedef {{ name: string, label: string, kind: string, at: number, sounds: [string, number][] }} Slice */
const D = { heard: /** @type {Set<number>} */ (new Set()), sel: 0, peaks: new Float32Array(0), tried: 0, drag: /** @type {{ s: number, n: number, to: number } | null} */ (null), reese: -1 };
const wait = (/** @type {number} */ ms) => A.roomWait(ms);
/** a demonstration's result heard twice round (two bars) before it is put back */
const listen = () => wait(Math.round(2 * 4 * 60000 / (M.song.bpm || 172)));
const spec = () => /** @type {any} */ (A.room && A.room());
const mine = () => { const s = spec(); return !!s && s.surface === 'dnb'; };
const step = () => /** @type {any} */ (A.roomStep && A.roomStep());
/** @returns {Slice[]} */
const slices = () => (mine() && spec().slices) || [];
const view = () => { const st = step(); return String((st && st.view) || 'break'); };
const going = () => A.playing() || (!!A.chart && A.chart().state === 'PLAYING');
const pat = (/** @type {number} */ p, t = 0) => { const tr = M.song.tracks[t]; return tr ? tr.patterns[p] || null : null; };
/** the pattern the grid shows: HALF-TIME's on its step, else ROLLING */
const gridPat = () => view() === 'half' ? P_HALF : P_ROLL;
/** the slice on a cell of a pattern (-1: none): the first hit there @param {number} p @param {number} s */
const cell = (p, s) => { const q = pat(p); const n = q ? q.notes.find((/** @type {Note} */ x) => x.s === s) : null; return n ? n.n : -1; };
const kindOf = (/** @type {number} */ k) => (slices()[k] || { kind: '' }).kind;
/** the break's pitch, in semitones: the first pad's first sound */
const pitch = () => { const kit = M.song.tracks[0] && M.song.tracks[0].kit; return kit && kit[0] && kit[0].ops[0] ? kit[0].ops[0].coarse | 0 : 0; };
/** the blocks of THE SWITCH, from its name: R rolls, H is half-time */
const plan = () => { const q = pat(P_SWITCH), m = q ? /([RH]{8})$/.exec(q.name) : null; return (m ? m[1] : 'RRRRRRRR').split(''); };
/** where the snares of ROLLING fall, over two bars */
const snareCells = () => { const q = pat(P_ROLL), len = q ? q.len || 16 : 16, out = []; for (let s = 0; s < 32; ++s) if (kindOf(cell(P_ROLL, s % len)) === 'snare') out.push(s); return out; };

// ---- the kit and the patterns, as the room opens
/** a pad made of a slice's sounds, taken from the ROOM kit's pads by their samples' names @param {Patch[]} kit @param {Slice} sl */
const padOf = (kit, sl) => {
  const by = (/** @type {string} */ name) => kit.find(p => p.ops && p.ops[0] && p.ops[0].sample === name) || kit[0];
  const pad = /** @type {any} */ (A.clone(by(sl.sounds[0][0])));
  pad.name = String(sl.label).slice(0, 10); pad.algo = M.ALGO_LAYER; pad.choke = 1;
  pad.ops = pad.ops.map((/** @type {any} */ op, /** @type {number} */ i) => { const snd = sl.sounds[i]; if (!snd) return Object.assign({}, op, { type: 'OFF' });
    return Object.assign(A.clone(by(snd[0]).ops[0]), { level: Math.max(0, Math.min(100, +snd[1])) }); });
  return pad;
};
/** the break, played back from its sounds, as peaks to draw (a hit's sound runs until the next slice cuts it) */
const breakPeaks = async () => {
  const heard = new Map();
  for (const x of slices()) for (const [name] of x.sounds) {
    const smp = (M.samples || []).find((/** @type {any} */ q) => q && (q.group === name || q.name === name));
    if (smp && !heard.has(name)) heard.set(name, { rate: smp.rate, data: await M.sampleData(smp) });
  }
  const sl = slices(), bpm = M.song.bpm || 172, stepSecs = 15 / bpm, rate = 32000, n = Math.round(16 * stepSecs * rate), mix = new Float32Array(n);
  sl.forEach((x, k) => {
    const t0 = Math.round(x.at * stepSecs * rate), next = sl[k + 1] ? Math.round(sl[k + 1].at * stepSecs * rate) : n;
    for (const [name, level] of x.sounds) {
      const smp = heard.get(name); if (!smp || !smp.data) continue;
      const g = level / 100, step1 = (smp.rate || rate) / rate;
      for (let i = t0, j = 0; i < next && i < n; ++i, j += step1) { const v = smp.data[Math.floor(j)]; if (v === undefined) break; mix[i] += v * g; }
    }
  });
  const out = new Float32Array(PEAKS), per = n / PEAKS;
  for (let c = 0; c < PEAKS; ++c) { let m = 0; for (let i = Math.floor(c * per); i < Math.min(n, Math.floor((c + 1) * per)); i += 2) m = Math.max(m, Math.abs(mix[i])); out[c] = m; }
  let top = 0; out.forEach(v => { top = Math.max(top, v); });
  return top > 0 ? out.map(v => Math.min(1, v / top)) : out;
};

/** the peaks, made again while they are silent: the library streams in behind, and may not be there as the room opens */
const peaks = () => {
  if (!D.peaks.some(v => v > 0) && Date.now() - D.tried > 1000) { D.tried = Date.now(); breakPeaks().then(p => { D.peaks = p; }, () => { /* not yet */ }); }
  return D.peaks;
};

// ---- the acts: one dispatch each, as a person's edit
/** @param {Op[]} ops @param {string} label */
const edit = (ops, label) => {
  if (ops.length) A.roomDispatch(ops, { label });
};
/** a cell of a pattern holds slice K (-1: nothing) @param {number} p @param {number} s @param {number} k */
const setCell = (p, s, k) => {
  const q = pat(p); if (!q) return;
  const notes = q.notes.filter((/** @type {Note} */ x) => x.s !== s).map((/** @type {Note} */ x) => Object.assign({}, x));
  if (k >= 0) notes.push(M.note({ s, n: k, l: 1, v: 110 }));
  notes.sort((a, b) => a.s - b.s);
  edit([O.set(['tracks', 0, 'patterns', p, 'notes'], notes)], k >= 0 ? S88L10n.t('ui-dnb-a-slice-label') : S88L10n.t('ui-dnb-a-slice-out-label'));
  if (p === P_ROLL || p === P_HALF) compile();
};
/** the break up or down, every slice's sounds @param {number} v semitones */
const setPitch = v => {
  const kit = M.song.tracks[0].kit || [], to = Math.max(-12, Math.min(12, Math.round(v))), ops = [];
  kit.forEach((pad, i) => pad.ops.forEach((op, k) => { if (op.type === 'SAMPLE' && (op.coarse | 0) !== to) ops.push(O.set(['tracks', 0, 'kit', i, 'ops', k, 'coarse'], to)); }));
  edit(ops, S88L10n.t('ui-dnb-pitch-label'));
};
/** a note on a part's roll, or out if one is there @param {number} t @param {number} s @param {number} n @param {number} l */
const toggleNote = (t, s, n, l) => {
  const tr = M.song.tracks[t], p = tr ? tr.cur | 0 : 0, q = pat(p, t); if (!q) return;
  const at = q.notes.findIndex((/** @type {Note} */ x) => x.n === n && x.s <= s && s < x.s + (x.l || 1));
  const notes = q.notes.map((/** @type {Note} */ x) => Object.assign({}, x));
  if (at >= 0) notes.splice(at, 1);
  else { notes.push(M.note({ s, n, l: Math.max(1, Math.min((q.len || 32) - s, l)), v: 104 })); if (!going()) hearNote(t, n); }
  notes.sort((a, b) => a.s - b.s || a.n - b.n);
  edit([O.set(['tracks', t, 'patterns', p, 'notes'], notes)], at >= 0 ? S88L10n.t('ui-dnb-a-note-out-label') : S88L10n.t('ui-dnb-a-note-label'));
};
/** THE SWITCH made from its blocks: ROLLING (two bars) for an R, HALF-TIME twice for an H @param {string[]} [blocks] */
const compile = blocks => {
  const b = blocks || plan(), roll = pat(P_ROLL), half = pat(P_HALF), sw = pat(P_SWITCH); if (!roll || !half || !sw) return;
  /** @type {Note[]} */ const notes = [];
  /** @param {any} q @param {number} at */
  const lay = (q, at) => { const len = q.len || 16; for (let r = 0; r < 32; r += len) for (const x of q.notes) if (x.s < len && r + x.s < 32) notes.push(M.note(Object.assign({}, x, { s: at + r + x.s }))); };
  b.forEach((c, i) => lay(c === 'H' ? half : roll, i * 32));
  const name = 'SWITCH ' + b.join('');
  if (sw.name === name && sw.len === BLOCKS * 32 && JSON.stringify(sw.notes) === JSON.stringify(notes)) return;
  edit([O.set(['tracks', 0, 'patterns', P_SWITCH, 'notes'], notes), O.set(['tracks', 0, 'patterns', P_SWITCH, 'name'], name), O.set(['tracks', 0, 'patterns', P_SWITCH, 'len'], BLOCKS * 32)], S88L10n.t('ui-dnb-the-switch-label'));
};
/** a slice heard, alone @param {number} k */
const hear = k => { try { if (M.start) M.start(); M.noteOn(0, k, 110); setTimeout(() => { try { M.noteOff(0, k); } catch (e) { /* no engine */ } }, 300); } catch (e) { /* no engine */ } };
const hearNote = (/** @type {number} */ t, /** @type {number} */ n) => { try { if (M.start) M.start(); M.noteOn(t, n, 100); setTimeout(() => { try { M.noteOff(t, n); } catch (e) { /* no engine */ } }, 260); } catch (e) { /* no engine */ } };
/** bar one of ROLLING copied into a second bar (the step that asks for a variation starts from it) */
const barTwo = () => {
  const q = pat(P_ROLL); if (!q || (q.len || 16) >= 32) return;
  const notes = q.notes.filter((/** @type {Note} */ x) => x.s < 16).flatMap((/** @type {Note} */ x) => [Object.assign({}, x), Object.assign({}, x, { s: x.s + 16 })]);
  edit([O.set(['tracks', 0, 'patterns', P_ROLL, 'len'], 32), O.set(['tracks', 0, 'patterns', P_ROLL, 'notes'], notes)], S88L10n.t('ui-dnb-bar-two-label'));
};
/** what a step plays on the break's track: the break as it was, ROLLING, HALF-TIME or THE SWITCH */
const playsNow = () => { const v = view(); return v === 'break' ? P_BREAK : v === 'half' ? P_HALF : v === 'switch' ? P_SWITCH : P_ROLL; };
const cue = () => {
  const p = playsNow(), tr = M.song.tracks[0]; if (!tr) return;
  if (!A.playing()) {
    const options = { label: S88L10n.t('ui-dnb-the-pattern-label'), history: false };
    if ((tr.cur | 0) !== p) A.roomDispatch([O.set(['tracks', 0, 'cur'], p)], options);
  }
  else if ((M.status && M.status.cur ? M.status.cur[0] : tr.cur) !== p) A.roomExec('pattern.queue', { t: 0, value: p });
};
const busy = (/** @type {() => void} */ f) => { U.room.busy++; try { f(); } finally { U.room.busy--; } };

// ---- the checks, and how far each has got
/** @param {any} c @returns {RoomScore | null} */
const scoreOf = c => {
  const count = A.roomCount;
  switch (c.dnb) {
    case 'heard': return count(D.heard.size, c.n, 'SLICES HEARD');
    case 'cells': { const at = /** @type {number[]} */ (c.at); return count(at.filter(s => kindOf(cell(c.pat | 0, s)) === c.kind).length, at.length, c.kind === 'kick' ? 'KICKS' : c.kind === 'snare' ? 'SNARES' : 'CELLS'); }
    case 'some': { let n = 0; for (let s = c.from | 0; s < (c.to | 0); ++s) if (c.kinds.includes(kindOf(cell(c.pat | 0, s)))) n++; return count(n, c.n, 'GHOSTS AND HATS'); }
    case 'differs': { const q = pat(P_ROLL); if (!q || (q.len || 16) < 32) return count(0, c.n, 'CELLS CHANGED'); let n = 0; for (let s = 0; s < 16; ++s) if (cell(P_ROLL, s) !== cell(P_ROLL, s + 16)) n++; return count(n, c.n, 'CELLS CHANGED'); }
    case 'fill': { let full = 0, hits = 0; for (let s = 28; s < 32; ++s) { const k = cell(P_ROLL, s); if (k >= 0) full++; if (['snare', 'ghost'].includes(kindOf(k))) hits++; }
      return full < 4 ? count(full, 4, 'CELLS FILLED') : count(hits, 2, 'SNARES OR GHOSTS'); }
    case 'pitch': { const v = pitch(), t = (/** @type {number} */ x) => (x + 12) / 24;
      return A.roomMeter('PITCH ' + (v > 0 ? '+' : '') + v + ' · WANT +' + c.lo + ' TO +' + c.hi, t(v), t(c.lo), t(c.hi), v >= c.lo && v <= c.hi); }
    case 'long': { const q = pat(M.song.tracks[c.t].cur | 0, c.t), best = q ? Math.max(0, ...q.notes.filter((/** @type {Note} */ x) => x.s === (c.at | 0) && x.n < c.below).map((/** @type {Note} */ x) => x.l || 1)) : 0;
      return count(best, c.len, 'STEPS LONG'); }
    case 'notes': { const q = pat(M.song.tracks[c.t].cur | 0, c.t); return count(q ? q.notes.length : 0, c.n, 'NOTES'); }
    case 'clear': { const q = pat(M.song.tracks[c.t].cur | 0, c.t), sn = snareCells(), ns = q ? q.notes : [];
      const ok = ns.filter((/** @type {Note} */ x) => !sn.some(s => x.s <= s && s < x.s + (x.l || 1))).length; return count(ok, Math.max(1, ns.length), 'NOTES CLEAR OF THE SNARE'); }
    case 'chord': { const q = pat(M.song.tracks[c.t].cur | 0, c.t), at = new Map(); for (const x of q ? q.notes : []) if (x.n >= (c.above | 0)) at.set(x.s, (at.get(x.s) || 0) + 1);
      return count(Math.max(0, ...at.values()), c.n, 'NOTES IN THE CHORD'); }
    case 'half': { const rules = [kindOf(cell(P_HALF, 0)) === 'kick', kindOf(cell(P_HALF, 8)) === 'snare' && kindOf(cell(P_HALF, 4)) !== 'snare' && kindOf(cell(P_HALF, 12)) !== 'snare'];
      return count(rules.filter(Boolean).length, rules.length, 'HITS IN PLACE'); } // (a snare on 5 or 13 too is not half-time: the hint says so)
    case 'switch': { const b = plan(), rules = [b.slice(0, 4).every(x => x === 'R'), b[4] === 'H', b[5] === 'H', b[BLOCKS - 1] === 'R'];
      return count(rules.filter(Boolean).length, rules.length, 'PARTS OF THE PLAN'); }
  }
  return null;
};
/** what to do next, in a line, where a count alone does not say it */
A.roomDnbHint = () => {
  const st = step(), c = st && st.check; if (!c || !c.dnb) return '';
  if (c.dnb === 'half') { if (kindOf(cell(P_HALF, 0)) !== 'kick') return S88L10n.t('ui-dnb-a-kick-on-cell-1-reason'); if (kindOf(cell(P_HALF, 8)) !== 'snare') return S88L10n.t('ui-dnb-a-snare-on-cell-9-reason'); if (kindOf(cell(P_HALF, 4)) === 'snare' || kindOf(cell(P_HALF, 12)) === 'snare') return S88L10n.t('ui-dnb-no-snare-on-5-or-13-reason'); }
  if (c.dnb === 'switch') { const b = plan(); if (!b.slice(0, 4).every(x => x === 'R')) return S88L10n.t('ui-dnb-the-first-four-blocks-roll-reason'); if (b[4] !== 'H' || b[5] !== 'H') return S88L10n.t('ui-dnb-make-blocks-5-and-6-half-reason'); if (b[BLOCKS - 1] !== 'R') return S88L10n.t('ui-dnb-the-last-block-rolls-reason'); }
  return '';
};

// ---- what the screens read
A.dnb = {
  slices, sel: () => D.sel, view, gridPat, cell, kindOf, pitch, plan, snareCells, peaks,
  /** a roll's part: its track and the notes its rows play, low to high */
  roll: () => { const v = view(), t = VIEW_TRACK[v]; if (t == null) return null; const s = spec(); const tr = M.song.tracks[t];
    return { t, rows: /** @type {number[]} */ ((t === 3 ? s.stabrows : t === 2 && s.reeserows || s.bassrows) || []), name: tr ? tr.name : '', q: pat(tr ? tr.cur | 0 : 0, t) }; },
  /** a drag on a roll, drawn while it lasts */
  drag: () => D.drag,
  dragTo: (/** @type {{ s: number, n: number, to: number } | null} */ d) => { D.drag = d; },
  pattern: (/** @type {number} */ p) => pat(p),
};

// ---- the commands (a touch each: the room counts them as yours)
const live = () => mine() && U.room.phase !== 'show' && !U.room.busy;
C.defs('studios', [
  { id: 'dnb.slice', args: { k: 'int' }, label: (c, a) => (slices()[a.k] || { label: S88L10n.t('ui-dnb-a-slice-label') }).label.toUpperCase(), icon: 'speaker', copyKeys: 't',
    when: (c, a) => mine() && !!slices()[a.k], whyNot: () => S88L10n.t('command-dnb-slice-why-1'), gen: () => ({ k: 0 }),
    run: (c, a) => { D.sel = a.k | 0; if (U.room.phase === 'do' && !U.room.busy) D.heard.add(D.sel); hear(D.sel); } },
  { id: 'dnb.put', args: { s: 'int' }, label: (c, a) => S88L10n.t('command-dnb-put-label', { value: String(((a.s | 0) + 1)) }), icon: 'noteHit', copyKeys: 't',
    when: (c, a) => live() && a.s >= 0 && a.s < ((pat(gridPat()) || { len: 16 }).len || 16), whyNot: () => S88L10n.t('command-dnb-put-why-1'), gen: () => ({ s: 0 }),
    run: (c, a) => { const p = gridPat(), was = cell(p, a.s | 0); setCell(p, a.s | 0, was === D.sel ? -1 : D.sel); if (was !== D.sel && !going()) hear(D.sel); } },
  { id: 'dnb.pitch', args: { value: 'num' }, copyKeys: 'lt', noIcon: 'a bar',
    when: () => live(), whyNot: () => S88L10n.t('command-dnb-pitch-why-1'), gen: (c, r) => ({ value: Math.round(r() * 8) }),
    run: (c, a) => { setPitch(+a.value); } },
  { id: 'dnb.note', args: { s: 'int', n: 'int', l: 'int?' }, copyKeys: 'lt', icon: 'noteHit',
    when: (c, a) => live() && !!A.dnb.roll() && a.s >= 0 && a.s < 32, whyNot: () => S88L10n.t('command-dnb-note-why-1'), gen: () => ({ s: 0, n: 29, l: 8 }),
    run: (c, a) => { const r = A.dnb.roll(); if (r) toggleNote(r.t, a.s | 0, a.n | 0, a.l == null ? 2 : a.l | 0); } },
  { id: 'dnb.block', args: { i: 'int' }, label: (c, a) => plan()[a.i] === 'H' ? S88L10n.t('command-dnb-block-label') : S88L10n.t('command-dnb-block-label-2'), icon: 'pSong', copyKeys: 't',
    when: (c, a) => live() && view() === 'switch' && a.i >= 0 && a.i < BLOCKS, whyNot: () => S88L10n.t('command-dnb-block-why-1'), gen: () => ({ i: 4 }),
    run: (c, a) => { const b = plan(); b[a.i | 0] = b[a.i | 0] === 'H' ? 'R' : 'H'; compile(b); } },
]);

// ---- the room surface
A.roomKinds.dnb = {
  async open(room) {
    if (A.playing()) C.exec('transport.stop');
    const setup = room.setup ? await L.fetchText('spl/' + room.setup + '.spl') : '';
    await C.exec('song.init', {}, { confirmed: true });
    if (setup) { const r = await A.splRun(setup); if (!r.ok) throw Error(S88L10n.t('ui-dnb-setup-line-line-error-error', { setup: String(room.setup), line: String(r.line), error: String(r.error) })); }
    if (room.tempo) C.exec('song.bpm', { value: room.tempo });
    const kit = M.song.tracks[0].kit || [], sl = /** @type {Slice[]} */ (room.slices || []);
    const pads = sl.map(x => padOf(kit, x)).concat(kit.slice(sl.length)).slice(0, 8);
    const brk = Object.assign(M.newPattern('THE BREAK', 16), { notes: sl.map((x, k) => M.note({ s: x.at, n: k, l: 1, v: 110 })) });
    const pats = [brk, M.newPattern('ROLLING', 16), M.newPattern('HALF-TIME', 16), M.newPattern('SWITCH RRRRRRRR', BLOCKS * 32)];
    edit([O.set(['tracks', 0, 'kit'], pads), O.set(['tracks', 0, 'patterns'], pats), O.set(['tracks', 0, 'cur'], P_BREAK)], S88L10n.t('ui-dnb-the-break-label'));
    D.reese = (M.song.micro || []).length - 1; D.sel = 0; D.heard = new Set();
    D.peaks = new Float32Array(PEAKS); D.tried = 0; peaks();
    U.room.track = 0;
  },
  step() {
    const st = step(); D.drag = null;
    busy(() => { for (const x of (st && st.set) || []) if (x === 'bar2') barTwo(); if (view() === 'switch') compile(); cue(); });
    if (D.reese >= 0) U.room.prog = D.reese; // (the reese's knobs, whichever part is shown)
    const t = VIEW_TRACK[view()]; U.room.track = t == null ? 0 : t;
  },
  begin() { D.heard = new Set(); if (D.reese >= 0) U.room.prog = D.reese; },
  keep() {
    const { heard, sel, reese } = A.roomCopy(D);
    return () => { Object.assign(D, { heard, sel, reese }); };
  },
  close() { D.drag = null; },
  loop() { cue(); if (!going()) C.exec('transport.play'); },
  met(c) { if (!c.dnb) return undefined; const sc = scoreOf(c); return !!sc && sc.ok; },
  score(c) { return c.dnb ? scoreOf(c) : undefined; },
  async act(x) {
    if (!mine()) return false;
    if (x.do === 'slices') { for (const [k, s] of slices().entries()) { U.room.said = S88L10n.t('ui-dnb-slice-name-label-said', { name: String(s.name), label: String(s.label) }); U.room.focus = ['SLICE ' + k]; D.sel = k; hear(k); await wait(650); } U.room.focus = []; return true; }
    if (x.do === 'chop') { for (const [s, k] of /** @type {number[][]} */ (x.cells || [])) { const sl = slices()[k]; U.room.said = S88L10n.t('ui-dnb-value-on-cell-value2-said', { value: String(sl ? sl.label : S88L10n.t('ui-dnb-a-slice-notice')), value2: String((s + 1)) }); U.room.focus = ['CELL ' + s]; D.sel = k; setCell(x.pat == null ? gridPat() : x.pat | 0, s, k); await wait(500); } U.room.focus = []; U.room.said = S88L10n.t('ui-dnb-listen-to-it-go-round-said'); await listen(); return true; }
    if (x.do === 'pitch') { U.room.said = S88L10n.t('ui-dnb-the-break-up-value-semitones-listen-said', { value: String(x.value) }); for (let v = pitch(); v !== (x.value | 0); v += v < x.value ? 1 : -1) { setPitch(v + (v < x.value ? 1 : -1)); await wait(450); } await listen(); return true; }
    if (x.do === 'notes') { const t = x.t | 0, tr = M.song.tracks[t], p = tr ? tr.cur | 0 : 0, q = pat(p, t); if (!q) return true;
      U.room.said = String(x.say || S88L10n.t('ui-dnb-notes-on-the-roll-listen-notice')); edit([O.set(['tracks', t, 'patterns', p, 'notes'], q.notes.concat((x.notes || []).map((/** @type {any} */ n) => M.note(n))))], S88L10n.t('ui-dnb-shown-label')); await listen(); return true; }
    if (x.do === 'plan') { U.room.said = S88L10n.t('ui-dnb-four-blocks-roll-eight-bars-then-said'); compile(String(x.plan || 'RRRRHHRR').split('')); await listen(); return true; }
    return false;
  },
};
})();
