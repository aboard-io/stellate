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
  { id: 'songs', name: 'Songs', icon: 'pSong', kids: [['songs.demo', 'Demo songs', 'pSong'], ['songs.band', 'Bands', 'pBand'], ['songs.beginner', 'Beginner', 'studyNotes'], ['songs.scores', 'Scores', 'studyNotes']] },
  { id: 'studios', name: 'Studios', icon: 'studioOsc', kids: [['studios.play', 'Things to play with', 'vidGlobe'], ['studios.beats', 'Beats and lines', 'studioPulse'], ['studios.tunes', 'Melody and harmony', 'studioMelody'],
    ['studios.theory', 'Music theory lessons', 'mCOURSE'], ['studios.sound', 'Building sounds', 'studioWest200'], ['studios.tape', 'Tape and grain', 'studioTape'], ['studios.table', 'The Table, in 3D', 'fx:SPACE'], ['studios.mix', 'Mixing and parts', 'pMix'], ['studios.experiments', 'Experiments', 'studioFlask']] },
  { id: 'racks', name: 'Racks', icon: 'T_OSC', kids: [['racks.whole', 'Whole instruments', 'piano'], ['racks.play', 'To start with', 'studioAcid'], ['racks.cabinet', 'Cabinets', 'studioCabinet'], ['racks.matrix', 'Matrix Cabinet', 'grid16'], ['racks.eurorack', 'Eurorack', 'mixRoute'], ['racks.coast', 'East and west', 'studioWest'],
    ['racks.hundred', 'Hundred', 'studioWest200'], ['racks.fieldcase', 'Field Case', 'studioCabinet'], ['racks.orrery', 'Orrery', 'vidGlobe'], ['racks.quintet', 'Quintet', 'grid16'], ['racks.chandelier', 'Chandelier', 'grid16'], ['racks.promenade', 'Promenade', 'grid16'], ['racks.turnstile', 'Turnstile', 'grid16'], ['racks.vespers', 'Vespers', 'grid16'], ['racks.silverfish', 'Silverfish', 'mixRoute'], ['racks.walnut', 'Walnut', 'studioCabinet'], ['racks.wavecube', 'Wave cubes', 'cube16'],
    ['racks.snapper', 'Snapper', 'studioAcid'], ['racks.basement', 'Basement', 'studioCabinet'], ['racks.cricket', 'Cricket', 'mixRoute'], ['racks.tandem', 'Tandem', 'grid16'], ['racks.taproot', 'Taproot', 'studioPulse'], ['racks.triphammer', 'Triphammer', 'studioPulse'], ['racks.bellwether', 'Bellwether', 'studioWest200'], ['racks.roundelay', 'Roundelay', 'studioWest200'], ['racks.brigade', 'Brigade', 'studioWest200'], ['racks.spindrift', 'Spindrift', 'studioWest200']] },
  { id: 'effects', name: 'Effects', icon: 'fx:USER', kids: [['effects.delay', 'Echo', 'fx:ECHO'], ['effects.space', 'Room and width', 'fx:HALL'], ['effects.modulation', 'Modulation', 'fx:ENSEMBLE'], ['effects.filter', 'Filter', 'fx:FILTER'],
    ['effects.drive', 'Distortion', 'fx:DRIVE'], ['effects.dynamics', 'Dynamics', 'fx:COMPRESSOR'], ['effects.spectral', 'Vocoder', 'fx:VOCODER'], ['effects.string', 'Strings', 'oPLUCK'], ['effects.aging', 'Aging', 'fx:TAPE']] },
  { id: 'pictures', name: 'Pictures', icon: 'pVid', kids: [['pictures.loops', 'Loops', 'loop'], ['pictures.toys', 'Optical toys', 'vidSpiral'], ['pictures.patterns', 'Patterns', 'vidWaves'], ['pictures.titles', 'Titles and television', 'shText'],
    ['pictures.wipes', 'Wipes and mirrors', 'flip']] },
  { id: 'learn', name: 'Learn', icon: 'mCOURSE', kids: [['learn.lessons', 'Lessons', 'mCOURSE'], ['learn.follow', 'Follow along', 'hand'], ['learn.docs', 'The manual', 'studyCode']] },
  { id: 'genres', name: 'Genres', icon: 'pBand', kids: [['genres.yours', 'Yours', 'pencil'], ...SHELVES.map(([n]) => ['genres.' + slug(n), n, GENRE_ICON[n] || 'pBand'])] },
].map(t => ({ ...t, kids: t.kids.map(([id, name, icon]) => ({ id, name, icon })) }));
const NODES = new Map(TREE.flatMap(t => [[t.id, { ...t, top: t.id }], ...t.kids.map(k => /** @type {[string, any]} */ ([k.id, { ...k, top: t.id, kids: [] }]))]));
const MORE = { id: 'more', name: 'More', icon: 'folder' };

