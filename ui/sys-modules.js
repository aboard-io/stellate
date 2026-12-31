// STELLATE 88 — Unified SYS MODULES Browser & Interactive App Host
// Consolidates Hub, Studios, Labs, Tutorials, Learn, Ear Lab, Manual, Samples,
// Racks, Micro-FX, Genres, and Video Pictures inside the SYS drawer.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

// (the kinds as buildCatalog files them. How they stand on the page, and the groups in each, is ui/kit/shelf.js's TREE)
const BUILTIN_GENRES = [
  { id: 'house', name: 'House', bpm: 124, scale: 'MINOR', family: 'ELECTRONIC', get about() { return msg('sys-modules-four-on-the-floor-kick-off'); } },
  { id: 'acid-house', name: 'Acid House', bpm: 128, scale: 'MINOR', family: 'ELECTRONIC', get about() { return msg('sys-modules-squelchy-resonant-acid-bassline-twisting-over'); } },
  { id: 'boom-bap', name: 'Boom Bap', bpm: 92, scale: 'MINOR', family: 'HIP-HOP', get about() { return msg('sys-modules-swung-breakbeat-deep-sub-bass-dusty'); } },
  { id: 'dub', name: 'Dub Reggae', bpm: 78, scale: 'MINOR', family: 'DUB', get about() { return msg('sys-modules-one-drop-space-skank-chords-long'); } },
  { id: 'dnb', name: 'Drum & Bass', bpm: 172, scale: 'MINOR', family: 'BREAKBEAT', get about() { return msg('sys-modules-fast-chopped-breaks-over-rolling-sub'); } },
  { id: 'electro', name: 'Electro', bpm: 126, scale: 'MINOR', family: 'ELECTRONIC', get about() { return msg('sys-modules-broken-syncopated-boom-beats-and-robotic'); } },
  { id: 'techno', name: 'Techno', bpm: 132, scale: 'MINOR', family: 'ELECTRONIC', get about() { return msg('sys-modules-hypnotic-warehouse-pulse-industrial-textures-driving'); } },
  { id: 'jazz', name: 'Jazz', bpm: 118, scale: 'DORIAN', family: 'ACOUSTIC', get about() { return msg('sys-modules-swing-ride-cymbal-walking-bass-extended'); } },
  { id: 'funk', name: 'Funk', bpm: 108, scale: 'MIXOLYDIAN', family: 'GROOVE', get about() { return msg('sys-modules-tight-syncopated-snare-slap-bass-pocket'); } },
  { id: 'ambient', name: 'Ambient', bpm: 74, scale: 'LYDIAN', family: 'EXPERIMENTAL', get about() { return msg('sys-modules-slow-evolving-pads-long-reverb-tails'); } },
  { id: 'synthwave', name: 'Synthwave', bpm: 110, scale: 'MINOR', family: 'RETRO', get about() { return msg('sys-modules-gated-snare-arpeggiated-analog-bass-bright'); } },
  { id: 'lofi', name: 'Lo-Fi Beats', bpm: 82, scale: 'MAJOR', family: 'HIP-HOP', get about() { return msg('sys-modules-warm-tape-wow-soft-dusty-drums'); } },
];

// what each puts on the track (ui/browse.js puts it there)
const AGING_CHAINS = [ // (the inserts each is: S88App.AGING, ui/os/app/mix.js)
  { id: 'tape', get title() { return msg('sys-modules-tape'); }, get about() { return msg('sys-modules-warm-saturation-wow-flutter-gentle-high'); } },
  { id: 'film', get title() { return msg('sys-modules-film'); }, get about() { return msg('sys-modules-optical-soundtrack-compression-flutter-nostalgic-grain'); } },
  { id: 'disc', get title() { return msg('sys-modules-disc'); }, get about() { return msg('sys-modules-vinyl-crackle-warm-bass-contour-subtle'); } },
  { id: 'digital', get title() { return msg('sys-modules-digital'); }, get about() { return msg('sys-modules-early-12-bit-sampler-grit-aliasing'); } },
  { id: 'machines', get title() { return msg('sys-modules-machines'); }, get about() { return msg('sys-modules-analog-desk-coloration-soft-transformer-drive'); } },
  { id: 'motion', get title() { return msg('sys-modules-motion'); }, get about() { return msg('sys-modules-drifting-chorus-modulation-tape-wobble'); } },
  { id: 'room', get title() { return msg('sys-modules-room'); }, get about() { return msg('sys-modules-natural-studio-ambience-acoustic-air'); } },
];

