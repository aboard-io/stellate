// Catalog family names and sound classification, shared with the song and Compose.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const KIND = { OSC: 2, FM: 3, FM4: 3, FM6: 3, TABLE: 4, VECTOR: 4, PD: 5, SHAPER: 5, SPECTRA: 6, ADD: 6, SPLICE: 6, WILD: 7, HAND: 7, CHAOS: 7, DRUM: 7, SAMPLE: 11, VOICE: 1, FORMANT: 1 };
/** [which of MADE, which of MODEL] a sound is */
function howMade(e, patchOf) {
  const i = e.item || {}, fam = e.family; if (i.kind === 'kits' || fam === 'Drum kits') return [10]; if (i.kind === 'gm') return [12]; if (i.kind === 'drones') return [9]; if (i.family === 'Wave cubes') return [4]; if (i.kind === 'programs') return [8];
  const p = patchOf(e), op = p && (root.S88?.layers?.(p) || p.ops || []).find(o => o && o.type && o.type !== 'OFF' && o.level !== 0), t = op && op.type;
  if (t === 'PIANO') return [0, 0]; if (t === 'STRUCK') return [0, fam === 'Keys' ? 0 : 6]; if (t === 'GUITAR' || t === 'PLUCK') return [0, 1]; if (t === 'WIND') return [0, 3]; if (t === 'BRASS') return [0, 4]; if (t === 'PHYS') return [0, fam === 'Strings' ? 2 : fam === 'Guitar' || fam === 'Bass' ? 1 : fam === 'Woodwind' ? 3 : 5]; if (t === 'BUILT' || t === 'NET') return [0, 7];
  if (t === 'WILD' && fam === 'Voice') return [1]; return [KIND[t] ?? 2];
}