const lists = o => new Map(Object.entries(o).flatMap(([node, ids]) => ids.split(' ').map(id => /** @type {[string, string]} */ ([id, node]))));
const STUDIO = lists({
  'studios.play': 'lab:solar lab:life lab:gravity lab:garden lab:subway lab:bandstand lab:stellate-85 lab:drone lab:controls lab:visuals lab:film lab:glitch lab:graphical studio:life-sequencer studio:gravity-arp studio:pendulum-clock studio:pocket-canvas studio:bandstand-live',
  'studios.beats': 'studio:acid studio:acid-line studio:pulse studio:loss studio:drum-and-bass studio:breaks-resample studio:dj studio:perform-desk studio:dub-cartridge studio:synth-drop-lab',
  'studios.tunes': 'studio:melody studio:harmony-lab studio:chord-compass studio:tonnetz-lattice studio:genres studio:genre-ears studio:sing-a-line studio:piano-pedals studio:horns lab:chord-harp',
  'studios.sound': 'lab:synthbook studio:build-instrument studio:cabinet studio:east-coast studio:west-200 studio:west-coast lab:west-distributor lab:model-d lab:buchla-100 studio:cubes studio:tool-oscillator-bank studio:tool-ring-modulator studio:tool-wobbulator studio:tool-octave-filters studio:oscillator-study',
  'studios.tape': 'lab:racks lab:tape-table lab:videotape lab:radiophonic studio:tape studio:tape-study studio:splice-study studio:grain-study studio:grain-keys studio:tool-tape-loop studio:tool-generation-loss studio:tool-grain-cloud studio:tool-wow-and-flutter',
  'studios.table': 'lab:table',
  'studios.mix': 'studio:mix studio:tool-echo-chamber studio:tool-plate',
  'studios.experiments': 'lab:stoats lab:frogs lab:tide lab:purl lab:proof lab:fourth-hand lab:handwriting lab:fork lab:ant-farm lab:bad-translator lab:post-office lab:weather lab:aquarium lab:moth lab:third-copy lab:advance-notice',
});
const PICTURE = lists({
  'pictures.patterns': 'brickwork chart diamonds lava marble munching-squares petals plasma pulse rings solid spiral sundown surf tunnel',
  'pictures.titles': 'key-shadow marquee monitor-wall shoulder title-card title',
  'pictures.wipes': 'wipe-cascade wipe-chevron wipe-ribbons flip kaleidoscope mirror',
});
const GALLERY = { '1980s Loops': 'pictures.loops', 'Optical Toys': 'pictures.toys', '1980s Broadcast': 'pictures.titles' };
// a score by what plays it: its icon, and a word it is found by
const SCORES = [['For voices', 'RENAISSANCE SONG|CHOIR|HYMN|SONG|JAPANESE TRADITIONAL', 'singer'], ['For keyboard', 'HARPSICHORD|PIANO CLASSICAL|PIANO ROMANTIC|IMPRESSIONIST|RAGTIME|CHARACTER PIECE', 'T_PIANO'], ['For organ', 'ORGAN', 'T_ADD'],
  ['For strings', 'STRING QUARTET|CHAMBER', 'T_PHYS'], ['For lute and guitar', 'LUTE AND GUITAR', 'T_GUITAR'], ['Dances, marches and brass', 'RENAISSANCE DANCE|BAROQUE DANCE|ROMANTIC DANCE|FIDDLE DANCE|MARCH|BRASS', 'T_BRASS']]
  .flatMap(([head, list, icon]) => list.split('|').map(f => ({ f, head, icon })));
