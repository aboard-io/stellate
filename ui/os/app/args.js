// STELLATE 88 core: what the arguments of the commands are (C.about), by name: a family's before any one's. An index says what
// it counts (of) and how far it goes now; a number its unit; a word its choices. C.argsOf and C.graph read it (docs/GRAPH.md).
(function () {
'use strict';
const words = window.S88L10n.t;
const C = window.S88C, M = window.S88;
/** @typedef {(c: CommandCtx, a: CommandArgs) => any} From */
/** an index into a list there now @param {string} of @param {From} list @param {string} tip @returns {CommandArgAbout} */
const index = (of, list, tip) => ({ of, tip, min: 0, max: (c, a) => Math.max(0, (list(c, a) || []).length - 1) });
/** @param {string} tip @param {number | From} [min] @param {number | From} [max] @param {string} [unit] @returns {CommandArgAbout} */
const num = (tip, min, max, unit) => { /** @type {CommandArgAbout} */ const o = { tip }; if (min != null) o.min = min; if (max != null) o.max = max; if (unit) o.unit = unit; return o; };
/** @param {string} tip @returns {CommandArgAbout} */ const say = tip => ({ tip });
const trackOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => c.s.tracks[a.t == null ? c.t : a.t];
const track = index('tracks', c => c.s.tracks, 'The track, from 0'), scene = index('scenes', c => c.s.scenes, 'The scene, from 0'), section = index('sections', c => c.s.sections, 'The section, from 0');
const pattern = index('patterns', (c, a) => (trackOf(c, a) || { patterns: [] }).patterns, 'The track\'s pattern, from 0'), prog = index('progs', c => c.s.progs, 'The chord sequence, from 0');
const clip = index('clips', (c,a) => trackOf(c,a)?.clips, 'The clip on the track, from 0; none given: the one chosen');
const pad = { of: 'pads', tip: 'The drum pad, from 0', min: 0, max: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const t = trackOf(c, a); return t && t.mode === 3 ? M.padsOf(t) - 1 : 15; } };
const SIXTEENTH = 'sixteenths';
const W = /** @type {any} */ (window); // (the lists the commands check: read when asked, since most load after this)
const A = () => W.S88App, D = () => W.S88D;
/** one of a list of words @param {string} tip @param {(c: CommandCtx, a: CommandArgs) => any} list @returns {CommandArgAbout} */
const word = (tip, list) => ({ tip, choices: list });
/** a number that picks one of a few, by name @param {string} tip @param {string[]} names @param {number} [from] @returns {CommandArgAbout} */
const pick = (tip, names, from = 0) => ({ tip, choices: names.map((label, i) => ({ value: i + from, label })) });
/** -1 or 1 @param {string} back @param {string} on @returns {CommandArgAbout} */
const way = (back, on) => ({ tip: back + ' or ' + on, choices: [{ value: -1, label: back }, { value: 1, label: on }] });
const flag = (/** @type {string} */ tip) => pick(tip, ['OFF', 'ON']);
const axis = (/** @type {string} */ k) => num('Where along ' + k, 0, 127);
const firsts = (/** @type {any[]} */ l) => l.map(x => x[0]);
const patchAt = (/** @type {CommandCtx} */ c) => (c.drum ? (c.tr.kit || [])[W.S88State.U.pad | 0] : c.tr.patch) || {};
C.about({
  'clip.transfer.dest':num('Destination track',0), 'clip.mark.anchor':say('Pin both ends too'),
  'clip.range.action':word('Edit',()=>['copy','cut','paste','trim','silence','reverse','ripple']),
  'clip.range.from':num('First frame',0), 'clip.range.end':num('First frame after the selection',1),
  'clip.normalize.mode':word('Measure',()=>['peak','LUFS']), 'clip.normalize.target':num('Target',-60,0),
  'clip.normalize.truePeak':num('True peak ceiling',-60,0,'dB'),
  'clip.slice.by':word('Cuts',()=>['markers','transients','grid']),
  'clip.slice.to':word('Destination',()=>['markers','clips','kit','sampler','groove']),
  'clip.slice.points':say('Cut frames in the recording'), 'clip.gainEnv.points':say('Pairs of frame and gain in dB'),
  'clip.sensitivity':num('Sensitivity',0,100,'%'),
  'clip.detect.what':word('Find',()=>['transients','beats','all']),
  'playground.select.who':say('Comma-separated player numbers, starting at zero. Empty means everyone.'),
  'playground.motion.points':say('Two to sixteen {x,y} points, one per measure. Left to right and loud to quiet run from -1 to 1. An empty list clears the path.'),
  'playground.ensemble.mode':say('Relationship name, off or auto'),
  'playground.ensemble.amount':num('How strongly the musicians interact',0,100,'%'),
  'playground.ensemble.leader':num('First musician, or -1 for automatic',-1),
  'playground.ensemble.partner':num('Responding musician, or -1 for automatic',-1),
  'playground.ensemble.form':say('Develop the source sections over roughly three minutes'),
  'playground.ensemble.shared':say('Fit accompaniment to common intervals within 22 cents'),
  'playground.ensemble.meet':say('Time path changes to common downbeats'),
  'bounce.what':word('Source',()=>['clip','selection','track','group','song']),
  'bounce.tap':word('Signal',()=>['raw','postFx','postFader','master']),
  'bounce.tail':word('Tail',()=>['none','auto','fixed','wrap']),
  'bounce.to':word('Destination',()=>['inPlace','newTrack','sampler','file','freeze']),
  'bounce.k':clip, 'bounce.bus':index('buses',c=>c.s.buses,'Bus from 0'),
  'bounce.from':num('Start',0,undefined,SIXTEENTH), 'bounce.end':num('End, excluded',0,undefined,SIXTEENTH),
  'bounce.seconds':num('Fixed tail',0,60,'s'), 'bounce.bars':num('Fixed tail',0,64,'bars'),
  'bounce.maxTail':num('Longest automatic tail',0,60,'s'),
  'bounce.sends':say('Include send returns'), 'bounce.mute':say('Mute the source'),
  'bounce.format':word('WAV depth',()=>['16','24','32f']),
  'bounce.rate':word('Sample rate',()=>[44100,48000,96000]),
  'macro.values': say(W.S88L10n.t('macro-values')),
  'macro.text': say(W.S88L10n.t('macro-text')),
  'macro.key.key': say(W.S88L10n.t('macro-key-tip')),
  // the parts of a song
  t: track, pad, 'scene.k': scene, 'scene.i': scene, 'section.k': section, 'section.i': scene, 'cell.k': section, 'pattern.i': pattern, 'pattern.value': pattern,
  'section.to': index('sections', c => c.s.sections, 'The place it goes to, from 0'), 'section.at': num('The place in the song, from 0', 0),
  'prog.p': prog, 'chord.p': prog, 'scene.prog.p': prog, 'chord.i': index('chords', (c, a) => (c.s.progs[a.p] || { chords: [] }).chords, 'The chord in its sequence, from 0'), 'prog.i': index('chords', (c, a) => (c.s.progs[a.p] || { chords: [] }).chords, 'The chord, from 0'),
  'lane.j': { of: 'lanes', tip: 'The lane of the pattern, from 0; -1 the notes\' velocity, -2 their release velocity', min: -2, max: c => c.pat.lanes.length - 1 },
  'track.k': track, 'cell.toT': track, 'bus.k': index('buses', c => c.s.buses || [], 'The bus it goes to, from 0'), 'bus.g': index('buses', c => c.s.buses || [], 'The bus, from 0'), 'bus.from': index('buses', c => c.s.buses || [], 'The bus to move, from 0'), 'bus.to': num('The place it goes to, from 0', 0, 15), 'bus.type': word('The effect on it', () => M.offeredInserts().map((/** @type {any} */ t) => t.name)), 'bus.name': say('Its name'), 'bus.preset': say('A saved effect for it'), 'track.send.k': index('buses', c => c.s.buses || [], 'The bus it goes to, from 0'), 'clip.k': clip, 'comp.k': clip, 'comp.id': say('The comp, by its id'), 'comp.lane': num('The lane of the comp (a take), from 0', 0),
  // time
  'live.i': index('scenes', c => c.s.scenes, 'The part, by its scene, from 0'), 'live.t': index('tracks', c => c.s.tracks, 'The track, from 0'),
  'pattern.length.value': num('How long it is', 1, 256, 'steps'), 'drum.pad.vel': num('How hard', 1, 127), 'pattern.double.to': num('How long it becomes. None given: twice as long', 1, 256, 'steps'), 'drum.fillIn.beats': num('How many of the last beats', 1, undefined, 'beats'), 'drum.other.by': num('How many kits on; less than 0 is back'),
  bars: num('How many bars', 1, 256, 'bars'), beats: num('How many beats', 1, undefined, 'beats'), steps: num('How many steps', 1, 256, 'steps'), s: num('The step in the pattern, from 0', 0, undefined, 'steps'),
  'clip.at': num('Where on the song, from its start', 0, undefined, SIXTEENTH), 'clip.start': num('Where the clip starts on the song', 0, undefined, SIXTEENTH), 'clip.end': num('Where the clip ends on the song', 0, undefined, SIXTEENTH), 'clip.slip.by': num('How far the recording moves', undefined, undefined, 'frames'), 'clip.grid': num('The grid', 0, 64, SIXTEENTH), 'clip.bpm': num('The recording\'s tempo', M.BPM_MIN, M.BPM_MAX, 'BPM'), 'clip.down': num('The frame of its first downbeat', 0, undefined, 'frames'), 'clip.frame': num('A frame of the recording', 0, undefined, 'frames'), 'clip.hits': say('Its attacks, in frames'), 'clip.i': num('The marker, from 0', 0), 'clip.amount': num('How much of the way', 0, 100, '%'), 'clip.ms': num('How long', 1, 5000, 'ms'), 'clip.set': say('The settings to change, by name'), was: say('The thing as it was when a drag began, so that nothing is lost on the way'),
  // the notes sung in a recording (ui/os/app/sung.js)
  'sung.t': index('tracks', c => c.s.tracks, 'The track of recordings, from 0; none given: the one in front'), 'sung.k': index('clips', (c, a) => (trackOf(c, a) || {}).clips, 'The clip on the track, from 0; none given: the one chosen'), 'sung.notes': say('Which notes: their numbers from 0, or all. None given: those chosen'),
  'sung.snap.to': word('What is right: the song\'s key, a scale (with key and scale), or any semitone', () => ['key', 'scale', 'semitone']), 'sung.snap.key': num('The key of the scale, in semitones above C', 0, 11), 'sung.scale': word('A scale name or its semitones from 0', c => M.scaleChoices(c.s.scale)), 'sung.amount': num('How much of the way', 0, 100, '%'),
  'sung.drift': num('How much of its slow drift stays; 100 is as sung', 0, 100, '%'), 'sung.vib': num('How much of its vibrato stays; 100 is as sung', 0, 200, '%'), 'sung.bend': num('How much of its slide in stays; 100 is as sung', 0, 100, '%'), 'sung.gain': num('Its level', -60, 24, 'dB'), 'sung.throat': num('The size of the throat, higher is smaller', -12, 12, 'semitones'),
  'sung.move.by': num('How far up; less than 0 is down', -127, 127, 'semitones'), 'sung.cents': num('How far up, in hundredths of a semitone', -1200, 1200, 'cents'), 'sung.move.steps': num('How many steps of the scale up; less than 0 is down', -75, 75), 'sung.move.to': num('The pitch, where 60 is C4', 0, 127, 'semitones'), 'sung.move.snap': word('Land on the nearest pitch of the key, or on a semitone', () => ['key', 'semitone']),
  'sung.start': num('Where the note starts on the song', 0, undefined, SIXTEENTH), 'sung.end': num('Where the note ends on the song', 0, undefined, SIXTEENTH), 'sung.time.by': num('How far later; less than 0 is earlier', undefined, undefined, SIXTEENTH), 'sung.grid': num('The grid', 0.25, 64, SIXTEENTH), 'sung.at': num('Where on the song', 0, undefined, SIXTEENTH),
  'sung.notes.to': index('tracks', c => c.s.tracks, 'The track to write on; none given: a new one'), 'sung.from': index('tracks', c => c.s.tracks, 'The track to follow, from 0'), 'sung.octave': say('Keep each note in the octave it was sung in'), 'sung.harmony.by': num('How many steps of the scale up; less than 0 is down', -21, 21),
  // common words
  open: say('What a page does to open its list'), seed: num('Decides the outcome: the same number gives the same result'), name: say('Its name'), id: say('Its id'), key: say('Which setting, by name'), value: say('The value to set'), dst: say('What it moves: a destination by its id'), on: say('On or off'), note: num('A MIDI note: c4, or 60', 0, 127), vals: say('A value for each step, 0 to 127; -1 for none'),
  // transformation toolkit (ui/os/app/transforms.js)
  'transform.r': num('Grid row, from 0', 0, 7), 'transform.c': num('Grid column, from 0', 0, 15),
  'transform.toR': num('Destination grid row, from 0', 0, 7), 'transform.toC': num('Destination grid column, from 0', 0, 15),
  'transform.tile': word('Tile id', () => (window.S88TransformTiles?.LIST || []).map(x => x.id)),
  'transform.preset': word('Built-in preset id', () => (window.S88Transforms?.PRESETS || []).map(x => x.id)),
  'transform.params': say('Tile parameter overrides'), 'transform.program': say('Inline transform grid program object'),
  'transform.spl': say('SPL source text of a transform program'),
  'transform.live': say('Keep linked live to the source notes (true) or write out (false)'),
  'transform.separateVoices': say('Write multiple voices onto separate staves/tracks'),
  'transform.down': say('Branch the same notes down to the row below'),
  'transform.up': say('Join this row back up into the row above'),
  'transform.bypass': say('Pass notes through unchanged'),
  'transform.mute': say('Silence this tile output'),
  'transform.fromBar': num('First bar, from 0', 0, 255, 'bars'), 'transform.toBar': num('Last bar, from 0', 0, 255, 'bars'),
  'transform.notes': say('Indices of selected notes to transform'),
  'transform.rows': num('Grid rows', 1, 8), 'transform.cols': num('Grid columns', 1, 16),
  'transform.original': say('Hear the original notes (true) or the transformed notes (false) without changing the song'),
  'transform.keepTracks': say('Keep created voice tracks when removing a multi-voice transform'),
  'transform.force': say('Remove created voice tracks even if they were edited by hand since'),
});
const op = { ...pick('The operator', ['A', 'B', 'C', 'D']), of: 'operators' }, PLACES = 'The places, in order: each {x, y, z, time}, x, y and z 0 to 127, time in ms from the one before';
const gridBus = num('A bus in place of a track, from 0. -1 is the master', -1, 15);
const DRAWN = 'The places as the point moved: each {x, y, z, t}, x, y and z 0 to 127, t in ms';
const band = (/** @type {() => any[]} */ list) => word('The band of the EQ', () => firsts(list()));
const EQ = () => A().EQ_BANDS, FULL_EQ = () => Object.keys({ ...M.EQ_DEFAULTS(), ...M.EQ_MORE() }).filter(k => k !== 'on').map(k => [k]);
const groupsOf = () => D().sampleGroups().map((/** @type {any} */ x) => x.group), CHORD = '{deg or root, q, inv, bass, beats}: a degree (IV) or a root (F), its quality, and beats';
const EDIT = 'each {op: "set", path, value} or {op: "splice", path, i, del, ins}';
C.about({
  // the free tracks, their clips and the markers (a time is in the track's own: seconds, beats or SMPTE)
  'free.k': num('The clip, in the order they start, from 0; none given: the one chosen', 0), 'free.id': say('The clip, by its id'), 'free.clip': say('The clip {start, dur, name, notes, media}: what is left out has its usual value'), 'free.start': num('Where the clip starts', 0), 'free.dur': num('How long the clip is', 0.001), 'free.offset': num('How far into its sound or notes it begins', 0),
  'free.at': num('Where to cut', 0), 'free.was': say('The clip as it was before a drag'), 'free.set': say('The settings to change {gainDb, fadeIn, fadeOut, fadeCurve, rate, pitchSemi, loop, mute, name}'), 'free.warpPts': say('The pins, in order: each [where in the sound, where in the clip]'), 'free.note': say('The note {t, dur, pitch, vel, chan, bend}, t from the start of the clip'), 'free.i': num('The note of the clip, from 0', 0),
  'track.capture.tempo': word('Tempo for a stopped performance', () => ['use','half','double','keep']),
  'track.capture.bar': num('First bar of a stopped performance, from 0',0,undefined,'bars'),
  'track.bounceInPlace.from': num('First bar to render, from 1',1,undefined,'bars'),
  'track.bounceInPlace.to': num('Last bar to include, from 1',1,undefined,'bars'),
  'track.freeKind': word('What its clips hold', () => M.FREE_KINDS), 'track.timeBase': word('What its times are counted in', () => M.FREE_TIME_BASES), 'track.fps': { tip: 'Frames in a second, for SMPTE', choices: M.SMPTE_RATES }, 'track.convert': say('Keep every clip where it sounds now'), 'track.autoMode': word('The word kept for how a fader writes', () => M.AUTO_MODES),
  // the plug-ins a track keeps and the song's inputs and outputs
  'plugin.slot': num('The place of the plug-in on its track, from 0', 0, 3), 'plugin.plugin': say('The plug-in {pluginId, name, vendor, format, bundlePath}'), 'plugin.index': num('The macro, from 0', 0, 7), 'plugin.frozen': say('Play the frozen sound in place of the plug-in'), 'plugin.frozenMediaId': num('The recording that is its frozen sound', 0), 'plugin.state': word('How it is', () => ['Empty', 'Live', 'Frozen', 'Crashed', 'Loading', 'Missing']),
  'io.dir': word('An input or an output', () => ['in', 'out']), 'io.width': { tip: 'Its channels: 1 or 2', choices: [1, 2] }, 'io.firstCh': num('Its first channel, from 0', 0, 31), 'io.index': num('The bus in its list, from 0', 0, 15), 'io.cue': pick('The headphone mix', ['CUE A', 'CUE B']), 'io.limitMs': num('The longest delay an armed track may have', 0, 500, 'ms'), 'io.active': say('On or off'),
  'io.sendBus': num('The output it goes to, from 0; -1 none', -1, 15), 'io.returnBus': num('The input it comes back at, from 0; -1 none', -1, 15), 'io.latencySamples': num('How late it comes back', 0, 65535, 'samples'), 'io.calibrated': say('It was measured'),
  'io.portId': say('The MIDI port, by its id'), 'io.isInput': say('An input, not an output'), 'io.enabled': say('In use'), 'io.clock': say('MIDI clock on it'), 'io.sync': say('Start, stop and place on it'), 'io.mpe': say('MPE on it'), 'io.channel': num('The MIDI channel; 0 is every one', 0, 16), 'io.offsetMs': num('Early or late', -500, 500, 'ms'),
  'marker.id': say('The marker, by its id'), 'marker.index': num('The marker, from 0', 0), 'marker.at': num('Where on the song', 0), 'marker.timeBase': word('What its time is counted in', () => M.FREE_TIME_BASES), 'marker.color': say('Its colour'),
  // the song, its tempo and its tuning
  'song.num': num('Beats in a bar', 1, 32, 'beats'), 'song.groups': say('How the beats are grouped: [3, 2, 2] is seven beats. They add up to the bar'), 'song.unmetered': { tip: 'No meter: the beats are not counted', choices: [0, 1] }, 'song.cycleName': say('What the cycle is called, such as Rupak'), 'song.den': { tip: 'The note that is one beat', choices: [1, 2, 4, 8, 16] }, 'song.song': say('The whole song, as its file holds it; none given: the one from before the listen'), 'song.fresh': say('Start its undo history afresh'), 'song.entry': say('The one of your songs that it is, so that saving goes there'), 'song.keep': say('Keep the song heard; or not, and the one before comes back'),
  'song.move': word('A move to a near key', () => ['UP', 'DOWN', 'RELATIVE', 'PARALLEL']), 'song.key': num('The key, in semitones above C', 0, 11), 'song.scale': word('A scale name or its semitones from 0', c => M.scaleChoices(c.s.scale)), 'song.ops': say('The changes, ' + EDIT), 'song.label': say('What undo calls it'),
  'song.mix': say('Make the mix'), 'song.stems': say('Make a file of each track'), 'song.stemsThroughMaster': say('Each of those through the master\u2019s effects'), 'song.bext': say('Broadcast WAV: the name and the date in each file'), 'song.devices': word('Set devices, using plug-ins by default', () => ['plugins','native','audio']), 'song.pluginFormat': word('Plug-in format, using VST3 by default. CLAP is for .dawproject only', () => ['vst3','au','clap']), 'song.als': say('Make an .als set'), 'song.abl': say('Make an .abl set'), 'song.dawproject': say('Make a .dawproject, which other programs open'), 'song.midi': word('The MIDI: as it is heard, as the patterns are written, or none', () => ['played', 'written']), 'song.disk': say('Make a floppy: a picture with the song in it'),
  'song.project': say('Make a file of the song and its sounds'), 'song.format': { tip: 'Bits in a sample: 16, 24 or 32 floating', choices: ['16', '24', '32f'] }, 'song.rate': { tip: 'The sample rate', unit: 'Hz', choices: [44100, 48000, 96000] }, 'song.range': word('How much of it', () => ['song', 'loop', 'bars']), 'song.from': num('The first bar, from 1', 1, undefined, 'bars'), 'song.to': num('The last bar', 1, undefined, 'bars'), 'song.tail': num('How long the sound may ring on at the end', 0, undefined, 's'),
  'transport.bar': num('The bar, from 0', 0, undefined, 'bars'), 'transport.from': num('The first bar, from 0', 0, undefined, 'bars'), 'transport.to': num('The bar it turns back at', 0, undefined, 'bars'), 'transport.label': say('What to call the loop'), 'transport.kind': say('What is looped, such as a section or a chord'), 'transport.sec': section, 'transport.chord': num('The chord it stands for, from 0', 0), 'tempo.bar': num('The bar, from 0', 0, 9999, 'bars'), 'tempo.bpm': num('The tempo there', M.BPM_MIN, M.BPM_MAX, 'BPM'), 'tempo.index': index('tempo', c => c.s.tempo, 'The point of the tempo line, from 0'), 'tempo.to': word('How the tempo goes on to the next point', () => M.TEMPO_TO), 'tempo.points': say('The whole line: each {bar, bpm, to}'),
  'tuning.where': word('What is tuned', () => ['song', 'track']), 'tuning.t': say('The tuning {name, scale in cents, root}; none: equal temperament'),
  // chords
  'chords.v': pick('The view', ['CIRCLE', 'TABLE']), 'chords.step': num('The chord\'s place on the circle', 0, 11),
  'chord.chord': say('The chord ' + CHORD), 'chord.to': index('chords', (c, a) => (c.s.progs[a.p] || { chords: [] }).chords, 'The place it goes to, from 0'), 'chord.pc': num('The root, in semitones above C', 0, 11), 'chord.minor': say('A minor triad, not a major one'), 'chord.move': word('The move from the chord before', () => W.S88Chords.MOVES),
  'chord.notes': say('Its own notes, up to 8 MIDI notes; none: voiced for you'), 'chord.span': num('How many chords the note is held under', 1), 'chord.d': way('down', 'up'), 'chord.note': say('The held bass note, by name or MIDI number; none takes it off'),
  'prog.places': say(DRAWN), 'prog.text': say('The chords, for example C Am F G, C | Am F | G or ii7 V7 I. @ gives a chord more of its bar, * repeats it, % repeats the bar before, and / names the lowest note'), 'prog.path': say('A path in the harmony cube, a chord a place: each {at: [x, y, z], beats}'), 'prog.d': num('How far: steps of the scale, semitones, fifths or places round, as the command says; under 0 the other way'), 'prog.lib': index('library', () => M.PROG_LIBRARY, 'The sequence in the library, from 0'), 'prog.chords': say('The chords: each ' + CHORD), 'prog.how': word('Twice as long, or half', () => ['double', 'half']), 'prog.k': { of: 'scenes', tip: 'The scene that gets it, from 0; -1 all of them', min: -1, max: c => c.s.scenes.length - 1 }, 'prog.set': say('The set of chord sequences, by name'), 'prog.set.i': num('The sequence in the set, from 0', 0, 63), 'prog.scene': scene,
  // LFOs, modulation, places
  'lfo.k': { of: 'lfos', tip: 'The LFO, from 0', min: 0, max: () => M.NUM_LFOS - 1 }, 'lfo.i': num('The step, from 0', 0, 31), 'lfo.n': { tip: 'How many steps', choices: [16, 32] }, 'lfo.lfo': say('The LFO\'s settings, by name'), 'lfo.places': say(DRAWN),
  'mod.k': { of: 'mods', tip: 'The route of the sound, from 0', min: 0, max: () => M.MAX_ROUTES - 1 }, 'mod.sweep.k': op, 'mod.g': index('groups', () => M.MOD_GROUPS, 'The group of destinations, from 0'), 'mod.src': { tip: 'What moves it: a source by its name or its number', choices: () => M.MOD_SRCS.map((/** @type {string} */ label, /** @type {number} */ value) => ({ value, label })).slice(1) }, 'mod.wire.src': word('What moves it: a source by its name (or its number)', () => M.MOD_SRCS.slice(1)), 'mod.amt': num('How far it moves it, either way', -100, 100), 'mod.one': say('Make it the only route to that destination'), 'mod.lfo': say('Settings for the LFO it comes from, by name'), 'mod.stay': say('Stay on this page'),
  'place.places': say(DRAWN), 'mix.places': say(DRAWN), 'insert.places': say(DRAWN), 'filter.places': say(DRAWN), 'filter.i': index('paths', c => c.s.paths, 'The path of the library, from 0'),
  // the desk
  'bus.band': band(EQ), 'pad.band': band(EQ), 'mix.band': band(FULL_EQ), 'track.band': band(FULL_EQ), 'eq.eq': say('The bands {low, mid, midF, high, ...}, each 0 to 127'), 'eq.g': index('buses', c => c.s.buses || [], 'The bus, from 0'),
  'pad.k': pick('The send', ['A', 'B', 'C']), 'pad.what': word('What to set on the whole pad', () => ['tune', 'decay']),
  'track.auxOut.k': num('The aux output, from 0', 0, 3),
  'insert.makeRoom.key': track,
  'insert.slot': { of: 'inserts', tip: 'The insert\'s slot, from 0', min: 0 }, 'insert.add.slot': { of: 'inserts', tip: 'The slot, from 0; none given: the first empty one', min: 0 }, 'grid.g': gridBus, 'insert.send.g': gridBus, 'insert.g': gridBus, 'insert.loss': num('A loop in place of a track, from 0', 0, 3), 'insert.type': word('The kind of insert', () => D().INSERTS), 'insert.k': num('The parameter, from 0', 0), 'insert.gate.k': num('The step of the gate, from 0', 0, 15), 'insert.fir.k': num('The tap of the filter, from 0', 0, 7), 'insert.row.k': num('The lane, from 0: level, filter, crush, pitch, pan, echo, room', 0, 6), 'insert.row.value': say('Its steps, up to 32: a number or . for a rest, ?60 by chance, _ tied to the next, / gliding to it'), 'insert.to': num('The slot it goes to, from 0', 0), 'insert.toT': track, 'insert.keep': say(words('insert-leave-empty')), 'insert.prog': say('The program: a design by number, or whole as an object'), 'insert.p': say('Its knobs, each 0 to 127'), 'insert.i': index('paths', c => c.s.paths, 'The path of the library, from 0'),
  'mix.ab': pick('Which of the two mixes', ['A', 'B']), 'mix.ab.v': pick('Which of the two mixes', ['A', 'B']), 'mix.slot': num('The insert\'s slot, from 0', 0, 7), 'mix.g': index('buses', c => c.s.buses || [], 'The bus, from 0'), 'mix.by': num('How many strips; under 0 to the left'), 'mix.eq': say('Set the EQs too'), 'mix.inserts': say('Choose the inserts too'),
  'pad.send.k': index('buses', c => c.s.buses || [], 'The bus it goes to, from 0'), 'track.sendPre.k': index('buses', c => c.s.buses || [], 'The bus it goes to, from 0'), 'room.tape.slot': index('buses', c => c.s.buses || [], 'The bus it goes to, from 0'),
  'track.preset': say('The studio\'s preset, by name'), 'track.near': num('How near the microphone is', 0, 30), 'track.state': say('Everything the studio is set to, as it keeps it'), 'track.set': say('The knobs to set {key: value}'), 'track.v': pick('What the track is', ['POLY', 'MONO', 'DRUMS', 'AUDIO']), 'track.mode': { tip: 'What the track is', choices: [{ value: 0, label: 'POLY' }, { value: 1, label: 'MONO' }, { value: 3, label: 'DRUMS' }, { value: 4, label: 'AUDIO' }] }, 'track.kind': { tip: 'A track with a sound of its own ready', choices: ['KEYS', 'DRUMS', 'VOICE'] }, 'track.add.name': say('What to call it'), 'track.addPreset.kind': word('A drum kit or a sound', () => ['kit', 'patch']), 'track.apart': say('Leave the track in front as it is'), 'track.as': say('What to call the track, 10 letters'), 'track.move.from': track, 'track.move.to': index('tracks', c => c.s.tracks, 'The place it goes to, from 0'),
  // a sound and its operators
  'sound.sound': say('The sound: one of {patch}, {kit}, {clips}, {studio} or {rack}'), 'sound.lyric': say('The words it sings'), 'sound.kept': say('What the track holds on to'), 'sound.card': say('It comes from a card'), 'sound.p': { of: 'sounds', tip: 'The track\'s extra sound, from 1', min: 1, max: c => (/** @type {any} */ (c.tr).sounds || []).length }, 'sound.tap': say('Play it once, not until it is stopped'),
  'op.k': op, 'patch.fields': say('The places to set: each [name or path, value]'), 'op.type': word('Sound source (TABLE for a wave cube)', () => D().OPTYPES.concat('NOISE')), 'op.table': word('The wave cube, by name', () => D().tableSets(M.song).map((/** @type {any} */ x) => x.name)), 'op.x': axis('X'), 'op.y': axis('Y'), 'op.z': axis('Z'), 'op.point.x': num('Where along X', 0, 1), 'op.point.y': num('Where along Y', 0, 1), 'op.point.z': num('Where along Z', 0, 1), 'op.free': say('To a tenth, not to a whole number'), 'op.v': pick('What the card shows', ['AMP', 'POSITION']), 'op.n': num('The knob of the rack, from 1', 1, 3), 'op.h': num('The partial, from 0', 0, 15), 'op.rsPartial.h': num('The partial, from 0; 16 the noise', 0, 16),
  'op.op': say('The operator\'s settings, by name'), 'op.fresh': say('Start from an INIT operator'), 'op.off': say('The operators to turn off, from 0'), 'op.set': say('The settings to change, by name'), 'op.inst': say('The whole model, as the patch holds it'), 'op.trick.key': word('Sync it to the operator before, or ring with it', () => ['sync', 'ring']), 'op.group': word('The group of samples', groupsOf), 'audio.group': word('The group of samples', groupsOf),
  'env.k': op, 'env.where': { tip: 'Whose envelope: the sound\'s mod envelope, an operator\'s own, an operator\'s morph, or with env.kind the layers that sound', choices: ['menv', 'op', 'morph', 'layers'] }, 'env.kind.kind': { tip: 'The kind of envelope', choices: ['NATURAL', ...window.S88D.ENV_KINDS] }, 'env.env': say('The envelope {a, d, s, r}, times in ms, or its points'), 'env.shape': word('A ready shape', () => Object.keys(A().MSEG_SHAPES)), 'env.i': num('The point, from 0', 0, () => M.MSEG_MAX - 1),
  'voice.k': op, 'voice.leg.k': num('The leg, from 0', 0), 'voice.x': axis('X'), 'voice.y': axis('Y'), 'voice.steps': num('How far the drag has gone; under 0 shorter', undefined, undefined, 'steps'), 'voice.v': pick('The picture', ['SQUARE', 'THROAT', 'CUBE']),
  'fm.k': op, 'fm.i': num('The slot of the bank, from 0', 0, 31), 'fm.value.i': { of: 'numbers', tip: 'The number of the voice, from 0, in its file\'s order', min: 0, max: (c, a) => W.S88Fm.LEN[patchAt(c).ops[a.k].type] - 1 }, 'fm.v': pick('The view', ['ENVELOPE', 'KEYS', 'BANK']), 'fm.d': way('up', 'down'),
  // racks and studios
  'rack.family': say(W.S88L10n.t('rack-make-family')),
  'rack.slots': say(W.S88L10n.t('rack-make-slots')),
  'rack.module': say(W.S88L10n.t('rack-make-module')),
  'rack.replace': say(W.S88L10n.t('rack-make-replace')),
  'rack.node': say('The part of the rack, by its id'), 'rack.even': say('Keep it as loud as it was'), 'rack.quick': say('While a drag goes on: the rack is built at the end'), 'rack.corner': num('The corner of the cube, from 0', 0, 7), 'rack.copy.from': num('The corner to copy, from 0', 0, 7), 'rack.copy.to': num('The corner that gets it, from 0', 0, 7),
  'rack.from': say('The part the cord leaves, by its id'), 'rack.out': num('Its output, from 0', 0), 'rack.to': say('The part the cord goes to, by its id'), 'rack.in': num('Its input, from 0', 0), 'rack.add': say('Beside the cords there already, not in their place'), 'rack.cord': say('Draw it as a cord'), 'rack.lifted': say('The cord it was, to take out {to, in, from, out}'), 'rack.cords': say('The cords: each {to, in, from, out}'),
  'rack.def': say('The module {lib, fn, title, args}'), 'rack.row': num('The row of the rack, from 0', 0), 'rack.before': say('The module it goes in front of, by name; none given: the end'), 'rack.spot': say('Where in the case {row, x}'), 'rack.x': num('Where along the row', 0, undefined, 'HP'), 'rack.size': say('The case {rows, hp, depth}'),
  'rack.dir': word('An input or an output', () => ['in', 'out']), 'rack.port': num('Which one, from 0', 0), 'rack.side': word('The lines above the panel, or below it', () => ['above', 'below']), 'rack.line': num('The line of the matrix, from 1; 0 off', 0), 'rack.k': num('The stage, from 1', 1, 8), 'rack.aux.k': num('The AUX output, from 0', 0, 3), 'rack.aux.to': { of: 'buses', tip: 'The bus, from 1; 0 its main output', min: 0, max: c => Math.min((c.s.buses || []).length + 1, M.MAX_BUSES) }, 'rack.entry': say('The design {name, tool, graph}, as the song keeps it'), 'rack.amount': num('How far, as a part of each knob\'s reach', 0, 1),
  'instrument.state': say('Everything the studio is set to, as it keeps it'), 'instrument.cc': num('The controller; -1 none', -1, 127), 'instrument.data': say('The instrument, as it was saved'),
  // wave cubes, morphs and paths
  'cube.set.value': num('Wave cube number, from 0', 0, () => D().tableSets(M.song).length - 1),
  'op.table.value': num('Wave cube number, from 0', 0, () => D().tableSets(M.song).length - 1),
  'cube.kind': { tip: 'Raise it to full level, turn it upside down, or backwards', choices: ['NORM', 'INV', 'REV'] }, 'cube.f': num('The frame, from 0', 0, () => M.MAX_TABLE_FRAMES - 1), 'cube.d': way('earlier', 'later'), 'cube.per': num('Frames on a page', 1, undefined, 'frames'), 'cube.data': say('The frame\'s 256 samples, as base64'), 'cube.hs': say('The levels of the 16 harmonics'), 'cube.frames': say('The frames, each a list of samples'), 'cube.dims': say('A cube\'s sides [x, y, z], in frames'), 'cube.size': num('Frames along each side', 2, 4, 'frames'), 'cube.x': axis('X'), 'cube.y': axis('Y'),
  'morph.k': num('The leg of the morph, from 0', 0), 'morph.time': num('How long the leg takes', 10, 20000, 'ms'), 'morph.sync': index('syncs', () => D().SYNCS, 'The leg as a note length; 0: its time in ms'), 'morph.x': axis('X'), 'morph.y': axis('Y'), 'morph.z': axis('Z'), 'morph.axis': pick('The axis', ['X', 'Y', 'Z']), 'morph.steps': num('How far the drag has gone; under 0 shorter', undefined, undefined, 'steps'),
  'path.n': { of: 'paths', tip: 'The path of the sound, from 0', min: 0, max: () => M.NUM_PATHS - 1 }, 'path.i': num('The place on the path, from 0', 0), 'path.x': axis('X'), 'path.y': axis('Y'), 'path.z': axis('Z'), 'path.time': num('How long it takes from the place before', 0, 600000, 'ms'), 'path.at': num('Where in the list it goes, from 0; none given: the end', 0), 'path.places': say(PLACES), 'path.loop': num('The place it goes back to, from 0; -1 it does not', -1), 'path.rel': num('The place a released note goes on from, from 0; -1 none', -1), 'path.how': word('What to do to it', () => ['slower', 'faster', 'smooth', 'simpler', 'even']),
  'paths.i': index('paths', c => c.s.paths, 'The path of the library, from 0'), 'paths.k': num('The place on the path, from 0', 0), 'paths.lay.k': op, 'paths.record.k': op, 'paths.fromMorph.k': op, 'paths.derive.k': num('How many times as long', 0.125, 8), 'paths.how': word('What to do to it', () => ['slower', 'faster', 'smooth', 'simpler', 'even']), 'paths.derive.how': word('How the new path comes from this one', () => ['mirror', 'reverse', 'slide', 'stretch', 'delay', 'quantise']), 'paths.axes': say('The axes to mirror, such as "xy"'), 'paths.by': say('How far to slide it [x, y, z]'), 'paths.ms': num('How late it starts', 0, undefined, 'ms'), 'paths.n': { of: 'paths', tip: 'The path of the sound, from 0', min: 0, max: () => M.NUM_PATHS - 1 }, 'paths.derive.n': num('Places of the lattice along a side', 2, undefined), 'paths.x': axis('X'), 'paths.y': axis('Y'), 'paths.z': axis('Z'), 'paths.time': num('How long it takes from the place before', 0, 600000, 'ms'), 'paths.smooth': flag('Ease into the place and out of it'), 'paths.at': num('The place it comes before, from 1', 1), 'paths.f': num('How far along the leg', 0, 1), 'paths.places': say(PLACES), 'paths.record.places': say(DRAWN), 'paths.loop': num('The place it goes back to, from 0; -1 it does not', -1), 'paths.rel': num('The place a released note goes on from, from 0; -1 none', -1),
  'cube.k': op, 'cube.addRow.axis': word('The free direction', () => ['Y', 'Z']),
  'cube.addRow.row': word('The row at the far end', () => D().tableSets(M.song).filter((/** @type {TableSetView} */ s) => !(s.dims && (s.dims[1] > 1 || s.dims[2] > 1))).map((/** @type {TableSetView} */ s) => s.name)),
  'cube.lfo': say('Move its point with an LFO too'), 'cube.script': word('The script that makes it', () => A().cubeScripts().map((/** @type {any} */ g) => g.script)), 'cube.v': { tip: 'The way to see it', choices: ['wire', 'slices', 'frames', 'ribbon', 'torus'] }, 'cube.yaw': num('Turned round', undefined, undefined, 'radians'), 'cube.pitch': num('Tipped up or down', undefined, undefined, 'radians'),
  // the driver's tables and the chip
  'drv.k': pick('The operator', ['A', 'B', 'C', 'D', 'ALL']), 'drv.tab': pick('The table', ['ARP', 'WAVE', 'PULSE', 'FILTER']), 'drv.i': num('The row, from 0', 0, 31), 'drv.c': pick('What the row is', ['ROW', 'LOOP', 'END']), 'drv.bit': { tip: 'The flag of the wave row, by its bit', choices: [1, 2, 4, 8] }, 'drv.d': way('up', 'down'),
  'chip.k': op, 'chip.mac': pick('The macro', ['ARP', 'PITCH', 'VOLUME', 'DUTY', 'NOISE', 'CUBE X', 'CUBE Y', 'CUBE Z']), 'chip.i': num('The tick of the macro, from 0', 0, 63), 'chip.wram.i': num('The sample of the wave, from 0', 0, 31), 'chip.d': way('fewer', 'more'), 'chip.v': say('The macro\'s values, one a tick, up to 64'), 'chip.loop': num('The tick it goes back to, from 0; -1 it does not', -1, 63), 'chip.rel': num('The tick a released note goes on from, from 0; -1 none', -1, 63), 'chip.mode': num('How its values are read; ARP and PITCH have two ways', 0, 1), 'chip.x': axis('X'), 'chip.y': axis('Y'), 'chip.z': axis('Z'), 'chip.add': say('A new tick after the others'), 'chip.places': say(DRAWN), 'chip.w': num('The drawn wave, from 0; one past the last adds one', 0, 7),
});
const noteAt = index('notes', c => c.pat.notes, 'The note of the pattern, from 0'), subAt = index('subs', c => c.pat.subs, 'The SUB of the pattern, from 0'), LIFE = () => W.S88SubLife;
const NOTE = '{s, n, l, v}: step, MIDI note, length in steps, velocity 1 to 127. In a script, a row: [0, "C4", 4, 100]', PICKED = 'The notes, by their numbers in the pattern', corner = say('An end of the rhythm cube: METRIC, SYNC, EUCLID and its hits, or PATTERN and a pattern\'s name');
C.about({
  // patterns and notes
  'pattern.pattern': say('The pattern {notes, lanes, len}'), 'notes.v': pick('The view', ['ROLL', 'STEPS', 'STAFF']), 'notes.d': num('How far; under 0 down', undefined, undefined, 'semitones'), 'notes.idxs': say(PICKED), 'notes.to': say('What changes: each [note, {s, n, l, v, ...}], the note by its number'), 'notes.notes': say('The notes: each ' + NOTE),
  'cell.notes': say(words('pattern-initial-notes')),
  'note.notes': say('The notes: each ' + NOTE), 'note.mono': say('One note at a time: a new one ends the one before'), 'note.words': say('The words they are sung to'), 'note.i': noteAt, 'note.l': num('How long', 0, undefined, 'steps'), 'note.n': num('A MIDI note: c4, or 60', 0, 127), 'note.shape': word('The chord', () => M.CHORDS), 'note.v': num('How hard', 1, 127), 'note.o': num('Off the step, in hundredths of one', -50, 50), 'note.s': num('The step it starts at, from 0', 0, undefined, 'steps'), 'note.at': num('The step to cut it at', 0, undefined, 'steps'),
  'take.i': num('Which time round, from 0', 0), 'sel.idxs': say(PICKED), 'sel.grid': num('How far apart the places are', 0.125, 64, 'steps'), 'sel.add': say('Add them to the ones chosen'), 'sel.i': noteAt, 'sel.dn': num('How far up; under 0 down', undefined, undefined, 'rows'), 'sel.ds': num('How far later; under 0 earlier', undefined, undefined, 'steps'), 'sel.exact': say('By semitones, not by notes of the scale'), 'sel.wrap': say('What goes off one end comes in at the other'), 'sel.dl': num('How much longer; under 0 shorter', undefined, undefined, 'steps'), 'sel.v': num('How hard', 1, 127), 'sel.amount': num('How far a note may drift', 0, 50), 'sel.by': num('How many times as long', 0, 8), 'sel.from': num('The step that stays where it is', 0, undefined, 'steps'),
  'sel.k': { tip: 'The field of the notes', choices: [['v', 'VELOCITY'], ['p', 'CHANCE'], ['c', 'CONDITION'], ['r', 'REPEATS'], ['g', 'SLIDE'], ['a', 'ACCENT'], ['rv', 'RELEASE VELOCITY'], ['f', 'FLAM'], ['j', 'JOIN']].map(([value, label]) => ({ value, label })) },
  'chalk.rhythm.id': word('The rhythm to put on the grid',()=>['hold','current','euclid',...Object.values(W.S88Rhythm.grids).flat()]),
  'chalk.rhythm.k': num('How many hits in each cycle',1,64), 'chalk.rhythm.n':num('Steps in the cycle',1,64),
  'chalk.rhythm.turn':say('How many steps to rotate left'), 'chalk.rhythm.source':num('Copy the starts on this track, from 0',0),
  'chalk.rhythm.clip':num('Limit the source to this clip, from 0',0), 'chalk.rhythm.saved':num('Use a saved rhythm, from 0',0),
  'chalk.rhythm.period':num('Length of a custom cycle in sixteenths',.25), 'chalk.rhythm.hits':say('Increasing start times in sixteenths'),
  'chalk.rhythm.keep':say('Save a copy in this song under this name'), 'chalk.rhythm.list':say('Apply to these mark numbers, from 0'),
  'chalk.line.v':num('Velocity',1,127), 'chalk.line.from':num('Start in sixteenths',0), 'chalk.line.to':num('End in sixteenths, excluded',0),
  'chalk.line.y':num('Starting pitch in cents or pad number times 100 plus 50',0,12700),
  'chalk.line.end':num('Ending pitch in cents',0,12700), 'chalk.line.index':num('Replace this line, from 0',0),
  'roll.snap.rhythm':say('Use the rhythm chosen with chalk.rhythm on this track'),
  // drums and their rhythms
  'rhythm.a': corner, 'rhythm.b': corner, 'rhythm.feel.a': word('The feel', () => W.S88Rhythm.FEELS), 'rhythm.feel.b': word('The feel to go towards', () => W.S88Rhythm.FEELS), 'rhythm.n': num('How many steps', 1, 64, 'steps'), 'rhythm.x': axis('X'), 'rhythm.y': axis('Y'), 'rhythm.z': axis('Z'), 'rhythm.places': say(DRAWN), 'rhythm.sweep': say('From few hits to many over the bars'), 'rhythm.d': way('fewer', 'more'), 'rhythm.f': num('How far from the one feel to the other', 0, 100, '%'),
  'drum.a': flag('Accent it'), 'drum.f': num('Flam it', 0), 'drum.v': num('How hard', 1, 127), 'drum.every': num('A hit every so many steps', 1, undefined, 'steps'), 'drum.from': num('The first step, from 0', 0, undefined, 'steps'), 'drum.hits': num('How many hits', 0, (c, a) => W.S88Edits.padLength(c.pat, a.pad)), 'drum.turn': num('Turned round by', undefined, undefined, 'steps'), 'drum.by': num('How far later; under 0 earlier', undefined, undefined, 'steps'), 'drum.i': noteAt, 'pad.tap': say('Play it once, not until it is stopped'), 'drum.tap': say('Play it once, not until it is stopped'),
  'step.n': num('A MIDI note: c4, or 60', 24, 84), 'step.v': num('How hard', 1, 127),
  // lanes, the roll, mangles
  'lane.points': say('Points with a glide from each to the next, 0 to 127'), 'lane.v': num('The value; -1 none there', -1, 127), 'lane.play.v': pick('How the lane goes round', ['LOOP', 'ONCE', 'PING-PONG']), 'lane.s0': num('The first step, from 0', 0, undefined, 'steps'), 'lane.s1': num('The last step, from 0', 0, undefined, 'steps'), 'lane.v0': num('The value at the first step', 0, 127), 'lane.v1': num('The value at the last step', 0, 127), 'lane.amount': num('How far a value may drift', 0, 127), 'lane.d': way('smaller', 'larger'),
  'roll.axis': word('Time, or the rows', () => ['x', 'y']), 'roll.d': way('out', 'in'), 'roll.by': num('How far; under 0 back', undefined, undefined, 'steps'),
  'mangle.op': pick('An operator\'s own; none given: the pattern\'s', ['A', 'B', 'C', 'D']), 'mangle.type': word('The mangle', () => D().MANGLE_DEFS.map((/** @type {any} */ m) => m.type)), 'mangle.i': num('The mangle in its row, from 0', 0), 'mangle.k': say('Which of its settings, by name'),
  // SUBs
  'sub.k': subAt, 'sub.lo': num('The lowest row: a MIDI note, or a pad', 0, 127), 'sub.hi': num('The highest row: a MIDI note, or a pad', 0, 127), 'sub.len': num('How long', 1, undefined, 'steps'), 'sub.v': index('variations', (c, a) => (c.pat.subs[a.k] || {}).vars, 'The variation, from 0'), 'sub.moveVar.to': num('The place it goes to, from 0', 0), 'sub.type': word('The kind of SUB', () => W.S88SubTypes.ids),
  'sub.rule': say('The rule its cells live by: a name (CONWAY) or its text (B3/S23, W30)'), 'sub.shape': word('The first picture', () => W.S88Automata.SHAPES.map((/** @type {any} */ s) => s[0])), 'sub.cells': say('The first picture, cell by cell: each column + 256 x row'), 'sub.fill': num('How full the first picture is', 0, 100, '%'), 'sub.wrap': flag('The edges join'), 'sub.end': word('What comes after it settles', () => LIFE().ENDS), 'sub.every': num('Times the pattern plays before the next picture', 1, 16), 'sub.step': num('Steps to a cell', 1, 16, 'steps'), 'sub.keys': word('The rows: notes of the scale, five of them, or all', () => LIFE().KEYS), 'sub.most': num('Notes at once, at most', 1, 16), 'sub.join': flag('Cells side by side are one long note'), 'sub.life.v': num('How hard', 1, 127), 'sub.flat': flag('Every note as hard as the others'), 'sub.fresh': flag('Only cells just born play'),
  'sub.from': say('The first note [step, MIDI note]'), 'sub.to': say('The second note [step, MIDI note]'), 'sub.when': word('When the first note does this', () => W.S88Schema.SUB_WHEN), 'sub.then': word('the second does this', () => W.S88Schema.SUB_THEN), 'sub.notes': say('The notes of the group: each [step, MIDI note]'), 'sub.g': num('The group, from 1', 1, 8), 'sub.how': word('How the group takes turns', () => W.S88Schema.SUB_HOW), 'sub.resize.how': word('What becomes of its notes', () => ['crop', 'tile', 'stretch']), 'sub.n': num('How many of them play', 1),
  // sections, scenes and the song over time
  'section.mode': word('How the change is made; empty: none', () => ['', ...M.REMIX_MODES]), 'section.source': say('The script a change of its own came from'), 'section.beat': num('The beat it starts at; -1 worked out', -1, 65535, 'beats'), 'section.show': say('Go to the page that edits it'), 'section.blank': say('With no patterns in it'), 'section.vary': track, 'section.tracks': say('The tracks that get patterns of their own, from 0'), 'section.patterns': say('The pattern of each track; -1 none'), 'section.here': say('In this section only'), 'section.own': say('Take its patterns away too'), 'section.steps': say('A change of its own, step by step: each {op, parts}, 1 to 16 of them'), 'section.v': num('The sound the track changes to there; -1 none', -1), 'section.scene.add': say('Add a section that plays it, in place of changing this one'),
  'arrange.d': way('out', 'in'), 'arrange.step': num('Where in the song', 0, undefined, SIXTEENTH), 'arrange.bar': num('The bar, from 0', 0, undefined, 'bars'), 'arrange.bars': say('A bar at a time: each the pattern every track plays, from 0, -1 at rest'), 'form.i': scene,
  'cell.list': say('Pairs of [track, bar], both from 0. For example, [[0, 0], [1, 4]]'),
  'cell.p': { of: 'patterns', tip: 'The track\'s pattern, from 0; -1 rests', min: -1, max: (c, a) => trackOf(c, a).patterns.length - 1 }, 'cell.alone': say('In this section only: its scene is copied first if others use it'), 'cell.lane': num('The lane to open, from 0', 0), 'cell.len': num('How long', 1, 256, 'steps'),
  'remix.v': pick('Let go or hold', ['LET GO', 'HOLD']),
  // samples and recordings
  'sample.group': word('The group of samples', groupsOf), 'sample.how': word('Where to cut', () => A().CHOP_BY.map((/** @type {any} */ x) => x.id)),
  'audio.at': num('Where on the song, from its start', 0, undefined, SIXTEENTH), 'audio.split.at': num('Where to cut', 0, undefined, 'frames'), 'audio.k': clip, 'audio.j': clip, 'audio.from': num('The first frame', 0, undefined, 'frames'), 'audio.to': num('The last frame', 0, undefined, 'frames'), 'audio.op': word('What to do to the selection', () => A().AUDIO_TOOLS.map((/** @type {any} */ x) => x.op)), 'audio.back': say('Join it to the one before, not the one after'), 'clip.clip': say('The clip {media, at, ...}: its recording by id, where it starts in sixteenths'),
  'comp.len': num('How long', 0, undefined, SIXTEENTH), 'comp.from': num('Where the choice starts, from the comp\'s start', 0, undefined, SIXTEENTH), 'comp.to': num('Where the choice ends', 0, undefined, SIXTEENTH), 'comp.fade': num('How long one take fades into the next', 0, 500, 'ms'), 'comp.laneName': say('What to call the lane'), 'comp.laneCol': num('The colour of the lane, from 0', 0, 7), 'comp.media': num('The recording it is made into, by id', 0),
  // automation along the song
  'auto.track': track, 'auto.g': index('buses', c => c.s.buses || [], 'The bus, from 0'), 'auto.param': say('What it moves, by its id'), 'auto.module': say('The part of the song it is in, when it is no track: the master or a bus'), 'auto.label': say('What to call the lane'), 'auto.lo': num('The setting at 0'), 'auto.hi': num('The setting at 1'), 'auto.points': say('The points: each {bar, val, curve}, val 0 to 1'), 'auto.mode': word('In place of the setting, or added to it', () => ['override', 'offset']), 'auto.bar': num('The bar, from 0', 0, 9999, 'bars'), 'auto.val': num('How far from the low end to the high', 0, 1), 'auto.curve': word('How it goes on to the next point', () => ['linear', 'exp', 'log', 'smooth', 'step']), 'auto.index': num('The point of the lane, from 0', 0), 'auto.kind': say('The shape: RISE, FALL, SWELL, DROP or WAVE'),
});
const layer = pick('The layer of the picture, 1 to 4', ['1', '2', '3', '4']);
const filmAt = index('scenes', c => ((/** @type {any} */ (c.s).film || {}).scenes || c.s.sections), 'The scene of the film, from 0');
C.about({
  // the picture
  'film.i': filmAt, 'film.to': index('scenes', c => ((/** @type {any} */ (c.s).film || {}).scenes || c.s.sections), 'The place it goes to, from 0'), 'film.film': say('The film {scenes}'), 'film.look.look': say('The look: CITY, MACHINE, REEL, ROAD, WILD, SPACE, LIGHT or TAPE'), 'film.seed': num('Which pictures of the look, from 0', 0), 'film.title': say('What it says at the start'), 'film.end': say('What it says at the end'), 'film.shape.shape': say('WIDE, TALL (upright) or SQUARE'), 'film.scene': say('The scene {name, bg, layers, ...}'), 'film.set': say('The settings to change, by name'), 'film.change.set': say('How it comes in {mode, beats, soft, border, set, ...}'), 'film.thing': say('The thing {kind, ...} and its settings'), 'film.id': say('The thing, by its id'), 'film.layer': pick('The layer, 0 at the front', ['1', '2', '3', '4']), 'film.dir': way('back', 'forward'),
  // the shell: files, presets, the band, words, keys, MIDI
  'disk.file': say('The file of the demo'), 'disk.kind': word('A song you saved, or one that comes with the machine', () => ['saved', 'demo']), 'init.i': num('The part of the song, from 0', 0),
  'preset.for': word('What it is a preset of', () => ['kit', 'pad', 'patch', 'insert', 'fx', 'mangles', 'grooves', 'library', 'voice', 'op']), 'preset.kind': word('The kind of preset', () => ['patches', 'kits', 'fx', 'inserts', 'mangles', 'grooves', 'library', 'voices']), 'preset.slot': num('The slot it goes in, from 0', 0, 7), 'preset.op': op,
  'band.col': word('The column to sort by', () => ['NAME', 'YEAR', 'PLACE', 'FAMILY', 'BPM', 'MODE']), 'band.m': num('The player, from 0', 0, 3), 'band.staff': pick('The hand', ['RIGHT', 'LEFT']), 'band.part': pick('The hand', ['RIGHT', 'LEFT']), 'band.genre': say('The genre, by name'),
  'band.sliderCross.value': num('Where the layer is halfway to the target', 0, 100, '%'),
  'band.sliderTune.on': flag('Keep the tune as it is, or let it change'), 'band.sliderCompare.on': flag('Hear the original when on and the slider when off'),
  'band.blend': say('A second genre to mix into the target, by name; empty for none'), 'band.mix': num('How much of the second genre to mix in', 0, 100, '%'), 'band.layer': word('The slider layer', () => W.S88App.slider?.layers() || []), 'band.on': flag('Hold the layer where it stands, or release it'),
  'words.k': section, 'words.by': num('1 holds it a note longer, -1 a note less', -1, 1), 'words.how': word('Who sings, and how', () => W.S88App?.W?.HOWS || []), 'words.apart': word('How far apart the doubled voices are', () => ['SAME', 'OCTAVE']), 'words.hum': word('What is hummed', () => ['OO', 'AH']), 'words.third': word('Where the second voice is', () => ['ABOVE', 'BELOW']), 'words.idxs': say(PICKED), 'words.syl': say('A syllable for each note: each {w}'), 'words.text': say('The words; none takes them away'), 'words.i': noteAt, 'words.word': say('The word, in small letters'),
  'keys.n': num('A MIDI note: c4, or 60', 0, 127), 'keys.tap': say('Play it once, not until it is let go'), 'keys.vel': num('How hard', 1, 127), 'keys.notes': say('The MIDI notes to play together'), 'keys.ms': num('How long', 1, undefined, 'ms'), 'keys.own': say('At its own pitch, not the keyboard\'s octave'), 'keys.key': say('The key that plays it, so that letting go stops it'), 'aud.kind': pick('What goes round', ['NOTE', 'ARP', 'PATTERN']),
  'zone.z': index('zones', c => A().zones(c.s), 'The keyboard zone, from 0'), 'zone.end': word('The end to learn', () => ['lo', 'hi']), 'midi.p': num('The MIDI port, from 0', 0),
  // the loops and the decks
  'loss.k': { ...num('The loop, from 0', 0, 3), of: 'tape loops' }, 'loop.k': { ...num('The loop, from 0', 0, 3), of: 'loops' }, 'loss.tracks': flag('For a loop of the tracks, not of an input'),
  'dj.kept.name': say('The song, by the name it is kept under'), 'midi.at': say('Where the setting is in the song: tracks.2.patch.cut, or tracks.2.host:level for a knob of its instrument'), 'midi.cc': num('The controller; -1 none', -1, 127), 'midi.move.v': num('Where the controller is', 0, 127),
  'dj.deck': pick('The deck', ['A', 'B']), 'dj.genre': say('The genre, by name; none: this song'), 'dj.at': num('How far through the song', 0, 1), 'dj.dir': way('back', 'ahead'), 'dj.band': word('The band', () => ['hi', 'mid', 'low']), 'dj.places': say('The places, two or more: each {x, y, z, t}, t in ms'), 'dnb.k': num('The slice, from 0', 0), 'dnb.s': num('The step of the grid, from 0', 0, 31, 'steps'), 'dnb.n': num('A MIDI note: c4, or 60', 0, 127), 'dnb.l': num('How long', 1, undefined, 'steps'), 'dnb.i': num('The two bars, from 0', 0),
  // scripts and what they show
  'spl.k': num('The setting, from 0', 0), 'spl.recall.k': subAt, 'spl.scope.k': section, 'spl.source': say('Show its script, not its settings'), 'spl.hit': say('Play one hit in place of the pattern'), 'spl.side': say('What is between left and right alone'), 'spl.hold': num('How long the note is held', 0), 'spl.velocity': num('How hard', 1, 127), 'spl.dry': say('Without the effect'), 'spl.band': num('The band to hear alone, from 0', 0), 'spl.hear': say('Play it too'),
  'spl.ch': layer, 'spl.words': say('The words in the picture'), 'spl.bypass': say('Leave the changes out'), 'spl.scene': word('What to do with the picture\'s own script', () => ['open', 'play', 'apply', 'cancel']), 'spl.field.scene': say('It is a setting of the scene'), 'spl.control.scene': say('It is a setting of the scene'), 'spl.savePicture.only': say('For this clip alone: a scene of its own'), 'spl.copy': say('As a new scene'), 'spl.at': num('Where to look, from 0', 0), 'spl.playing': say('Let it run'), 'spl.j': num('The setting, from 0', 0), 'spl.draft': say('The draft, not the song'), 'spl.preview': say('Show it in the preview'), 'spl.layer': layer, 'spl.bar': num('The bar, from 0', 0, 999, 'bars'), 'spl.clip': say('For the clip there alone'), 'spl.only': say('In one section only'), 'spl.include': say('The arguments to write in the line, by name'),
  'spl.compare.action': { tip: 'What to hear or choose', choices: ['saved', 'mix', 'all', 'toggle', 'stop'] }, 'spl.action': say('The panel\'s button, by its kind'), 'spl.i': num('The variation, from 0', 0), 'spl.row': num('The panel\'s row, from 0', 0), 'spl.token': num('The run of the script it belongs to'),
  'track.playsInto.value': num('The track whose instrument it plays, counted from 1; 0: its own', 0),
  'phrase.text': say('The notes, such as "c4 e g [a b]"'), 'phrase.style': { tip: 'How they are written', choices: ['notes', 'intervals', 'tracker'] }, 'phrase.bar': num('The bar of the pattern, from 1', 1, 4, 'bars'), 'phrase.from': num('The step it starts at, from 0', 0, 63, 'steps'), 'phrase.how': { tip: 'What to do: up, down, octaves, scale steps, upside down, backwards, a voice added, taken out', choices: ['up', 'down', 'oct', 'step', 'inv', 'rev', 'harm', 'del'] }, 'phrase.by': num('How far: semitones, octaves, scale steps, or the interval of the voice added'), 'phrase.voices': num('How many voices', 2, 4), 'phrase.develop': say('Vary each voice and the second time round'), 'phrase.stage': { tip: 'How much of the fugue', choices: () => W.S88Phrase.FUGUE_STAGES.map((/** @type {string} */ label, /** @type {number} */ i) => ({ value: i + 1, label })) }, 'phrase.tracks': say('The tracks of the voices, from 0, the first the figure\'s'),
  // the courses, the studios and the playful pages
  'course.phase': num('The lesson, from 1', 1), 'course.cantus': num('The melody of the lesson, from 1', 1), 'course.which': word('The one shown, or yours', () => ['example', 'task']), 'course.number': num('The mark, from 1', 1), 'course.step': num('The step, from 0', 0, 63, 'steps'), 'course.k': num('The mistake to mend, from 0', 0), 'course.n': num('A MIDI note: c4, or 60', 0, 127),
  'studio.card': index('studios', () => A().STUDIOS, 'The studio, from 0'), 'studio.tool': num('The studio\'s tool, from 0', 0), 'studio.k': num('The studio\'s keyboard, from 0', 0), 'studio.group': say('The group of its sounds, by name'),
  'play.dir': way('back', 'on'), 'play.radius': num('How far out the orbit is', 0.22, 0.94), 'play.x': num('From left to right', -1, 1), 'play.y': num('From front to back', 0.04, 0.96), 'play.cue': { tip: 'What the players do', choices: ['POCKET', 'BREAK', 'SWELL', 'SOLO', 'FILL'] }, 'play.tool': { tip: 'What a touch plants', choices: ['STONE', 'REED', 'FIREFLY', 'ERASE'] }, 'play.preset': say('The preset, by name'), 'play.k': num('The scene of the story, from 0', 0, 3), 'play.mood': { tip: 'Where the story turns', choices: ['BRIGHTER', 'DARKER', 'TWIST'] }, 'play.text': say('The caption, 64 letters'), 'play.mode': { tip: 'How it is played', choices: ['HARP', 'RIBBON', 'PADS'] }, 'play.d': way('down', 'up'), 'play.i': num('The station, from 0', 0), 'play.line': say('The line, by its colour'), 'play.deg': num('The note of the scale, from 0', 0, 12), 'play.style': { tip: 'How the answer comes', choices: ['ECHO', 'ANSWER', 'HARMONY', 'JAZZ'] },
  // what other work holds: only what is sure
  'motion.x': say('Where across'), 'motion.y': say('Where down'), 'motion.w': say('How wide'), 'motion.h': say('How high'), 'motion.text': say('The words'),
  'design.x': say('Where across'), 'design.y': say('Where down'), 'design.bar': num('The bar, from 0', 0, undefined, 'bars'), 'design.velocity': num('How hard', 1, 127), 'design.label': say('What it is called'), 'design.year': num('The year it comes from'),
  'room.tape.x': say('Where across'), 'room.tape.y': say('Where down'), 'room.air.x': say('Where across'), 'room.air.y': say('Where down'), 'lesson.n': num('A number: a note of the tune, or how many bars, as the command says'), 'jam.code': say('The code the other player gave'), 'jam.room': say('The room, by name'), 'sdk.path': say('Its place in the design'),
  'notation.t': track, 'notation.p': pattern, 'notation.i': noteAt, 'notation.idxs': say(PICKED),
  'notation.track': track, 'notation.tracks': say('The tracks included, from 0'),
  'notation.bar': num('The bar in written order, from 0', 0, undefined, 'bars'),
  'notation.at': num('Where in written bars, from 0', 0, undefined, 'bars'),
  'notation.count': num('How many bars', 1, 16, 'bars'),
  'notation.fromBar': num('The first written bar, from 0', 0, undefined, 'bars'),
  'notation.toBar': num('The last written bar, from 0', 0, undefined, 'bars'),
  'notation.fromStep': num('The step it starts at, from 0', 0, undefined, 'steps'),
  'notation.toStep': num('The step it ends at', 0, undefined, 'steps'),
  'notation.step': num('The step within the bar, from 0', 0, undefined, 'steps'),
  'notation.s': num('Where in the pattern, from 0', 0, 255, 'steps'),
  'notation.ds': num('How many steps to shift', -64, 64, 'steps'),
  'notation.o': num('Fine step offset in hundredths', -100, 100),
  'notation.n': num('A MIDI note: c4, or 60', 0, 127),
  'notation.dn': num('How many semitones to shift', -48, 48),
  'notation.l': num('How long', 0.01, 256, 'steps'),
  'notation.v': num('How hard', 1, 127),
  'notation.vc': num('The voice in the staff, 1 to 4', 1, 4),
  'notation.sp': num('Enharmonic spelling shift, -2 to 2', -2, 2),
  'notation.tup': say('Tuplet ratio [actual, normal], or null to clear'),
  'notation.fi': num('Fingering (1 to 5; 0 clears)', 0, 5),
  'notation.rest': flag('Insert or convert to an explicit rest'),
  'notation.tie': { tip: 'Tie across bar or extend', choices: ['start', 'stop', 'extend', 'none'] },
  'notation.slur': { tip: 'Slur mark', choices: ['start', 'stop', 'continue', 'none'] },
  'notation.art': { tip: 'Articulation mark', choices: ['staccato', 'staccatissimo', 'tenuto', 'accent', 'strong-accent', 'marcato', 'pizz', 'arco', 'none'] },
  'notation.orn': { tip: 'Ornament mark', choices: ['trill', 'mordent', 'inverted-mordent', 'turn', 'none'] },
  'notation.dy': { tip: 'Dynamic marking', choices: ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'fp', 'sfz', 'none'] },
  'notation.wedge': { tip: 'Hairpin dynamic wedge', choices: ['crescendo', 'diminuendo', 'stop', 'none'] },
  'notation.w': say('The lyric syllable on the note'),
  'notation.notes': say('Chord or group of note specs at the bar/step'),
  'notation.marks': flag('Erase notation markings in range'),
  'notation.rests': flag('Erase explicit rests in range'),
  'notation.clef': say('The clef: treble, bass, alto, tenor, percussion, or {sign, line, oct}'),
  'notation.fifths': num('Key signature accidentals (-7 flats to +7 sharps)', -7, 7),
  'notation.minor': flag('Minor key signature mode'),
  'notation.key': num('Tonic pitch class, 0 to 11', 0, 11),
  'notation.scale': say('The scale name'),
  'notation.num': num('Beats per bar (numerator)', 1, 32),
  'notation.den': { tip: 'Beat unit (denominator)', choices: [1, 2, 4, 8, 16] },
  'notation.symbol': { tip: 'Time signature symbol', choices: ['common', 'cut', 'normal'] },
  'notation.bpm': num('Tempo in beats per minute', 20, 300, 'bpm'),
  'notation.transpose': say('Written-to-sounding transposition {diatonic, chromatic, oct}'),
  'notation.playsInto': num('Track index whose instrument it plays, or -1 for its own', -1),
  'notation.patch': say('Instrument patch name or patch object'),
  'notation.rehearsal': say('Rehearsal mark text, or empty to clear'),
  'notation.times': num('Total repeat passes', 2, 64),
  'notation.clear': flag('Clear the repeat, ending, or jump'),
  'notation.repeatIndex': num('Which repeat block, from 0', 0),
  'notation.passes': say('List of pass numbers for this volta ending, e.g. [1]'),
  'notation.kind': word('The variation or jump kind', () => W.S88PhraseVary ? [...W.S88PhraseVary.KINDS.map((/** @type {any} */ k) => k.id), 'segno', 'coda', 'dacapo', 'dalsegno', 'tocoda', 'fine'] : []),
  'notation.targetBar': num('Jump target bar, from 0 (-1 for start)', -1),
  'notation.afterRepeat': num('Only take jump after repeat (1) or always (0)', 0, 1),
  'notation.mode': { tip: 'Where the variation goes', choices: ['after', 'inplace', 'ending'] },
  'notation.semitones': num('Transposition distance in semitones', -24, 24),
  'notation.steps': num('Scalewise sequence step shift', -14, 14),
  'notation.by': num('Harmonic interval in scale steps or semitones', -12, 12),
  'notation.tile': flag('Tile diminution to fill the phrase span'),
  'notation.contour': { tip: 'Dynamic contour for shape variation', choices: ['cresc', 'dim', 'arch'] },
  'notation.articulation': { tip: 'Articulation contour for shape variation', choices: ['staccato', 'legato', 'accent', 'none'] },
  'notation.subKind': word('Inner variation kind for ending variant', () => W.S88PhraseVary ? W.S88PhraseVary.KINDS.map((/** @type {any} */ k) => k.id) : []),
  'notation.bothHands': flag('Vary linked right/left piano hand tracks together'),
  'notation.seed': num('Optional seed for deterministic choice', 0),
  'notation.select.notes': say('Selected note refs {t, p, i, s, n, bar, vc}'),
  'notation.clearSel': flag('Clear the current score selection'),
});
})();
