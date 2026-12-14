// STELLATE 88: STUDIOS as rooms. A room is a curated corner of the machine, written in SPL (ui/spl/studios/NAME.spl,
// `use "room"`, its words in ui/spl/libraries/room.spl): the instruments and effects it chooses (a setup script run on
// a fresh song), a surface to play them through, a few big controls, and a lesson. The lesson is a loop of steps, each
// GOAL (what you are after), SHOW (the machine does it once while you listen, then puts it back), DO (your turn, every
// touch counted and the check watched as you go) and RECAP (what you did and the one idea to keep). The lesson can be
// switched off: the room stays, to play in. OPEN IN EDITOR keeps the room's song and goes to the full machine; LEAVE
// puts back the song you had.
//
// This file is logic only (no drawing): the commands (room.*), the lesson's state (U.room) and A.roomTiles, the list
// the STUDIOS page draws: these rooms, the loop studios (Acid, Pulse: their own player) and the editor studios.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, M = window.S88, U = window.S88State.U, Doc = window.S88Doc, Host = window.S88Host;
const L = window.S88L, P = window.S88Spl;

/** @typedef {{ do: string, members?: number[], from?: string, to?: string, module?: string, knob?: string, value?: number, n?: number, s?: number, ms?: number, bar?: number, text?: string }} RoomAction */
/** @typedef {{ hearing?: number[], bpm?: [string, number], swing?: [string, number], ran?: string, tuning?: string, cable?: string[], free?: string, knob?: string[], way?: string, value?: number, played?: number, passes?: boolean, slides?: number, accents?: number, changed?: number, all?: RoomCheck[] }} RoomCheck */
/** @typedef {{ goal: string, show?: RoomAction[], ask?: string, check?: RoomCheck, recap: string, phase?: number }} RoomStep */
/** @typedef {{ title: string, surface: string, genre?: string, tuning?: string, setup?: string, course?: string, track?: number, tempo?: number, steps?: boolean, start?: RoomAction[], knobs?: { module: string, knob: string, label: string }[], lesson: RoomStep[] }} RoomSpec */

/** @type {RoomSpec | null} */
let spec = null;

