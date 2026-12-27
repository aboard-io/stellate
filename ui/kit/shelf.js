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
    ['studios.tape', 'Tape, grain and echo', 'studioTape'], ['studios.table', 'The Table, in 3D', 'fx:SPACE'], ['studios.experiments', 'Experiments', 'studioFlask']] },
  { id: 'racks', name: 'Racks', icon: 'T_OSC', kids: [['racks.whole', 'Whole instruments', 'piano'], ['racks.play', 'To start with', 'studioAcid'], ['racks.cabinet', 'Cabinets', 'studioCabinet'], ['racks.matrix', 'Matrix Cabinet', 'grid16'], ['racks.eurorack', 'Eurorack', 'mixRoute'], ['racks.coast', 'East and west', 'studioWest'],
    ['racks.hundred', 'Hundred', 'studioWest200'], ['racks.fieldcase', 'Field Case', 'studioCabinet'], ['racks.orrery', 'Orrery', 'vidGlobe'], ['racks.quintet', 'Quintet', 'grid16'], ['racks.chandelier', 'Chandelier', 'grid16'], ['racks.promenade', 'Promenade', 'grid16'], ['racks.turnstile', 'Turnstile', 'grid16'], ['racks.vespers', 'Vespers', 'grid16'], ['racks.silverfish', 'Silverfish', 'mixRoute'], ['racks.walnut', 'Walnut', 'studioCabinet'], ['racks.sextant', 'Sextant', 'piano'], ['racks.wavecube', 'Wave cubes', 'cube16'],
    ['racks.snapper', 'Snapper', 'studioAcid'], ['racks.basement', 'Basement', 'studioCabinet'], ['racks.cricket', 'Cricket', 'mixRoute'], ['racks.tandem', 'Tandem', 'grid16'], ['racks.taproot', 'Taproot', 'studioPulse'], ['racks.triphammer', 'Triphammer', 'studioPulse'], ['racks.bellwether', 'Bellwether', 'studioWest200'], ['racks.roundelay', 'Roundelay', 'studioWest200'], ['racks.brigade', 'Brigade', 'studioWest200'], ['racks.spindrift', 'Spindrift', 'studioWest200']] },
  { id: 'effects', name: 'Effects', icon: 'fx:USER', kids: [['effects.delay', 'Echo', 'fx:ECHO'], ['effects.space', 'Room and width', 'fx:HALL'], ['effects.modulation', 'Modulation', 'fx:ENSEMBLE'], ['effects.filter', 'Filter', 'fx:FILTER'],
    ['effects.drive', 'Distortion', 'fx:DRIVE'], ['effects.dynamics', 'Dynamics', 'fx:COMPRESSOR'], ['effects.spectral', 'Vocoder', 'fx:VOCODER'], ['effects.string', 'Strings', 'oPLUCK'], ['effects.aging', 'Aging', 'fx:TAPE']] },
  { id: 'pictures', name: 'Pictures', icon: 'pVid', kids: [['pictures.loops', 'Loops', 'loop'], ['pictures.toys', 'Optical toys', 'vidSpiral'], ['pictures.patterns', 'Patterns', 'vidWaves'], ['pictures.titles', 'Titles and television', 'shText'],
    ['pictures.wipes', 'Wipes and mirrors', 'flip']] },
  // (by what one wants to learn. The fourth word is the folder a list stands in: Music theory has one for each subject)
  { id: 'learn', name: 'Learn', icon: 'mCOURSE', kids: [['learn.start', 'Start here', 'hand'], ['learn.keys', 'Read and play', 'piano'],
    ['learn.rhythm', 'Rhythm', 'metro', 'Music theory'], ['learn.pitch', 'Pitch', 'pTable', 'Music theory'], ['learn.melody', 'Melody', 'studioMelody', 'Music theory'], ['learn.harmony', 'Harmony', 'chord', 'Music theory'],
    ['learn.voices', 'Voices together', 'singer', 'Music theory'], ['learn.form', 'Form', 'pSong', 'Music theory'], ['learn.colour', 'Colour', 'T_BRASS', 'Music theory'], ['learn.words', 'Words', 'shText', 'Music theory'],
    ['learn.chance', 'Chance', 'dice', 'Music theory'], ['learn.writing', 'Writing it down', 'studyNotes', 'Music theory'],
    ['learn.styles', 'Make a style', 'pBand'], ['learn.sounds', 'How sounds work', 'studioOsc'], ['learn.mix', 'Mixing, decks and tape', 'pMix'], ['learn.docs', 'The manual', 'studyCode']] },
  { id: 'genres', name: 'Genres', icon: 'pBand', kids: [['genres.yours', 'Yours', 'pencil'], ...SHELVES.map(([n]) => ['genres.' + slug(n), n, GENRE_ICON[n] || 'pBand'])] },
].map(t => ({ ...t, kids: t.kids.map(([id, name, icon, within = '']) => ({ id, name, icon, within })) }));
const NODES = new Map(TREE.flatMap(t => [[t.id, { ...t, top: t.id }], ...t.kids.map(k => /** @type {[string, any]} */ ([k.id, { ...k, top: t.id, kids: [] }]))]));
const MORE = { id: 'more', name: 'More', icon: 'folder' };

