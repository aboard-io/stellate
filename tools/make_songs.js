// The demo songs as files: every ui/spl/songs/NAME.spl is run from an empty song, as the page runs it (tools/spl.js), and
// the song it makes is written to ui/songs/NAME.json, with ui/songs/index.json listing them. The script is the source:
// change it, or a preset it names, and run this. The page opens these files from its menu, the plug-in starts with RIVER,
// and the engine's tests play them (tests/golden/songs.txt has a print of each).
//   node tools/make_songs.js           writes them
//   node tools/make_songs.js --check   says which file is not what its script makes; exits 1
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFile } = require('child_process');
const ROOT = path.join(__dirname, '..'), SPL = path.join(ROOT, 'ui', 'spl', 'songs'), OUT = path.join(ROOT, 'ui', 'songs');
const CHECK = process.argv.includes('--check');

// in the order the lists show them. (general-midi: an extra, not a demo. It needs 9 MB the page fetches when the card is put in)
const KINDS = {
  demo: ['river', 'new-river', 'light-wheel'],
  showcase: ['acid-jam', 'trance-gate', 'choir', 'hymn', 'spem-in-alium', 'euclid', 'fifty-hertz', 'channel-88', 'karaoke-mall', 'necklaces', 'fugue', 'acid-line', 'matrix-room', 'matrix-motor', 'last-ride',
    'six-in-a-room', 'quarterly-results', 'fugue-stellate', 'turnstile', 'first-light', 'night-shift', 'canon-at-the-well', 'glass-house', 'low-water', 'to-be-shown'],
  band: ['band-bossa', 'band-afrobeat', 'band-jazz', 'band-acid-house', 'chant-beat', 'band-river-road'],
  extra: ['general-midi'],
  template: ['init'],
};
const NEEDS = { 'general-midi': 'THE GM CARD' };
/** @type {Record<string, string>} */
const ABOUT = {
  'light-wheel': 'VideoLab in eight bars. A camera follows the drum wheels. A drawing turns on the beat.',
  'river': 'The demo on nine tracks. D dorian: a voice over the intro, two verses, a choir chorus, a gated breakdown, a peak and an outro.',
  'new-river': 'The tour of the machine, written in SPL. A sung verse and chorus, a drop into the STELLATE 84, and words over a spiral of stars.',
  'acid-jam': 'A BOOM kit with CLUB hats, a sliding acid bass, a second one from the ACID mangle, a sub and rave stabs. SUBs vary the hats and the acid line each time round.',
  'trance-gate': 'A supersaw pad through the TRANCE GATE insert, four on the floor, an offbeat bass and a riser.',
  'choir': 'A hymn in four parts: soprano, alto, tenor and bass sing with pipe organ accompaniment.',
  'hymn': 'Words on the notes: one tune, three verses (a SUB of three variants on the soprano), the alto, tenor and bass singing the soprano\'s words, with pipe organ from the second verse.',
  'spem-in-alium': 'Thomas Tallis\'s forty-voice motet arranged across sixteen semicircular choir tracks in a stone cathedral hall, with natural dynamic phrasing and an eight-second reverb tail.',
  'euclid': 'Euclidean rhythms against each other: 5 in 16, 7 in 12, 9 in 16, 3 in 7, 5 in 12, 4 in 9, 3 in 8.',
  'band-bossa': 'Built by the band from BOSSA.',
  'band-afrobeat': 'Built by the band from AFROBEAT.',
  'band-jazz': 'A jazz head built by the band: head, traded solos, head, tag.',
  'band-acid-house': 'A dance plan from ACID HOUSE: builds, drops and an acid line that slides.',
  'chant-beat': 'GREGORIAN chant over a drone, with a TRIP HOP drummer and a DUB bass added.',
  'fifty-hertz': 'A STELLATE 84 tune on the music driver: chords on one voice at 50 Hz, STELLATE 84 drums, a PWM lead with slides and late vibrato.',
  'channel-88': 'Closing time at a cable station. The announcer signs off over the weather forecast.',
  'karaoke-mall': 'Five singers in the food court. Follow the tenor over the city lights.',
  'necklaces': 'Grown from the euclid library in SPL: a table of necklaces (beads spread evenly round a ring of steps), each turned for the second half, the tunes walks from the seeded random source. The same piece every run.',
  'fugue': 'A short fugue in A minor for three voices, written out as plain notes: a subject and a countersubject as lists, and everything else those two moved (the answer, the bass, the major, the stretto).',
  'acid-line': 'An acid track a part at a time: a line written by hand with slides and accents, its filter on a lane; a second line the ACID mangle writes from a seed; DEVELOP and HUMANIZE on the rest.',
  'matrix-room': 'Four matrix cabinets and nothing else, slow, in D minor: strings of two wandering pulses, a filter knocked like wood, a bell of two sines multiplied, a bass. Every sound is patched in its SPL.',
  'matrix-motor': 'A night road in A minor: a ten-step sequencer\'s line, chords cut up by the mix-sequencer, a brass tune, all from matrix cabinets, and a drum machine.',
  'last-ride': 'A fairground after the lights, in A minor: a crate of recordings keeps the beat, three small semi-modulars have the bass, the chords under it and a tune that is never told twice alike, a hot poly is the carousel, and a car on a track rings a bell at every post.',
  'six-in-a-room': 'Two minutes in A minor on the six classics: two drum machines, an acid line that opens, a bass, a five-voice synthesizer\'s chords, and a semi-modular one twice, as a robot and with the tune.',
  'quarterly-results': 'A sales conference with a folding bass, a resynthesized choir and a launch for each rise.',
  'fugue-stellate': 'A fugue in D minor for harpsichord, violin, organ and cello: the subject written by hand, the rest by the machine from it (the answer, the countersubject, an episode, a stretto). Its film names each part as it comes in.',
  'turnstile': 'A dance track sung by people who are not singing: one shout played up and down the keys, a gang on the off-beat, a stadium in the break, a stamping press for a clap. No recordings: all of it is the WILD kind.',
  'first-light': 'A tune said by birds: the birdsong library turns a melody into rises, falls and trills. A bird blows a cello\'s string, a swarm holds the chord, and a harp plays the tune plainly.',
  'night-shift': 'A works at night: gears for the bass, a press for the time, steam on the off-beat, a brake with the tune, a shout into a bell, and a press given a mouth.',
  'canon-at-the-well': 'A minute in E minor for the four complex voices: a string of pails, a round in fifths, a tune that begins as wood and ends as a bell, and breath in two combs that follows it a bar behind.',
  'glass-house': 'Eight Sextants and nothing else: FM keys, a bell, a bass, a meadow of strings, and for a drummer a cellar door, a wet snare and a tray of cutlery.',
  'low-water': 'A tide plays the harp and the flute, and a pond of frogs plays the drums. Sixteen bars from one low water to the next, and once a heron lands..',
  'to-be-shown': 'The piano is a proof: one bar is given, and every other follows from it by a rule until the first is reached again. The guitar is knitted from the same notes.',
  'band-river-road': 'The band\'s DREAM POP from a lyric of RIVER\'s, its transitions suggested by ARRANGE, sung as karaoke over an ocean sunset.',
  'general-midi': 'THE GM CARD: its drum kit, a fingered bass, a grand piano, strings and a flute, five of its 128 programs. An extra: opening it puts the card in, 9 MB fetched then.',
  'init': 'An empty song: four tracks, an INIT kit and INIT sounds.',
};

