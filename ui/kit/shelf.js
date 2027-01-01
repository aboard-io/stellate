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
  'Punk, goth and metal': 'fx:FUZZLAB', Jazz: 'T_PIANO', 'Blues, country and folk': 'T_PLUCK', 'Latin and Caribbean': 'drumBell', Africa: 'drumTom', 'Middle East and Maghreb': 'T_PHYS', Asia: 'T_STRUCK', 'Folk of Europe': 'metro',
  'Classical and early': 'studyNotes', Screen: 'filmFront' };
const TREE = [
  { id: 'all', name: 'Everything', icon: 'folder', kids: [] },
  { id: 'songs', name: 'Songs', icon: 'pSong', kids: [['songs.demo', 'Demo songs', 'pSong'], ['songs.films', 'Films', 'studioTape'], ['songs.band', 'Bands', 'pBand'], ['songs.beginner', 'Beginner', 'studyNotes'], ['songs.scores', 'Scores', 'studyNotes']] },
  { id: 'studios', name: 'Studios', icon: 'studioOsc', kids: [['studios.video', 'Video', 'vidGlobe'], ['studios.beats', 'Beats and lines', 'studioPulse'], ['studios.tunes', 'Melody and harmony', 'studioMelody'],
    ['studios.tape', 'Tape, grain and echo', 'studioTape'], ['studios.motion', 'Music from motion', 'studioFlask'], ['studios.patterns', 'Generate patterns', 'grid16'], ['studios.control', 'Play and record', 'pPerform']] },
  { id: 'room', name: 'Room', icon: 'cube16', kids: [['room.first', 'Begin here', 'hand'], ['room.bands', 'Bands in a room', 'pBand'], ['room.clockwork', 'Clockwork', 'gear'], ['room.tape', 'Tape loops', 'studioTape'], ['room.film', 'Film and glass', 'filmFront'],
    ['room.synths', 'Synth rooms', 'T_OSC'], ['room.quiet', 'Quiet rooms', 'fx:MODLAB'], ['room.disasters', 'Disasters', 'fx:FUZZLAB'], ['room.how', 'How it works', 'studioFlask']] },
  { id: 'racks', name: 'Racks', icon: 'T_OSC', kids: [['racks.labs', 'Experimental', 'studioFlask'], ['racks.whole', 'Whole instruments', 'piano'], ['racks.play', 'To start with', 'studioAcid'], ['racks.cabinet', 'Cabinets', 'studioCabinet'], ['racks.matrix', 'Matrix Cabinet', 'grid16'], ['racks.eurorack', 'Eurorack', 'mixRoute'], ['racks.coast', 'East and west', 'studioWest'],
    ['racks.hundred', 'Hundred', 'studioWest200'], ['racks.fieldcase', 'Field Case', 'studioCabinet'], ['racks.orrery', 'Orrery', 'vidGlobe'], ['racks.quintet', 'Quintet', 'grid16'], ['racks.chandelier', 'Chandelier', 'grid16'], ['racks.promenade', 'Promenade', 'grid16'], ['racks.turnstile', 'Turnstile', 'grid16'], ['racks.vespers', 'Vespers', 'grid16'], ['racks.silverfish', 'Silverfish', 'mixRoute'], ['racks.walnut', 'Walnut', 'studioCabinet'], ['racks.sextant', 'Sextant', 'piano'], ['racks.wavecube', 'Wave cubes', 'cube16'],
    ['racks.snapper', 'Snapper', 'studioAcid'], ['racks.basement', 'Basement', 'studioCabinet'], ['racks.cricket', 'Cricket', 'mixRoute'], ['racks.tandem', 'Tandem', 'grid16'], ['racks.taproot', 'Taproot', 'studioPulse'], ['racks.triphammer', 'Triphammer', 'studioPulse'], ['racks.bellwether', 'Bellwether', 'studioWest200'], ['racks.roundelay', 'Roundelay', 'studioWest200'], ['racks.brigade', 'Brigade', 'studioWest200'], ['racks.spindrift', 'Spindrift', 'studioWest200']] },
  { id: 'effects', name: 'Effects', icon: 'fx:USER', kids: [
    ['effects.labs', 'Labs', 'fx:FUZZLAB'],
    ['effects.aging', 'Aging', 'fx:FUZZLAB']] },
  { id: 'pictures', name: 'Pictures', icon: 'pVid', kids: [['pictures.loops', 'Loops', 'loop'], ['pictures.toys', 'Optical toys', 'vidSpiral'], ['pictures.patterns', 'Patterns', 'vidWaves'], ['pictures.titles', 'Titles and television', 'shText'],
    ['pictures.wipes', 'Wipes and mirrors', 'flip']] },
  // Four parts, each with its subjects in the order they are taught. The fourth word is the part a subject stands in
  { id: 'learn', name: 'Learn', icon: 'mCOURSE', kids: [
    ['learn.start', 'First steps', 'hand', 'Composition'], ['learn.writing', 'Writing it down', 'studyNotes', 'Composition'], ['learn.rhythm', 'Rhythm', 'metro', 'Composition'], ['learn.melody', 'Melody', 'studioMelody', 'Composition'],
    ['learn.words', 'Words', 'shText', 'Composition'], ['learn.harmony', 'Harmony and bass', 'chord', 'Composition'], ['learn.voices', 'Voices together', 'singer', 'Composition'], ['learn.form', 'Form', 'pSong', 'Composition'], ['learn.chance', 'Chance', 'dice', 'Composition'],
    ['learn.hearing', 'How we hear', 'speaker', 'Acoustics'], ['learn.instruments', 'Real instruments', 'T_PHYS', 'Acoustics'], ['learn.colour', 'Colour', 'T_BRASS', 'Acoustics'], ['learn.pitch', 'Pitch and tuning', 'pTable', 'Acoustics'], ['learn.sounds', 'Synth Book', 'studioOsc', 'Acoustics'], ['learn.build', 'Build a sound', 'T_OSC', 'Acoustics'],
    ['learn.mix', 'Mixing', 'pMix', 'Production'], ['learn.styles', 'Make a style', 'pBand', 'Production'], ['learn.tape', 'Tape and video', 'studioTape', 'Production'],
    ['learn.ear', 'Listening', 'speaker', 'Performance'], ['learn.keys', 'Read and play', 'piano', 'Performance'], ['learn.live', 'Decks', 'pPerform', 'Performance'],
    ['learn.docs', 'The manual', 'studyCode']] },
  { id: 'genres', name: 'Genres', icon: 'pBand', kids: [['genres.yours', 'Yours', 'pencil'], ...SHELVES.map(([n]) => ['genres.' + slug(n), n, GENRE_ICON[n] || 'pBand'])] },
].map(t => ({ ...t, kids: t.kids.map(([id, name, icon, within = '']) => ({ id, name, icon, within })) }));
const NODES = new Map(TREE.flatMap(t => [[t.id, { ...t, top: t.id }], ...t.kids.map(k => /** @type {[string, any]} */ ([k.id, { ...k, top: t.id, kids: [] }]))]));
const MORE = { id: 'more', name: 'More', icon: 'folder' };