const SCORE = new Map(SCORES.map(x => [x.f, x]));
// ... and its place: a folder for its composer, by surname, and in that one for each set or kind of piece, in this order. A composer
// with no set has the pieces themselves. (index.json says which set a score is of, and `no` its place there)
const SURNAME = { Traditional: 'Traditional', 'Josquin des Prez': 'Josquin des Prez', 'Joseph Bologne, Chevalier de Saint-Georges': 'Saint-Georges, Joseph Bologne' };
const SETS = ['The Well-Tempered Clavier, Book I', 'The Well-Tempered Clavier, Book II', 'Goldberg Variations', 'Piano sonatas', 'Bagatelles and other piano pieces', 'Nocturnes', 'Preludes', 'Songs Without Words', 'Other works',
  // (the books of the beginner's folder, the easiest first)
  'First pieces', 'Czerny: Exercises, Op. 821', 'Notebook for Anna Magdalena Bach', 'Burgmuller: 25 Studies, Op. 100', 'Schumann: Album for the Young', 'Tchaikovsky: Album for the Young', 'Handel: Aylesford pieces', 'Clementi: Lessons, Op. 42', 'Sonatinas', 'Songs of Japan'];
// ... but one for beginners is in a folder of theirs, by what it is
const BEGINNER = ['Folk songs', 'Nursery rhymes', 'Christmas carols', 'Easy pieces'];
const surname = who => SURNAME[who] || (/^Anonymous/.test(who) ? 'Traditional' : String(who || '').replace(/^(.+) (\S+)$/, '$2, $1'));
const TRADITION = new Map(SHELVES.flatMap(([name, list]) => list.split(',').map(t => /** @type {[string, string]} */ ([t, name]))));

/** the racks that are one instrument each, with its own face (os/core/rack-whole.js) */
const WHOLE = /^(sb-.+|field-case|model-d|quintet|chandelier|promenade|turnstile|vespers|orrery|silverfish|wave-cube|bellwether|roundelay|brigade|spindrift|drone-lab|fourth-hand|sextant|stellate-85|west-distributor|boom|club|snapper|basement|cricket|tandem|taproot|triphammer|mayfly|sideboard|jacquard|glass|cascade)$/;

