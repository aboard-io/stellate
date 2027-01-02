// STELLATE 88 core: A MODEL FROM A RECORDING (docs/FIT.md, "In the browser"): what was recorded, its notes, the instrument it
// begins from and how near it has come. No drawing here: ui/room-model.js draws it, ui/fit-*.js do the work in workers.
// The recording stays in this page's memory. It is never in the song, in a preset, in the command log or in anything sent,
// and nor is its file's name. Only model.keep changes the song.
(function () {
'use strict';
/** @typedef {any} Any */
const w = /** @type {Any} */ (window), M = w.S88, C = w.S88C, A = w.S88App, L = w.S88L;
const MOST = 12; // the notes a search listens to: more take longer and say little more
const state = {
  /** @type {Float32Array | null} the recording, one channel at S88FitJob.RATE */ samples: null,
  /** @type {Any[]} */ notes: [], /** @type {number} the note in front */ at: 0,
  /** @type {Any[]} the likeliest instruments, and how likely each is: { model, p } */ guesses: [], /** the person said which it is */ chosen: false,
  /** @type {Any} the instrument it begins from */ model: null,
  /** @type {Any} as the library has it, played on these notes */ start: null,
  /** @type {Any} the best so far */ best: null,
  /** @type {Any[] | null} what was measured in the recording */ heard: null,
  /** @type {string} '', or finding, guessing, fitting */ busy: '', progress: 0, /** @type {string} */ error: '', cut: false,
  /** the best is what a search found, and it had finished */ made: false, /** @type {string} the preset it was kept as */ kept: '',
  /** @type {AbortController | null} */ stop: null, /** @type {Any} the room, while it is open */ room: null,
  /** what does the work, brought by the room: { notes: S88FitNotes, job: S88FitJob, search: S88FitSearch, shapes: S88ModelShapes } @type {Any} */ tools: null,
  /** a promise to wait for while nobody is looking @type {null | ((stop?: AbortSignal) => Promise<void> | undefined)} */ hold: null,
  /** how many recordings were begun or given: one still being read when there is another is let go */ takes: 0,
  /** ends active work and its workers at once @type {() => void} */ discard: () => {},
  changed: () => {}
};
A.modelFrom = state;
/** @type {Any} */ let active = null;
let keeping = false;

const usable = () => state.notes.filter(n => !n.why && !n.dropped);
/** the notes a search hears, and which of them it is only judged on */
const heldBack = () => { const l = usable(); return state.tools ? state.tools.notes.held(l) : []; };
state.usable = usable;
state.held = () => heldBack().map((/** @type {number} */ i) => usable()[i]);
const judgeOf = (/** @type {Any} */ q) => (q?.away?.held != null ? q.away.held : q?.away?.fit ?? Infinity);

/** End active work and close its workers immediately. */
function discard(quiet = false) {
  const s = active;
  active = null;
  const had = !!state.stop || !!state.busy;
  state.stop?.abort();
  state.stop = null;
  state.busy = '';
  s?.close();
  if (had && !quiet) state.changed();
}
state.discard = () => discard(false);

/** Work with the workers: one thing at a time, and the last one asked for wins. @param {string} busy @param {(s: Any, stop: AbortSignal) => Promise<Any>} run */
async function work(busy, run, { workers, notes } = /** @type {Any} */ ({})) {
  discard(true);
  const stop = new AbortController(), mine = () => state.stop === stop;
  state.stop = stop;
  Object.assign(state, { busy, progress: 0, error: '' });
  state.changed();
  let search = null;
  try {
    search = state.tools.search(workers);
    active = search;
    return await run(search, stop.signal);
  } catch (e) {
    const bad = /^note (\d+)$/.exec(/** @type {Error} */ (e)?.message || '');
    if (!mine()) return false;
    // (the fitter found nothing at that pitch: the note says so, and the person can correct it)
    if (bad && bad[1] !== undefined) { const n = (notes || usable())[+bad[1]]; if (n) n.why = 'unpitched'; state.error = 'note'; }
    else state.error = 'failed';
    return false;
  } finally {
    if (active === search) active = null;
    search?.close();
    if (mine()) { state.stop = null; state.busy = ''; state.changed(); }
  }
}
const advanced = (/** @type {AbortSignal} */ stop) => (/** @type {number} */ p) => { if (!stop.aborted) { state.progress = p; state.room?.advanced?.(); } };
const recordings = (/** @type {Any[]} */ notes) => notes.map(n => state.tools.job.cut(state.samples, n));

/** A recording, one channel at 48 kHz: its notes are found, then what plays them. @param {Float32Array} samples */
state.load = async samples => {
  const most = 180 * state.tools.job.RATE;
  clear();
  state.cut = samples.length > most;
  state.samples = state.cut ? samples.slice(0, most) : samples;
  const found = await work('finding', (s, stop) => s.find(state.samples, state.tools.job.RATE).then((/** @type {Any[]} */ l) => (stop.aborted ? null : l)), { workers: 1 });
  if (!found) return false;
  state.notes = found;
  // More than a dozen: some from everywhere in its range, and the others wait.
  const all = usable().sort((a, b) => a.key - b.key);
  if (all.length > MOST) {
    const keep = new Set(Array.from({ length: MOST }, (_, i) => all[Math.round(i * (all.length - 1) / (MOST - 1))]));
    for (const n of all) if (!keep.has(n)) n.dropped = n.spare = true;
  }
  state.at = Math.max(0, state.notes.findIndex(n => !n.why && !n.dropped));
  if (!usable().length) { state.error = found.length ? 'unusable' : 'silent'; state.changed(); return false; }
  return guess();
};
/** a sound file as the recording @param {Any} a its key or its bytes */
async function take(a) {
  const id = ++state.takes, rate = state.tools.job.RATE;
  await state.room?.quiet?.();
  const f = await L.handed(a, L.SOUNDS), x = f && await window.S88Host.decode(await f.arrayBuffer(), rate);
  if (id !== state.takes || !state.tools) return false;
  if (!x) { state.error = 'unreadable'; state.changed(); return false; }
  return state.load(L.oneChannel(x, rate, 180.01));
}
function clear() {
  discard(true);
  state.room?.play?.({ on: false });
  Object.assign(state, { samples: null, notes: [], at: 0, guesses: [], chosen: false, model: null, start: null, best: null, heard: null, busy: '', stop: null, error: '', made: false, kept: '', cut: false });
}
/** what has been found is of other notes, or of another instrument */
const stale = () => Object.assign(state, { start: null, best: null, heard: null, made: false, kept: '' });

/** every modeled instrument the fitter plays */
async function catalog() { await L.presetsReady('patches'); return state.tools.job.catalog(L.presets.patches); }
state.catalog = catalog;
/** those that can play these notes @param {Any[]} models @param {Any[]} notes */
function reaching(models, notes) {
  const { shapes } = state.tools, inside = models.filter(m => { const k = shapes.of(m.op)?.k; return !k || notes.every(n => n.key >= k[0] - 3 && n.key <= k[1] + 3); });
  return inside.length ? inside : models;
}
/** Which instrument it is most like. */
async function guess() {
  const notes = usable();
  if (!notes.length) return false;
  stale();
  Object.assign(state, { guesses: [], chosen: false, model: null });
  const models = reaching(await catalog(), notes);
  const heard = await work('guessing', (s, stop) => s.guess(state.samples, state.tools.job.RATE, notes, models.map((/** @type {Any} */ m) => m.name)).then((/** @type {Any[]} */ l) => (stop.aborted ? null : l)), { workers: 1, notes });
  const likely = heard ? state.tools.job.choices(heard, models) : [];
  if (!likely.length) return false;
  state.guesses = likely;
  if (state.unsure()) { state.changed(); return true; }
  return begin(likely[0].model);
}
/** it is not plain which instrument this is, and nobody has said */
state.unsure = () => !state.chosen && state.guesses.length > 0 && !((state.guesses[0]?.p ?? 0) >= state.tools.job.SURE);
/** Begin from this instrument: heard and measured as the library has it. @param {Any} model */
async function begin(model) {
  state.model = model;
  stale();
  const notes = usable();
  if (!notes.length) { state.changed(); return false; }
  return !!(await work('looking', async (s, stop) => {
    const got = await s.fit(model, notes, heldBack(), recordings(notes), { stop, look: true });
    if (!got || state.model !== model) return false;
    Object.assign(state, { start: got.start, best: got.start, heard: got.heard });
    return true;
  }, { notes }));
}
/** The search. Every improvement is in state.best at once, to be heard. */
async function fit() {
  const model = state.model, notes = usable(), held = heldBack();
  return !!(await work('fitting', async (s, stop) => {
    const got = await s.fit(model, notes, held, recordings(notes), { stop, hold: state.hold, progress: advanced(stop),
      better: (/** @type {Any} */ b) => {
        if (state.model !== model || !state.samples) return;
        state.heard = b.heard;
        if (!b.values) state.start = b;
        state.best = b;
        state.room?.closer?.();
      } });
    if (!got || state.model !== model || !state.samples) return false;
    const best = got.best !== got.start && !(judgeOf(got.best) < judgeOf(got.start)) ? got.start : got.best;
    Object.assign(state, { start: got.start, best, made: true, kept: '' });
    return true;
  }, { notes }));
}
/** how near, on the notes held back, or on all of them where none could be: { now, was, judged } in dB */
state.nearness = () => {
  const { start, best } = state;
  if (!best || !start) return null;
  const judged = best.away.held != null;
  return { judged, now: judged ? best.away.held : best.away.fit, was: judged ? start.away.held : start.away.fit };
};
const patchNames = () => new Set([...(L.presets.patches || []), ...(L.user.patches || [])].map((/** @type {Any} */ p) => String(p.name).toUpperCase()));
/** a name nothing in the library has @param {string} want */
function free(want, most = 24) {
  const base = want.trim().slice(0, most).trim(), had = patchNames();
  for (let i = 1; ; ++i) { const s = ' ' + i, n = i > 1 ? base.slice(0, most - s.length).trim() + s : base; if (!had.has(n.toUpperCase())) return n; }
}
state.name = () => (state.model ? free('My ' + state.model.name.toLowerCase(), 16) : '');
/** the preset as it is now @param {string} name */
state.preset = name => {
  const notes = usable(), names = notes.map(n => n.key).sort((a, b) => a - b).map(k => M.noteName(k));
  const from = `Modelled from a recording of ${notes.length === 1 ? 'one note' : notes.length + ' notes'}, ${names.length > 1 ? names[0] + ' to ' + names[names.length - 1] : names[0]}, starting from ${state.model.name}`;
  return M.patch(state.tools.job.preset(state.model, state.best.values, { name, from }));
};

const screen = 'Open Model a recording to listen in the browser.', first = 'Give it a recording first.';
const ready = () => state.samples != null && !state.busy;
C.defs('sound', [
  { id: 'model.open', label: 'Model a recording', icon: 'modelFrom', args: {}, writes: [], tip: 'Make a modeled instrument sound like one you recorded.', screen: 'Opens the page for it.', when: () => !!A.openModel, whyNot: 'It opens on the screen only', run: () => A.openModel() },
  { id: 'model.choose', label: 'Choose a recording', icon: 'modelFrom', args: { file: 'str?', data: 'str?', name: 'str?' }, writes: [], tip: 'Open a sound file of single notes: the key it is held by (file), or its bytes in base 64 (data) and its name. Neither: it asks for one.', screen, examples: [{ say: 'model this recording', args: { file: 'guitar' } }],
    when: (/** @type {Any} */ _, /** @type {Any} */ a) => a.file || a.data ? !!state.tools && !L.notHanded(a) : !!state.room, whyNot: (/** @type {Any} */ _, /** @type {Any} */ a) => state.tools && L.notHanded(a) || screen, run: (/** @type {Any} */ _, /** @type {Any} */ a) => a.file || a.data ? take(a) : state.room.choose() },
  { id: 'model.record', label: 'Record notes', icon: 'modelFrom', args: {}, writes: [], tip: 'Record single notes with the microphone. Again stops.', screen, when: () => !!state.room, whyNot: screen, run: () => state.room.record() },
  { id: 'model.note', label: 'Correct a note', icon: 'modelFrom', args: { n: 'int', key: 'int?', start: 'num?', end: 'num?' }, writes: [], tip: 'Set a recorded note’s pitch, or where it starts and ends in seconds.',
    when: (/** @type {Any} */ _, /** @type {Any} */ a) => !!state.notes[a.n], whyNot: first,
    run: (/** @type {Any} */ _, /** @type {Any} */ a) => {
      const was = state.notes[a.n], start = a.start ?? was.start, end = a.end ?? was.end;
      const byHand = was.byHand || a.key != null, key = a.key != null ? a.key : byHand ? was.key : null;
      const next = { ...was, start, end, key, byHand }, long = /** @type {Float32Array} */ (state.samples).length / state.tools.job.RATE;
      if (key != null && (!Number.isInteger(key) || key < 12 || key > 120) || !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end > long + 0.01 || end - start < 0.1) return false;
      discard(true);
      state.notes = state.notes.map((n, i) => (i === a.n ? { ...state.tools.notes.judge(state.samples, state.tools.job.RATE, next), dropped: was.dropped, spare: was.spare } : n));
      again();
      return true;
    } },
  { id: 'model.use', label: 'Use a note', icon: 'modelFrom', args: { n: 'int', on: 'bool?' }, writes: [], tip: 'Use a recorded note, or leave it out.',
    when: (/** @type {Any} */ _, /** @type {Any} */ a) => !!state.notes[a.n] && !state.notes[a.n].why, whyNot: first,
    run: (/** @type {Any} */ _, /** @type {Any} */ { n, on = !!state.notes[n].dropped }) => { discard(true); state.notes = state.notes.map((q, i) => (i === n ? { ...q, dropped: !on, spare: false } : q)); again(); return true; } },
  { id: 'model.guess', label: 'Find the nearest instrument', icon: 'modelFrom', args: {}, writes: [], tip: 'Hear which of the library’s modeled instruments the notes are most like.', when: () => ready() && usable().length > 0, whyNot: first, run: guess },
  { id: 'model.begin', label: 'Begin from an instrument', icon: 'modelFrom', args: { name: 'str' }, writes: [], tip: 'Choose the modeled instrument that is nearest to yours.', when: () => !!state.samples, whyNot: first,
    run: async (/** @type {Any} */ _, /** @type {Any} */ { name }) => { const m = (await catalog()).find((/** @type {Any} */ q) => q.name.toLowerCase() === String(name).replace(/, model$/i, '').toLowerCase()); if (!m) return false; state.chosen = true; return begin(m); } },
  { id: 'model.make', label: 'Make the model', icon: 'modelFrom', args: {}, writes: [], tip: 'Move the instrument’s settings until it sounds like the recording.', when: () => ready() && !!state.model && usable().length > 0, whyNot: first, run: fit },
  { id: 'model.stop', label: 'Stop and use the best', icon: 'modelFrom', args: {}, writes: [], tip: 'End the search and keep the best sound so far.', when: () => !!state.stop, whyNot: 'Nothing is being made.',
    run: () => { if (state.busy === 'fitting' && !state.stop.signal.aborted) state.stop.abort(); else discard(); return true; } },
  { id: 'model.play', label: 'Hear the notes', icon: 'modelFrom', args: { n: 'int?', on: 'bool?' }, writes: [], tip: 'Play the notes round and round, or stop.', screen, when: () => !!state.room && !!state.samples, whyNot: screen, run: (/** @type {Any} */ _, /** @type {Any} */ a) => state.room.play(a) },
  { id: 'model.compare', label: 'Recording or model', icon: 'modelFrom', args: { model: 'bool?' }, writes: [], tip: 'Switch between the recording and the model, at the same loudness.', screen, when: () => !!state.room && !!state.samples, whyNot: screen, run: (/** @type {Any} */ _, /** @type {Any} */ a) => state.room.compare(a) },
  { id: 'model.keep', label: 'Keep the model', icon: 'modelFrom', args: { name: 'str?' }, writes: ['tracks', 'machine'], tip: 'Save it in the library as a preset and put it on the track.', when: (/** @type {Any} */ c) => !!state.best && !keeping && state.busy !== 'fitting' && !!c.tr, whyNot: 'Make a model first.',
    run: async (/** @type {Any} */ c, /** @type {Any} */ a) => {
      const raw = a.name != null ? String(a.name).trim().slice(0, 24) : '';
      const name = raw || state.name(), patch = state.preset(name), samples = state.samples;
      // (a row of drums or of recordings keeps what it has: the instrument gets a track of its own)
      const own = c.drum || c.tr.mode === 4;
      if (own && c.s.tracks.length >= A.maxTracks()) { state.error = 'full'; state.changed(); return false; }
      keeping = true;
      try {
        const ops = own ? [] : C.get('sound.put').run(c, { sound: { patch }, name });
        if (own) A.addTrack({ name, mode: 0, patch });
        try { await L.saveUser('patches', name, { name, cat: 'USER', about: patch.from, patch: A.clone(patch) }); if (state.samples === samples) state.error = ''; }
        catch { if (state.samples === samples) state.error = 'unsaved'; } // (no storage here: it is on the track all the same)
        if (state.samples === samples) { state.kept = name; state.changed(); }
        return ops;
      } finally { keeping = false; }
    } },
  { id: 'model.clear', label: 'Forget the recording', icon: 'modelFrom', args: {}, writes: [], tip: 'Let go of the recording and what was found in it.', when: () => !!state.samples, whyNot: first, run: () => { clear(); state.changed(); return true; } }
].map((/** @type {any} */ c) => ({ ...c, gen: () => null }))); // (a person records and listens: a random walk cannot)
/** the notes changed: the instrument is measured again on them */
function again() { stale(); if (state.model && state.chosen) begin(state.model); else if (usable().length) guess(); else state.changed(); }
})();