function studioBadge(id) {
  const s = String(id || '').toLowerCase();
  if (/^tool-/.test(s)) return 'DSP';
  if (/(study|grain-keys)$/.test(s)) return 'STUDY';
  if (s === 'acid' || s === 'pulse') return 'LOOP';
  if (s === 'dj') return 'DJ';
  if (s === 'drum-and-bass') return 'DNB';
  if (s === 'tape') return 'TAPE';
  if (s === 'melody') return 'MELODY';
  if (s === 'mix') return 'MIX';
  if (['dub-cartridge', 'perform-desk', 'synth-drop-lab', 'harmony-lab', 'tonnetz-lattice', 'chord-compass'].includes(s)) return 'SDK';
  if (['acid-line', 'breaks-resample', 'horns', 'piano-pedals', 'sing-a-line'].includes(s)) return 'RACK';
  return 'THEORY';
}

// ============================================================================
// PURE TESTABLE HELPERS
// ============================================================================
function buildCatalog(sources) {
  const src = sources || {};
  const idx = src.libIndex || {};
  const labs = Array.isArray(src.labApps) ? src.labApps : [];
  const customGenres = Array.isArray(src.customGenres) ? src.customGenres : [];
  const courses = Array.isArray(src.courses) ? src.courses : [];
  const tutorials = Array.isArray(src.tutorials) ? src.tutorials : [];
  const lossList = Array.isArray(idx.loss) && idx.loss.length ? idx.loss : AGING_CHAINS;

  const byCat = {
    room: [],
    studios: [],
    songs: [],
    genres: [],
    learn: [],
    racks: [],
    samples: [],
    pictures: [],
  };

  // 0. The Eurorack builder
  const eurorackEntry = {
    uid: 'sys:eurorack',
    cat: 'studios',
    kind: 'eurorack',
    id: 'eurorack',
    title: msg('sys-modules-eurorack'),
    badge: 'RACK',
    sub: 'Build a modular in a case of your own',
    about: msg('sys-modules-choose-a-case-put-modules-in'),
    path: '',
    splCat: 'racks',
    tone: 'red',
  };
  byCat.studios.push(eurorackEntry);
  byCat.racks.unshift(Object.assign({}, eurorackEntry, { cat: 'racks' }));

  // 1. Studios & Experimental Labs
  for (const app of labs) {
    if (!app) continue;
    // (the Room is no studio: it has a shelf and an address of its own)
    const home = app.id === 'table';
    (home ? byCat.room : byCat.studios).push({
      uid: home ? 'room' : 'lab:' + app.id,
      cat: home ? 'room' : 'studios', folder: home ? 'first' : undefined,
      kind: 'lab',
      id: app.id,
      name: String(app.title || app.id), title: String(app.title || app.id).toUpperCase(),
      badge: String(app.cat || 'LAB'),
      sub: 'Built-in interactive lab',
      about: String(app.about || ''),
      path: '',
      tone: app.col || 'amber',
    });
  }
  for (const sd of (idx.studios || [])) {
    byCat.studios.push({
      uid: 'studio:' + sd.id,
      cat: 'studios',
      kind: 'studio',
      icon: sd.icon,
      id: sd.id,
      name: String(sd.name || sd.id), title: String(sd.name || sd.id).toUpperCase(),
      badge: studioBadge(sd.id),
      sub: 'SPL studio app',
      about: String(sd.about || 'Interactive SPL studio room.'),
      path: sd.path || ('spl/studios/' + sd.id + '.spl'),
      splCat: 'studios',
      tone: 'blue',
    });
  }

  // (whole rooms to begin with, each found by its name and by what stands in it)
  for (const { id, name, folder, on = [], path = '', about } of (idx.tables || [])) {
    byCat.room.push({ uid: 'room/' + id, cat: 'room', kind: 'room', id, folder, name, title: name, about: about || on.join(' ').replace(/-/g, ' '), path });
  }

  // (Loss has no script of its own: it records the other loops)
  byCat.studios.push({
    uid: 'studio:loss', cat: 'studios', kind: 'studio', icon: 'studioLoss', id: 'loss',
    name: 'Loss', title: msg('sys-modules-loss'), badge: 'LOOP',
    sub: 'Four loops', about: msg('sys-modules-record-a-song-into-four-loops'),
    path: '', splCat: 'studios', tone: 'blue',
  });

  // 2. Songs & Repertoire
  for (const sg of (idx.songs || [])) {
    byCat.songs.push({
      uid: 'song:' + String(sg.file).replace(/\.json$/, ''),
      cat: 'songs',
      kind: 'song',
      id: String(sg.file).replace(/\.json$/, ''),
      file: sg.file,
      name: String(sg.name || sg.file), title: String(sg.name || sg.file).toUpperCase(),
      badge: (sg.bpm || 120) + ' BPM',
      sub: (sg.bars || 0) + ' bars · SPL song',
      about: String(sg.about || ''),
      path: 'spl/songs/' + String(sg.file).replace(/\.json$/, '.spl'),
      made: 'songs/' + sg.file, // (what the script makes, ready made: the picture of it)
      splCat: 'songs',
      tone: 'green',
      raw: sg,
    });
  }
  // (songs made with their pictures, ui/spl/films: each script is run when it is opened, and makes its own recordings)
  for (const f of (idx.films || [])) {
    byCat.songs.push({ uid: 'film:' + f.id, cat: 'songs', kind: 'film', id: f.id, name: f.name, title: f.name, badge: '', sub: '', about: String(f.about || ''), icon: f.icon || 'studioTape', path: f.path, splCat: 'films', tone: 'green', raw: f });
  }
  for (const rp of (idx.repertoire || [])) {
    byCat.songs.push({
      uid: 'rep:' + (rp.id || rp.path),
      cat: 'songs',
      kind: 'repertoire',
      raw: rp,
      id: rp.id || rp.name,
      name: String(rp.name || rp.id), title: String(rp.name || rp.id).toUpperCase(),
      badge: 'SPL PIECE',
      sub: 'Executable SPL composition',
      about: String(rp.about || ''),
      path: rp.path || '',
      splCat: 'repertoire',
      tone: 'green',
    });
  }

  // 3. Genres (custom + lazy-loaded full 516-genre catalog or built-in fallback)
  for (const cg of customGenres) {
    byCat.genres.push({
      uid: 'cgenre:' + cg.name,
      cat: 'genres',
      kind: 'custom_genre',
      id: cg.name,
      name: String(cg.name), title: String(cg.name).toUpperCase(),
      badge: 'CUSTOM',
      sub: (cg.bpm || 124) + ' BPM · ' + (cg.scale || 'MINOR'),
      about: msg('sys-saved-genre',{family:cg.family || 'CUSTOM'}),
      path: '',
      tone: 'amber',
      raw: cg,
    });
  }
  const fullGenres = Array.isArray(src.genresCatalog) && src.genresCatalog.length ? src.genresCatalog : null;
  if (fullGenres) {
    for (const rawG of fullGenres) {
      if (!rawG || !rawG.name) continue;
      const gName = String(rawG.name).toUpperCase();
      const gId = gName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const fam = String(rawG.family || 'STYLE').toUpperCase();
      const mode = String(rawG.mode || rawG.scale || 'ION').toUpperCase();
      const placeYr = [rawG.place, rawG.year].filter(Boolean).join(', ');
      byCat.genres.push({
        uid: 'genre:' + gId,
        cat: 'genres',
        kind: 'genre',
        id: gId,
        title: gName,
        badge: (rawG.bpm || 120) + ' BPM',
        sub: fam + ' · ' + mode + (placeYr ? ' · ' + placeYr : ''),
        about: Array.isArray(rawG.who) && rawG.who.length
          ? ('Ensemble: ' + rawG.who.join(', ') + (rawG.tradition && rawG.tradition !== fam ? ' · Tradition: ' + rawG.tradition : ''))
          : (rawG.about || (fam + ' genre profile.')),
        path: 'spl/genres/' + rawG.folder + '/' + String(rawG.name).trim().toLowerCase().replace(/[^a-z0-9 ]/g, '_').replace(/ /g, '-') + '.spl', // (tools/genres.js names them)
        splCat: 'genres',
        tone: 'amber',
        raw: rawG,
      });
    }
  } else {
    for (const g of BUILTIN_GENRES) {
      byCat.genres.push({
        uid: 'genre:' + g.id,
        cat: 'genres',
        kind: 'genre',
        id: g.id,
        title: g.name.toUpperCase(),
        badge: g.bpm + ' BPM',
        sub: g.family + ' · ' + g.scale,
        about: g.about,
        path: '',
        tone: 'amber',
        raw: g,
      });
    }
  }

  // 4. Learn & Tutorials
  for(const [id,name,sub] of [['notebook','Anna Magdalena Bach','1725 notebook selections'],['hanon','Hanon exercises','The Virtuoso Pianist']])
    byCat.learn.push({uid:'learn:'+id,cat:'learn',kind:'learn_studio',id,name,title:name.toUpperCase(),badge:'ROOM',sub,about:msg('sys-practise-own-speed',{what:sub}),tone:'green'});
  byCat.learn.push({uid:'learn:sight',cat:'learn',kind:'learn_studio',id:'sight',name:'Piano sight-reading',
    title:msg('sys-modules-piano-sight-reading'),badge:'ROOM',sub:'Play a moving score',about:msg('sys-modules-practise-piano-with-midi-at-1'),tone:'green'});
  byCat.learn.push({uid:'learn:notation',cat:'learn',kind:'learn_studio',id:'notation',name:'Read music',
    title:msg('sys-modules-read-music'),badge:'ROOM',sub:'Notation and quizzes',about:msg('sys-modules-read-treble-and-bass-clefs-rhythm'),tone:'green'});
  byCat.learn.push({uid:'learn:theory', cat:'learn', kind:'learn_studio', id:'theory', name:'Build a chord',
    title:msg('sys-modules-build-a-chord'), badge:'ROOM', sub:'Intervals and chords', about:msg('sys-modules-build-intervals-triads-inversions-and-sevenths'), tone:'violet'});
  byCat.learn.push({uid:'learn:first', cat:'learn', kind:'learn_studio', id:'first', name:'Write my first song',
    title:msg('sys-modules-write-my-first-song'), badge:'ROOM', sub:'One note to a whole song', about:msg('sys-modules-choose-a-genre-and-write-a'), tone:'green'});
  for (const c of courses) {
    byCat.learn.push({
      uid: 'course:' + c.id,
      cat: 'learn',
      kind: 'course',
      id: c.id,
      name: String(c.title || c.id), title: String(c.title || c.id).toUpperCase(),
      badge: 'COURSE',
      sub: 'Guided SPL music course',
      about: msg('sys-modules-interactive-lessons-with-live-keyboard-grid'),
      path: 'spl/courses/' + c.id + '.spl',
      splCat: 'courses',
      tone: 'blue',
    });
  }
  const seenTuts = new Set();
  for (const t0 of [...tutorials, ...(idx.tutorials || [])]) {
    const t = t0 && Object.assign({}, t0, (idx.tutorials || []).find(x => x.id === t0.id)); // (its own title and words)
    if (!t || !t.id || seenTuts.has(t.id)) continue;
    seenTuts.add(t.id);
    byCat.learn.push({
      uid: 'tut:' + t.id,
      cat: 'learn',
      kind: 'tutorial',
      id: t.id,
      name: String(t.title || t.id), title: String(t.title || t.id).toUpperCase(),
      badge: 'TUTORIAL',
      sub: 'Step-by-step song walkthrough',
      about: String(t.about || 'Steps to follow in the Studio, on your own song.'),
      path: t.path || ('tutorials/' + t.id + '.spl'),
      splCat: 'tutorials',
      tone: 'green',
    });
  }
  byCat.learn.push(
    {
      uid: 'learn:chords',
      cat: 'learn',
      kind: 'learn_studio',
      id: 'chords',
      title: msg('sys-modules-chords-studio'),
      badge: 'ROOM',
      sub: 'Interactive progression builder',
      about: msg('sys-modules-hands-on-diatonic-chord-room-with'),
      path: 'spl/studios/chords.spl',
      splCat: 'studios',
      tone: 'violet',
    },
    {
      uid: 'learn:form',
      cat: 'learn',
      kind: 'learn_studio',
      id: 'form',
      title: msg('sys-modules-song-form-studio'),
      badge: 'ROOM',
      sub: 'Interactive song structure builder',
      about: msg('sys-modules-arrange-verses-choruses-bridges-and-energy'),
      path: 'spl/studios/form.spl',
      splCat: 'studios',
      tone: 'violet',
    },
    {
      uid: 'learn:ear',
      cat: 'learn',
      kind: 'ear',
      id: 'ear',
      title: msg('sys-modules-ear-lab'),
      badge: 'EAR',
      sub: 'Guided interval & chord trainer',
      about: msg('sys-modules-train-intervals-triads-and-chord-progressions'),
      path: 'spl/studios/ear.spl',
      splCat: 'studios',
      tone: 'cyan',
    },
    {
      uid: 'learn:cof',
      cat: 'learn',
      kind: 'cof',
      id: 'cof',
      title: msg('sys-modules-circle-of-fifths-tonnetz'),
      badge: 'HARMONY',
      sub: 'Interactive harmonic wheel & lattice',
      about: msg('sys-modules-open-the-full-circle-of-fifths'),
      path: '',
      tone: 'blue',
    }
  );

  // 5. Racks & Micro-FX
  for (const rk of (idx.racks || [])) {
    byCat.racks.push({
      uid: 'rack:' + (rk.id || rk.path),
      cat: 'racks',
      kind: 'rack',
      icon: rk.icon,
      id: rk.id || rk.name,
      name: String(rk.name || rk.id), title: String(rk.name || rk.id).toUpperCase(),
      badge: 'RACK',
      sub: 'Modular patchbay rig',
      about: String(rk.about || ''),
      path: rk.path || '', ...(rk.kit ? { kit: rk.kit } : {}), // (a drum machine: its kit)
      splCat: 'racks',
      tone: 'red',
    });
  }
  for (const fx of (idx.micro || [])) {
    byCat.racks.push({
      uid: 'micro:' + fx.id,
      cat: 'racks',
      kind: 'micro',
      icon: fx.icon,
      folder: fx.folder,
      raw: fx,
      id: fx.id,
      file: fx.file,
      name: String(fx.name || fx.id), title: String(fx.name || fx.id).toUpperCase(),
      badge: (fx.cost || 0) + ' CYC',
      sub: 'Effects written in SPL',
      about: String(fx.about || ''),
      path: fx.path || 'micro/' + (fx.file || (fx.id + '.json')),
      splCat: fx.path ? 'effects' : 'micro',
      tone: 'cyan',
    });
  }

  // 6. Samples and aging
  for (const ls of lossList) {
    byCat.samples.push({
      uid: 'aging:' + ls.id,
      cat: 'samples',
      kind: 'aging',
      get units() { return (((window.S88App || {}).AGING || []).find(x => x.id === ls.id) || {}).units; },
      id: ls.id,
      name: (AGING_CHAINS.find(x => x.id === ls.id) || ls).title, title: msg('sys-aging',{name:String(ls.title || ls.id).toUpperCase()}),
      badge: 'AGING',
      sub: 'Generation-loss FX chain',
      about: String(ls.about || 'Double-click to apply this aging chain to the active track.'),
      path: '',
      tone: 'red',
    });
  }
  const cds = Array.isArray(src.localSampleCds) ? src.localSampleCds : [];
  for (const cd of cds) {
    const cn = (cd && typeof cd === 'object') ? String(cd.name || cd.id || cd.dir || 'CD') : String(cd);
    byCat.samples.push({
      uid: 'samplecd:' + cn,
      cat: 'samples',
      kind: 'sample_cd',
      id: cn,
      title: cn.toUpperCase(),
      badge: '90S CD',
      sub: 'Local Sample CD folder',
      about: msg('sys-modules-click-to-filter-and-audition-wav'),
      path: '',
      tone: 'amber',
    });
  }

  // 7. Video Scenes
  for (const pc of (idx.pictures || [])) {
    byCat.pictures.push({
      uid: 'pic:' + pc.id,
      cat: 'pictures',
      kind: 'picture',
      icon: pc.icon,
      gallery: pc.gallery,
      id: pc.id,
      name: String(pc.name || pc.id), title: String(pc.name || pc.id).toUpperCase(),
      badge: 'PICTURE',
      sub: 'Procedural SPL video scene',
      about: String(pc.about || ''),
      path: pc.path || '',
      splCat: 'pictures',
      tone: 'violet',
    });
  }

  // The pages of the Synth Book, by section (ui/spl/sounds)
  for (const s of idx.soundPages || []) for (const [key, name, sound, of = [], aliases = []] of s.pages) byCat.learn.push({ uid: `sound:${s.id}/${key}`, cat: 'learn', kind: 'sound_page', words: [sound, ...of, ...aliases], id: s.id + '/' + key, name, title: name.toUpperCase(), section: s.name, sectionId: s.id, about: s.about, tone: 'green' });

  // 8. Documents with cells that run (ui/docs, doc-cells-plane.js)
  byCat.docs = (sources.docs || (root.S88DocPage && root.S88DocPage.index) || []).map(d => ({ uid: 'doc:' + d.name, cat: 'docs', kind: 'doc', id: d.name, name: String(d.title), group: d.group, cells: d.cells, title: String(d.title).toUpperCase(), badge: String(d.group || 'DOC').toUpperCase(),
    sub: (d.number ? 'Chapter ' + d.number : 'Chapter') + (d.cells ? ', ' + d.cells + (d.cells === 1 ? ' example' : ' examples') + ' to run' : ''), about: d.about, path: 'docs/' + (d.path || d.name) + '.md', splCat: 'docs', tone: 'blue' }));

  const all = [
    ...byCat.docs,
    ...byCat.room, ...byCat.studios, ...byCat.songs, ...byCat.genres, ...byCat.learn,
    ...byCat.racks, ...byCat.samples, ...byCat.pictures,
  ];
  return { byCat, all };
}

root.S88SysModules = { BUILTIN_GENRES, AGING_CHAINS, buildCatalog };
})(typeof window !== 'undefined' ? window : globalThis);
