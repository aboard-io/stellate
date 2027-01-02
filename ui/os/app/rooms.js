// STELLATE 88: STUDIOS as rooms. A room is a curated corner of the machine, written in SPL (ui/spl/studios/NAME.spl,
// `use "room"`, its words in ui/spl/libraries/room.spl): the instruments and effects it chooses (a setup script run on
// a fresh song), a surface to play them through, a few big controls, and a lesson. The lesson flows: the room's music
// keeps going round, one thing to do is said, how far it has got is shown as you go, and the moment it is done the room
// says GOOD and the idea to keep, lets what you made be heard to a musical end, and asks the next. SHOW ME does a step once while the music plays on, then hands it
// back; SKIP passes a step, BACK goes back. (The counterpoint room, Fux, keeps its own loop: GOAL, SHOW, DO, RECAP.)
// The lesson can be switched off: the room stays, to play in. OPEN IN EDITOR keeps the room's song and goes to the
// full machine; LEAVE puts back the song you had.
//
// This file is logic only (no drawing): the commands (room.*), the lesson's state (U.room) and A.roomTiles, the list
// the STUDIOS page draws: these rooms, the loop studios (Acid, Pulse: their own player) and the editor studios.
(function () {
'use strict';
const O = window.S88Ops;
const A = window.S88App, C = window.S88C, M = window.S88, U = window.S88State.U, Doc = window.S88Doc, Host = window.S88Host;
const L = window.S88L, P = window.S88Spl;

/** @typedef {{ do: string, members?: number[], section?: string, part?: number, from?: string, to?: string, module?: string, knob?: string, value?: number, n?: number, s?: number, ms?: number, bar?: number, text?: string }} RoomAction */
/** @typedef {{ fits?: [string, number], heard?: number | string[], hearing?: number[], bpm?: [string, number], swing?: [string, number], ran?: string, tuning?: string, cable?: string[], free?: string, knob?: string[], way?: string, value?: number, played?: number, passes?: boolean, slides?: number, accents?: number, changed?: number, hits?: [number, number[]], notes?: number, pitches?: number, listened?: number, waits?: boolean, all?: RoomCheck[] }} RoomCheck */
/** @typedef {{ goal: string, show?: RoomAction[], ask?: string, check?: RoomCheck, recap: string, phase?: number, section?: string, part?: number, track?: number, choices?: { label: string, alts?: number[][], together?: boolean, pad?: number }[] }} RoomStep */
/** @typedef {{ title: string, surface: string, genre?: string, tuning?: string, setup?: string, course?: string, track?: number, tempo?: number, steps?: boolean, listen?: boolean, start?: RoomAction[], knobs?: { module: string, knob: string, label: string, lo?: number, hi?: number }[], flow?: boolean, kit?: string, root?: number, keys?: number[], parts?: { track: number, label: string }[], drums?: { pad: number, label: string }[], lesson: RoomStep[] }} RoomSpec */

/** @type {RoomSpec | null} */
let spec = null;

// ---- reading a room: as data, with no commands (its own library only)
/** surfaces kept in their own files (os/app/room-surfaces.js): each opens its room, reads its own checks (true or
 * false; undefined: not its check) and runs its own SHOW actions (true when it ran one)
 * @type {Record<string, { open: (room: any) => Promise<void>, met?: (c: any) => boolean | undefined, act?: (x: any) => Promise<boolean>, step?: () => void }>} */
A.roomKinds = A.roomKinds || {};
// the libraries a room may use: its own words, and the standard library (theory, rhythm, notes, lists, with what they bring)
const ROOM_LIBS = ['room', 'acoustics', 'production', 'sdk', 'genre-room', 'genre-ears', 'ear-room', 'theory', 'theory-tables', 'beat', 'verse', 'signs', 'hear', 'rules', 'scoring', 'changes', 'line', 'tune', 'voicing', 'pitch', 'intervals', 'rhythm', 'euclid', 'notes', 'lists'];
/** @param {string} src @returns {Promise<RoomSpec>} */
/* touch: told each library function the room calls, for its tests */
A.readRoom = async (src, genre, form, touch) => {
  const parsed = P.parse(src);
  if (!parsed.ok) throw Object.assign(Error(parsed.error || 'Check the room source.'), { line: parsed.line });
  // (a room is handed the genre you picked as `genre`: its record from the catalogue, read by genre-room.spl)
  const g = genreOf(genre || pickedGenre());
  // (and the song's sections, `form`: a band room's song is made before the lesson is written, so it can follow it)
  const session = { vars: new Map(g ? [['genre', g], ['form', form || []]] : []), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const result = await P.run(src, { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => 'A room declares; it runs no commands.',
    lib: (/** @type {string} */ name) => ROOM_LIBS.includes(name) ? A.splHost.lib(name) : null, touch }, session);
  if (!result.ok) throw Object.assign(Error(result.error || 'Check the room source.'), { line: result.line });
  const room = /** @type {RoomSpec} */ (session.vars.get('room'));
  if (room && room.surface === 'sdk' && !Array.isArray(room.lesson)) room.lesson = [];
  if (!room || typeof room.title !== 'string' || !Array.isArray(room.lesson)) throw Error('Declare let room with a title and a lesson.');
  const kinds = ['rack', 'counterpoint', 'band', 'ear', ...Object.keys(A.roomKinds)];
  if (!kinds.includes(room.surface)) throw Error('Choose the surface ' + kinds.map(k => '"' + k + '"').join(', ') + '.');
  return room;
};

// ---- the genre a band room teaches: the one you picked last (kept), else the catalogue's first
const GENRE = 's88.room.genre';
let picked = ''; // (kept here as well, where there is no storage)
const pickedGenre = () => { try { return picked || (typeof localStorage !== 'undefined' && localStorage.getItem(GENRE)) || ''; } catch (e) { return picked; } };
/** a genre's record, as plain data for a script, or null @param {string} name */
const genreOf = name => {
  const list = A.band ? A.band.genres() : []; if (!list.length) return null;
  const rec = list.find(g => g.name === String(name || '').toUpperCase()) || list[0];
  const g = JSON.parse(JSON.stringify(A.band.genreRec(rec.name) || rec));
  const b = L.band();
  g.family = rec.family;
  g.pulse = b.pulse(g.meter);
  g.plan = g.form || g.plan;
  g.who = A.band.bandOf(g).slice(1).map((/** @type {string} */ n) => n.split(',')[0]); // (the instrument, not how it is made)
  g.chant = b.chantKind?.(g.name) || '';
  g.swingPercent = g.feel?.swing || 50 + Math.round(g.swing / 4);
  return g;
};
A.roomGenre = () => spec && spec.surface === 'band' ? genreOf(U.room.genre) : null;
A.genreForRoom = genreOf;
/** a new song in the room's genre, at the band's seed @param {string} label */

// ---- a band room you write: the genre's song with every part emptied, a scene group for each kind of section (its
// chords still change underneath), and the band's own parts kept aside, to hear and to show how
/** @type {Record<string, (Pattern | null)[]>} */
let examples = {};
/** @type {{ name: string, lead: boolean, k: number, pats: number[] }[]} */
let form = [];
const groupOf = (/** @type {unknown} */ n) => String(n || '').replace(/\/\d+$/, '').trim();
const kindOf = (/** @type {unknown} */ n) => groupOf(n).replace(/\s+\d+$/, '') || 'SECTION';
/** @param {SongData} band @returns {SongData} */
function teachSong(band) {
  const s = /** @type {SongData} */ (JSON.parse(JSON.stringify(band)));
  /** @type {Record<string, string>} */ const first = {}; /** @type {string[]} */ const order = [];
  s.scenes.forEach(sc => { const k = kindOf(sc.name); if (!(k in first)) { first[k] = groupOf(sc.name); order.push(k); } });
  const kept = s.scenes.filter(sc => first[kindOf(sc.name)] === groupOf(sc.name));
  const tracks = s.tracks.map(t => Object.assign({}, t, { patterns: /** @type {Pattern[]} */ ([]), cur: 0 }));
  examples = {}; form = [];
  /** @type {Record<string, number[]>} */ const pats = {};
  for (const k of order) {
    const sc = kept.find(x => kindOf(x.name) === k); if (!sc) continue;
    examples[k] = []; pats[k] = [];
    s.tracks.forEach((t, ti) => {
      const p = sc.pats[ti], ex = p != null && p >= 0 ? t.patterns[p] : null;
      examples[k].push(ex ? JSON.parse(JSON.stringify(ex)) : null);
      if (!ex || !(ex.notes || []).length) { pats[k].push(-1); return; } // (a part the band rests in this section is not asked of you)
      const mine = /** @type {Pattern} */ (Object.assign(JSON.parse(JSON.stringify(ex)), { name: k, notes: [], mangles: [], lanes: [] }));
      delete mine.subs;
      pats[k].push(tracks[ti].patterns.push(mine) - 1);
    });
  }
  for (const t of tracks) if (!t.patterns.length) t.patterns.push(/** @type {Pattern} */ ({ name: 'REST', len: 16, notes: [], mangles: [], lanes: [] }));
  const scenes = kept.map(sc => Object.assign({}, sc, { pats: pats[kindOf(sc.name)].slice() }));
  const ids = new Set(scenes.map(sc => sc.id));
  s.sections = s.sections.filter((x, i, all) => ids.has(x.scene) && all.findIndex(y => y.scene === x.scene) === i);
  s.tracks = tracks; s.scenes = scenes;
  form = order.filter(k => pats[k]).map(k => ({ name: k, lead: (pats[k][3] | 0) >= 0 && pats[k][3] != null && pats[k].length > 3, pats: pats[k],
    k: s.sections.findIndex(x => kindOf((scenes.find(sc => sc.id === x.scene) || { name: '' }).name) === k) }));
  return s;
}
/** the band's song at the next seed, as the examples: your song and its sections stay as they are */
const anotherExample = async () => {
  const owner = demo, room = spec, keep = form;
  U.band.seed = U.band.seed % 9999 + 1;
  const band = await A.bandMake(U.room.genre, U.band.seed, true);
  checkDemo(owner);
  if (room !== spec) return false;
  teachSong(band);
  form = keep;
  return true;
};
const formOf = (/** @type {string} */ k) => form.find(f => f.name === k) || null;
/** your pattern of a part in a section, and the band's @param {string} k @param {number} part */
const mineOf = (k, part) => { const f = formOf(k), p = f ? f.pats[part] : -1, tr = M.song.tracks[part]; return { p, pat: tr && p >= 0 ? tr.patterns[p] : null, ex: (examples[k] || [])[part] || null, f }; };
/** a copy of the song with the band's parts written in: all of them, or one @param {string} [k] @param {number} [part] */
const withExamples = (k, part) => {
  const s = /** @type {SongData} */ (JSON.parse(JSON.stringify(M.song)));
  for (const f of form) f.pats.forEach((p, t) => {
    const ex = (examples[f.name] || [])[t]; if (p < 0 || !ex || (k != null && (f.name !== k || t !== part))) return;
    s.tracks[t].patterns[p] = Object.assign(JSON.parse(JSON.stringify(ex)), { name: f.name });
  });
  return s;
};
// A room borrows the document. The band can borrow it in turn, then Show me.
// Each owner takes its snapshot back exactly once, in reverse order.
function keepSong() {
  const track = U.track, restore = Doc.checkpoint();
  return () => {
    try { restore(); }
    finally { A.selectTrack(track); }
  };
}
/** @type {(() => void) | null} */
let pageBack = null;
/** @type {(() => void) | null} */
let bandBack = null;
const hearsBand = (/** @type {any} */ st) => !!spec && spec.surface === 'band' &&
  !spec.listen && st && !st.section && st.check?.listened != null &&
  st.show?.some((/** @type {RoomAction} */ x) => x.do === 'example');
function bandIn() {
  if (bandBack || !form.length) return;
  bandBack = keepSong();
  U.room.busy++;
  try {
    C.exec('transport.stop');
    A.roomSong(JSON.stringify(withExamples()), null, { label: 'THE EXAMPLE' });
  } finally { U.room.busy--; }
}
// A play request can precede the engine's first status frame. In that gap
// the transport command sees a stopped engine and only releases notes.
function stopPlayback() {
  const pending = !A.playing() && A.chart().state !== 'STOPPED';
  let stopped = false;
  try {
    C.exec('transport.stop');
    stopped = true;
  } finally {
    if (pending || !stopped) M.stop();
  }
}
function bandOut() {
  if (!bandBack) return;
  const put = bandBack;
  bandBack = null;
  U.room.busy++;
  try {
    try { stopPlayback(); }
    finally { put(); }
  } finally { U.room.busy--; }
}

/** a copy to give back later. The shelf's records, sounds and buffers are not
 * the learner's to change: those stay as they are @param {any} v @returns {any} */
const copyOf = v => {
  if (Array.isArray(v)) return v.map(copyOf);
  if (v instanceof Set) return new Set(v);
  if (v instanceof Map) return new Map([...v].map(([k, x]) => [k, copyOf(x)]));
  if (!v || Object.getPrototypeOf(v) !== Object.prototype) return v;
  if (v.id && window.S88World?.get(v.id) === v) return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copyOf(x)]));
};
A.roomCopy = copyOf;
/** what a surface knows, taken now and put back whole by the function returned.
 * times: the names of its clock times, which stand still in between
 * @param {any} state @param {string[]} [times] @param {() => number} [clock] */
A.roomKeep = (state, times = [], clock = Date.now) => {
  const was = copyOf(state), at = clock();
  return () => {
    Object.assign(state, was);
    for (const k of times) if (was[k] > 0) state[k] += clock() - at;
  };
};

/** Everything the learner has in this step, taken now: the song and its undo
 * history, the step's counts and answers, and what the surface knows. The
 * function returned gives it all back, whatever was done in between. SHOW ME
 * and BEFORE both borrow the lesson this way. */
