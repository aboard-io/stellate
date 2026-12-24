// THE LIBRARY: everything a person can open, on one shelf (#/library/...). Kinds at the left, the list in the middle, the
// thing in hand at the right with a picture drawn from the thing itself (ui/kit/shelf-pictures.js).
// Here: where each thing belongs (TREE, place), its icon, its name as a person reads it, the kind of picture it has, and
// the list itself. ui/sys-modules.js says what there is (buildCatalog) and what opening it does (launchItem).
// tests/shelf.test.mjs holds every entry of the real indexes to an icon, a picture and a place.
(function (root) {
'use strict';
const doc = root.document;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const slug = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ================================================================== the tree
// [id, name, icon]. The ids are in addresses: a kind, or a kind and a list in it (#/library/effects.aging).
const SHELVES = (root.S88GenrePicks && root.S88GenrePicks.SHELVES) || [];
const GENRE_ICON = { 'House and techno': 'studioPulse', 'Breaks and bass': 'studioDnb', 'Ambient and experiment': 'studioGrains', 'Hip-hop': 'oSAMPLE', 'Soul, funk and gospel': 'T_BRASS', Pop: 'star', Rock: 'T_GUITAR',
  'Punk, goth and metal': 'fx:FUZZ', Jazz: 'T_PIANO', 'Blues, country and folk': 'T_PLUCK', 'Latin and Caribbean': 'drumBell', Africa: 'drumTom', 'Middle East and Maghreb': 'T_PHYS', Asia: 'T_STRUCK', 'Folk of Europe': 'metro',
  'Classical and early': 'studyNotes', Screen: 'filmFront' };
const TREE = [
  { id: 'all', name: 'Everything', icon: 'folder', kids: [] },
  { id: 'songs', name: 'Songs', icon: 'pSong', kids: [['songs.demo', 'Demo songs', 'pSong'], ['songs.band', 'Bands', 'pBand'], ['songs.scores', 'Scores', 'studyNotes']] },
  { id: 'studios', name: 'Studios', icon: 'studioOsc', kids: [['studios.play', 'Things to play with', 'vidGlobe'], ['studios.beats', 'Beats and lines', 'studioPulse'], ['studios.tunes', 'Melody and harmony', 'studioMelody'],
    ['studios.sound', 'Building sounds', 'studioWest200'], ['studios.tape', 'Tape and grain', 'studioTape'], ['studios.mix', 'Mixing and parts', 'pMix']] },
  { id: 'racks', name: 'Racks', icon: 'T_OSC', kids: [['racks.play', 'To start with', 'studioAcid'], ['racks.cabinet', 'Cabinets', 'studioCabinet'], ['racks.matrix', 'Matrix Cabinet', 'grid16'], ['racks.eurorack', 'Eurorack', 'mixRoute'], ['racks.coast', 'East and west', 'studioWest'],
    ['racks.hundred', 'Hundred', 'studioWest200'], ['racks.fieldcase', 'Field Case', 'studioCabinet'], ['racks.orrery', 'Orrery', 'vidGlobe'], ['racks.quintet', 'Quintet', 'grid16'], ['racks.silverfish', 'Silverfish', 'mixRoute'], ['racks.walnut', 'Walnut', 'studioCabinet'], ['racks.sketches', 'Old machines', 'pencil']] },
  { id: 'effects', name: 'Effects', icon: 'fx:USER', kids: [['effects.delay', 'Echo', 'fx:ECHO'], ['effects.space', 'Room and width', 'fx:HALL'], ['effects.modulation', 'Modulation', 'fx:ENSEMBLE'], ['effects.filter', 'Filter', 'fx:FILTER'],
    ['effects.drive', 'Distortion', 'fx:DRIVE'], ['effects.dynamics', 'Dynamics', 'fx:COMPRESSOR'], ['effects.spectral', 'Vocoder', 'fx:VOCODER'], ['effects.string', 'Strings', 'oPLUCK'], ['effects.aging', 'Aging', 'fx:TAPE']] },
  { id: 'pictures', name: 'Pictures', icon: 'pVid', kids: [['pictures.loops', 'Loops', 'loop'], ['pictures.toys', 'Optical toys', 'vidSpiral'], ['pictures.patterns', 'Patterns', 'vidWaves'], ['pictures.titles', 'Titles and television', 'shText'],
    ['pictures.wipes', 'Wipes and mirrors', 'flip']] },
  { id: 'learn', name: 'Learn', icon: 'mCOURSE', kids: [['learn.lessons', 'Lessons', 'mCOURSE'], ['learn.follow', 'Follow along', 'hand'], ['learn.docs', 'The manual', 'studyCode'], ['learn.icons', 'Icons', 'vidFlower']] },
  { id: 'genres', name: 'Genres', icon: 'pBand', kids: [['genres.yours', 'Yours', 'pencil'], ...SHELVES.map(([n]) => ['genres.' + slug(n), n, GENRE_ICON[n] || 'pBand'])] },
].map(t => ({ ...t, kids: t.kids.map(([id, name, icon]) => ({ id, name, icon })) }));
const NODES = new Map(TREE.flatMap(t => [[t.id, { ...t, top: t.id }], ...t.kids.map(k => /** @type {[string, any]} */ ([k.id, { ...k, top: t.id, kids: [] }]))]));
const MORE = { id: 'more', name: 'More', icon: 'folder' };

const lists = o => new Map(Object.entries(o).flatMap(([node, ids]) => ids.split(' ').map(id => /** @type {[string, string]} */ ([id, node]))));
const STUDIO = lists({
  'studios.play': 'lab:solar lab:life lab:gravity lab:garden lab:subway lab:bandstand lab:stellate-85 lab:drone lab:visuals lab:film lab:glitch lab:graphical studio:life-sequencer studio:gravity-arp studio:pendulum-clock studio:pocket-canvas studio:bandstand-live',
  'studios.beats': 'studio:acid studio:acid-line studio:pulse studio:loss studio:drum-and-bass studio:breaks-resample studio:dj studio:perform-desk studio:dub-cartridge studio:synth-drop-lab',
  'studios.tunes': 'studio:melody studio:harmony-lab studio:chord-compass studio:tonnetz-lattice studio:genres studio:genre-ears studio:sing-a-line studio:piano-pedals studio:horns lab:chord-harp',
  'studios.sound': 'lab:synthbook studio:build-instrument studio:cabinet studio:east-coast studio:west-200 studio:west-coast lab:west-distributor lab:model-d lab:buchla-100 studio:cubes studio:tool-oscillator-bank studio:tool-ring-modulator studio:tool-wobbulator studio:tool-octave-filters studio:oscillator-study',
  'studios.tape': 'lab:racks lab:tape-table lab:tape-mountain lab:videotape lab:radiophonic studio:tape studio:tape-study studio:splice-study studio:grain-study studio:grain-keys studio:tool-tape-loop studio:tool-generation-loss studio:tool-grain-cloud studio:tool-wow-and-flutter',
  'studios.mix': 'studio:mix studio:tool-echo-chamber studio:tool-plate sys:components',
});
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
    case 'course': case 'learn_studio': case 'ear': case 'cof': return at('learn.lessons');
    case 'tutorial': return at('learn.follow');
    case 'doc': return at('learn.docs', it.group || '');
    case 'manual': return at('learn.icons');
    default: return at(STUDIO.get(it.uid) || 'more');
  }
}