// ---- reading a room: as data, with no commands (its own library only)
/** @param {string} src @returns {Promise<RoomSpec>} */
A.readRoom = async (src, genre) => {
  const parsed = P.parse(src);
  if (!parsed.ok) throw Object.assign(Error(parsed.error || 'Check the room source.'), { line: parsed.line });
  // (a room is handed the genre you picked as `genre`: its record from the catalogue, read by genre-room.spl)
  const g = genreOf(genre || pickedGenre());
  const session = { vars: new Map(g ? [['genre', g]] : []), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const result = await P.run(src, { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => 'A room declares; it runs no commands.',
    lib: (/** @type {string} */ name) => name === 'room' || name === 'genre-room' ? A.splHost.lib(name) : null }, session);
  if (!result.ok) throw Object.assign(Error(result.error || 'Check the room source.'), { line: result.line });
  const room = /** @type {RoomSpec} */ (session.vars.get('room'));
  if (!room || typeof room.title !== 'string' || !Array.isArray(room.lesson)) throw Error('Declare let room with a title and a lesson.');
  if (!['rack', 'counterpoint', 'band'].includes(room.surface)) throw Error('Choose the surface "rack", "counterpoint" or "band".');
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
  g.who = A.band.bandOf(g).slice(1);
  g.chant = b.chantKind?.(g.name) || '';
  g.swingPercent = g.feel?.swing || 50 + Math.round(g.swing / 4);
  return g;
};
A.roomGenre = () => spec && spec.surface === 'band' ? genreOf(U.room.genre) : null;
/** a new song in the room's genre, at the band's seed @param {string} label */
const bandSong = async label => {
  const song = await A.bandMake(U.room.genre, U.band.seed, true);
  const step = spec?.lesson.find(s => s.check?.ran === 'room.another');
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
  A.setSong(song, null, { label });
};

// ---- the studios, as tiles: rooms first, then the loop studios and the editor studios
/** @typedef {{ id: string, kind: 'room' | 'loop' | 'editor', title: string, about: string, icon: string, tag: string }} RoomTile */
/** @returns {RoomTile[]} */
A.roomTiles = () => {
  const meta = (/** @type {string} */ id) => A.splMetadata['studios/' + id] || {};
  /** @type {RoomTile[]} */ const out = [];
  for (const id of A.splRooms || []) { const m = meta(id); out.push({ id, kind: 'room', title: String(m.title || id).toUpperCase(), about: String(m.about || ''), icon: String(m.icon || 'studioEast'), tag: 'LESSON' }); }
  for (const id of Object.keys(mine)) {
    const head = (/** @type {string} */ k) => { const m = new RegExp('^#\\s*@' + k + '\\s+(.*)$', 'm').exec(mine[id]); return m ? m[1].trim() : ''; };
    out.push({ id, kind: 'room', title: (head('title') || id).toUpperCase(), about: head('about'), icon: head('icon') || 'studioEast', tag: 'MINE' });
  }
  for (const id of A.splStudios || []) { const m = meta(id); out.push({ id, kind: 'loop', title: String(m.title || id).toUpperCase(), about: String(m.about || ''), icon: String(m.icon || 'studioAcid'), tag: 'LOOPS' }); }
  for (const c of A.editorStudios || []) out.push({ id: c.id, kind: 'editor', title: String(c.title).toUpperCase(), about: String(c.about || ''), icon: String(c.icon), tag: 'TOOLS' });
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
    if (A.playing()) C.exec('transport.stop');
    C.exec('arrange.locate', { bar: x.bar ?? 0 });
  } else C.exec('transport.play');
}