const lists = o => new Map(Object.entries(o).flatMap(([node, ids]) => ids.split(' ').map(id => /** @type {[string, string]} */ ([id, node]))));
const STUDIO = lists({
  'studios.play': 'lab:motion lab:life lab:subway lab:stellate-85 lab:drone lab:controls lab:visuals',
  'studios.beats': 'studio:acid studio:pulse studio:loss studio:perform-desk studio:dub-cartridge studio:synth-drop-lab',
  'studios.tunes': 'studio:chord-compass studio:harmony-lab studio:tonnetz-lattice lab:chord-harp',
  'studios.tape': 'lab:tape-table lab:videotape lab:radiophonic lab:racks studio:grain-keys studio:tool-tape-loop studio:tool-wow-and-flutter studio:tool-generation-loss studio:tool-grain-cloud studio:tool-echo-chamber studio:tool-plate',
  'studios.table': 'lab:table',
  'studios.experiments': 'lab:stoats lab:frogs lab:tide lab:purl lab:proof lab:fourth-hand lab:handwriting lab:weather lab:third-copy lab:advance-notice',
});
// What teaches, from easy to hard. A star is where the lessons of ui/spl/studios/theory-SUBJECT stand, each by its own @order.
const LESSONS = {
  'learn.start': 'learn:first tut:rock tut:minuet tut:acid tut:return tut:drop tut:bigger tut:mirror',
  'learn.keys': 'learn:notation learn:sight learn:notebook learn:hanon studio:piano-pedals',
  'learn.rhythm': '* course:drums course:bass',
  'learn.pitch': 'learn:ear *',
  'learn.melody': '* studio:sing-a-line studio:melody',
  'learn.harmony': 'learn:theory learn:chords learn:cof * course:harmony',
  'learn.voices': '* course:counterpoint',
  'learn.form': 'learn:form *',
  'learn.colour': '* studio:horns',
  'learn.words': '*', 'learn.chance': '*', 'learn.writing': '*',
  'learn.styles': 'studio:genres studio:acid-line studio:breaks-resample studio:drum-and-bass studio:genre-ears',
  'learn.sounds': '* lab:synthbook',
  'learn.mix': 'studio:mix studio:dj studio:tape studio:tape-study studio:splice-study studio:grain-study',
};
for (const [id, node] of lists(LESSONS)) if (id !== '*') STUDIO.set(id, node);
const LIST = Object.fromEntries(Object.entries(LESSONS).map(([node, ids]) => [node, ids.split(' ')]));
/** which of the lists a lesson in a folder is of: chords and voices are two subjects of one folder */
const lesson = it => { const m = /\/studios\/theory-([a-z]+)\//.exec(it.path || ''); return m && 'learn.' + (/^voices-/.test(it.id) ? 'voices' : m[1] === 'sound' ? 'sounds' : m[1]); };
/** where it stands in its list in Learn; elsewhere 0, as it came */
const rank = it => { const l = LIST[place(it).node]; return l ? (i => i < 0 ? l.indexOf('*') : i)(l.indexOf(it.uid)) : 0; };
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

/** the racks that are one instrument each, with its own face (os/core/rack-whole.js) */
const WHOLE = /^(sb-.+|field-case|model-d|quintet|chandelier|promenade|turnstile|vespers|orrery|silverfish|wave-cube|bellwether|roundelay|brigade|spindrift|drone-lab|fourth-hand|sextant|stellate-85|west-distributor|boom|club|snapper|basement|cricket|tandem|taproot|triphammer|mayfly|sideboard|jacquard|glass|cascade)$/;

/** the one place a thing has: { node, head } (head: a heading inside that place). node 'more': nobody has given it one */
function place(it) {
  const at = (node, head = '') => ({ node, head });
  switch (it.kind) {
    case 'song': return at((it.raw && it.raw.kind) === 'band' ? 'songs.band' : 'songs.demo');
    case 'repertoire': { const s = SCORE.get(String((it.raw && it.raw.family) || '').toUpperCase()); return s ? at('songs.scores', s.head) : at('more'); }
    case 'custom_genre': return at('genres.yours');
    case 'genre': { const n = TRADITION.get(String((it.raw && it.raw.tradition) || '').toUpperCase()); return at(n ? 'genres.' + slug(n) : 'more'); }
    case 'eurorack': return at('racks.play');
    case 'rack': return at(WHOLE.test(it.id) ? 'racks.whole' : /^(hundred|fieldcase|field-case|orrery|quintet|chandelier|promenade|turnstile|vespers|silverfish|walnut)/.test(it.id) ? 'racks.' + /^[a-z]+/.exec(it.id.replace('-', ''))[0].replace(/^(hundred|fieldcase|orrery|quintet|chandelier|promenade|turnstile|vespers|silverfish|walnut).*/, '$1') : /^(snapper|basement|cricket|tandem|taproot|triphammer)-/.test(it.id) ? 'racks.' + it.id.split('-')[0] : /^sextant-/.test(it.id) ? 'racks.sextant' : /^wave-cube-/.test(it.id) ? 'racks.wavecube' : /^(bellwether|roundelay|brigade|spindrift)-/.test(it.id) ? 'racks.' + it.id.split('-')[0] : /^cabinet-/.test(it.id) ? 'racks.cabinet' : /^matrix-/.test(it.id) ? 'racks.matrix' : /^eurorack/.test(it.id) ? 'racks.eurorack' : /^(west-|east-)/.test(it.id) ? 'racks.coast' : /^(acid|dnb|east$|west$)/.test(it.id) ? 'racks.play' : 'more');
    case 'micro': { const n = 'effects.' + (it.folder || (it.id === 'vinyl' ? 'drive' : '')); return at(NODES.has(n) ? n : 'more'); }
    case 'aging': case 'sample_cd': return at('effects.aging', it.kind === 'aging' ? 'Make it old' : 'Sample discs');
    case 'picture': return at(GALLERY[it.gallery] || PICTURE.get(it.id) || 'more');
    case 'course': case 'learn_studio': case 'ear': case 'cof': case 'tutorial': return at(STUDIO.get(it.uid) || 'more');
    case 'doc': return at('learn.docs', it.group || '');
    case 'sound_page': return at('learn.sounds', it.section); // (a page of the Synth Book: ui/spl/sounds)
    default: { const n = STUDIO.get(it.uid) || lesson(it); return at(NODES.has(n) ? n : 'more'); } // (a lesson filed by its subject)
  }
}

// ================================================================== its icon, its name, its picture
const ICON = { 'song:acid-jam': 'studioAcid', 'song:acid-line': 'studioAcid', 'song:trance-gate': 'fx:TRANCE GATE', 'song:choir': 'singer', 'song:hymn': 'singer', 'song:euclid': 'mg:EUCLID', 'song:necklaces': 'mg:EUCLID', 'song:fifty-hertz': 'pVid',
  'song:channel-88': 'pVid', 'song:karaoke-mall': 'singer', 'song:fugue': 'studioFux', 'song:fugue-stellate': 'studioFux', 'song:quarterly-results': 'eqBands', 'song:general-midi': 'ex:midi', 'song:init': 'newdoc',
  'lab:table': 'fx:SPACE',
  'lab:frogs': 'rx:BOUNCE', 'lab:tide': 'fx:TANK', 'lab:purl': 'grid16', 'lab:proof': 'studioFux',
  'lab:stoats': 'stoat', 'lab:handwriting': 'pencil',
  'lab:weather': 'fx:CLOUD',
  'lab:third-copy': 'noteCopy', 'lab:advance-notice': 'fx:REVERSE',
  'lab:controls': 'grid16',
  'lab:drone': 'studioOsc', 'lab:fourth-hand': 'gear', 'lab:visuals': 'vidWaves', 'lab:motion': 'rx:BOUNCE', 'lab:life': 'grid16', 'lab:subway': 'mixRoute', 'lab:racks': 'studioTape',
  'learn:chords': 'chord', 'learn:form': 'pSong', 'course:harmony': 'mg:HARMONY', 'course:bass': 'mMONO', 'course:drums': 'mDRUMS', 'course:counterpoint': 'studioFux', 'tut:acid': 'studioAcid', 'tut:rock': 'mDRUMS', 'tut:minuet': 'piano', 'tut:mirror': 'flip', 'tut:return': 'loop',
  'aging:tape': 'studioTape', 'aging:film': 'filmFront', 'aging:disc': 'fx:VINYL', 'aging:digital': 'fx:CRUSHER', 'aging:machines': 'studioLoss', 'aging:motion': 'fx:AUTOPAN', 'aging:room': 'fx:ROOM' };
const DOC_ICON = { 'Start here': 'play', Pieces: 'pSong', Writing: 'pencil', Sounds: 'pSound', 'Arranging and mixing': 'pMix', Pictures: 'pVid', Scripting: 'studyCode', 'The Studio': 'gear', 'Follow along': 'hand' };
const KIND_ICON = { song: 'pSong', repertoire: 'studyNotes', custom_genre: 'pencil', genre: 'pBand', eurorack: 'T_OSC', rack: 'T_OSC', micro: 'fx:USER', aging: 'fx:TAPE', sample_cd: 'pSample', picture: 'pVid', course: 'mCOURSE',
  learn_studio: 'mCOURSE', ear: 'speaker', cof: 'pTable', tutorial: 'hand', doc: 'studyCode', lab: 'studioOsc', studio: 'studioOsc' };
const SECTION_ICON = { struck: 'T_STRUCK', plucked: 'T_PLUCK', bowed: 'T_PHYS', blown: 'T_BRASS', reeds: 'T_WIND', skins: 'drumSnare', voices: 'singer', analogue: 'T_OSC', digital: 'cube16', grains: 'studioGrains', filters: 'fx:FILTER',
  distortion: 'fx:FUZZ', echo: 'fx:TAPE ECHO', rooms: 'fx:HALL', modulation: 'fx:PHASER', pitch: 'fx:RING MOD', dynamics: 'fx:COMPRESSOR' }; // (the sections of the Synth Book)
/** the drawn icon of a thing: its own, its group's, or its kind's */
function icon(it) {
  if (it.icon && it.icon !== 'link') return it.icon;
  if (ICON[it.uid]) return ICON[it.uid];
  if (it.kind === 'song') return NODES.get(place(it).node).icon;
  if (it.kind === 'repertoire') { const s = SCORE.get(String((it.raw && it.raw.family) || '').toUpperCase()); if (s) return s.icon; }
  if (it.kind === 'genre') { const n = NODES.get(place(it).node); if (n) return n.icon; }
  if (it.kind === 'sound_page') return SECTION_ICON[it.sectionId] || 'studioOsc';
  if (it.kind === 'doc') return DOC_ICON[it.group] || KIND_ICON.doc;
  return KIND_ICON[it.kind] || '';
}

/** the kinds that are rooms: each has a photograph, and so has a whole instrument, and the rack that others are presets of */
const HEAD = /^(acid-box|acid-pair|dnb-rig|east|west|cabinet-\d+|east-coast|west-(200|208|cabinet|coast|suitcase)|eurorack|matrix-cabinet|hundred|walnut)$/;
const ROOMS = new Set(['eurorack', 'lab', 'studio', 'learn_studio', 'ear', 'cof', 'course']), pictured = it => ROOMS.has(it.kind) || it.kind === 'rack' && (WHOLE.test(it.id) || HEAD.test(it.id));
/** the file of a room's small picture: ui/kit/shelf/NAME.webp (tools/shelf_thumbs.mjs makes them) */
const thumb = it => it.kind + '-' + it.id;

// names come in capitals; they read better without
const NAMED = { 'sys:eurorack': 'Stellate Rack', 'learn:chords': 'Chords', 'learn:form': 'Song form', 'learn:ear': 'Ear training', 'learn:cof': 'Circle of fifths',
  'course:counterpoint': 'Counterpoint', 'song:init': 'Empty song', 'lab:racks': 'Make it old', 'rack:dnb-rig': 'DnB rig' };
const KEEP = new Set('DJ TV UK SA US NY LA FM VHS OTA WDF ZDF MIDI R&B EDM IDM EBM II III IV SPL MC 2X MPB NYC CCM AOR HI-NRG FM'.split(' ')), SMALL = new Set('a an and at by de del di do du en for in la le of on or the to y e'.split(' '));
function nice(s) {
  s = String(s || ''); if (/[a-z]/.test(s)) return s;
  return s.split(' ').map((w, i) => (KEEP.has(w) ? w : i && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w.toLowerCase().replace(/(^|[-/(.+])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()))).join(' ');
}
const title = it => NAMED[it.uid] || nice(it.name || it.title || it.id);
/** the few words beside it in the list: only what tells two apart */
function detail(it) {
  const r = it.raw || {};
  if (it.kind === 'sound_page') return it.section;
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
  from = key; byUid = new Map(); const order = new Map([...NODES.keys(), 'more'].map((k, i) => [k, i])), score = new Map(SCORES.map((s, i) => [s.head, i]));
  for (const it of all) {
    if (TWIN.has(it.uid) || byUid.has(it.uid)) continue;
    const at = place(it);
    byUid.set(it.uid, Object.assign({}, it, { at, top: at.node === 'more' ? 'all' : NODES.get(at.node).top, label: title(it), note: detail(it), n: byUid.size,
      hay: [title(it), it.id, /^wave-cube(?:-|$)/.test(it.id) ? 'wavetable' : '', it.sub, it.about, it.group, (NODES.get(at.node) || MORE).name, it.raw && it.raw.composer, it.raw && it.raw.tradition, it.raw && it.raw.place].join(' ').toLowerCase() }));
  }
  shelf = [...byUid.values()].sort((a, b) => order.get(a.at.node) - order.get(b.at.node) || (score.get(a.at.head) || 0) - (score.get(b.at.head) || 0) || rank(a) - rank(b) || a.n - b.n);
  return true;
}
root.S88Shelf = { TREE, has: id => NODES.has(id), place, rank, icon, pictured, thumb, title, nice, detail, twin: uid => TWIN.has(uid), take, items: () => shelf };
if (typeof module !== 'undefined') module.exports = root.S88Shelf;
})(typeof window !== 'undefined' ? window : globalThis);