function keepWork() {
  const kind = spec && A.roomKinds[spec.surface];
  const { busy: _busy, ...room } = copyOf(U.room);
  const part = U.track, section = U.arrange.at, seed = U.band.seed;
  const mine = { base, heard, stepBefore, examples, form };
  const { busy: _asking, ...answers } = copyOf(ear);
  const kindBack = kind?.keep?.();
  const songBack = Doc.checkpoint();
  return () => {
    try {
      try { songBack(); }
      finally { kindBack?.(); }
    } finally {
      ({ base, heard, stepBefore, examples, form } = mine);
      Object.assign(ear, answers);
      Object.assign(U.room, room);
      U.arrange.at = section;
      U.band.seed = seed;
      A.selectTrack(part);
    }
  };
}

const cancelled = Symbol('cancelled demonstration');
/** paused: the lesson is to be still when it ends. running: music was going
 * @typedef {{ finish: () => void, timers: Set<() => void>, paused: number, running: boolean }} Demonstration */
/** @type {Demonstration | null} */
let demo = null;
const canMove = () => !!spec && (!U.room.busy || !!demo);
/** @param {Demonstration | null} owner */
function checkDemo(owner) {
  if (owner && owner !== demo) throw cancelled;
}
// All timed moves, including a surface's own sweeps, stop at their wait.
A.roomWait = async ms => {
  const owner = demo;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      owner?.timers.delete(cancel);
      resolve(null);
    }, ms);
    function cancel() {
      clearTimeout(timer);
      reject(cancelled);
    }
    owner?.timers.add(cancel);
  });
  // The timer may have fired just before the room closed.
  checkDemo(owner);
};

// Only a synchronous write by the lesson has permission. Never hold it
// across an await, when a learner can turn a knob or press Undo.
let writing = false;
/** @template T @param {() => T} f @returns {T} */
function lessonWrite(f) {
  const was = writing;
  writing = true;
  try { return f(); }
  finally { writing = was; }
}
A.roomExec = (...args) => lessonWrite(() => C.exec(...args));
A.roomDispatch = (...args) => lessonWrite(() => Doc.dispatch(...args));
A.roomSong = (...args) => lessonWrite(() => A.setSong(...args));
const duringShow = new Set([
  'studio.leave', 'studio.open', 'studio.edit', 'lesson.view', 'studio.genre',
  'lesson.step', 'lesson.back', 'lesson.next', 'studio.play',
  'lesson.chords.play', 'lesson.form.play', 'tape.play', 'dj.play',
  'transport.play', 'transport.stop', 'transport.toggle',
  'transport.loop', 'arrange.locate'
]);
const refuse = (/** @type {string} */ why) => {
  Host.say(/** @type {any} */ (window).S88L10n.t(why));
  return true;
};
A.roomRefuses = id => {
  if (writing || (id && (duringShow.has(id) || /^(go|view|menu)\./.test(id)))) return false;
  if (demo || A.fuxShowing?.() || (bandBack && id !== 'lesson.show')) return refuse('lesson-demonstrating');
  // (BEFORE is heard, not written on: an edit there would be lost at AFTER)
  return !!compareBack && !id && refuse('lesson-before');
};
Doc.refuseEdit = () => A.roomRefuses();
/** The learner's Stop, while something is being shown: the showing ends, their
 * work comes back, and the music stays stopped. False when nothing is shown,
 * or when it is the lesson itself that stops the music. */
A.roomStop = () => {
  if (writing) return false;
  if (demo) {
    demo.paused = 1;
    demo.finish();
    return true;
  }
  if (!A.fuxShowing?.()) return false;
  U.room.paused = 1;
  A.fuxEndDemo();
  if (going() || A.chart().state !== 'STOPPED') stopPlayback();
  return true;
};

/** @param {RoomAction[]} actions @param {boolean} show */
async function demonstrate(actions, show) {
  if (!spec || demo) return;
  endCompare(); // (it is your own work that is put aside, not BEFORE)
  const kind = A.roomKinds[spec.surface];
  const { paused, busy, phase } = U.room, section = U.arrange.at;
  const giveBack = keepWork();
  /** @type {Demonstration} */
  const owner = {
    finish, timers: new Set(), paused,
    running: !paused && (going() || A.chart().state !== 'STOPPED')
  };
  demo = owner;
  U.room.busy++;
  U.room.phase = 'show';

  function finish() {
    if (demo !== owner) return;
    demo = null;
    for (const cancel of owner.timers) cancel();
    let selected = U.track;
    try {
      try { giveBack(); }
      finally {
        selected = U.track;
        Object.assign(U.room, { paused: owner.paused, focus: [], said: '' });
      }
    } finally {
      try {
        // (your turn goes on where it was: it only begins if it had not)
        if (show && phase !== 'do') beginDo();
      } finally {
        try { carryOn(); }
        finally {
          try { A.selectTrack(selected); }
          finally { U.room.busy = busy; }
        }
      }
    }
  }
  /** the music as the learner has it: stopped, or going on with their own */
  function carryOn() {
    const running = owner.running && !owner.paused;
    if (owner.paused && !paused) kind?.stop?.();
    if (!running && (going() || A.chart().state !== 'STOPPED')) stopPlayback();
    if (running && spec?.surface === 'band' && M.song.sections[section]) {
      const scene = M.song.sections[section].scene;
      const i = M.song.scenes.findIndex(sc => sc.id === scene);
      A.transport({ type: 'SECTION', k: section, i, audition: true });
    } else if (running && !going()) startLoop();
  }

  try {
    for (const x of actions) {
      await act(x);
      checkDemo(owner);
      if (show) await A.roomWait(450);
    }
    if (show) await A.roomWait(500);
  } catch (error) {
    if (error !== cancelled) throw error;
  } finally { finish(); }
}

function endStep() {
  try { demo?.finish(); A.fuxEndDemo?.(); }
  finally {
    try { endCompare(); }
    finally { bandOut(); }
  }
}
/** bring a part of a section up on NOTES: its track, its pattern, its section @param {string} k @param {number} part */
const focusPart = (k, part) => {
  const m = mineOf(k, part); if (!m.f || m.p < 0) return;
  if (A.selectTrack) A.selectTrack(part); U.track = part;
  // (which pattern is in hand is no step of undo)
  if (M.song.tracks[part].cur !== m.p) Doc.dispatch([O.set(['tracks', part, 'cur'], m.p)], { label: 'PATTERN', history: false });
  U.arrange.at = Math.max(0, m.f.k); U.page = 'studios';
};

// ---- does your part fit the genre? Its rules, read from the genre: the drummer's lanes, the themes, the mode
/** the keys a part is written on: the mode of its tune, or for the chords the
 * genre's own, as the band reads it (its shelf scales are there too)
 * @param {any} g @param {number} part @returns {number[]} */
const scaleOf = (g, part) => {
  const modes = L.band().MODES || {};
  return modes[part === 2 ? g.mode : g.subj] || modes[g.mode] || [0, 2, 4, 5, 7, 9, 11];
};
const laneOf = (/** @type {string} */ name) => /KICK/.test(name) ? 'K' : /SNARE/.test(name) ? 'S' : /CLAP/.test(name) ? 'C' : /OPEN/.test(name) ? 'O' : /HAT/.test(name) ? 'H' :
  /TOM/.test(name) ? 'T' : /RIM/.test(name) ? 'R' : /RIDE|BELL|COW/.test(name) ? 'B' : '';
/** where a genre's lane or theme plays in its first bar @param {unknown} line @param {number} bar */
const placesOf = (line, bar) => [...String(line || '').slice(0, bar)].map((c, i) => c !== '.' && c !== '-' ? i : -1).filter(i => i >= 0);
/** Only what the band itself keeps in this section is asked of you: a break with no kick wants none.
 * @param {string} k @param {number} part @returns {{ ok: boolean, says: string[] }} */
function fit(k, part) {
  const g = genreOf(U.room.genre), m = mineOf(k, part);
  if (!g || !m.pat) return { ok: false, says: ['NOTHING TO WRITE HERE'] };
  const band = m.ex?.notes?.length ? m.ex : null, most = band ? band.notes.length : Infinity;
  const kept = band ? rulesOf(g, part, band, most).rules : null, mine = rulesOf(g, part, m.pat, most);
  const rules = mine.rules.filter((_, i) => !kept || kept[i].good);
  return { ok: rules.every(x => x.good), says: [...rules.map(x => (x.good ? '✓ ' : '· ') + x.text), ...mine.also] };
}
/** a pattern against the genre's rules, always the same rules in the same order; MOST is the notes the band has here
 * @param {any} g @param {number} part @param {Pattern} pat @param {number} most */
function rulesOf(g, part, pat, most) {
  const bar = g.pulse.steps, notes = /** @type {Note[]} */ (pat.notes || []), also = /** @type {string[]} */ ([]);
  const rules = /** @type {{ good: boolean, text: string }[]} */ ([]);
  /** @param {boolean} good @param {string} text */
  const rule = (good, text) => { rules.push({ good, text }); };
  if (part === 0) {
    const kit = /** @type {{ name?: string }[]} */ (M.song.tracks[0].kit || []), mine = /** @type {Record<string, Set<number>>} */ ({});
    for (const q of notes) { const l = laneOf(String((kit[q.n] || {}).name || '').toUpperCase()); if (l) (mine[l] = mine[l] || new Set()).add(q.s % bar); }
    const K = placesOf((g.drums || {}).K, bar), back = [...placesOf((g.drums || {}).S, bar), ...placesOf((g.drums || {}).C, bar)];
    const kh = K.filter(i => mine.K && mine.K.has(i)).length, bh = back.filter(i => (mine.S && mine.S.has(i)) || (mine.C && mine.C.has(i))).length;
    if (K.length) rule(kh >= Math.ceil(K.length * 0.75), 'KICKS WHERE ' + g.name + ' PUTS THEM: ' + kh + ' OF ' + K.length);
    if (back.length) rule(bh >= Math.ceil(back.length / 2), 'THE BACKBEAT: ' + bh + ' OF ' + back.length);
    rule(notes.length >= Math.min(3, most), notes.length + ' HITS');
    return { rules, also };
  }
  const scale = scaleOf(g, part), key = M.song.key | 0;
  const inn = notes.filter(q => scale.includes((((q.n - key) % 12) + 12) % 12)).length, frac = notes.length ? inn / notes.length : 0;
  if (part === 1) {
    const want = Math.min(most, Math.max(2, Math.ceil(placesOf((g.themes || [])[0], bar).length * 0.75))); // (near what the genre plays: three of its four)
    rule(notes.length >= want, notes.length + ' NOTES (' + want + ' OR MORE)');
    rule(notes.length > 0 && frac >= 0.8, 'IN THE SCALE: ' + inn + ' OF ' + notes.length);
    rule(notes.length > 0 && Math.min(...notes.map(q => q.n)) < 52, 'DOWN LOW, WHERE A BASS SITS');
    const K = placesOf((g.drums || {}).K, bar), withK = notes.filter(q => K.includes(q.s % bar)).length;
    if (K.length && notes.length) also.push('  ' + withK + ' WITH THE KICK');
  } else if (part === 2) {
    rule(notes.length >= Math.min(2, most), notes.length + ' NOTES');
    rule(notes.length > 0 && frac >= 0.7, 'IN THE SCALE: ' + inn + ' OF ' + notes.length);
    if (g.keys === 'STAB') { const at = new Map(); for (const q of notes) at.set(q.s, (at.get(q.s) || 0) + 1); rule([...at.values()].some(v => v >= 2), 'CHORDS: NOTES STACKED ON ONE STEP'); }
  } else {
    const len = pat.len || bar, used = notes.reduce((a, q) => a + (q.l || 1), 0), span = notes.length ? Math.max(...notes.map(q => q.n)) - Math.min(...notes.map(q => q.n)) : 0;
    rule(notes.length >= 4, notes.length + ' NOTES (4 OR MORE)');
    rule(notes.length > 0 && frac >= 0.8, 'IN THE SCALE: ' + inn + ' OF ' + notes.length);
    rule(used <= len * 0.85, 'ROOM TO BREATHE');
    rule(span <= 24, 'WITHIN TWO OCTAVES');
  }
  return { rules, also };
}
/** First-bar drum grids and bass notes for this section's lesson. @param {string} k */
const bandDoes = k => {
  const g = genreOf(U.room.genre), ex = examples[k] || [], bar = g ? g.pulse.steps : 16, kit = /** @type {{ name?: string }[]} */ (M.song.tracks[0].kit || []);
  const first = (/** @type {number} */ t) => ((ex[t] && ex[t].notes) || []).filter((/** @type {Note} */ q) => q.s < bar).sort((/** @type {Note} */ a, /** @type {Note} */ b) => a.s - b.s);
  const drums = /** @type {Record<string, string>} */ ({}), bass = first(1);
  for (const q of first(0)) {
    const lane = laneOf(String(kit[q.n]?.name || '').toUpperCase());
    if (!lane) continue;
    const row = drums[lane] || '.'.repeat(bar), i = Math.floor(q.s);
    drums[lane] = row.slice(0, i) + 'x' + row.slice(i + 1);
  }
  return { drums, bass: bass.length, keys: [...new Set(bass.map((/** @type {Note} */ q) => NOTE_WORDS[q.n % 12]))] };
};
A.roomFit = () => { const s = A.roomStep(); return s && s.section && s.part != null ? fit(s.section, s.part) : null; };

