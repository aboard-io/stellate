// STELLATE 88 core: THE MENU TREE. Everything the graph can do and every setting of the song, each at one place in one tree
// (Track > Sound > Filter > Cutoff), what matters most first, with the kind of control it is, a short name and a short value. No
// drawing: a page, the REPL's help, a menu on a small screen, or any number of knobs and pads are made from it (docs/GRAPH.md).
// The settings come from the schema and are named and grouped by S88Settings; the commands by their families, below.
// Defines window.S88Menu.
(function () {
'use strict';
/** @typedef {{ slot: number, key: string, name: string, label?: string, main?: boolean, kind?: string, names?: string[], value: number, def?: number, min: number, max: number, step?: number, unit?: string, curve?: 'cube' | 'log' | 'time' | 'lin', pad?: number }} HostKnob */
/** @typedef {{ p: HostKnob, t: number, display: HostKnob }} HostNode */
/** @typedef {{ path: string, name: string, short: string, control: MenuControl['control'] | '', song?: string, at?: Record<string, number>, node?: SchemaNode, host?: HostNode, field?: string, by: string[], id?: string, about?: string }} Leaf */
/** @typedef {{ path: string, name: string, short: string, kids: string[], leaves: Leaf[], group?: boolean, list?: string | undefined }} Place */
/** @typedef {{ label?: string, list?: unknown[], min?: number, max?: number, def?: unknown, about?: string }} SaysInfo */
const C = window.S88C, M = window.S88, O = window.S88Ops, Sch = window.S88Schema, T = window.S88Settings, D = window.S88D;
const JOIN = ' > ', last = (/** @type {string} */ p) => p.slice(p.includes(JOIN) ? p.lastIndexOf(JOIN) + JOIN.length : 0), up = (/** @type {string} */ p) => p.includes(JOIN) ? p.slice(0, p.lastIndexOf(JOIN)) : '';

// ======================================================================= the top of it, in order
const TOP = ['Song', 'Arrange', 'Track', 'Mix', 'Room', 'Video', 'Studios', 'Browser', 'Settings'];
// ======================================================================= where the parts of a song are
// (# is one of a list. What is not here is inside what holds it, under its own name. A kit's pads are the track's sound: the pad in front)
/** @type {Record<string, string>} */
const PLACES = {
  '': 'Song', tracks: 'Track', 'tracks.#.patch': 'Track > Sound', 'tracks.#.patch.ops': 'Track > Sound > Layer', 'tracks.#.patch.ops.#.env': 'Track > Sound > Layer > Envelope',
  'tracks.#.patch.menv': 'Track > Sound > Filter > Envelope', 'tracks.#.patch.lfo': 'Track > Sound > LFO', 'tracks.#.patch.mod': 'Track > Sound > Route', 'tracks.#.patch.drv': 'Track > Sound > Driver',
  'tracks.#.patch.strip': 'Track > Sound > Pad strip', 'tracks.#.patch.strip.inserts': 'Track > Sound > Pad strip > Effect', 'tracks.#.patch.strip.eq': 'Track > Sound > Pad strip > Tone',
  'tracks.#.inserts': 'Track > Effect', 'tracks.#.eq': 'Track > Tone', 'tracks.#.place': 'Track > Place in the room', 'tracks.#.patterns': 'Track > Clip', 'tracks.#.comps': 'Track > Audio clip > Takes', 'tracks.#.mic': 'Track > Mic',
  mix: 'Mix', 'mix.inserts': 'Mix > Effect', 'mix.eq': 'Mix > Tone', buses: 'Mix > Bus', 'buses.#.inserts': 'Mix > Bus > Effect', 'buses.#.eq': 'Mix > Bus > Tone', console: 'Mix > Console',
  progs: 'Arrange > Chords', scenes: 'Arrange > Scene', sections: 'Arrange > Section', automation: 'Arrange > Automation', perform: 'Song > Ramps and stutter', remix: 'Arrange > Remix', prog: 'Arrange > Chords > Old chords',
  loops: 'Arrange > Loops', loss: 'Studios > Loss', 'loss.#.inserts': 'Studios > Loss > Effect', tapeTable: 'Room > Tape', zones: 'Settings > Keyboards > Zone', tempo: 'Song > Tempo change', stage: 'Mix > Stage', theory: 'Studios > Learn > World music', machine: 'Settings > Machine', limits: 'Settings > Limits', io: 'Settings > Inputs and outputs',
  tables: 'Browser > Wave cubes', cubes: 'Browser > Wave cubes', paths: 'Browser > Path', micro: 'Browser > Microcode', transforms: 'Browser > Transforms', videoLab: 'Video', drawings: 'Video', labs: 'Studios > Labs',
};
/** a setting that is at home elsewhere than in what holds it @type {Record<string, string>} */
const AWAY = { master: 'Mix', lossDry: 'Studios > Loss', mixWas: 'Mix', curScene: 'Arrange > Scene', 'tracks.#.cur': 'Track > Clip', sampleLoops: 'Browser', importEra: 'Browser', film: 'Video > Film', band: 'Studios > Band' };
/** groups of a layer's settings that only a voice has: they are under it */
const VOICED = new Set(['Singers', 'How together', 'Mouth', 'Model', 'Throat', 'Vibrato', 'Phrasing', 'Words', 'Breath'].map(n => 'tracks.#.patch.ops.# ' + n));
/** parts of a song that are no place of their own, and why @type {Record<string, string>} */
const LEFT = {
  loops: 'the loops as they stand, written down by the looper: a loop\'s commands set them', v: 'the version of the format', id: 'a name for the machine', s85: 'kept from an old song', fold: 'kept from an old song', 'tracks.#.insert': 'the first of inserts, as it was once', 'tracks.#.sounds': 'the track\'s other sounds, each as its Sound is when chosen', transformLinks: 'live transform links managed by transform.* commands',
};
// ======================================================================= where the commands are: a family, or a command by its name
/** @type {Record<string, string>} */
const HOMES = {
  Song: 'song edit', 'Song > Transport': 'transport take', 'Song > Transport > Keys': 'keys', 'Song > Transport > Jam': 'jam', 'Song > Transport > Listen': 'aud follow',
  'Song > File': 'file files disk init', 'Song > Tempo change': 'tempo', 'Song > Tuning': 'tuning', 'Song > Piece': 'score scores',
  Arrange: 'arrange form', 'Arrange > Scene': 'scene live session', 'Arrange > Section': 'section', 'Arrange > Cell': 'cell', 'Arrange > Marker': 'marker', 'Arrange > Automation': 'auto', 'Arrange > Remix': 'remix',
  'Arrange > Chords': 'prog', 'Arrange > Chords > Chord': 'chord chords', 'Arrange > Loops': 'loop',
  Track: 'track', 'Track > Sound': 'sound patch', 'Track > Sound > Presets': 'preset presets pop', 'Track > Sound > From a recording': 'model', 'Track > Sound > Layer': 'op', 'Track > Sound > Layer > Envelope': 'env', 'Track > Sound > Layer > Voice': 'voice', 'Track > Sound > Layer > FM': 'fm',
  'Track > Sound > Layer > Sample': 'sample', 'Track > Sound > Layer > Morph': 'morph',
  'Track > Sound > Filter': 'filter', 'Track > Sound > LFO': 'lfo', 'Track > Sound > Route': 'mod', 'Track > Sound > Driver': 'drv', 'Track > Sound > Chip': 'chip', 'Track > Sound > Path': 'path', 'Track > Sound > Pad strip': 'pad',
  'Track > Sound > Rack': 'rack', 'Track > Sound > Instrument': 'instrument', 'Track > Effect': 'insert', 'Track > Effect > Grid': 'grid', 'Track > Tone': 'eq', 'Track > Place in the room': 'place', 'Track > Plug-in': 'plugin',
  'Track > Clip': 'pattern', 'Track > Clip > Note': 'note', 'Track > Clip > Step': 'step', 'Track > Clip > Drums': 'drum', 'Track > Clip > Drums > Rhythm': 'rhythm groove', 'Track > Clip > Drums > Breaks': 'dnb', 'Track > Clip > Chosen notes': 'sel', 'Track > Clip > Notes': 'notes phrase', 'Track > Clip > Tools': 'roll',
  'Track > Clip > Notation': 'notation', 'Track > Clip > Transform': 'transform', 'Track > Clip > Lane': 'lane', 'Track > Clip > Sub': 'sub', 'Track > Clip > Mangle': 'mangle', 'Track > Clip > Words': 'words',
  'Track > Clip > Typed': 'word', 'Track > Clip > Handwriting': 'hand', 'Track > Clip > Handwriting > Sketch': 'chalk', 'Track > Clip > Handwriting > Sticky notes': 'sticky',
  'Track > Audio clip': 'clip', 'Track > Audio clip > Recording': 'audio', 'Track > Audio clip > Sung notes': 'sung', 'Track > Audio clip > Bounce': 'bounce', 'Track > Audio clip > Free clip': 'free', 'Track > Audio clip > Takes': 'comp',
  Mix: 'mix', 'Mix > Stage': 'stage', 'Mix > Whole song': 'reference', 'Mix > Bus': 'bus', 'Mix > Console': 'console',
  Room: 'room', 'Room > Players': 'stand', 'Room > Scope': 'scope', 'Room > Lights': 'optics', 'Room > Sequencer': 'seq', 'Room > Tape': 'room.tape', 'Room > Air': 'room.air',
  Video: 'video', 'Video > Film': 'film', 'Video > Motion': 'motion', 'Video > Paint': 'paint', 'Video > Synth': 'videosynth', 'Video > Glitch': 'optics.cable optics.power optics.flashes optics.set optics.preset optics.move',
  'Studios > Genre': 'design.genre', 'Studios > Sheets': 'sheets', 'Studios > Genre > Band > Written': 'genre', 'Studios > Genre > Band': 'band', 'Studios > Genre > Ideas': 'intel', 'Studios > Playground': 'playground', 'Studios > Design': 'design',
  'Studios > Loss': 'loss', 'Studios > Tape loop': 'tape', 'Studios > Studio': 'studio', 'Studios > Acoustics': 'acoustics', 'Studios > Production': 'prod', 'Studios > Play': 'play', 'Studios > Decks': 'dj',
  'Studios > Learn > Lesson': 'lesson', 'Studios > Learn > Course': 'course', 'Studios > Learn > Rhythm': 'beat', 'Studios > Learn > World music': 'theory scale',
  'Studios > Learn > Hearing': 'hear', 'Studios > Learn > Pitch': 'tune', 'Studios > Learn > Melody': 'line', 'Studios > Learn > Harmony': 'changes', 'Studios > Learn > Voices': 'voices', 'Studios > Learn > Sound color': 'colour',
  'Studios > Learn > Words': 'verse', 'Studios > Learn > Writing': 'signs', 'Studios > Learn > Chance': 'chance',
  'Studios > Labs': 'lab', 'Studios > Labs > The Yard': 'yard', 'Studios > Labs > Frogs': 'frogs', 'Studios > Labs > Tide': 'tide', 'Studios > Labs > Purl': 'purl', 'Studios > Labs > Proof': 'proof', 'Studios > Labs > Stoats': 'stoats game', 'Studios > Labs > Drones': 'drone', 'Studios > Labs > Machine Builder': 'builder',
  'Studios > Labs > West': 'west', 'Studios > Labs > Life': 'life', 'Studios > Labs > Shapes': 'shapes', 'Studios > Labs > Radiophonic': 'radiophonic', 'Studios > Labs > Chord harp': 'chordHarp', 'Studios > Labs > Stellate 85': 's85', 'Studios > Labs > Synth book': 'synthbook', 'Studios > Labs > New school': 'newSchool', 'Studios > Labs > Visual lab': 'visualLab',
  'Studios > Labs > Weather': 'weather', 'Studios > Labs > Copier': 'copier', 'Studios > Labs > Shadow': 'notice',
  'Browser > Kept': 'library', 'Browser > Wave cubes': 'cube', 'Browser > Path': 'paths', 'Browser > Scripts': 'spl', 'Browser > Scripts > Recorded': 'macro', 'Browser > Scripts > Kit': 'sdk',
  'Settings > Keyboards > Zone': 'zone', 'Settings > Keyboards > MIDI': 'midi', 'Settings > Inputs and outputs': 'io', 'Settings > Machine': 'machine memory', 'Settings > Limits': 'limits', 'Settings > Language': 'app',
  'Settings > Controls': 'controls', 'Settings > Pointer': 'pointer', 'Settings > Page': 'page', 'Settings > Page > Go': 'go', 'Settings > Page > Menus': 'menu list dialog view.menu', 'Settings > Page > View': 'view text icon', 'Settings > Help': 'help', 'Settings > Help > Faults': 'faults glitches',
};
/** a command that is elsewhere than its family @type {Record<string, string>} */
const APART = { 'pad.whole': 'Track > Sound', 'patch.value': 'Track > Sound', 'scene.newProg': 'Arrange > Chords', 'scene.prog': 'Arrange > Chords', 'audio.input': 'Settings > Keyboards', 'machine.dac': 'Settings > Machine' };
/** A FAMILY TOO BIG FOR ONE PLACE, by what its commands are for. What is not here stays at the family's own place, and is what is wanted most
 *  @type {Record<string, Record<string, string>>} */
const SPLIT = {
  song: { Keep: 'save saveAs keep versions restore put init edit zoom', 'Bring in': 'load recordings import openLink original hear audition auditionEnd', Share: 'link export exportStop', Key: 'modulate mode ref', Line: 'line lineExplain' },
  track: { Out: 'out phase sendPre send vca', Words: 'word lang vowel wordsFrom', Plays: 'step playsInto keyedBy capture hand drums para paraTrig lock role mode mic', Freeze: 'freeze unfreeze bounceInPlace', Instrument: 'instrument addPreset knob knobs dac tuning studio', 'Over the song': 'autoMode setTimeBase snap dynamics' },
  transport: { Loop: 'loop loopBars loopOff loopTurn from', Feel: 'metro quant fill' },
  section: { Order: 'move split append add copy remove', Own: 'ghost unlink own', Sound: 'pc vowel launch' },
  cell: { 'The whole part': 'moveAll clearAll pasteAll copyAll', Notes: 'editNotes copyNotes newNotes' },
  word: { Shape: 'len euclid cloud vel pitch hold cascade style unit gate', Marks: 'slide accent cutoff sub drums mangle', Look: 'show rows hear ls where stats labs lines help', Console: 'in out history alias clear genre' },
  lane: { Shape: 'shape intensity line ramp smooth invert randomize humanize' },
  sub: { Versions: 'addVar duplicateVar removeVar moveVar', Groups: 'group ungroup dissolve', Kind: 'type life line unline resize mutate' },
  voice: { Way: 'aim aimPoint pathOn pathLoop pathClear leg' },
  pattern: { Play: 'launch queue keepBar', Change: 'put clear double' },
  sample: { Cut: 'chopBy chop toKeys toKit', Loop: 'loopFind loopNext regionLoop', Map: 'map region regionFind sfz', Age: 'interp codec era importEra' },
  chip: { Lanes: 'add remove start bus ratio op voice bar tick point', Place: 'place unplace' },
  bus: { Level: 'level pan vca mute solo', Out: 'out send sendPre' },
  sel: { Choose: 'set toggle all none field', Move: 'nudge move copyTo time quantize humanize slide', Length: 'stretch length legato split join', Change: 'flip reverse repeat arp chord strum', Loudness: 'velocity louder shade' },
  drum: { Fill: 'fill fillIn euclid beat pulse other clear', Accent: 'accent velocity accentStep', Pad: 'pad sound tune length shift' },
  clip: { Time: 'speed fit straighten detect reverse slice', Marks: 'mark markMove unmark', Level: 'gainEnv normalize crossfade', Range: 'range transfer consolidate' },
  audio: { Record: 'recIn recOut recCount record recStop', Choose: 'select selectAll selectNone window edit', Shape: 'gain stretchBy trim untrim fx effect', Cut: 'split join angle' },
  sung: { Edit: 'move set time quantise split join remove' },
  op: { Partials: 'partial resynth rsPartial', Modular: 'rack rackKnob modular', 'Wave cube': 'table point morphAxis morph' },
  rack: { Modules: 'module remove apart move read why', Wires: 'wire unwire link stage aux', Look: 'face look case inside open slider', 'As a cube': 'cube flat copy vary', Play: 'keys tune program patch' },
  instrument: { Keep: 'save saveAs load rename export import' },
  insert: { Lab: 'lab program prog row path lay wander duration' },
  lab: { Keep: 'list put save load rename forget export' },
  mix: { Compare: 'ab abForget flat reset', Smart: 'smart smartUndo listen learn forget', 'Old sound': 'era aging space voiceRoom consoleAmount consoleOff' },
  room: { Move: 'place turn move carry lift slide shift tie untie string throw roll unroll', 'Set up': 'set preset size adjust transform style lock bring pins pegs pin unpin lay make cloth pour', Play: 'play pluck finger hit gesture pattern learn inTime bars', Hear: 'mic listen level', Wear: 'wear tear mend scars', Print: 'print printAll clip read forget', Light: 'light look' },
  'room.tape': { Record: 'record dub again erase clear back keep seed', Length: 'lock bars secs more speed later cut hold always grid even section every chord', Tone: 'level hiss feed from send', Machine: 'tilt lean rock rocks dish arm pull flick height light', Things: 'add take move size material drone', Head: 'headState clean' },
  film: { Scene: 'add duplicate remove move set change reset', Things: 'put thingDuplicate thingRemove thingOrder thingShow thingSet thingSwap layer', Cut: 'trim split place ripple rate source', Look: 'look shape words grade spread fx fxMove' },
  motion: { Shape: 'track add pick removeShape raise set text', Keys: 'at keyGo key pose keyRemove ease wait path points' },
  paint: { Brush: 'tool opt mode brush stroke brushFlipX brushFlipY brushTurn brushDouble brushHalve brushColour brushOutline brushHandle brushUndo grab pick gun', Frames: 'exchange onion pickup step beats slot frame addFrame removeFrame', Color: 'fg bg colour spread copyColour swap palette makeSafe', 'Color cycle': 'cycleRange cycleAdd cycleRemove cycleSet cycleFrom', Mask: 'protect invertMask freeMask' },
  'paint.move': { Turn: 'turnX turnY turnZ', Way: 'ease cyclic trails hold still ramp eye way' },
  'design.genre': { Keep: 'open save remove script lend refresh', Start: 'blank search pick fromSong seed fresh reseed', Score: 'event lab action transition tile make', About: 'name tradition origin year place tags practice idiom kin notes map', Players: 'sound tuning member playerStyle perform motion lane', Hear: 'hear hearStop listen mute sweep', Rhythm: 'drum drums hit cell seq length cycle bars density feel', Notes: 'note chords code codeExample rows range lyrics contour lift norep', Rules: 'vary wander take each span must curve tendency pull dial rule flag parameter field num type', Look: 'view zoom colour record' },
  design: { Blocks: 'add select move removeNode formula param wire unwire matrix side slider link source program', Look: 'look juice case place own rackLook', Controls: 'control knob dial setting ride model whole cube', Text: 'textDraft text textRevert script', Kinds: 'tool prog instrument net dsp module studio studioPiece signal', Hear: 'hear hearOn preview' },
  playground: { Genres: 'place blend sample translate route group pin join mute clone remove tug', Players: 'select motion ensemble dialogue', Record: 'record finish capture listen again keep' },
  band: { 'Genre slider': 'sliderTarget slider sliderCross sliderCompare sliderLayer sliderHold sliderTune sliderPick sliderSeed sliderReset sliderCommit', Write: 'newSong another mixIn undo play' },
  play: { Solar: 'solarChord solarOrbit solarCommit', Garden: 'gardenTool gardenWeather gardenClear gardenCapture', Story: 'storySelect storyMood storyCaption storyKeep', Pocket: 'pocketMode pocketVoice pocketOct', Subway: 'subwayStop subwayLine subwayClear subwayCommit', Duet: 'duetNote duetStyle duetAnswer duetClear duetKeep' },
  lesson: { Steps: 'next stay nextLesson prevLesson reset back step backtrack', Help: 'coach hearFix try' },
  course: { Steps: 'visit next skip back stop', Marks: 'mark check mend restore read card place' },
  drone: { Wires: 'peg connect disconnect tie untie wire unwire out insert', Recall: 'store go back hold stay', Keep: 'save load forget keep song' },
  builder: { Parts: 'add place take chain put choose', Play: 'play stop notes step plays', Keep: 'save open use keep print toRoom' },
  paths: { Places: 'tool place addPlace removePlace point lay', Make: 'record fromMorph derive free' },
  studio: { Piece: 'another compare apply example genre fresh copy', Play: 'play keys roll pick part' },
  page: { Songs: 'blank piece songs file original disk bounce keep', 'On a track': 'sounds lanes row snap', Keys: 'midi keys learn' },
  sound: { Keep: 'name init put add edit remove', GM: 'gm builtGm builtHybrid' },
  'design.genre.sec': { Plays: 'role player use prog tune beat parts', Size: 'bars reps size fill' },
  synthbook: { Pages: 'open page turn feed past', Play: 'play stop note key hear hush hold', Keep: 'keep record use sketch' },
  cube: { Frames: 'frameOp frame addFrame dupFrame delFrame moveFrame drawFrame', Shape: 'shape draw harmonics reshape morphTo put capture', Way: 'playFrom aim aimAt place path', Make: 'make rec wander try' },
  spl: { Use: 'effect applyEffect applyVoice voice picture text listen tool', Write: 'insert test compare update example', Controls: 'panel field control scope action recall' },
  prog: { Change: 'transpose semitone fifth relative parallel reverse rotate time smooth path wander', Kept: 'keep library find new duplicate rename remove' },
  chord: { Notes: 'deg root q kind inv invert bass voicing triad addBass pedal', Time: 'beats line split move', Change: 'semitone fifth walk' },
  loop: { Shape: 'half double reverse fade level trim length cycle', Controller: 'learn cc monitor bar' },
  go: { Editors: 'chords arrange table studios mix design files mod sound notes looplab' },
};
/** a package's own families: { lab: 'Labs' } @param {Record<string, string>} table */
const home = table => { for (const f in table) { const v = table[f]; if (v !== undefined) OWN[f] = v; } tree = null; };
/** @type {Record<string, string>} */ const OWN = {};
/** @type {Record<string, string>} */
const FAMILY = Object.fromEntries(Object.entries(HOMES).flatMap(([p, l]) => l.split(' ').map(f => [f, p])));
/** the place of each command of a family that is split @type {Record<string, string>} */
const PART = Object.fromEntries(Object.entries(SPLIT).flatMap(([f, parts]) => Object.entries(parts).flatMap(([name, l]) => l.split(' ').map(x => [f + '.' + x, name]))));
/** @param {string} id */
const homeOf = id => {
  if (APART[id]) return APART[id];
  // (the longest of its beginnings that has a place: design.genre before design)
  const w = id.split('.'), n = w.findIndex((_, i) => { const f = w.slice(0, w.length - i).join('.'); return !!(OWN[f] || FAMILY[f]); });
  if (n < 0) return undefined;
  const f = w.slice(0, w.length - n).join('.'), part = PART[id];
  return [OWN[f] || FAMILY[f], ...part ? [part] : w.slice(w.length - n, -1).map(T.word)].join(JOIN);
};
// ======================================================================= what comes first
// (at a place with much under it: the settings that matter most from below it, before its own. Each is still at home where it is)
/** @type {Record<string, string>} */
const FIRST = {
  'Song > Transport': 'transport.play transport.stop transport.rec transport.metro transport.loop transport.fill',
  Track: 'tracks.#.level tracks.#.pan tracks.#.patch.cut tracks.#.patch.res tracks.#.sends.0 tracks.#.sends.1 tracks.#.decay tracks.#.patch.drive tracks.#.mute tracks.#.solo track.addFree track.capture track.freeze track.unfreeze track.bounceInPlace track.hand track.add track.duplicate track.lock',
  'Track > Sound': 'patch.cut patch.res patch.fenv patch.drive patch.ops.#.env.a patch.ops.#.env.d patch.ops.#.env.s patch.ops.#.env.r patch.glide patch.level patch.width patch.age',
  'Track > Sound > Filter': 'patch.cut patch.res patch.fenv patch.filter patch.fshape patch.filter2 patch.cut2 patch.res2 patch.fenv2 patch.fshape2 patch.push patch.menv.a patch.menv.d patch.menv.s patch.menv.r',
  'Track > Sound > Layer': 'patch.ops.#.level patch.ops.#.type patch.ops.#.wave patch.ops.#.ratio patch.ops.#.fine patch.ops.#.pan patch.ops.#.pos patch.ops.#.posY',
  'Track > Sound > LFO': 'patch.lfo.#.rate patch.lfo.#.depth patch.lfo.#.shape patch.lfo.#.div', 'Track > Sound > Route': 'patch.mod.#.amt patch.mod.#.src patch.mod.#.dst patch.mod.#.via',
  'Track > Effect': 'tracks.#.inserts.#.type tracks.#.inserts.#.on tracks.#.inserts.#.mix tracks.#.inserts.#.p.0 tracks.#.inserts.#.p.1 tracks.#.inserts.#.p.2 tracks.#.inserts.#.p.3',
  'Track > Sound > Pad strip > Effect': 'tracks.#.patch.strip.inserts.#.type tracks.#.patch.strip.inserts.#.on tracks.#.patch.strip.inserts.#.mix tracks.#.patch.strip.inserts.#.p.0 tracks.#.patch.strip.inserts.#.p.1 tracks.#.patch.strip.inserts.#.p.2 tracks.#.patch.strip.inserts.#.p.3',
  'Mix > Effect': 'mix.inserts.#.type mix.inserts.#.on mix.inserts.#.mix mix.inserts.#.p.0 mix.inserts.#.p.1 mix.inserts.#.p.2 mix.inserts.#.p.3',
  'Mix > Bus > Effect': 'buses.#.inserts.#.type buses.#.inserts.#.on buses.#.inserts.#.mix buses.#.inserts.#.p.0 buses.#.inserts.#.p.1 buses.#.inserts.#.p.2 buses.#.inserts.#.p.3',
  'Studios > Loss > Effect': 'loss.#.inserts.#.type loss.#.inserts.#.on loss.#.inserts.#.mix loss.#.inserts.#.p.0 loss.#.inserts.#.p.1 loss.#.inserts.#.p.2 loss.#.inserts.#.p.3',
  'Track > Clip': 'drum.hit tracks.#.patterns.#.len',
  Mix: 'master mix.gain mix.glue mix.width mix.tape mix.ceiling mix.limiter',
  'Mix > Bus': 'buses.#.level buses.#.pan buses.#.out buses.#.mute buses.#.solo',
  Song: 'bpm swing key scale swell edit.undo edit.redo', 'Arrange > Scene': 'scene.launch scenes.#.name', 'Arrange > Section': 'sections.#.bars sections.#.repeat sections.#.scene',
  'Arrange > Loops': 'loop.rec loop.play loop.stop loop.dub loop.level loop.fade loop.reverse loop.undo', Video: 'videoLab.tracks.#.opacity videoLab.tracks.#.x videoLab.tracks.#.y videoLab.tracks.#.size videoLab.tracks.#.turn',
};
// ======================================================================= kinds of control
// turned, chosen, switched, typed, steps, drawn (S88Settings.how), and pressed, played, pad (a place in two directions)
const KNOBS = new Set(['turned', 'chosen', 'switched']), PADS = new Set(['pressed', 'played', 'steps', 'pad']);
const PLAYED = new Set(['keys.play']), ROW = new Set(['drum.hit', 'insert.gate', 'step.accent', 'step.slide', 'step.tie', 'design.genre.hit']);
/** two settings that are one place, by what holds them */
/** @type {[RegExp, string, string, string][]} */
const PAIRS = [[/\.ops\.#$/, 'pos', 'posY', 'Place'], [/\.lfo\.#$/, 'pos', 'posY', 'Place'], [/\.places\.#$/, 'x', 'y', 'Point'], [/\.patch$/, 'micLX', 'micLY', 'Left mic'], [/\.patch$/, 'micRX', 'micRY', 'Right mic']];
const KIND = /** @type {Record<string, string>} */ ({ action: 'pressed', ask: 'typed', text: 'typed', toggle: 'switched', number: 'turned', choice: 'chosen' });

// ======================================================================= short names
/** @type {Record<string, string>} */
const SHORT = {
  Cutoff: 'Cutoff', Resonance: 'Reso', 'Filter envelope': 'Env amt', Envelope: 'Env', Attack: 'Attack', 'Place in the room': 'Room', 'Tempo change': 'Tempo ch', Keyboards: 'Keys', 'Chosen notes': 'Chosen', Automation: 'Autom', Pattern: 'Pattern', Velocity: 'Velocity',
  Level: 'Level', Volume: 'Volume', Threshold: 'Thresh', Feedback: 'Feedbk', 'Pre-delay': 'Pre-dly', 'High cut': 'Hi cut', 'Low cut': 'Lo cut', Frequency: 'Freq',
  'Second filter': 'Filt 2', 'Its bright': 'Brght 2', 'Its edge': 'Edge 2', 'Its sweep': 'Sweep 2', 'Its shape': 'Shape 2',
  'Left, across': 'L acrss', 'Left, along': 'L along', 'Right, across': 'R acrss', 'Right, along': 'R along',
  'Input bus': 'In bus', 'Output bus': 'Out bus', 'Automorph on': 'Autmrph', 'Follows chords': 'Chords', 'Follow keys': 'Keytrk',
  'Starts again': 'Retrig', 'Charge kept': 'Keep', 'Which key wins': 'Key pri', 'One pitch': 'Fixed', 'Loop some bars': 'Loop brs', 'Delay compensation': 'Dly cmp',
};
/** whole plain phrases for actions whose short button label or command id would be bare on a pad @type {Record<string, string>} */
const PHRASE = {
  'track.add': 'Add track', 'track.addFree': 'Add free track', 'pattern.double': 'Double pattern',
  'insert.wander': 'Wander effect', 'insert.reset': 'Reset effect', 'mix.smart': 'Smart mix', 'prog.wander': 'Wander chords',
  'prog.reverse': 'Reverse chords', 'form.wander': 'Wander arrangement', 'loop.half': 'Halve loop', 'loop.double': 'Double loop',
  'sample.resample': 'Resample sound', 'sample.chop': 'Chop sample', 'sample.use': 'Use sample', 'weather.use': 'Use weather',
  'copier.use': 'Use copier settings', 'notice.use': 'Use shadow settings',
  'hand.use': 'Use handwriting', 'hand.write': 'Write on board', 'hand.wipe': 'Wipe board', 'hand.notes': 'Chalk hits to notes',
  'hand.lane': 'Stroke to lane',
  'sel.copy': 'Copy notes', 'sel.cut': 'Cut notes', 'sel.paste': 'Paste notes', 'sel.flip': 'Flip notes', 'sel.reverse': 'Reverse notes',
  'sel.quantize': 'Quantise notes', 'sel.legato': 'Legato notes', 'sel.split': 'Split notes', 'sel.join': 'Join notes', 'sel.nudge': 'Nudge notes',
  'dj.blendWander': 'Wander blend',
  'lane.ramp': 'Ramp lane', 'lane.smooth': 'Smooth lane', 'lane.invert': 'Invert lane',
  'sub.life': 'Play life', 'sub.group': 'Group notes', 'sub.dissolve': 'Dissolve group',
  'section.copy': 'Duplicate section', 'section.own': 'Make section own', 'section.unlink': 'Unlink section',
  'band.another': 'Another take', 'band.undo': 'Undo band', 'follow.adopt': 'Adopt chords', 'aud.kind': 'Hear kind',
  'op.resynth': 'Analyse sound', 'audio.record': 'Record audio', 'audio.cube': 'Make wave cube',
  'cube.wander': 'Wander cube', 'paint.invertMask': 'Invert mask',
  'rack.cube': 'Rack as cube', 'rack.vary': 'Vary cube', 'loss.phase': 'Restart tape',
};
/** words made to fit: the words cut to share the room, their later vowels first @param {string} s @param {number} [n] */
function brief(s, n = 8) {
  s = String(s).trim(); if (s.length <= n) return s; const sh = n === 8 ? SHORT[s] : ''; if (sh) return sh;
  const w = s.split(/\s+/).filter((x, i) => i === 0 || !/^(the|a|an|of|its|it|to|in|on|and|from|is|as)$/i.test(x)), fit = w.join(' '); if (fit.length <= n) return fit;
  const slim = (/** @type {string} */ x) => (x[0] || '') + x.slice(1).replace(/[aeiou]/g, ''), few = w.slice(0, 2), room = n - (few.length - 1);
  const f0 = few[0] || '', f1 = few[1];
  if (f1 === undefined) { const x = slim(f0); return (x.length < n - 2 ? f0 : x).slice(0, n); }
  const b = f1.length <= 3 ? f1 : slim(f1).slice(0, Math.max(3, room - Math.min(f0.length, Math.ceil(room / 2)))), a = f0.length <= room - b.length ? f0 : slim(f0).slice(0, room - b.length);
  return a + ' ' + b;
}
/** a name without what its place says already (Duplicate pattern, in Pattern); an act of many words by its own one @param {Leaf} l @param {string} here */
const few8 = (l, here) => {
  const sh = SHORT[l.name]; if (sh) return sh;
  const word = (here.split(' ')[0] || '').replace(/[^a-z]/gi, ''), drop = new RegExp('\\b(the|a|an|its' + (word ? '|' + word + '(?!\'s)' : '') + ')\\b', 'gi');
  const s = l.name.replace(drop, ' ').replace(/\s+/g, ' ').trim() || l.name, w0 = /^(or|and|of|to|in)\b|^'/i.test(s) ? l.name : s;
  const w = (w0[0] || '').toUpperCase() + w0.slice(1), tail = l.id ? T.word(l.id.split('.').pop()) : '';
  return w.length > 8 && tail && tail.length <= 8 ? tail : w;
};
/** a name no other here has @param {string} s @param {Set<string>} had @param {string} more */
const alone = (s, had, more) => { let x = s; if (had.has(x.toLowerCase()) && more) x = s + ', ' + more; for (let i = 2; had.has(x.toLowerCase()); ++i) x = s + ' ' + i; had.add(x.toLowerCase()); return x; };
const alone8 = (/** @type {string} */ s, /** @type {Set<string>} */ had) => { let x = brief(s); for (let i = 2; had.has(x.toLowerCase()); ++i) x = brief(s, 8 - String(i).length) + i; had.add(x.toLowerCase()); return x; };

// ======================================================================= what it is called on the page
// (a path is an address, in English everywhere: a script and a test say it. What a person reads is the label, in their language)
const slug = (/** @type {string} */ s) => 'tree-' + s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** a name of the tree in the language of the page. A name a person gave has no message: it is itself. 'Layer 2' is Layer, and 2 @param {string} name */
function say(name) {
  const L = window.S88L10n; if (!L || !name || !L.has || !L.number) return name;
  const id = slug(name); if (L.has(id)) return L.t(id);
  const m = /^(.*\S) (\d+)$/.exec(name); return m && m[1] && L.has(slug(m[1])) ? L.t(slug(m[1])) + ' ' + L.number(+(m[2] ?? 0)) : name;
}

// ======================================================================= the tree, made once from the schema and the graph
/** @type {{ places: Map<string, Place>, songs: Map<string, Leaf>, commands: Map<string, string>, left: string[], count: number } | null} */
let tree = null;
/** @param {SchemaNode | undefined} s @returns {SchemaNode | undefined} */
const inner = s => s && s.t === 'or' && s.alts ? s.alts.find(a => a.t === 'obj' || a.t === 'arr') || s.alts[0] : s;
const one = (/** @type {string} */ s) => /ies$/.test(s) ? s.slice(0, -3) + 'y' : /(ss|us)$/i.test(s) ? s : s.replace(/s$/, ''); // (a list by the name of one of it)
/** @type {Record<string, string>} */
const THING_MAP = { tracks: 'track', ops: 'op', menv: 'env', groups: 'track', inserts: 'insert', insert: 'insert' };
const thingOf = (/** @type {string} */ key) => { const k = key.split('.').filter(x => x !== '#').pop() || 'song'; return THING_MAP[k] || k; };
/** a command's place in the song as the tree has it: numbers and what is in front as #, a kit as the sound. '' when it is of many */
function keyOf(/** @type {string} */ place) {
  /** @type {SchemaNode | undefined} */ let n = Sch.song;
  /** @type {string[]} */ const out = [];
  for (const k of place.split('.')) { n = inner(n); if (!n) return ''; if (n.t === 'arr') { out.push('#'); n = n.item; } else if (n.t === 'obj') { if (/^[$@]/.test(k)) return ''; out.push(k); n = n.fields?.[k]; } else return ''; }
  return out.join('.').replace(/^tracks\.#\.kit\.#/, 'tracks.#.patch');
}
/** where a place that is of many starts: tracks.@track.patch.$key is a sound's */
const stemOf = (/** @type {string} */ place) => { const w = place.split('.'), i = w.findIndex((k, j) => /^\$/.test(k) && !!keyOf(w.slice(0, j).join('.')) && !keyOf(w.slice(0, j + 1).join('.'))); return i > 0 ? keyOf(w.slice(0, i).join('.')) : ''; };
function make() {
  /** @type {Map<string, Place>} */ const places = new Map(); /** @type {Map<string, Leaf>} */ const songs = new Map(); /** @type {Map<string, string>} */ const commands = new Map(); /** @type {Map<string, string>} */ const at = new Map();
  /** @type {string[]} */ const left = [];
  /** @param {string} path @param {Partial<Place>} [more] @returns {Place} */
  const place = (path, more) => { let p = places.get(path); if (!p) { p = { path, name: last(path), short: '', kids: [], leaves: [] }; places.set(path, p); if (path) place(up(path)).kids.push(path); } return Object.assign(p, more || {}); };
  place(''); TOP.forEach(t => place(t));
  /** @param {string} path @param {Omit<Leaf, 'path' | 'short' | 'by'> & Partial<Pick<Leaf, 'short' | 'by'>>} leaf @returns {Leaf} */
  const put = (path, leaf) => { /** @type {Leaf} */ const l = Object.assign({ path, short: '', by: [] }, leaf); place(path).leaves.push(l); return l; };
  /** @param {ObjNode} s @param {string} key @param {string} path */
  const walk = (s, key, path) => {
    const fieldsObj = s.fields || {};
    const thing = thingOf(key), groups = T.MODS[thing] || {}, by = T.BY[thing] || {}, order = Object.values(groups).flatMap(l => l.split(' ')).filter(k => k in fieldsObj);
    at.set(key, path);
    for (const k of [...order, ...Object.keys(fieldsObj).filter(q => !order.includes(q))]) {
      const sub = key ? key + '.' + k : k, f = inner(fieldsObj[k]); if (sub === 'tracks.#.kit') continue; if (LEFT[sub] || !f) { left.push(sub); if (PLACES[sub]) place(PLACES[sub], { list: sub }); continue; }
      const lst = f.t === 'arr' ? inner(f.item) : undefined, many = lst && lst.t === 'obj', holds = PLACES[sub] || path + JOIN + T.word(many ? one(k) : k);
      if (f.t === 'obj') { place(holds); walk(f, sub, holds); continue; }
      if (many && lst) { place(holds, { list: sub }); walk(lst, sub + '.#', holds); continue; }
      const into = by[k] && path + JOIN + (VOICED.has(key + ' ' + by[k]) ? 'Voice' + JOIN : '') + by[k], g = AWAY[sub] || (into && by[k] !== last(path) ? into : path); if (g !== path && !AWAY[sub]) place(g, { group: true, list: undefined });
      const name = thing === 'op' && T.OPS[k] || T.word(k), few = f.t === 'arr' && lst && (lst.t === 'num' || lst.t === 'int') && (f.min === f.max && f.max <= 4 ? f.max : k === 'p' ? f.max : 0);
      if (few && lst) for (let i = 0; i < few; ++i) songs.set(sub + '.' + i, put(g, { name: T.word(one(k)) + ' ' + (i + 1), song: sub + '.' + i, node: lst, field: k, control: T.how(lst, k).control }));
      else songs.set(sub, put(g, { name, song: sub, node: f, field: k, control: T.how(f, k).control }));
    }
    for (const [re, x, y, name] of PAIRS) if (re.test(key) && fieldsObj[x] && fieldsObj[y]) { const g = by[x] ? path + JOIN + by[x] : path; put(g, { name, song: key + '.' + x + '+' + y, field: x, control: 'pad' }); }
  };
  walk(Sch.song, '', 'Song');
  /** @type {Map<string, Leaf[]>} */ const fields = new Map();
  for (const l of songs.values()) if (l.song && l.field && !/\.\d+$/.test(l.song)) fields.set(l.field, (fields.get(l.field) || []).concat(l));
  for (const c of C.all()) {
    const wrote = safe(() => C.placeOf(c.id), []) || [], keys = wrote.map(keyOf), leaf = keys.map(k => songs.get(k)).find(Boolean), few = keys.find(k => /\.#$/.test(k) && songs.has(k.slice(0, -1) + '0'));
    if (leaf) { leaf.by.push(c.id); continue; } // (the way to turn a setting: at the setting)
    if (few) { const fl = songs.get(few.slice(0, -1) + '0'); if (fl) commands.set(c.id, fl.path); continue; }
    const stem = wrote[0] ? stemOf(wrote[0]) : '', args = c.args || {}, stemAt = stem ? at.get(stem) : undefined;
    if (stemAt) { commands.set(c.id, stemAt); continue; } // (the way to turn any of a thing's: at the thing)
    const path = homeOf(c.id); if (!path) { left.push('command ' + c.id); continue; }
    const own = PHRASE[c.id] || (typeof c.label === 'string' ? T.nice(c.label.replace(/\u2026$/, '')) : T.word(c.id.split('.').pop()));
    // (a command that says no place, and is called what a setting there is called, turns that)
    // (the setting first: to ask what a command writes, or for its prompt, runs the script that has it)
    const twin = (fields.get(c.id.split('.').pop() || '') || []).find(l => l.path === path || (up(l.path) === path && !!places.get(l.path)?.group));
    const same = twin && (c.value || c.get && args.value || c.on || c.prompt) && !(c.writes && !c.writes.length) && twin;
    if (same) { same.by.push(c.id); continue; }
    const l = put(path, { name: own, id: c.id, control: PLAYED.has(c.id) ? 'played' : ROW.has(c.id) ? 'steps' : /^(num|int)$/.test(args.x || '') && /^(num|int)$/.test(args.y || '') ? 'pad' : '' });
    // (what turns it is asked of the command when it is wanted: of all of them at once it would run most of the scripts that wait)
    if (!l.control) Object.defineProperty(l, 'control', { configurable: true, enumerable: true, get() { const ctrl = KIND[safe(() => C.kindOf(c.id), '')] || 'pressed'; Object.defineProperty(l, 'control', { value: ctrl, writable: true, enumerable: true, configurable: true }); return ctrl; }, set(v) { Object.defineProperty(l, 'control', { value: v, writable: true, enumerable: true, configurable: true }); } });
  }
  let count = 0;
  /** @type {Map<string, Leaf>} */ const byId = new Map();
  const full = (/** @type {string} */ s) => s.replace(/(^| )patch\./g, '$1tracks.#.patch.');
  for (const p of places.values()) {
    /** @type {Set<string>} */ const had = new Set(); /** @type {Set<string>} */ const had8 = new Set();
    p.kids.forEach(k => { had.add(last(k).toLowerCase()); });
    p.kids.forEach(k => { const kp = places.get(k); if (kp) kp.short = alone8(last(k), had8); });
    const first = full(FIRST[p.path] || '').split(' '), rank = (/** @type {Leaf} */ l) => { const i = first.indexOf(l.song || l.id || ''); return i < 0 ? 1e6 : i; };
    p.leaves = p.leaves.map((l, i) => ({ l, r: rank(l), i })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.l);
    for (const l of p.leaves) { l.name = p.kids.includes(l.path + JOIN + l.name) ? l.name : alone(l.name, had, ''); l.short = alone8(few8(l, p.name), had8); l.path = l.path + JOIN + l.name; ++count; if (l.id) { byId.set(l.id, l); commands.set(l.id, l.path); } l.by.forEach(id => commands.set(id, l.path)); }
  }
  const all = Object.assign({ places, songs, commands, left, count }, { byId }); FIRSTS.clear();
  for (const p of Object.keys(FIRST)) {
    const line = FIRST[p];
    if (line) FIRSTS.set(p, full(line).split(' ').flatMap(k => { const hit = songs.get(k) || byId.get(k); return hit ? [hit] : []; }));
  }
  return all;
}
/** @type {Map<string, Leaf[]>} */ const FIRSTS = new Map();
/** @template T @param {() => T} f @param {T} or @returns {T} */
const safe = (f, or) => { try { return f(); } catch { return or; } };
let treeOf = 0, making = false;
const get = () => {
  if (tree && treeOf === C.all().length) return tree;
  treeOf = C.all().length; making = true;
  try { return tree = make(); } finally { making = false; }
};

// ======================================================================= which one of a list
/** @type {Record<string, 'track' | 'pattern' | 'pad' | 'op' | 'section'>} */
const FRONT = { tracks: 'track', patterns: 'pattern', pads: 'pad', kit: 'pad', ops: 'op', sections: 'section' };
/** which of a list (tracks, lfo, fx): told (at), else in front, else the first @param {string} list @param {Record<string, number>} at @returns {number} */
const whichOf = (list, at) => { const k = FRONT[list]; return at[k || list] ?? (k ? C.front()[k] ?? undefined : undefined) ?? 0; };
// ======================================================================= an instrument's own knobs, before the general ones
const SOUND = 'Track > Sound', LAYER = SOUND + ' > Layer', OP = 'tracks.#.patch.ops.#.';
/** What a track's instrument offers a hand, the most played first: the knobs on its face, the others that move while it
 * sounds, then the rest. A drum machine starts with the pad in front.
 * @param {Record<string, number>} at @returns {HostNode[]} */
function instrument(at) {
  const H = window.S88Hosts, t = whichOf('tracks', at), pad = whichOf('pads', at);
  if (!H || !M.song.tracks[t] || !H.at(M.song, t)) return [];
  /** @type {HostKnob[]} */ const face = H.main(M.song, t);
  /** @type {HostKnob[]} */ const panel = H.panelParams(M.song, t);
  const had = new Set(face.map(p => p.slot));
  const live = panel.filter(p => p.slot >= 0 && !had.has(p.slot));
  live.sort((a, b) => a.slot - b.slot);
  const still = panel.filter(p => p.slot < 0);
  const mine = still.filter(p => p.pad === pad);
  return [...face, ...live, ...mine, ...still.filter(p => !mine.includes(p))].map(p => {
    // (a face's knob that moves one thing reads as that thing: 520 Hz, not 40 %)
    const linked = p.main ? panel.filter(k => k.slot === p.slot) : [];
    return { p, t, display: linked.length === 1 && linked[0] ? linked[0] : p };
  });
}
/** those knobs as leaves of the tree, at Track > Sound @param {string} path @param {Record<string, number>} at @returns {Leaf[]} */
function hosted(path, at) {
  if (path !== SOUND) return [];
  const knobs = instrument(at);
  /** @type {Set<string>} */ const names = new Set(); /** @type {Set<string>} */ const shorts = new Set();
  /** @type {Map<string, number>} */ const count = new Map();
  for (const { p } of knobs) { const k = p.label || p.name; count.set(k, (count.get(k) || 0) + 1); }
  return knobs.map(host => {
    const { p } = host, few = p.label && count.get(p.label) === 1 ? p.label : p.name;
    const name = alone(p.main ? few : T.nice(few), names, ''), choices = p.names && p.names.length > 1;
    return { path: path + JOIN + name, name, short: alone8(name, shorts), by: ['track.knob'], id: 'track.knob', host,
      control: choices ? 'chosen' : p.kind === 'switch' ? 'switched' : 'turned' };
  });
}
/** A modelled instrument (a piano, a reed, a bell) has its own knobs on the layer that sounds first: Hammer, Strike, Stiff.
 * They come before the filter. Each is at home at that layer.
 * @param {string} path @param {Record<string, number>} at @returns {Leaf[]} */
function modelled(path, at) {
  if (path !== SOUND) return [];
  const tr = M.song.tracks[whichOf('tracks', at)], drums = tr && tr.mode === 3 && tr.kit;
  const srcPatch = drums ? tr.kit?.[whichOf('kit', at)] : tr?.patch;
  const ops = srcPatch?.ops || [];
  const op = ops.findIndex((/** @type {Operator} */ x) => x && x.type && x.type !== 'OFF'), curOp = ops[op];
  if (op < 0 || !curOp || !M.KINDS[curOp.type]) return [];
  /** @type {[string, ...unknown[]][]} */ const fields = M.kindFields(curOp);
  const keys = new Set(fields.map(f => f[0])), songs = get().songs;
  return [...keys].flatMap(k => { const hit = songs.get(OP + k); return hit ? [hit] : []; }).filter(l => KNOBS.has(l.control))
    .map(l => ({ ...l, at: { op }, path: l.path.replace(LAYER, LAYER + ' ' + (op + 1)) }));
}
/** a place's own leaves beside its instrument's: one called the same has a number, so each path is one thing
 * @param {Leaf[]} host @param {Leaf[]} own @param {string} path @returns {Leaf[]} */
function beside(host, own, path) {
  if (!host.length) return own;
  const had = new Set(host.map(l => l.name.toLowerCase()));
  return own.map(l => { if (up(l.path) !== path || !had.has(l.name.toLowerCase())) return l; const name = alone(l.name, had, ''); return { ...l, name, path: path + JOIN + name }; });
}
/** a path as words, 'Track 2 > Sound > Layer 1', as its place and which of each list: a number says which, from 1. Where a
 * place and a setting have one name (Drive, a rack's knob, and Drive, the filter's), it is the place unless LEAF is asked for
 * @param {string} path @param {Record<string, number>} [at] @param {boolean} [leaf] */
function find(path, at = {}, leaf = false) {
  if (making) return null; // (a command asked about while the tree is made may itself look in the tree)
  const t = get(), which = { ...at }; let here = '';
  const parts = String(path || '').trim().split(/\s*[>/]\s*/).filter(Boolean);
  for (const [i, w] of parts.entries()) {
    const place = t.places.get(here); if (!place) return null;
    const kids = place.kids, m = /^(.*\S)\s+(\d+)$/.exec(w), hit = (/** @type {string} */ s) => kids.find(k => last(k).toLowerCase() === s.toLowerCase());
    const to = hit(w) || (m && m[1] ? hit(m[1]) : undefined), end = leaf && i === parts.length - 1;
    if (!to || end) {
      const host = hosted(here, which);
      const own = host.concat(beside(host, place.leaves, here))
        .find(q => q.name.toLowerCase() === w.toLowerCase());
      if (own || !to) return own ? { place, leaf: own, at: which } : null;
    }
    const p = t.places.get(to); if (!p) return null;
    if (!hit(w) && m) { if (!p.list) return null; const lst = p.list.split('.').pop() || ''; which[FRONT[lst] || lst] = +(m[2] ?? 1) - 1; }
    here = to;
  }
  return { place: t.places.get(here), leaf: undefined, at: which };
}
/** where a setting is in the song, for the track, layer and the rest that are chosen @param {string} key @param {Record<string, number>} at @returns {(string | number)[]} */
function songPath(key, at) {
  /** @type {(string | number)[]} */ const out = []; const w = key.split('.');
  w.forEach((k, i) => {
    if (k === '#') out.push(whichOf(w[i - 1] || '', at));
    else if (k === 'patch' && i === 2) { const idx = out[1], tr = typeof idx === 'number' ? M.song.tracks[idx] : undefined; if (tr && tr.mode === 3 && tr.kit) out.push('kit', whichOf('kit', at)); else out.push(k); }
    else out.push(/^\d+$/.test(k) ? +k : k);
  });
  return out;
}
/** what a setting is called and offers where its thing decides: a layer's by its kind, an effect's by its type. Null: it does nothing there @param {Leaf} l @param {(string | number)[]} path @returns {SaysInfo | null} */
function says(l, path) {
  const key = l.song || '', up1 = (/** @type {number} */ n) => O.get(M.song, path.slice(0, -n));
  if (/\.patch\.ops\.#\.[^.]+$/.test(key)) { const op = up1(1), s = op && T.layer(op).says[String(l.field)]; return op && (s || ['partials', 'fm', 'seng', 'slices'].includes(String(l.field)) ? s || {} : null); }
  if (/\.p\.\d+$/.test(key)) {
    const x = up1(2), i = +(path[path.length - 1] ?? -1);
    if (!x || typeof x !== 'object' || Reflect.get(x, 'type') === 'OFF') return null;
    const p = (D.insertParams(x, M.song) || [])[i];
    return p ? { label: T.nice(p.label), ...(p.list !== undefined ? { list: p.list } : {}), min: p.min, max: p.max, def: p.def } : null;
  }
  return {};
}
const absent = (/** @type {(string | number)[]} */ path) => { const h = O.get(M.song, path.slice(0, -1)); return h === undefined || h === null; };
/** is there such a thing now: a layer's setting its kind has, an effect that is on @param {Leaf} l @param {Record<string, number>} at */
const lives = (l, at) => {
  if (!l.song) return l.id !== 'drum.hit' || M.song.tracks[whichOf('tracks', at)]?.mode === 3;
  const p = songPath(l.song.split('+')[0] || '', at);
  return !!says(l, p) && (l.by.length > 0 || !(p.some(k => typeof k === 'number') && absent(p)));
};

/** the kinds of track, in the order track.mode has them */
const MODES = ['Poly', 'Mono', 'Drums', 'Audio'], isMode = (/** @type {(string | number)[] | undefined} */ p) => !!p && p.length === 3 && p[0] === 'tracks' && p[2] === 'mode';
/** a setting that says which of a list @type {Record<string, string>} */
const INDEX = { 'tracks.#.cur': 'patterns', curScene: 'scenes' };
// ======================================================================= one control, as it stands
/** @param {Leaf} l @param {Record<string, number>} which @returns {MenuControl} */
function control(l, which) {
  const built = standing(l, l.at ? { ...which, ...l.at } : which);
  const o = Object.assign(built, { label: l.host?.p ? built.name : say(built.name) });
  if (l.host?.p) return o; // (an instrument's knob is called what its maker called it)
  if (o.control === 'chosen' && Array.isArray(o.choices)) {
    o.choices = o.choices.map(x => say(x));
    const i = o.values ? o.values.indexOf(o.value) : Number(o.value) | 0;
    const hit = o.choices[i];
    if (i >= 0 && hit) o.text = brief(hit, 10);
  }
  return o;
}
/** a number as a small screen has it: three figures, and what it counts @param {number} v @param {string} [unit] */
const reads = (v, unit) => {
  if (unit === 'Hz' && Math.abs(v) >= 1000) { v /= 1000; unit = 'kHz'; } else if (unit === 'ms' && Math.abs(v) >= 1000) { v /= 1000; unit = 's'; }
  return +v.toFixed(Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2) + (!unit ? '' : unit === '%' ? '%' : ' ' + unit);
};
/** @typedef {Omit<MenuControl, 'label'>} Standing */
/** @typedef {Omit<Standing, 'enabled' | 'text'> & { enabled?: boolean, text?: string }} InProgress */
/** @param {Leaf} l @param {Record<string, number>} at @returns {Standing} */
function standing(l, at) {
  /** @type {InProgress} */
  const o = { path: l.path, name: l.name, short: l.short, control: l.control || 'pressed', about: l.about };
  if (l.host?.p) {
    const { p, t, display } = l.host;
    const turn = { command: l.id || 'track.knob', args: { t, key: p.key }, sets: 'value', enabled: true, value: p.value, def: p.def };
    if (o.control === 'chosen' && p.names) {
      const values = p.names.map((_, i) => p.min + i), choices = p.names.map(x => T.nice(String(x)));
      return { ...o, ...turn, values, choices, text: brief(choices[Math.round(p.value - p.min)] || '', 10) };
    }
    if (o.control === 'switched') return { ...o, ...turn, text: p.value ? 'On' : 'Off' };
    const curve = p.curve === 'log' && !(p.min > 0) ? 'time' : p.curve;
    return { ...o, ...turn, step: p.step || (p.max - p.min) / 100, min: p.min, max: p.max, ...(p.unit !== undefined ? { unit: p.unit } : {}),
      ...(curve !== undefined ? { curve } : {}), text: brief(reads(display.value, display.unit), 10) };
  }
  if (!l.song) return command(l, at, o);
  if (l.control === 'pad') {
    const parts = l.song.split('+'), a = parts[0] || '', b = parts[1] || '', x = songPath(a, at), y = x.slice(0, -1).concat(b), F = Sch.at(x), G = Sch.at(y);
    const lim = (/** @type {SchemaNode | null} */ n) => (n && 'min' in n ? { min: n.min, max: n.max } : { min: 0, max: 1 });
    return Object.assign(o, { song: x, songY: y, value: [O.get(M.song, x) ?? F?.def, O.get(M.song, y) ?? G?.def], x: lim(F), y: lim(G), text: '', enabled: !absent(x) });
  }
  const path = songPath(l.song, at); if (l.by.length && absent(path)) return command({ ...l, ...(l.by[0] !== undefined ? { id: l.by[0] } : {}) }, at, o); // (not in the song until its command makes it)
  const s = says(l, path) || {}, how = T.how(l.node, l.field || '', s), raw = O.get(M.song, path), value = raw ?? s.def ?? how.def;
  const { text, ...rest } = how; Object.assign(o, rest, how.control === 'turned' && s.max != null ? { min: s.min, max: s.max, def: s.def } : {}, { song: path, value, text: safe(() => text(value), '') });
  if (s.label && s.label !== l.name) { o.name = s.label; o.short = brief(s.label); } if (s.about) o.about = s.about;
  if (Reflect.get(o, 'bits')) o.value = Array.from({ length: 16 }, (_, i) => (Number(value) >> i) & 1);
  // (the command that sets it knows more of it: its choices, its words, its unit)
  const by = o.control === 'drawn' ? null : safe(() => C.settersOf(path, o.control === 'switched' ? (value ? 0 : 1) : value)[0] ?? null, null);
  if (by) {
    const { value: _, ...args } = by[1], d = safe(() => C.describe(by[0], args, by[2]), null); o.command = by[0]; o.args = args; o.front = by[2];
    if (d) { o.about = o.about || d.tip; if (d.value === value && d.text && o.control === 'turned') { if (d.opts && typeof value === 'number' && d.opts.length > value) { o.control = 'chosen'; o.choices = d.opts.map(T.nice); o.text = T.nice(d.text); } else if (d.kind === 'number' && d.text !== String(value)) o.text = d.text; } }
  }
  if (isMode(path)) { o.choices = MODES; o.text = (o.values ? MODES[o.values.indexOf(value)] : undefined) || ''; }
  const idxKey = INDEX[l.song];
  if (idxKey) { const arr = O.get(M.song, path.slice(0, -1).concat(idxKey)); o.max = Math.max(0, (Array.isArray(arr) ? arr.length : 0) - 1); }
  o.enabled = lives(l, at) && (!absent(path) || !!by); if (!o.enabled) o.why = absent(path) ? 'There is none here yet' : 'It does nothing here';
  if (o.control === 'turned' && o.max !== undefined && o.min !== undefined && o.max <= o.min) { o.enabled = false; o.why = 'There is only one'; }
  return Object.assign(o, { text: brief(o.text ?? '', 10), enabled: o.enabled });
}
// what an argument counts, as the list it is one of
/** @type {Record<string, string>} */
const COUNTS = { tracks: 'tracks', pads: 'pads', patterns: 'patterns', sections: 'sections', scenes: 'scenes', buses: 'buses', inserts: 'inserts', lfos: 'lfo', mods: 'mod', zones: 'zones', progs: 'progs', clips: 'clips', lanes: 'lanes', subs: 'subs', chords: 'chords', cues: 'cues', paths: 'paths', notes: 'notes', operators: 'ops', loops: 'loops', 'tape loops': 'loss', channels: 'channels' };
/** what a command is told by where it is (args), and what it must still be told (wants). Gives all it takes
 * @param {Leaf} l @param {Record<string, number>} at @param {CommandArgs} args @param {CommandArg[]} wants @returns {CommandArg[]} */
function told(l, at, args, wants) {
  const holds = get().places.get(up(l.path)), inside = holds && holds.list ? holds.list.split('.') : [], know = l.id ? safe(() => C.argsOf(l.id || '', {}, {}), []) : [];
  const used = new Set();
  for (const a of know) {
    if ((a.name === 'value' && l.control !== 'pressed') || a.optional) continue;
    const lst = a.of ? COUNTS[a.of] : undefined, key = lst ? FRONT[lst] || lst : '';
    if (lst && !used.has(lst) && (at[key] != null || lst === 'tracks' || lst === 'ops' || inside.includes(lst) || (lst === 'pads' && l.control !== 'played'))) {
      args[a.name] = whichOf(lst, at); used.add(lst);
    } else wants.push(a);
  }
  return know;
}
/** a button that cannot be pressed as it is: it must be told something first, which a pad cannot say @param {Leaf} l @param {Record<string, number>} at */
const untold = (l, at) => {
  if (l.control !== 'pressed' || !l.id) return false;
  /** @type {CommandArg[]} */
  const wants = [];
  told(l, at, {}, wants);
  return wants.length > 0;
};
/** destructive at one touch, or needs a dialog/screen/arguments a pad cannot supply */
const RISKY = /(?:^|\.)(?:remove|delete|clear|reset|init|empty|forget|wipe|erase|clean|del|delFrame|cueDel|keyDel|removeAll|clearTrack|clearLane|gardenClear|subwayClear|duetClear|pathClear)$|Remove$|Delete$|Clear$|Reset$/i;
const NO_PAD = new Set(['track.keyedBy', 
  'track.select', 'sound.pad', 'sound.audition', 'pattern.queue', 'song.meter', 'song.modulate', 'song.import', 'scores.list',
  'transport.from', 'jam.name', 'jam.accept', 'insert.copy', 'insert.move', 'rack.module',
  'paint.spread', 'paint.swap', 'paint.copyColour',
]);
/** an action that cannot safely run from a one-touch pad @param {Leaf} l @param {Record<string, number>} at */
const padBad = (l, at) => {
  if (untold(l, at)) return true;
  if (l.control !== 'pressed' || !l.id) return false;
  const spec = C.get(l.id);
  return !spec || !!spec.confirm || !!spec.prompt || !!spec.screen || RISKY.test(l.id) || NO_PAD.has(l.id);
};
/** a number a command takes with no least and most, or a choice it does not list: a knob has two ends, so this is no knob's @param {Leaf} l @param {Record<string, number>} at */
const endless = (l, at) => { if (l.control === 'switched' || !KNOBS.has(l.control) || l.host?.p || (l.song && !(l.by.length && absent(songPath(l.song, at))))) return false; const c = control(l, at); return c.control === 'turned' ? !(Number(c.min) < Number(c.max)) : c.control === 'chosen' && !(c.choices && c.choices.length > 1); };
/** @param {Leaf} l @param {Record<string, number>} at @param {InProgress} o @returns {Standing} */
function command(l, at, o) {
  const id = l.id || '', front = { track: whichOf('tracks', at), pattern: whichOf('patterns', at), pad: whichOf('pads', at), op: whichOf('ops', at) };
  /** @type {CommandArgs} */
  const args = {};
  /** @type {CommandArg[]} */
  const wants = [];
  const know = told(l, at, args, wants);
  // (one thing left to say: that is what it sets. Two that are a place: a pad)
  const w = wants[0], d = safe(() => C.describe(id, args, front), null);
  o.command = id; o.args = args; Reflect.set(o, 'at', front);
  o.about = d?.tip;
  o.value = d ? (d.value ?? (d.on ? 1 : 0)) : 0;
  o.text = d ? (d.text ?? (d.kind === 'toggle' ? d.on ? 'On' : 'Off' : '')) : '';
  o.enabled = d ? d.enabled !== false : true;
  o.why = d?.enabled === false ? (/a test of its own/.test(d.why || '') || !d.why ? 'Not here, not now' : d.why) : undefined;
  if (o.control === 'pad') { o.sets = ['x', 'y']; const r = (/** @type {string} */ n) => { const a = wants.find(q => q.name === n); return { min: a?.min ?? 0, max: a?.max ?? 100 }; }; o.x = r('x'); o.y = r('y'); delete o.value; o.enabled = true; delete o.why; }
  else if (o.control === 'played') { o.sets = 'n'; o.text = ''; delete o.value; o.enabled = true; delete o.why; }
  else if (o.control === 'steps' && w) { const len = safe(() => M.song.tracks[front.track]?.patterns[front.pattern]?.len ?? 16, 16); o.sets = w.name; o.count = w.max != null ? w.max + 1 : len; o.value = Array.from({ length: o.count }, (_, i) => safe(() => !!C.describe(id, { ...args, [w.name]: i }, front).on, false) ? 1 : 0); o.text = ''; o.enabled = true; delete o.why; }
  else if (wants.length === 1 && w && w.choices && ['switched', 'pressed'].includes(o.control)) {
    o.control = 'chosen'; o.sets = w.name;
    const vals = w.choices.map((/** @type {unknown} */ c) => c && typeof c === 'object' ? Reflect.get(c, 'value') : c);
    const chs = w.choices.map((/** @type {unknown} */ c) => T.nice(c && typeof c === 'object' ? Reflect.get(c, 'label') : c));
    o.values = vals; o.choices = chs;
    o.value = vals.find(v => safe(() => !!C.describe(id, { ...args, [w.name]: v }, front).on, false));
    const i = vals.indexOf(o.value); o.text = i < 0 ? '' : chs[i] || ''; o.enabled = true; delete o.why;
  }
  else if (wants.length === 1 && w && w.type === 'bool' && o.control === 'switched') { o.sets = w.name; o.enabled = true; delete o.why; }
  else if (wants.length) { o.wants = wants.map(a => a.name); o.enabled = false; o.why = 'It must be told ' + o.wants.join(', '); }
  if (o.control === 'turned') {
    const v = know.find(a => a.name === 'value');
    const min = d?.min ?? v?.min, max = d?.max ?? v?.max, step = d?.step ?? v?.step ?? 1;
    if (min !== undefined) o.min = min;
    if (max !== undefined) o.max = max;
    o.step = step;
    if (d?.def !== undefined) o.def = d.def;
    if (v?.unit !== undefined) o.unit = v.unit;
  }
  if (d?.opts && !o.choices) { o.control = 'chosen'; o.choices = d.opts.map(T.nice); o.text = T.nice(o.text); }
  return Object.assign(o, { text: brief(o.text ?? '', 10), enabled: o.enabled });
}

// ======================================================================= what a hand has: any number of knobs, any number of pads
/** what is at a place, in order: what matters most from under it, its own, then its groups' @param {Place} p @returns {Leaf[]} */
const listed = p => { const t = get(), out = new Set(FIRSTS.get(p.path) || []); p.leaves.forEach(l => out.add(l)); p.kids.forEach(k => { const q = t.places.get(k); if (q?.group) q.leaves.forEach(l => out.add(l)); }); return [...out]; };
/** @type {S88MenuApi['controls']} */
const controls = (path, o = {}) => {
  const f = find(path, o.at || {}); if (!f || !f.place) return null;
  const { knobs = 8, pads = 0 } = o;
  const host = f.leaf ? [] : hosted(f.place.path, f.at);
  const leaves = f.leaf ? [f.leaf] : [...new Set([...host, ...modelled(f.place.path, f.at), ...beside(host, listed(f.place), f.place.path)])];
  const all = leaves.filter((l, i) => lives(l, f.at) && !leaves.slice(0, i).some(q => q.at && q.song && q.song === l.song));
  const K = all.filter(l => KNOBS.has(l.control) && !endless(l, f.at)), P = all.filter(l => (o.press ? l.control === 'pressed' && !padBad(l, f.at) : PADS.has(l.control) && !untold(l, f.at)));
  const pages = Math.max(1, knobs ? Math.ceil(K.length / knobs) : 0, pads ? Math.ceil(P.length / pads) : 0), page = Math.max(0, Math.min(pages - 1, (o.page || 0) | 0));
  const cut = (/** @type {Leaf[]} */ l, /** @type {number} */ n) => l.slice(page * n, page * n + n).map(x => control(x, f.at));
  /** @type {Set<string>} */ const had = new Set();
  // (two on one page never have one short name, whatever the thing there calls them)
  const apart = (/** @type {MenuControl[]} */ l) => l.map(c => { if (!had.has(c.short.toLowerCase())) { had.add(c.short.toLowerCase()); return c; } return { ...c, short: alone8(c.short, had) }; });
  return { path: f.place.path, name: f.place.name, label: say(f.place.name), at: f.at, page, pages, knobs: apart(cut(K, knobs)), pads: apart(cut(P, pads)), rest: all.filter(l => !K.includes(l) && !P.includes(l)).map(l => l.path), menu: f.place.kids };
};
/** the names of the things in a list of the song, '' for one with no name @param {string} key @param {Record<string, number>} at @returns {string[]} */
const itemsOf = (key, at) => { const l = O.get(M.song, songPath(key, at)); return Array.isArray(l) ? l.map(x => x && typeof x === 'object' && typeof Reflect.get(x, 'name') === 'string' ? String(Reflect.get(x, 'name')) : '') : []; };
/** @type {S88MenuApi['list']} */
const list = (path = '', at = {}) => {
  const f = find(path, at); if (!f || !f.place || f.leaf) return null; const t = get();
  /** @type {MenuRow[]} */
  const rows = f.place.kids.flatMap(k => {
    const p = t.places.get(k); if (!p) return [];
    return [{ path: k, name: p.name, label: say(p.name), short: p.short, kind: 'menu', list: p.list, items: p.list ? itemsOf(p.list, f.at) : [] }];
  });
  const host = hosted(f.place.path, f.at), leaves = host.concat(beside(host, f.place.leaves, f.place.path));
  return rows.concat(leaves.filter(l => lives(l, f.at)).map(l => ({
    path: l.path, name: l.name, label: l.host?.p ? l.name : say(l.name), short: l.short, kind: l.control,
    ...(l.id !== undefined ? { command: l.id } : {}), ...(untold(l, f.at) ? { needs: true } : {}),
  })));
};
/** @type {S88MenuApi['at']} */
const at1 = (path, at = {}) => { const f = find(path, at, true); return f && f.leaf ? control(f.leaf, f.at) : null; };
/** turn, choose, switch or press one: by the command that does it @type {S88MenuApi['set']} */
const set = (c, value, o = {}) => {
  const A = window.S88App;
  // (what holds it is not in the song yet: the command makes it. A change to the place alone would be refused)
  if (c.song && !c.songY && c.command && c.front && absent(c.song)) {
    const sp = C.get(c.command); if (!sp) return false;
    return C.exec(c.command, sp.toggles ? c.args : { ...c.args, [sp.placeArg || 'value']: value }, { at: c.front, ...o });
  }
  // (another kind of track wants a kit or a sound it may not have: the command that changes the kind makes it)
  if (isMode(c.song) && c.song) return C.exec('track.mode', { v: (c.values || []).indexOf(value) }, { at: { track: Number(c.song[1]) }, ...o });
  const row = c.song ? O.get(M.song, c.song.slice(0, -1)) : undefined, n = c.song ? c.song[c.song.length - 1] : undefined;
  if (c.song && Array.isArray(row) && typeof n === 'number' && n >= row.length) { // (a row kept short: the ones before it as they read)
    const base = c.song.slice(0, -1);
    const full = row.concat(Array.from({ length: n - row.length }, (_, i) => {
      const p = base.concat(row.length + i), key = keyOf(base.join('.')) + '.' + (row.length + i), leaf = get().songs.get(key), d = leaf ? says(leaf, p) : null;
      return (d && d.def) ?? 0;
    }), [value]);
    return A.editBy([O.set(base, full)], c.name.toUpperCase(), o.merge || undefined);
  }
  if (c.song) {
    if (c.songY && Array.isArray(value)) return A.editBy([O.set(c.song, value[0]), O.set(c.songY, value[1])], c.name.toUpperCase(), o.merge || undefined);
    const val = Reflect.get(c, 'bits') && Array.isArray(value) ? value.reduce((acc, b, i) => acc | (b ? 1 << i : 0), 0) : value;
    return A.editBy([O.set(c.song, val)], c.name.toUpperCase(), o.merge || undefined);
  }
  if (!c.command) return false;
  /** @type {CommandArgs} */ const args = { ...c.args };
  if (Array.isArray(c.sets) && Array.isArray(value)) c.sets.forEach((k, i) => { args[k] = value[i]; });
  else if (typeof c.sets === 'string') Object.assign(args, value && typeof value === 'object' ? value : { [c.sets]: value });
  /** @type {FrontPlace | undefined} */ const atOpt = Reflect.get(c, 'at');
  if (!c.sets && value !== undefined && ['turned', 'chosen', 'typed'].includes(c.control)) return C.act(c.command, args, value, { ...(atOpt ? { at: atOpt } : {}), ...o });
  if (!c.sets && c.control === 'switched' && value !== undefined) { if (!!value === !!c.value) return true; if (C.argsOf(c.command, {}, { now: false }).some(a => a.name === 'on')) args.on = !!value; }
  return C.exec(c.command, args, { ...(atOpt ? { at: atOpt } : {}), ...o });
};
window.S88Menu = {
  controls, list, at: at1, set, say, slug,
  instrument: (at = {}) => instrument(at).length > 0,
  find: p => { const f = find(p); return f ? (f.leaf ? f.leaf.path : f.place ? f.place.path : null) : null; },
  of: id => get().commands.get(id),
  ofSetting: path => { const l = get().songs.get(keyOf(path.join('.'))); return l && l.path; },
  home, brief,
  /** commands a split family names that are not in the graph */
  get lost() { return Object.keys(PART).filter(id => !C.get(id)); },
  whole: () => { const t = get(); return { places: [...t.places.values()], left: t.left, reasons: LEFT }; },
};
})();
