// RULES OF THE SONG: what is always so of it, whichever command was run. Each is data: an id, what it says in a sentence, how it
// looks (always: at every song; each: at every step), and cases that break it, so that a rule that cannot fail is found.
// Who runs them: tests/commands/rules.js (every command, tried aside), the walk (tests/command-walk.js), and any surface with
// C.strict on. A song that is moved to another platform must keep the same rules there.
'use strict';
/** @typedef {import('../../ui/lib/command-graph/index.js').Rule} Rule */
/** @typedef {{ S: any, O: any, M: any, aims(s: any): { at: string, kind: string, to: any }[], loose(s: any): string[], small(): any }} Env */

/** @param {Env} env @returns {Rule[]} */
module.exports = ({ S, O, M, aims, loose, small }) => {
  const numbered = (/** @type {any[]} */ l) => l.map((x, i) => /** @type {const} */ ([x, i]));
  /** a small song, spoiled @param {(s: any) => void} f */
  const spoilt = f => { const s = O.clone(small()); f(s); return s; };
  /** a step that leaves it spoiled @param {(s: any) => void} f */
  const makes = f => ({ before: { song: small() }, after: { song: spoilt(f) } });
  const fine = [{ before: { song: small() }, after: { song: small() } }];
  /** the first thing that is wrong, of a walk through the tracks @param {(t: any, at: string, k: number, s: any) => string | undefined} f */
  const ofTracks = f => (/** @type {any} */ { song }) => numbered(song.tracks).map(([t, k]) => f(t, `track ${k + 1}`, k, song)).find(Boolean);
  const ofPatterns = (/** @type {(p: any, at: string, t: any) => string | undefined} */ f) => ofTracks((t, at) => numbered(t.patterns).map(([p, k]) => f(p, `${at}, pattern ${k + 1}`, t)).find(Boolean));
  const ofNotes = (/** @type {(n: any, at: string, p: any, t: any) => string | undefined} */ f) => ofPatterns((p, at, t) => numbered(p.notes).map(([n, k]) => f(n, `${at}, note ${k + 1}`, p, t)).find(Boolean));
  /** the step changed the song @param {any} s */
  const moved = s => s.before.song !== s.after.song;
  /** the same of everything in front of and behind a step: only what the step made wrong is its own fault
   * @param {(s: any) => string[]} wrong @returns {Rule['each']} */
  const noMore = wrong => { /** @type {WeakMap<object, Set<string>>} the song that a run of steps begins from is asked once */ const had = new WeakMap(); return s => { if (!moved(s)) return; const now = wrong(s.after.song); if (!now.length) return true; let was = had.get(s.before.song); if (!was) had.set(s.before.song, was = new Set(wrong(s.before.song))); return now.find(x => !was.has(x)) || true; }; };
  /** the same of a track, which takes its faults along when it is moved or copied @param {(t: any) => string} wrong @returns {Rule['each']} */
  const noMoreOf = wrong => s => { if (!moved(s)) return; const was = s.before.song.tracks.filter(wrong), k = s.after.song.tracks.findIndex((/** @type {any} */ t) => wrong(t) && !was.some((/** @type {any} */ w) => O.equal(w.patterns, t.patterns) || w.name === t.name)); return k < 0 || `track ${k + 1} ${wrong(s.after.song.tracks[k])}`; };
  const twice = (/** @type {any[]} */ l) => l.find((x, i) => l.indexOf(x) !== i);
  const note = (/** @type {object} */ o) => M.note({ s: 0, n: 60, ...o });
  /** every number and word in the song that no file can hold @param {any} x @param {string} at @returns {string} */
  const unsaid = (x, at) => { if (!x || typeof x !== 'object' || !Object.isFrozen(x)) return unsaid_(x, at); if (said.has(x)) return ''; const w = unsaid_(x, at); if (!w) said.add(x); return w; };
  /** @type {WeakSet<object>} */ const said = new WeakSet();
  const unsaid_ = (/** @type {any} */ x, /** @type {string} */ at) => x === undefined ? at : typeof x === 'number' ? Number.isFinite(x) ? '' : at : typeof x === 'function' ? at
    : x && typeof x === 'object' ? (Object.entries(x).map(([k, v]) => v === undefined ? '' : unsaid(v, `${at}.${k}`)).find(Boolean) || '') : '';
  /** round from K by NEXT, back to K? @param {number} k @param {(k: number) => number | null | undefined} next */
  const round = (k, next) => { const seen = new Set(); let at = /** @type {number | null | undefined} */ (k); while (at != null && at >= 0 && !seen.has(at)) { seen.add(at); at = next(at); } return at === k; };
  const sizes = (/** @type {any} */ s) => JSON.stringify(s).length;

  return [
    // ---- it is a song, whole
    { id: 'song-fits-its-shape', says: 'The song is always one that the file and the engine take', each: noMore(s => S.validate(s)), breaks: [makes(s => { s.bpm = -3; }), makes(s => { s.scenes[0].pats[0] = 60; })], fits: fine },
    { id: 'song-saves-whole', says: 'A song saved and opened again is the same song',
      each: s => { if (!moved(s)) return; const song = s.after.song, back = S.readSong(JSON.parse(JSON.stringify(song))); return O.equal(back, song) || O.diff(song, back).slice(0, 3).map((/** @type {any} */ o) => o.path.join('.')).join(', '); },
      breaks: [makes(s => { s.bpm = 9999; })], fits: fine },
    { id: 'song-is-data', says: 'A song holds only what a file can hold: no NaN, no endless number, no function', each: s => !moved(s) || !unsaid(s.after.song, 'song') || unsaid(s.after.song, 'song'), breaks: [makes(s => { s.tracks[0].level = NaN; }), makes(s => { s.bpm = Infinity; }), makes(s => { s.band = { f() {} }; })], fits: fine },
    { id: 'song-is-not-written-in', says: 'A command gives a new song and leaves the one before as it was', each: s => s.was === undefined || JSON.stringify(s.before.song) === s.was, breaks: [/** @type {any} */ ({ ...makes(() => {}), was: '{}' })] },
    { id: 'nothing-points-at-nothing', says: 'Whatever names a track, a pattern, a part, a sound, a pad or an effect names one that is there', // (INSERT 1 to 3 are places of every strip, empty or not: a route there waits for an effect, as a cable in a socket does)
      each: noMore(s => loose(s).filter(x => !x.endsWith(' names no insert'))), breaks: [makes(s => { s.tracks[0].wordsFrom = 40; }), makes(s => { s.zones = [{ t: 9, lo: 0, hi: 127 }]; })], fits: fine },
    { id: 'one-act-does-not-blow-it-up', says: 'One act does not make a song four times as large, and a megabyte larger', each: s => !moved(s) || sizes(s.after.song) < 1e6 || sizes(s.after.song) < 4 * sizes(s.before.song) + 1e6, breaks: [makes(s => { s.note = 'x'.repeat(3e6); })], fits: fine },

    // ---- there is always something to play, and to stand on
    { id: 'there-is-a-track', says: 'A song always has a track', always: ({ song }) => song.tracks.length > 0, breaks: [makes(s => { s.tracks = []; })], fits: fine },
    { id: 'there-is-a-part', says: 'A song always has a part, and the one in front is there', always: ({ song }) => !!song.scenes[song.curScene], breaks: [makes(s => { s.scenes = []; }), makes(s => { s.curScene = 5; })], fits: fine },
    { id: 'a-track-has-a-pattern', says: 'A track always has a pattern, and the one it plays is there', always: ofTracks((t, at) => t.patterns[t.cur] ? '' : `${at} plays pattern ${t.cur + 1} of ${t.patterns.length}`), breaks: [makes(s => { s.tracks[0].patterns = []; }), makes(s => { s.tracks[1].cur = 9; })], fits: fine },
    { id: 'a-kit-has-drums', says: 'A track of drums always has a drum', always: ofTracks((t, at) => t.mode !== 3 || t.kit?.length ? '' : `${at} has no kit`), breaks: [makes(s => { s.tracks[0].mode = 3; s.tracks[0].kit = []; })], fits: fine },
    { id: 'a-voice-has-a-sound', says: 'A track that is played by keys always has a sound', always: ofTracks((t, at) => t.mode === 3 || t.mode === 4 || t.patch ? '' : `${at} has no sound`), breaks: [makes(s => { s.tracks[0].patch = null; })], fits: fine },
    { id: 'names-can-be-read', says: 'Every track and every part has a name that can be seen',
      always: ({ song }) => { const k = song.tracks.findIndex((/** @type {any} */ t) => !String(t.name).trim()), p = song.scenes.findIndex((/** @type {any} */ t) => !String(t.name).trim()); return k >= 0 ? `track ${k + 1} has no name` : p >= 0 ? `part ${p + 1} has no name` : true; },
      breaks: [makes(s => { s.tracks[0].name = ' '; }), makes(s => { s.scenes[0].name = ''; })], fits: fine },
    { id: 'one-id-one-thing', says: 'No two things of a kind have one id',
      each: noMore(s => Object.entries({ part: s.scenes, marker: s.markers, line: s.automation }).flatMap(([kind, l]) => { const id = twice((l || []).map((/** @type {any} */ x) => x.id)); return id === undefined ? [] : [`two of the kind ${kind} are ${id}`]; })),
      breaks: [makes(s => { s.scenes.push(s.scenes[0]); }), makes(s => { s.markers = [{ id: 'a', at: 0 }, { id: 'a', at: 4 }]; })], fits: fine },

    // ---- notes
    { id: 'notes-inside-their-pattern', says: 'A note is written inside its pattern. (One that was there, and that a shorter pattern hides, comes back with the length)',
      each: s => {
        if (!moved(s)) return; const at = (/** @type {any} */ n) => n.s; /* (the key may change while it is hidden) */
        for (const [k, t] of s.after.song.tracks.entries()) {
          const past = t.patterns.flatMap((/** @type {any} */ p, /** @type {number} */ j) => p.notes.filter((/** @type {any} */ n) => n.s < 0 || n.s >= ((t.mode === 3 && p.padSteps?.[n.n]) || p.len)).map((/** @type {any} */ n) => [j, n])); if (!past.length) continue;
          const was = new Set((s.before.song.tracks.find((/** @type {any} */ x) => x.name === t.name || x.patterns.length && x.patterns.length === t.patterns.length && x.patterns.every((/** @type {any} */ q, /** @type {number} */ i) => O.equal(q.notes, t.patterns[i].notes))) || s.before.song.tracks[k])?.patterns.flatMap((/** @type {any} */ p) => p.notes.map(at))), odd = past.find((/** @type {any} */ [, n]) => !was.has(at(n)));
          if (odd) return `track ${k + 1}, pattern ${odd[0] + 1} has a note past its end`;
        } },
      breaks: [makes(s => { const p = s.tracks[0].patterns[0]; p.notes = [note({ s: p.len })]; })], fits: fine },
    { id: 'notes-can-be-heard', says: 'A note has a length and a strength', always: ofNotes((n, at) => (n.l ?? 1) > 0 && (n.v ?? 100) > 0 ? '' : `${at} cannot be heard`), breaks: [makes(s => { s.tracks[0].patterns[0].notes = [note({ l: 0 })]; }), makes(s => { s.tracks[0].patterns[0].notes = [note({ v: 0 })]; })], fits: fine },
    { id: 'notes-are-keys', says: 'A note is one of the 128 keys', always: ofNotes((n, at) => Number.isInteger(n.n) && n.n >= 0 && n.n < 128 ? '' : `${at} is key ${n.n}`), breaks: [makes(s => { s.tracks[0].patterns[0].notes = [note({ n: 128 })]; }), makes(s => { s.tracks[0].patterns[0].notes = [note({ n: 60.5 })]; })], fits: fine },
    { id: 'no-note-twice', says: 'No note is written twice in one place: it would only be louder, and stay when one is deleted',
      each: noMore(s => s.tracks.flatMap((/** @type {any} */ t, /** @type {number} */ k) => t.patterns.flatMap((/** @type {any} */ p, /** @type {number} */ j) => twice(p.notes.map((/** @type {any} */ n) => JSON.stringify({ ...n, id: 0 }))) ? [`track ${k + 1}, pattern ${j + 1} has a note twice`] : []))),
      breaks: [makes(s => { s.tracks[0].patterns[0].notes = [note({}), note({})]; })], fits: fine },
    { id: 'drum-notes-hit-drums', says: 'A note written on a drum track is one of the pads it has. (A melody whose track becomes drums waits there, for when it is a melody again)', each: s => s.command === 'track.mode' || noMoreOf(t => t.mode === 3 && t.patterns.some((/** @type {any} */ p) => p.notes.some((/** @type {any} */ n) => n.n >= M.padsOf(t))) ? 'has notes on pads that are not there' : '')(s),
      breaks: [makes(s => { const t = s.tracks[0]; t.mode = 3; t.kit = [M.patch({})]; t.patterns[0].notes = [note({ n: 99 })]; })], fits: fine },

    // ---- time
    { id: 'parts-take-time', says: 'A part of the arrangement is at least a bar, and is played at least once', always: ({ song }) => (song.sections || []).every((/** @type {any} */ x) => x.bars >= 1 && (x.repeat ?? 1) >= 1), breaks: [makes(s => { s.sections = [{ scene: s.scenes[0].id, bars: 0, repeat: 1 }]; })], fits: fine },
    { id: 'points-in-order', says: 'The points of a line over the song are in order of time, and none is before the start',
      each: noMore(s => (s.automation || []).flatMap((/** @type {any} */ l) => l.points.some((/** @type {any} */ p, /** @type {number} */ k) => p.bar < 0 || k && p.bar < l.points[k - 1].bar) ? [`the line ${l.id} has points out of order`] : [])),
      breaks: [makes(s => { s.automation = [{ id: 'a1', points: [{ bar: 4, val: 0 }, { bar: 1, val: 1 }] }]; })], fits: fine },
    { id: 'points-in-range', says: 'A point of a line is between its bottom and its top', each: noMore(s => (s.automation || []).flatMap((/** @type {any} */ l) => l.points.some((/** @type {any} */ p) => !(p.val >= 0 && p.val <= 1)) ? [`the line ${l.id} leaves its range`] : [])), breaks: [makes(s => { s.automation = [{ id: 'a1', points: [{ bar: 0, val: 3 }] }]; })], fits: fine },
    { id: 'clips-take-time', says: 'A clip of sound has a length (0: all of its recording), and begins inside its recording and after the start of the song', each: noMore(s => s.tracks.flatMap((/** @type {any} */ t, /** @type {number} */ k) => (t.clips || []).some((/** @type {any} */ c) => c.at < 0 || (c.len ?? 0) < 0 || (c.from ?? 0) < 0) ? [`track ${k + 1} has a clip of less than no length, or before the start`] : [])),
      breaks: [makes(s => { s.tracks[0].clips = [{ media: 1, at: -1, from: 0, len: 10 }]; }), makes(s => { s.tracks[0].clips = [{ media: 1, at: 0, from: 0, len: -4 }]; })], fits: fine },

    // ---- where sound goes
    { id: 'no-sound-goes-in-a-ring', says: 'A group never sends its sound into itself, however far round', always: ({ song }) => { const b = song.buses || [], k = b.findIndex((/** @type {any} */ g, /** @type {number} */ i) => (g.out | 0) > 0 && round(i, j => (b[j]?.out | 0) - 1)); return k < 0 || `group ${k + 1} goes round to itself`; },
      breaks: [makes(s => { s.buses = [{ name: 'A', out: 2 }, { name: 'B', out: 1 }]; }), makes(s => { s.buses = [{ name: 'A', out: 1 }]; })], fits: [makes(s => { s.buses = [{ name: 'A', out: 2 }, { name: 'B', out: 0 }]; })] },
    { id: 'no-track-plays-itself', says: 'A track never plays into itself, sings its own words, or listens to itself by name, however far round', always: ofTracks((_, at, k, s) => ['playsInto', 'wordsFrom'].some(f => (s.tracks[k][f] ?? -1) >= 0 && round(k, j => s.tracks[j]?.[f])) ? `${at} comes round to itself` : ''),
      breaks: [makes(s => { s.tracks[0].playsInto = 1; s.tracks[1].playsInto = 0; }), makes(s => { s.tracks[0].wordsFrom = 0; })], fits: fine },
    { id: 'somebody-is-heard', says: 'Writing music never turns the music off',
      each: s => { if (!moved(s) || !/^(pattern|note|notes|roll|chord|lane|step|drums|beat|scene|section|marker)s?\./.test(s.command)) return; const heard = (/** @type {any} */ x) => x.tracks.some((/** @type {any} */ t) => !t.mute && t.level > 0) && (x.master ?? 1) > 0; return !heard(s.before.song) || heard(s.after.song); },
      breaks: [{ command: 'pattern.new', ...makes(s => { s.tracks.forEach((/** @type {any} */ t) => { t.mute = 1; }); }) }], fits: [{ command: 'track.mute', ...makes(s => { s.tracks.forEach((/** @type {any} */ t) => { t.mute = 1; }); }) }] },
    { id: 'what-is-moved-takes-its-names', says: 'When a track is put elsewhere or taken out, whatever named another track still names the same one. (A copy of the track with the table plays into that one)',
      each: s => { if (!moved(s) || !/^track\.(move|remove|dup)|^group\.remove$/.test(s.command)) return; const names = (/** @type {any} */ x) => aims(x).filter(a => a.kind === 'track' && a.to).map(a => a.at.replace(/\d+/g, '#') + ' ' + a.to.name); const was = names(s.before.song); return names(s.after.song).find(n => !was.includes(n) && !(/dup/.test(s.command) && / playsInto|\.playsInto /.test(n))) || true; },
      breaks: [{ command: 'track.move', before: { song: spoilt(s => { s.tracks[0].wordsFrom = 1; }) }, after: { song: spoilt(s => { s.tracks.push(O.clone(s.tracks[0])); s.tracks[2].name = 'NEW'; s.tracks[0].wordsFrom = 2; }) } }], fits: fine },
  ];
};