// ---- listening (the ear surface): a question played, a choice picked. Each question picks a choice, a line of it
// and a root at random; a pick right counts, a pick wrong names what it was and plays it again
/** @typedef {{ label: string, alts?: number[][], together?: boolean, pad?: number }} EarChoice */
const ear = { step: -1, t0: 0, right: 0, wrong: 0, c: -1, root: 60, alt: 0, picked: -1, was: -1, ok: false, busy: false };
/** a choice sounded: a drum, a chord, or a line @param {EarChoice} ch @param {number} root @param {number} alt */
const sound = async (ch, root, alt) => {
  try { if (M.start) M.start(); } catch (e) { /* no engine */ }
  const on = (/** @type {number} */ t, /** @type {number} */ n) => { try { M.noteOn(t, n, 104); } catch (e) { /* no engine */ } };
  const off = (/** @type {number} */ t, /** @type {number} */ n) => { try { M.noteOff(t, n); } catch (e) { /* no engine */ } };
  /** notes held for MS, and let go even if the lesson moves on meanwhile */
  const hold = async (/** @type {number} */ t, /** @type {number[]} */ notes, /** @type {number} */ ms) => {
    for (const n of notes) on(t, n);
    try { await wait(ms); } finally { for (const n of notes) off(t, n); }
  };
  if (ch.pad != null) return hold(0, [ch.pad], 500);
  const tones = (ch.alts || [[0]])[alt % Math.max(1, (ch.alts || []).length)] || [0];
  if (ch.together) return hold(2, tones.map(d => root + d), 1100);
  for (const d of tones) await hold(2, [root + d], ch.alts && tones.length > 3 ? 260 : 520);
};
const earFresh = () => { if (ear.step !== U.room.step || ear.t0 !== U.room.t0) Object.assign(ear, { step: U.room.step, t0: U.room.t0, right: 0, wrong: 0, c: -1, picked: -1, was: -1 }); };
const earAsk = async () => {
  const st = A.roomStep(), chs = /** @type {EarChoice[]} */ ((st && st.choices) || []); if (!chs.length) return;
  earFresh();
  if (ear.c < 0) Object.assign(ear, { c: Math.floor(C.dice() * chs.length), root: 52 + Math.floor(C.dice() * 12), alt: Math.floor(C.dice() * 8) }); // (the last answer stays shown until the next pick)
  ear.busy = true; try { await sound(chs[ear.c], ear.root, ear.alt); } finally { ear.busy = false; }
};
/** @param {number} i */
const earPick = async i => {
  const st = A.roomStep(), chs = /** @type {EarChoice[]} */ ((st && st.choices) || []); if (!chs[i]) return;
  if (U.room.phase === 'goal') C.exec('lesson.try');
  earFresh();
  if (ear.c < 0) { await earAsk(); return; } // (nothing asked yet: the first question, played)
  ear.picked = i; ear.was = ear.c; ear.ok = i === ear.c; U.room.touches++;
  if (ear.ok) ear.right++; else ear.wrong++;
  const was = ear.c, k0 = U.room.step; ear.c = -1;
  A.roomTick();
  if (U.room.phase !== 'do' || U.room.finished || !U.room.id) return;
  if (!ear.ok) { await wait(300); ear.busy = true; try { await sound(chs[was], ear.root, ear.alt); } finally { ear.busy = false; } } // (wrong: hear what it was)
  await wait(700);
  if (U.room.won || U.room.step !== k0) return; // (done: it asks nothing more, and the next step asks its own)
  if (U.room.id && U.room.phase === 'do' && !U.room.finished && ear.c < 0) await earAsk();
};
/** the question and how it goes: what was picked last, right or not, and what it was */
A.roomEar = () => {
  const st = A.roomStep();
  if (!st?.choices) return null;
  return { ...ear, mine: ear.step === U.room.step && ear.t0 === U.room.t0,
    need: typeof st.check?.heard === 'number' ? st.check.heard : 0,
    choices: /** @type {EarChoice[]} */ (st.choices) };
};
const LANE_WORDS = /** @type {Record<string, string>} */ ({ K: 'KICK', S: 'SNARE', C: 'CLAP', H: 'HAT', O: 'OPEN HAT', T: 'TOM', R: 'RIM', B: 'BELL' });
const NOTE_WORDS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** the part you write, as a few big rows to tap: the drummer's lanes the genre uses, or the notes of its scale where
 * the part lives (a bass low, chords in the middle, a melody above), the key's own note marked. Each row's notes, the
 * steps of a bar, and the genre's own part beside it
 * @returns {{ drum: boolean, steps: number, beat: number, rows: { label: string, n: number, root: boolean, ref: string }[], notes: Note[] } | null} */
A.roomPad = () => {
  const st = A.roomStep(), g = genreOf(U.room.genre); if (!st || !st.section || st.part == null || !g) return null;
  const part = st.part | 0, m = mineOf(st.section, part); if (!m.pat) return null;
  const bar = g.pulse.steps, beat = g.pulse.beat, notes = /** @type {Note[]} */ (m.pat.notes || []);
  const theirs = /** @type {Note[]} */ ((m.ex && m.ex.notes) || []);
  if (part === 0) {
    const kit = /** @type {{ name?: string }[]} */ (M.song.tracks[0].kit || []), rows = [];
    const drums = theirs.length ? bandDoes(st.section).drums : g.drums || {};
    for (const ln of new Set([...Object.keys(g.drums || {}), ...Object.keys(drums)])) {
      const n = kit.findIndex(q => laneOf(String(q.name || '').toUpperCase()) === ln);
      if (n >= 0) rows.push({ label: LANE_WORDS[ln] || ln, n, root: ln === 'K', ref: drums[ln] || '' });
    }
    return { drum: true, steps: Math.min(bar, m.pat.len || bar), beat, rows, notes };
  }
  // the rows start on the home note, in the octave that holds most of what is played (a bass from E1 up to D#2)
  const scale = scaleOf(g, part), key = M.song.key | 0, home = [0, 36, 48, 60][part] + key % 12, low = part === 1 && home > 39 ? home - 12 : home;
  const count = part === 3 ? 10 : 8, rows = [], theme = String((g.themes || [])[part - 1] || '').slice(0, bar);
  const top = Math.floor((count - 1) / scale.length) * 12 + scale[(count - 1) % scale.length], bar1 = theirs.filter(q => q.s < bar);
  const seen = (/** @type {number} */ b) => [...notes.filter(q => q.s < bar), ...bar1].filter(q => q.n >= b && q.n <= b + top).length;
  const base = [low - 12, low + 12].reduce((b, x) => part !== 1 && seen(x) > seen(b) ? x : b, low);
  for (let i = 0; i < count; ++i) {
    const n = base + Math.floor(i / scale.length) * 12 + scale[i % scale.length];
    // (where the band plays this note in the section's first bar, or, with no band, where the genre's line has this degree)
    const ref = bar1.length ? Array.from({ length: bar }, (_, s) => bar1.some(q => q.s === s && q.n === n) ? 'x' : '.').join('') : [...theme].map(c => /[1-9]/.test(c) && Number(c) - 1 === i ? 'x' : '.').join('');
    rows.push({ label: NOTE_WORDS[n % 12] + (Math.floor(n / 12) - 1), n, root: i % scale.length === 0, ref });
  }
  rows.reverse(); // (high notes on top)
  return { drum: false, steps: Math.min(bar, m.pat.len || bar), beat, rows, notes };
};
/** a tap on the big grid: a hit or a note there, or not; one touch @param {number} n @param {number} s */
A.roomTap = (n, s) => {
  if (A.roomRefuses()) return;
  const pad = A.roomPad(), st = A.roomStep(); if (!pad || !st) return;
  focusPart(st.section, st.part); // (the tap goes to this part of this section, whatever NOTES showed last)
  const t = st.part | 0, hear = () => { if (A.playing()) return; try { if (M.start) M.start(); M.noteOn(t, n, 100); setTimeout(() => M.noteOff(t, n), 200); } catch (e) { /* no engine */ } };
  if (pad.drum) { const had = pad.notes.some(q => q.n === n && q.s === s); C.exec('drum.hit', { pad: n, s }); if (!had) hear(); return; }
  const i = pad.notes.findIndex(q => q.n === n && q.s <= s && s < q.s + (q.l || 1));
  if (i >= 0) { C.exec('note.remove', { i }); return; }
  C.exec('note.add', { notes: [{ s, n, l: t === 3 ? 1 : 2 }] }); hear();
};
/** a study (a genre with a score): its next take, the whole song, to hear; ANOTHER's step says what changed @param {string} label */
const bandSong = async label => {
  const owner = demo, room = spec;
  const song = await A.bandMake(U.room.genre, U.band.seed, true);
  checkDemo(owner);
  if (room !== spec) return;
  const step = spec?.lesson.find(s => s.check?.ran === 'studio.another');
  if (label === 'ANOTHER' && step && U.room.phase === 'do') {
    const d = A.band.compare(M.song, song);
    if (d) {
      const { compared, changed } = d.lead;
      if (compared && !changed) {
        step.recap = d.shape.changed
          ? 'The lead starts on the same steps. Listen for a change in the distance between notes.'
          : 'The lead starts on the same steps in matching bars. Listen for changes underneath it.';
      } else if (compared) {
        step.recap = 'The lead rhythm changed in ' + changed + ' of ' + compared + ' matching bars. Tap along with its entrances.';
      } else step.recap = 'Listen for the pulse when the players take turns.';
    }
  }
  A.roomSong(song, null, { label });
};

// ---- the studios, as tiles: play studios first, then rooms, loop studios and editor studios
/** @returns {RoomTile[]} */
A.roomTiles = () => {
  const meta = (/** @type {string} */ id) => A.splMetadata['studios/' + id] || {};
  /** @type {RoomTile[]} */ const out = [
    { id: 'daw', kind: 'page', page: 'notes', title: 'STELLATE DAW', about: 'The flagship 8-track workstation: notes, synth, mixer, VideoLab, and SPL rack.', icon: 'pPattern', tag: 'DAW' },
  ];
  for (const c of /** @type {any} */ (A).playStudios || []) {
    out.push({ id: c.id, kind: 'play', title: String(c.title).toUpperCase(), about: String(c.about || ''), icon: String(c.icon || 'piano'), tag: 'PLAY' });
  }
  for (const id of A.splStudios || []) { const m = meta(id); out.push({ id, kind: 'loop', title: String(m.title || id).toUpperCase(), about: String(m.about || ''), icon: String(m.icon || 'studioAcid'), tag: 'LOOPS' }); }
  for (const id of Object.keys(mine)) {
    const head = (/** @type {string} */ k) => { const m = new RegExp('^#\\s*@' + k + '\\s+(.*)$', 'm').exec(mine[id]); return m ? m[1].trim() : ''; };
    out.push({ id, kind: 'room', title: (head('title') || id).toUpperCase(), about: head('about'), icon: head('icon') || 'studioEast', tag: 'MINE' });
  }
  for (const id of A.splRooms || []) { const m = meta(id); out.push({ id, kind: 'room', title: String(m.title || id).toUpperCase(), about: String(m.about || ''), icon: String(m.icon || 'studioEast'), tag: 'LESSON' }); }
  for (const c of A.editorStudios || []) {
    const dup = out.some(t => t.id === c.id);
    out.push({ id: c.id, kind: 'editor', title: String(c.title).toUpperCase() + (dup ? ' LAB' : ''), about: String(c.about || ''), icon: String(c.icon), tag: 'TOOLS' });
  }
  for (const c of A.pageStudios || []) out.push({ id: c.id, kind: 'page', page: c.page, title: c.title, about: c.about, icon: c.icon, tag: 'TOOLS' }); // (a page of its own: the DJ decks)
  return out;
};
A.room = () => spec && U.room.id ? spec : null;

// ---- your own studios: MAKE YOUR OWN copies a room's script into the SPL editor; RUN there opens it as a studio of
// yours, kept on this machine with the others (tagged MINE). A studio is the same stuff as everything else: a script
const MINE = 's88.room.mine';
/** @type {Record<string, string>} */
let mine = {};
try { mine = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(MINE)) || '{}') || {}; } catch (e) { mine = {}; }
const keepMine = () => { try { localStorage.setItem(MINE, JSON.stringify(mine)); } catch (e) { /* full or private: kept till reload */ } };
const mineId = (/** @type {string} */ title) => 'my-' + String(title).toLowerCase().replace(/^my\s+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
/** the script of a room, the machine's or yours @param {string} id */
const roomSource = async id => mine[id] != null ? mine[id] : L.fetchText('spl/studios/' + id + '.spl');
/** a room's script made yours: its title MY ..., in the header and the room @param {string} src */
const yours = src => /^\s*title:\s*"MY /m.test(src) ? src : src.replace(/^(#\s*@title\s+)(.*)$/m, (m, a, t) => a + 'My ' + t).replace(/^(\s*title:\s*")([^"]*)"/m, (m, a, t) => a + 'MY ' + t + '"');
/** RUN on a room's script (use "room"): keep it as yours and open it, from its start @param {string} src */
A.roomRun = async src => {
  const room = await A.readRoom(src), id = mineId(room.title);
  mine[id] = src; keepMine();
  if (U.room.id) leave(false);
  await open(id, true);
  return id;
};
A.roomDropMine = (/** @type {string} */ id) => { delete mine[id]; keepMine(); };
A.roomStep = () => spec && U.room.id ? spec.lesson[U.room.step] || null : null;

// ---- the rack the room plays (its design, its graph read as modules)
const rackProg = () => U.room.prog >= 0 && M.song.micro && M.song.micro[U.room.prog] ? U.room.prog : -1;
const rackGraph = () => { const k = rackProg(); return k >= 0 ? /** @type {MicroGraph} */ (M.song.micro[k].graph) : null; };
A.roomRack = rackGraph;
/** "FILTER ENV OUT" -> its module and jack, by faceplate names @param {string} name @param {'in' | 'out'} dir */
const jackOf = (name, dir) => {
  const R = A.rackOf(rackGraph(), 'VOICE'), up = String(name).toUpperCase();
  for (const m of R.modules) if (up.startsWith(m.name + ' ')) { const j = m.jacks.find(x => x.dir === dir && x.name === up.slice(m.name.length + 1)); if (j) return j; }
  return null;
};
/** @param {string} module @param {string} knob */
const knobOf = (module, knob) => { const m = A.rackOf(rackGraph(), 'VOICE').modules.find(x => x.name === String(module).toUpperCase()); return m ? m.knobs.find(k => k.name === String(knob).toUpperCase()) || null : null; };
A.roomKnob = knobOf;
/** a big knob's travel: the room's own (knobrange), else the module's; where that is a bare number's (any value at all),
 * nought to twice where it stood, so the whole turn of the knob is worth having. Read in per cent, on a log scale where
 * its range spans more than twenty times (a cutoff, a time)
 * @param {{ module: string, knob: string, lo?: number, hi?: number }} b @param {RoomKnob} k */
A.roomTravel = (b, k) => {
  const wild = k.max - k.min > 1e4, key = U.room.id + ':' + b.module + ':' + b.knob;
  if (wild && b.hi == null && !travels.has(key)) travels.set(key, 2 * Math.max(Math.abs(k.def || 0), Math.abs(k.value || 0), 1));
  const lo = b.lo != null ? +b.lo : wild ? 0 : k.min, hi = b.hi != null ? +b.hi : wild ? /** @type {number} */ (travels.get(key)) : k.max;
  const log = lo > 0 && hi / lo >= 20, cl = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ z) => Math.max(a, Math.min(z, v));
  return { lo, hi, at: v => { v = cl(v, lo, hi); return log ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / ((hi - lo) || 1); },
    to: t => { t = cl(t, 0, 1); return log ? lo * Math.pow(hi / lo, t) : lo + (hi - lo) * t; } };
};
const travels = /** @type {Map<string, number>} */ (new Map());
/** @param {string} from @param {string} to */
const hasCable = (from, to) => { const a = jackOf(from, 'out'), b = jackOf(to, 'in'); return !!a && !!b && A.rackOf(rackGraph(), 'VOICE').cables.some(c => c.from.node === a.node && c.from.port === a.port && c.to.node === b.node && c.to.port === b.port); };
/** the pattern the room's sequencer plays: its track's own */
A.roomPattern = () => { const t = U.room.track, tr = M.song.tracks[t]; return tr ? tr.patterns[A.patternIndex(t)] : null; };
const stepsOf = () => { const p = A.roomPattern(); return p ? p.notes.map((/** @type {Note} */ q) => q.s + ':' + q.n + ':' + (q.g ? 1 : 0) + ':' + (q.a ? 1 : 0)) : []; };
let base = /** @type {string[]} */ ([]);
const selectRack = () => { const k = rackProg(); if (k < 0) return; U.design.tool = 5; U.design.prog = k; };