// ================================================================== its icon, its name, its picture
const ICON = { 'song:acid-jam': 'studioAcid', 'song:acid-line': 'studioAcid', 'song:trance-gate': 'fx:TRANCE GATE', 'song:choir': 'singer', 'song:hymn': 'singer', 'song:euclid': 'mg:EUCLID', 'song:necklaces': 'mg:EUCLID', 'song:fifty-hertz': 'pVid',
  'song:channel-88': 'pVid', 'song:karaoke-mall': 'singer', 'song:fugue': 'studioFux', 'song:fugue-stellate': 'studioFux', 'song:quarterly-results': 'eqBands', 'song:general-midi': 'ex:midi', 'song:init': 'newdoc',
  'lab:drone': 'studioOsc', 'lab:visuals': 'vidWaves', 'lab:solar': 'vidGlobe', 'lab:life': 'grid16', 'lab:gravity': 'rx:BOUNCE', 'lab:garden': 'vidFlower', 'lab:subway': 'mixRoute', 'lab:bandstand': 'pBand', 'lab:racks': 'studioTape',
  'learn:chords': 'chord', 'learn:form': 'pSong', 'course:harmony': 'mg:HARMONY', 'course:bass': 'mMONO', 'course:drums': 'mDRUMS', 'course:counterpoint': 'studioFux', 'tut:acid': 'studioAcid', 'tut:rock': 'mDRUMS', 'tut:minuet': 'piano', 'tut:mirror': 'flip', 'tut:return': 'loop',
  'aging:tape': 'studioTape', 'aging:film': 'filmFront', 'aging:disc': 'fx:VINYL', 'aging:digital': 'fx:CRUSHER', 'aging:machines': 'studioLoss', 'aging:motion': 'fx:AUTOPAN', 'aging:room': 'fx:ROOM' };