const lists = o => new Map(Object.entries(o).flatMap(([node, ids]) => ids.split(' ').map(id => /** @type {[string, string]} */ ([id, node]))));
const STUDIO = lists({
  'studios.video': 'lab:visuals',
  'racks.labs': 'lab:stellate-85 lab:drone lab:machine-builder lab:handwriting',
  'studios.control': 'lab:controls',
  'studios.motion': 'lab:motion lab:frogs lab:tide lab:weather',
  'studios.patterns': 'lab:playground lab:genre-studio lab:shapes lab:life lab:purl lab:proof',
  'studios.beats': 'studio:acid studio:pulse studio:loss studio:perform-desk studio:dub-cartridge studio:synth-drop-lab',
  'studios.tunes': 'lab:subway studio:chord-compass studio:harmony-lab studio:tonnetz-lattice lab:chord-harp',
  'studios.tape': 'lab:third-copy lab:advance-notice lab:radiophonic lab:racks studio:grain-keys studio:tape-study studio:splice-study studio:grain-study studio:tool-tape-loop studio:tool-wow-and-flutter studio:tool-generation-loss studio:tool-grain-cloud studio:tool-echo-chamber studio:tool-plate',
});
// What teaches, in the order it is taught. A lesson no list names stands last in its folder's subject (ui/spl/studios/theory-SUBJECT).
const LESSONS = {
  'learn.start': 'learn:first tut:return tut:rock tut:minuet',
  'learn.writing': 'studio:writing-shape studio:writing-fingers studio:writing-numbers studio:writing-names studio:writing-beats studio:writing-skeleton '
    + 'studio:writing-picture learn:notation',
  'learn.rhythm': 'lab:stoats studio:rhythm-pulse studio:rhythm-swing course:drums studio:rhythm-clave studio:rhythm-bell studio:rhythm-three-two studio:rhythm-tintal '
    + 'studio:rhythm-aksak studio:rhythm-usul studio:rhythm-iqa studio:rhythm-colotomy studio:rhythm-polymetre studio:rhythm-late',
  'learn.melody': 'studio:melody-up-and-down studio:melody-rest studio:melody-phrase studio:melody-contour studio:melody studio:melody-bhupali studio:melody-desh '
    + 'studio:melody-rast studio:melody-jins studio:melody-gusheh studio:melody-bend studio:melody-ornaments studio:melody-two-ways',
  'learn.words': 'studio:words-stress studio:words-melisma studio:words-tone studio:words-aruz studio:words-break studio:words-overtone studio:words-lining '
    + 'studio:words-flow',
  'learn.harmony': 'studio:chords-home studio:chords-three studio:chords-minor studio:chords-leading learn:theory studio:chords-sevenths learn:chords studio:writing-chart '
    + 'learn:cof studio:chords-twelve studio:chords-two-five studio:chords-borrowed studio:chords-one studio:chords-sliding studio:chords-bossa course:harmony '
    + 'course:bass studio:chords-spectrum',
  'learn.voices': 'studio:voices-drone studio:voices-octaves studio:voices-organum studio:voices-against studio:voices-round course:counterpoint studio:voices-georgia '
    + 'studio:voices-central-africa studio:voices-kotekan studio:voices-sardinia studio:voices-bulgaria studio:voices-answer studio:voices-close',
  'learn.form': 'learn:form studio:form-again studio:form-verse studio:form-rondo studio:form-sonata studio:form-alap studio:form-montuno studio:form-wasla '
    + 'studio:form-drop studio:genres',
  'learn.chance': 'studio:chance-even studio:chance-bells studio:chance-round studio:chance-phase studio:chance-lengths studio:chance-row studio:chance-dice '
    + 'studio:chance-walk studio:chance-cards studio:chance-listener',
  'learn.hearing': 'studio:sound-scope studio:sound-partials studio:sound-missing studio:sound-beating studio:sound-rough studio:sound-masking studio:sound-near studio:sound-streams '
    + 'studio:sound-difference studio:sound-sides studio:sound-glide',
  'learn.instruments': 'studio:acoustics-strings studio:acoustics-bowed studio:acoustics-winds studio:acoustics-struck studio:acoustics-formants',
  'learn.colour': 'studio:colour-voice studio:colour-range studio:colour-blend studio:colour-doubling studio:colour-buzz studio:colour-ombak studio:colour-layers '
    + 'studio:colour-klang',
  'learn.pitch': 'studio:pitch-string studio:pitch-fifth studio:pitch-five studio:pitch-seven studio:pitch-twelve studio:pitch-third studio:pitch-comma studio:pitch-wolf '
    + 'studio:pitch-equal studio:pitch-gamelan studio:pitch-sevens studio:pitch-no-octave',
  'learn.sounds': 'lab:synthbook',
  'learn.build': 'studio:sing-a-line studio:horns studio:piano-pedals',
  'learn.mix': 'studio:mix studio:prod-gain studio:prod-eq studio:prod-dynamics studio:prod-space studio:prod-master',
  'learn.styles': 'tut:acid studio:acid-line tut:drop tut:bigger studio:drum-and-bass studio:breaks-resample',
  'learn.tape': 'studio:tape tut:mirror',
  'learn.ear': 'learn:ear studio:genre-ears',
  'learn.keys': 'learn:hanon learn:sight learn:notebook',
  'learn.live': 'studio:dj',
};
for (const [id, node] of lists(LESSONS)) STUDIO.set(id, node);
const LIST = Object.fromEntries(Object.entries(LESSONS).map(([node, ids]) => [node, ids.split(' ')]));
/** the four parts of Learn, each as one list: what comes after a lesson (room.nextLesson) */
const LEARN_ORDER = {};
for (const k of TREE.find(t => t.id === 'learn').kids) if (k.within) (LEARN_ORDER['learn.' + slug(k.within)] ||= []).push(...LIST[k.id]);
const PART_ICON = { Composition: 'studyNotes', Acoustics: 'T_PHYS', Production: 'pMix', Performance: 'pPerform' };
/** the part of Learn a subject is in: 'learn.composition' */
const part = node => { const k = NODES.get(node); return k && k.within ? 'learn.' + slug(k.within) : ''; };
const FOLDER = { sound: 'hearing', acoustics: 'instruments', production: 'mix' };
/** the subject of a lesson in a folder: chords and voices are two subjects of one folder */
const lesson = it => { const m = /\/studios\/theory-([a-z]+)\//.exec(it.path || ''); return m && 'learn.' + (/^voices-/.test(it.id) ? 'voices' : FOLDER[m[1]] || m[1]); };
/** where it stands in its list in Learn; elsewhere 0, as it came */
const rank = it => { const l = LIST[place(it).node]; return l ? (i => i < 0 ? l.length : i)(l.indexOf(it.uid)) : 0; };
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
  'First pieces', 'Czerny: Exercises, Op. 821', 'Notebook for Anna Magdalena Bach', 'Burgmüller: 25 Studies, Op. 100', 'Schumann: Album for the Young', 'Tchaikovsky: Album for the Young', 'Handel: Aylesford pieces', 'Clementi: Lessons, Op. 42', 'Sonatinas', 'Songs of Japan'];