/** a note's slide and accent are left out where they are 0: the loader fills them in, and they are a fifth of the file */
const slim = (/** @type {any} */ song) => {
  const notes = (/** @type {any[]} */ list) => { for (const n of list || []) { if (n.g === 0) delete n.g; if (n.a === 0) delete n.a; } };
  for (const t of song.tracks) for (const p of t.patterns || []) { notes(p.notes); for (const s of p.subs || []) for (const v of s.vars || []) notes(v.notes); }
  // A generated song must have the same byte order whether the starter song
  // or the script created the bus list first.
  const { buses, ...document } = song;
  return { ...document, buses };
};
const listed = (/** @type {string} */ name, /** @type {string} */ kind, /** @type {any} */ song) => {
  const bars = song.sections.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + (x.bars || 1) * (x.repeat || 1), 0), secs = Math.round(bars * 4 * 60 / song.bpm);
  return Object.assign({ file: name + '.json', name: song.name, kind, about: ABOUT[name], bpm: song.bpm, bars, length: Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), tracks: song.tracks.length },
    NEEDS[name] ? { needs: NEEDS[name] } : null);
};

(async () => {
  const names = Object.values(KINDS).flat(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 's88songs-')), bad = [];
  for (const f of fs.readdirSync(SPL)) if (f.endsWith('.spl') && !names.includes(f.slice(0, -4))) bad.push('ui/spl/songs/' + f + ' is not in this file\'s list');
  for (const n of names) if (!ABOUT[n]) bad.push(n + ': nothing is said about it here');
  /** @type {Record<string, string>} */
  const made = {}, songs = /** @type {Record<string, any>} */ ({}), todo = names.slice();
  await Promise.all(Array.from({ length: Math.max(2, Math.min(6, os.cpus().length - 1)) }, async () => {
    for (let n; (n = todo.shift());) {
      const out = path.join(dir, n + '.json');
      const err = await new Promise(res => execFile(process.execPath, [path.join(__dirname, 'spl.js'), path.join(SPL, n + '.spl'), out], { maxBuffer: 1 << 26 }, (e, so, se) => res(e ? String(se || so || e).trim().split('\n').pop() : '')));
      if (err) { bad.push(n + '.spl: ' + err); continue; }
      songs[n] = slim(JSON.parse(fs.readFileSync(out, 'utf8'))); made[n + '.json'] = JSON.stringify(songs[n]) + '\n';
    }
  }));
  fs.rmSync(dir, { recursive: true, force: true });
  if (!bad.length) {
    made['index.json'] = JSON.stringify(Object.entries(KINDS).flatMap(([kind, list]) => list.map(n => listed(n, kind, songs[n]))), null, 1);
    for (const f of fs.readdirSync(OUT)) if (f.endsWith('.json') && !made[f]) bad.push('ui/songs/' + f + ' has no script');
    for (const [f, text] of Object.entries(made)) {
      const at = path.join(OUT, f), same = fs.existsSync(at) && fs.readFileSync(at, 'utf8') === text;
      if (!same && CHECK) bad.push('ui/songs/' + f + ' is not what its script makes: node tools/make_songs.js, then the goldens');
      if (!same && !CHECK) { fs.writeFileSync(at, text); console.log('wrote ' + f); }
    }
  }
  if (bad.length) { console.log(bad.join('\n') + '\nSONGS CHECK FAILED'); process.exit(1); }
  console.log(names.length + ' songs, each what its script makes');
})();