const DOC_ICON = { 'Start here': 'play', Pieces: 'pSong', Writing: 'pencil', Sounds: 'pSound', 'Arranging and mixing': 'pMix', Pictures: 'pVid', Scripting: 'studyCode', 'The Studio': 'gear', 'Follow along': 'hand' };
const KIND_ICON = { song: 'pSong', repertoire: 'studyNotes', custom_genre: 'pencil', genre: 'pBand', eurorack: 'T_OSC', rack: 'T_OSC', micro: 'fx:USER', aging: 'fx:TAPE', sample_cd: 'pSample', picture: 'pVid', course: 'mCOURSE',
  learn_studio: 'mCOURSE', ear: 'speaker', cof: 'pTable', tutorial: 'hand', doc: 'studyCode', manual: 'vidFlower', components: 'shBox', lab: 'studioOsc', studio: 'studioOsc' };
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

/** what its picture is drawn from (ui/kit/shelf-pictures.js has one of each) */
const PREVIEW = { song: 'song', repertoire: 'song', genre: 'genre', custom_genre: 'genre', micro: 'effect', aging: 'chain', rack: 'patch', picture: 'scene', doc: 'doc', manual: 'icons', sample_cd: 'files',
  components: 'room', eurorack: 'room', lab: 'room', studio: 'room', learn_studio: 'room', ear: 'room', cof: 'room', course: 'room', tutorial: 'made' };
const preview = it => PREVIEW[it.kind] || '';
/** the file of a room's small picture: ui/kit/shelf/NAME.webp (tools/shelf_thumbs.mjs makes them) */
const thumb = it => it.kind + '-' + it.id;

// names come in capitals; they read better without
const NAMED = { 'sys:components': 'Components', 'sys:eurorack': 'Stellate Rack', 'learn:chords': 'Chords', 'learn:form': 'Song form', 'learn:ear': 'Ear training', 'learn:cof': 'Circle of fifths',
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

const VERB = { song: 'OPEN SONG', repertoire: 'OPEN SONG', genre: 'MAKE A SONG', custom_genre: 'MAKE A SONG', micro: 'ADD TO TRACK', aging: 'ADD TO TRACK', picture: 'WATCH', doc: 'READ', manual: 'READ', sample_cd: 'SHOW FILES' };
const verb = it => VERB[it.kind] || 'OPEN';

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
  shelf = [...byUid.values()].sort((a, b) => order.get(a.at.node) - order.get(b.at.node) || (rank.get(a.at.head) || 0) - (rank.get(b.at.head) || 0) || a.n - b.n);
  return true;
}
const inNode = (it, node) => node === 'all' || it.at.node === node || it.top === node;
/** what a node shows for a search: its own first, then what is elsewhere */
function find(node, q) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean), has = it => words.every(w => it.hay.includes(w));
  const here = shelf.filter(it => inNode(it, node) && has(it)); if (!words.length) return { here, there: [] };
  const first = it => { const l = it.label.toLowerCase(); return l.startsWith(words.join(' ')) ? 0 : words.every(w => l.includes(w)) ? 1 : words.some(w => l.includes(w)) ? 2 : 3; };
  const by = list => list.map((it, i) => ({ it, i, r: first(it) })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.it);
  return { here: by(here), there: by(shelf.filter(it => !inNode(it, node) && has(it))) };
}
const crumb = it => { const n = NODES.get(it.at.node), t = NODES.get(it.top); return n && t ? t.name + ' / ' + n.name : MORE.name; };