// ... but one for beginners is in a folder of theirs, by what it is
const BEGINNER = ['Folk songs', 'Nursery rhymes', 'Christmas carols', 'Easy pieces'];
const surname = who => SURNAME[who] || (!who || /^(Anonymous|Traditional|Unknown)/i.test(String(who).trim()) ? 'Traditional' : String(who || '').replace(/^(.+) (\S+)$/, '$2, $1'));
const TRADITION = new Map(SHELVES.flatMap(([name, list]) => list.split(',').map(t => /** @type {[string, string]} */ ([t, name]))));

/** the racks that are one instrument each, with its own face (os/core/rack-whole.js) */
const WHOLE = /^(sb-.+|field-case|mono3(?:-.+)?|quintet|chandelier|promenade|turnstile|vespers|orrery|silverfish|wave-cube|bellwether|roundelay|brigade|spindrift|drone-lab|machine-builder|sextant|stellate-85|west-distributor|boom|club|snapper|basement|cricket|tandem|taproot|triphammer|mayfly|sideboard|jacquard|glass|cascade)$/;

// The labs have native faces in the scripts index, no separate microcode files.
const effectLabs = scripts => scripts.effects.filter(e => e.makes?.endsWith('LAB'))
  .map(e => ({ ...e, folder: 'labs' }));