// ---- actions: a demonstration's, and a room's start
/** @param {RoomAction} x */
async function act(x) {
  if (x.do === 'say') { U.room.said = String(x.text || ''); return; }
  if (x.do === 'hear') {
    const on = (x.members || []).map(Number);
    if (U.room.phase === 'show') U.room.said = 'Now only ' + on.map(m => (A.band.ROLES[m] || '')).join(', ').toLowerCase() + '. Listen.';
    for (let m = 0; m < 4; ++m) {
      const t = M.song.band?.members?.[m] ?? m;
      if (M.song.tracks[t] && !!M.song.tracks[t].mute === on.includes(m)) C.exec('track.mute', { t });
    }
    return;
  }
  if (x.do === 'bpm' || x.do === 'swing') {
    if (U.room.phase === 'show') U.room.said = (x.do === 'bpm' ? 'Tempo to ' + x.value + '.' : 'Swing to ' + x.value + '%.') + ' Listen.';
    C.exec(x.do === 'bpm' ? 'song.bpm' : 'song.swing', { value: +(x.value || 0) }); return;
  }
  if (x.do === 'another') { if (U.room.phase === 'show') U.room.said = M.song.band?.study ? 'The same score with a different touch. Listen.' : 'A new song from the same rules. Listen.'; U.band.seed = U.band.seed % 9999 + 1; await bandSong('ANOTHER'); return; }
  if (x.do === 'tune') { // (a tuning by name: the song's, as TUNING on CHORDS sets it; its name said while shown)
    const k = tuningIndex(x.text); if (k < 0) return;
    if (U.room.phase === 'show') U.room.said = 'Tuning the song to ' + window.S88D.TUNINGS[k].name + '. Listen.';
    C.exec('song.tuning', { value: k }); return;
  }
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  if (U.room.phase === 'show') U.room.said = x.do === 'patch' ? 'Patching ' + x.from + ' into ' + x.to + '.' : x.do === 'unpatch' ? 'Pulling the cable out of ' + x.to + '.' :
    x.do === 'knob' ? 'Turning ' + x.module + ' ' + x.knob + ' to ' + x.value + '.' : x.do === 'note' ? 'Playing ' + names[(x.n | 0) % 12] + (((x.n | 0) / 12 | 0) - 1) + '. Listen.' : x.do === 'play' ? 'Playing the pattern. Listen.' : x.do === 'step' ? (x.n ? 'Step ' + ((x.s | 0) + 1) + ': ' + names[(x.n | 0) % 12] + (((x.n | 0) / 12 | 0) - 1) + '.' : 'A rest on step ' + ((x.s | 0) + 1) + '.') :
    x.do === 'slide' ? 'Sliding into step ' + ((x.s | 0) + 1) + '.' : x.do === 'accent' ? 'Accenting step ' + ((x.s | 0) + 1) + '.' : U.room.said;
  U.room.focus = x.do === 'patch' ? [String(x.from), String(x.to)] : x.do === 'unpatch' ? [String(x.to)] : x.do === 'knob' ? [String(x.module) + ' ' + String(x.knob)] : x.do === 'step' || x.do === 'slide' || x.do === 'accent' ? ['STEP ' + (x.s | 0)] : U.room.focus;
  if (x.do === 'note' || x.do === 'play') {
    const ms = Math.max(100, Math.min(8000, +(x.ms || 800)));
    if (x.do === 'note') { const t = U.room.track, n = x.n | 0; try { if (M.start) M.start(); M.noteOn(t, n, 104); } catch (e) { /* no engine */ } await wait(ms); try { M.noteOff(t, n); } catch (e) { /* no engine */ } }
    else { playPassage(x); await wait(ms); C.exec('transport.stop'); }
    return;
  }
  if (x.do === 'step' || x.do === 'slide' || x.do === 'accent') {
    if (U.track !== U.room.track) A.selectTrack(U.room.track);
    const s = x.s | 0, p = A.roomPattern(), has = !!p && p.notes.some((/** @type {Note} */ q) => q.s === s);
    if (x.do === 'step') { if (!x.n) { if (has) C.exec('step.gate', { s }); } else C.exec('step.pitch', { s, n: x.n | 0 }); }
    else if (x.do === 'slide') C.exec('step.slide', { s });
    else { C.exec('step.accent', { s }); const on = A.roomPattern().notes.find((/** @type {Note} */ q) => q.s === s); if (on) C.exec('step.velocity', { s, v: on.a ? 127 : 92 }); }
    return;
  }
  selectRack();
  if (x.do === 'patch') { const a = jackOf(String(x.from), 'out'), b = jackOf(String(x.to), 'in'); if (a && b) C.exec('design.wire', { from: a.node, out: a.port, to: b.node, in: b.port }); }
  else if (x.do === 'unpatch') { const b = jackOf(String(x.to), 'in'); if (b) C.exec('design.unwire', { to: b.node, in: b.port }); }
  else if (x.do === 'knob') { const k = knobOf(String(x.module), String(x.knob)); if (k) C.exec('design.param', { id: k.node, name: k.param, value: Math.max(k.min, Math.min(k.max, +(x.value || 0))) }); }
}
const wait = (/** @type {number} */ ms) => new Promise(res => setTimeout(res, ms));

/** a built-in tuning by name (EQUAL the first), -1 if none @param {unknown} name */
const tuningIndex = name => window.S88D.TUNINGS.findIndex((/** @type {{ name: string }} */ t) => t.name === String(name || '').toUpperCase());