/** @type {any} */ let v = null; // the one on the page: { el, list, rail, hand, o, node, q, uid, shown, step }
const I = (name, size) => root.S88Icons.svg(name, size);
const tile = it => { if (it.kind !== 'micro') return '<span class="shelf-ico">' + I(icon(it), 20) + '</span>'; const e = root.S88Icons.effect(it.name, it.icon); return '<span class="shelf-ico is-fx" style="--k-col:' + e.colour + '">' + I(icon(it), 18) + '</span>'; };

function mount(el, o) {
  const fresh = take(o.catalog), R = o.runtime;
  if (!NODES.has(R.cat)) R.cat = 'songs';
  if (!v || v.el !== el || !el.contains(v.list)) build(el, o);
  v.o = o;
  let it = byUid.get(R.selUid);
  if (it && !inNode(it, R.cat) && !R.query) R.cat = it.top; // (an address from before the thing moved)
  const same = !fresh && v.node === R.cat && v.q === R.query;
  if (!same) { v.node = R.cat; v.q = R.query; rail(); fill(); }
  const { shown } = v;
  if (!it || !shown.includes(it)) { it = shown[0] || null; R.selUid = it ? it.uid : ''; }
  if (v.uid !== R.selUid || !same || o.force) pick(it, !same);
}

function build(el, o) {
  const h = root.S88Kit.h, back = (name, step) => h('button.p-btn.shelf-back', { onclick: () => go(step, true), 'aria-label': 'Back to the ' + name.toLowerCase(), 'data-shelf-back': step }, h('span', { html: I('left', 14) }), h('span', null, name));
  const search = h('input.p-field.shelf-search', { type: 'search', placeholder: 'Search the library', 'aria-label': 'Search the library', 'data-sys-q': '1', autocomplete: 'off', spellcheck: 'false' });
  const railEl = h('nav.sys-mod-pane.shelf-rail.k-rove', { role: 'toolbar', 'aria-label': 'Kinds', 'aria-orientation': 'vertical' });
  const list = h('div.shelf-list.sys-mod-list', { role: 'listbox', tabindex: '0', 'aria-label': 'Things to open' });
  const hand = h('section.sys-mod-pane.sys-mod-insp.shelf-hand', { 'aria-label': 'In hand' }, h('div.shelf-top.shelf-phone', null, back('LIST', 'list')), h('div.shelf-hand-body'));
  const wrap = h('div.sys-mod-wrap.shelf', { 'data-step': (v && v.step) || 'list' }, railEl, h('div.sys-mod-pane.shelf-mid', null, h('div.shelf-top', null, back('KINDS', 'kinds'), search), list), hand);
  el.replaceChildren(wrap);
  v = { el, wrap, rail: railEl, list, hand: hand.querySelector('.shelf-hand-body'), search, o, node: null, q: null, uid: null, shown: [], step: wrap.dataset.step };
  railEl.addEventListener('click', ev => { const b = ev.target.closest('[data-sys-cat]'); if (!b) return; if (b.dataset.sysCat === 'learn.docs') { v.o.open({ kind: 'doc', id: '', title: 'MANUAL', badge: 'MANUAL' }); return; } v.o.runtime.cat = b.dataset.sysCat; if (b.dataset.sysCat === 'effects.aging' && v.o.host.probeSamples) v.o.host.probeSamples(); go('list'); again(true); list.scrollTop = 0; });
  list.addEventListener('click', ev => { const r = ev.target.closest('[data-sys-uid]'); if (r) { v.o.runtime.selUid = r.dataset.sysUid; again(); go('item'); } });
  list.addEventListener('dblclick', ev => { const r = ev.target.closest('[data-sys-uid]'); if (r) v.o.open(byUid.get(r.dataset.sysUid)); });
  list.addEventListener('keydown', keys); search.addEventListener('keydown', keys);
  search.addEventListener('input', () => { v.o.runtime.query = search.value; v.o.runtime.selUid = ''; again(); list.scrollTop = 0; });
  if (!root.S88Icons.has('play')) root.S88Icons.ready().then(() => { if (v && v.el === el) { const now = v.o; v = Object.assign(v, { el: null }); mount(el, now); } });
}
/** shown again after something was chosen here */
const again = keep => { if (keep) { const R = v.o.runtime, it = byUid.get(R.selUid); if (it && !inNode(it, R.cat)) R.selUid = ''; } mount(v.el, v.o); if (v.o.changed) v.o.changed(); };
/** on a phone one part shows at a time: kinds, list, item */
function go(step, focus) {
  v.step = step; v.wrap.dataset.step = step; if (!focus) return;
  const to = step === 'list' ? v.list : v.rail.querySelector('[aria-current]'); if (to) to.focus({ preventScroll: true });
  if (step === 'list') see();
}
function see() { const r = v.list.querySelector('[aria-selected=true]'); if (r) r.scrollIntoView({ block: 'nearest' }); }