/** @param {RoomAction | undefined} x */
function playPassage(x) {
  if (M.song.band?.study && x) {
    if (A.playing()) A.roomExec('transport.stop');
    C.exec('arrange.locate', { bar: x.bar ?? 0 });
  } else C.exec('transport.play');
}

// the surfaces, the open room's own first: two may use one word (`wrote`, `kept`), and the room means its own
const kinds = () => {
  const own = spec && spec.surface ? A.roomKinds[spec.surface] : null, all = Object.values(A.roomKinds);
  return own ? [own, ...all.filter(k => k !== own)] : all;
};

// ---- actions: a demonstration's, and a room's start
/** @param {RoomAction} x */
async function act(x) {
  if (x.do === 'say') { U.room.said = String(x.text || ''); return; }
  const owner = demo;
  for (const k of kinds()) {
    if (k.act && await k.act(x)) return;
    checkDemo(owner);
  }
  if (x.do === 'choices') { // (each choice once, named, its button lit)
    const st = A.roomStep(); for (const ch of (st && st.choices) || []) { U.room.said = ch.label; U.room.focus = [ch.label]; await sound(ch, 60, 0); await wait(700); }
    U.room.focus = []; return;
  }
  if (x.do === 'hear') { // (the band's members, tracks 0 to 3: these play, the rest are muted)
    const on = (x.members || []).map(Number);
    if (U.room.phase === 'show') U.room.said = 'Now only ' + on.map(m => (A.band.ROLES[m] || '')).join(', ').toLowerCase() + '. Listen.';
    for (let m = 0; m < 4; ++m) {
      const t = M.song.band?.members?.[m] ?? m;
      if (M.song.tracks[t] && !!M.song.tracks[t].mute === on.includes(m)) A.roomExec('track.mute', { t });
    }
    return;
  }
  if (x.do === 'bpm' || x.do === 'swing') {
    if (U.room.phase === 'show') U.room.said = (x.do === 'bpm' ? 'Tempo to ' + x.value + '.' : 'Swing to ' + x.value + '%.') + ' Listen.';
    A.roomExec(x.do === 'bpm' ? 'song.bpm' : 'song.swing', { value: +(x.value || 0) }); return;
  }
  if (x.do === 'another' && M.song.band?.study) { if (U.room.phase === 'show') U.room.said = 'The same score with a different touch. Listen.'; U.band.seed = U.band.seed % 9999 + 1; await bandSong('ANOTHER'); return; }
  if (x.do === 'example') { // (the band's own song, every part, for MS; then put back by whoever called)
    if (U.room.phase === 'show') U.room.said = 'The band\'s own ' + U.room.genre + ' song. Listen.';
    A.roomDispatch([window.S88Ops.set([], withExamples())], { history: false });
    A.roomExec('section.launch', { k: 0 });
    await wait(Math.max(500, Math.min(12000, +(x.ms || 8000))));
    return;
  }
  if (x.do === 'write') { // (the band's part, written in for you to see and hear)
    const k = String(x.section || ''), part = x.part | 0, m = mineOf(k, part);
    if (U.room.phase === 'show') U.room.said = 'The band\'s ' + (A.band.ROLES[part] || '').toLowerCase() + ' for the ' + k + '. Listen.';
    if (m.ex && m.p >= 0) {
      A.roomDispatch([window.S88Ops.set([], withExamples(k, part))], { history: false });
    }
    focusPart(k, part); A.roomExec('section.launch', { k: Math.max(0, m.f ? m.f.k : 0) }); return;
  }
  if (x.do === 'another') {
    if (owner) U.room.said = 'The band plays another, from the same rules. Listen.';
    await anotherExample();
    checkDemo(owner);
    await act({ do: 'example', ms: 8000 });
    return;
  }
  if (x.do === 'tune') { // (a tuning by name: the song's, as TUNING on CHORDS sets it; its name said while shown)
    const k = tuningIndex(x.text); if (k < 0) return;
    if (U.room.phase === 'show') U.room.said = 'Tuning the song to ' + window.S88D.TUNINGS[k].name + '. Listen.';
    A.roomExec('song.tuning', { value: k }); return;
  }
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  if (U.room.phase === 'show') U.room.said = x.do === 'patch' ? 'Patching ' + x.from + ' into ' + x.to + '.' : x.do === 'unpatch' ? 'Pulling the cable out of ' + x.to + '.' :
    x.do === 'knob' ? 'Turning ' + x.module + ' ' + x.knob + ' to ' + x.value + '.' : x.do === 'note' ? 'Playing ' + names[(x.n | 0) % 12] + (((x.n | 0) / 12 | 0) - 1) + '. Listen.' : x.do === 'play' ? (flowing() ? (U.room.said ? U.room.said + ' Listen.' : 'Listen.') : 'Playing the pattern. Listen.') : x.do === 'step' ? (x.n ? 'Step ' + ((x.s | 0) + 1) + ': ' + names[(x.n | 0) % 12] + (((x.n | 0) / 12 | 0) - 1) + '.' : 'A rest on step ' + ((x.s | 0) + 1) + '.') :
    x.do === 'slide' ? 'Sliding into step ' + ((x.s | 0) + 1) + '.' : x.do === 'accent' ? 'Accenting step ' + ((x.s | 0) + 1) + '.' : U.room.said;
  U.room.focus = x.do === 'patch' ? [String(x.from), String(x.to)] : x.do === 'unpatch' ? [String(x.to)] : x.do === 'knob' ? [String(x.module) + ' ' + String(x.knob)] : x.do === 'step' || x.do === 'slide' || x.do === 'accent' ? ['STEP ' + (x.s | 0)] : U.room.focus;
  if (x.do === 'note' || x.do === 'play') {
    const ms = Math.max(100, Math.min(8000, +(x.ms || 800)));
    if (x.do === 'note') {
      const t = U.room.track, n = x.n | 0;
      try { M.start?.(); M.noteOn(t, n, 104); } catch (e) { /* no engine */ }
      try { await wait(ms); }
      finally { try { M.noteOff(t, n); } catch (e) { /* no engine */ } }
    } else if (flowing()) {
      if (!going()) A.roomExec('transport.play');
      await wait(Math.min(ms, 2500));
    } else {
      playPassage(x);
      await wait(ms);
      A.roomExec('transport.stop');
    }
    return;
  }
  if (x.do === 'voices') { A.roomDispatch([window.S88Ops.set(['tracks', U.room.track, 'mode'], 0)]); return; }
  if (x.do === 'line') { // (a whole line put in, in the place of yours while it is shown)
    const t = U.room.track, line = /** @type {number[][]} */ (/** @type {any} */ (x).notes || []);
    if (U.track !== t) A.selectTrack(t);
    if (U.room.phase === 'show') U.room.said = 'The room\'s own line. Listen.';
    A.roomDispatch([window.S88Ops.set(['tracks', t, 'patterns', A.patternIndex(t), 'notes'],
      line.map(([s, n, l, how]) => Object.assign({ s, n, l: l || 1, v: how & 2 ? 127 : 100 }, how & 1 ? { g: 1 } : {}, how & 2 ? { a: 1 } : {})))]);
    return;
  }
  if (x.do === 'step' || x.do === 'slide' || x.do === 'accent') {
    if (U.track !== U.room.track) A.selectTrack(U.room.track);
    const s = x.s | 0, p = A.roomPattern(), has = !!p && p.notes.some((/** @type {Note} */ q) => q.s === s);
    if (x.do === 'step') {
      if (x.n) A.roomExec('step.pitch', { s, n: x.n | 0 });
      else if (has) A.roomExec('step.gate', { s });
    } else if (x.do === 'slide') { // (one that is there already stays: showing never takes away)
      if (!p?.notes.some((/** @type {Note} */ q) => q.s === s && q.g)) A.roomExec('step.slide', { s });
    } else {
      if (!p?.notes.some((/** @type {Note} */ q) => q.s === s && q.a)) A.roomExec('step.accent', { s });
      const on = A.roomPattern().notes.find((/** @type {Note} */ q) => q.s === s);
      if (on) A.roomExec('step.velocity', { s, v: on.a ? 127 : 92 });
    }
    return;
  }
  if (x.do === 'hit') {
    if (U.track !== 0) A.selectTrack(0);
    if (M.song.tracks[0].patterns[A.patternIndex(0)].notes.some((/** @type {Note} */ q) => q.n === (x.n | 0) && q.s === (x.s | 0))) return;
    A.roomExec('drum.hit', { pad: x.n | 0, s: x.s | 0 });
    return;
  }
  selectRack();
  if (x.do === 'patch') {
    const a = jackOf(String(x.from), 'out'), b = jackOf(String(x.to), 'in');
    if (a && b) A.roomExec('design.wire', {
      from: a.node, out: a.port, to: b.node, in: b.port
    });
  } else if (x.do === 'unpatch') {
    const b = jackOf(String(x.to), 'in');
    if (b) A.roomExec('design.unwire', { to: b.node, in: b.port });
  } else if (x.do === 'knob') {
    const k = knobOf(String(x.module), String(x.knob));
    if (k) A.roomExec('design.param', {
      id: k.node, name: k.param, value: Math.max(k.min, Math.min(k.max, +(x.value || 0)))
    });
  }
}
const wait = (/** @type {number} */ ms) => A.roomWait(ms);

/** a built-in tuning by name (EQUAL the first), -1 if none @param {unknown} name */
const tuningIndex = name => window.S88D.TUNINGS.findIndex((/** @type {{ name: string }} */ t) => t.name === String(name || '').toUpperCase());

// ---- checks
/** @param {RoomCheck | undefined} c @returns {boolean} */
const met = c => {
  if (!c) return true;
  if (c.all) return c.all.every(met);
  if (spec && spec.surface === 'sdk' && A.roomKinds.sdk?.met) { // (its words are also general ones)
    const r = A.roomKinds.sdk.met(c);
    if (r !== undefined) return r;
  }
  if (c.hearing) { const on = c.hearing.map(Number); for (let m = 0; m < 4; ++m) { const tr = M.song.tracks[M.song.band?.members?.[m] ?? m]; if (tr && !tr.mute !== on.includes(m)) return false; } return true; }
  if (c.bpm) return c.bpm[0] === 'below' ? M.song.bpm < c.bpm[1] : M.song.bpm > c.bpm[1];
  if (c.swing) { const sw = +(M.song.swing || 50); return c.swing[0] === 'below' ? sw < c.swing[1] : sw > c.swing[1]; }
  if (c.ran) return U.room.ran.includes(c.ran);
  if (typeof c.heard === 'number') return ear.step === U.room.step && ear.t0 === U.room.t0 && ear.right >= c.heard;
  if (c.fits) return fit(String(c.fits[0]), c.fits[1] | 0).ok;
  if (c.tuning != null) { const want = String(c.tuning).toUpperCase(), t = /** @type {{ name?: string } | null} */ (M.song.tuning); return want === 'EQUAL' ? !t : !!t && String(t.name || '').toUpperCase() === want; }
  if (c.cable) return hasCable(c.cable[0], c.cable[1]);
  if (c.free) { const b = jackOf(c.free, 'in'); return !!b && !A.rackOf(rackGraph(), 'VOICE').cables.some(x => x.to.node === b.node && x.to.port === b.port); }
  if (c.knob) { const k = knobOf(c.knob[0], c.knob[1]); return !!k && (c.way === 'below' ? k.value < +(c.value || 0) : k.value > +(c.value || 0)); }
  if (c.played != null) return U.room.keys >= c.played;
  if (c.listened != null) return heard / 1000 >= c.listened;
  if (c.slides != null || c.accents != null) { const p = A.roomPattern(), ns = p ? p.notes : []; return c.slides != null ? ns.filter((/** @type {Note} */ q) => q.g).length >= c.slides : ns.filter((/** @type {Note} */ q) => q.a).length >= +(c.accents || 0); }
  if (c.changed != null) { const now = new Set(stepsOf()), was = new Set(base), at = new Set(); for (const k of [...now, ...was]) if (now.has(k) !== was.has(k)) at.add(k.split(':')[0]); return at.size >= c.changed; }
  if (c.passes) { const g = A.fuxGrid && A.fuxGrid('task'); if (g) return g.ok; const co = A.course && A.course(); return !!co && !!co.passed; }
  if (c.hits || c.notes != null || c.pitches != null) { const sc = score(c); if (sc) return sc.ok; }
  for (const k of kinds()) { const r = k.met ? k.met(c) : undefined; if (r !== undefined) return r; }
  return false;
};
/** how far a check has got, shown as you go: a count (have OF need: hits, notes, picks right, rules kept) or a meter
 * (where a knob, a fader, the tempo stands, at, and the span it must reach, lo to hi). Null for a check that is only
 * so or not (a cable)
 * @param {RoomCheck | undefined} c @returns {RoomScore | null} */
