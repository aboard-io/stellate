// The song's pitches by hand (docs/ARCHITECTURE.md, "Tunings"): a tuning typed as a line, and the note the song is tuned from.
//   tuning.write  a line (os/music/tuning-line.js reads it) put on the song, on one track, or on the lines its notes are drawn to
//   song.ref      the reference: a note, and the pitch it sounds at. A 440 unless it is changed; every other key goes with it
// Each is one step to undo. The tunings that have names are D.TUNINGS (os/core/defs.js).
(function () {
'use strict';
const { S88: M, S88App: A, S88Ops: O, S88C: C, S88Host: Host, S88TuningLine: T, S88Edits: E } = window;
/** @typedef {Record<string, any>} Args */
const WHERE = ['song', 'track', 'lock'];

const there = (/** @type {CommandCtx} */ c, /** @type {Args} */ a) => (a.where === 'track' && c.tr && c.tr.tuning) || c.s.tuning || null;
/** the tracks whose octave is not twelve keys, with how it lies on them: every one, or T alone @param {CommandCtx} c @param {Args} a @returns {{ t: number, o: S88OctaveOf }[]} */
const tuned = (c, a) => c.s.tracks.flatMap((tr, t) => { const o = tr.mode === 3 || tr.mode === 4 || a.t != null && a.t !== t ? null : M.octave(c.s, tr); return o && o.per !== 12 && tr.patterns.some(p => p.notes.length) ? [{ t, o }] : []; });
/** the tracks that no tuning reaches, and why: 'drums' (a pad has its own pitch), 'audio' (a recording is as it was played), 'fixed' (a sound
 * whose pitch does not follow the keys), 'out' (another instrument plays them) @param {any} s @returns {{ t: number, why: string }[]} */
A.untuned = s => s.tracks.flatMap((/** @type {any} */ tr, /** @type {number} */ t) => {
  const ops = M.layers(tr.patch).filter((/** @type {any} */ o) => o.type !== 'OFF' && o.level > 0);
  const why = tr.mode === 3 ? 'drums' : tr.mode === 4 || tr.freeKind === 'AUDIO' ? 'audio' : tr.midiPort > 0 && !tr.midiLocal && tr.midiLocal != null ? 'out' : ops.length && ops.every((/** @type {any} */ o) => o.fixed || o.keytrack === 0) ? 'fixed' : '';
  return why && tr.patterns.some((/** @type {any} */ p) => p.notes.length || p.lanes?.length || p.clips?.length) || why === 'audio' || why === 'out' ? [{ t, why }] : [];
});
/** a line as it would be put there @param {CommandCtx} c @param {Args} a @returns {any} */
const read = (c, a) => T.read(a.text, { key: c.s.key || 0, now: there(c, a) });
/** why a line cannot be put there, or nothing @param {CommandCtx} c @param {Args} a */
const wrong = (c, a) => {
  const where = a.where || 'song'; if (!WHERE.includes(where)) return 'Unknown tuning target. Enter song, track or lock.';
  if (where !== 'song' && !c.tr) return 'Choose a track first.';
  if (where !== 'song' && c.tr.mode === 3) return 'Drum pads keep their own pitches. Choose a track with a pitched instrument.';
  if (typeof a.text !== 'string') return 'Type a tuning, such as 19 equal, or 9/8 5/4 4/3 3/2 5/3 15/8.';
  const r = read(c, a); return r.error || (where === 'lock' && r.t && r.t.scale.length > 128 ? 'Too many steps for the lock. Use 128 steps or fewer.' : '');
};
/** a track's own reference, as its own tuning keeps one: the key that sounds nearest the note, and its pitch @param {any} t @param {{ n: number, hz: number }} ref @param {number} key */
const ownRef = (t, ref, key) => ({ ...(t || { name: 'EQUAL', scale: T.equal(12, 1200), keyed: 1 }), ref: T.keyNear({ ...t, ref: -1, hz: 0 }, key, ref.n), hz: ref.hz }); // (as it is without the reference it may have)
/** a reference worth keeping: none where the keys would be as they are without it @param {any} tuning @param {{ n: number, hz: number }} r */
const keptRef = (tuning, r) => (tuning || Math.abs(r.hz - T.hzOf(r.n)) > 0.001 ? r : null);
/** the steps of the tuning that is there (none: twelve equal ones), from the first, in cents, and the pitch of the first @param {CommandCtx} c @param {Args} a */
const scaleOf = (c, a) => {
  const t = there(c, a), on = a.where === 'track' ? c.tr : null, home = t && !t.keyed ? (((t.root ?? 60) % 12) + 12) % 12 : c.s.key || 0;
  return { cents: [0, ...(t?.scale?.length ? t.scale : T.equal(12, 1200))], hz: 440 * 2 ** ((home - 9 + T.shift(c.s, on)) / 12) };
};
/** @param {CommandCtx} c @param {Args} a */
const noStep = (c, a) => a.where === 'track' && !c.tr ? 'Choose a track first.' : [a.step, a.over].every(i => i == null || i >= 0 && i < scaleOf(c, a).cents.length) ? '' : 'This tuning has steps 0 to ' + (scaleOf(c, a).cents.length - 1) + '.';
const saidRef = (/** @type {{ n: number, hz: number }} */ r) => M.noteName(r.n).replace(/-?\d+$/, '') + ' = ' + Math.round(r.hz * 100) / 100 + ' Hz';

/** the pitches people tune to: [note, hertz, why] */
A.PITCHES = [
  [69, 415, 'Baroque pitch, a semitone below today’s standard. Early instruments respond well at this pitch.'], [69, 430, 'Classical pitch around 1780. Slightly darker than today’s standard.'],
  [69, 432, 'About a third of a semitone below 440 Hz. Some players prefer its more relaxed sound.'], [69, 435, 'The French standard of 1859, before 440 Hz.'],
  [69, 440, 'Today’s standard and the starting pitch for tuners and keyboards.'], [69, 442, 'Many orchestras use this pitch. Strings sound a little brighter.'], [69, 443, 'Common in German and Austrian orchestras.'],
  [69, 466, 'Choir pitch on old organs, a semitone above today’s standard.'], [60, 256, 'With middle C at 256 Hz, each C is a power of two in hertz. A is about 431 Hz.'], [62, 288, 'D at 288 Hz, a pure whole tone above C at 256 Hz.']];

/** which note each key plays and the pitch the keys are tuned from, as a Scala keyboard map's text @param {any} s @param {any} [tr] */
A.keyMapText = (s, tr) => {
  const t = (tr && tr.tuning) || s.tuning, key = s.key || 0, root = t ? t.keyed ? 60 + key : t.root ?? 60 : 60, r = T.reference(s, tr), map = t && t.map || [];
  const own = t && t.ref >= 0 && t.hz > 0 && (tr && tr.tuning || !s.ref);
  const ref = own ? t.ref : T.keyNear(t, key, r.n), pitch = own ? null : T.pitchOf(s, tr, ref, true);
  const hz = pitch == null ? r.hz : T.hzOf(pitch);
  return ['! ' + String(t && t.name || 'equal').toLowerCase().replace(/[^a-z0-9_-]+/g, '-') + '.kbm', '! how many keys before the pattern begins again', t && t.size || map.length, '! the first key and the last', t && t.first || 0, t && t.last != null ? t.last : 127,
    '! the key that plays the first note', root, '! a key, and its pitch in hertz', ref, hz.toFixed(6), '! the note a whole pattern moves by', t && t.octave || (t ? t.scale.length : 12),
    '! what each key plays', ...map.map((/** @type {number} */ d) => d < 0 ? 'x' : d)].join('\n') + '\n';
};

C.defs('global', [
  { id: 'tuning.write', args: { text: 'str', where: 'str?' }, writes: ['tuning', 'ref', 'tracks.*.tuning', 'tracks.*.lock', 'tracks.*.snap'], label: 'WRITE TUNING', icon: 'pencil',
    tip: 'Type a tuning: equal steps, ratios, cents, a chain of fifths, harmonics or a name', words: ['scala', 'microtonal', 'cents', 'ratios', 'just intonation', 'edo', 'temperament', 'pitch standard', '432', '415'], spares: ['song.tuning', 'tuning.set', 'tuning.import'],
    examples: [{ say: 'nineteen equal steps per octave', args: { text: '19 equal' } }, { say: 'thirteen steps to an octave and a fifth', args: { text: '13 of 3/1' } }, { say: 'pure ratios on seven keys', args: { text: '9/8 5/4 4/3 3/2 5/3 15/8 2/1' } }, { say: 'twelve notes from narrow fifths', args: { text: 'fifths 696.6 x12' } }, { say: 'eight notes of one string\'s overtones', args: { text: 'harmonics 8-16' } }, { say: 'the whole song at baroque pitch', args: { text: 'A=415' } }],
    when: (c, a) => !wrong(c, a), whyNot: (c, a) => wrong(c, a),
    gen: (c, r) => ({ text: ['19 equal', '13 of 3/1', '9/8 5/4 4/3 3/2 5/3 15/8', '1/4 comma meantone', 'harmonics 8-16', 'A=415', 'equal', 'hexany 1 3 5 7'][Math.floor(r() * 8)], where: r() < 0.3 && c.tr && c.tr.mode !== 3 ? 'track' : 'song' }),
    next: () => [{ command: 'song.ref', args: { n: 69, hz: 415 }, why: 'Change the reference pitch to match another instrument.' }],
    run: (c, a) => {
      const r = read(c, a), where = a.where || 'song', t = r.t || null;
      if (where === 'lock') { const k = window.S88Lock.of(c.tr), sc = t ? t.scale : T.equal(12, 1200);
        return [O.set(['tracks', c.t, 'lock'], { to: 'typed', pull: k.pull || 100, grid: k.grid, time: k.time, name: r.name, steps: [0, ...sc.slice(0, -1)], period: sc[sc.length - 1] }), ...(c.tr.snap ?? 1) === 1 ? [] : [O.set(['tracks', c.t, 'snap'], 1)]]; }
      if (where === 'track') { const own = r.ref ? ownRef(t, r.ref, c.s.key || 0) : t || (c.s.tuning ? { name: 'EQUAL', scale: T.equal(12, 1200), keyed: 1 } : null); return O.equal(c.tr.tuning || null, own) ? [] : [O.set(['tracks', c.t, 'tuning'], own)]; }
      const ref = r.ref ? keptRef(t, r.ref) : undefined;
      return [...O.equal(c.s.tuning || null, t) ? [] : [O.set(['tuning'], t)], ...ref === undefined || O.equal(c.s.ref || null, ref) ? [] : [O.set(['ref'], ref)]]; } },
  { id: 'tuning.hear', outside: 'it is heard', args: { step: 'int?', over: 'int?', where: 'str?' }, writes: [], goes: true, label: 'HEAR THE TUNING', icon: 'speaker',
    tip: 'Hear the steps of the tuning on a plain tone, one after another. step: that one alone, or after another (over) and then with it, so that they beat when they are not in tune. where: track is the tuning of the sound in front',
    examples: [{ say: 'play me the scale', args: {} }, { say: 'hear the fifth over the first note', args: { step: 7, over: 0 } }],
    when: (c, a) => !noStep(c, a), whyNot: noStep, gen: () => ({ step: 7, over: 0 }),
    run: async (c, a) => {
      const { cents, hz } = scaleOf(c, a), tone = (/** @type {number} */ i, /** @type {number} */ at, /** @type {number} */ len) => ({ hz: hz * 2 ** ((cents[i] ?? 0) / 1200), at, len });
      const each = cents.length > 21 ? 0.15 : 0.26, over = a.over ?? a.step;
      const tones = a.step == null ? cents.map((_, i) => tone(i, i * each, 0.5)) : over === a.step ? [tone(a.step, 0, 1.3)]
        : [tone(over, 0, 0.7), tone(a.step, 0.42, 0.7), tone(over, 0.84, 1.8), tone(a.step, 0.84, 1.8)];
      return await A.beside.sound('tuning', { tones }) && { steps: cents.length, each };
    } },
  { id: 'tuning.carry', args: { back: 'bool?', t: 'int?' }, writes: ['tracks.*.patterns'], label: (c, a) => a.back ? 'TO TWELVE KEYS' : 'MATCH NEAREST PITCHES', icon: 'noteQuantise',
    tip: (c, a) => a.back ? 'Move each note to the nearest pitch on a keyboard with twelve keys per octave' : 'To keep the melody you wrote on twelve keys, move each note to the nearest pitch in this tuning',
    words: ['retune the notes', 'convert', 'keep the tune', 'transpose to the tuning', 'edo'], examples: [{ say: 'adapt a melody written for twelve keys to 31 equal steps', args: {} }],
    when: (c, a) => tuned(c, a).length > 0, whyNot: 'No notes to move. Choose a track with notes and a tuning that uses more or fewer than twelve keys per octave.', needs: (c, a) => {
      const ok = (/** @type {any} */ x) => x.mode < 3, t = a?.t ?? (ok(c.tr) ? c.t : c.s.tracks.findIndex(ok)), tr = c.s.tracks[t];
      return tuned(c, a || {}).length || !tr || !ok(tr) ? null : !tr.patterns.some(p => p.notes.length) ? t === c.t ? ['note.add', { notes: [{ s: 0, n: 60, l: 4 }] }] : ['track.select', { t }] : ['tuning.write', { text: '31 equal' }];
    },
    gen: (c, r) => ({ back: r() < 0.3 }),
    run: (c, a) => { const ops = /** @type {Op[]} */ ([]);
      for (const { t, o } of tuned(c, a)) { const move = (/** @type {Note[]} */ ns) => ns.map(n => ({ ...n, n: a.back ? o.toTwelve(n.n) : o.fromTwelve(n.n) }));
        c.s.tracks[t].patterns.forEach((pt, k) => E.musics(pt).forEach(({ at, q }) => { const T1 = ['tracks', t, 'patterns', k, ...at];
          if (q.notes.length) ops.push(O.set(T1.concat('notes'), move(q.notes)));
          (q.subs || []).forEach((/** @type {Sub} */ sb, /** @type {number} */ j) => ops.push(O.set(T1.concat('subs', j, 'vars'), sb.vars.map(v => ({ ...v, notes: move(v.notes) }))))); })); }
      return ops; } },
  { id: 'tuning.kbm', outside: 'it hands over a file', args: { where: 'str?' }, label: 'EXPORT KEYBOARD MAP', short: 'KBM', icon: 'export', tip: 'Save the note each key plays and the reference pitch in a Scala keyboard map', gen: (c, r) => ({ where: r() < 0.5 ? 'track' : 'song' }),
    run: (c, a) => { const tr = a.where === 'track' ? c.tr : null, t = tr && tr.tuning || c.s.tuning, name = String(t && t.name || 'equal').toLowerCase().replace(/[^a-z0-9_-]+/g, '-') + '.kbm'; if (!A.give(name, new TextEncoder().encode(A.keyMapText(c.s, tr)), 'text/plain')) return false; Host.say('Saved ' + name); return { name }; } },
  { id: 'song.ref', args: { n: 'int?', hz: 'num?' }, writes: ['ref'], label: 'TUNE FROM', icon: 'scale', short: 'PITCH',
    tip: 'Set the song’s reference pitch. Pitched instruments follow it. Drums and recorded audio stay the same.', words: ['concert pitch', 'reference', 'a 440', 'a 432', 'a 415', 'root tuning', 'master tune', 'tune to'],
    examples: [{ say: 'baroque pitch', args: { n: 69, hz: 415 } }, { say: 'middle C at 256', args: { n: 60, hz: 256 } }, { say: 'as it was: A at 440', args: {} }],
    get: c => T.reference(c.s).hz, when: (c, a) => a.hz == null || !far(c, a), whyNot: (c, a) => far(c, a),
    gen: (c, r) => ({ n: r() < 0.8 ? 69 : 60, hz: undefined, ...(r() < 0.8 ? { n: 69, hz: 415 + Math.floor(r() * 52) } : {}) }),
    run: (c, a) => { const ref = a.hz == null ? null : keptRef(c.s.tuning, { n: a.n ?? T.reference(c.s).n, hz: Math.round(a.hz * 1000) / 1000 });
      return O.equal(c.s.ref || null, ref) ? [] : [O.set(['ref'], ref)]; } },
]);
/** @param {CommandCtx} c @param {Args} a */
function far(c, a) {
  const n = a.n ?? T.reference(c.s).n; if (!(n >= 0 && n <= 127)) return 'Note out of range. Enter a MIDI note number from 0 to 127.';
  return a.hz >= 8 && a.hz <= 12600 && Math.abs(T.noteOf(a.hz) - n) <= 12.001 ? '' : T.noteName(n) + ' is near ' + Math.round(T.hzOf(n)) + ' Hz. Enter a pitch no more than an octave above or below it.';
}
A.saidRef = saidRef;
})();
