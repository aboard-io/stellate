// THE LIBRARY AS A LAND TO LEARN (ui/surface-map.js puts it on the map, docs/SURFACE.md): everything ui/browse.js lists, in folders
// inside folders, none with more than a dozen or two things in it. A folder's room is by how much it holds, and the order is kept:
// the first is at the top left. A place depends on what there is and on nothing else, so it is where it was the last time.
// It draws nothing. Defines window.S88SurfaceFolders:
//   tree(shelves, {patchOf})   [folder]: { id, name, icon, n, kids: [folder] } or { id, name, icon, n, items: [entry] }
//   lay(folder, x, y, w, h, o) the folder and all in it, in a box: [{ node, up, x, y, w, h, head }] and [{ e, up, x, y, w, h }]
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const MOST = 14, slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const say = s => { s = String(s || ''); return s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[ -])([a-z])/g, (_, a, b, i) => a + (i ? b : b.toUpperCase())).replace(/\br&b\b/i, 'R&B').replace(/\b(sa|uk) /i, m => m.toUpperCase()).replace(/\b(african|cuban|asian|american|brazilian|french|chinese|japanese|arab|rio|plata)\b/g, m => m[0].toUpperCase() + m.slice(1)) : s; };
/** things put together by what KEY says of each, in the order they are met. Those that are the only one of their kind are together, last */
function by(list, key, others = 'Others') { const m = new Map(), out = [], odd = []; for (const e of list) { const k = key(e) || ''; (m.get(k) || m.set(k, []).get(k)).push(e); } for (const [k, l] of m) if (!k || l.length < 2) odd.push(...l); else out.push([k, l]); if (odd.length) out.push([odd.length === 1 && key(odd[0]) || others, odd]); return out; }
/** a long list in runs of a few, each named by its first and last */
const runs = (list, name) => { const n = Math.ceil(list.length / MOST), out = []; for (let i = 0; i < n; ++i) { const l = list.slice(Math.round(i * list.length / n), Math.round((i + 1) * list.length / n)); out.push([name(l[0], l[l.length - 1], i), l]); } return out; };
/** the name of a run, by its first and last. Its address is made from key, so it is the same in every language */
const fromTo = (first, last) => ({ words: msg('folder-from-to', { first, last }), key: first + ' to ' + last });
const letters = l => runs(l.slice().sort((a, b) => a.name.localeCompare(b.name)), (a, b) => { const x = a.name[0].toUpperCase(), y = b.name[0].toUpperCase(); return x === y ? fromTo(a.name.split(' ')[0], b.name.split(' ')[0]) : fromTo(x, y); });
const year = e => { const r = e.src && e.src.raw; return r && r.year != null ? +r.year : null; }, when = y => y < 0 ? msg('unit-year-bc', { year: String(-y) }) : String(y), key = y => y < 0 ? -y + ' BC' : String(y);
const years = l => runs(l.slice().sort((a, b) => year(a) - year(b)), (a, b) => year(a) === year(b) ? { words: when(year(a)), key: key(year(a)) } : { words: fromTo(when(year(a)), when(year(b))).words, key: key(year(a)) + ' to ' + key(year(b)) });
/** the name of a part, which is a word of the data or a run made here */
const named = n => (typeof n === 'string' ? { words: say(n), key: say(n) } : n);
/** a list in named parts, by the first of the ways that divides it well; and any part that is still long is divided again */
function divide(list, ways) {
  if (list.length <= MOST) return null;
  for (let i = 0; i < ways.length; ++i) { const l = ways[i](list); if (!l || l.length < 2 || l[0][1].length > list.length * 0.8) continue; const seen = new Map(); return l.map(([n, q]) => { const run = named(n), k = seen.get(run.key) || 0; seen.set(run.key, k + 1); const twin = k ? ' ' + (k + 1) : ''; return { name: run.words + twin, slug: run.key + twin, items: q, kids: divide(q, ways.slice(i + 1)) }; }); }
  return letters(list).map(([n, q]) => ({ name: n.words, slug: n.key, items: q }));
}