function score(c) {
  if (!c) return null;
  if (c.passes) { const g = A.fuxGrid && A.fuxGrid('task'); return g ? count(g.have, g.need, 'BARS GOOD') : null; } // (FUX: the bars of your line that hold)
  const p = A.roomPattern(), ns = /** @type {Note[]} */ (p ? p.notes : []);
  if (c.all) { // (all of a list: the first not yet so, where it says how far; else how many are so)
    const miss = c.all.find(x => !met(x)), sc = miss ? score(miss) : null;
    return sc || count(c.all.filter(x => met(x)).length, c.all.length, 'DONE');
  }
  if (c.hits) { const pad = c.hits[0] | 0, want = /** @type {number[]} */ (c.hits[1] || []), tr = M.song.tracks[0], dp = tr ? tr.patterns[A.patternIndex(0)] : null, on = new Set((dp ? dp.notes : []).filter((/** @type {Note} */ q) => q.n === pad).map((/** @type {Note} */ q) => q.s));
    return count(want.filter(x => on.has(x)).length, want.length, 'HITS'); }
  if (c.notes != null) return count(ns.length, c.notes, 'NOTES');
  if (c.pitches != null) return count(new Set(ns.map(q => q.n)).size, c.pitches, 'PITCHES');
  if (c.slides != null) return count(ns.filter(q => q.g).length, c.slides, 'SLIDES');
  if (c.accents != null) return count(ns.filter(q => q.a).length, c.accents, 'ACCENTS');
  if (c.changed != null) { const now = new Set(stepsOf()), was = new Set(base), at = new Set(); for (const k of [...now, ...was]) if (now.has(k) !== was.has(k)) at.add(k.split(':')[0]); return count(at.size, c.changed, 'STEPS CHANGED'); }
  if (typeof c.heard === 'number') return count(ear.step === U.room.step && ear.t0 === U.room.t0 ? ear.right : 0, c.heard, 'RIGHT');
  if (c.played != null) return count(U.room.keys, c.played, c.played === 1 ? 'KEY PLAYED' : 'KEYS PLAYED');
  if (c.listened != null) return count(Math.floor(heard / 1000), c.listened, 'SECONDS HEARD');
  if (c.fits) { const says = fit(String(c.fits[0]), c.fits[1] | 0).says.filter(t => /^[✓·] /.test(t)); return count(says.filter(t => t.startsWith('✓')).length, says.length, 'RULES KEPT'); }
  if (c.hearing) { const on = c.hearing.map(Number); let n = 0, right = 0;
    for (let m = 0; m < 4; ++m) { const tr = M.song.tracks[M.song.band?.members?.[m] ?? m]; if (!tr) continue; n++; if (!tr.mute === on.includes(m)) right++; }
    return count(right, n, 'PARTS AS ASKED'); }
  if (c.bpm) { const v = M.song.bpm, up = c.bpm[0] !== 'below', t = (/** @type {number} */ b) => (b - 40) / 200;
    return meter('BPM ' + Math.round(v) + ' · ' + (up ? 'OVER ' : 'UNDER ') + c.bpm[1], t(v), up ? t(c.bpm[1]) : 0, up ? 1 : t(c.bpm[1]), met(c)); }
  if (c.swing) { const v = +(M.song.swing || 50), up = c.swing[0] !== 'below', t = (/** @type {number} */ b) => (b - 50) / 25;
    return meter('SWING ' + Math.round(v) + '% · ' + (up ? 'OVER ' : 'UNDER ') + c.swing[1] + '%', t(v), up ? t(c.swing[1]) : 0, up ? 1 : t(c.swing[1]), met(c)); }
  if (c.knob) { const k = knobOf(c.knob[0], c.knob[1]); if (!k) return null;
    const up0 = (/** @type {unknown} */ x) => String(x).toUpperCase(), own = ((spec && spec.knobs) || []).find(q => up0(q.module) === up0(c.knob?.[0]) && up0(q.knob) === up0(c.knob?.[1])) || { module: c.knob[0], knob: c.knob[1], label: c.knob[1] };
    const tr = A.roomTravel(own, k), at = tr.at(k.value), want = tr.at(+(c.value || 0)), up = c.way !== 'below', pc = (/** @type {number} */ t) => Math.round(t * 100) + '%';
    return meter(String(own.label || c.knob[1]).toUpperCase() + ' ' + pc(at) + ' · ' + (up ? 'OVER ' : 'UNDER ') + pc(want), at, up ? want : 0, up ? 1 : want, met(c)); }
  for (const k of kinds()) { const r = k.score ? k.score(c) : undefined; if (r !== undefined) return r; }
  return null;
}
/** @param {number} have @param {number} need @param {string} word @returns {RoomScore} */
const count = (have, need, word) => { const h = Math.min(have, need); return { have: h, need, word, text: h + ' OF ' + need + ' ' + word, at: need ? h / need : 1, lo: 1, hi: 1, ok: h >= need }; };
/** @param {string} text @param {number} at @param {number} lo @param {number} hi @param {boolean} ok @returns {RoomScore} */
const meter = (text, at, lo, hi, ok) => { const c01 = (/** @type {number} */ v) => Math.max(0, Math.min(1, v)); return { have: Math.round(c01(at) * 100), need: 100, word: '', text, at: c01(at), lo: c01(lo), hi: c01(hi), ok }; };
A.roomMeter = meter; A.roomCount = count;
A.roomScore = () => { const s = A.roomStep(); return s && s.check ? score(s.check) : null; };
A.roomMet = () => { const s = A.roomStep(); return !!s && met(s.check || (s.phase ? { passes: true } : undefined)); };
/** Contextual coaching hint for any tutorial room (knobs, meters, cables, band parts, or counts) */
/** @type {any} */ (A).roomCoachHint = () => {
  if (!spec || !U.room.id || U.room.phase !== 'do' || U.room.finished || U.room.won) return '';
  if (U.room.coach === 'off') return '';
  const st = A.roomStep(), c = st && st.check;
  if (!c) return '';
  const sc = score(c);
  if (sc && !sc.ok) {
    const span = sc.lo < 1 || sc.hi < 1;
    if (span) {
      if (sc.at < sc.lo) return 'COACH: Raise higher toward the highlighted target band.';
      if (sc.at > sc.hi) return 'COACH: Lower back into the highlighted target band.';
    } else if (U.room.touches >= 2 && sc.need > sc.have) {
      return 'COACH: ' + (sc.need - sc.have) + ' more ' + sc.word.toLowerCase() + ' to reach the goal.';
    }
  }
  if (c.cable && U.room.touches >= 2) return 'COACH: Drag a patch cable from ' + c.cable[0] + ' to ' + c.cable[1] + '.';
  if (c.fits) {
    const fitR = fit(String(c.fits[0]), c.fits[1] | 0);
    const miss = fitR.says.find(l => l.startsWith('· '));
    if (miss) return 'COACH: Try fixing — ' + miss.slice(2).toLowerCase() + '.';
  }
  return '';
};

// every command run while it is your turn is a touch; the keys you play are counted (the check `played`)
C.watchers.push((/** @type {string} */ id, /** @type {CommandArgs} */ a) => {
  if (!U.room.id || U.room.busy) return;
  if (U.room.phase !== 'do') { if (!/^(lesson\.|studio\.(?!put$|keys$)|go\.|transport\.|menu\.|view\.|keys\.)/.test(id)) U.room.moves++; return; } // (a move made off your turn: the room may name what you found)
  if (id === 'keys.play') { if (a && (a.on || a.tap)) U.room.keys++; return; }
  if (id === 'transport.play' || (id === 'arrange.locate' && M.song.band?.study)) { U.room.keys++; return; }
  if (!U.room.ran.includes(id)) U.room.ran.push(id); // (the check `ran`: a command you used this turn)
  if ((/^(lesson\.|studio\.(?!put$|keys$)|go\.|transport\.|menu\.|view\.)/.test(id) && id !== 'studio.roll') || id === 'step.velocity') return; // (an accent's velocity rides with it: one touch)
  U.room.touches++;
});

/** the step done: on to its recap, with what it took */
A.roomTick = () => {
  if (spec && U.room.id && !U.room.busy && U.room.phase !== 'do' && U.room.phase !== 'show' && U.room.moves !== scanned) { scanned = U.room.moves; notice(); }
  if (!spec || !U.room.id || !U.room.lesson || U.room.phase !== 'do' || U.room.busy) return;
  if (flowing()) { flowTick(); return; }
  if (!U.room.touches && !U.room.keys) return; // (met before you did anything, as a step tried during GOAL leaves it, is not yet done: your turn needs a move)
  if (!A.roomMet()) return;
  U.room.done[U.room.step] = true; U.room.phase = 'recap'; save();
  Host.say('DONE: ' + spec.lesson[U.room.step].goal.toUpperCase());
};

// FLOW, every room's but the counterpoint's: the music goes round and never stops, the lesson says one thing to do,
// and the moment it is done it says so and asks the next (Paul, 2026-12-15: "it should just loop and tell me what to
// do as it loops. Once I've done it, it should tell me the next thing to do. It shouldn't stop looping." And: "The
// studios should all work this way: Tell me, then watch me, then move along."). A step that was already done as it
// came up (a take you came back to) passes after a breath, without a touch; a step of listening, when it has been heard.
const going = () => A.playing() || (!!A.chart && A.chart().state === 'PLAYING'); // (asked to play counts: the engine says so a moment later)
function flowTick() {
  if (!spec) return;
  const now = Date.now(); if ((A.playing() || kindPlays()) && !U.room.busy) heard += Math.min(250, now - (heardAt || now)); heardAt = now; // (the music heard this step)
  if (spec.surface === 'counterpoint') { if (A.fuxLoop && !U.room.finished) A.fuxLoop(); } // (the cantus and your line, round and round)
  else keepPlaying();
  if (U.room.finished || U.room.ab) return;
  if (U.room.won) { if (U.room.goes) hearOut(now); return; } // (done stays done, whatever is changed or undone after it)
  if (!A.roomMet()) { U.room.pre = 0; return; }
  if (U.room.hand) return; // (a slider on its way past the right place is not there yet: it counts once the hand lets go)
  const st0 = spec.lesson[U.room.step], heardIt = !!st0 && !!st0.check && (st0.check.listened != null || !!st0.check.waits); // (waits: a step done, then heard round until NEXT: TAPE's two loops)
  if (!U.room.touches && !U.room.keys && !heardIt && !(U.room.pre && Date.now() - U.room.t0 > 1200)) return;
  const k = U.room.step, st = spec.lesson[k];
  U.room.done[k] = true;
  U.room.praise = String(st.recap || '');
  Host.say('GOOD: ' + String(st.goal).toUpperCase());
  // (what you have already does what this step asks: it waits for NEXT, or nobody would have read what it was)
  const already = !U.room.touches && !U.room.keys;
  // It is said, and heard: what you made goes round to a musical end (core/ending.js) before the next step comes by itself. An
  // exercise, and a step that was only to listen, go round as long as you like: nothing moves until NEXT.
  U.room.won = 1; U.room.goes = spec.surface === 'counterpoint' || heardIt || already ? 0 : 1; U.room.part = 0; ending = null;
  if (!already) U.room.cheer++;
  if (!bandBack) save();
}
/** @type {any} how the ending goes (S88Ending.next) */
let ending = null;
/** where the room's music is, and how long what goes round is */
function hears() {
  const s = M.song, on = A.playing(), bar = window.S88Piece.metre(s).bar, at = on && M.heardSteps ? M.heardSteps() : null, x = at == null ? null : window.S88Edits.sectionAt(s, at / 16), from = x ? x.start * 16 : 0, sec = x && s.sections[x.k];
  return { playing: on || kindPlays(), pos: at == null ? null : at - (from % bar ? 0 : from), loop: sec ? sec.bars * (sec.repeat || 1) * 16 : bar * 2, bar, bpm: s.bpm };
}
/** what was made is heard, and then the lesson goes on @param {number} now */
function hearOut(now) {
  if (!spec) return;
  const k = U.room.step, st = spec.lesson[k];
  ending = window.S88Ending.next(ending, { ...hears(), now, held: !!U.room.hand, edits: U.room.touches + ':' + U.room.keys + ':' + Doc.history.length, read: window.S88Ending.read(st.recap) });
  U.room.part = ending.part;
  if (!ending.go) return;
  U.room.praise = '';
  if (k >= spec.lesson.length - 1) { Object.assign(U.room, { finished: 1, won: 0, goes: 0 }); save(); return; }
  goStep(k + 1); // (not awaited: a rack room's step is set at once)
  if (spec.surface === 'ear' && spec.lesson[k + 1].choices) wait(500).then(() => { if (U.room.step === k + 1 && !U.room.won && ear.c < 0 && !ear.busy) return earAsk(); }).catch(() => { /* left */ });
}
const flowing = () => !!spec;
// (TAPE: a surface whose music is its own, beside the engine's transport, says when it is playing: its music is heard too)
const kindPlays = () => { const k = spec && A.roomKinds[spec.surface]; return !!k && !!k.playing && k.playing(); };
let heard = 0, heardAt = 0; // (ms of music heard in this step: the check `listened`)
let stepBefore = ''; // (the song as this step began: what BEFORE plays)
/** @type {(() => void) | null} your own work, while BEFORE is heard */
let compareBack = null;
function endCompare() {
  const giveBack = compareBack, { busy, paused, coach } = U.room; // (these are yours to change as BEFORE plays)
  if (!giveBack) return;
  compareBack = null;
  U.room.busy++;
  try { giveBack(); }
  finally { Object.assign(U.room, { busy, paused, coach }); }
}
function beginCompare() {
  const { busy } = U.room;
  compareBack = keepWork();
  U.room.busy++;
  try {
    lessonWrite(() => Doc.load(JSON.parse(stepBefore), { opening: false }));
    U.room.ab = 1;
  } finally { U.room.busy = busy; }
}
/** the room's music, kept going: its pattern or its song (a surface of its own keeps its own: the chords round, your
 * form, the decks your hands'), unless you stopped it. Started by the room, it is no move of yours */
