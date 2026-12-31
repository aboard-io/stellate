// STELLATE 88 core: THE MENU TREE. Everything the graph can do and every setting of the song, each at one place in one tree
// (Track > Sound > Filter > Cutoff), what matters most first, with the kind of control it is, a short name and a short value. No
// drawing: a page, the REPL's help, a menu on a small screen, or any number of knobs and pads are made from it (docs/GRAPH.md).
// The settings come from the schema and are named and grouped by S88Settings; the commands by their families, below.
// Defines window.S88Menu.
(function () {
'use strict';
/** @typedef {any} Any */
/** @typedef {{ path: string, name: string, short: string, control: string, song?: string, at?: Any, node?: Any, field?: string, by: string[], id?: string, about?: string }} Leaf */
/** @typedef {{ path: string, name: string, short: string, kids: string[], leaves: Leaf[], group?: boolean, list?: string }} Place */
const C = window.S88C, M = /** @type {Any} */ (window.S88), O = window.S88Ops, Sch = /** @type {Any} */ (window.S88Schema), T = window.S88Settings, D = /** @type {Any} */ (window.S88D);
const JOIN = ' > ', last = (/** @type {string} */ p) => p.slice(p.includes(JOIN) ? p.lastIndexOf(JOIN) + JOIN.length : 0), up = (/** @type {string} */ p) => p.includes(JOIN) ? p.slice(0, p.lastIndexOf(JOIN)) : '';

// ======================================================================= the top of it, in order
const TOP = ['Play', 'Track', 'Mix', 'Song', 'Chords', 'Arrange', 'Loop', 'Loss', 'Tape', 'Keyboards', 'Band', 'Library', 'Picture', 'Design', 'Room', 'Studios', 'Labs', 'Program', 'Page'];
// ======================================================================= where the parts of a song are
// (# is one of a list. What is not here is inside what holds it, under its own name. A kit's pads are the track's sound: the pad in front)
/** @type {Record<string, string>} */
const PLACES = {
  '': 'Song', tracks: 'Track', 'tracks.#.patch': 'Track > Sound', 'tracks.#.patch.ops': 'Track > Sound > Layer', 'tracks.#.patch.ops.#.env': 'Track > Sound > Layer > Envelope',
  'tracks.#.patch.menv': 'Track > Sound > Filter > Envelope', 'tracks.#.patch.lfo': 'Track > Sound > LFO', 'tracks.#.patch.mod': 'Track > Sound > Route', 'tracks.#.patch.drv': 'Track > Sound > Driver',
  'tracks.#.patch.strip': 'Track > Sound > Pad strip', 'tracks.#.patch.strip.inserts': 'Track > Sound > Pad strip > Effect', 'tracks.#.patch.strip.eq': 'Track > Sound > Pad strip > Tone',
  'tracks.#.inserts': 'Track > Effect', 'tracks.#.eq': 'Track > Tone', 'tracks.#.place': 'Track > Place in the room', 'tracks.#.patterns': 'Track > Pattern', 'tracks.#.comps': 'Track > Clip > Takes', 'tracks.#.mic': 'Track > Mic',
  mix: 'Mix', 'mix.inserts': 'Mix > Effect', 'mix.eq': 'Mix > Tone', buses: 'Mix > Bus', 'buses.#.inserts': 'Mix > Bus > Effect', 'buses.#.eq': 'Mix > Bus > Tone', console: 'Mix > Console',
  progs: 'Chords', scenes: 'Arrange > Scene', sections: 'Arrange > Section', automation: 'Arrange > Automation', perform: 'Song > Ramps and stutter', remix: 'Arrange > Remix', prog: 'Chords > Old chords',
  loops: 'Loop', loss: 'Loss', 'loss.#.inserts': 'Loss > Effect', tapeTable: 'Room > Tape', zones: 'Keyboards > Zone', tempo: 'Song > Tempo change',
  tables: 'Library > Wave cubes', cubes: 'Library > Wave cubes', paths: 'Library > Path', micro: 'Library > Microcode', transforms: 'Library > Transforms', video: 'Picture', labs: 'Labs',
};
/** a setting that is at home elsewhere than in what holds it @type {Record<string, string>} */
const AWAY = { master: 'Mix', lossDry: 'Loss', mixWas: 'Mix', curScene: 'Arrange > Scene', 'tracks.#.cur': 'Track > Pattern', sampleLoops: 'Library', importEra: 'Library', film: 'Picture > Film', band: 'Band' };
/** parts of a song that are no place of their own, and why @type {Record<string, string>} */
const LEFT = {
  loops: 'the loops as they stand, written down by the looper: a loop\'s commands set them', v: 'the version of the format', 'video.v': 'the version of the format', id: 'a name for the machine', s85: 'kept from an old song', fold: 'kept from an old song', 'tracks.#.insert': 'the first of inserts, as it was once', 'tracks.#.sounds': 'the track\'s other sounds, each as its Sound is when chosen', transformLinks: 'live transform links managed by transform.* commands',
};
// ======================================================================= where the commands are: a family, or a command by its name
/** @type {Record<string, string>} */
const HOMES = {
  Play: 'transport take', 'Play > Keys': 'keys', 'Play > Jam': 'jam', 'Play > Listen': 'aud follow',
  Track: 'track', 'Track > Sound': 'sound patch', 'Track > Sound > Presets': 'preset presets pop', 'Track > Sound > From a recording': 'model', 'Track > Sound > Layer': 'op', 'Track > Sound > Layer > Envelope': 'env', 'Track > Sound > Layer > Voice': 'voice', 'Track > Sound > Layer > FM': 'fm',
  'Track > Sound > Layer > Sample': 'sample', 'Track > Sound > Layer > NEURON': 'neuron', 'Track > Sound > Layer > Morph': 'morph', 'Track > Sound > Layer > Vector': 'vector',
  'Track > Sound > Filter': 'filter', 'Track > Sound > LFO': 'lfo', 'Track > Sound > Route': 'mod', 'Track > Sound > Driver': 'drv', 'Track > Sound > Chip': 'chip', 'Track > Sound > Path': 'path', 'Track > Sound > Pad strip': 'pad',
  'Track > Sound > Rack': 'rack instrument', 'Track > Effect': 'insert', 'Track > Effect > Grid': 'grid', 'Track > Weather': 'weather',
  'Song > Theory': 'theory scale',
  'Song > Theory > Hearing': 'hear', 'Song > Theory > Pitch': 'tune', 'Song > Theory > Melody': 'line',
  'Song > Theory > Harmony': 'changes', 'Song > Theory > Voices': 'voices', 'Song > Theory > Sound colour': 'colour',
  'Song > Theory > Words': 'verse', 'Song > Theory > Writing': 'signs', 'Song > Theory > Chance': 'chance',
  'Track > Copier': 'copier', 'Track > Shadow': 'notice',
  'Track > Handwriting': 'hand', 'Track > Handwriting > Sketch': 'chalk', 'Track > Handwriting > Sticky notes': 'sticky',
  'Track > Tone': 'eq', 'Track > Place in the room': 'place',
  'Track > Pattern': 'pattern', 'Track > Pattern > Note': 'note', 'Track > Pattern > Step': 'step', 'Track > Pattern > Drums': 'drum rhythm groove dnb', 'Track > Pattern > Chosen notes': 'sel', 'Track > Pattern > Notes': 'notes phrase', 'Song > Piece': 'score scores', 'Track > Pattern > Tools': 'roll',
  'Track > Pattern > Notation': 'notation', 'Track > Pattern > Transform': 'transform', 'Track > Pattern > Lane': 'lane', 'Track > Pattern > Sub': 'sub', 'Track > Pattern > Mangle': 'mangle', 'Track > Pattern > Words': 'words', 'Track > Clip': 'clip audio sung bounce', 'Track > Free clip': 'free', 'Track > Plug-in': 'plugin', 'Track > Clip > Takes': 'comp',
  Mix: 'mix', 'Mix > Stage': 'stage', 'Mix > Whole song': 'reference', 'Mix > Bus': 'bus', 'Mix > Console': 'console',
  Song: 'song edit', 'Song > File': 'file files disk init', 'Song > Tempo change': 'tempo', 'Song > Limits': 'limits', 'Song > Machine': 'machine memory', 'Song > Tuning': 'tuning',
  Chords: 'prog', 'Chords > Chord': 'chord chords', Arrange: 'arrange form', 'Arrange > Scene': 'scene live session', 'Arrange > Section': 'section', 'Arrange > Cell': 'cell', 'Arrange > Marker': 'marker', 'Arrange > Automation': 'auto', 'Arrange > Remix': 'remix',
  Loop: 'loop', Loss: 'loss', 'Tape > Loop': 'tape',
  'Keyboards > Zone': 'zone', 'Keyboards > MIDI': 'midi', 'Song > Inputs and outputs': 'io', Band: 'band', 'Library > Wave cubes': 'cube', 'Library > Path': 'paths', 'Library > Kept': 'library',
  Picture: 'vid', 'Picture > Film': 'film', 'Picture > Motion': 'motion', 'Picture > Paint': 'paint', 'Picture > Solid': 'solid', Design: 'design',
  Room: 'room stand scope optics seq', 'Picture > Video synth': 'videosynth', 'Studios > Studio': 'studio', 'Studios > Lesson': 'lesson', 'Studios > Acoustics': 'acoustics', 'Studios > Production': 'prod', 'Studios > Play': 'play', 'Studios > Decks': 'dj', 'Studios > Course': 'course',
  'Studios > Rhythm lesson': 'beat', 'Labs > The Yard': 'yard', 'Labs > Frogs': 'frogs', 'Labs > Tide': 'tide', 'Labs > Purl': 'purl', 'Labs > Proof': 'proof', 'Labs > Stoats': 'stoats game', 'Labs > Drones': 'drone', 'Labs > Machine Builder': 'builder', 'Labs > West': 'west', 'Labs > Life': 'life', 'Labs > Radiophonic': 'radiophonic', 'Labs > Chord harp': 'chordHarp', 'Labs > Synth book': 'synthbook', 'Labs > New school': 'newSchool', 'Labs > Visual lab': 'visualLab', 'Program > Script': 'spl macro', 'Program > Kit': 'sdk',
  'Page > Go': 'go', 'Page > Menus': 'menu list dialog', 'Page > View': 'view text icon', 'Page > Help': 'help', 'Page > Feedback': 'feedback faults glitches', 'Page > Controls': 'controls', 'Page > Pointer': 'pointer',
};
/** a command that is elsewhere than its family @type {Record<string, string>} */
const APART = { 'pad.whole': 'Track > Sound', 'patch.value': 'Track > Sound', 'scene.newProg': 'Chords', 'scene.prog': 'Chords', 'audio.input': 'Keyboards', 'machine.dac': 'Song > Machine' };
/** a big family by the start of what its commands are called @type {[RegExp, string][]} */
const PARTS = [[/^optics\.(cable|power|flashes|set|preset|move)$/, 'Picture > Glitch'], [/^room\.tape\./, 'Room > Tape'], [/^room\.air\./, 'Room > Air'], [/^io\.bus/, 'Song > Inputs and outputs > Bus'], [/^io\.hwInsert/, 'Song > Inputs and outputs > Hardware effect'], [/^vid\.cue/, 'Picture > Cue'], [/^vid\.box/, 'Picture > Boxes'], [/^vid\.clip/, 'Picture > Clip'], [/^vid\.lib/, 'Picture > Library'], [/^vid\.kara/, 'Picture > Sing along'], [/^vid\.photo/, 'Picture > Photos'], [/^vid\.art/, 'Picture > Art'], [/^vid\.wipe/, 'Picture > Wipes'], [/^vid\.title/, 'Picture > Titles']];
const partOf = (/** @type {string} */ id, /** @type {Any} */ args) => /^vid\./.test(id) && args && args.ch ? 'Picture > Channel' : null; // (of one channel of the picture)
/** a package's own families: { lab: 'Labs' } @param {Record<string, string>} table */
const home = table => { for (const f in table) OWN[f] = table[f]; tree = null; };
/** @type {Record<string, string>} */ const OWN = {};
const FAMILY = Object.fromEntries(Object.entries(HOMES).flatMap(([p, l]) => l.split(' ').map(f => [f, p])));
/** @param {string} id */
const homeOf = id => { const w = id.split('.'), p = PARTS.find(x => x[0].test(id)); if (APART[id]) return APART[id]; if (p) return p[1]; const c = partOf(id, (/** @type {Any} */ (C.get(id)) || {}).args); if (c) return c; const at = OWN[w[0]] || FAMILY[w[0]]; return at && [at, ...w.slice(1, -1).map(T.word)].join(JOIN); };
// ======================================================================= what comes first
// (at a place with much under it: the settings that matter most from below it, before its own. Each is still at home where it is)
/** @type {Record<string, string>} */
const FIRST = {
  Play: 'transport.play transport.stop transport.rec transport.metro transport.loop transport.fill',
  Track: 'tracks.#.level tracks.#.pan tracks.#.patch.cut tracks.#.patch.res tracks.#.sends.0 tracks.#.sends.1 tracks.#.decay tracks.#.patch.drive tracks.#.mute tracks.#.solo',
  'Track > Sound': 'patch.cut patch.res patch.fenv patch.drive patch.ops.#.env.a patch.ops.#.env.d patch.ops.#.env.s patch.ops.#.env.r patch.glide patch.level patch.width patch.age',
  'Track > Sound > Filter': 'patch.cut patch.res patch.fenv patch.filter patch.fshape patch.filter2 patch.cut2 patch.res2 patch.fenv2 patch.fshape2 patch.push patch.menv.a patch.menv.d patch.menv.s patch.menv.r',
  'Track > Sound > Layer': 'patch.ops.#.level patch.ops.#.type patch.ops.#.wave patch.ops.#.ratio patch.ops.#.fine patch.ops.#.pan patch.ops.#.pos patch.ops.#.posY',
  'Track > Sound > LFO': 'patch.lfo.#.rate patch.lfo.#.depth patch.lfo.#.shape patch.lfo.#.div', 'Track > Sound > Route': 'patch.mod.#.amt patch.mod.#.src patch.mod.#.dst patch.mod.#.via',
  'Track > Effect': 'tracks.#.inserts.#.type tracks.#.inserts.#.on tracks.#.inserts.#.mix tracks.#.inserts.#.p.0 tracks.#.inserts.#.p.1 tracks.#.inserts.#.p.2 tracks.#.inserts.#.p.3',
  'Track > Sound > Pad strip > Effect': 'tracks.#.patch.strip.inserts.#.type tracks.#.patch.strip.inserts.#.on tracks.#.patch.strip.inserts.#.mix tracks.#.patch.strip.inserts.#.p.0 tracks.#.patch.strip.inserts.#.p.1 tracks.#.patch.strip.inserts.#.p.2 tracks.#.patch.strip.inserts.#.p.3',
  'Mix > Effect': 'mix.inserts.#.type mix.inserts.#.on mix.inserts.#.mix mix.inserts.#.p.0 mix.inserts.#.p.1 mix.inserts.#.p.2 mix.inserts.#.p.3',
  'Mix > Bus > Effect': 'buses.#.inserts.#.type buses.#.inserts.#.on buses.#.inserts.#.mix buses.#.inserts.#.p.0 buses.#.inserts.#.p.1 buses.#.inserts.#.p.2 buses.#.inserts.#.p.3',
  'Loss > Effect': 'loss.#.inserts.#.type loss.#.inserts.#.on loss.#.inserts.#.mix loss.#.inserts.#.p.0 loss.#.inserts.#.p.1 loss.#.inserts.#.p.2 loss.#.inserts.#.p.3',
  'Track > Pattern': 'drum.hit tracks.#.patterns.#.len',
  Mix: 'master mix.gain mix.glue mix.width mix.tape mix.ceiling mix.limiter',
  'Mix > Bus': 'buses.#.level buses.#.pan buses.#.out buses.#.mute buses.#.solo',
  Song: 'bpm swing key scale swell edit.undo edit.redo', 'Arrange > Scene': 'scene.launch scenes.#.name', 'Arrange > Section': 'sections.#.bars sections.#.repeat sections.#.scene',
  Loop: 'loop.rec loop.play loop.stop loop.dub loop.level loop.fade loop.reverse loop.undo', 'Picture > Channel': 'video.channels.#.fader video.channels.#.speed video.channels.#.zoom video.channels.#.x video.channels.#.y video.channels.#.gen video.channels.#.blend video.channels.#.mute', Picture: 'video.channels.#.fader video.channels.#.speed video.channels.#.zoom video.channels.#.x video.channels.#.y',
};
// ======================================================================= kinds of control
// turned, chosen, switched, typed, steps, drawn (S88Settings.how), and pressed, played, pad (a place in two directions)
const KNOBS = new Set(['turned', 'chosen', 'switched']), PADS = new Set(['pressed', 'played', 'steps', 'pad']);
const PLAYED = new Set(['keys.play']), ROW = new Set(['drum.hit', 'insert.gate', 'step.accent', 'step.slide', 'step.tie', 'design.genre.hit']);
/** two settings that are one place, by what holds them */
const PAIRS = /** @type {[RegExp, string, string, string][]} */ ([[/\.ops\.#$/, 'pos', 'posY', 'Place'], [/\.lfo\.#$/, 'pos', 'posY', 'Place'], [/\.places\.#$/, 'x', 'y', 'Point'], [/\.patch$/, 'micLX', 'micLY', 'Left mic'], [/\.patch$/, 'micRX', 'micRY', 'Right mic'], [/^video\.channels\.#$/, 'x', 'y', 'Point']]);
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
  'cube.wander': 'Wander cube', 'vid.random': 'Random video', 'paint.invertMask': 'Invert mask',
  'rack.cube': 'Rack as cube', 'rack.vary': 'Vary cube', 'loss.phase': 'Restart tape',
};
/** words made to fit: the words cut to share the room, their later vowels first @param {string} s @param {number} [n] */
function brief(s, n = 8) {
  s = String(s).trim(); if (s.length <= n) return s; if (n === 8 && SHORT[s]) return SHORT[s];
  const w = s.split(/\s+/).filter((x, i) => i === 0 || !/^(the|a|an|of|its|it|to|in|on|and|from|is|as)$/i.test(x)), fit = w.join(' '); if (fit.length <= n) return fit;
  const slim = (/** @type {string} */ x) => x[0] + x.slice(1).replace(/[aeiou]/g, ''), few = w.slice(0, 2), room = n - (few.length - 1);
  if (few.length === 1) { const x = slim(few[0]); return (x.length < n - 2 ? few[0] : x).slice(0, n); }
  const b = few[1].length <= 3 ? few[1] : slim(few[1]).slice(0, Math.max(3, room - Math.min(few[0].length, Math.ceil(room / 2)))), a = few[0].length <= room - b.length ? few[0] : slim(few[0]).slice(0, room - b.length);
  return a + ' ' + b;
}
/** a name without what its place says already (Duplicate pattern, in Pattern); an act of many words by its own one @param {Leaf} l @param {string} here */
const few8 = (l, here) => { if (SHORT[l.name]) return SHORT[l.name]; const word = here.split(' ')[0].replace(/[^a-z]/gi, ''), drop = new RegExp('\\b(the|a|an|its' + (word ? '|' + word + '(?!\'s)' : '') + ')\\b', 'gi'), s = l.name.replace(drop, ' ').replace(/\s+/g, ' ').trim() || l.name, w0 = /^(or|and|of|to|in)\b|^'/i.test(s) ? l.name : s, w = w0[0].toUpperCase() + w0.slice(1), tail = l.id ? T.word(l.id.split('.').pop()) : ''; return w.length > 8 && tail && tail.length <= 8 ? tail : w; };
/** a name no other here has @param {string} s @param {Set<string>} had @param {string} more */
const alone = (s, had, more) => { let x = s; if (had.has(x.toLowerCase()) && more) x = s + ', ' + more; for (let i = 2; had.has(x.toLowerCase()); ++i) x = s + ' ' + i; had.add(x.toLowerCase()); return x; };
const alone8 = (/** @type {string} */ s, /** @type {Set<string>} */ had) => { let x = brief(s); for (let i = 2; had.has(x.toLowerCase()); ++i) x = brief(s, 8 - String(i).length) + i; had.add(x.toLowerCase()); return x; };

// ======================================================================= what it is called on the page
// (a path is an address, in English everywhere: a script and a test say it. What a person reads is the label, in their language)
const slug = (/** @type {string} */ s) => 'tree-' + s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** a name of the tree in the language of the page. A name a person gave has no message: it is itself. 'Layer 2' is Layer, and 2 @param {string} name */
function say(name) {
  const L = /** @type {Any} */ (window).S88L10n; if (!L || !name) return name;
  const id = slug(name); if (L.has(id)) return L.t(id);
  const m = /^(.*\S) (\d+)$/.exec(name); return m && L.has(slug(m[1])) ? L.t(slug(m[1])) + ' ' + L.number(+m[2]) : name;
}

// ======================================================================= the tree, made once from the schema and the graph
/** @type {{ places: Map<string, Place>, songs: Map<string, Leaf>, commands: Map<string, string>, left: string[], count: number } | null} */
let tree = null;
const inner = (/** @type {Any} */ s) => s && s.t === 'or' ? s.alts.find((/** @type {Any} */ a) => a.t === 'obj' || a.t === 'arr') || s.alts[0] : s;
const one = (/** @type {string} */ s) => /ies$/.test(s) ? s.slice(0, -3) + 'y' : /(ss|us)$/i.test(s) ? s : s.replace(/s$/, ''); // (a list by the name of one of it)
const thingOf = (/** @type {string} */ key) => { const k = key.split('.').filter(x => x !== '#').pop() || 'song'; return /** @type {Record<string, string>} */ ({ tracks: 'track', ops: 'op', menv: 'env', groups: 'track', inserts: 'insert', insert: 'insert' })[k] || k; };
/** a command's place in the song as the tree has it: numbers and what is in front as #, a kit as the sound. '' when it is of many */
function keyOf(/** @type {string} */ place) {
  let n = Sch.song; const out = [];
  for (const k of place.split('.')) { n = inner(n); if (!n) return ''; if (n.t === 'arr') { out.push('#'); n = n.item; } else if (n.t === 'obj') { if (/^[$@]/.test(k)) return ''; out.push(k); n = n.fields[k]; } else return ''; }
  return out.join('.').replace(/^tracks\.#\.kit\.#/, 'tracks.#.patch');
}
/** where a place that is of many starts: tracks.@track.patch.$key is a sound's */
const stemOf = (/** @type {string} */ place) => { const w = place.split('.'), i = w.findIndex((k, j) => /^\$/.test(k) && !!keyOf(w.slice(0, j).join('.')) && !keyOf(w.slice(0, j + 1).join('.'))); return i > 0 ? keyOf(w.slice(0, i).join('.')) : ''; };
function make() {
  /** @type {Map<string, Place>} */ const places = new Map(); /** @type {Map<string, Leaf>} */ const songs = new Map(); /** @type {Map<string, string>} */ const commands = new Map(), at = /** @type {Map<string, string>} */ (new Map());
  /** @type {string[]} */ const left = [];
  /** @type {(path: string, more?: Any) => Place} */
  const place = (path, more) => { let p = places.get(path); if (!p) { p = { path, name: last(path), short: '', kids: [], leaves: [] }; places.set(path, p); if (path) place(up(path)).kids.push(path); } return Object.assign(p, more || {}); };
  place(''); TOP.forEach(t => place(t));
  /** @type {(path: string, leaf: Any) => Leaf} */
  const put = (path, leaf) => { const l = Object.assign({ path, short: '', by: [] }, leaf); place(path).leaves.push(l); return l; };
  /** @type {(s: Any, key: string, path: string) => void} */
  const walk = (s, key, path) => {
    const thing = thingOf(key), groups = T.MODS[thing] || {}, by = T.BY[thing] || {}, order = Object.values(groups).flatMap(l => l.split(' ')).filter(k => k in s.fields);
    at.set(key, path);
    for (const k of [...order, ...Object.keys(s.fields).filter(q => !order.includes(q))]) {
      const sub = key ? key + '.' + k : k, f = inner(s.fields[k]); if (sub === 'tracks.#.kit') continue; if (LEFT[sub] || !f) { left.push(sub); if (PLACES[sub]) place(PLACES[sub], { list: sub }); continue; }
      const list = f.t === 'arr' && inner(f.item), many = list && list.t === 'obj', holds = PLACES[sub] || path + JOIN + T.word(many ? one(k) : k);
      if (f.t === 'obj') { place(holds); walk(f, sub, holds); continue; }
      if (many) { place(holds, { list: sub }); walk(list, sub + '.#', holds); continue; }
      const g = AWAY[sub] || (by[k] && by[k] !== last(path) ? path + JOIN + by[k] : path); if (g !== path && !AWAY[sub]) place(g, { group: true, list: undefined });
      const name = thing === 'op' && T.OPS[k] || T.word(k), few = list && (list.t === 'num' || list.t === 'int') && (f.min === f.max && f.max <= 4 ? f.max : k === 'p' ? f.max : 0);
      if (few) for (let i = 0; i < few; ++i) songs.set(sub + '.' + i, put(g, { name: T.word(one(k)) + ' ' + (i + 1), song: sub + '.' + i, node: list, field: k, control: T.how(list, k).control }));
      else songs.set(sub, put(g, { name, song: sub, node: f, field: k, control: T.how(f, k).control }));
    }
    for (const [re, x, y, name] of PAIRS) if (re.test(key) && s.fields[x] && s.fields[y]) { const g = by[x] ? path + JOIN + by[x] : path; put(g, { name, song: key + '.' + x + '+' + y, field: x, control: 'pad' }); }
  };
  walk(Sch.song, '', 'Song'); const fields = /** @type {Map<string, Leaf[]>} */ (new Map());
  for (const l of songs.values()) if (!/\.\d+$/.test(/** @type {string} */ (l.song))) fields.set(/** @type {string} */ (l.field), (fields.get(/** @type {string} */ (l.field)) || []).concat(l));
  for (const c of C.all()) {
    const wrote = safe(() => C.placeOf(c.id), []) || [], keys = wrote.map(keyOf), leaf = keys.map(k => songs.get(k)).find(Boolean), few = keys.find(k => /\.#$/.test(k) && songs.has(k.slice(0, -1) + '0'));
    if (leaf) { leaf.by.push(c.id); continue; } // (the way to turn a setting: at the setting)
    if (few) { commands.set(c.id, /** @type {Leaf} */ (songs.get(few.slice(0, -1) + '0')).path); continue; }
    const stem = wrote.length ? stemOf(wrote[0]) : '', args = /** @type {Record<string, string>} */ (c.args || {});
    if (stem && at.has(stem)) { commands.set(c.id, /** @type {string} */ (at.get(stem))); continue; } // (the way to turn any of a thing's: at the thing)
    const path = homeOf(c.id); if (!path) { left.push('command ' + c.id); continue; }
    const own = PHRASE[c.id] || (typeof c.label === 'string' ? T.nice(c.label.replace(/\u2026$/, '')) : T.word(c.id.split('.').pop()));
    // (a command that says no place, and is called what a setting there is called, turns that)
    // (the setting first: to ask what a command writes, or for its prompt, runs the script that has it)
    const twin = (fields.get(c.id.split('.').pop() || '') || []).find(l => l.path === path || (up(l.path) === path && (/** @type {Place} */ (places.get(l.path))).group));
    const same = twin && (c.value || c.get && args.value || c.on || c.prompt) && !(c.writes && !c.writes.length) && twin;
    if (same) { same.by.push(c.id); continue; }
    const l = put(path, { name: own, id: c.id, control: PLAYED.has(c.id) ? 'played' : ROW.has(c.id) ? 'steps' : /^(num|int)$/.test(args.x) && /^(num|int)$/.test(args.y) ? 'pad' : '' });
    // (what turns it is asked of the command when it is wanted: of all of them at once it would run most of the scripts that wait)
    if (!l.control) Object.defineProperty(l, 'control', { configurable: true, enumerable: true, get() { const control = KIND[safe(() => C.kindOf(c.id), '')] || 'pressed'; Object.defineProperty(l, 'control', { value: control, writable: true, enumerable: true, configurable: true }); return control; }, set(v) { Object.defineProperty(l, 'control', { value: v, writable: true, enumerable: true, configurable: true }); } });
  }
  let count = 0; const byId = new Map(), full = (/** @type {string} */ s) => s.replace(/(^| )patch\./g, '$1tracks.#.patch.');
  for (const p of places.values()) {
    const had = new Set(), had8 = new Set(); p.kids.forEach(k => { had.add(last(k).toLowerCase()); });
    p.kids.forEach(k => { /** @type {Place} */ (places.get(k)).short = alone8(last(k), had8); });
    const first = full(FIRST[p.path] || '').split(' '), rank = (/** @type {Leaf} */ l) => { const i = first.indexOf(/** @type {string} */ (l.song || l.id)); return i < 0 ? 1e6 : i; };
    p.leaves = p.leaves.map((l, i) => ({ l, r: rank(l), i })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.l);
    for (const l of p.leaves) { l.name = p.kids.includes(l.path + JOIN + l.name) ? l.name : alone(l.name, had, ''); l.short = alone8(few8(l, p.name), had8); l.path = l.path + JOIN + l.name; ++count; if (l.id) { byId.set(l.id, l); commands.set(l.id, l.path); } l.by.forEach(id => commands.set(id, l.path)); }
  }
  const all = Object.assign({ places, songs, commands, left, count }, { byId }); FIRSTS.clear();
  for (const p of Object.keys(FIRST)) FIRSTS.set(p, full(FIRST[p]).split(' ').map(k => songs.get(k) || byId.get(k)).filter(Boolean));
  return all;
}
/** @type {Map<string, Leaf[]>} */ const FIRSTS = new Map();
const safe = (/** @type {() => Any} */ f, /** @type {Any} */ or) => { try { return f(); } catch (e) { return or; } };
let treeOf = 0, making = false;
const get = () => {
  if (tree && treeOf === C.all().length) return tree;
  treeOf = C.all().length; making = true;
  try { return tree = make(); } finally { making = false; }
};

// ======================================================================= which one of a list
const FRONT = /** @type {Record<string, string>} */ ({ tracks: 'track', patterns: 'pattern', pads: 'pad', kit: 'pad', ops: 'op', sections: 'section' });
/** which of a list (tracks, lfo, fx): told (at), else in front, else the first @param {string} list @param {Any} at */
const whichOf = (list, at) => { const k = FRONT[list]; return at[k || list] ?? (k ? /** @type {Any} */ (C.front())[k] : undefined) ?? 0; };
// ======================================================================= an instrument's own knobs, before the general ones
const SOUND = 'Track > Sound', LAYER = SOUND + ' > Layer', OP = 'tracks.#.patch.ops.#.';
/** What a track's instrument offers a hand, the most played first: the knobs on its face, the others that move while it
 * sounds, then the rest. A drum machine starts with the pad in front.
 * @param {Any} at @returns {Any[]} */
function instrument(at) {
  const H = window.S88Hosts, t = whichOf('tracks', at), pad = whichOf('pads', at);
  if (!H || !M.song.tracks[t] || !H.at(M.song, t)) return [];
  const face = H.main(M.song, t), panel = H.panelParams(M.song, t);
  const had = new Set(face.map((/** @type {Any} */ p) => p.slot));
  const live = panel.filter((/** @type {Any} */ p) => p.slot >= 0 && !had.has(p.slot));
  live.sort((/** @type {Any} */ a, /** @type {Any} */ b) => a.slot - b.slot);
  const still = panel.filter((/** @type {Any} */ p) => p.slot < 0);
  const mine = still.filter((/** @type {Any} */ p) => p.pad === pad);
  return [...face, ...live, ...mine, ...still.filter((/** @type {Any} */ p) => !mine.includes(p))].map(p => {
    // (a face's knob that moves one thing reads as that thing: 520 Hz, not 40 %)
    const linked = p.main ? panel.filter((/** @type {Any} */ k) => k.slot === p.slot) : [];
    return { p, t, display: linked.length === 1 ? linked[0] : p };
  });
}
/** those knobs as leaves of the tree, at Track > Sound @param {string} path @param {Any} at @returns {Leaf[]} */
function hosted(path, at) {
  if (path !== SOUND) return [];
  const knobs = instrument(at), names = new Set(), shorts = new Set(), count = new Map();
  for (const { p } of knobs) { const k = p.label || p.name; count.set(k, (count.get(k) || 0) + 1); }
  return knobs.map(node => {
    const { p } = node, few = p.label && count.get(p.label) === 1 ? p.label : p.name;
    const name = alone(p.main ? few : T.nice(few), names, ''), choices = p.names && p.names.length > 1;
    return { path: path + JOIN + name, name, short: alone8(name, shorts), by: ['track.knob'], id: 'track.knob', node,
      control: choices ? 'chosen' : p.kind === 'switch' ? 'switched' : 'turned' };
  });
}
/** A modelled instrument (a piano, a reed, a bell) has its own knobs on the layer that sounds first: Hammer, Strike, Stiff.
 * They come before the filter. Each is at home at that layer.
 * @param {string} path @param {Any} at @returns {Leaf[]} */
function modelled(path, at) {
  if (path !== SOUND) return [];
  const tr = M.song.tracks[whichOf('tracks', at)] || {}, drums = tr.mode === 3 && tr.kit;
  const ops = ((drums ? tr.kit[whichOf('kit', at)] : tr.patch) || {}).ops || [];
  const op = ops.findIndex((/** @type {Any} */ x) => x && x.type && x.type !== 'OFF');
  if (op < 0 || !M.KINDS[ops[op].type]) return [];
  const keys = new Set(M.kindFields(ops[op]).map((/** @type {Any} */ f) => f[0])), songs = get().songs;
  return [...keys].flatMap(k => songs.get(OP + k) || []).filter(l => KNOBS.has(l.control))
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
 * place and a setting have one name (Drive, a rack's knob, and Drive, the filter's), it is the place unless LEAF is asked for */
function find(/** @type {string} */ path, /** @type {Any} */ at = {}, leaf = false) {
  if (making) return null; // (a command asked about while the tree is made may itself look in the tree)
  const t = get(), which = { ...at }; let here = '';
  const parts = String(path || '').trim().split(/\s*[>/]\s*/).filter(Boolean);
  for (const [i, w] of parts.entries()) {
    const kids = /** @type {Place} */ (t.places.get(here)).kids, m = /^(.*\S)\s+(\d+)$/.exec(w), hit = (/** @type {string} */ s) => kids.find(k => last(k).toLowerCase() === s.toLowerCase());
    const to = hit(w) || (m && hit(m[1])), end = leaf && i === parts.length - 1;
    if (!to || end) {
      const place = /** @type {Place} */ (t.places.get(here));
      const host = hosted(here, which);
      const own = host.concat(beside(host, place.leaves, here))
        .find(q => q.name.toLowerCase() === w.toLowerCase());
      if (own || !to) return own ? { place, leaf: own, at: which } : null;
    }
    const p = /** @type {Place} */ (t.places.get(to)); if (!hit(w) && m) { if (!p.list) return null; const list = /** @type {string} */ (p.list.split('.').pop()); which[FRONT[list] || list] = +m[2] - 1; } here = to;
  }
  return { place: t.places.get(here), leaf: undefined, at: which };
}
/** where a setting is in the song, for the track, layer and the rest that are chosen @param {string} key @param {Any} at @returns {Any[]} */
function songPath(key, at) {
  const out = /** @type {Any[]} */ ([]), w = key.split('.');
  w.forEach((k, i) => { if (k === '#') out.push(whichOf(w[i - 1], at)); else if (k === 'patch' && i === 2) { const tr = M.song.tracks[out[1]]; if (tr && tr.mode === 3 && tr.kit) out.push('kit', whichOf('kit', at)); else out.push(k); } else out.push(/^\d+$/.test(k) ? +k : k); });
  return out;
}
/** what a setting is called and offers where its thing decides: a layer's by its kind, an effect's by its type. Null: it does nothing there */
function says(/** @type {Leaf} */ l, /** @type {Any[]} */ path) {
  const key = /** @type {string} */ (l.song), up1 = (/** @type {number} */ n) => /** @type {Any} */ (O.get(M.song, path.slice(0, -n)));
  if (/\.patch\.ops\.#\.[^.]+$/.test(key)) { const op = up1(1), s = op && T.layer(op).says[String(l.field)]; return op && (s || ['partials', 'fm', 'seng', 'slices'].includes(String(l.field)) ? s || {} : null); }
  if (/\.p\.\d+$/.test(key)) { const x = up1(2), i = +path[path.length - 1]; if (!x || x.type === 'OFF') return null; const p = (D.insertParams(x, M.song) || [])[i]; return p ? { label: T.nice(p.label), list: p.list, min: p.min, max: p.max, def: p.def } : null; }
  return {};
}
const absent = (/** @type {Any[]} */ path) => { const h = O.get(M.song, path.slice(0, -1)); return h === undefined || h === null; };
/** is there such a thing now: a layer's setting its kind has, an effect that is on @param {Leaf} l @param {Any} at */
const lives = (l, at) => { if (!l.song) return l.id !== 'drum.hit' || (M.song.tracks[whichOf('tracks', at)] || {}).mode === 3; const p = songPath(l.song.split('+')[0], at); return !!says(l, p) && (l.by.length > 0 || !(p.some(k => typeof k === 'number') && absent(p))); };

/** the kinds of track, in the order track.mode has them */
const MODES = ['Poly', 'Mono', 'Drums', 'Audio'], isMode = (/** @type {Any[]} */ p) => p && p.length === 3 && p[0] === 'tracks' && p[2] === 'mode';
/** a setting that says which of a list @type {Record<string, string>} */
const INDEX = { 'tracks.#.cur': 'patterns', curScene: 'scenes' };
// ======================================================================= one control, as it stands
/** @param {Leaf} l @param {Any} which @returns {MenuControl} */
function control(l, which) {
  const o = /** @type {Any} */ (standing(l, l.at ? { ...which, ...l.at } : which));
  if (l.node?.p) { o.label = o.name; return o; } // (an instrument's knob is called what its maker called it)
  o.label = say(o.name);
  if (o.control === 'chosen' && Array.isArray(o.choices)) {
    o.choices = o.choices.map((/** @type {string} */ x) => say(x));
    const i = o.values ? o.values.indexOf(o.value) : o.value | 0;
    if (i >= 0 && i < o.choices.length && o.choices[i]) o.text = brief(o.choices[i], 10);
  }
  return o;
}
/** a number as a small screen has it: three figures, and what it counts @param {number} v @param {string} [unit] */
const reads = (v, unit) => {
  if (unit === 'Hz' && Math.abs(v) >= 1000) { v /= 1000; unit = 'kHz'; } else if (unit === 'ms' && Math.abs(v) >= 1000) { v /= 1000; unit = 's'; }
  return +v.toFixed(Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2) + (!unit ? '' : unit === '%' ? '%' : ' ' + unit);
};
/** @param {Leaf} l @param {Any} at @returns {MenuControl} */
function standing(l, at) {
  const o = /** @type {Any} */ ({ path: l.path, name: l.name, short: l.short, control: l.control, about: l.about });
  if (l.node?.p) {
    const { p, t, display } = l.node, turn = { command: l.id, args: { t, key: p.key }, sets: 'value', enabled: true, value: p.value, def: p.def };
    if (o.control === 'chosen') {
      const values = p.names.map((/** @type {Any} */ _, /** @type {number} */ i) => p.min + i), choices = p.names.map((/** @type {Any} */ x) => T.nice(String(x)));
      return { ...o, ...turn, values, choices, text: brief(choices[Math.round(p.value - p.min)] || '', 10) };
    }
    if (o.control === 'switched') return { ...o, ...turn, text: p.value ? 'On' : 'Off' };
    return { ...o, ...turn, step: p.step || (p.max - p.min) / 100, min: p.min, max: p.max, unit: p.unit,
      curve: p.curve === 'log' && !(p.min > 0) ? 'time' : p.curve, text: brief(reads(display.value, display.unit), 10) };
  }
  if (!l.song) return command(l, at, o);
  if (l.control === 'pad') { const [a, b] = l.song.split('+'), x = songPath(a, at), y = x.slice(0, -1).concat(b), F = Sch.at(x), G = Sch.at(y); return Object.assign(o, { song: x, songY: y, value: [O.get(M.song, x) ?? F.def, O.get(M.song, y) ?? G.def], x: { min: F.min, max: F.max }, y: { min: G.min, max: G.max }, text: '', enabled: !absent(x) }); }
  const path = songPath(l.song, at); if (l.by.length && absent(path)) return command({ ...l, id: l.by[0] }, at, o); // (not in the song until its command makes it)
  const s = says(l, path) || {}, how = T.how(l.node, l.field || '', s), raw = /** @type {Any} */ (O.get(M.song, path)), value = raw ?? s.def ?? how.def;
  const { text, ...rest } = how; Object.assign(o, rest, how.control === 'turned' && s.max != null ? { min: s.min, max: s.max, def: s.def } : {}, { song: path, value, text: safe(() => text(value), '') });
  if (s.label && s.label !== l.name) { o.name = s.label; o.short = brief(s.label); } if (s.about) o.about = s.about;
  if (o.bits) o.value = Array.from({ length: 16 }, (_, i) => (value >> i) & 1);
  // (the command that sets it knows more of it: its choices, its words, its unit)
  const by = o.control === 'drawn' ? null : safe(() => C.settersOf(path, o.control === 'switched' ? (value ? 0 : 1) : value)[0], null);
  if (by) {
    const { value: _, ...args } = by[1], d = safe(() => C.describe(by[0], args, by[2]), null); o.command = by[0]; o.args = args; o.front = by[2];
    if (d) { o.about = o.about || d.tip; if (d.value === value && d.text && o.control === 'turned') { if (d.opts && d.opts.length > value) { o.control = 'chosen'; o.choices = d.opts.map(T.nice); o.text = T.nice(d.text); } else if (d.kind === 'number' && d.text !== String(value)) o.text = d.text; } }
  }
  if (isMode(path)) { o.choices = MODES; o.text = MODES[o.values.indexOf(value)] || ''; }
  if (INDEX[l.song]) o.max = Math.max(0, (O.get(M.song, path.slice(0, -1).concat(INDEX[l.song])) || []).length - 1);
  o.enabled = lives(l, at) && (!absent(path) || !!by); if (!o.enabled) o.why = absent(path) ? 'There is none here yet' : 'It does nothing here';
  if (o.control === 'turned' && o.max <= o.min) { o.enabled = false; o.why = 'There is only one'; }
  o.text = brief(o.text, 10); return o;
}
// what an argument counts, as the list it is one of
const COUNTS = /** @type {Record<string, string>} */ ({ tracks: 'tracks', pads: 'pads', patterns: 'patterns', sections: 'sections', scenes: 'scenes', buses: 'buses', inserts: 'inserts', lfos: 'lfo', mods: 'mod', zones: 'zones', progs: 'progs', clips: 'clips', lanes: 'lanes', subs: 'subs', chords: 'chords', cues: 'cues', paths: 'paths', notes: 'notes', operators: 'ops', loops: 'loops', 'tape loops': 'loss', channels: 'channels' });
/** what a command is told by where it is (args), and what it must still be told (wants). Gives all it takes
 * @param {Leaf} l @param {Any} at @param {CommandArgs} args @param {Any[]} wants @returns {Any[]} */
function told(l, at, args, wants) {
  const holds = get().places.get(up(l.path)), inside = holds && holds.list ? holds.list.split('.') : [], know = safe(() => C.argsOf(/** @type {string} */ (l.id), {}, {}), []);
  const used = new Set();
  for (const a of know) {
    if ((a.name === 'value' && l.control !== 'pressed') || a.optional) continue;
    const list = COUNTS[a.of], key = FRONT[list] || list;
    if (list && !used.has(list) && (at[key] != null || list === 'tracks' || list === 'ops' || inside.includes(list) || (list === 'pads' && l.control !== 'played'))) {
      args[a.name] = whichOf(list, at); used.add(list);
    } else wants.push(a);
  }
  return know;
}
/** a button that cannot be pressed as it is: it must be told something first, which a pad cannot say @param {Leaf} l @param {Any} at */
const untold = (l, at) => { if (l.control !== 'pressed' || !l.id) return false; /** @type {Any[]} */ const wants = []; told(l, at, {}, wants); return wants.length > 0; };
/** destructive at one touch, or needs a dialog/screen/arguments a pad cannot supply */
const RISKY = /(?:^|\.)(?:remove|delete|clear|reset|init|empty|forget|wipe|erase|clean|del|delFrame|cueDel|keyDel|removeAll|clearTrack|clearLane|gardenClear|subwayClear|duetClear|pathClear)$|Remove$|Delete$|Clear$|Reset$/i;
const NO_PAD = new Set([
  'track.select', 'sound.pad', 'sound.audition', 'pattern.queue', 'song.meter', 'song.modulate', 'song.import',
  'transport.from', 'jam.name', 'jam.accept', 'insert.copy', 'insert.move', 'rack.module', 'solid.add',
  'paint.spread', 'paint.swap', 'paint.copyColour',
]);
/** an action that cannot safely run from a one-touch pad @param {Leaf} l @param {Any} at */
const padBad = (l, at) => {
  if (untold(l, at)) return true;
  if (l.control !== 'pressed' || !l.id) return false;
  const spec = /** @type {Any} */ (C.get(l.id));
  return !spec || !!spec.confirm || !!spec.prompt || !!spec.screen || RISKY.test(l.id) || NO_PAD.has(l.id);
};
/** a number a command takes with no least and most, or a choice it does not list: a knob has two ends, so this is no knob's @param {Leaf} l @param {Any} at */
const endless = (l, at) => { if (l.control === 'switched' || !KNOBS.has(l.control) || l.node?.p || (l.song && !(l.by.length && absent(songPath(l.song, at))))) return false; const c = control(l, at); return c.control === 'turned' ? !(Number(c.min) < Number(c.max)) : c.control === 'chosen' && !(c.choices && c.choices.length > 1); };
function command(/** @type {Leaf} */ l, /** @type {Any} */ at, /** @type {Any} */ o) {
  const id = /** @type {string} */ (l.id), front = { track: whichOf('tracks', at), pattern: whichOf('patterns', at), pad: whichOf('pads', at), op: whichOf('ops', at) }, args = /** @type {CommandArgs} */ ({}), wants = /** @type {Any[]} */ ([]);
  const know = told(l, at, args, wants);
  // (one thing left to say: that is what it sets. Two that are a place: a pad)
  const w = wants[0], d = safe(() => C.describe(id, args, front), {}); Object.assign(o, { command: id, args, at: front, about: d.tip, value: d.value ?? (d.on ? 1 : 0), text: d.text ?? (d.kind === 'toggle' ? d.on ? 'On' : 'Off' : ''), enabled: d.enabled !== false, why: d.enabled === false ? /a test of its own/.test(d.why || '') || !d.why ? 'Not here, not now' : d.why : undefined });
  if (o.control === 'pad') { o.sets = ['x', 'y']; const r = (/** @type {string} */ n) => { const a = wants.find(q => q.name === n) || {}; return { min: a.min ?? 0, max: a.max ?? 100 }; }; o.x = r('x'); o.y = r('y'); o.value = undefined; o.enabled = true; delete o.why; }
  else if (o.control === 'played') { o.sets = 'n'; o.text = ''; o.value = undefined; o.enabled = true; delete o.why; }
  else if (o.control === 'steps' && w) { const len = safe(() => M.song.tracks[front.track].patterns[front.pattern].len, 16); o.sets = w.name; o.count = w.max != null ? w.max + 1 : len; o.value = Array.from({ length: o.count }, (_, i) => safe(() => C.describe(id, { ...args, [w.name]: i }, front).on, false) ? 1 : 0); o.text = ''; o.enabled = true; delete o.why; }
  else if (wants.length === 1 && w.choices && ['switched', 'pressed'].includes(o.control)) { o.control = 'chosen'; o.sets = w.name; o.values = w.choices.map((/** @type {Any} */ c) => c && typeof c === 'object' ? c.value : c); o.choices = w.choices.map((/** @type {Any} */ c) => T.nice(c && typeof c === 'object' ? c.label : c)); o.value = o.values.find((/** @type {Any} */ v) => safe(() => C.describe(id, { ...args, [w.name]: v }, front).on, false)); const i = o.values.indexOf(o.value); o.text = i < 0 ? '' : o.choices[i]; o.enabled = true; delete o.why; }
  else if (wants.length === 1 && w.type === 'bool' && o.control === 'switched') { o.sets = w.name; o.enabled = true; delete o.why; }
  else if (wants.length) { o.wants = wants.map(a => a.name); o.enabled = false; o.why = 'It must be told ' + o.wants.join(', '); }
  if (o.control === 'turned') { const v = know.find((/** @type {Any} */ a) => a.name === 'value') || {}; Object.assign(o, { min: d.min ?? v.min, max: d.max ?? v.max, step: d.step ?? v.step ?? 1, def: d.def, unit: v.unit }); }
  if (d.opts && !o.choices) { o.control = 'chosen'; o.choices = d.opts.map(T.nice); o.text = T.nice(o.text); }
  o.text = brief(o.text, 10); return o;
}

// ======================================================================= what a hand has: any number of knobs, any number of pads
/** what is at a place, in order: what matters most from under it, its own, then its groups' @param {Place} p @returns {Leaf[]} */
const listed = p => { const t = get(), out = new Set(FIRSTS.get(p.path) || []); p.leaves.forEach(l => out.add(l)); p.kids.forEach(k => { const q = /** @type {Place} */ (t.places.get(k)); if (q.group) q.leaves.forEach(l => out.add(l)); }); return [...out]; };
/** @type {S88MenuApi['controls']} */
const controls = (path, o = {}) => {
  const f = find(path, o.at || {}); if (!f || !f.place) return null;
  const { knobs = 8, pads = 0 } = o;
  const host = f.leaf ? [] : hosted(f.place.path, f.at);
  const leaves = f.leaf ? [f.leaf] : [...new Set([...host, ...modelled(f.place.path, f.at), ...beside(host, listed(f.place), f.place.path)])];
  const all = leaves.filter((l, i) => lives(l, f.at) && !leaves.slice(0, i).some(q => q.at && q.song && q.song === l.song));
  const K = all.filter(l => KNOBS.has(l.control) && !endless(l, f.at)), P = all.filter(l => (o.press ? l.control === 'pressed' && !padBad(l, f.at) : PADS.has(l.control) && !untold(l, f.at)));
  const pages = Math.max(1, knobs ? Math.ceil(K.length / knobs) : 0, pads ? Math.ceil(P.length / pads) : 0), page = Math.max(0, Math.min(pages - 1, (o.page || 0) | 0)), cut = (/** @type {Leaf[]} */ l, /** @type {number} */ n) => l.slice(page * n, page * n + n).map(x => control(x, f.at)), had = new Set();
  // (two on one page never have one short name, whatever the thing there calls them)
  const apart = (/** @type {MenuControl[]} */ l) => l.map(c => { if (!had.has(c.short.toLowerCase())) { had.add(c.short.toLowerCase()); return c; } return { ...c, short: alone8(c.short, had) }; });
  return { path: f.place.path, name: f.place.name, label: say(f.place.name), at: f.at, page, pages, knobs: apart(cut(K, knobs)), pads: apart(cut(P, pads)), rest: all.filter(l => !K.includes(l) && !P.includes(l)).map(l => l.path), menu: f.place.kids };
};
/** the names of the things in a list of the song, '' for one with no name @param {string} key @param {Any} at @returns {string[]} */
const itemsOf = (key, at) => { const l = /** @type {Any} */ (O.get(M.song, songPath(key, at))); return Array.isArray(l) ? l.map(x => x && typeof x.name === 'string' ? x.name : '') : []; };
/** @type {S88MenuApi['list']} */
const list = (path = '', at = {}) => {
  const f = find(path, at); if (!f || !f.place || f.leaf) return null; const t = get();
  /** @type {MenuRow[]} */ const rows = f.place.kids.map(k => { const p = /** @type {Place} */ (t.places.get(k)); return { path: k, name: p.name, label: say(p.name), short: p.short, kind: 'menu', list: p.list, items: p.list ? itemsOf(p.list, f.at) : [] }; });
  const host = hosted(f.place.path, f.at), leaves = host.concat(beside(host, f.place.leaves, f.place.path));
  return rows.concat(leaves.filter(l => lives(l, f.at)).map(l => ({
    path: l.path, name: l.name, label: l.node?.p ? l.name : say(l.name), short: l.short, kind: l.control, command: l.id, ...(untold(l, f.at) ? { needs: true } : {})
  })));
};
/** @type {S88MenuApi['at']} */
const at1 = (path, at = {}) => { const f = find(path, at, true); return f && f.leaf ? control(f.leaf, f.at) : null; };
/** turn, choose, switch or press one: by the command that does it @type {S88MenuApi['set']} */
const set = (c, value, o = {}) => {
  const x = /** @type {Any} */ (c), A = /** @type {Any} */ (window.S88App);
  // (what holds it is not in the song yet: the command makes it. A change to the place alone would be refused)
  if (x.song && !x.songY && x.command && x.front && absent(x.song)) { const c = /** @type {Any} */ (C.get(x.command)); return C.exec(x.command, c.toggles ? x.args : { ...x.args, [c.placeArg || 'value']: value }, { at: x.front, ...o }); }
  // (another kind of track wants a kit or a sound it may not have: the command that changes the kind makes it)
  if (isMode(x.song)) return C.exec('track.mode', { v: x.values.indexOf(value) }, { at: { track: x.song[1] }, ...o });
  const row = x.song && /** @type {Any} */ (O.get(M.song, x.song.slice(0, -1))), n = x.song && x.song[x.song.length - 1];
  if (Array.isArray(row) && typeof n === 'number' && n >= row.length) { // (a row kept short: the ones before it as they read)
    const full = row.concat(Array.from({ length: n - row.length }, (_, i) => { const p = x.song.slice(0, -1).concat(row.length + i), key = keyOf(x.song.slice(0, -1).join('.')) + '.' + (row.length + i), d = says(/** @type {Leaf} */ (get().songs.get(key)), p); return (d && d.def) ?? 0; }), [value]);
    return A.editBy([O.set(x.song.slice(0, -1), full)], x.name.toUpperCase(), o.merge);
  }
  if (x.song) return x.songY ? A.editBy([O.set(x.song, value[0]), O.set(x.songY, value[1])], x.name.toUpperCase(), o.merge) : A.editBy([O.set(x.song, x.bits && Array.isArray(value) ? value.reduce((n, b, i) => n | (b ? 1 << i : 0), 0) : value)], x.name.toUpperCase(), o.merge);
  const args = { ...x.args }; if (Array.isArray(x.sets)) x.sets.forEach((/** @type {string} */ k, /** @type {number} */ i) => { args[k] = value[i]; }); else if (x.sets) Object.assign(args, value && typeof value === 'object' ? value : { [x.sets]: value });
  if (!x.sets && value !== undefined && ['turned', 'chosen', 'typed'].includes(x.control)) return C.act(x.command, args, value, { at: x.at, ...o });
  if (!x.sets && x.control === 'switched' && value !== undefined) { if (!!value === !!x.value) return true; if (C.argsOf(x.command, {}, { now: false }).some(a => a.name === 'on')) args.on = !!value; }
  return C.exec(x.command, args, { at: x.at, ...o });
};
window.S88Menu = { controls, list, at: at1, set, say, slug, instrument: (at = {}) => instrument(at).length > 0, find: p => { const f = find(p); return f ? (f.leaf ? f.leaf.path : /** @type {Place} */ (f.place).path) : null; }, of: id => get().commands.get(id), ofSetting: path => { const l = get().songs.get(keyOf(path.join('.'))); return l && l.path; }, home, brief, whole: () => { const t = get(); return { places: [...t.places.values()], left: t.left, reasons: LEFT }; } };
})();