/** the one place a thing has: { node, head } (head: a heading inside that place). node 'more': nobody has given it one */
function place(it) {
  const at = (node, head = '') => ({ node, head });
  switch (it.kind) {
    case 'song': return at((it.raw && it.raw.kind) === 'band' ? 'songs.band' : 'songs.demo');
    case 'film': return at('songs.films');
    case 'repertoire': { const s = SCORE.get(String((it.raw && it.raw.family) || '').toUpperCase()); return s ? { ...(it.raw.beginner ? at('songs.beginner', it.raw.beginner) : at('songs.scores', surname(it.raw.composer))), set: it.raw.set || '' } : at('more'); }
    case 'custom_genre': return at('genres.yours');
    case 'genre': { const n = TRADITION.get(String((it.raw && it.raw.tradition) || '').toUpperCase()); return at(n ? 'genres.' + slug(n) : 'more'); }
    case 'room': case 'lab': if (it.folder) return at(NODES.has('room.' + it.folder) ? 'room.' + it.folder : 'more');
    { const n = STUDIO.get(it.uid); return at(NODES.has(n) ? n : 'more'); }
    case 'eurorack': return at('racks.play');
    case 'rack': return at(WHOLE.test(it.id) ? 'racks.whole' : /^(hundred|fieldcase|field-case|orrery|quintet|chandelier|promenade|turnstile|vespers|silverfish|walnut)/.test(it.id) ? 'racks.' + /^[a-z]+/.exec(it.id.replace('-', ''))[0].replace(/^(hundred|fieldcase|orrery|quintet|chandelier|promenade|turnstile|vespers|silverfish|walnut).*/, '$1') : /^(snapper|basement|cricket|tandem|taproot|triphammer)-/.test(it.id) ? 'racks.' + it.id.split('-')[0] : /^sextant-/.test(it.id) ? 'racks.sextant' : /^wave-cube-/.test(it.id) ? 'racks.wavecube' : /^(bellwether|roundelay|brigade|spindrift)-/.test(it.id) ? 'racks.' + it.id.split('-')[0] : /^cabinet-/.test(it.id) ? 'racks.cabinet' : /^matrix-/.test(it.id) ? 'racks.matrix' : /^eurorack/.test(it.id) ? 'racks.eurorack' : /^(west-|east-)/.test(it.id) ? 'racks.coast' : /^(acid|dnb|east$|west$)/.test(it.id) ? 'racks.play' : 'more');
    case 'micro': {
      const group = { modulation: 'rhythm', string: 'pitch', spectral: 'pitch' };
      const folder = group[it.folder] || it.folder;
      return at(NODES.has('effects.' + folder) ? 'effects.' + folder : 'more');
    }
    case 'aging': case 'sample_cd': return at('effects.aging', it.kind === 'aging' ? 'Make it old' : 'Sample discs');
    case 'picture': return at(GALLERY[it.gallery] || PICTURE.get(it.id) || 'more');
    case 'course': case 'learn_studio': case 'ear': case 'cof': case 'tutorial': return at(STUDIO.get(it.uid) || 'more');
    case 'doc': return at('learn.docs', it.group || '');
    case 'sound_page': return at('learn.sounds', it.section); // (a page of the Synth Book: ui/spl/sounds)
    default: { const n = STUDIO.get(it.uid) || lesson(it); return at(NODES.has(n) ? n : 'more'); } // (a lesson filed by its subject)
  }
}