// ---- checks
/** @param {RoomCheck | undefined} c @returns {boolean} */
const met = c => {
  if (!c) return true;
  if (c.all) return c.all.every(met);
  if (c.hearing) { const on = c.hearing.map(Number); for (let m = 0; m < 4; ++m) { const tr = M.song.tracks[M.song.band?.members?.[m] ?? m]; if (tr && !tr.mute !== on.includes(m)) return false; } return true; }
  if (c.bpm) return c.bpm[0] === 'below' ? M.song.bpm < c.bpm[1] : M.song.bpm > c.bpm[1];
  if (c.swing) { const sw = +(M.song.swing || 50); return c.swing[0] === 'below' ? sw < c.swing[1] : sw > c.swing[1]; }
  if (c.ran) return U.room.ran.includes(c.ran);
  if (c.tuning != null) { const want = String(c.tuning).toUpperCase(), t = /** @type {{ name?: string } | null} */ (M.song.tuning); return want === 'EQUAL' ? !t : !!t && String(t.name || '').toUpperCase() === want; }
  if (c.cable) return hasCable(c.cable[0], c.cable[1]);
  if (c.free) { const b = jackOf(c.free, 'in'); return !!b && !A.rackOf(rackGraph(), 'VOICE').cables.some(x => x.to.node === b.node && x.to.port === b.port); }
  if (c.knob) { const k = knobOf(c.knob[0], c.knob[1]); return !!k && (c.way === 'below' ? k.value < +(c.value || 0) : k.value > +(c.value || 0)); }
  if (c.played != null) return U.room.keys >= c.played;
  if (c.slides != null || c.accents != null) { const p = A.roomPattern(), ns = p ? p.notes : []; return c.slides != null ? ns.filter((/** @type {Note} */ q) => q.g).length >= c.slides : ns.filter((/** @type {Note} */ q) => q.a).length >= +(c.accents || 0); }
  if (c.changed != null) { const now = new Set(stepsOf()), was = new Set(base), at = new Set(); for (const k of [...now, ...was]) if (now.has(k) !== was.has(k)) at.add(k.split(':')[0]); return at.size >= c.changed; }
  if (c.passes) { const co = A.course && A.course(); return !!co && !!co.passed; }
  return false;
};
A.roomMet = () => { const s = A.roomStep(); return !!s && met(s.check || (s.phase ? { passes: true } : undefined)); };

// every command run while it is your turn is a touch; the keys you play are counted (the check `played`)
C.watchers.push((/** @type {string} */ id, /** @type {CommandArgs} */ a) => {
  if (!U.room.id || U.room.busy) return;
  if (U.room.phase !== 'do') { if (!/^(room\.|go\.|transport\.|menu\.|view\.|keys\.)/.test(id)) U.room.moves++; return; } // (a move made off your turn: the room may name what you found)
  if (id === 'keys.play') { if (a && (a.on || a.tap)) U.room.keys++; return; }
  if (id === 'transport.play' || (id === 'arrange.locate' && M.song.band?.study)) { U.room.keys++; return; }
  if (!U.room.ran.includes(id)) U.room.ran.push(id); // (the check `ran`: a command you used this turn)
  if (/^(room\.|go\.|transport\.|menu\.|view\.)/.test(id) || id === 'step.velocity') return; // (an accent's velocity rides with it: one touch)
  U.room.touches++; if (id === 'edit.undo') U.room.undos++;
});

/** the step done: on to its recap, with what it took */
A.roomTick = () => {
  if (spec && U.room.id && !U.room.busy && U.room.phase !== 'do' && U.room.phase !== 'show' && U.room.moves !== scanned) { scanned = U.room.moves; notice(); }
  if (!spec || !U.room.id || !U.room.lesson || U.room.phase !== 'do' || U.room.busy) return;
  if (!U.room.touches && !U.room.keys) return; // (met before you did anything, as a step tried during GOAL leaves it, is not yet done: your turn needs a move)
  if (!A.roomMet()) return;
  const secs = Math.round((Date.now() - U.room.t0) / 1000);
  U.room.stats[U.room.step] = { touches: U.room.touches, secs };
  U.room.done[U.room.step] = true; U.room.phase = 'recap'; U.room.found = 0; save();
  Host.say('DONE: ' + spec.lesson[U.room.step].goal.toUpperCase());
};

