// STELLATE 88 core: what a song's genre said of its room and its players, read and changed, and the effect labs put in by name
// (ui/genre-intel.js has the words). Every change is one undo step, said once the song has taken it, and none when nothing would change.
(function () {
'use strict';
const Host = window.S88Host, M = window.S88, C = window.S88C, O = window.S88Ops, U = window.S88State.U, Doc = window.S88Doc, A = window.S88App;
const Intel = window.S88GenreIntel;

/** The effect labs, the Voice Lab and the Handwriting Canvas. @type {LabListed[]} */
const LABS = [
  { id: 'VERBLAB',   kind: 'effect', about: 'Reverb and 25 convolution spaces (hollow room, concert hall, stone cathedral, jazz club, spring tank, glass atrium, reverse bloom, and more).', controls: 'Decay, Size, Pre-delay, Tone, Mix, IR', help: '#manual.verblab' },
  { id: 'DELAYLAB',  kind: 'effect', about: 'Clean, reversed, and granular echoes on one delay line.', controls: 'Time, Feedback, Tone, Duck, Mix', help: '#manual.delaylab' },
  { id: 'FILTERLAB', kind: 'effect', about: 'Musical filter with drive and envelope follower.', controls: 'Cutoff, Resonance, Drive, Follow, Mix', help: '#manual.filterlab' },
  { id: 'FUZZLAB',   kind: 'effect', about: 'Saturation, tube drive, and fuzz.', controls: 'Drive, Tone, Bite, Touch, Mix', help: '#manual.fuzzlab' },
  { id: 'LIMITLAB',  kind: 'effect', about: 'Dynamics compressor and peak limiter.', controls: 'Threshold, Ratio, Attack, Release, Mix', help: '#manual.limitlab' },
  { id: 'MODLAB',    kind: 'effect', about: 'Chorus, flanger, phaser, and stereo motion.', controls: 'Rate, Depth, Width, Phase, Mix', help: '#manual.modlab' },
  { id: 'FREQLAB',   kind: 'effect', about: 'Frequency shifter and stereo spectral spread.', controls: 'Shift, Amount, Width, Range, Mix', help: '#manual.freqlab' },
  { id: 'PITCHLAB',  kind: 'effect', about: 'Pitch shifting and formant shaping.', controls: 'Pitch, Strength, Speed, Formant, Mix', help: '#manual.pitchlab' },
  { id: 'BEATLAB',   kind: 'effect', about: 'Step-sequenced rhythmic gate and stutter.', controls: 'Grid, Length, Chance, Fade, Mix', help: '#manual.beatlab' },
  { id: 'LOOPLAB',   kind: 'effect', about: 'Tape/feedback looper with decay and freeze.', controls: 'Length, Feedback, Decay, Level, Mix', help: '#manual.looplab' },
  { id: 'VOICE',     kind: 'room',   about: 'Voice Lab: vocal tract, lyrics, phonemes, envelopes, and singing expression.', controls: 'Style, Breath, Vibrato, Register', help: '#manual.singers' },
  { id: 'CANVAS',    kind: 'room',   about: 'Handwriting Canvas: sketch melodies, drums, and sticky-note chords on paper.', controls: 'Paper, Density', room: 'lab:handwriting', help: '#manual.studios' },
];
const EFFECT_LAB_IDS = new Set(LABS.filter(l => l.kind === 'effect').map(l => l.id));

/** what a genre writes on a song, by its types @param {GenreIntelSong} s */
const asMade = s => s;
/** @param {Song} s @returns {BandRecord} */
const recordOf = s => s.band || {};
/** the words that are there, in a row @param {(string | false | null | undefined)[]} l */
const row = l => l.filter(Boolean).join(' · ');
/** @param {string} word @param {unknown} v */
const say = (word, v) => v == null || v === '' ? '' : (word + ' ' + v).trim();
/** the labs among some effects @param {string} where @param {(Insert | null | undefined)[] | undefined} slots */
const labsIn = (where, slots) => (slots || []).flatMap(x => x && EFFECT_LAB_IDS.has(x.type) ? [where + ': ' + x.type + (x.irId ? ' (' + x.irId + ')' : '')] : []);

/** The song in plain lines. @param {Song} s @returns {string[]} */
function summarize(s) {
  /** @type {string[]} */
  const lines = [];
  const b = recordOf(s), { tuning: t } = asMade(s);
  const scale = window.S88World?.now?.(s)?.scale?.name || s.scale || '';
  const tune = t?.name ? t.name + (t.profile ? ' (' + t.profile + ' ' + (t.profileAmount ?? 100) + '%)' : '') : '12-TET';
  lines.push(`${s.name || 'SONG'} · ${s.bpm || 120} BPM · ${M.NOTE_NAMES[s.key ?? 0] || 'C'} ${scale} · tuning: ${tune}`);
  if (b.genre) lines.push(`Genre: ${b.genre}${b.seed != null ? ' (seed ' + b.seed + ')' : ''}`);
  const roles = ['drums', 'bass', 'chords', 'lead'], members = b.members || [];
  if (s.tracks.length) lines.push('Tracks: ' + s.tracks.map((x, i) => (i + 1) + ' ' + x.name + (members.includes(i) ? ' [' + roles[members.indexOf(i)] + ']' : '')).join(', '));
  const { console: desk } = asMade(s);
  const mix = row([say('console', desk?.name), say('era', desk?.era)]);
  if (mix) lines.push('Mix: ' + mix);
  const g = s.stage, stage = g && g.on !== 0 ? row([say('stage', g.preset), `size ${g.size ?? 40}, walls ${g.walls ?? 45}, ear ${g.ear ?? 25}, width ${g.aspect ?? 50}`]) : '';
  if (stage) lines.push('3D space: ' + stage);
  const placed = s.tracks.flatMap(x => {
    const shape = x.spaceLfo?.shape, path = Object.keys(Intel.SPACE_LFO_SHAPES).find(k => Intel.SPACE_LFO_SHAPES[k] === shape);
    const bits = [x.mic?.name ? `mic ${x.mic.name} (${x.mic.near ?? 0.5}m)` : '', say('depth', x.depth), x.height ? 'height ' + x.height : '', shape ? '3D LFO ' + (path || shape) : ''].filter(Boolean);
    return bits.length ? [x.name + ': ' + bits.join(', ')] : [];
  });
  if (placed.length) lines.push('Tracks in space: ' + placed.join(' | '));
  if (b.transformApplied && b.transform?.steps?.length) lines.push('Transform: ' + b.transform.steps.map(x => x.tile).join(' -> '));
  const p = b.performer, v = b.vocal, n = b.notation, q = b.canvas, w = b.performance;
  const kept = row([
    say('room template', b.room), say('ornament', p?.ornament), say('timing', p?.timing), say('articulation', p?.articulation),
    say('voice', v && [v.style, v.register, say('breath', v.breath), say('vibrato', v.vibrato)].filter(Boolean).join(', ')),
    say('notation', n && [n.font, n.accidentals, n.repeats].filter(Boolean).join(', ')), say('canvas', q && [q.paper, q.density].filter(Boolean).join(', ')),
    say('performance', w && [w.mode, w.fours ? 'trading fours, ' + (w.tap_bars || 4) + ' bars' : ''].filter(Boolean).join(', ')),
    say('qualities', b.qualities && Object.entries(b.qualities).map(([k, x]) => k + ' ' + [x].flat().join('-')).join(', ')),
  ]);
  if (kept) lines.push(Intel.KEPT + ': ' + kept);
  const labs = [
    ...(s.buses || []).flatMap(x => labsIn('Bus ' + (x?.name || ''), x?.inserts)),
    ...s.tracks.flatMap(x => labsIn(x.name, x.inserts)), ...labsIn('Main', s.mix?.inserts),
  ];
  lines.push('Active labs: ' + (labs.length ? labs.join(' | ') : 'none (type "labs" to list all 10 Effect Labs, Voice Lab, and Canvas)'));
  return lines;
}

// ======================================================================= what a change is made of
/** the ops that would change something @param {Op[]} ops */
const fresh = ops => ops.filter(o => o.op !== 'set' || !O.equal(O.get(M.song, o.path), o.value));
/** what a song says of its genre, one thing of it changed; a song that no band made has no such record yet
 * @template {keyof BandRecord} K @param {K} key @param {BandRecord[K]} value @returns {Op} */
const bandOp = (key, value) => M.song.band ? O.set(['band', key], value) : O.set(['band'], { [key]: value });
/** Take a change as one step, and say so if the song took it. Nothing to change: no step, and that is said. A run that is only
 * tried, or asks what it would do, gets the ops @param {Op[]} ops @param {string} label @param {string} said @param {ExecOpts} [how] @returns {Op[] | boolean} */
function take(ops, label, said, how = {}) {
  const l = fresh(ops);
  if (!l.length) { Host.say('It is like that already'); return true; }
  if (how.expect || how.trial || how.played || how.history === false) return l;
  if (!Doc.dispatch(l, { label: how.label || label, merge: how.merge || null })) return false;
  if (said) Host.say(said);
  return true;
}

const findIrKey = (/** @type {string} */ v) => String(v || '').toLowerCase().trim().replace(/\s+/g, '-');
const okIr = (/** @type {string} */ v) => Object.hasOwn(Intel.VERBLAB_IRS, v);
/** @param {number} v */
const share = v => Host.clamp(v, 0, 100);

/** @type {GenreIntelCommands['verblabIrOps']} */
function verblabIrOps(s, ir, mix, to) {
  const name = Intel.VERBLAB_IRS[ir]?.name || ir;
  /** @param {Path} path @param {Insert[]} list @param {number} i */
  const change = (path, list, i) => {
    const slot = list[i], at = [...path, i], now = { on: 1, p: Intel.irDials(slot?.p, ir), irId: ir, irName: name, ...(mix == null ? {} : { mix: share(mix) }) };
    return Object.entries(now).map(([k, v]) => O.set([...at, k], v));
  };
  /** @param {Path} path @param {Insert[]} list */
  const put = (path, list) => {
    const i = list.findIndex(x => x?.type === 'VERBLAB');
    if (i >= 0) return change(path, list, i);
    const slot = M.insert({ type: 'VERBLAB' });
    return [O.set(path, [...list, { ...slot, on: 1, mix: mix == null ? 35 : share(mix), p: Intel.irDials(slot.p, ir), irId: ir, irName: name }])];
  };
  if (to === 'room') {
    const buses = s.buses || [], b = buses.findIndex(x => (x?.inserts || []).some(q => q?.type === 'VERBLAB'));
    if (b >= 0) return { ops: fresh([...put(['buses', b, 'inserts'], buses[b]?.inserts || []), bandOp('place', { ...recordOf(s).place, ir })]), where: buses[b]?.name || 'the bus' };
  }
  if (typeof to === 'number') return { ops: fresh(put(['tracks', to, 'inserts'], s.tracks[to]?.inserts || [])), where: s.tracks[to]?.name || 'the track' };
  return { ops: fresh(put(['mix', 'inserts'], s.mix?.inserts || [])), where: 'the main mix' };
}
A.genreIntel = { LABS, EFFECT_LAB_IDS, summarize, verblabIrOps, findIrKey };

// ======================================================================= the commands
/** a word of a list, however its letters are written @param {object} words @param {unknown} v */
const wordIn = (words, v) => Object.keys(words).find(k => k.toLowerCase() === String(v ?? '').toLowerCase());
/** @param {object} words */
const oneOf = words => 'Choose one of: ' + Object.keys(words).join(', ');
/** @param {CommandArgs} a */
const mixOk = a => a.mix == null || Number.isFinite(a.mix);
/** @param {CommandCtx} c @param {CommandArgs} a */
const trackOk = (c, a) => a.t == null || !!c.s.tracks[a.t];
/** @param {CommandCtx} c @param {CommandArgs} a */
const badPlace = (c, a) => !trackOk(c, a) ? 'There is no track ' + (Number(a.t) + 1) : !mixOk(a) ? 'The mix is a number from 0 to 100' : '';

/** the arguments of a command that keeps something, each a word of a list, a number in a range, or a switch
 * @typedef {{ words?: object, range?: [number, number], whole?: boolean }} KeptArg */
/** what was given that cannot be kept, in words, or '' @param {Record<string, KeptArg>} fields @param {CommandArgs} a */
const wrongIn = (fields, a) => {
  if (!Object.keys(fields).some(k => a[k] != null)) return 'Say what to change: ' + Object.keys(fields).join(', ');
  for (const [k, f] of Object.entries(fields)) {
    if (a[k] == null) continue;
    if (f.words && !wordIn(f.words, a[k])) return 'No ' + k + ' has that name. ' + oneOf(f.words);
    if (f.range && !Number.isFinite(a[k])) return 'The ' + k + ' is a number from ' + f.range.join(' to ');
  }
  return '';
};
/** @param {Record<string, KeptArg>} fields @param {CommandArgs} a */
const readIn = (fields, a) => Object.fromEntries(Object.entries(fields).flatMap(([k, f]) => a[k] == null ? [] :
  [[k, f.words ? wordIn(f.words, a[k]) : f.range ? Host.clamp(f.whole ? Math.round(a[k]) : a[k], f.range[0], f.range[1]) : !!a[k]]]));
/** a command that keeps something with the song, and says that it does no more
 * @param {'notation' | 'canvas' | 'performance' | 'vocal'} key @param {string} label @param {string} what @param {Record<string, string>} args @param {Record<string, KeptArg>} fields @param {CommandArgs} sample @returns {CommandSpec} */
const keeper = (key, label, what, args, fields, sample) => ({
  id: 'intel.' + key, args, label, noIcon: 'words', tip: 'Keep ' + what + ' with the song. Nothing uses it yet', gen: () => sample,
  when: (_c, a) => !wrongIn(fields, a), whyNot: (_c, a) => wrongIn(fields, a),
  run: (c, a, o) => take([bandOp(key, { ...recordOf(c.s)[key], ...readIn(fields, a) })], label, 'Kept with the song. Nothing uses it yet', o),
});
/** @type {Record<string, KeptArg>} */
const PERFORMER = {
  profile: { words: Intel.PERFORMER_PROFILES }, amount: { range: [0, 100] },
  ornament: { words: Intel.PERFORMER_ORNAMENTS }, timing: { words: Intel.PERFORMER_TIMINGS }, articulation: { words: Intel.PERFORMER_ARTICULATIONS },
};

C.defs('intel', [
  { id: 'intel.show', args: {}, label: 'SONG INTELLIGENCE', noIcon: 'words', tip: 'Read the song’s mix, stage, microphones, tuning and labs, and what its genre keeps with it', gen: () => ({}),
    run: c => { summarize(c.s).forEach(l => Host.say(l)); } },
  { id: 'intel.room', args: { value: 'str' }, label: 'STUDIO TEMPLATE', noIcon: 'a choice', tip: 'Keep the name of a Studio Template with the song. Nothing uses it yet',
    when: (_c, a) => !!wordIn(Intel.STUDIO_TEMPLATES, a.value), whyNot: () => oneOf(Intel.STUDIO_TEMPLATES), gen: () => ({ value: 'house' }),
    run: (_c, a, o) => take([bandOp('room', wordIn(Intel.STUDIO_TEMPLATES, a.value) || '')], 'STUDIO TEMPLATE', 'Kept with the song. Nothing uses it yet', o) },
  { id: 'intel.era', outside: 'it waits for a book to come', args: { value: 'str' }, label: 'ERA MASTER', noIcon: 'a choice', tip: 'Finish the song the way records of a time were finished (as MASTER does)',
    when: (_c, a) => !!wordIn(Intel.ERAS, a.value), whyNot: () => oneOf(Intel.ERAS), gen: () => ({ value: 'LP, 1975' }),
    run: (_c, a) => A.eraOps(wordIn(Intel.ERAS, a.value) || '') },
  { id: 'intel.ir', args: { value: 'str', mix: 'num?', t: 'int?' }, label: 'CONVOLUTION IR', noIcon: 'a choice', tip: 'Put a recorded room in VERBLAB by its name (concert-hall, jazz-club, spring-tank): in the song’s own room, or on a track',
    when: (c, a) => okIr(findIrKey(a.value)) && !badPlace(c, a), whyNot: (c, a) => badPlace(c, a) || 'Choose one of the 25 IRs (type "labs ir" to list them)', gen: () => ({ value: 'jazz-club' }),
    run: (c, a, o) => {
      const ir = findIrKey(a.value), { ops, where } = verblabIrOps(c.s, ir, a.mix, a.t ?? 'room');
      return take(ops, 'CONVOLUTION IR', 'VERBLAB on ' + where + ': ' + Intel.VERBLAB_IRS[ir]?.name + (a.mix != null ? ' (mix ' + share(a.mix) + '%)' : ''), o);
    } },
  { id: 'intel.performer', args: { profile: 'str?', amount: 'num?', ornament: 'str?', timing: 'str?', articulation: 'str?' }, label: 'PERFORMER PROFILE', noIcon: 'words',
    tip: 'Tune Rast or Bayati a region’s way: a profile, and how much of it. Ornament, timing and articulation are kept, and nothing uses them yet',
    when: (_c, a) => !wrongIn(PERFORMER, a), whyNot: (_c, a) => wrongIn(PERFORMER, a), gen: () => ({ profile: 'egypt', amount: 100 }),
    run: (c, a, o) => {
      const performer = { ...recordOf(c.s).performer, ...readIn(PERFORMER, a) }, copy = O.clone(c.s), tuned = Intel.applyRegionalProfile(copy, performer);
      const asked = a.profile != null || a.amount != null, wants = (performer.profile || 'shelf') !== 'shelf' && (performer.amount ?? 100) > 0;
      const said = tuned ? copy.tuning.profile ? 'Tuned the way of ' + copy.tuning.profile : 'The tuning is as it was before its profile'
        : asked && wants && !copy.tuning?.profile ? 'Kept with the song. This tuning is not a maqam that profile changes' : 'Kept with the song';
      return take([bandOp('performer', performer), ...(tuned ? [O.set(['tuning'], copy.tuning)] : [])], 'PERFORMER PROFILE', said, o);
    } },
  keeper('notation', 'NOTATION STYLE', 'a music font, a way to write quarter tones and a way to write repeats', { font: 'str?', accidentals: 'str?', repeats: 'str?' },
    { font: { words: Intel.NOTATION_FONTS }, accidentals: { words: Intel.ACCIDENTALS }, repeats: { words: Intel.REPEATS_MODES } }, { font: 'petaluma' }),
  keeper('canvas', 'CANVAS STYLE', 'a paper and a density for the Handwriting Canvas', { paper: 'str?', density: 'str?' },
    { paper: { words: Intel.CANVAS_PAPERS }, density: { words: Intel.DENSITIES } }, { paper: 'parchment' }),
  keeper('performance', 'PERFORMANCE MODE', 'how closely playing is judged, and whether to trade fours', { mode: 'str?', fours: 'bool?', tap_bars: 'int?' },
    { mode: { words: Intel.PRACTICE_MODES }, fours: {}, tap_bars: { range: [1, 8], whole: true } }, { mode: 'normal', fours: true }),
  keeper('vocal', 'VOICE LAB PROFILE', 'a way of singing', { style: 'str?', breath: 'num?', vibrato: 'num?', register: 'str?' },
    { style: { words: Intel.VOCAL_STYLES }, breath: { range: [0, 100] }, vibrato: { range: [0, 100] }, register: { words: Intel.VOCAL_REGISTERS } }, { style: 'folk', breath: 25 }),
]);

/** @param {CommandArgs} a */
const labType = a => String(a.type || '').toUpperCase();
/** @param {CommandCtx} c @param {CommandArgs} a */
const badLab = (c, a) => !EFFECT_LAB_IDS.has(labType(a)) ? 'Choose one of: ' + [...EFFECT_LAB_IDS].join(', ') : badPlace(c, a)
  || (a.ir != null && labType(a) !== 'VERBLAB' ? 'Only VERBLAB has an IR' : a.ir != null && !okIr(findIrKey(a.ir)) ? 'Unknown IR. Type "labs ir" to list all 25.' : '');
C.defs('lab', [
  { id: 'lab.list', args: {}, label: 'LIST ALL LABS', noIcon: 'words', tip: 'List all 10 Effect Labs, Voice Lab, and Handwriting Canvas with controls and help links', gen: () => ({}),
    run: () => { if (!A.consoleList?.(LABS.map(l => `${l.id}: ${l.about} Controls: ${l.controls}. Help: ${l.help}`).join('\n'))) Host.say(LABS.map(l => l.id).join(', ')); } },
  { id: 'lab.put', args: { type: 'str', t: 'int?', ir: 'str?', mix: 'num?', main: 'bool?' }, label: 'ADD LAB EFFECT', noIcon: 'a choice', tip: 'Put an Effect Lab on the track in front, on track t, or on the main mix (main=true). An IR goes in the VERBLAB that is there, or in a new one',
    when: (c, a) => !badLab(c, a), whyNot: badLab, gen: () => ({ type: 'VERBLAB', ir: 'jazz-club', mix: 30 }),
    run: (c, a, o) => {
      const type = labType(a), to = a.main ? 'main' : a.t ?? U.track, where = a.main ? 'the main mix' : c.s.tracks[to]?.name || 'the track';
      if (a.ir != null) {
        const ir = findIrKey(a.ir);
        return take(verblabIrOps(c.s, ir, a.mix, to).ops, 'ADD LAB EFFECT', 'VERBLAB on ' + where + ': ' + Intel.VERBLAB_IRS[ir]?.name, o);
      }
      const list = (a.main ? c.s.mix?.inserts : c.s.tracks[to]?.inserts) || [], slot = M.insert({ type });
      const put = { ...slot, on: 1, ...(a.mix == null ? {} : { mix: share(a.mix) }) };
      return take([O.set(a.main ? ['mix', 'inserts'] : ['tracks', to, 'inserts'], [...list, put])], 'ADD LAB EFFECT', 'Added ' + type + ' to ' + where + ' (mix ' + put.mix + '%)', o);
    } },
]);
})();