// ================================================================== its icon, its name, its picture
const ICON = { 'song:acid-jam': 'studioAcid', 'song:acid-line': 'studioAcid', 'song:trance-gate': 'fx:BEATLAB', 'song:choir': 'singer', 'song:hymn': 'singer', 'song:euclid': 'mg:EUCLID', 'song:necklaces': 'mg:EUCLID', 'song:fifty-hertz': 'pVid',
  'song:channel-88': 'pVid', 'song:karaoke-mall': 'singer', 'song:fugue': 'studioFux', 'song:fugue-stellate': 'studioFux', 'song:quarterly-results': 'eqBands', 'song:general-midi': 'ex:midi', 'song:init': 'newdoc',
  'lab:frogs': 'rx:BOUNCE', 'lab:tide': 'fx:VERBLAB', 'lab:purl': 'grid16', 'lab:proof': 'studioFux',
  'lab:stoats': 'stoat', 'lab:handwriting': 'pencil',
  'lab:weather': 'fx:DELAYLAB',
  'lab:third-copy': 'noteCopy', 'lab:advance-notice': 'fx:VERBLAB',
  'lab:controls': 'grid16',
  'lab:drone': 'studioOsc', 'lab:machine-builder': 'gear', 'lab:visuals': 'vidWaves', 'lab:motion': 'rx:BOUNCE', 'lab:playground': 'rx:BOUNCE', 'lab:genre-studio': 'studioAcid', 'lab:shapes': 'rx:BOUNCE', 'lab:life': 'grid16', 'lab:subway': 'mixRoute', 'lab:racks': 'studioTape',
  'learn:chords': 'chord', 'learn:form': 'pSong', 'course:harmony': 'mg:HARMONY', 'course:bass': 'mMONO', 'course:drums': 'mDRUMS', 'course:counterpoint': 'studioFux', 'tut:acid': 'studioAcid', 'tut:rock': 'mDRUMS', 'tut:minuet': 'piano', 'tut:mirror': 'flip', 'tut:return': 'loop',
  'aging:tape': 'studioTape', 'aging:film': 'filmFront', 'aging:disc': 'fx:FUZZLAB', 'aging:digital': 'fx:FUZZLAB', 'aging:machines': 'studioLoss', 'aging:motion': 'fx:MODLAB', 'aging:room': 'fx:VERBLAB',
  'studio:acoustics-strings': 'T_GUITAR', 'studio:acoustics-bowed': 'T_PHYS', 'studio:acoustics-winds': 'T_BRASS', 'studio:acoustics-struck': 'T_PIANO', 'studio:acoustics-formants': 'singer', 'studio:prod-gain': 'pMix', 'studio:prod-eq': 'eqBands', 'studio:prod-dynamics': 'fx:LIMITLAB', 'studio:prod-space': 'fx:VERBLAB', 'studio:prod-master': 'smartmix' };