/** the bricoleur's way in: you tried something on your own, off the lesson's turn, and it is what a step teaches.
 * The room names it (YOU FOUND THIS YOURSELF), counts the step done and, with the lesson showing, opens its recap */
let scanned = 0, pre = /** @type {Set<number>} */ (new Set());
function notice() {
  if (!spec || !U.room.moves) return;
  const k = spec.lesson.findIndex((st, i) => !U.room.done[i] && !pre.has(i) && st.check && st.check.played == null && !st.check.passes && met(st.check));
  if (k < 0) return;
  const st = spec.lesson[k];
  U.room.done[k] = true; U.room.stats[k] = { touches: U.room.moves, secs: 0 };
  if (U.room.lesson) Object.assign(U.room, { step: k, phase: 'recap', found: 1, finished: 0 });
  save(); Host.say('YOU FOUND IT YOURSELF: ' + st.goal.toUpperCase());
}

// ---- progress, kept between visits
const KEY = 's88.rooms';
/** @type {Record<string, { done: boolean[], step: number }>} */
let kept = {};
try { kept = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) || '{}') || {}; } catch (e) { kept = {}; }
/** where a room's progress is kept: a band room's, a genre at a time */
const progressId = () => U.room.genre && spec && spec.surface === 'band' ? U.room.id + ':' + U.room.genre : U.room.id;
const save = () => { if (!U.room.id) return; kept[progressId()] = { done: U.room.done.slice(), step: U.room.step }; try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) { /* private mode */ } };
A.roomProgress = (/** @type {string} */ id) => { const k = kept[id]; if (k) return k.done.filter(Boolean).length; return Object.keys(kept).filter(x => x.startsWith(id + ':') && kept[x].done.some(Boolean)).length; }; // (a band room: the genres you began)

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
A.roomTakes = (/** @type {string} */ id) => (takes[id] || []).length;
A.roomDropTakes = (/** @type {string} */ id) => { delete takes[id]; try { localStorage.setItem(TAKES, JSON.stringify(takes)); } catch (e) { /* private mode */ } };

// ---- going to a step
/** @param {number} k */
async function goStep(k) {
  if (!spec) return;
  U.room.step = Math.max(0, Math.min(spec.lesson.length - 1, k)); U.room.phase = 'goal'; U.room.said = ''; U.room.found = 0; U.room.hDo = Doc.history.length;
  const s = spec.lesson[U.room.step];
  if (spec.surface === 'counterpoint' && s.phase) {
    const co = A.course && A.course();
    if (co && co.at !== s.phase - 1) { try { U.room.busy++; await C.exec('course.visit', { phase: s.phase, cantus: 1 }); } finally { U.room.busy--; } }
    U.course.open = 0;
  }
  save();
}
function beginDo() { Object.assign(U.room, { phase: 'do', ran: [], t0: Date.now(), touches: 0, undos: 0, keys: 0, said: '', hDo: Doc.history.length, found: 0 }); base = stepsOf(); if (spec && spec.surface === 'counterpoint') { C.exec('course.show', { which: 'task' }); U.course.open = 0; } }