function rail() {
  const words = !!v.q, count = id => (words ? find(id, v.q).here : shelf.filter(it => inNode(it, id))).length, top = NODES.get(v.node).top;
  const had = v.rail.contains(doc.activeElement);
  const row = (n, cls) => { const c = count(n.id); if (!c && (n.id === 'genres.yours' || words && cls === 'is-kid')) return ''; const on = n.id === v.node;
    return '<button type="button" class="wb-st-row shelf-kind ' + cls + (on ? ' active' : '') + '" data-sys-cat="' + n.id + '"' + (on ? ' aria-current="true"' : '') + '><span class="shelf-ico">' + I(n.icon, cls ? 16 : 20) + '</span><span class="wb-row-lbl">' + esc(n.name) + '</span><span class="wb-row-cnt">' + c + '</span></button>'; };
  v.rail.innerHTML = '<div class="shelf-top shelf-phone shelf-title">Library</div>' + TREE.map(t => row(t, '') + (t.id === top ? t.kids.map(k => row(k, 'is-kid')).join('') : '')).join('');
  const on = v.rail.querySelector('[aria-current]'); root.S88Kit.rove(v.rail, on); if (had && on) on.focus({ preventScroll: true });
  if (on) on.scrollIntoView({ block: 'nearest' });
}

function fill() {
  const { here, there } = find(v.node, v.q), n = NODES.get(v.node), out = []; let head = null;
  if (v.search.value !== v.q) v.search.value = v.q;
  const put = (list, name) => { let open = false; for (const it of list) { const h = name(it); if (h !== head) { if (open) out.push('</div>'); head = h; const k = out.length; out.push('<div class="shelf-group" role="group" aria-label="' + esc(h || n.name) + '">' + (h ? '<div class="shelf-head" id="shelf-h' + k + '" aria-hidden="true">' + esc(h) + '</div>' : '')); open = true; }
    out.push('<div class="wb-st-row sys-mod-row" role="option" id="shelf-' + esc(slug(it.uid)) + '" data-sys-uid="' + esc(it.uid) + '" aria-selected="false">' + tile(it) + '<span class="wb-row-lbl">' + esc(it.label) + '</span>' + (it.note ? '<span class="shelf-note">' + esc(it.note) + '</span>' : '') + '</div>'); } if (open) out.push('</div>'); };
  const kid = it => (NODES.get(it.at.node) || MORE).name;
  put(here, v.q ? () => (v.node === 'all' ? 'Found' : 'In ' + n.name) : v.node === 'all' ? crumb : n.top === n.id ? it => kid(it) : it => it.at.head);
  if (there.length) { head = null; put(there, () => 'Elsewhere'); }
  v.shown = here.concat(there);
  v.list.innerHTML = out.join('') || '<div class="shelf-none"><p>Nothing here is called that.</p><button type="button" class="p-btn" data-shelf-clear>CLEAR SEARCH</button></div>';
  const c = v.list.querySelector('[data-shelf-clear]'); if (c) c.addEventListener('click', () => { v.o.runtime.query = ''; again(); v.search.focus(); });
  if (v.q) root.S88Kit.announce(v.shown.length + ' found');
}

function pick(it, moved) {
  v.uid = it ? it.uid : '';
  for (const r of v.list.querySelectorAll('[aria-selected=true]')) { r.setAttribute('aria-selected', 'false'); r.classList.remove('active'); }
  const row = it && v.list.querySelector('[data-sys-uid="' + CSS.escape(it.uid) + '"]');
  if (row) { row.setAttribute('aria-selected', 'true'); row.classList.add('active'); v.list.setAttribute('aria-activedescendant', row.id); v.search.setAttribute('aria-activedescendant', row.id); if (!moved || row.offsetTop > v.list.clientHeight) row.scrollIntoView({ block: 'nearest' }); }
  else v.list.removeAttribute('aria-activedescendant');
  hand(it);
}