/** the one place a thing has: { node, head } (head: a heading inside that place). node 'more': nobody has given it one */
function place(it) {
  const at = (node, head = '') => ({ node, head });
  switch (it.kind) {
    case 'song': return at((it.raw && it.raw.kind) === 'band' ? 'songs.band' : 'songs.demo');
    case 'repertoire': { const s = SCORE.get(String((it.raw && it.raw.family) || '').toUpperCase()); return s ? { ...(it.raw.beginner ? at('songs.beginner', it.raw.beginner) : at('songs.scores', surname(it.raw.composer))), set: it.raw.set || '' } : at('more'); }
    case 'custom_genre': return at('genres.yours');
    case 'genre': { const n = TRADITION.get(String((it.raw && it.raw.tradition) || '').toUpperCase()); return at(n ? 'genres.' + slug(n) : 'more'); }
    case 'eurorack': return at('racks.play');
    case 'rack': return at(WHOLE.test(it.id) ? 'racks.whole' : /^(hundred|fieldcase|field-case|orrery|quintet|chandelier|promenade|turnstile|vespers|silverfish|walnut)/.test(it.id) ? 'racks.' + /^[a-z]+/.exec(it.id.replace('-', ''))[0].replace(/^(hundred|fieldcase|orrery|quintet|chandelier|promenade|turnstile|vespers|silverfish|walnut).*/, '$1') : /^(snapper|basement|cricket|tandem|taproot|triphammer)-/.test(it.id) ? 'racks.' + it.id.split('-')[0] : /^wave-cube-/.test(it.id) ? 'racks.wavecube' : /^(bellwether|roundelay|brigade|spindrift)-/.test(it.id) ? 'racks.' + it.id.split('-')[0] : /^cabinet-/.test(it.id) ? 'racks.cabinet' : /^matrix-/.test(it.id) ? 'racks.matrix' : /^eurorack/.test(it.id) ? 'racks.eurorack' : /^(west-|east-)/.test(it.id) ? 'racks.coast' : /^(acid|dnb|east$|west$)/.test(it.id) ? 'racks.play' : 'more');
    case 'micro': { const n = 'effects.' + (it.folder || (it.id === 'vinyl' ? 'drive' : '')); return at(NODES.has(n) ? n : 'more'); }
    case 'aging': case 'sample_cd': return at('effects.aging', it.kind === 'aging' ? 'Make it old' : 'Sample discs');
    case 'picture': return at(GALLERY[it.gallery] || PICTURE.get(it.id) || 'more');
    case 'course': case 'learn_studio': case 'ear': case 'cof': return at('learn.lessons');
    case 'tutorial': return at('learn.follow');
    case 'doc': return at('learn.docs', it.group || '');
    default: return at(STUDIO.get(it.uid) || (/\/studios\/theory-/.test(it.path || '') ? 'studios.theory' : 'more')); // (a lesson filed by its subject)
  }
}

// ================================================================== its icon, its name, its picture
const ICON = { 'song:acid-jam': 'studioAcid', 'song:acid-line': 'studioAcid', 'song:trance-gate': 'fx:TRANCE GATE', 'song:choir': 'singer', 'song:hymn': 'singer', 'song:euclid': 'mg:EUCLID', 'song:necklaces': 'mg:EUCLID', 'song:fifty-hertz': 'pVid',
  'song:channel-88': 'pVid', 'song:karaoke-mall': 'singer', 'song:fugue': 'studioFux', 'song:fugue-stellate': 'studioFux', 'song:quarterly-results': 'eqBands', 'song:general-midi': 'ex:midi', 'song:init': 'newdoc',
  'lab:table': 'fx:SPACE', 'lab:post-office': 'fx:POST OFFICE',
  'lab:frogs': 'rx:BOUNCE', 'lab:tide': 'fx:TANK', 'lab:purl': 'grid16', 'lab:proof': 'studioFux',
  'lab:ant-farm': 'noteRepeat', 'lab:stoats': 'stoat', 'lab:handwriting': 'pencil', 'lab:fork': 'fork',
  'lab:weather': 'fx:CLOUD', 'lab:aquarium': 'fx:TANK', 'lab:moth': 'fx:FILTER',
  'lab:bad-translator': 'singer', 'lab:third-copy': 'noteCopy', 'lab:advance-notice': 'fx:REVERSE',
  'lab:controls': 'grid16',
  'lab:drone': 'studioOsc', 'lab:fourth-hand': 'gear', 'lab:visuals': 'vidWaves', 'lab:solar': 'vidGlobe', 'lab:life': 'grid16', 'lab:gravity': 'rx:BOUNCE', 'lab:garden': 'vidFlower', 'lab:subway': 'mixRoute', 'lab:bandstand': 'pBand', 'lab:racks': 'studioTape',
  'learn:chords': 'chord', 'learn:form': 'pSong', 'course:harmony': 'mg:HARMONY', 'course:bass': 'mMONO', 'course:drums': 'mDRUMS', 'course:counterpoint': 'studioFux', 'tut:acid': 'studioAcid', 'tut:rock': 'mDRUMS', 'tut:minuet': 'piano', 'tut:mirror': 'flip', 'tut:return': 'loop',
  'aging:tape': 'studioTape', 'aging:film': 'filmFront', 'aging:disc': 'fx:VINYL', 'aging:digital': 'fx:CRUSHER', 'aging:machines': 'studioLoss', 'aging:motion': 'fx:AUTOPAN', 'aging:room': 'fx:ROOM' };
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