function keepPlaying() {
  if (!spec || U.room.paused || U.room.busy || spec.surface === 'ear') return;
  const kind = A.roomKinds[spec.surface];
  U.room.busy++;
  try { if (kind && kind.loop) kind.loop(); else if (!going()) startLoop(); } catch (e) { /* no engine yet */ } finally { U.room.busy--; }
}
/** the first section where the four main parts all play, round and round (a song may start with drums or keys silent) */
A.roomFull = () => {
  const s = M.song, k = s.sections.findIndex(x => { const sc = s.scenes.find(y => y.id === x.scene); return !!sc && [0, 1, 2, 3].every(t => { const pt = s.tracks[t] && s.tracks[t].patterns[sc.pats[t]]; return !!pt && pt.notes.length > 0; }); });
  A.roomExec('section.launch', { k: Math.max(0, k) });
  if (!C.describe('transport.loop').on) A.roomExec('transport.loop', {});
};
/** the room's music from where it belongs: writing a part, its section; a study, the passage the step is about */
function startLoop() {
  const s = A.roomStep(), f = s && s.section ? formOf(s.section) : null;
  if (f) { A.roomExec('section.launch', { k: Math.max(0, f.k) }); return; }
  if (U.track !== U.room.track && A.selectTrack) A.selectTrack(U.room.track);
  if (spec && (spec.surface === 'mix' || (spec.surface === 'band' && !(A.roomGenre() || {}).study))) return A.roomFull(); // (a fader is learned on parts that are playing: a song's first bars may have no drums)
  playPassage(U.room.lesson ? s?.show?.find(x => x.do === 'play') : undefined);
}

/** the bricoleur's way in: you tried something on your own, off the lesson's turn, and it is what a step teaches.
 * The room names it (YOU FOUND THIS YOURSELF), counts the step done and, with the lesson showing, opens its recap */
let scanned = 0, pre = /** @type {Set<number>} */ (new Set());
function notice() {
  if (!spec || !U.room.moves) return;
  const k = spec.lesson.findIndex((st, i) => !U.room.done[i] && !pre.has(i) && st.check && st.check.played == null && !st.check.passes && met(st.check));
  if (k < 0) return;
  const st = spec.lesson[k];
  U.room.done[k] = true;
  if (U.room.lesson) Object.assign(U.room, { step: k, phase: 'recap', finished: 0 });
  save(); Host.say('YOU FOUND IT YOURSELF: ' + st.goal.toUpperCase());
}

// ---- progress, kept between visits
const KEY = 's88.rooms';
/** @type {Record<string, { done: boolean[], step: number, finished?: number, at?: number }>} */
let kept = {};
try { kept = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) || '{}') || {}; } catch (e) { kept = {}; }
/** where a room's progress is kept: a band room's, a genre at a time */
const progressId = () => U.room.genre && spec && spec.surface === 'band' ? U.room.id + ':' + U.room.genre : U.room.id;
const save = () => {
  if (!U.room.id) return;
  const id = progressId(), r = U.room;
  const last = !!spec && r.step >= spec.lesson.length - 1, over = r.finished || (r.goes && last); // (left while a step that is done is being heard: it opens at the next)
  kept[id] = { done: r.done.slice(), step: over ? 0 : r.goes ? r.step + 1 : r.step,
    finished: over || kept[id]?.finished ? 1 : 0, at: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) { /* private mode */ }
};

// ---- takes: what you made in a room is never thrown away. LEAVE keeps it, and the room opens on it next time
// (START FRESH builds the room anew; the take before stays in the list, the last few kept)
const TAKES = 's88.room.takes', KEEP_TAKES = 5;
/** @typedef {{ song: string, track: number, prog: number, at: number }} RoomTake */
/** @type {Record<string, RoomTake[]>} */
let takes = {};
try { takes = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(TAKES)) || '{}') || {}; } catch (e) { takes = {}; }
let opened = ''; // (the song as the room opened: a take is kept only when you changed it)
const keepTake = () => {
  if (!U.room.id || !spec || spec.surface !== 'rack') return false;
  const song = JSON.stringify(M.song); if (song === opened) return false;
  const list = (takes[U.room.id] || []).filter(t => t.song !== song);
  list.unshift({ song, track: U.room.track, prog: U.room.prog, at: Date.now() }); takes[U.room.id] = list.slice(0, KEEP_TAKES);
  try { localStorage.setItem(TAKES, JSON.stringify(takes)); } catch (e) { takes[U.room.id] = list.slice(0, 1); try { localStorage.setItem(TAKES, JSON.stringify(takes)); } catch (e2) { /* full or private: the take lives till reload */ } }
  return true;
};
A.roomDropTakes = (/** @type {string} */ id) => { delete takes[id]; try { localStorage.setItem(TAKES, JSON.stringify(takes)); } catch (e) { /* private mode */ } };

// ---- going to a step
/** @param {number} k */
async function goStep(k) {
  if (!spec) return;
  endStep();
  if (!spec.lesson.length) { U.room.step = 0; U.room.phase = 'do'; U.room.finished = 0; save(); return; }
  U.room.step = Math.max(0, Math.min(spec.lesson.length - 1, k)); U.room.phase = 'goal'; U.room.said = '';
  const s = spec.lesson[U.room.step];
  if (s.section && s.part != null) focusPart(s.section, s.part);
  const kind = A.roomKinds[spec.surface]; if (kind && kind.step) kind.step();
  if (s.track != null && spec.parts) setPart(s.track | 0);
  if (flowing() && hearsBand(s)) bandIn(); // (the band's song, going round until NEXT)
  if (flowing()) { beginDo(); U.room.pre = A.roomMet() ? 1 : 0; }
  if (spec.surface === 'counterpoint' && s.phase) {
    const co = A.course && A.course();
    if (co && co.at !== s.phase - 1) { try { U.room.busy++; await C.exec('course.visit', { phase: s.phase, cantus: 1 }); } finally { U.room.busy--; } }
    U.course.open = 0;
    if (spec.flow) { U.room.pre = A.roomMet() ? 1 : 0; Host.say(''); } // (the phase's own line, now it is written; the step is said in the room)
  }
  save();
}
/** the room's part shown and played on its surface: a track of spec.parts, the drum machine or a voice with its own rack @param {number} t */
function setPart(t) {
  if (!spec || !M.song.tracks[t]) return;
  if (U.room.track !== t) U.room.sel = -1;
  U.room.track = t;
  if (U.room.progs && U.room.progs[t] != null) U.room.prog = U.room.progs[t];
  if (A.selectTrack) A.selectTrack(t);
  if (M.song.tracks[t].mode !== 3) selectRack();
}
/** a line the box would be glad of, on the part shown: mostly the root, the octave for lift, the flat seventh, the fifth
 * and the minor third passing, rests left for the drums, a slide into a change of pitch here and there and two or
 * three accents off the beat. A second voice answers the first: it plays where that one rests, an octave up.
 * @param {number} t @param {number} seed @returns {Note[]} */
function rollLine(t, seed) {
  let x = (seed * 2654435761 + t * 97 + 12345) >>> 0; const rnd = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
  const root = (spec && spec.root) || 36, voices = ((spec && spec.parts) || []).map((/** @type {{ track: number }} */ q) => q.track).filter((/** @type {number} */ q) => M.song.tracks[q] && M.song.tracks[q].mode !== 3);
  const other = voices.find((/** @type {number} */ q) => q !== t), second = voices.indexOf(t) > 0, op = other != null && second ? M.song.tracks[other].patterns[A.patternIndex(other)] : null;
  const taken = new Set((op ? op.notes : []).map((/** @type {Note} */ q) => q.s)), base = root + (second ? 12 : 0);
  const pick = () => { const r = rnd(); return r < 0.46 ? 0 : r < 0.62 ? 12 : r < 0.73 ? 10 : r < 0.83 ? 7 : r < 0.92 ? 3 : r < 0.97 ? 5 : -2; };
  /** @type {Note[]} */
  const out = [];
  for (let s2 = 0; s2 < 16; ++s2) {
    const want = second ? (taken.has(s2) ? 0.18 : 0.7) : s2 === 0 ? 1 : s2 % 4 === 0 ? 0.55 : s2 % 2 ? 0.62 : 0.7;
    if (rnd() >= want) continue;
    const n = base + (s2 === 0 && !second ? 0 : pick()), prev = out[out.length - 1];
    /** @type {Note} */
    const q = { s: s2, n, l: 1, v: 100 };
    if (prev && prev.s === s2 - 1 && prev.n !== n && rnd() < 0.4) q.g = 1;
    if (s2 % 4 !== 0 && rnd() < 0.22 && out.filter(o => o.a).length < 3) { q.a = 1; q.v = 127; }
    out.push(q);
  }
  if (out.length < 5) return rollLine(t, seed + 7919);
  return out;
}
function beginDo() {
  stepBefore = JSON.stringify(M.song);
  Object.assign(U.room, {
    ab: 0, won: 0, goes: 0, part: 0, phase: 'do', ran: [], t0: Date.now(), touches: 0, keys: 0, said: ''
  });
  heard = heardAt = 0;
  if (spec) A.roomKinds[spec.surface]?.begin?.();
  base = stepsOf();
  if (spec?.surface === 'counterpoint') U.course.open = 0;
}

// ---- opening and leaving
// A second open must not snapshot a half-built lesson as the page song.
// Let any setup already writing to the document unwind before the next.
let request = 0;
/** @type {Promise<void> | null} */
let opening = null;
/** @param {string} id @param {boolean} [fresh] @param {string} [initialGenre] */
async function open(id, fresh = false, initialGenre = '') {
  const ticket = ++request;
  if (opening) await opening;
  if (ticket !== request) return;
  const task = openRoom(id, fresh, initialGenre, ticket);
  // The caller receives setup errors. A queued open waits only for cleanup.
  opening = task.then(() => {}, () => {});
  try { await task; }
  finally { opening = null; }
}

/** @param {string} id @param {boolean} fresh @param {string} initialGenre @param {number} ticket */
async function openRoom(id, fresh, initialGenre, ticket) {
  const tile = A.roomTiles().find(t => t.id === id); if (!tile) return;
  if (U.room.id) leave();
  if (tile.kind === 'loop') { const src = await L.fetchText('spl/studios/' + id + '.spl'); if (src && Host.openStudio) { const s = await A.readStudio(src); Host.openStudio(s.title, src); } return; }
  if (tile.kind === 'editor') { A.openEditorStudio?.(id); return; }
  if (tile.kind === 'page') { if (tile.page === 'dj') Host.go('#room:decks/in'); else C.exec('go.' + tile.page); return; }
  const src = await roomSource(id); if (!src) { Host.say('NO STUDIO ' + id.toUpperCase()); return; }
  if(initialGenre) picked=initialGenre;
  const genre = (genreOf(pickedGenre()) || { name: '' }).name;
  const room = await A.readRoom(src, genre);
  if (ticket !== request) return;
  const prev = JSON.stringify(M.song);
  pageBack = keepSong();
  try {
    await install(id, fresh, src, genre, room, prev);
  } catch (error) {
    leave();
    throw error;
  }
  if (ticket !== request && pageBack) leave();
}

/** @param {string} id @param {boolean} fresh @param {string} src
 * @param {string} genre @param {any} room @param {string} prev */
