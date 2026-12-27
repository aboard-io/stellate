// THE LIBRARY'S ORDER: where each thing belongs (TREE, place), its icon, its name as a person reads it and the photograph a
// room has. ui/sys-modules.js says what there is (buildCatalog); the page draws it (ui/browse.js, ui/library-source.js).
// tests/shelf.test.mjs holds every entry of the real indexes to an icon, a place and, for a room, its photograph.
(function (root) {
'use strict';
const slug = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ================================================================== the tree
// [id, name, icon]. The ids are in addresses: a kind, or a kind and a list in it (effects.aging).
const SHELVES = (root.S88GenrePicks && root.S88GenrePicks.SHELVES) || [];
const GENRE_ICON = { 'House and techno': 'studioPulse', 'Breaks and bass': 'studioDnb', 'Ambient and experiment': 'studioGrains', 'Hip-hop': 'oSAMPLE', 'Soul, funk and gospel': 'T_BRASS', Pop: 'star', Rock: 'T_GUITAR',
  'Punk, goth and metal': 'fx:FUZZ', Jazz: 'T_PIANO', 'Blues, country and folk': 'T_PLUCK', 'Latin and Caribbean': 'drumBell', Africa: 'drumTom', 'Middle East and Maghreb': 'T_PHYS', Asia: 'T_STRUCK', 'Folk of Europe': 'metro',
  'Classical and early': 'studyNotes', Screen: 'filmFront' };
const TREE = [
  { id: 'all', name: 'Everything', icon: 'folder', kids: [] },
  { id: 'songs', name: 'Songs', icon: 'pSong', kids: [['songs.demo', 'Demo songs', 'pSong'], ['songs.band', 'Bands', 'pBand'], ['songs.scores', 'Scores', 'studyNotes']] },
  { id: 'studios', name: 'Studios', icon: 'studioOsc', kids: [['studios.play', 'Things to play with', 'vidGlobe'], ['studios.beats', 'Beats and lines', 'studioPulse'], ['studios.tunes', 'Melody and harmony', 'studioMelody'],
    ['studios.sound', 'Building sounds', 'studioWest200'], ['studios.tape', 'Tape and grain', 'studioTape'], ['studios.mix', 'Mixing and parts', 'pMix'], ['studios.experiments', 'Experiments', 'studioFlask']] },
  { id: 'racks', name: 'Racks', icon: 'T_OSC', kids: [['racks.play', 'To start with', 'studioAcid'], ['racks.cabinet', 'Cabinets', 'studioCabinet'], ['racks.matrix', 'Matrix Cabinet', 'grid16'], ['racks.eurorack', 'Eurorack', 'mixRoute'], ['racks.coast', 'East and west', 'studioWest'],
    ['racks.hundred', 'Hundred', 'studioWest200'], ['racks.fieldcase', 'Field Case', 'studioCabinet'], ['racks.orrery', 'Orrery', 'vidGlobe'], ['racks.quintet', 'Quintet', 'grid16'], ['racks.silverfish', 'Silverfish', 'mixRoute'], ['racks.walnut', 'Walnut', 'studioCabinet'], ['racks.sketches', 'Old machines', 'pencil']] },
  { id: 'effects', name: 'Effects', icon: 'fx:USER', kids: [['effects.delay', 'Echo', 'fx:ECHO'], ['effects.space', 'Room and width', 'fx:HALL'], ['effects.modulation', 'Modulation', 'fx:ENSEMBLE'], ['effects.filter', 'Filter', 'fx:FILTER'],
    ['effects.drive', 'Distortion', 'fx:DRIVE'], ['effects.dynamics', 'Dynamics', 'fx:COMPRESSOR'], ['effects.spectral', 'Vocoder', 'fx:VOCODER'], ['effects.string', 'Strings', 'oPLUCK'], ['effects.aging', 'Aging', 'fx:TAPE']] },
  { id: 'pictures', name: 'Pictures', icon: 'pVid', kids: [['pictures.loops', 'Loops', 'loop'], ['pictures.toys', 'Optical toys', 'vidSpiral'], ['pictures.patterns', 'Patterns', 'vidWaves'], ['pictures.titles', 'Titles and television', 'shText'],
    ['pictures.wipes', 'Wipes and mirrors', 'flip']] },
  { id: 'learn', name: 'Learn', icon: 'mCOURSE', kids: [['learn.composition', 'Composition', 'studyNotes'], ['learn.acoustics', 'Acoustics', 'T_PHYS'], ['learn.production', 'Production', 'pMix'], ['learn.performance', 'Performance', 'pPerform'], ['learn.docs', 'The manual', 'studyCode']] },
  { id: 'genres', name: 'Genres', icon: 'pBand', kids: [['genres.yours', 'Yours', 'pencil'], ...SHELVES.map(([n]) => ['genres.' + slug(n), n, GENRE_ICON[n] || 'pBand'])] },
].map(t => ({ ...t, kids: t.kids.map(([id, name, icon]) => ({ id, name, icon })) }));
const NODES = new Map(TREE.flatMap(t => [[t.id, { ...t, top: t.id }], ...t.kids.map(k => /** @type {[string, any]} */ ([k.id, { ...k, top: t.id, kids: [] }]))]));
const MORE = { id: 'more', name: 'More', icon: 'folder' };

const lists = o => new Map(Object.entries(o).flatMap(([node, ids]) => ids.split(' ').map(id => /** @type {[string, string]} */ ([id, node]))));
const STUDIO = lists({
  'studios.play': 'lab:solar lab:life lab:gravity lab:garden lab:subway lab:bandstand lab:stellate-85 lab:drone lab:controls lab:visuals lab:film lab:glitch lab:graphical studio:life-sequencer studio:gravity-arp studio:pendulum-clock studio:pocket-canvas studio:bandstand-live',
  'studios.beats': 'studio:acid studio:pulse studio:loss studio:perform-desk studio:dub-cartridge studio:synth-drop-lab',
  'studios.tunes': 'studio:harmony-lab studio:chord-compass studio:tonnetz-lattice lab:chord-harp',
  'studios.sound': 'lab:synthbook lab:west-distributor lab:model-d lab:buchla-100 studio:tool-oscillator-bank studio:tool-ring-modulator studio:tool-wobbulator studio:tool-octave-filters',
  'studios.tape': 'lab:racks lab:table lab:tape-table lab:tape-mountain lab:videotape lab:radiophonic studio:grain-keys studio:tool-tape-loop studio:tool-generation-loss studio:tool-grain-cloud studio:tool-wow-and-flutter',
  'studios.mix': 'studio:tool-echo-chamber studio:tool-plate',
  'studios.experiments': 'lab:stoats lab:fourth-hand lab:handwriting lab:fork lab:ant-farm lab:bad-translator lab:post-office lab:weather lab:aquarium lab:moth lab:third-copy lab:advance-notice',
});

// Explicit pedagogical curriculum order for all lessons across Composition, Acoustics, Production, and Performance
const LEARN_ORDER = {
  'learn.composition': [
    // Foundations & Notation
    'learn:first', 'learn:notation',
    'studio:writing-shape', 'studio:writing-fingers', 'studio:writing-numbers', 'studio:writing-names',
    'studio:writing-beats', 'studio:writing-skeleton', 'studio:writing-picture', 'studio:writing-chart',
    // Rhythm & Groove
    'course:drums',
    'studio:rhythm-pulse', 'studio:rhythm-swing', 'studio:rhythm-clave', 'studio:rhythm-bell',
    'studio:rhythm-three-two', 'studio:rhythm-tintal', 'studio:rhythm-aksak', 'studio:rhythm-usul',
    'studio:rhythm-iqa', 'studio:rhythm-colotomy', 'studio:rhythm-polymetre', 'studio:rhythm-late',
    // Melody & Text Setting
    'studio:melody',
    'studio:melody-up-and-down', 'studio:melody-rest', 'studio:melody-phrase', 'studio:melody-contour',
    'studio:melody-bhupali', 'studio:melody-desh', 'studio:melody-rast', 'studio:melody-jins',
    'studio:melody-gusheh', 'studio:melody-bend', 'studio:melody-ornaments', 'studio:melody-two-ways',
    'studio:words-stress', 'studio:words-melisma', 'studio:words-tone', 'studio:words-aruz',
    'studio:words-break', 'studio:words-overtone', 'studio:words-lining', 'studio:words-flow',
    // Harmony, Chords & Bass
    'learn:theory', 'learn:chords', 'learn:cof', 'course:harmony', 'course:bass',
    'studio:chords-home', 'studio:chords-three', 'studio:chords-minor', 'studio:chords-leading',
    'studio:chords-sevenths', 'studio:chords-twelve', 'studio:chords-two-five', 'studio:chords-borrowed',
    'studio:chords-one', 'studio:chords-sliding', 'studio:chords-bossa', 'studio:chords-spectrum',
    // Counterpoint & Polyphony
    'course:counterpoint',
    'studio:voices-drone', 'studio:voices-octaves', 'studio:voices-organum', 'studio:voices-against',
    'studio:voices-round', 'studio:voices-georgia', 'studio:voices-central-africa', 'studio:voices-kotekan',
    'studio:voices-sardinia', 'studio:voices-bulgaria', 'studio:voices-answer', 'studio:voices-close',
    // Form, Genre & Follow-Along Composition
    'learn:form',
    'studio:form-again', 'studio:form-verse', 'studio:form-rondo', 'studio:form-sonata',
    'studio:form-alap', 'studio:form-montuno', 'studio:form-wasla', 'studio:form-drop',
    'studio:genres', 'tut:rock', 'tut:minuet', 'tut:mirror', 'tut:return', 'tut:bigger',
    // Algorithmic & Chance Composition
    'studio:chance-even', 'studio:chance-bells', 'studio:chance-round', 'studio:chance-phase',
    'studio:chance-lengths', 'studio:chance-row', 'studio:chance-dice', 'studio:chance-walk',
    'studio:chance-cards', 'studio:chance-listener',
  ],
  'learn.acoustics': [
    // Sound & Psychoacoustics
    'studio:sound-partials', 'studio:sound-missing', 'studio:sound-beating', 'studio:sound-rough',
    'studio:sound-masking', 'studio:sound-near', 'studio:sound-streams', 'studio:sound-difference',
    'studio:sound-sides', 'studio:sound-glide',
    // Physical Modeling & Instrument Acoustics
    'studio:acoustics-strings', 'studio:acoustics-bowed', 'studio:acoustics-winds',
    'studio:acoustics-struck', 'studio:acoustics-formants',
    // Timbre, Synthesis & Orchestration
    'studio:colour-voice', 'studio:colour-range', 'studio:colour-blend', 'studio:colour-doubling',
    'studio:colour-buzz', 'studio:colour-ombak', 'studio:colour-layers', 'studio:colour-klang',
    'studio:oscillator-study', 'studio:build-instrument', 'studio:east-coast', 'studio:west-coast',
    'studio:west-200', 'studio:cabinet', 'studio:cubes',
    // Pitch & Tuning Systems
    'studio:pitch-string', 'studio:pitch-fifth', 'studio:pitch-five', 'studio:pitch-seven',
    'studio:pitch-twelve', 'studio:pitch-third', 'studio:pitch-comma', 'studio:pitch-wolf',
    'studio:pitch-equal', 'studio:pitch-gamelan', 'studio:pitch-sevens', 'studio:pitch-no-octave',
  ],
  'learn.production': [
    // Core Mixing & Mastering Curriculum
    'studio:mix', 'studio:prod-gain', 'studio:prod-eq', 'studio:prod-dynamics',
    'studio:prod-space', 'studio:prod-master',
    // Genre Synthesis, Sampling & Tape Craft
    'studio:acid-line', 'studio:drum-and-bass', 'studio:breaks-resample',
    'studio:tape', 'studio:tape-study', 'studio:splice-study', 'studio:grain-study',
    'tut:acid', 'tut:drop',
  ],
  'learn.performance': [
    // Listening & Ear Training
    'learn:ear', 'studio:genre-ears',
    // Sight-Reading & Keyboard Technique
    'learn:sight', 'learn:hanon', 'learn:notebook',
    // Expressive Playing
    'studio:piano-pedals', 'studio:sing-a-line', 'studio:horns',
    // Live Decks & Beatmatching
    'studio:dj',
  ],
};
const LEARN = new Map(), LEARN_RANK = new Map();
for (const [node, ids] of Object.entries(LEARN_ORDER)) ids.forEach((id, i) => { LEARN.set(id, node); LEARN_RANK.set(id, i); });
const PICTURE = lists({
  'pictures.patterns': 'brickwork chart diamonds lava marble munching-squares petals plasma pulse rings solid spiral sundown surf tunnel',
  'pictures.titles': 'key-shadow marquee monitor-wall shoulder title-card title',
  'pictures.wipes': 'wipe-cascade wipe-chevron wipe-ribbons flip kaleidoscope mirror',
});
const GALLERY = { '1980s Loops': 'pictures.loops', 'Optical Toys': 'pictures.toys', '1980s Broadcast': 'pictures.titles' };
// a score by what plays it
const SCORES = [['For voices', 'RENAISSANCE SONG|CHOIR|HYMN|SONG|JAPANESE TRADITIONAL', 'singer'], ['For keyboard', 'HARPSICHORD|PIANO CLASSICAL|PIANO ROMANTIC|IMPRESSIONIST|RAGTIME|CHARACTER PIECE', 'T_PIANO'], ['For organ', 'ORGAN', 'T_ADD'],
  ['For strings', 'STRING QUARTET|CHAMBER', 'T_PHYS'], ['For lute and guitar', 'LUTE AND GUITAR', 'T_GUITAR'], ['Dances, marches and brass', 'RENAISSANCE DANCE|BAROQUE DANCE|ROMANTIC DANCE|FIDDLE DANCE|MARCH|BRASS', 'T_BRASS']]
  .flatMap(([head, list, icon]) => list.split('|').map(f => ({ f, head, icon })));
const SCORE = new Map(SCORES.map(x => [x.f, x]));
const TRADITION = new Map(SHELVES.flatMap(([name, list]) => list.split(',').map(t => /** @type {[string, string]} */ ([t, name]))));

/** the one place a thing has: { node, head } (head: a heading inside that place). node 'more': nobody has given it one */
function place(it) {
  const at = (node, head = '') => ({ node, head });
  switch (it.kind) {
    case 'song': return at((it.raw && it.raw.kind) === 'band' ? 'songs.band' : 'songs.demo');
    case 'repertoire': { const s = SCORE.get(String((it.raw && it.raw.family) || '').toUpperCase()); return s ? at('songs.scores', s.head) : at('more'); }
    case 'custom_genre': return at('genres.yours');
    case 'genre': { const n = TRADITION.get(String((it.raw && it.raw.tradition) || '').toUpperCase()); return at(n ? 'genres.' + slug(n) : 'more'); }
    case 'eurorack': return at('racks.play');
    case 'rack': return at(/^(sb-|model-d)/.test(it.id) ? 'racks.sketches' : /^(hundred|fieldcase|field-case|orrery|quintet|silverfish|walnut)/.test(it.id) ? 'racks.' + /^[a-z]+/.exec(it.id.replace('-', ''))[0].replace(/^(hundred|fieldcase|orrery|quintet|silverfish|walnut).*/, '$1') : /^cabinet-/.test(it.id) ? 'racks.cabinet' : /^matrix-/.test(it.id) ? 'racks.matrix' : /^eurorack/.test(it.id) ? 'racks.eurorack' : /^(west-|east-)/.test(it.id) ? 'racks.coast' : /^(acid|dnb|east$|west$)/.test(it.id) ? 'racks.play' : 'more');
    case 'micro': { const n = 'effects.' + (it.folder || (it.id === 'vinyl' ? 'drive' : '')); return at(NODES.has(n) ? n : 'more'); }
    case 'aging': case 'sample_cd': return at('effects.aging', it.kind === 'aging' ? 'Make it old' : 'Sample discs');
    case 'picture': return at(GALLERY[it.gallery] || PICTURE.get(it.id) || 'more');
    case 'course': case 'learn_studio': case 'ear': case 'cof': return at(LEARN.get(it.uid) || 'learn.composition');
    case 'tutorial': return at(LEARN.get(it.uid) || 'learn.composition');
    case 'doc': return at('learn.docs', it.group || '');
    default: return at(LEARN.get(it.uid) || STUDIO.get(it.uid) || (/\/studios\/theory-acoustics/.test(it.path || '') ? 'learn.acoustics' : /\/studios\/theory-production/.test(it.path || '') ? 'learn.production' : /\/studios\/theory-/.test(it.path || '') ? 'learn.composition' : 'more'));
  }
}

// ================================================================== its icon, its name, its picture
const ICON = { 'song:acid-jam': 'studioAcid', 'song:acid-line': 'studioAcid', 'song:trance-gate': 'fx:TRANCE GATE', 'song:choir': 'singer', 'song:hymn': 'singer', 'song:euclid': 'mg:EUCLID', 'song:necklaces': 'mg:EUCLID', 'song:fifty-hertz': 'pVid',
  'song:channel-88': 'pVid', 'song:karaoke-mall': 'singer', 'song:fugue': 'studioFux', 'song:fugue-stellate': 'studioFux', 'song:quarterly-results': 'eqBands', 'song:general-midi': 'ex:midi', 'song:init': 'newdoc',
  'lab:tape-mountain': 'fx:TAPE ECHO', 'lab:table': 'fx:SPACE', 'lab:post-office': 'fx:POST OFFICE',
  'lab:ant-farm': 'noteRepeat', 'lab:stoats': 'stoat', 'lab:handwriting': 'pencil', 'lab:fork': 'fork',
  'lab:weather': 'fx:CLOUD', 'lab:aquarium': 'fx:TANK', 'lab:moth': 'fx:FILTER',
  'lab:bad-translator': 'singer', 'lab:third-copy': 'noteCopy', 'lab:advance-notice': 'fx:REVERSE',
  'lab:controls': 'grid16',
  'lab:drone': 'studioOsc', 'lab:fourth-hand': 'gear', 'lab:visuals': 'vidWaves', 'lab:solar': 'vidGlobe', 'lab:life': 'grid16', 'lab:gravity': 'rx:BOUNCE', 'lab:garden': 'vidFlower', 'lab:subway': 'mixRoute', 'lab:bandstand': 'pBand', 'lab:racks': 'studioTape',
  'learn:chords': 'chord', 'learn:form': 'pSong', 'course:harmony': 'mg:HARMONY', 'course:bass': 'mMONO', 'course:drums': 'mDRUMS', 'course:counterpoint': 'studioFux', 'tut:acid': 'studioAcid', 'tut:rock': 'mDRUMS', 'tut:minuet': 'piano', 'tut:mirror': 'flip', 'tut:return': 'loop',
  'aging:tape': 'studioTape', 'aging:film': 'filmFront', 'aging:disc': 'fx:VINYL', 'aging:digital': 'fx:CRUSHER', 'aging:machines': 'studioLoss', 'aging:motion': 'fx:AUTOPAN', 'aging:room': 'fx:ROOM', 'studio:acoustics-strings': 'T_GUITAR', 'studio:acoustics-bowed': 'T_PHYS', 'studio:acoustics-winds': 'T_BRASS', 'studio:acoustics-struck': 'T_PIANO', 'studio:acoustics-formants': 'singer', 'studio:prod-gain': 'pMix', 'studio:prod-eq': 'eqBands', 'studio:prod-dynamics': 'fx:COMPRESSOR', 'studio:prod-space': 'fx:HALL', 'studio:prod-master': 'smartmix' };
const DOC_ICON = { 'Start here': 'play', Pieces: 'pSong', Writing: 'pencil', Sounds: 'pSound', 'Arranging and mixing': 'pMix', Pictures: 'pVid', Scripting: 'studyCode', 'The Studio': 'gear', 'Follow along': 'hand' };
const KIND_ICON = { song: 'pSong', repertoire: 'studyNotes', custom_genre: 'pencil', genre: 'pBand', eurorack: 'T_OSC', rack: 'T_OSC', micro: 'fx:USER', aging: 'fx:TAPE', sample_cd: 'pSample', picture: 'pVid', course: 'mCOURSE',
  learn_studio: 'mCOURSE', ear: 'speaker', cof: 'pTable', tutorial: 'hand', doc: 'studyCode', lab: 'studioOsc', studio: 'studioOsc' };
/** the drawn icon of a thing: its own, its group's, or its kind's */
function icon(it) {
  if (it.icon && it.icon !== 'link') return it.icon;
  if (ICON[it.uid]) return ICON[it.uid];
  if (it.kind === 'song') return NODES.get(place(it).node).icon;
  if (it.kind === 'repertoire') { const s = SCORE.get(String((it.raw && it.raw.family) || '').toUpperCase()); if (s) return s.icon; }
  if (it.kind === 'genre') { const n = NODES.get(place(it).node); if (n) return n.icon; }
  if (it.kind === 'doc') return DOC_ICON[it.group] || KIND_ICON.doc;
  return KIND_ICON[it.kind] || '';
}

/** the kinds that are rooms: each has a photograph */
const ROOMS = new Set(['eurorack', 'lab', 'studio', 'learn_studio', 'ear', 'cof', 'course']), pictured = it => ROOMS.has(it.kind);
/** the file of a room's small picture: ui/kit/shelf/NAME.webp (tools/shelf_thumbs.mjs makes them) */
const thumb = it => it.kind + '-' + it.id;

// names come in capitals; they read better without
const NAMED = { 'sys:eurorack': 'Stellate Rack', 'learn:chords': 'Chords', 'learn:form': 'Song form', 'learn:ear': 'Ear training', 'learn:cof': 'Circle of fifths',
  'course:counterpoint': 'Counterpoint', 'song:init': 'Empty song', 'lab:racks': 'Make it old', 'rack:dnb-rig': 'DnB rig' };
const KEEP = new Set('DJ TV UK SA US NY LA FM VHS OTA WDF ZDF MIDI R&B EDM IDM EBM II III IV SPL MC 2X MPB NYC CCM AOR HI-NRG'.split(' ')), SMALL = new Set('a an and at by de del di do du en for in la le of on or the to y e'.split(' '));
function nice(s) {
  s = String(s || ''); if (/[a-z]/.test(s)) return s;
  return s.split(' ').map((w, i) => (KEEP.has(w) ? w : i && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w.toLowerCase().replace(/(^|[-/(.+])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()))).join(' ');
}
const title = it => NAMED[it.uid] || nice(it.name || it.title || it.id);
/** the few words beside it in the list: only what tells two apart */
function detail(it) {
  const r = it.raw || {};
  if (it.kind === 'song') return [r.bpm ? r.bpm + ' BPM' : '', r.length].filter(Boolean).join(', ');
  if (it.kind === 'repertoire') return [r.composer, r.year].filter(Boolean).join(', ');
  if (it.kind === 'genre' || it.kind === 'custom_genre') return Math.round(r.bpm || 120) + ' BPM' + (r.year ? ', ' + (r.year < 0 ? -r.year + ' BC' : r.year) : '');
  if (it.kind === 'doc') return it.cells ? it.cells + (it.cells === 1 ? ' cell' : ' cells') : '';
  return '';
}

// ================================================================== the list
/** a room listed under two kinds is shown once: the lessons are in Learn, the rack in Racks */
const TWIN = new Set(['studio:chords', 'studio:form', 'studio:fux', 'studio:ear']);
let shelf = [], from = null; /** @type {Map<string, any>} */ let byUid = new Map();
function take(catalog) {
  const all = catalog.all; const key = all.length + '|' + (all[0] && all[0].uid) + '|' + all.reduce((n, x) => n + (x.kind === 'custom_genre' ? x.title.length : 0), 0) + '|' + !!(all.find(x => x.kind === 'genre') || { raw: {} }).raw.tradition;
  if (from === key) return false;
  from = key; byUid = new Map(); const order = new Map([...NODES.keys(), 'more'].map((k, i) => [k, i])), rank = new Map(SCORES.map((s, i) => [s.head, i]));
  for (const it of all) {
    if (TWIN.has(it.uid) || byUid.has(it.uid)) continue;
    const at = place(it);
    byUid.set(it.uid, Object.assign({}, it, { at, top: at.node === 'more' ? 'all' : NODES.get(at.node).top, label: title(it), note: detail(it), n: byUid.size,
      hay: [title(it), it.id, it.sub, it.about, it.group, (NODES.get(at.node) || MORE).name, it.raw && it.raw.composer, it.raw && it.raw.tradition, it.raw && it.raw.place].join(' ').toLowerCase() }));
  }
  shelf = [...byUid.values()].sort((a, b) => order.get(a.at.node) - order.get(b.at.node) || (rank.get(a.at.head) || 0) - (rank.get(b.at.head) || 0) || (LEARN_RANK.has(a.uid) && LEARN_RANK.has(b.uid) ? LEARN_RANK.get(a.uid) - LEARN_RANK.get(b.uid) : 0) || a.n - b.n);
  return true;
}
root.S88Shelf = { TREE, LEARN_ORDER, has: id => NODES.has(id), place, icon, pictured, thumb, title, nice, detail, twin: uid => TWIN.has(uid), take, items: () => shelf };
if (typeof module !== 'undefined') module.exports = root.S88Shelf;
})(typeof window !== 'undefined' ? window : globalThis);