const folderName = {
  'Pianos and keys': () => msg('folder-pianos-and-keys'),
  'Plucked strings': () => msg('folder-plucked-strings'),
  'Bowed strings': () => msg('folder-bowed-strings'),
  'Woodwind': () => msg('folder-woodwind'),
  'Brass': () => msg('folder-brass'),
  'Organs and reeds': () => msg('folder-organs-and-reeds'),
  'Struck bars and skins': () => msg('folder-struck-bars-and-skins'),
  'Built from parts': () => msg('folder-built-from-parts'),
  'Modelled instruments': () => msg('folder-modelled-instruments'),
  'Voices': () => msg('folder-voices'),
  'Analogue': () => msg('folder-analogue'),
  'FM': () => msg('folder-fm'),
  'Bent and shaped waves': () => msg('folder-bent-and-shaped-waves'),
  'Spectra and grains': () => msg('folder-spectra-and-grains'),
  'Creatures and chaos': () => msg('folder-creatures-and-chaos'),
  'Wave cubes': () => msg('folder-wave-cubes'),
  'Drones': () => msg('folder-drones'),
  'Drum kits': () => msg('folder-drum-kits'),
  'Sampled': () => msg('folder-sampled'),
  'Texture': () => msg('folder-texture'),
  'Keys': () => msg('folder-keys'),
  'Synth': () => msg('folder-synth'),
  'Mallets': () => msg('folder-mallets'),
  'Guitar': () => msg('folder-guitar'),
  'Voice': () => msg('folder-voice'),
  'Bass': () => msg('folder-bass'),
  'Strings': () => msg('folder-strings'),
  'Drums': () => msg('folder-drums'),
  'Labs': () => msg('folder-labs'),
  'Space and echo': () => msg('folder-space-and-echo'),
  'Pitch': () => msg('folder-pitch'),
  'Rhythm': () => msg('folder-rhythm'),
  'Dynamics': () => msg('folder-dynamics'),
  'Chains': () => msg('folder-chains'),
  'Aging': () => msg('folder-aging'),
  'Recordings': () => msg('folder-recordings'),
  'Operators': () => msg('folder-operators'),
  'Voice recipes': () => msg('folder-neuron-voices'),
  'Effect circuits': () => msg('folder-effect-circuits'),
  'Mangles': () => msg('folder-mangles'),
  'Grooves': () => msg('folder-grooves'),
  'Aging machines': () => msg('folder-aging-machines'),
  'Demo songs': () => msg('folder-demo-songs'),
  Films: () => msg('folder-films'),
  'Bands': () => msg('folder-bands'),
  Traditional: () => msg('folder-traditional'),
  'Piano sonatas': () => msg('folder-piano-sonatas'),
  'Bagatelles and other piano pieces': () => msg('folder-bagatelles'),
  Nocturnes: () => msg('folder-nocturnes'),
  Preludes: () => msg('folder-preludes'),
  'Songs Without Words': () => msg('folder-songs-without-words'),
  'Other works': () => msg('folder-other-works'),
  'Folk songs': () => msg('folder-folk-songs'),
  'Nursery rhymes': () => msg('folder-nursery-rhymes'),
  'Christmas carols': () => msg('folder-christmas-carols'),
  'Easy pieces': () => msg('folder-easy-pieces'),
  'First pieces': () => msg('folder-first-pieces'),
  'Songs of Japan': () => msg('folder-songs-of-japan'),
  Sonatinas: () => msg('folder-sonatinas'),
  'Notebook for Anna Magdalena Bach': () => msg('folder-anna-magdalena'),
  'House and techno': () => msg('folder-house-and-techno'),
  'Africa': () => msg('folder-africa'),
  'Jazz': () => msg('folder-jazz'),
  'Breaks and bass': () => msg('folder-breaks-and-bass'),
  'Soul, funk and gospel': () => msg('folder-soul-funk-and-gospel'),
  'Pop': () => msg('folder-pop'),
  'Middle East and Maghreb': () => msg('folder-middle-east-and-maghreb'),
  'Hip-hop': () => msg('folder-hip-hop'),
  'Blues, country and folk': () => msg('folder-blues-country-and-folk'),
  'Rock': () => msg('folder-rock'),
  'Punk, goth and metal': () => msg('folder-punk-goth-and-metal'),
  'Asia': () => msg('folder-asia'),
  'Folk of Europe': () => msg('folder-folk-of-europe'),
  'Latin and Caribbean': () => msg('folder-latin-and-caribbean'),
  'Ambient and experiment': () => msg('folder-ambient-and-experiment'),
  'Classical and early': () => msg('folder-classical-and-early'),
  'Screen': () => msg('folder-screen'),
  'Whole instruments': () => msg('folder-whole-instruments'),
  'Cabinets': () => msg('folder-cabinets'),
  'East and west': () => msg('folder-east-and-west'),
  'To start with': () => msg('folder-to-start-with'),
  'Tape, grain and echo': () => msg('folder-tape-grain-and-echo'),
  'Start here': () => msg('folder-start-here'),
  'Composition': () => msg('folder-composition'),
  'Acoustics': () => msg('folder-acoustics'),
  'Production': () => msg('folder-production'),
  'Performance': () => msg('folder-performance'),
  'First steps': () => msg('folder-first-steps'),
  'Harmony and bass': () => msg('folder-harmony-and-bass'),
  'How we hear': () => msg('folder-how-we-hear'),
  'Real instruments': () => msg('folder-real-instruments'),
  'Pitch and tuning': () => msg('folder-pitch-and-tuning'),
  'Synth Book': () => msg('folder-synth-book'),
  'Mixing': () => msg('folder-mixing'),
  'Tape and video': () => msg('folder-tape-and-video'),
  'Listening': () => msg('folder-listening'),
  'Decks': () => msg('folder-decks'),
  'Build a sound': () => msg('folder-build-a-sound'),
  'The manual': () => msg('folder-the-manual'),
  'Read and play': () => msg('folder-read-and-play'),
  'Music theory': () => msg('folder-music-theory'),
  'Melody': () => msg('folder-melody'),
  'Harmony': () => msg('folder-harmony'),
  'Voices together': () => msg('folder-voices-together'),
  'Form': () => msg('folder-form'),
  'Colour': () => msg('folder-colour'),
  'Words': () => msg('folder-words'),
  'Chance': () => msg('folder-chance'),
  'Writing it down': () => msg('folder-writing-it-down'),
  'Make a style': () => msg('folder-make-a-style'),
  'How sounds work': () => msg('folder-how-sounds-work'),
  'Mixing, decks and tape': () => msg('folder-mixing-decks-and-tape'),
  'Begin here': () => msg('folder-begin-here'),
  'Bands in a room': () => msg('folder-bands-in-a-room'),
  'Clockwork': () => msg('folder-clockwork'),
  'Tape loops': () => msg('folder-tape-loops'),
  'Film and glass': () => msg('folder-film-and-glass'),
  'Synth rooms': () => msg('folder-synth-rooms'),
  'Quiet rooms': () => msg('folder-quiet-rooms'),
  'Disasters': () => msg('folder-disasters'),
  'How it works': () => msg('folder-how-it-works'),
  'Music from motion': () => msg('folder-music-motion'),
  'Generate patterns': () => msg('folder-generate-patterns'),
  'Play and record': () => msg('folder-play-record'),
  Experimental: () => msg('folder-experimental'),
  Video: () => msg('folder-video'),
  'Melody and harmony': () => msg('folder-melody-and-harmony'),
  'Beats and lines': () => msg('folder-beats-and-lines'),
  'Experiments': () => msg('folder-experiments'),
  'Patterns': () => msg('folder-patterns'),
  'Loops': () => msg('folder-loops'),
  'Titles and television': () => msg('folder-titles-and-television'),
  'Wipes and mirrors': () => msg('folder-wipes-and-mirrors'),
  'Optical toys': () => msg('folder-optical-toys'),
  'Songs in one line': () => msg('folder-songs-in-one-line'),
  'Lessons': () => msg('folder-lessons'),
  'Instruments': () => msg('folder-instruments'),
  'Examples': () => msg('folder-examples'),
  'For recordings': () => msg('folder-for-recordings'),
  'Panels': () => msg('folder-panels'),
  'Building': () => msg('folder-building'),
  'Video': () => msg('folder-video'),
  'Recording': () => msg('folder-recording'),
  'Playing': () => msg('folder-playing'),
  'Effects and mix': () => msg('folder-effects-and-mix'),
  'Notes': () => msg('folder-notes'),
  'Learning': () => msg('folder-learning'),
  'Movement': () => msg('folder-movement'),
  'Song': () => msg('folder-song'),
  'Finding the way': () => msg('folder-finding-the-way'),
  'Chords': () => msg('folder-chords'),
  'Chips': () => msg('folder-chips'),
  'Files': () => msg('folder-files'),
  'Rooms': () => msg('folder-rooms'),
  Sounds: () => msg('shelves-sounds'),
  Effects: () => msg('shelves-effects'),
  Parts: () => msg('shelves-parts'),
  Songs: () => msg('shelves-songs'),
  Genres: () => msg('shelves-genres'),
  Racks: () => msg('shelves-racks'),
  Room: () => msg('shelves-room'),
  Studios: () => msg('shelves-studios'),
  Pictures: () => msg('shelves-pictures'),
  Learn: () => msg('shelves-learn'),
  Scripts: () => msg('shelves-scripts'),
  Commands: () => msg('shelves-commands'),
  Others: () => msg('shelves-others'),
  Yours: () => msg('shelves-yours')
};
/** the name of a shelf or of a family of the library on the page. What the lists do not name here is a name of its own, such as Eurorack */
const title = name => (Object.hasOwn(folderName, name) ? folderName[name]() : name);