function keys(ev) {
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const inSearch = ev.target === v.search, at = v.shown.findIndex(x => x.uid === v.uid), page = Math.max(1, Math.floor(v.list.clientHeight / 40) - 1);
  const to = { ArrowDown: at + 1, ArrowUp: at - 1, PageDown: at + page, PageUp: at - page, ...(inSearch ? {} : { Home: 0, End: v.shown.length - 1 }) }[ev.key];
  if (to != null) { ev.preventDefault(); ev.stopPropagation(); const it = v.shown[Math.max(0, Math.min(v.shown.length - 1, to))]; if (it) { v.o.runtime.selUid = it.uid; again(); } }
  else if (ev.key === 'Enter') { const it = byUid.get(v.uid); if (it && !ev.target.closest('button')) { ev.preventDefault(); ev.stopPropagation(); v.o.open(it); } }
  else if (ev.key === 'Escape' && v.q) { ev.preventDefault(); ev.stopPropagation(); v.o.runtime.query = ''; again(); }
  else if (!inSearch && ev.key.length === 1 && ev.key !== ' ') { ev.stopPropagation(); v.search.focus(); v.search.select(); } // (the letter lands in the search)
}

/** the thing in hand: its picture, its name, what it is, and what to do with it */
function hand(it) {
  const h = root.S88Kit.h, P = root.S88ShelfPictures, o = v.o; if (P) P.quiet();
  if (!it) { v.hand.replaceChildren(); return; }
  const go1 = h('button.p-btn.shelf-main', { 'data-sys-act': 'run', onclick: () => o.open(it) }, h('span', { html: I(it.kind === 'micro' || it.kind === 'aging' ? 'plus' : 'open', 16) }), h('span', null, verb(it)));
  const spl = /\.spl$/.test(it.path || '') && h('button.p-btn', { 'data-sys-act': 'spl', onclick: () => o.host.openInSystem(it.path, it.title, it.splCat || 'studios', it.id) }, h('span', { html: I('studyCode', 14) }), h('span', null, 'EDIT SPL'));
  const own = (it.kind === 'genre' || it.kind === 'custom_genre') && h('button.p-btn', { 'data-sys-act': 'genre', onclick: () => o.host.editGenre(it) }, h('span', { html: I('pencil', 14) }), h('span', null, it.kind === 'genre' ? 'MAKE MY OWN' : 'EDIT GENRE'));
  const pic = h('div.shelf-pic.sys-prev-box', { 'data-prev-kind': it.kind, 'data-shelf-preview': preview(it) }), hear = h('span.shelf-hear'), facts = h('div.shelf-facts');
  const say = it.kind === 'aging' ? 'Puts ' + (it.units || []).map(u => nice(u.type)).join(' and ') + ' on the track you are on.' : it.kind === 'genre' ? '' : it.about;
  v.hand.replaceChildren(pic, h('div.shelf-name', null, h('span', { html: tile(it) }), h('h2.sys-insp-title', null, it.label)), h('div.shelf-crumb', null, crumb(it)), say ? h('p.sys-insp-about', null, say) : '', h('div.shelf-do', null, go1, hear, own || '', spl || ''), facts);
  v.hand.scrollTop = 0;
  if (P) P.show({ it, pic, facts, hear, host: o.host, jump: name => { const g = shelf.find(x => x.kind === 'genre' && x.name === name); if (g) { o.runtime.cat = g.at.node; o.runtime.query = ''; o.runtime.selUid = g.uid; again(); } } });
}

root.S88Shelf = { TREE, has: id => NODES.has(id), place, icon, preview, thumb, title, nice, detail, crumb, verb, twin: uid => TWIN.has(uid), take, find, mount, items: () => shelf, ready: null };
root.S88Shelf.ready = new Promise(ok => { const look = () => (shelf.some(x => x.kind === 'genre' && x.raw.tradition) && root.S88Icons.has('play') ? ok(true) : setTimeout(look, 60)); if (doc) look(); });
if (typeof module !== 'undefined') module.exports = root.S88Shelf;
})(typeof window !== 'undefined' ? window : globalThis);