// ---- the sounds, by how they are made. The modelled instruments come first, the recordings after what is made
const MODEL = [['Pianos and keys', 'synth:PIANO'], ['Plucked strings', 'synth:GUITAR'], ['Bowed strings', 'synth:BOW'], ['Woodwind', 'synth:FLUTE'], ['Brass', 'synth:BRASS'], ['Organs and reeds', 'synth:ORGAN'], ['Struck bars and skins', 'synth:STRUCK'], ['Built from parts', 'synth:BUILT']];
const MADE = [['Modelled instruments', 'synth:PIANO'], ['Voices', 'synth:VOICE'], ['Analogue', 'synth:OSC'], ['FM', 'synth:FM'], ['Wavetable', 'synth:TABLE'], ['Bent and shaped waves', 'synth:SHAPER'], ['Spectra and grains', 'synth:SPECTRA'], ['Creatures and chaos', 'synth:WILD'], ['Neural cubes', 'synth:VECTOR'], ['Drones', 'synth:SPECTRA'], ['Drum kits', 'synth:KIT'], ['Sampled', 'synth:SAMPLE'], ['General MIDI', 'studioMelody']];
const KIND = { OSC: 2, FM: 3, FM4: 3, FM6: 3, TABLE: 4, VECTOR: 4, PD: 5, SHAPER: 5, SPECTRA: 6, ADD: 6, SPLICE: 6, WILD: 7, CHAOS: 7, DRUM: 7, SAMPLE: 11, VOICE: 1, FORMANT: 1 };
/** [which of MADE, which of MODEL] a sound is */
function howMade(e, patchOf) {
  const i = e.item || {}, fam = e.family; if (i.kind === 'kits' || fam === 'Drum kits') return [10]; if (i.kind === 'gm') return [12]; if (i.kind === 'drones') return [9]; if (i.kind === 'programs') return [8]; if (i.kind === 'models') return [0, 7];
  const p = patchOf(e), op = p && (p.ops || []).find(o => o && o.type && o.type !== 'OFF' && o.level !== 0), t = op && op.type;
  if (t === 'PIANO') return [0, 0]; if (t === 'STRUCK') return [0, fam === 'Keys' ? 0 : 6]; if (t === 'GUITAR' || t === 'PLUCK') return [0, 1]; if (t === 'WIND') return [0, 3]; if (t === 'BRASS') return [0, 4]; if (t === 'PHYS') return [0, fam === 'Strings' ? 2 : fam === 'Guitar' || fam === 'Bass' ? 1 : fam === 'Woodwind' ? 3 : 5]; if (t === 'BUILT' || t === 'NET') return [0, 7];
  if (t === 'WILD' && fam === 'Voice') return [1]; return [KIND[t] ?? 2];
}
const FAMILY = ['Keys', 'Guitar', 'Bass', 'Strings', 'Woodwind', 'Brass', 'Mallets', 'Voice', 'Drums', 'Synth', 'Texture'], ICON = { Keys: 'synth:PIANO', Guitar: 'synth:GUITAR', Bass: 'synth:PLUCK', Strings: 'synth:BOW', Brass: 'synth:BRASS', Woodwind: 'synth:FLUTE', Voice: 'synth:VOICE', Mallets: 'synth:STRUCK', Synth: 'synth:OSC', Texture: 'synth:SPECTRA', Drums: 'synth:DRUM' };
const familyWay = l => by(l, e => e.family).sort((a, b) => FAMILY.indexOf(a[0]) - FAMILY.indexOf(b[0])), groupWay = l => by(l, e => e.item && e.item.group);
function sounds(items, patchOf) {
  const top = MADE.map(([name, icon]) => ({ name, icon, items: [] })), model = MODEL.map(([name, icon]) => ({ name, icon, items: [] })), rank = e => { const k = FAMILY.indexOf(e.family); return k < 0 ? 99 : k; };
  for (const e of items.slice().sort((a, b) => rank(a) - rank(b))) { const [a, b] = howMade(e, patchOf); (b == null ? top[a] : model[b]).items.push(e); }
  top[0].kids = model.filter(m => m.items.length); top[0].items = model.flatMap(m => m.items);
  for (const f of [...model, ...top.slice(1)]) f.kids = divide(f.items, [familyWay, groupWay]); return top.filter(f => f.items.length);
}
// ---- a genre's kind of music, and the picture for it
const MUSIC = [[/PIANO|RAGTIME/, 'synth:PIANO'], [/OPERA|VOCAL|CHANT|CHORAL|ART SONG|SINGER/, 'synth:VOICE'], [/METAL|PUNK|ROCK|GRUNGE|SURF|SHOEGAZE/, 'synth:GUITAR'], [/HOUSE|TECHNO|TRANCE|RAVE|CLUB|DANCE/, 'studioPulse'], [/BREAKS|GARAGE|BASS|HIP|RAP|TRAP|ELECTRO$|BEAT/, 'synth:DRUM'], [/SYNTH|ELECTRONIC|GOTH|INDUSTRIAL|CHIP|KRAUT/, 'synth:OSC'], [/FUNK|SOUL|JAZZ|BAND|CUBAN|MEXICAN/, 'synth:BRASS'], [/AMBIENT|DOWNTEMPO|CHILL|EXPERIMENT|SPACE/, 'synth:SPECTRA'], [/AFRICAN|IVORIAN|ANGOLAN|KENYAN|BRAZIL|JAMAICA|TRINIDAD|INDONES|LATIN/, 'drumTom'], [/FOLK|COUNTRY|BLUES|STRING BAND|FLAMENCO|IBERIAN|LOUISIANA|ANDEAN|MAQAM|HINDU|CARNATIC|PERSIAN|TURK/, 'synth:PLUCK'], [/SYMPHONIC|BAROQUE|CLASSICAL|BALLET|FIDDLE|IRISH|CELTIC|PLATA|JEWISH|BALKAN|GREEK/, 'synth:BOW'], [/FILM|SCREEN/, 'filmFront'], [/MEDIEVAL|RENAISSANCE|ANCIENT|COURT|CHINESE/, 'synth:FLUTE'], [/POP|SONG/, 'singer']];
const musicOf = t => (MUSIC.find(m => m[0].test(String(t || '').toUpperCase())) || [0, 'pBand'])[1];
const FX = { Space: 'fx:HALL', Echo: 'fx:ECHO', Modulation: 'fx:ENSEMBLE', Drive: 'fx:DRIVE', Dynamics: 'fx:COMPRESSOR', Filter: 'fx:FILTER', Pitch: 'fx:DOUBLER', Rhythm: 'fx:TRANCE GATE', Wear: 'fx:TAPE', Aging: 'fx:VINYL' };
const tradition = e => e.src && e.src.raw && e.src.raw.tradition, WAYS = { genres: [l => by(l, tradition), l => l.every(e => year(e) != null) ? years(l) : null], songs: [l => l.every(e => year(e) != null) ? years(l) : null], effects: [groupWay], parts: [groupWay], commands: [l => by(l, e => e.id.replace('cmd:', '').split('.')[0])] };

