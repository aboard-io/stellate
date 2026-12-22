// STELLATE 88 — Unified SYS MODULES Browser & Interactive App Host
// Consolidates Hub, Studios, Labs, Tutorials, Learn, Ear Lab, Manual, Samples,
// Racks, Micro-FX, Genres, and Video Pictures inside the SYS drawer.
(function (root) {
'use strict';

// (the kinds as buildCatalog files them. How they stand on the page, and the groups in each, is ui/kit/shelf.js's TREE)
const CATEGORIES = [
  { id: 'all', label: 'ALL', badge: 'ALL' },
  { id: 'docs', label: 'DOCS TO PLAY', badge: 'DOC' },
  { id: 'studios', label: 'STUDIOS & LABS', badge: 'APP' },
  { id: 'songs', label: 'SONGS & PIECES', badge: 'MUS' },
  { id: 'genres', label: 'GENRES', badge: 'GNR' },
  { id: 'learn', label: 'LEARN & TUTS', badge: 'EDU' },
  { id: 'racks', label: 'RACKS & FX', badge: 'DSP' },
  { id: 'samples', label: 'SAMPLES & AGING', badge: 'SMP' },
  { id: 'pictures', label: 'VIDEO SCENES', badge: 'VID' },
  { id: 'manual', label: 'MANUAL', badge: 'DOC' },
];

// the old manual's chapters (ui/manual) and the document that has taken each one's place: its address leads there
const MANUAL_DOCS = {
  arrange: 'timeline', audio: 'live', band: 'genres', chip: 'chips', chords: 'chords', cubes: 'cubes', design: 'effects', doomed: 'effects-rack',
  driver: 'chips', files: 'files', genre: 'genres', library: 'effects-rack', machine: 'first-song', memory: 'memory', mix: 'mixing', mod: 'modulation',
  notes: 'notes', paint: 'pictures', sample: 'samples', sound: 'sound', studios: 'live', table: 'cubes', vid: 'video',
};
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

// what each puts on the track (hub_apply_loss in spl-ui.js puts it there; the Library draws it)
const AGING_CHAINS = [
  { id: 'tape', title: 'TAPE', about: 'Warm saturation, wow/flutter, gentle high roll-off & hiss.',
    units: [{ type: 'DRIVE', on: true, mix: 65, p: [38, 46, 30, 72] }, { type: 'FILTER', on: true, mix: 55, p: [62, 18, 20, 40] }] },
  { id: 'film', title: 'FILM', about: 'Optical soundtrack compression, flutter & nostalgic grain.',
    units: [{ type: 'CRUSHER', on: true, mix: 45, p: [72, 48, 28, 52] }, { type: 'FILTER', on: true, mix: 60, p: [54, 24, 10, 28] }] },
  { id: 'disc', title: 'DISC', about: 'Vinyl crackle, warm bass contour & subtle surface noise.',
    units: [{ type: 'CRUSHER', on: true, mix: 52, p: [64, 58, 32, 48] }, { type: 'DRIVE', on: true, mix: 40, p: [28, 50, 18, 70] }] },
  { id: 'digital', title: 'DIGITAL', about: 'Early 12-bit sampler grit, aliasing & punchy crunch.',
    units: [{ type: 'CRUSHER', on: true, mix: 70, p: [38, 32, 22, 65] }] },
  { id: 'machines', title: 'MACHINES', about: 'Analog desk coloration & soft transformer drive.',
    units: [{ type: 'CHOPPER', on: true, mix: 35, p: [45, 35, 18, 20] }, { type: 'DRIVE', on: true, mix: 55, p: [52, 40, 45, 68] }] },
  { id: 'motion', title: 'MOTION', about: 'Drifting chorus modulation & tape wobble.',
    units: [{ type: 'AUTOPAN', on: true, mix: 65, p: [32, 58, 25, 40] }, { type: 'FILTER', on: true, mix: 45, p: [66, 34, 48, 52] }] },
  { id: 'room', title: 'ROOM', about: 'Natural studio ambience & acoustic air.',
    units: [{ type: 'COMPRESSOR', on: true, mix: 70, p: [56, 48, 32, 64] }, { type: 'FILTER', on: true, mix: 40, p: [68, 12, 10, 20] }] },
];

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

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

  // 0. Built-in Component Library
  byCat.studios.push({
    uid: 'sys:components',
    cat: 'studios',
    kind: 'components',
    id: 'components',
    title: 'COMPONENT LIBRARY',
    badge: 'UI',
    sub: 'Live ui-prim.spl design system & playground',
    about: 'Interactive catalog of all 7 Stellate 88 primitives, 32 geometric icons, 4 themes, 7 hardware FX families, Wavecube, ADSR, 4-band EQ, LFO sync, mirrored mix strips & SPL playground.',
    path: 'spl/libraries/ui-prim.spl',
    splCat: 'ui',
    tone: 'violet',
  });

  // 0b. Built-in STELLATE RACK — Scrollable Eurorack Studio
  const eurorackEntry = {
    uid: 'sys:eurorack',
    cat: 'studios',
    kind: 'eurorack',
    id: 'eurorack',
    title: 'STELLATE RACK · EURORACK STUDIO',
    badge: 'RACK',
    sub: 'Scrollable semi-modular rack (DRUM-88, POLY-SUB 88, MONO-32, ACID BOX, BOOM BOX)',
    about: 'Vertically scrollable Eurorack studio with distinct module colorways, live SVG patch cables, Tab rear-patchbay flip, polyrhythm Just-Intonation subharmonics, and Commit to Song.',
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
  byCat.learn.push({
    uid: 'learn:fux',
    cat: 'learn',
    kind: 'fux',
    id: 'fux',
    title: 'FUX COUNTERPOINT STUDIO',
    badge: 'FUX',
    sub: 'Interactive two-voice counterpoint workbench',
    about: 'Write 1st–4th species counterpoint over a cantus firmus with live voice-leading checks.',
    path: 'spl/courses/counterpoint.spl',
    splCat: 'courses',
    tone: 'amber',
  });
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
      about: String(t.about || 'Guided interactive song-building tutorial.'),
      path: t.path || ('tutorials/' + t.id + '.json'),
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
      units: (AGING_CHAINS.find(x => x.id === ls.id) || {}).units,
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
      badge: 'VSE-88',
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

  // 9. Documents with cells that run (ui/docs, doc-page.js)
  byCat.docs = (sources.docs || (root.S88DocPage && root.S88DocPage.index) || []).map(d => ({ uid: 'doc:' + d.name, cat: 'docs', kind: 'doc', id: d.name, name: String(d.title), title: String(d.title).toUpperCase(), badge: String(d.group || 'DOC').toUpperCase(), group: d.group, cells: d.cells,
    sub: d.cells + ' cells to run and change', about: d.about, path: 'docs/' + d.name + '.md', splCat: 'docs', tone: 'blue' }));

  const all = [
    ...byCat.docs,
    ...byCat.studios, ...byCat.songs, ...byCat.genres, ...byCat.learn,
    ...byCat.racks, ...byCat.samples, ...byCat.pictures, ...byCat.manual,
  ];
  return { byCat, all };
}

function filterItems(items, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return Array.isArray(items) ? items : [];
  return (items || []).filter(it => {
    const hay = [it.title, it.id, it.badge, it.sub, it.about, it.cat].join(' ').toLowerCase();
    return hay.includes(q);
  });
}

// the System Browser reads SPL, so only SPL is offered to it
const isSpl = path => /\.spl$/.test(String(path || ''));

function classifyAction(item) {
  if (!item) return 'none';
  if (item.kind === 'lab') return 'workspace_lab';
  if (item.kind === 'studio' || item.kind === 'rack') return 'workspace_room';
  if (item.kind === 'fux') return 'workspace_fux';
  if (item.kind === 'course') return 'workspace_course';
  if (item.kind === 'tutorial') return 'workspace_tutorial';
  if (item.kind === 'learn_studio') return 'workspace_learn_studio';
  if (item.kind === 'ear') return 'workspace_ear';
  if (item.kind === 'manual') return 'workspace_manual';
  if (item.kind === 'doc') return 'workspace_doc';
  if (item.kind === 'cof') return 'open_cof';
  if (item.kind === 'song') return 'load_song';
  if (item.kind === 'components') return 'open_components';
  if (item.kind === 'eurorack') return 'open_eurorack';
  if (item.kind === 'repertoire') return 'run_spl_music';
  if (item.kind === 'genre' || item.kind === 'custom_genre') return 'use_genre';
  if (item.kind === 'micro') return 'install_micro';
  if (item.kind === 'aging') return 'apply_aging';
  if (item.kind === 'picture') return 'workspace_picture';
  if (item.kind === 'sample_cd') return 'filter_samples';
  return 'inspect';
}

// ============================================================================
// RUNTIME STATE & DOM MOUNTING
// ============================================================================
const runtime = {
  cat: 'studios',
  query: '',
  selUid: '',
  workspace: null, // { type, id, title, badge, path, splCat }
  lastMountKey: '',
  manualChapter: 'icons',
  docAt: '', // (the heading or the cell of the open document that the address names)
  genresCatalog: null,
  genresLoading: false,
};

function stopAll() {
  if (root.S88DocPage) root.S88DocPage.stop();
  if (root.S88StudioLabs && root.S88StudioLabs.stopAll) root.S88StudioLabs.stopAll();
  if (root.S88StudioRunner && root.S88StudioRunner.stopAll) root.S88StudioRunner.stopAll();
  if (root.S88Eurorack && root.S88Eurorack.stopAll) root.S88Eurorack.stopAll();
  if (root.S88MachineFrame) root.S88MachineFrame.close();
  if (root.S88SysPreviews && root.S88SysPreviews.stopAudition) root.S88SysPreviews.stopAudition();
}

function ensureGenresLoaded(container, host) {
  if (runtime.genresCatalog || runtime.genresLoading) return;
  if (!root.S88SysPreviews || !root.S88SysPreviews.loadGenresCatalog) return;
  runtime.genresLoading = true;
  root.S88SysPreviews.loadGenresCatalog().then(list => {
    runtime.genresLoading = false;
    if (Array.isArray(list) && list.length) {
      runtime.genresCatalog = list;
      runtime.lastMountKey = '';
      if (container && !runtime.workspace) mount(container, host, { force: true });
    }
  }).catch(() => { runtime.genresLoading = false; });
}

function launchItem(item, host, container) {
  if (!item) return;
  const act = classifyAction(item);
  if (act === 'workspace_lab' || act === 'workspace_room' || act === 'workspace_fux' ||
      act === 'workspace_course' || act === 'workspace_tutorial' || act === 'workspace_picture' || act === 'workspace_learn_studio' ||
      act === 'workspace_ear' || act === 'workspace_manual' || act === 'workspace_doc') {
    if (act === 'workspace_doc') runtime.docAt = '';
    stopAll();
    runtime.workspace = {
      type: act,
      id: item.id,
      title: item.title,
      badge: item.badge || 'APP',
      path: item.path || '',
      splCat: item.splCat || 'studios',
    };
    if (act === 'workspace_manual') runtime.manualChapter = item.id;
    if (host && host.onWorkspaceOpen) host.onWorkspaceOpen(runtime.workspace);
    if (container) mount(container, host, { force: true });
    return;
  }
  if (act === 'open_components') {
    if (host && host.openComponents) host.openComponents();
  } else if (act === 'open_eurorack') {
    if (host && host.openEurorack) host.openEurorack();
  } else if (act === 'open_cof') {
    if (host && host.openCof) host.openCof();
  } else if (act === 'load_song') {
    if (host && host.loadSong) host.loadSong(item.file, item.title);
  } else if (act === 'run_spl_music') {
    if (host && host.runSplAsMusic) host.runSplAsMusic(item.path, item.title);
  } else if (act === 'use_genre') {
    if (host && host.useGenre) host.useGenre(item);
  } else if (act === 'install_micro') {
    if (host && host.installMicro) host.installMicro(item.id, item.file, item.title);
  } else if (act === 'apply_aging') {
    if (host && host.applyAging) host.applyAging(item.id);
  } else if (act === 'filter_samples') {
    if (host && host.selectSampleCd) host.selectSampleCd(item.id);
    runtime.cat = 'samples';
    if (container) mount(container, host, { force: true });
  }
}

function renderWorkspace(container, host) {
  const ws = runtime.workspace;
  runtime.lastMountKey = 'ws|' + ws.type + '|' + ws.id;
  const hasSpl = isSpl(ws && ws.path);
  const hdr = `
    <div class="sys-ws-bar">
      <button type="button" class="p-btn" data-sys-ws="back">← LIBRARY</button>
      <span class="sr-kind-badge">${esc(ws.badge || 'APP')}</span>
      <span class="sys-ws-title">${esc(ws.title)}</span>
      <span class="raw-spacer"></span>
      ${hasSpl ? `<button type="button" class="p-btn t-amber" data-sys-ws="spl">EDIT SPL IN SYSTEM</button>` : ''}
    </div>`;
  container.innerHTML = `<div class="sys-ws-wrap">${hdr}<div id="sys-modules-app-host" class="sys-ws-host"></div></div>`;

  container.querySelector('[data-sys-ws="back"]').addEventListener('click', () => {
    stopAll();
    runtime.workspace = null;
    if (host && host.onWorkspaceClose) host.onWorkspaceClose();
    mount(container, host, { force: true });
  });
  const splBtn = container.querySelector('[data-sys-ws="spl"]');
  if (splBtn) {
    splBtn.addEventListener('click', () => {
      stopAll();
      if (host && host.openInSystem) host.openInSystem(ws.path, ws.title, ws.splCat || 'studios', ws.id);
    });
  }

  const stage = container.querySelector('#sys-modules-app-host');
  if (!stage) return;

  if (ws.type === 'workspace_lab' && root.S88StudioLabs) {
    const sHost = host && host.makeStudioHost ? host.makeStudioHost() : {};
    sHost.setApp = appId => {
      if (appId === 'gallery') {
        stopAll();
        runtime.workspace = null;
        mount(container, host, { force: true });
      } else {
        runtime.workspace = Object.assign({}, ws, { id: appId, name: String(appId), title: String(appId).toUpperCase() });
        renderWorkspace(container, host);
      }
    };
    root.S88StudioLabs.mountStudioStage(stage, ws.id, sHost);
  } else if (ws.type === 'workspace_room' && root.S88StudioRunner) {
    const sHost = host && host.makeStudioHost ? host.makeStudioHost() : {};
    sHost.setApp = appId => {
      if (appId === 'gallery') {
        stopAll();
        runtime.workspace = null;
        mount(container, host, { force: true });
      }
    };
    root.S88StudioRunner.mountRoom(stage, { id: ws.id, path: ws.path, title: ws.title, source: ws.source || '' }, sHost);
  } else if (ws.type === 'workspace_fux' && root.S88Learn) {
    const lHost = host && host.makeLearnHost ? host.makeLearnHost() : {};
    const hasCourse = !!(root.S88Learn.state && root.S88Learn.state.courses && root.S88Learn.state.courses.counterpoint && root.S88Learn.state.courses.counterpoint.phases && root.S88Learn.state.courses.counterpoint.phases.length);
    if (hasCourse) root.S88Learn.mountFuxStage(stage, lHost);
    else {
      stage.innerHTML = '<div class="raw-note-txt">Loading Fux Counterpoint Studio…</div>';
      if (host && host.ensureCourse) host.ensureCourse('counterpoint', () => {
        if (runtime.workspace && runtime.workspace.type === 'workspace_fux') root.S88Learn.mountFuxStage(stage, lHost);
      });
    }
  } else if (ws.type === 'workspace_course' && root.S88Learn) {
    const lHost = host && host.makeLearnHost ? host.makeLearnHost() : {};
    const cid = ws.id;
    const hasCourse = !!(root.S88Learn.state && root.S88Learn.state.courses && root.S88Learn.state.courses[cid] && root.S88Learn.state.courses[cid].phases && root.S88Learn.state.courses[cid].phases.length);
    const mountC = () => root.S88Learn.mountCourseStage(stage, cid, 0, lHost);
    if (hasCourse) mountC();
    else {
      stage.innerHTML = '<div class="raw-note-txt">Loading course…</div>';
      if (host && host.ensureCourse) host.ensureCourse(cid, () => {
        if (runtime.workspace && runtime.workspace.type === 'workspace_course' && runtime.workspace.id === cid) mountC();
      });
    }
  } else if (ws.type === 'workspace_learn_studio' && root.S88Learn) {
    const lHost = host && host.makeLearnHost ? host.makeLearnHost() : {};
    root.S88Learn.mountStudiosStage(stage, ws.id, lHost);
  } else if (ws.type === 'workspace_tutorial') {
    mountTutorial(stage, ws, host);
  } else if (ws.type === 'workspace_picture') {
    if (root.S88MachineFrame) root.S88MachineFrame.mount(stage, { kind: 'picture', id: ws.id, title: ws.title, about: 'The script draws it. Edit the script to change it.' },
      { source: () => host.openInSystem('spl/pictures/' + ws.id + '.spl', ws.title, 'pictures', ws.id) });
  } else if (ws.type === 'workspace_ear') {
    mountEarTrainer(stage, host);
  } else if (ws.type === 'workspace_doc' && root.S88DocPage) {
    root.S88DocPage.mount(stage, ws.id, Object.assign({ at: runtime.docAt }, host && host.makeStudioHost ? host.makeStudioHost() : {}));
  } else if (ws.type === 'workspace_manual') {
    mountManualReader(stage, ws.id, host);
  }
}

/** a tutorial, on the machine it teaches: it watches each step being done */
function mountTutorial(stage, ws, host) {
  if (!root.S88MachineFrame) return;
  const sHost = host && host.makeStudioHost ? host.makeStudioHost() : {};
  root.S88MachineFrame.mount(stage, { kind: 'tutorial', id: ws.id, title: ws.title, about: 'Follow the steps on the screen. It watches what you do.' },
    { keep: sHost.keepSong, source: () => host.openInSystem('tutorials/' + ws.id + '.json', ws.title, 'tutorials', ws.id) });
}

function mountEarTrainer(stage, host) {
  const paint = () => {
    const st = (host && host.getEarState) ? host.getEarState() : { prompt: '', opts: [], score: 0, streak: 0, feedback: '' };
    const btns = (st.opts || []).map(lbl => `<button type="button" class="p-btn t-cyan" data-ear-ans="${esc(lbl)}">${esc(lbl)}</button>`).join('');
    stage.innerHTML = `
      <div class="raw-card sys-ear-wrap">
        <div class="raw-card-title">EAR LAB · SCORE ${st.score || 0} · STREAK ${st.streak || 0}</div>
        <div class="raw-learn-prose">${esc(st.prompt || 'Click PLAY QUESTION and pick the matching interval or triad.')}</div>
        <div class="raw-cluster">
          <button type="button" class="p-btn t-green" data-ear-act="play">▶ PLAY QUESTION</button>
          <button type="button" class="p-btn t-amber" data-ear-act="new">NEW QUESTION</button>
        </div>
        <div class="raw-cluster">${btns}</div>
        ${st.feedback ? `<div class="raw-badge">${esc(st.feedback)}</div>` : ''}
      </div>`;
    stage.querySelectorAll('[data-ear-act]').forEach(b => b.addEventListener('click', () => {
      if (host && host.earAction) host.earAction(b.getAttribute('data-ear-act'), '');
      setTimeout(paint, 60);
    }));
    stage.querySelectorAll('[data-ear-ans]').forEach(b => b.addEventListener('click', () => {
      if (host && host.earAction) host.earAction('answer', b.getAttribute('data-ear-ans'));
      setTimeout(paint, 60);
    }));
  };
  paint();
}

// the machine's drawn icons (os/toolkit/iconsvg.js), read when the chapter that shows them opens
let iconsWait = null;
const iconSvgs = () => iconsWait || (iconsWait = fetch('os/toolkit/iconsvg.js').then(r => r.text()).then(t => { const box = { S88G: {} }; new Function('window', t)(box); return box.S88G.SVG; }).catch(() => null));
function iconSvg(set, name) {
  const e = set && set.icons && set.icons[name];
  if (!e) return '';
  const ink = k => (k === 0 ? 'none' : k === 1 ? 'currentColor' : k === 2 ? e.a : e.c[k - 3]);
  return `<svg class="raw-man-icon" viewBox="0 0 ${set.v} ${set.v}" aria-hidden="true">${e.p.map(q => `<path d="${q[0]}" fill="${ink(q[1])}" stroke="${ink(q[2])}" stroke-width="${q[3]}" opacity="${q[4]}"${q[5] ? ' fill-rule="evenodd"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`).join('')}</svg>`;
}

function mountManualReader(stage, chapterId, host) {
  const list = (host && host.getSources && host.getSources().manual) || [];
  let curId = chapterId || (list[0] && list[0].id) || 'icons';
  let blocks = [], svgs = null;
  const load = async id => {
    curId = id;
    runtime.manualChapter = id;
    const ch = list.find(x => x.id === id) || { id, file: id + '.json', title: id.toUpperCase() };
    try {
      const r = await fetch('manual/' + (ch.file || (id + '.json')));
      const data = await r.json();
      if (root.S88Learn && root.S88Learn.parseManualJson) {
        blocks = root.S88Learn.parseManualJson(data);
      } else {
        blocks = [{ kind: 'h1', text: data.title || id }, { kind: 'p', text: data.lead || '' }];
      }
      if (blocks.some(b => b.kind === 'icon_list')) svgs = await iconSvgs();
    } catch (_) {
      blocks = [{ kind: 'h1', text: id.toUpperCase() }, { kind: 'p', text: 'Could not load chapter.' }];
    }
    paint();
  };
  const paint = () => {
    const idx = Math.max(0, list.findIndex(x => x.id === curId));
    const prev = idx > 0 ? list[idx - 1] : null;
    const next = idx < list.length - 1 ? list[idx + 1] : null;
    const toc = list.map(ch =>
      `<button type="button" class="raw-man-toc-item${ch.id === curId ? ' active' : ''}" data-man-id="${esc(ch.id)}">${esc(ch.title || ch.id)}</button>`
    ).join('');
    const body = blocks.map(b => {
      const t = b.txt != null ? b.txt : (b.text != null ? b.text : '');
      if (b.kind === 'title' || b.kind === 'h1') return `<h1 class="raw-man-h1">${esc(t)}</h1>`;
      if (b.kind === 'section' || b.kind === 'h2') return `<h2 class="raw-man-section">${esc(t)}</h2>`;
      if (b.kind === 'lead') return `<p class="raw-man-lead">${esc(t)}</p>`;
      if (b.kind === 'note') return `<p class="raw-man-note">${esc(t)}</p>`;
      if (b.kind === 'area') return `<div class="raw-man-entry"><div class="raw-man-entry-hd"><span class="raw-man-entry-name">${esc(b.name || '')}</span>${b.where ? `<span class="raw-man-where">${esc(b.where)}</span>` : ''}</div>${t ? `<p class="raw-man-p">${esc(t)}</p>` : ''}</div>`;
      if (b.kind === 'howto') return `<div class="raw-man-howto">${b.title ? `<h3 class="raw-man-h3">${esc(b.title)}</h3>` : ''}<ol class="raw-man-steps">${(b.steps || []).map(st => `<li>${esc(st)}</li>`).join('')}</ol></div>`;
      if (b.kind === 'icon_list') return `<div class="raw-man-icons">${(b.items || []).map(ic => `<div class="raw-man-icon-row">${iconSvg(svgs, ic.name)}<span class="raw-man-icon-nm">${esc(ic.name || '')}</span><span class="raw-man-icon-desc">${esc(ic.desc || '')}</span></div>`).join('')}</div>`;
      return `<p class="raw-man-p">${esc(t)}</p>`;
    }).join('');
    stage.innerHTML = `
      <div class="raw-manual-layout">
        <aside class="raw-manual-toc"><div class="raw-man-toc-title">CONTENTS</div><div class="raw-man-toc-list">${toc}</div></aside>
        <article class="raw-manual-page">
          <div class="raw-man-body">${body || '<p class="raw-man-p">Loading chapter...</p>'}</div>
          <div class="raw-man-pager">
            ${prev ? `<button type="button" class="p-btn" data-man-id="${esc(prev.id)}">← ${esc(prev.title)}</button>` : '<span></span>'}
            ${next ? `<button type="button" class="p-btn t-amber" data-man-id="${esc(next.id)}">${esc(next.title)} →</button>` : '<span></span>'}
          </div>
        </article>
      </div>`;
    stage.querySelectorAll('[data-man-id]').forEach(b => b.addEventListener('click', () => load(b.getAttribute('data-man-id'))));
  };
  load(curId);
}

function mount(container, host, opts) {
  mountView(container, host, opts);
  if (root.S88SysModules.onView) root.S88SysModules.onView();
}

function mountView(container, host, opts) {
  if (!container) return;
  const force = !!(opts && opts.force);
  const sources = Object.assign({}, (host && host.getSources) ? host.getSources() : {});
  if (runtime.genresCatalog && !sources.genresCatalog) sources.genresCatalog = runtime.genresCatalog;
  const catalog = buildCatalog(sources);

  if (runtime.workspace) {
    const wkey = 'ws|' + runtime.workspace.type + '|' + runtime.workspace.id;
    if (!force && runtime.lastMountKey === wkey && container.querySelector('.sys-ws-wrap')) return;
    runtime.lastMountKey = wkey;
    renderWorkspace(container, host);
    return;
  }

  if (!runtime.genresCatalog) ensureGenresLoaded(container, host);
  runtime.lastMountKey = 'shelf';
  if (root.S88Shelf) root.S88Shelf.mount(container, { catalog, runtime, host, force, open: item => launchItem(item, host, container), changed: () => { if (root.S88SysModules.onView) root.S88SysModules.onView(); } });
}

// the module an address names (#/open/room/acid-line): what kind of workspace it opens, and its id
function findWorkspace(sources, type, id) {
  const want = String(id).toLowerCase();
  const it = buildCatalog(sources).all.find(x => classifyAction(x) === 'workspace_' + type && String(x.id).toLowerCase() === want);
  return it ? { type: 'workspace_' + type, id: it.id, title: it.title, badge: it.badge || 'APP', path: it.path || '', splCat: it.splCat || 'studios' } : null;
}

function openWorkspace(ws) {
  stopAll();
  runtime.workspace = ws;
  runtime.lastMountKey = '';
}

/** is there such a place in the Library (an address names it) */
const hasCategory = id => CATEGORIES.some(k => k.id === id) || !!(root.S88Shelf && root.S88Shelf.has(id));

function setCategory(cat) {
  runtime.cat = cat || 'studios';
  runtime.selUid = '';
  runtime.workspace = null;
  runtime.query = '';
  runtime.lastMountKey = '';
}

root.S88SysModules = {
  CATEGORIES,
  BUILTIN_GENRES,
  MANUAL_DOCS,
  manualDoc,
  AGING_CHAINS,
  buildCatalog,
  filterItems,
  classifyAction,
  mount,
  stopAll,
  openWorkspace,
  findWorkspace,
  onView: null, // (spl-ui.js's: what is shown here changed, so the page's address has)
  setCategory,
  hasCategory,
  runtime,
};
})(typeof window !== 'undefined' ? window : globalThis);
