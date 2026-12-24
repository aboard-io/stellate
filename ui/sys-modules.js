// STELLATE 88 — Unified SYS MODULES Browser & Interactive App Host
// Consolidates Hub, Studios, Labs, Tutorials, Learn, Ear Lab, Manual, Samples,
// Racks, Micro-FX, Genres, and Video Pictures inside the SYS drawer.
(function (root) {
'use strict';

// (the kinds as buildCatalog files them. How they stand on the page, and the groups in each, is ui/kit/shelf.js's TREE)
// the old manual's chapters (ui/manual) and the document that has taken each one's place: its address leads there
const MANUAL_DOCS = {
  arrange: 'timeline', audio: 'live', band: 'genres', chip: 'chips', chords: 'chords', cubes: 'cubes', design: 'effects', doomed: 'effects-rack',
  driver: 'chips', files: 'files', genre: 'genres', library: 'effects-rack', machine: 'first-song', memory: 'memory', mix: 'mixing', mod: 'modulation',
  notes: 'notes', paint: 'pictures', sample: 'samples', sound: 'sound', studios: 'live', table: 'cubes', vid: 'video',
};
const CONTENTS = { kind: 'doc', id: '', title: 'MANUAL', badge: 'MANUAL' };
/** the document in place of a chapter ('manual:mix', 'mix', 'mix.json'), or '' */
const manualDoc = id => MANUAL_DOCS[String(id || '').replace(/^manual:|\.json$/g, '')] || '';

const BUILTIN_GENRES = [
  { id: 'house', name: 'House', bpm: 124, scale: 'MINOR', family: 'ELECTRONIC', about: 'Four-on-the-floor kick, off-beat hats, warm minor 7th stabs.' },
  { id: 'acid-house', name: 'Acid House', bpm: 128, scale: 'MINOR', family: 'ELECTRONIC', about: 'Squelchy resonant 303 bassline twisting over punchy drums.' },
  { id: 'boom-bap', name: 'Boom Bap', bpm: 92, scale: 'MINOR', family: 'HIP-HOP', about: 'Swung breakbeat, deep sub bass, dusty jazz tine EP chords.' },
  { id: 'dub', name: 'Dub Reggae', bpm: 78, scale: 'MINOR', family: 'DUB', about: 'One-drop space, skank chords, long tape echo throws.' },
  { id: 'dnb', name: 'Drum & Bass', bpm: 172, scale: 'MINOR', family: 'BREAKBEAT', about: 'Fast chopped breaks over rolling sub and reese bass.' },
  { id: 'electro', name: 'Electro', bpm: 126, scale: 'MINOR', family: 'ELECTRONIC', about: 'Broken syncopated 808 beats and robotic FM arpeggios.' },
  { id: 'techno', name: 'Techno', bpm: 132, scale: 'MINOR', family: 'ELECTRONIC', about: 'Hypnotic warehouse pulse, industrial textures, driving rumble.' },
  { id: 'jazz', name: 'Jazz', bpm: 118, scale: 'DORIAN', family: 'ACOUSTIC', about: 'Swing ride cymbal, walking bass, extended 9th/13th voicings.' },
  { id: 'funk', name: 'Funk', bpm: 108, scale: 'MIXOLYDIAN', family: 'GROOVE', about: 'Tight syncopated snare, slap bass pocket, brass stabs.' },
  { id: 'ambient', name: 'Ambient', bpm: 74, scale: 'LYDIAN', family: 'EXPERIMENTAL', about: 'Slow evolving pads, long reverb tails, sparse harmonic drift.' },
  { id: 'synthwave', name: 'Synthwave', bpm: 110, scale: 'MINOR', family: 'RETRO', about: 'Gated snare, arpeggiated analog bass, bright nostalgic leads.' },
  { id: 'lofi', name: 'Lo-Fi Beats', bpm: 82, scale: 'MAJOR', family: 'HIP-HOP', about: 'Warm tape wow, soft dusty drums, relaxed seventh chords.' },
];

// what each puts on the track (ui/browse.js puts it there)
const AGING_CHAINS = [ // (the inserts each is: S88App.AGING, ui/os/app/mix.js)
  { id: 'tape', title: 'TAPE', about: 'Warm saturation, wow/flutter, gentle high roll-off & hiss.' },
  { id: 'film', title: 'FILM', about: 'Optical soundtrack compression, flutter & nostalgic grain.' },
  { id: 'disc', title: 'DISC', about: 'Vinyl crackle, warm bass contour & subtle surface noise.' },
  { id: 'digital', title: 'DIGITAL', about: 'Early 12-bit sampler grit, aliasing & punchy crunch.' },
  { id: 'machines', title: 'MACHINES', about: 'Analog desk coloration & soft transformer drive.' },
  { id: 'motion', title: 'MOTION', about: 'Drifting chorus modulation & tape wobble.' },
  { id: 'room', title: 'ROOM', about: 'Natural studio ambience & acoustic air.' },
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
  if (s === 'cubes') return 'CUBE';
  if (['dub-cartridge', 'perform-desk', 'synth-drop-lab', 'harmony-lab', 'tonnetz-lattice', 'chord-compass', 'gravity-arp', 'pendulum-clock', 'life-sequencer', 'pocket-canvas', 'bandstand-live'].includes(s)) return 'SDK';
  if (['acid-line', 'breaks-resample', 'build-instrument', 'cabinet', 'east-coast', 'horns', 'piano-pedals', 'sing-a-line', 'west-200', 'west-coast'].includes(s)) return 'RACK';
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
  const manualList = Array.isArray(src.manual) ? src.manual : [];
  const lossList = Array.isArray(idx.loss) && idx.loss.length ? idx.loss : AGING_CHAINS;

  const byCat = {
    studios: [],
    songs: [],
    genres: [],
    learn: [],
    racks: [],
    samples: [],
    pictures: [],
    manual: [],
  };

  // 0. The Eurorack builder
  const eurorackEntry = {
    uid: 'sys:eurorack',
    cat: 'studios',
    kind: 'eurorack',
    id: 'eurorack',
    title: 'EURORACK',
    badge: 'RACK',
    sub: 'Build a modular in a case of your own',
    about: 'Choose a case, put modules in it, patch them with cords, and play it from a track. Fifty modules, and your own in SPL.',
    path: '',
    splCat: 'racks',
    tone: 'red',
  };
  byCat.studios.push(eurorackEntry);
  byCat.racks.unshift(Object.assign({}, eurorackEntry, { cat: 'racks' }));

  // 1. Studios & Experimental Labs
  for (const app of labs) {
    if (!app || app.id === 'gallery') continue;
    byCat.studios.push({
      uid: 'lab:' + app.id,
      cat: 'studios',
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

  // (Loss has no script of its own: it records the other loops)
  byCat.studios.push({
    uid: 'studio:loss', cat: 'studios', kind: 'studio', icon: 'studioLoss', id: 'loss',
    name: 'Loss', title: 'LOSS', badge: 'LOOP',
    sub: 'Four loops', about: 'Record a song into four loops and listen as each copy changes.',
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
      about: 'Saved custom genre profile (' + (cg.family || 'CUSTOM') + ').',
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
        path: 'spl/genres/' + String(rawG.name).trim().toLowerCase().replace(/[^a-z0-9 ]/g, '_').replace(/ /g, '-') + '.spl', // (tools/genres.js names them)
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
    byCat.learn.push({uid:'learn:'+id,cat:'learn',kind:'learn_studio',id,name,title:name.toUpperCase(),badge:'ROOM',sub,about:sub+' · Practise at your own speed with a MIDI keyboard.',tone:'green'});
  byCat.learn.push({uid:'learn:sight',cat:'learn',kind:'learn_studio',id:'sight',name:'Piano sight-reading',
    title:'PIANO SIGHT-READING',badge:'ROOM',sub:'Play a moving score',about:'Practise piano with MIDI at 1 bpm up to performance tempo.',tone:'green'});
  byCat.learn.push({uid:'learn:notation',cat:'learn',kind:'learn_studio',id:'notation',name:'Read music',
    title:'READ MUSIC',badge:'ROOM',sub:'Notation and quizzes',about:'Read treble and bass clefs, rhythm, rests, accidentals and chords.',tone:'green'});
  byCat.learn.push({uid:'learn:theory', cat:'learn', kind:'learn_studio', id:'theory', name:'Build a chord',
    title:'BUILD A CHORD', badge:'ROOM', sub:'Intervals and chords', about:'Build intervals, triads, inversions and sevenths by hand and ear.', tone:'violet'});
  byCat.learn.push({uid:'learn:first', cat:'learn', kind:'learn_studio', id:'first', name:'Write my first song',
    title:'WRITE MY FIRST SONG', badge:'ROOM', sub:'One note to a whole song', about:'Choose a genre and write a melody, chords, bass and contrasting sections.', tone:'green'});
  for (const c of courses) {
    byCat.learn.push({
      uid: 'course:' + c.id,
      cat: 'learn',
      kind: 'course',
      id: c.id,
      name: String(c.title || c.id), title: String(c.title || c.id).toUpperCase(),
      badge: 'COURSE',
      sub: 'Guided SPL music course',
      about: 'Interactive lessons with live keyboard/grid checks and model answers.',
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
      title: 'CHORDS STUDIO',
      badge: 'ROOM',
      sub: 'Interactive progression builder',
      about: 'Hands-on diatonic chord room with progression playback.',
      path: 'spl/studios/chords.spl',
      splCat: 'studios',
      tone: 'violet',
    },
    {
      uid: 'learn:form',
      cat: 'learn',
      kind: 'learn_studio',
      id: 'form',
      title: 'SONG FORM STUDIO',
      badge: 'ROOM',
      sub: 'Interactive song structure builder',
      about: 'Arrange verses, choruses, bridges, and energy arcs.',
      path: 'spl/studios/form.spl',
      splCat: 'studios',
      tone: 'violet',
    },
    {
      uid: 'learn:ear',
      cat: 'learn',
      kind: 'ear',
      id: 'ear',
      title: 'EAR LAB',
      badge: 'EAR',
      sub: 'Guided interval & chord trainer',
      about: 'Train intervals, triads, and chord progressions by ear.',
      path: 'spl/studios/ear.spl',
      splCat: 'studios',
      tone: 'cyan',
    },
    {
      uid: 'learn:cof',
      cat: 'learn',
      kind: 'cof',
      id: 'cof',
      title: 'CIRCLE OF FIFTHS & TONNETZ',
      badge: 'HARMONY',
      sub: 'Interactive harmonic wheel & lattice',
      about: 'Open the full Circle of Fifths, Tonnetz lattice, and voice-leading editor.',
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
      path: rk.path || '',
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
      units: (((window.S88App || {}).AGING || []).find(x => x.id === ls.id) || {}).units,
      id: ls.id,
      name: (AGING_CHAINS.find(x => x.id === ls.id) || ls).title, title: String(ls.title || ls.id).toUpperCase() + ' AGING',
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
      about: 'Click to filter and audition WAV samples from this CD.',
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

  // 8. Owner's Manual
  for (const m of manualList) {
    byCat.manual.push({
      uid: 'manual:' + m.id,
      cat: 'manual',
      kind: 'manual',
      id: m.id,
      name: String(m.title || m.id), title: String(m.title || m.id).toUpperCase(),
      badge: 'MANUAL',
      sub: 'Chapter of the manual',
      about: 'What each icon in the machine is a picture of, by where it is used.',
      path: 'manual/' + (m.file || (m.id + '.json')),
      splCat: 'manual',
      tone: 'blue',
    });
  }

  // 9. Documents with cells that run (ui/docs, doc-cells-plane.js)
  byCat.docs = (sources.docs || (root.S88DocPage && root.S88DocPage.index) || []).map(d => ({ uid: 'doc:' + d.name, cat: 'docs', kind: 'doc', id: d.name, name: String(d.title), group: d.group, cells: d.cells, title: String(d.title).toUpperCase(), badge: String(d.group || 'DOC').toUpperCase(),
    sub: (d.number ? 'Chapter ' + d.number : 'Chapter') + (d.cells ? ', ' + d.cells + (d.cells === 1 ? ' example' : ' examples') + ' to run' : ''), about: d.about, path: 'docs/' + (d.path || d.name) + '.md', splCat: 'docs', tone: 'blue' }));

  const all = [
    ...byCat.docs,
    ...byCat.studios, ...byCat.songs, ...byCat.genres, ...byCat.learn,
    ...byCat.racks, ...byCat.samples, ...byCat.pictures, ...byCat.manual,
  ];
  return { byCat, all };
}

root.S88SysModules = { BUILTIN_GENRES, MANUAL_DOCS, manualDoc, AGING_CHAINS, buildCatalog };
})(typeof window !== 'undefined' ? window : globalThis);
