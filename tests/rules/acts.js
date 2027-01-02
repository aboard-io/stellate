// RULES OF EVERY ACT: what is owed to the person whoever asked for it, whatever it was. They look at a step: the command, what
// it was given, the song and the screen's state before and after, what was said, and (tried aside: C.engine.trial) what undo and
// redo gave, and what came of the same again. See tests/rules/song.js for how a rule is written.
'use strict';
/** @typedef {import('../../ui/lib/command-graph/index.js').Rule} Rule */
/** @param {import('./song.js').Env & { where(a: any, b: any): string[], shape(ui: any): string[], pages(): string[] }} env @returns {Rule[]} */
module.exports = ({ O, M, where, shape, pages, small }) => {
  const song = small(), ui = { page: pages()[0], track: 0, pad: 0, op: 0, roll: { sel: [] } };
  /** @param {(s: any) => void} f */ const other = f => { const s = O.clone(song); f(s); return s; };
  /** a step that changes the song, or the screen @param {(s: any) => void} f @param {(u: any) => void} [g] */
  const makes = (f, g) => { const u = O.clone(ui); g?.(u); return { ok: true, changed: true, before: { song, ui }, after: { song: other(f), ui: u } }; };
  const still = { ok: true, before: { song, ui }, after: { song, ui } };
  const moved = (/** @type {any} */ s) => s.before.song !== s.after.song && !O.equal(s.before.song, s.after.song);
  /** what is another one each time, and must be: whose song it is, and which process a plug-in runs in */ const NEW = /^id$|(^|\.)uid$/;
  /** what was said, without the lines that are a drawing: a row of drums is read at a glance @param {string} [said] */ const prose = said => (said ?? '').split('\n').filter(l => !/[x.|_~-]{8}/.test(l)).join('\n');
  /** where a path of the song is, with a star for each number @param {string} p */ const starred = p => p.replace(/\.\d+(?=\.|$)/g, '.*');
  /** notes that follow the chords, by hand or in chalk, are written again when those move: nobody has to say so */ const FOLLOWS = /^tracks\.\*\.patterns\.\*\.(drawn|notes)\b/;
  /** whether a place that changed is one that it said @param {string} p @param {string[]} said */
  const among = (p, said) => FOLLOWS.test(p) && said.some(w => /^progs?$/.test(w)) || said.some(w => { const a = p.split('.'), b = w.split('.'); return b.every((x, i) => i >= a.length || x === '*' || x === a[i] || /^\d+$/.test(x) && a[i] === '*'); });
  const own = (/** @type {any} */ o) => ({ writes: [], id: 'x.y', ...o });
  const value = (/** @type {any} */ s) => s.args?.value;
  const ui2 = (/** @type {(u: any) => void} */ g) => makes(() => {}, g);

  return [
    // ---- it does what it says it does, and nothing else
    { id: 'changes-what-it-says', says: 'A command changes only the places of the song that it says it writes',
      each: s => { if (!s.own?.writes || !s.ok || !moved(s)) return; const odd = where(s.before.song, s.after.song).map(starred).find(p => !among(p, s.own.writes)); return !odd || `it changes ${odd}, and says it writes ${s.own.writes.join(', ') || 'nothing'}`; },
      breaks: [{ ...makes(s => { s.bpm = 90; }), own: own({}) }, { ...makes(s => { s.bpm = 90; }), own: own({ writes: ['tracks.*.level'] }) }], fits: [{ ...makes(s => { s.bpm = 90; }), own: own({ writes: ['bpm'] }) }, { ...makes(s => { s.tracks[1].level = 3; }), own: own({ writes: ['tracks.*.level'] }) }] },
    { id: 'keeps-to-its-track', says: 'What is done to one track leaves the others as they sound',
      each: s => { const t = s.args?.t; if (!Number.isInteger(t) || !s.ok || !moved(s) || s.before.song.tracks.length !== s.after.song.tracks.length || /\.(move|swap|copy|link|send|sendTo|split|join|paste)/.test(s.command)) return;
        const odd = where(s.before.song, s.after.song).find(p => /^tracks\.\d+\.(patch|kit|patterns|inserts|level|pan|mute|lyric)(\.|$)/.test(p) && +p.split('.')[1] !== t && (s.args.to ?? t) !== +p.split('.')[1]); return !odd || `track ${t + 1} was meant, and ${odd} changed`; },
      breaks: [{ ...makes(s => { s.tracks[1].level = 3; }), args: { t: 0 } }], fits: [{ ...makes(s => { s.tracks[1].level = 3; }), args: { t: 1 } }] },
    { id: 'a-value-is-what-was-asked', says: 'A value that is set is the value that was asked for, or the nearest there is, and is read back so',
      each: s => s.reads === undefined || s.reads.same || `it was given ${JSON.stringify(s.reads.asked)}, and reads ${JSON.stringify(s.reads.is)}`, breaks: [/** @type {any} */ ({ ok: true, reads: { same: false, asked: 4, is: 0 } })], fits: [/** @type {any} */ ({ ok: true, reads: { same: true, asked: 4, is: 4 } })] },
    { id: 'the-same-value-twice-is-once', says: 'To set a value again changes nothing more',
      each: s => value(s) === undefined || !s.again?.ok || !(s.own?.value || s.own?.place) || O.equal(s.after.song, s.again.after.song), breaks: [{ ...makes(s => { s.bpm = 90; }), args: { value: 9 }, own: own({ place: 'bpm' }), again: { ok: true, after: { song } } }], fits: [{ ...still, args: { value: 9 }, own: own({ place: 'bpm' }), again: { ok: true, after: { song } } }] },
    { id: 'a-switch-goes-back', says: 'A switch thrown twice is where it was',
      each: s => { const l = s.lit; return !l || l[0] !== l[1] && l[0] === l[2] || `it was ${l.map((/** @type {boolean} */ x) => x ? 'on' : 'off').join(', then ')}`; }, breaks: [/** @type {any} */ ({ ok: true, lit: [false, true, true] }), /** @type {any} */ ({ ok: true, lit: [true, true, true] })], fits: [/** @type {any} */ ({ ok: true, lit: [false, true, false] })] },
    { id: 'the-same-asked-is-the-same-done', says: 'The same command on the same song does the same: what is thrown by dice is an argument',
      each: s => s.twin === undefined || where(s.after.song, s.twin).filter(p => !NEW.test(p)).slice(0, 2).join(', ') || true, breaks: [/** @type {any} */ ({ ...makes(s => { s.bpm = 90; }), twin: song })], fits: [/** @type {any} */ ({ ...still, twin: song })] },
    { id: 'what-it-needs-is-enough', says: 'A command that cannot be done says what would make it possible, and that does',
      each: s => s.way === undefined || s.way === 'ok' || `after what it needs: ${s.way}`, breaks: [/** @type {any} */ ({ ok: false, why: 'No', way: 'Still no' })], fits: [/** @type {any} */ ({ ok: false, why: 'No', way: 'ok' })] },

    // ---- what is said
    { id: 'said-in-a-breath', says: 'What is said can be read at a glance: two hundred letters at most, and not a list of data. (A command that only tells something may take longer over it)', each: s => !/^\s*[[{]/.test(s.said ?? '') && prose(s.said).length <= (s.changed === false ? 2000 : 200) && (s.why ?? '').length <= 200 || `${(prose(s.said) || s.why || '').length} letters`, breaks: [{ ok: true, changed: true, said: 'so '.repeat(100) }, { ok: false, why: '{"a":1}'.repeat(40) }, { ok: true, said: '{"a":1}' }], fits: [{ ok: true, said: 'Saved' }] },
    { id: 'no-is-for-a-person', says: 'A refusal speaks of the music, not of the machine: no name of a command, a file or a field',
      each: s => s.ok || !/\b[a-z]+\.[a-z]+[A-Z]?\w*\b(?!\s*(com|org))|\b(null|undefined|true|false|index|args?|argument|boolean|integer)\b/.test(s.why ?? '') || `it says "${s.why}"`, breaks: [{ ok: false, why: 'run track.add first' }, { ok: false, why: 'index out of range' }], fits: [{ ok: false, why: 'Choose a note first' }] },
    { id: 'no-is-not-a-shrug', says: 'A refusal says what is missing or what to choose, in more than two words', each: s => s.ok || (s.why ?? '').trim().split(/\s+/).length >= 3 || `it says only "${s.why}"`, breaks: [{ ok: false, why: 'Cannot' }], fits: [{ ok: false, why: 'The pattern is empty' }] },

    // ---- where one is
    { id: 'the-track-in-front-is-there', says: 'The track in front, its pad and its operator are always there',
      always: ({ song: s, ui: u }) => !s || !u ? true : !s.tracks[u.track] ? `track ${u.track + 1} of ${s.tracks.length} is in front` : s.tracks[u.track].mode === 3 && !(u.pad >= 0 && u.pad < M.padsOf(s.tracks[u.track])) ? `pad ${u.pad + 1} of ${M.padsOf(s.tracks[u.track])} is in front` : u.op >= 0,
      breaks: [ui2(u => { u.track = 7; }), ui2(u => { u.op = -1; })], fits: [still] },
    { id: 'notes-chosen-are-there', says: 'The notes that are chosen are in the pattern they were chosen in', always: ({ song: s, ui: u }) => { const tr = s?.tracks[u?.track], [t, k] = String(u?.roll.selKey ?? '').split(':').map(Number), p = k !== undefined ? s?.tracks[t]?.patterns[k] : tr?.patterns[u.roll.pat && u.roll.pat.t === u.track ? u.roll.pat.p : tr.cur]; return !p || u.roll.sel.every((/** @type {number} */ k) => p.notes[k]) || `${u.roll.sel.length} are chosen of ${p.notes.length}`; },
      breaks: [ui2(u => { u.roll.sel = [400]; })], fits: [still] },
    { id: 'the-screen-keeps-its-shape', says: 'The state of the screen keeps the kinds it was declared with', each: s => { if (!s.after.ui || s.before.ui === s.after.ui) return; const was = shape(s.before.ui); return shape(s.after.ui).find(x => !was.includes(x)) || true; }, breaks: [ui2(u => { u.track = 'one'; })], fits: [still] },
    { id: 'the-page-is-there', says: 'The page that is open is one of those there are', always: ({ ui: u }) => !u || pages().includes(u.page) || `there is no page ${u.page}`, breaks: [ui2(u => { u.page = 'nowhere'; })], fits: [still] },
    { id: 'the-eye-stays', says: 'A change to the music leaves the page that is open open', each: s => !s.ok || !moved(s) || !s.after.ui || s.before.ui.page === s.after.ui.page || /^(song|film|go|paint|design|table|score|spl)\./.test(s.command) || `it goes from ${s.before.ui.page} to ${s.after.ui.page}`, breaks: [{ ...makes(s => { s.bpm = 90; }, u => { u.page = pages()[1]; }) }], fits: [{ ...makes(s => { s.bpm = 90; }) }, { ...ui2(u => { u.page = pages()[1]; }) }] },
    { id: 'undo-says-what', says: 'Every step of undo has a name that a person can read', each: s => s.named === undefined || s.named.trim().length > 1 && !/^[a-z]+\.[a-z]|undefined/.test(s.named) || `undo calls it "${s.named}"`, breaks: [/** @type {any} */ ({ ok: true, named: '' }), /** @type {any} */ ({ ok: true, named: 'track.level' })], fits: [/** @type {any} */ ({ ok: true, named: 'LEVEL' })] },
  ];
};
