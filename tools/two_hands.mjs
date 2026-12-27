// From the worktree root: node tools/two_hands.mjs [--check]
// Count each title once in its collection, even where both source and disk are inspected.
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url), H = require('../tests/headless.js').boot();
await H.ready;
const { S88: M, S88App: A, S88C: C, S88Doc: Doc, S88Edits: E, S88Spl: Spl, S88World: W,
  S88Chance: chance, S88Score: Score, S88MidiFile: Midi, S88MusicXml: Xml, S88L: L } = window;
const print = s => process.stdout.write(s + '\n'), read = f => readFileSync(f, 'utf8'), json = f => JSON.parse(read(f));
const files = (dir, suffix = '.spl') => readdirSync(dir, { recursive: true }).filter(f => f.endsWith(suffix)).sort();
const library = json('ui/library-index.json'), B = M.band;
const counts = new Map(), shared = new Set(), missing = new Set(), left = new Set();
const keyboard = /piano|organ|harp|celest|marimb|vibra|xylo|clav|accordion|rhodes|wurli|harmonium|dulcimer|glockenspiel|kalimba/i;

// Two lines on the same preset are worth reviewing even when neither says HAND.
// These are independent players, different takes, or stand-ins for unlike instruments.
const separate = new Map(Object.entries({
  'courses/bass': 'example and exercise',
  'theory/sound/uganda/inherent-patterns': 'three xylophone players',
  'theory/chance/united-states/phase': 'two marimba players drifting apart',
  'chance/phase': 'two marimba players drifting apart',
  'genre/MINIMAL': 'two marimba players',
  'genre/QAWWALI': 'two harmoniums',
  'genre/DELPHIC': 'kithara and small lyre',
  'genre/GO-GO': 'guitar and keys',
  'genre/WORLD FOLK': 'choir and accordion',
  'genre/BHANGRA': 'drone and dancers'
}));
function inspect(kind, title, song, source = '') {
  const id = kind + '/' + title;
  if (!counts.has(kind)) counts.set(kind, new Set());
  counts.get(kind).add(title);
  const groups = new Map();
  song.tracks.forEach((tr, t) => {
    const into = E.playsInto(song, t), owner = into < 0 ? t : into;
    if (tr.playsInto >= 0 && into < 0) missing.add(id + ' invalid link on ' + tr.name);
    const its = song.tracks[owner], sound = its.sound || its.patch?.name || '';
    if (tr.mode >= 3) return;
    if (!keyboard.test(sound)) {
      if (/^(INIT)?$/.test(sound) && /\b(?:LEFT HAND|RIGHT HAND|PIANO [LR]|UPPER|LOWER|TREBLE)\b/i.test(tr.name))
        missing.add(id + ' ' + tr.name + ' has no instrument or link' + source);
      return;
    }
    const notes = tr.patterns?.flatMap(p => p.notes) || [];
    if (!notes.length && !tr.declared) return;
    const pitch = notes.length ? Math.round(notes.reduce((sum, n) => sum + n.n, 0) / notes.length) : '-';
    const row = { name: tr.name, owner, sound, label: tr.name + ' (' + pitch + ')' };
    if (!groups.has(sound)) groups.set(sound, []);
    groups.get(sound).push(row);
  });
  if (kind === 'courses' && title === 'harmony' && E.playsInto(song, 1) !== 2) missing.add(id + ' LOWER and UPPER');
  if (groups.size > 1)
    left.add(id + ' — different instruments: ' + [...groups.keys()].join(' / '));
  for (const [sound, group] of groups) {
    const players = new Set(group.map(r => r.owner));
    if (players.size < group.length) shared.add(id);
    if (players.size < 2) continue;
    const describe = l => id + ' ' + sound + ' — ' + l.map(r => r.label).join(', ');
    const hands = group.filter(r => {
      const reason = /^PEDAL(S| POINT| BASS)?$/.test(r.name) ? 'pedal part'
        : id === 'genre/MBIRA' && r.name === 'KUTSINHIRA' ? 'second mbira player'
        : id === 'scores/bach-kommst-du' && r.name === 'CHORALE' ? 'separate chorale line in the pedals'
        : id === 'genre/CARMEN' && r.name === 'LYRE' ? 'lyre beside the cithara'
        : song.tracks[r.owner].band?.layer ? 'doubled take' : '';
      if (reason) left.add(describe([r]) + ' — ' + reason);
      return !reason;
    });
    if (new Set(hands.map(r => r.owner)).size < 2) continue;
    if (separate.has(id)) left.add(describe(hands) + ' — ' + separate.get(id));
    else missing.add(describe(hands) + source);
  }
}

async function run(file) {
  // As in room-sight, capture song.put directly for a printed page. Avoid loading
  // an entire performance into the editor just to inspect its instruments.
  if (file.startsWith('ui/spl/scores/')) {
    let song;
    const r = await Spl.run(read(file), { has: id => id === 'song.put', check: () => true,
      exec(id, args) { song = window.S88SongSpl.build(args.value); return true; } });
    if (!r.ok || !song) throw Error(file + ' ' + r.error);
    return song;
  }
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  Doc.begin();
  try {
    const r = await Spl.run(read(file), A.splHost);
    if (!r.ok) throw Error(file + ' line ' + r.line + ' ' + r.error);
    return M.song;
  } finally { Doc.end(); }
}
for (const kind of ['scores', 'songs', 'courses', 'lessons', 'examples']) {
  for (const file of files('ui/spl/' + kind))
    inspect(kind, file.slice(0, -4), await run('ui/spl/' + kind + '/' + file), ' [SPL]');
}
for (const file of files('ui/songs', '.json')) if (file !== 'index.json')
  inspect('songs', file.slice(0, -5), json('ui/songs/' + file), ' [disk]');