// ---- opening and leaving
/** @param {string} id */
/** @param {string} id @param {boolean} [fresh] build the room anew, not from your last take */
async function open(id, fresh = false) {
  const tile = A.roomTiles().find(t => t.id === id); if (!tile) return;
  if (tile.kind === 'loop') { const src = await L.fetchText('spl/studios/' + id + '.spl'); if (src && Host.openStudio) { const s = await A.readStudio(src); Host.openStudio(s.title, src); } return; }
  if (tile.kind === 'editor') { A.openEditorStudio?.(id); return; }
  const src = await roomSource(id); if (!src) { Host.say('NO STUDIO ' + id.toUpperCase()); return; }
  const genre = (genreOf(pickedGenre()) || { name: '' }).name;
  const room = await A.readRoom(src, genre);
  const prev = U.room.id ? U.room.prev : JSON.stringify(M.song);
  U.room.genre = room.surface === 'band' ? String(room.genre || genre) : '';
  const take = !fresh && room.surface === 'rack' ? (takes[id] || [])[0] : null;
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
      for (const x of room.start || []) await act(x);
      if (A.selectTrack) A.selectTrack(U.room.track);
    } else if (room.surface === 'band') {
      await bandSong('THE ' + U.room.genre); Object.assign(U.room, { track: room.track || 0, prog: -1 });
      for (const x of room.start || []) await act(x);
    } else {
      await C.exec('course.open', { name: room.course || 'counterpoint' });
      U.course.open = 0; Object.assign(U.room, { prog: -1 });
    }
    A.resetHistory();
  } finally { U.room.busy--; }
  spec = room;
  const k = kept[room.surface === 'band' ? id + ':' + U.room.genre : id];
  Object.assign(U.room, { id, title: room.title, prev, done: k ? k.done.slice() : [], stats: [], finished: 0, take: take ? 1 : 0, moves: 0 });
  opened = JSON.stringify(M.song); base = stepsOf(); scanned = 0; U.room.hDo = 0;
  pre = new Set(room.lesson.map((st, i) => st.check && met(st.check) ? i : -1).filter(i => i >= 0)); // (met as it opens: not something you found)
  await goStep(k ? Math.min(k.step, room.lesson.length - 1) : 0);
  if (room.surface === 'rack') selectRack();
  C.exec('go.studios');
}
function leave(keep = false) {
  const kept1 = keepTake(), prev = U.room.prev, surface = spec && spec.surface;
  if (kept1 && !keep) Host.say('YOUR TAKE IS KEPT: ' + U.room.title + ' OPENS ON IT NEXT TIME');
  if (surface === 'counterpoint' && A.course && A.course()) C.exec('course.stop');
  spec = null; Object.assign(U.room, { id: '', title: '', genre: '', prev: null, phase: 'goal', busy: 0 });
  if (!keep && prev) A.setSong(prev);
}