/** a shelf: its name, and what is on it in a few words */
const shelves = {
  sounds: () => [msg('shelves-sounds'), msg('shelves-sounds-about')],
  effects: () => [msg('shelves-effects'), msg('shelves-effects-about')],
  parts: () => [msg('shelves-parts'), msg('shelves-parts-about')],
  songs: () => [msg('shelves-songs'), msg('shelves-songs-about')],
  genres: () => [msg('shelves-genres'), msg('shelves-genres-about')],
  racks: () => [msg('shelves-racks'), msg('shelves-racks-about')],
  room: () => [msg('shelves-room'), msg('shelves-room-about')],
  studios: () => [msg('shelves-studios'), msg('shelves-studios-about')],
  pictures: () => [msg('shelves-pictures'), msg('shelves-pictures-about')],
  learn: () => [msg('shelves-learn'), msg('shelves-learn-about')],
  scripts: () => [msg('shelves-scripts'), msg('shelves-scripts-about')],
  commands: () => [msg('shelves-commands'), msg('shelves-commands-about')],
  manual: () => [msg('app-manual'), msg('app-manual-about')]
};
const shelf = id => {
  const [name, about] = shelves[id]?.() || [id, ''];
  return { name, about };
};
// Keep the instruments distinct from their banks of presets. The Map keeps
// every preset, while the finder can supply just the playable heads.
function rackGroups(list) {
  /** @type {[string, string][]} */
  const rackIds = [['classics', 'folder-classics'], ['modular', 'folder-modular'], ['experimental', 'folder-experimental']];
  const groups = rackIds.map(([id, key]) => ({ id: 'racks.' + id, name: msg(key), items: [], families: [] }));
  for (const f of list) {
    if (f.name === 'Whole instruments' || f.name === 'Experimental') {
      for (const e of f.items) {
        const id = e.src?.id || '';
        const n = /^(sb-|model-d$|stellate-85$)/.test(id) ? 0 : /^(field-case|west-distributor)$/.test(id) ? 1 : 2;
        groups[n].items.push(e);
      }
    } else {
      const n = /^(Cabinets|Matrix Cabinet|Eurorack|East and west|Hundred|Field Case|To start with)$/.test(f.name) ? 1 : 2;
      if (f.items.length) groups[n].families.push(f);
    }
  }
  return groups.filter(g => g.items.length || g.families.length);
}
function studios(list, rooms) {
  const take = (...ids) => rooms.filter(e => ids.includes(e.id.replace('room:', '')));
  const video = [...take('video'), ...list.filter(f => f.id === 'studios.video').flatMap(f => f.items)];
  const world = take('theory');
  const experiments = list.filter(f => f.id !== 'studios.video').map(f => ({...f, name: title(f.name), items: f.items.slice()}));
  const add = (id, name, items) => {
    const group = experiments.find(f => f.id === 'studios.' + id);
    if (group) group.items.push(...items);
    else if (items.length) experiments.push({id: 'studios.' + id, name: msg(name), items});
  };
  add('control', 'folder-play-record', take('recording','decks','remix','io'));
  add('tunes', 'folder-melody-and-harmony', take('compose','score','harmony','tuning'));
  add('build', 'folder-build-sounds', take('model','face','neuron','script'));
  add('finish', 'folder-mixing', take('reference','export'));
  const placed = new Set([...video, ...world, ...experiments.flatMap(f => f.items)]);
  add('control', 'folder-play-record', rooms.filter(e => !placed.has(e)));
  return { video, world, experiments };
}
root.S88LibraryFamilies = { howMade, title, shelf, rackGroups, studios };
})(globalThis);