const DOC_ICON = { 'Start here': 'play', Pieces: 'pSong', Writing: 'pencil', Sounds: 'pSound', 'Arranging and mixing': 'pMix', Pictures: 'pVid', Scripting: 'studyCode', 'The Studio': 'gear', 'Follow along': 'hand' };
const KIND_ICON = { song: 'pSong', repertoire: 'studyNotes', custom_genre: 'pencil', genre: 'pBand', eurorack: 'T_OSC', rack: 'T_OSC', micro: 'fx:USER', aging: 'fx:FUZZLAB', sample_cd: 'pSample', picture: 'pVid', course: 'mCOURSE',
  learn_studio: 'mCOURSE', ear: 'speaker', cof: 'pTable', tutorial: 'hand', doc: 'studyCode', lab: 'studioOsc', studio: 'studioOsc' };
const SECTION_ICON = { struck: 'T_STRUCK', plucked: 'T_PLUCK', bowed: 'T_PHYS', blown: 'T_BRASS', reeds: 'T_WIND', skins: 'drumSnare', voices: 'singer', analogue: 'T_OSC', digital: 'cube16', grains: 'studioGrains', filters: 'fx:FILTERLAB',
  distortion: 'fx:FUZZLAB', echo: 'fx:DELAYLAB', rooms: 'fx:VERBLAB', modulation: 'fx:MODLAB', pitch: 'fx:PITCHLAB', dynamics: 'fx:LIMITLAB' }; // (the sections of the Synth Book)
/** the drawn icon of a thing: its own, its group's, or its kind's */
function icon(it) {
  if (it.icon && it.icon !== 'link') return it.icon;
  if (ICON[it.uid]) return ICON[it.uid];
  if (it.kind === 'song' || it.folder && (it.kind === 'room' || it.kind === 'lab')) return NODES.get(place(it).node).icon;
  if (it.kind === 'repertoire') { const s = SCORE.get(String((it.raw && it.raw.family) || '').toUpperCase()); if (s) return s.icon; }
  if (it.kind === 'genre') { const n = NODES.get(place(it).node); if (n) return n.icon; }
  if (it.kind === 'sound_page') return SECTION_ICON[it.sectionId] || 'studioOsc';
  if (it.kind === 'doc') return DOC_ICON[it.group] || KIND_ICON.doc;
  return KIND_ICON[it.kind] || '';
}