for (const x of library.micro) { // The current micro files are processor programs.
  const disk = json('ui/micro/' + x.file);
  if (disk.tracks) inspect('micro', x.file, disk);
}
for (const study of B.studies) inspect('repertoire', study.name, B.openStudy(study, 1));
for (const x of library.repertoire) if (!counts.get('repertoire').has(x.name)) throw Error('Missing study ' + x.path);
for (const g of B.genres()) {
  for (const seed of [1, 2]) inspect('genre', g.name, B.build(null, { genre: g.name, seed }), ' seed ' + seed);
  const genre = B.genre(g.name);
  if (genre.score) inspect('dice', genre.score, B.rollScore(genre, json('ui/scores/' + genre.score + '.json'), 1));
}

const begun = await C.run('score.begin', { bars: 4 });
if (!begun.ok || E.playsInto(M.song, 1) !== 0) missing.add('score.begin — missing piano link');
// The first-song room has three pitched players per style. HOUSE has its own drum and bass lesson.
for (const [, style, lead, bass, keys] of read('ui/room-first.js').matchAll(/^  (\w+): .*?lead: '([^']+)', bass: '([^']+)', keys: '([^']+)'/gm))
  inspect('first song', style, { tracks: [lead, bass, keys].map(sound => ({ name: sound, sound, declared: true })) });

// Tutorials declare the patches to start with and the changes checked on each step.
for (const f of files('ui/tutorials')) {
  const session = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const r = await Spl.run(read('ui/tutorials/' + f), A.splHost, session);
  if (!r.ok) throw Error(f + ' ' + r.error);
  const t = session.vars.get('tutorial'), sounds = new Map(t.start?.sounds);
  for (const step of t.steps) {
    for (const c of [step.check].flat()) if (c?.sound) sounds.set(c.track, c.sound);
    inspect('tutorials', f, { tracks: [...sounds].map(([n, sound]) => ({ name: 'Track ' + n, sound, declared: true })) });
  }
}

// Rooms use the same band, theory shelf and rule machines. Walk the backing songs
// once each, and inspect any instruments declared by the room itself.
await A.worldReady();
for (const x of W.all()) inspect('theory', x.id, await A.worldSong(x));
for (const [kind, machine] of Object.entries(chance.machines)) {
  const x = chance.thing(kind, machine.start({}), kind);
  inspect('chance', kind, await A.worldSong({ ...x, id: (x.parts ? 'chance' : 'rhythm') + '/mine/' + kind }));
}
let rooms = 0;
for (const f of files('ui/spl/studios')) {
  const path = 'ui/spl/studios/' + f, src = read(path);
  if (/^use "(room|sdk)"/m.test(src)) {
    const room = await A.readRoom(src); ++rooms;
    if (room.surface === 'chance') {
      const name = f.split('/').pop().slice(0, -4);
      await C.exec('studio.open', { name }); H.frames(1);
      if (A.U.room.id !== name) throw Error('Cannot open ' + name);
      inspect('chance', A.chanceRoom.now().kind, M.song, ' [room]');
      await C.exec('studio.leave');
    }
    if (room.surface === 'changes') {
      const band = { chords: 'Upright piano, model', bass: 'Upright bass, model', tune: 'Vibraphone, model', ...room.band };
      inspect('chord rooms', f, { tracks: Object.entries(band).map(([name, sound]) => ({ name, sound, declared: true })) });
    }
  } else if (/^use "studio"/m.test(src)) { await A.readStudio(src); ++rooms; }
  else if (/^song\.(init|put)/m.test(src)) inspect('studios', f, await run(path));
}
const lib = { patches: L.loadPresets('patches'), kits: L.loadPresets('kits') };
for (const f of files('ui/notebook/midi', '.mid')) {
  const score = Midi.read(readFileSync('ui/notebook/midi/' + f), f);
  inspect('notebook', f, Score.toSong(score, lib).song);
}
// Exercise the actual file readers with two independent tracks and with a grand staff.
const test = { name: 'Hands', tempos: [{ t: 0, bpm: 90 }], meters: [], keys: [], marks: [], end: 4,
  parts: ['PIANO L', 'PIANO R'].map((name, i) => ({ id: String(i), name, program: 0, notes: [{ t: 0, d: 1, n: 48 + 24 * i, v: 75 }] })) };
function checkFile(score, label) {
  const song = Score.toSong(score, lib).song;
  const hand = song.tracks.findIndex((_, i) => E.playsInto(song, i) >= 0);
  if (song.tracks.length !== 2 || hand < 0 || song.tracks[hand].patterns[0].notes[0].n !== 48)
    missing.add(label + ' — expected lower staff to play into upper');
}
checkFile(Midi.read(Midi.write(test)), 'MIDI channels');
checkFile(Xml.read(Xml.write(test).text), 'MusicXML parts');
test.parts[0].into = '1';
checkFile(Xml.read(Xml.write(test).text), 'MusicXML staves');
if (process.argv.includes('--list')) for (const id of shared) print('SHARED  ' + id);
for (const s of left) print('LEFT SEPARATE  ' + s);
for (const s of missing) print('UNLINKED  ' + s);
const total = [...counts.values()].reduce((n, set) => n + set.size, 0);
print([...counts].map(([kind, set]) => kind + ' ' + set.size).join(', '));
print(total + ' titles, ' + shared.size + ' sharing, ' + missing.size + ' findings. Also read ' + rooms + ' room definitions and ' + library.micro.length + ' micro files.');
process.stdout.write('', () => process.exit(process.argv.includes('--check') && missing.size ? 1 : 0));