C.defs('studios', [
  { id: 'room.open', args: { name: 'str' }, label: (c, a) => String(a.name || 'A STUDIO').toUpperCase(), icon: 'studioEast',
    tip: (c, a) => { const t = A.roomTiles().find(x => x.id === a.name); return t ? t.title + ': ' + t.about : 'Open a studio'; },
    when: (c, a) => A.roomTiles().some(t => t.id === a.name), whyNot: (c, a) => 'No studio called ' + String(a.name || ''), gen: () => ({ name: (A.splRooms || [])[0] || 'east-coast' }),
    run: async (c, a) => { await open(String(a.name)); return null; } },
  { id: 'room.leave', args: {}, label: 'LEAVE', icon: 'left', tip: 'Leave the studio and put back the song you had. What you made here is kept: the studio opens on it next time', when: () => !!U.room.id, whyNot: () => 'No studio open', gen: () => ({}),
    run: () => { leave(false); } },
  { id: 'room.edit', args: {}, label: 'OPEN IN EDITOR', icon: 'pencil', tip: 'Keep this song and open it in the full machine', when: () => !!U.room.id, whyNot: () => 'No studio open', gen: () => ({}),
    run: () => { const rack = spec && spec.surface === 'rack' && !spec.steps, ns = (A.roomPattern()?.notes || []).map((/** @type {Note} */ q) => q.n);
      const band = !!spec && spec.surface === 'band';
      leave(true); if (rack) { selectRack(); C.exec('go.design'); return; }
      if (band) { C.exec('go.arrange'); return; }
      C.exec('go.notes'); if (ns.length) U.roll.scroll = Math.max(0, Math.min(...ns) - 3); } }, // (a room with a sequencer made a line: on to its notes, in view)
  { id: 'room.fresh', args: {}, label: 'START FRESH', icon: 'new', tip: 'Build the studio anew. Your take is kept: LEAVE and come back for it',
    when: () => !!U.room.id && !!spec && spec.surface === 'rack' && !U.room.busy, whyNot: () => 'No studio with a take open', gen: () => ({}),
    run: async () => { const id = U.room.id; keepTake(); const prev = U.room.prev; spec = null; U.room.id = ''; await open(id, true); U.room.prev = prev; return null; } },
  { id: 'room.hear', args: { which: 'str' }, label: (c, a) => a.which === 'before' ? 'HEAR BEFORE' : 'HEAR AFTER', icon: 'play',
    tip: (c, a) => a.which === 'before' ? 'Hear it as it was before this step, then it comes back as you left it' : 'Hear it as you left it',
    when: () => !!spec && spec.surface === 'rack' && U.room.phase === 'recap' && !U.room.busy, whyNot: () => 'Nothing to compare yet', gen: () => ({ which: 'before' }),
    run: async (c, a) => {
      U.room.busy++; let back = 0;
      try {
        if (a.which === 'before') while (Doc.history.length > (U.room.hDo | 0) && Doc.canUndo()) { A.undo(); back++; }
        U.room.said = a.which === 'before' ? 'BEFORE' : 'AFTER';
        if (spec && spec.steps) await act({ do: 'play', ms: 4000 });
        else for (const n of [36, 43, 48]) await act({ do: 'note', n, ms: 700 });
      } finally { for (; back > 0 && A.canRedo(); back--) A.redo(); U.room.said = ''; U.room.busy--; }
      return null; } },
  { id: 'room.counts', args: {}, label: 'HOW IT WENT', icon: 'check', on: () => !!U.room.counts, tip: 'Show or hide the touches and seconds each step took. Nobody else sees them.',
    when: () => !!U.room.id, whyNot: () => 'No studio open', gen: () => ({}), run: () => { U.room.counts = U.room.counts ? 0 : 1; } },
  { id: 'room.copy', args: {}, label: 'MAKE YOUR OWN', icon: 'pencil', tip: 'Copy this studio\'s script into the editor. Change it, then RUN to open it as a studio of yours',
    when: () => !!U.room.id && !U.room.busy, whyNot: () => 'No studio open', gen: () => ({}),
    run: async () => {
      const src = await roomSource(U.room.id); if (!src) return null;
      leave(false);
      if (!A.splEdit) return null;
      A.splEdit(yours(src), 'studios/' + mineId(yours(src).match(/^\s*title:\s*"([^"]*)"/m)?.[1] || 'mine'));
      Host.say('YOUR COPY: CHANGE IT, THEN RUN TO OPEN IT AS YOUR STUDIO'); return null; } },
  { id: 'room.lesson', args: {}, label: 'LESSON', icon: 'mCOURSE', on: () => !!U.room.lesson, tip: 'Show or hide the lesson. The studio stays as it is.', when: () => !!U.room.id, whyNot: () => 'No studio open', gen: () => ({}),
    run: () => { U.room.lesson = U.room.lesson ? 0 : 1; } },
  { id: 'room.show', args: {}, label: 'SHOW ME', icon: 'play', tip: 'Watch and listen while the studio does this step once', when: () => !!A.roomStep() && !U.room.busy, whyNot: () => 'Nothing to show', gen: () => ({}),
    run: async () => {
      const s = A.roomStep(); if (!s || !spec) return null;
      U.room.phase = 'show'; U.room.busy++;
      try {
        if (spec.surface === 'counterpoint') { U.course.open = 0; C.exec('course.show', { which: 'example' }); C.exec('course.hear', { which: 'example' }); await wait(4000); C.exec('transport.stop'); }
        else {
          const h0 = Doc.history.length;
          for (const x of s.show || []) { await act(x); await wait(450); }
          await wait(500);
          while (Doc.history.length > h0 && Doc.canUndo()) A.undo(); // (put back what the demonstration changed)
          U.room.focus = [];
        }
      } finally { U.room.busy--; }
      beginDo(); return null; } },
  { id: 'room.try', args: {}, label: 'MY TURN', icon: 'hand', tip: 'Skip the demonstration and try it yourself', when: () => !!A.roomStep() && !U.room.busy && U.room.phase !== 'do', whyNot: () => 'Already your turn', gen: () => ({}),
    run: () => { beginDo(); } },
  { id: 'room.next', args: {}, label: 'NEXT', icon: 'right', tip: 'On to the next step', when: () => !!spec && !U.room.busy, whyNot: () => 'No studio open', gen: () => ({}),
    run: async () => { if (!spec) return null; if (U.room.step >= spec.lesson.length - 1) { U.room.finished = 1; U.room.phase = 'recap'; return null; } await goStep(U.room.step + 1); return null; } },
  { id: 'room.back', args: {}, label: 'BACK', icon: 'left', tip: 'Back to the step before', when: () => !!spec && U.room.step > 0 && !U.room.busy, whyNot: () => 'At the first step', gen: () => ({}),
    run: async () => { await goStep(U.room.step - 1); return null; } },
  { id: 'room.step', args: { k: 'int' }, label: (c, a) => 'STEP ' + ((a.k | 0) + 1), icon: 'right', tip: (c, a) => { const s = spec && spec.lesson[a.k | 0]; return s ? s.goal : 'A step'; },
    when: (c, a) => !!spec && Number.isInteger(a.k) && a.k >= 0 && a.k < spec.lesson.length && !U.room.busy, whyNot: () => 'No such step', gen: () => ({ k: 0 }),
    run: async (c, a) => { U.room.finished = 0; await goStep(a.k | 0); return null; } },
  { id: 'room.play', args: {}, label: () => A.playing() ? 'STOP' : 'PLAY', icon: 'play', tip: 'Play the room\'s pattern round and round, or stop it', when: () => !!U.room.id, whyNot: () => 'No studio open', gen: () => ({}),
    run: () => { if (A.playing()) C.exec('transport.stop'); else { if (U.track !== U.room.track) A.selectTrack(U.room.track); playPassage(U.room.lesson ? A.roomStep()?.show?.find(x => x.do === 'play') : undefined); } } },
  { id: 'room.genre', args: { name: 'str' }, label: (c, a) => String(a.name || 'A GENRE'), icon: 'pBand', tip: (c, a) => 'Learn ' + String(a.name || 'a genre') + ' here: a new lesson, written from its rules',
    when: (c, a) => !!spec && spec.surface === 'band' && !U.room.busy && !!A.band.genres().find(g => g.name === a.name), whyNot: () => 'Open the Genres studio and name a genre',
    gen: () => { const list = A.band.genres(); return list.length ? { name: list[Math.floor(Math.random() * list.length)].name } : null; },
    run: async (c, a) => {
      picked = String(a.name); try { localStorage.setItem(GENRE, picked); } catch (e) { /* private mode */ }
      const id = U.room.id, prev = U.room.prev; spec = null; U.room.id = ''; await open(id, true); U.room.prev = prev; return null; } },
  { id: 'room.another', args: {}, label: 'ANOTHER', icon: 'dice', tip: () => 'A new ' + U.room.genre + ' song from the same rules, at the next seed',
    when: () => !!spec && spec.surface === 'band' && !U.room.busy, whyNot: () => 'No genre studio open', gen: () => ({}),
    run: async () => { U.band.seed = U.band.seed % 9999 + 1; await bandSong('ANOTHER'); if (U.room.phase === 'do') { C.exec('transport.play'); } return null; } },
  { id: 'room.check', args: {}, label: 'CHECK', icon: 'check', tip: 'Check your line against the rules', when: () => !!spec && spec.surface === 'counterpoint' && U.room.phase === 'do', whyNot: () => 'Nothing to check', gen: () => ({}),
    run: () => { U.room.tries++; C.exec('course.check'); U.course.open = 0; } },
]);
})();