/** what plays a score, in a word or two */
const plays = it => (it.kind === 'repertoire' && SCORE.get(String((it.raw && it.raw.family) || '').toUpperCase()) || { head: '' }).head;

/** the kinds that are gone into: each has a photograph, and so has a whole instrument, and the rack that others are presets of */
const HEAD = /^(acid-box|acid-pair|dnb-rig|east|west|cabinet-\d+|east-coast|west-(200|208|cabinet|coast|suitcase)|eurorack|matrix-cabinet|hundred|walnut)$/;
const ROOMS = new Set(['room', 'eurorack', 'lab', 'studio', 'learn_studio', 'ear', 'cof', 'course']), pictured = it =>
  (it.kind === 'inst' || it.kind === 'instrument' || Array.isArray(it.sounds)) ? !!root.S88InstrumentPhotos?.includes(it.id) : ROOMS.has(it.kind) || it.kind === 'rack' && (WHOLE.test(it.id) || HEAD.test(it.id));
/** the file of a room's small picture: ui/kit/shelf/NAME.webp (tools/shelf_thumbs.mjs makes them) */
const thumb = it => {
  // Presets on the same drawn synth share the instrument's photograph.
  if (it.kind === 'rack') return 'rack-' + it.id.replace(/^(sb-[^-]+|mono3)-.+$/, '$1');
  if (it.kind === 'instrument' || Array.isArray(it.sounds)) return 'inst-' + it.id;
  return (it.kind === 'room' ? 'preset' : it.kind) + '-' + it.id;
};

// names come in capitals; they read better without
const NAMED = { 'sys:eurorack': 'Stellate Rack', 'learn:chords': 'Chords', 'learn:form': 'Song form', 'learn:ear': 'Ear training', 'learn:cof': 'Circle of fifths',
  'course:counterpoint': 'Counterpoint', 'song:init': 'Empty song', 'lab:racks': 'Make it old', 'rack:dnb-rig': 'DnB rig' };
const KEEP = new Set('DJ TV EQ UK SA US NY LA FM VHS OTA WDF ZDF MIDI R&B EDM IDM EBM II III IV SPL MC 2X MPB NYC CCM AOR HI-NRG FM'.split(' ')), SMALL = new Set('a an and at by de del di do du en for in la le of on or the to y e'.split(' '));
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
  if (it.kind === 'repertoire') return [r.composer, r.year, r.instruments].filter(Boolean).join(', ');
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
      hay: [title(it), it.id, /^wave-cube(?:-|$)/.test(it.id) ? 'wavetable' : '', it.sub, it.about, it.group, (NODES.get(at.node) || MORE).name, it.raw && it.raw.composer, it.raw && it.raw.tradition, it.raw && it.raw.place, it.raw && it.raw.instruments, it.raw && it.raw.tags, it.raw && it.raw.level, it.raw && it.raw.key, it.raw && it.raw.meter].join(' ').toLowerCase() }));
  }
  shelf = [...byUid.values()].sort((a, b) => order.get(a.at.node) - order.get(b.at.node) || (/^songs\.(scores|beginner)$/.test(a.at.node) ? byComposer(a, b) : 0) || rank(a) - rank(b) || a.n - b.n);
  return true;
}
root.S88Shelf = { TREE, effectLabs, LEARN_ORDER, PART_ICON, part, has: id => NODES.has(id), SETS, BEGINNER, surname, place, rank, icon, plays, pictured, thumb, title, nice, detail, twin: uid => TWIN.has(uid), take, items: () => shelf };
if (typeof module !== 'undefined') module.exports = root.S88Shelf;
})(typeof window !== 'undefined' ? window : globalThis);