async function install(id, fresh, src, genre, room, prev) {
  U.room.genre = room.surface === 'band' ? String(room.genre || genre) : '';
  const voicesOf = (/** @type {any} */ sg) => (room.parts || []).map((/** @type {{ track: number }} */ q) => q.track).filter((/** @type {number} */ t) => sg.tracks[t] && sg.tracks[t].mode !== 3);
  let take = !fresh && room.surface === 'rack' ? (takes[id] || [])[0] : null;
  if (take && room.parts) { try { const sg = JSON.parse(take.song); if ((sg.micro || []).length < voicesOf(sg).length || !voicesOf(sg).length) take = null; } catch (e) { take = null; } } // (a take from before the room had these parts)
  U.room.busy++;
  try {
    if (take) {
      A.setSong(take.song, undefined, { label: 'YOUR TAKE' });
      Object.assign(U.room, { track: take.track | 0, prog: take.prog | 0 });
      if (A.selectTrack) A.selectTrack(U.room.track);
    } else if (room.surface === 'rack') {
      const setup = room.setup ? await L.fetchText('spl/' + room.setup + '.spl') : '';
      await C.exec('song.init', {}, { confirmed: true });
      if (setup) { const r = await A.splRun(setup); if (!r.ok) throw Error(room.setup + ', line ' + r.line + ': ' + r.error); }
      if (room.tempo) C.exec('song.bpm', { value: room.tempo });
      if (room.tuning) { const k = tuningIndex(room.tuning); if (k < 0) throw Error('No tuning called ' + room.tuning); C.exec('song.tuning', { value: k }); }
      Object.assign(U.room, { track: room.track || 0, prog: (M.song.micro || []).length - 1 });
      if (room.kit) { A.selectTrack(0); await C.exec('preset.load', { for: 'kit', name: String(room.kit) }); }
      for (const x of room.start || []) await act(x);
      if (A.selectTrack) A.selectTrack(U.room.track);
    } else if (room.surface === 'band' && (genreOf(U.room.genre)?.study || room.listen)) { // (a study: its score, whole, to listen to; GENRE EARS: the band's song)
      await bandSong('THE ' + U.room.genre); Object.assign(U.room, { track: room.track || 0, prog: -1 });
      for (const x of room.start || []) await act(x);
    } else if (room.surface === 'band') {
      const band = await A.bandMake(U.room.genre, U.band.seed, true);
      A.setSong(JSON.stringify(teachSong(band)), null, { label: 'THE ' + U.room.genre + ' TO WRITE' });
      room = await A.readRoom(src, U.room.genre, form.map(f => ({ name: f.name, lead: f.lead, parts: f.pats.slice(0, 4).map((p, t) => p >= 0 ? t : -1).filter(t => t >= 0), band: bandDoes(f.name) }))); // (the lesson, written now that the song's sections are known)
      Object.assign(U.room, { track: room.track || 0, prog: -1 });
      for (const x of room.start || []) await act(x);
    } else if (A.roomKinds[room.surface]) { await A.roomKinds[room.surface].open(room); Object.assign(U.room, { prog: -1 }); for (const x of room.start || []) await act(x);
    } else if (room.surface === 'ear') { // (a band's song, for its sounds: the kit and the keys)
      A.setSong(JSON.stringify(await A.bandMake(String(room.sound || 'HOUSE'), 1)), null, { label: 'EAR TRAINING' });
      Object.assign(U.room, { track: 2, prog: -1 });
    } else {
      await C.exec('course.open', { name: room.course || 'counterpoint' });
      U.course.open = 0; Object.assign(U.room, { prog: -1 }); if (room.flow) Host.say('');
    }
    A.resetHistory();
  } finally { U.room.busy--; }
  if (room.surface === 'band' && A.chart().state !== 'STOPPED') C.exec('transport.stop'); // (another song stops the engine, not the transport's state: left playing, nothing starts it again)
  spec = room;
  const again = A.roomKinds[room.surface] && A.roomKinds[room.surface].replay, k = fresh ? null : room.surface !== 'counterpoint' && !take && !again ? null : kept[room.surface === 'band' ? id + ':' + U.room.genre : id]; // (a flowing lesson follows the music: nothing written, it starts at the top)
  Object.assign(U.room, { id, title: room.title, prev, done: k ? k.done.slice() : [], finished: 0, take: take ? 1 : 0, moves: 0 });
  { const vs = voicesOf(M.song), n = (M.song.micro || []).length; U.room.progs = {}; vs.forEach((/** @type {number} */ t, i) => { U.room.progs[t] = n - vs.length + i; }); } // (a rack a voice, in the order the setup built them)
  Object.assign(U.room, { sel: -1, praise: '', paused: 0 });
  { const first = Object.keys(U.room.progs).map(Number).sort((p1, p2) => p1 - p2)[0]; if (first != null && room.parts) U.room.prog = U.room.progs[first]; } // (the first voice's rack shown while the drums are written)
  opened = JSON.stringify(M.song); base = stepsOf(); scanned = 0;
  pre = new Set(room.lesson.map((st, i) => st.check && met(st.check) ? i : -1).filter(i => i >= 0)); // (met as it opens: not something you found)
  await goStep(k ? Math.min(k.step, room.lesson.length - 1) : 0);
  if (room.surface === 'rack') selectRack();
  C.exec('go.studios');
}
function leave(keep = false) {
  const restore = pageBack;
  const surface = spec?.surface;
  let completed = false;
  try {
    try {
      endStep();
      const saved = keepTake();
      if (saved && !keep) Host.say('YOUR TAKE IS KEPT: ' + U.room.title + ' OPENS ON IT NEXT TIME');
    } finally {
      if (surface === 'counterpoint' && A.course?.()) C.exec('course.stop');
      if (surface) A.roomKinds[surface]?.close?.();
    }
    completed = true;
  } finally {
    pageBack = null;
    spec = null;
    form = [];
    examples = {};
    stepBefore = '';
    compareBack = null;
    Object.assign(U.room, {
      id: '', title: '', genre: '', prev: null, phase: 'goal', busy: 0, ab: 0
    });
    try { if (going() || A.chart().state !== 'STOPPED') stopPlayback(); }
    finally { if (!keep || !completed) restore?.(); }
  }
}


/** the lesson before or after the open one, in the same part of Learn (Composition, Acoustics, Production, Performance): its id on
 * the shelf. Where the page can go to it (Host.enterLesson) it may be of any kind, else it is one that opens here */
function lessonNeighbor(/** @type {number} */ dir) {
  const order = (Host.lessonOrder && Host.lessonOrder()) || A.lessonOrder;
  if (!U.room.id || !order) return '';
  const uid = 'studio:' + U.room.id, list = /** @type {string[]} */ (Object.values(order).find((/** @type {any} */ l) => l.includes(uid)) || []);
  const here = (/** @type {string} */ x) => !!Host.enterLesson || (x.startsWith('studio:') && A.roomTiles().some(t => 'studio:' + t.id === x));
  for (let j = list.indexOf(uid) + dir; j >= 0 && j < list.length; j += dir) if (here(list[j])) return list[j];
  return '';
}
const toLesson = async (/** @type {string} */ uid) => { if (!uid) return; if (Host.enterLesson) Host.enterLesson(uid); else await open(uid.slice(7), false, ''); };
/** why a lesson cannot be heard, or '' @param {CommandCtx} c @param {any} a */
const lessonWhy = (c, a) => (!['counterpoint', 'harmony', 'bass', 'drums', 'chords'].includes(a.course) ? 'The courses to hear are counterpoint, harmony, bass, drums and chords'
  : a.n != null && a.n < 1 ? 'The first lesson is 1' : !(a.course === 'counterpoint' ? ['example', 'mine', 'given', 'line'] : ['example', 'mine']).includes(a.which || 'example') ? 'Hear the example, or mine'
    : a.t != null && !c.s.tracks[a.t] ? 'There is no such track' : '');