/** what plays a score, in a word or two */
const plays = it => (it.kind === 'repertoire' && SCORE.get(String((it.raw && it.raw.family) || '').toUpperCase()) || { head: '' }).head;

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
  if (it.kind === 'song') return [r.bpm ? r.bpm + ' BPM' : '', r.length].filter(Boolean).join(', ');
  if (it.kind === 'repertoire') return [r.composer, r.year].filter(Boolean).join(', ');
  if (it.kind === 'genre' || it.kind === 'custom_genre') return Math.round(r.bpm || 120) + ' BPM' + (r.year ? ', ' + (r.year < 0 ? -r.year + ' BC' : r.year) : '');
  if (it.kind === 'doc') return it.cells ? it.cells + (it.cells === 1 ? ' cell' : ' cells') : '';
  return '';
}

// ================================================================== the list
/** a room listed under two kinds is shown once: the lessons are in Learn, the rack in Racks */
const TWIN = new Set(['studio:chords', 'studio:form', 'studio:fux', 'studio:ear']);
const byComposer = (a, b) => BEGINNER.indexOf(a.at.head) - BEGINNER.indexOf(b.at.head) || (a.at.head === 'Traditional') - (b.at.head === 'Traditional') || a.at.head.localeCompare(b.at.head, 'en') || SETS.indexOf(a.at.set) - SETS.indexOf(b.at.set) || (a.raw.no || 0) - (b.raw.no || 0);
let shelf = [], from = null; /** @type {Map<string, any>} */ let byUid = new Map();
function take(catalog) {
  const all = catalog.all; const key = all.length + '|' + (all[0] && all[0].uid) + '|' + all.reduce((n, x) => n + (x.kind === 'custom_genre' ? x.title.length : 0), 0) + '|' + !!(all.find(x => x.kind === 'genre') || { raw: {} }).raw.tradition;
  if (from === key) return false;
  from = key; byUid = new Map(); const order = new Map([...NODES.keys(), 'more'].map((k, i) => [k, i]));
  for (const it of all) {
    if (TWIN.has(it.uid) || byUid.has(it.uid)) continue;
    const at = place(it);
    byUid.set(it.uid, Object.assign({}, it, { at, top: at.node === 'more' ? 'all' : NODES.get(at.node).top, label: title(it), note: detail(it), n: byUid.size,
      hay: [title(it), it.id, /^wave-cube(?:-|$)/.test(it.id) || it.uid === 'studio:cubes' ? 'wavetable' : '', it.sub, it.about, it.group, (NODES.get(at.node) || MORE).name, it.raw && it.raw.composer, it.raw && it.raw.tradition, it.raw && it.raw.place].join(' ').toLowerCase() }));
  }
  shelf = [...byUid.values()].sort((a, b) => order.get(a.at.node) - order.get(b.at.node) || (/^songs\.(scores|beginner)$/.test(a.at.node) ? byComposer(a, b) : 0) || a.n - b.n);
  return true;
}
root.S88Shelf = { TREE, has: id => NODES.has(id), SETS, BEGINNER, place, icon, plays, pictured, thumb, title, nice, detail, twin: uid => TWIN.has(uid), take, items: () => shelf };
if (typeof module !== 'undefined') module.exports = root.S88Shelf;
})(typeof window !== 'undefined' ? window : globalThis);