const HUE = { sounds: '#3566bf', genres: '#b8452f', songs: '#8a5a12', effects: '#7a3fa0', studios: '#1d7a5f', racks: '#5d6a12', learn: '#a02f6a', pictures: '#19708c', scripts: '#4d5358', parts: '#4b4aa8', commands: '#5b5048' };
/** how much room a thing of a shelf asks for: a studio is walked into, a command is a name */
const ROOM = { sounds: 1.3, genres: 1.35, songs: 1.1, effects: 1, studios: 3.4, racks: 1.3, learn: 13, pictures: 2.6, scripts: 1, parts: 0.55, commands: 0.26, yours: 1 };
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
  'Wavetable': () => msg('folder-wavetable'),
  'Bent and shaped waves': () => msg('folder-bent-and-shaped-waves'),
  'Spectra and grains': () => msg('folder-spectra-and-grains'),
  'Creatures and chaos': () => msg('folder-creatures-and-chaos'),
  'Neural cubes': () => msg('folder-neural-cubes'),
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
  'Space': () => msg('folder-space'),
  'Modulation': () => msg('folder-modulation'),
  'Filter': () => msg('folder-filter'),
  'Pitch': () => msg('folder-pitch'),
  'Echo': () => msg('folder-echo'),
  'Wear': () => msg('folder-wear'),
  'Rhythm': () => msg('folder-rhythm'),
  'Dynamics': () => msg('folder-dynamics'),
  'Drive': () => msg('folder-drive'),
  'Chains': () => msg('folder-chains'),
  'Aging': () => msg('folder-aging'),
  'Recordings': () => msg('folder-recordings'),
  'Operators': () => msg('folder-operators'),
  'Waves': () => msg('folder-waves'),
  'Neural parts': () => msg('folder-neural-parts'),
  'Effect circuits': () => msg('folder-effect-circuits'),
  'Mangles': () => msg('folder-mangles'),
  'Grooves': () => msg('folder-grooves'),
  'Aging machines': () => msg('folder-aging-machines'),
  'Demo songs': () => msg('folder-demo-songs'),
  'Bands': () => msg('folder-bands'),
  'Dances, marches and brass': () => msg('folder-dances-marches-and-brass'),
  'For voices': () => msg('folder-for-voices'),
  'For lute and guitar': () => msg('folder-for-lute-and-guitar'),
  'For keyboard': () => msg('folder-for-keyboard'),
  'For organ': () => msg('folder-for-organ'),
  'For strings': () => msg('folder-for-strings'),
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
  'Old machines': () => msg('folder-old-machines'),
  'Cabinets': () => msg('folder-cabinets'),
  'East and west': () => msg('folder-east-and-west'),
  'To start with': () => msg('folder-to-start-with'),
  'Things to play with': () => msg('folder-things-to-play-with'),
  'Building sounds': () => msg('folder-building-sounds'),
  'Tape and grain': () => msg('folder-tape-and-grain'),
  'Melody and harmony': () => msg('folder-melody-and-harmony'),
  'Beats and lines': () => msg('folder-beats-and-lines'),
  'Mixing and parts': () => msg('folder-mixing-and-parts'),
  'Patterns': () => msg('folder-patterns'),
  'Loops': () => msg('folder-loops'),
  'Titles and television': () => msg('folder-titles-and-television'),
  'Wipes and mirrors': () => msg('folder-wipes-and-mirrors'),
  'Optical toys': () => msg('folder-optical-toys'),
  'Lessons': () => msg('folder-lessons'),
  'Follow along': () => msg('folder-follow-along'),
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
  Sounds: () => msg('shelves-sounds'),
  Effects: () => msg('shelves-effects'),
  Parts: () => msg('shelves-parts'),
  Songs: () => msg('shelves-songs'),
  Genres: () => msg('shelves-genres'),
  Racks: () => msg('shelves-racks'),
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
function tree(shelves, { patchOf = () => null } = {}) {
  const made = shelves.map(s => { const fams = s.families.filter(f => f.name !== 'Yours');
    const kids = s.id === 'sounds' ? sounds(fams.flatMap(f => f.items).filter(e => !/^Init$/.test(e.family)), patchOf) : fams.map(f => ({ name: f.name, key: f.id, icon: FX[f.name] || (f.items[0] || {}).icon || s.icon, items: f.items, kids: divide(f.items, WAYS[s.id] || []) }));
    return { id: s.id, name: s.name, icon: s.icon, items: kids.flatMap(k => k.items), kids }; });
  const own = shelves.flatMap(s => s.families.filter(f => f.name === 'Yours').map(f => ({ key: 'yours.' + s.id, name: msg('folder-own', { shelf: title(s.name).toLocaleLowerCase((root.S88L10n || { lang: () => 'en' }).lang()) }), icon: s.icon, items: f.items }))); if (own.length) made.push({ id: 'yours', name: msg('shelves-yours'), icon: 'pencil', items: own.flatMap(o => o.items), kids: own });
  const finish = (n, up, shelf) => { n.id = up ? n.key || up.id + '.' + slug(n.slug ?? n.name) : n.id; n.shelf = shelf; n.up = up; n.c = HUE[shelf] || '#4d5358'; n.n = n.items.length; if (n.kids && n.kids.length > 1 || n.kids && !up) { const seen = new Set(); n.kids.forEach(k => { k.icon = k.icon || (k.name === 'Others' ? n.icon : shelf === 'genres' ? musicOf(tradition(k.items[0])) : ICON[k.name] || (k.items[0] || {}).icon || n.icon); finish(k, n, shelf); while (seen.has(k.id)) k.id += '-'; seen.add(k.id); }); delete n.items; } else delete n.kids; n.weight = n.kids ? n.kids.reduce((a, k) => a + k.weight, 0) * 1.06 : Math.max(n.n, 2.6) ** 0.94 * (ROOM[shelf] || 1); return n; };
  // Translate after deriving stable addresses and choosing icons.
  function display(n) {
    n.name = title(n.name);
    n.kids?.forEach(display);
    return n;
  }
  return made.filter(m => m.items.length).map(m => display(finish(m, null, m.id)));
}

// ---- where they go (delegates to the standalone ui/lib/surface/layout.js packer)
const Layout = root.S88SurfaceLayout;
const strips = (list, x, y, w, h, aim = 1.5) => Layout.packStrips(list, x, y, w, h, aim);
const grid = (n, w, h, aim) => Layout.grid(n, w, h, aim);
const lay = (node, x, y, w, h, opts = {}) => Layout.packFolder(node, x, y, w, h, opts);
root.S88SurfaceFolders = { musicOf, tree, lay, strips, grid, divide, howMade, title, HUE, MOST };
})(typeof window === 'undefined' ? globalThis : window);