C.defs('studios', [
  { id: 'studio.open', outside: 'it opens a room', args: { name: 'str', genre: 'str?' }, label: (c, a) => String(a.name || 'A STUDIO').toUpperCase(), icon: 'studioEast',
    tip: (c, a) => { const t = A.roomTiles().find(x => x.id === a.name); return t && t.about ? t.about : 'Open a studio'; },
    when: (c, a) => A.roomTiles().some(t => t.id === a.name), whyNot: (c, a) => 'No studio called ' + String(a.name || ''), gen: () => ({ name: (A.splRooms || [])[0] || 'acid' }),
    run: async (c, a) => { await open(String(a.name),false,String(a.genre || "")); return null; } },
  { id: 'studio.leave', args: {}, label: 'LEAVE', icon: 'left',
    tip: 'Leave the studio and get your song back, the studio keeps what you made',
    when: () => !!U.room.id || !!opening,
    whyNot: () => 'No studio open', gen: () => ({}),
    run: () => {
      ++request;
      if (U.room.id) leave();
    } },
  { id: 'studio.edit', args: {}, label: 'OPEN IN EDITOR', icon: 'pencil', tip: 'Keep this song and open it in the full machine', when: () => !!U.room.id, whyNot: () => 'No studio open', gen: () => ({}),
    run: () => { const rack = spec && spec.surface === 'rack' && !spec.steps;
      const band = !!spec && spec.surface === 'band';
      leave(true); if (rack) { selectRack(); C.exec('go.design'); return; }
      if (band) { C.exec('go.arrange'); return; }
      C.exec('go.notes'); } }, // (a room with a sequencer made a line: on to its notes)
  { id: 'studio.fresh', args: {}, label: 'START FRESH', icon: 'newdoc', tip: 'Build the studio anew. Your take is kept: LEAVE and come back for it',
    when: () => !!U.room.id && !!spec && spec.surface === 'rack' && !U.room.busy, whyNot: () => 'No studio with a take open', gen: () => ({}),
    run: async () => { await open(U.room.id, true); return null; } },
  { id: 'studio.copy', args: {}, label: 'MAKE YOUR OWN', icon: 'pencil', tip: 'Copy this studio\'s script into the editor, then RUN it as a studio of yours',
    when: () => !!U.room.id && !U.room.busy, whyNot: () => 'No studio open', gen: () => ({}),
    run: async () => {
      const src = await roomSource(U.room.id); if (!src) return null;
      leave(false);
      if (!A.splEdit) return null;
      A.splEdit(yours(src), 'studios/' + mineId(yours(src).match(/^\s*title:\s*"([^"]*)"/m)?.[1] || 'mine'));
      Host.say('YOUR COPY: CHANGE IT, THEN RUN TO OPEN IT AS YOUR STUDIO'); return null; } },
  { id: 'lesson.view', args: {}, label: 'LESSON', icon: 'mCOURSE', on: () => !!U.room.lesson, tip: 'Show or hide the lesson. The studio stays as it is.', when: () => !!U.room.id, whyNot: () => 'No studio open', gen: () => ({}),
    run: () => { endStep(); U.room.lesson = U.room.lesson ? 0 : 1; } },
  { id: 'lesson.show', args: {}, label: 'SHOW ME', icon: 'play', tip: 'Watch and listen while the studio does this step once', when: () => { const s = A.roomStep(); return !!s && !U.room.busy && (!!(s.show || []).length || !flowing()); }, whyNot: () => 'Nothing to show', gen: () => ({}),
    run: async () => {
      const s = A.roomStep(); if (!s || !spec) return null;
      if (spec.surface === 'counterpoint') { endCompare(); A.fuxDemo(); return null; }
      await demonstrate(s.show || [], true);
      return null;
    } },
  { id: 'lesson.ear.play', args: {}, label: 'PLAY IT', icon: 'play', tip: 'Hear the question (again)', when: () => !!(A.roomStep() && A.roomStep().choices) && !ear.busy, whyNot: () => 'Nothing to hear here', gen: () => ({}),
    run: async () => { if (U.room.phase === 'goal') C.exec('lesson.try'); await earAsk(); } },
  { id: 'lesson.ear.pick', args: { i: 'int' }, label: 'THIS ONE', icon: 'check', tip: 'What you heard', when: (c, a) => !!(A.roomStep() && A.roomStep().choices && A.roomStep().choices[a.i]) && !ear.busy && U.room.phase !== 'show' && U.room.phase !== 'recap', whyNot: () => 'Listen to it first, then choose', gen: () => ({ i: 0 }),
    run: async (c, a) => { await earPick(a.i | 0); } },
  // (ui/room-learn.js: a course's lesson, its example or what is written in it, on the course's own sounds or the song's)
  { id: 'lesson.hear', outside: 'it waits for the lesson to come, and is heard beside the song', args: { course: 'str', n: 'int?', which: 'str?', t: 'int?' }, label: 'HEAR THE LESSON', icon: 'play', writes: [],
    examples: [{ say: 'hear the example of the second harmony lesson', args: { course: 'harmony', n: 2 } }, { say: 'play what I wrote in the first drum lesson', args: { course: 'drums', n: 1, which: 'mine' } }],
    tip: 'Hear a lesson of a course: its example, or mine, what is written in it. In counterpoint also given, the tune alone, and line, what is written alone. t: on that track of the song and those after it, and not on the lesson\'s own sounds. library.hush stops it',
    when: (c, a) => !lessonWhy(c, a), whyNot: lessonWhy, next: () => [{ command: 'library.hush', why: 'Stop hearing it' }], gen: () => ({ course: 'harmony', n: 1 }),
    run: async (c, a) => {
      const E = window.S88Course, L = window.S88Learn, id = a.course, which = a.which || 'example', i = (a.n || 1) - 1, name = ['lesson', id, i + 1, which].join(':');
      try {
        const course = await E.bring(id);
        if (!course.phases()[i]) { Host.say('The course ' + id + ' has ' + course.phases().length + ' lessons'); return false; }
        const s = course.sound(i, E.draft(id, i), which);
        if (!s) { Host.say(window.S88L10n.t('learn-nothing-written-yet')); return false; }
        const parts = M.song.tracks.map((t, j) => (t.mode !== 3 && t.mode !== 4 ? j : -1)).filter(j => j >= 0), drums = M.song.tracks.findIndex(t => t.mode === 3);
        const own = a.t == null, melodic = (/** @type {number} */ n = 0) => parts[(Math.max(0, parts.indexOf(a.t ?? c.t)) + n) % parts.length] ?? -1;
        const play = (/** @type {string} */ sound, /** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ ms, /** @type {number} */ vel) => {
          const song = () => { if (t >= 0) A.hearOn(t, [n], ms, Math.max(16, Math.min(127, Math.round(vel)))); };
          if (own) A.audition.strike(sound, [n], { ms, vel, instead: song }); else song();
        };
        const host = { getSong: () => M.song, melodicTrack: (n = 0) => n, playDrum: (/** @type {number} */ pad, /** @type {number} */ v) => play(L.KIT, drums, pad, 220, v),
          playNote: (/** @type {number} */ part, /** @type {number} */ n, ms = 360, v = 100) => play(L.soundOf(id, part), melodic(part), n, ms, v) };
        if (A.playing()) A.transport('STOP');
        A.beside.lend(name, () => L.stopLearnPlayback());
        // (the sounds are there first, so that the first notes are together)
        if (own) await A.audition.seated([...L.VOICES[id].map((/** @type {string} */ _, /** @type {number} */ j) => L.soundOf(id, j)), ...(id === 'drums' ? [L.KIT] : [])]);
        if (A.beside.on !== name) return false;
        const over = () => { L.state.tick?.(-1); A.beside.done(name); };
        L.scheduleSequence(name, s.play(host), { bpm: s.bpm, totalSteps: s.end, onTick: (/** @type {number} */ at) => L.state.tick?.(at >= s.end ? -1 : at, at), onStop: over });
        return true;
      } catch (e) { Host.say(String(e instanceof Error && e.message || e)); return false; }
    } },
  { id: 'lesson.try', args: {}, label: 'MY TURN', icon: 'hand', tip: 'Skip the demonstration and try it yourself', when: () => !!A.roomStep() && !U.room.busy && U.room.phase !== 'do', whyNot: () => 'Already your turn', gen: () => ({}),
    run: () => { beginDo(); } },
  { id: 'lesson.next', args: {}, icon: 'right',
    label: () => flowing() && !U.room.won ? 'SKIP' : 'NEXT',
    tip: () => U.room.won ? 'Heard enough: on to the next exercise'
      : flowing() ? 'Pass this step and go on to the next' : 'On to the next step',
    when: canMove, whyNot: () => 'No studio open', gen: () => ({}),
    run: async () => {
      if (!spec) return null;
      if (U.room.step >= spec.lesson.length - 1) {
        endStep();
        U.room.finished = 1;
        U.room.won = U.room.goes = 0;
        save();
        if (!flowing()) U.room.phase = 'recap';
      } else {
        U.room.praise = '';
        await goStep(U.room.step + 1);
      }
      return null;
    } },
  { id: 'studio.part', args: { t: 'int' }, label: (c, a) => { const q = spec && (spec.parts || []).find((/** @type {{ track: number }} */ o) => o.track === a.t); return q ? String(q.label).toUpperCase() : 'A PART'; }, noIcon: 'its name',
    tip: (c, a) => { const tr = M.song.tracks[a.t | 0]; return tr && tr.mode === 3 ? 'The drum machine and its sixteen steps' : 'This bass box, its line and its own knobs'; },
    when: (c, a) => !!spec && (spec.parts || []).some((/** @type {{ track: number }} */ o) => o.track === a.t), whyNot: () => 'This studio has no such part', on: (c, a) => U.room.track === a.t,
    gen: () => { const ps = (spec && spec.parts) || []; return ps.length ? { t: ps[ps.length - 1].track } : null; }, run: (c, a) => { setPart(a.t | 0); } },
  { id: 'studio.pick', args: { s: 'int' }, label: (c, a) => 'STEP ' + ((a.s | 0) + 1), noIcon: 'its number', tip: 'Choose this step, then a pitch from the keys under it',
    when: (c, a) => !!spec && a.s >= 0 && a.s < 16, whyNot: () => 'No studio open', on: (c, a) => U.room.sel === a.s, gen: () => ({ s: 0 }), run: (c, a) => { U.room.sel = a.s | 0; } },
  { id: 'studio.roll', args: {}, label: 'ROLL A LINE', short: 'ROLL', icon: 'dice', tip: 'A new line for this box in the style. Roll again, then change what you like',
    when: () => !!spec && !!A.roomPattern() && M.song.tracks[U.room.track].mode !== 3, whyNot: () => 'Choose a bass box first', gen: () => ({}),
    run: () => { const t = U.room.track; U.room.rolls = (U.room.rolls | 0) + 1; return [window.S88Ops.set(['tracks', t, 'patterns', A.patternIndex(t), 'notes'], rollLine(t, U.room.rolls))]; } },
  { id: 'lesson.stay', args: {}, label: 'STAY', icon: 'loop', tip: 'Stay on this step, and hear it as long as you like. NEXT goes on',
    when: () => !!U.room.goes, whyNot: () => 'Nothing is about to change', gen: () => ({}),
    run: () => { U.room.goes = 0; U.room.part = 0; save(); } },
  { id: 'lesson.nextLesson', args: {}, label: 'NEXT LESSON', icon: 'right',
    tip: 'The next lesson of this part of Learn',
    when: () => !!U.room.id && !U.room.busy && !!lessonNeighbor(1),
    whyNot: () => !U.room.id ? 'No lesson open' : U.room.busy ? 'Wait for the lesson to finish loading' : 'This is the last lesson of its part',
    gen: () => ({}),
    run: async () => { await toLesson(lessonNeighbor(1)); return null; } },
  { id: 'lesson.prevLesson', args: {}, label: 'PREVIOUS LESSON', icon: 'left',
    tip: 'The lesson before this one',
    when: () => !!U.room.id && !U.room.busy && !!lessonNeighbor(-1),
    whyNot: () => !U.room.id ? 'No lesson open' : U.room.busy ? 'Wait for the lesson to finish loading' : 'This is the first lesson of its part',
    gen: () => ({}),
    run: async () => { await toLesson(lessonNeighbor(-1)); return null; } },
  { id: 'lesson.reset', loses: 'nothing of yours: a lesson has a song of its own', args: {}, label: 'RESTART LESSON', icon: 'undo',
    tip: 'The whole lesson again from its first step, with everything as it began',
    when: () => !!U.room.id && !!spec && !U.room.busy,
    whyNot: () => !U.room.id ? 'No lesson open' : 'Wait for the lesson to finish',
    gen: () => ({}),
    run: async () => {
      if (U.room.id) await open(U.room.id, true, U.room.genre);
      return null;
    } },
  { id: 'lesson.back', args: {}, label: 'BACK', icon: 'left', tip: 'Back to the step before',
    when: () => canMove() && U.room.step > 0,
    whyNot: () => 'At the first step', gen: () => ({}),
    run: async () => { await goStep(U.room.step - 1); return null; } },
  { id: 'lesson.step', args: { k: 'int' }, label: (c, a) => 'STEP ' + ((a.k | 0) + 1), icon: 'right', tip: (c, a) => { const s = spec && spec.lesson[a.k | 0]; return s ? s.goal : 'Do this step of the lesson for me'; },
    when: (c, a) => !!spec && Number.isInteger(a.k) && a.k >= 0 && a.k < spec.lesson.length && canMove(),
    whyNot: () => 'No such step', gen: () => ({ k: 0 }),
    run: async (c, a) => { U.room.finished = 0; U.room.praise = ''; await goStep(a.k | 0); return null; } },
  { id: 'studio.play', args: {}, label: () => A.playing() ? 'STOP' : 'PLAY', icon: 'play', tip: 'Play the room\'s pattern round and round, or stop it', when: () => !!U.room.id, whyNot: () => 'No studio open', gen: () => ({}),
    run: () => {
      if (going()) {
        if (A.roomStop()) return;
        U.room.paused = 1;
        C.exec('transport.stop');
        return;
      }
      U.room.paused = 0;
      if (demo && !writing) Object.assign(demo, { paused: 0, running: true }); // (and it goes on when the showing ends)
      startLoop(); // (writing a part: its section, from the top)
    } },
  { id: 'studio.genre', args: { name: 'str' }, label: (c, a) => String(a.name || 'A GENRE'), icon: 'pBand', tip: (c, a) => 'Learn ' + String(a.name || 'a genre') + ' here: a new lesson, written from its rules',
    when: (c, a) => !!spec && spec.surface === 'band' && canMove() && !!A.band.genres().find(g => g.name === a.name),
    whyNot: () => 'Open the Genres studio and name a genre',
    gen: () => { const list = A.band.genres(); return list.length ? { name: list[Math.floor(C.dice() * list.length)].name } : null; },
    run: async (c, a) => {
      picked = String(a.name); try { localStorage.setItem(GENRE, picked); } catch (e) { /* private mode */ }
      await open(U.room.id, true); return null; } },
  { id: 'studio.example', args: {}, label: 'HEAR THE BAND', icon: 'play', tip: () => 'Hear the band\'s own ' + U.room.genre + ' song for a few bars, then yours comes back',
    when: () => !!spec && spec.surface === 'band' && !U.room.busy && form.length > 0 && !bandBack, whyNot: () => bandBack ? 'The band is playing now' : 'No genre studio open', gen: () => ({}),
    run: async () => {
      endCompare();
      if (U.room.phase === 'do' && !U.room.ran.includes('studio.example')) U.room.ran.push('studio.example');
      await demonstrate([{ do: 'example', ms: 8000 }], false);
      return null;
    } },
  { id: 'studio.another', args: {}, label: 'ANOTHER', icon: 'dice', tip: () => 'Another ' + U.room.genre + ' song from the same rules, yours stays',
    when: () => !!spec && spec.surface === 'band' && !U.room.busy, whyNot: () => 'No genre studio open', gen: () => ({}),
    run: async () => {
      endCompare();
      if (U.room.phase === 'do' && !U.room.ran.includes('studio.another')) U.room.ran.push('studio.another');
      if (M.song.band?.study || spec?.listen) { U.band.seed = U.band.seed % 9999 + 1; await bandSong('ANOTHER'); if (U.room.phase === 'do') C.exec('transport.play'); return null; } // (a study: another take of the same score)
      if (await anotherExample()) return C.exec('studio.example'); } },
  { id: 'studio.compare', args: {}, label: () => U.room.ab ? 'AFTER' : 'BEFORE', icon: 'undo', on: () => !!U.room.ab,
    tip: () => U.room.ab ? 'Switch back to your change on this step' : 'Hear how this step sounded before your changes',
    when: () => !!spec && !U.room.busy && !!stepBefore && (!!U.room.ab || JSON.stringify(M.song) !== stepBefore) && ['rack', 'band', 'counterpoint'].includes(spec.surface),
    whyNot: () => 'Make a change on this step to compare before and after', gen: () => ({}),
    run: () => {
      if (U.room.ab) { endCompare(); Host.say('AFTER: YOUR CHANGE'); return; }
      beginCompare();
      Host.say('BEFORE: HOW THIS STEP STARTED');
    } },
  { id: 'lesson.coach', args: { mode: 'str?' }, label: () => 'COACH: ' + String(U.room.coach || 'guide').toUpperCase(), icon: 'mCOURSE',
    on: () => (U.room.coach || 'guide') !== 'off',
    tip: 'Cycle coach mode: GUIDE shows ghost paths, HINT only on trouble, OFF none',
    when: () => !!U.room.id, whyNot: () => 'No studio open', gen: () => ({ mode: 'guide' }),
    run: (c, a) => {
      const modes = ['guide', 'hint', 'off'];
      const cur = U.room.coach || 'guide';
      const next = a.mode && modes.includes(String(a.mode)) ? String(a.mode) : modes[(modes.indexOf(cur) + 1) % modes.length];
      U.room.coach = next;
      Host.say('COACH: ' + (next === 'guide' ? 'GUIDE (ghost paths shown)' : next === 'hint' ? 'HINT (ghosts on trouble)' : 'EXAM (no hints)'));
    } },
  { id: 'lesson.backtrack', args: {}, label: () => { const g = A.fuxGrid ? /** @type {any} */ (A.fuxGrid('task')) : null; return g && g.coach && g.coach.backtrack ? 'BACKTRACK BAR ' + g.coach.backtrack.unit : 'BACKTRACK'; }, icon: 'undo',
    tip: 'Step back to the earliest bar with a clean path forward',
    when: () => { const g = A.fuxGrid ? /** @type {any} */ (A.fuxGrid('task')) : null; return !!(g && g.coach && g.coach.backtrack); },
    whyNot: () => 'No dead end needs backtracking right now', gen: () => ({}),
    run: () => /** @type {any} */ (A).fuxBacktrack ? /** @type {any} */ (A).fuxBacktrack() : [] },
  { id: 'lesson.hearFix', args: {}, label: 'HEAR FIX', icon: 'speaker',
    tip: 'Hear your note alongside a clean resolution without editing your line',
    when: () => { const g = A.fuxGrid ? /** @type {any} */ (A.fuxGrid('task')) : null; return !!(g && !g.ok && (g.issue || (g.coach && (g.coach.best || g.coach.backtrack)))); },
    whyNot: () => 'Write a note first to compare with a clean resolution', gen: () => ({}),
    run: () => { if (/** @type {any} */ (A).fuxHearFix) /** @type {any} */ (A).fuxHearFix(); } },
  { id: 'studio.apply', args: {}, label: 'USE ON SONG', icon: 'check',
    tip: 'Bring this studio\'s sound and rack back onto your active track (one undo step)',
    when: () => !!spec && !!U.room.id && !!U.room.prev && !U.room.busy,
    whyNot: () => 'Open a studio from your song to apply its sound back', gen: () => ({}),
    run: () => {
      endCompare();
      const srcTrackIdx = Math.max(0, Math.min((M.song.tracks || []).length - 1, U.room.track | 0));
      const srcTrack = M.song.tracks[srcTrackIdx];
      const srcPatch = srcTrack && srcTrack.patch ? JSON.parse(JSON.stringify(srcTrack.patch)) : null;
      const srcMicro = (M.song.micro || []).map(m => JSON.parse(JSON.stringify(m)));
      const roomTitle = U.room.title || 'STUDIO';
      leave(false);
      const targetTrack = U.track | 0; // (yours, now that you are back in your song)
      if (!srcPatch || !M.song.tracks[targetTrack]) return [];
      const ops = [];
      // Carry any referenced DSP-88 micro programs into the user's song
      if (srcMicro.length) {
        const curMicro = (M.song.micro || []).slice();
        const remap = new Map();
        for (const op of srcPatch.ops || []) {
          if (op.type === 'LIVE' && op.wave >= 0 && srcMicro[op.wave]) {
            if (!remap.has(op.wave)) { remap.set(op.wave, curMicro.length); curMicro.push(srcMicro[op.wave]); }
            op.wave = remap.get(op.wave);
          }
        }
        if (remap.size) ops.push(window.S88Ops.set(['micro'], curMicro));
      }
      ops.push(window.S88Ops.replaceSound(['tracks', targetTrack, 'patch'], srcPatch));
      Host.say('APPLIED ' + roomTitle + ' TO ' + (M.song.tracks[targetTrack].name || ('TRACK ' + (targetTrack + 1))));
      return ops;
    } },
  { id: 'studio.floppy', args: {}, label: 'FLOPPY', icon: 'save',
    tip: 'Export this studio as a shareable Studio Floppy PNG cartridge',
    when: () => !!spec && !!U.room.id && !U.room.busy,
    whyNot: () => 'No studio open', gen: () => ({}),
    run: async () => {
      const id = U.room.id, title = U.room.title || id;
      const src = await roomSource(id);
      if (!src) return null;
      const payload = JSON.stringify({ kind: 's88-studio-cartridge', version: 1, id, title, source: src });
      const PNG = /** @type {any} */ (window).S88PNG;
      const bytes = PNG && typeof PNG.encodeText === 'function' ? PNG.encodeText(payload, title) : new TextEncoder().encode(payload);
      if (Host.exportFile) {
        let b64 = '';
        for (let i = 0; i < bytes.length; i++) b64 += String.fromCharCode(bytes[i]);
        await Host.exportFile(id + '.studio.s88.png', typeof btoa === 'function' ? btoa(b64) : '', 'image/png');
      }
      Host.say('STUDIO FLOPPY READY: ' + title);
      return null;
    } },
]);
})();
