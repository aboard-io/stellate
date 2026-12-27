// Real names kept out of the STELLATE 88 (node tools/real_names.js; also run by node tools/check_copy.js): the
// instruments, makers, studios, people and products the machine was drawn from are described by technique, never
// named, on the screen, in a saved value, in the spec or in the code. NAMES is the one list of the ones taken out;
// a name back in any file of SCOPE fails, with its file and line, unless ABOUT says why it stands there.
// A program that this one writes files for, or that people hold beside it, is not one it was drawn from, and has to
// be called by its name (Ableton Live, whose sets, racks and controllers it makes and reads): that is not in NAMES. The bare model numbers players use as words for a
// sound (303, 808, 909) may stay in prose as a genre's shorthand, but never in a name the screen shows (SHOWN: a
// preset's, a kit's or its pads', a sample's, a set's, a card's, a song's or its tracks', a band's chair). An older
// song's old values are read under the new names by ui/os/doc/schema.js S.RENAMED, whose block is fenced off with
// "real-names: off" and "real-names: on".
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');

const NAMES = [
  // makers and their instruments
  'Moog', 'Roland', 'Yamaha', 'Korg', 'Casio', 'Oberheim', 'Buchla', 'Synclavier', 'Fairlight', 'Ensoniq', 'Kurzweil', 'Akai',
  'Elektron', 'Octatrack', 'Prophet(-5)?', 'Juno', 'Linn(Drum)?', 'CR-78', 'TR-808', 'TR-909', 'TB-303', 'DX7', 'PPG',
  'JP-8000', 'MPC60', 'SP-1200', 'S950', 'Emulator II', 'Solina', 'Hammond', 'Leslie', 'Rhodes', 'Wurlitzer', 'Steinway',
  'Lexicon 224', 'RMX16', 'Big Muff', 'Cry Baby', 'Mu-Tron', 'Brownface', 'DECtalk', 'Strudel', 'Clavinet',
  'Kawai', 'CP-70', 'SDD-320', 'TX81Z', 'DX(5|9|11|21|27|100)', 'TX(7|802|816)', 'VCED', 'VMEM', 'ACED', 'YM(2151|2414|2612|3812)',
  'OPZ', 'OPM',
  // people, and techniques named for them
  'Szabo', 'Hubbard', 'Kraftwerk', 'Dilla', 'Prince-like', 'Gouraud', 'Catmull(-Rom)?', 'Bresenham', 'Newell', 'Chebyshev',
  'Lorenz', 'R[oö]ssler', 'H[eé]non', 'Karplus(-Strong)?', 'Schroeder', 'Kelly-Lochbaum', 'Liljencrants', 'Fant',
  'Rosenberg',
  // labels, companies, characters
  'Motown', 'Galactus', 'Dalek', 'Chevrolet', 'Futurama', 'Motorama', 'Corvair',
];
const CASED = ['CZ']; // (in capitals only: cz is a cosine's name in the turning code)
const word = (/** @type {string[]} */ l, f) => new RegExp('(?<![A-Za-z0-9])(' + l.join('|') + ')(?![A-Za-z0-9])', f);
const RE = word(NAMES, 'gi'), RE_CASED = word(CASED, 'g');

// where they may not be: the machine's screen, data, engine, spec, tools and tests. Not here: the sample library's
// own credits and source paths (ui/CREDITS.txt, ui/samples.json, the library tools), the film clips' sources
// (tools/clips.json, ui/clips/index.json: their titles), the pronouncing dictionary, the old songs kept as fixtures,
// the roadmap and its history, libraries by others kept as they came (ui/vendor), and this file.
const SCOPE = ['ui', 'src/stellate88', 'src/vse88', 'src/machine', 'docs/STELLATE88.md', 'docs/machine', 'tools', 'tests', 'wasm', 'CMakeLists.txt'];
const SKIP = /^(ui\/vendor\/|ui\/cards\/[^/]*\.bin$|tools\/cmudict\/|tests\/fixtures\/|ui\/CREDITS\.txt$|tools\/\w*_library\.py$|tools\/make_cube\.py$|tools\/clips\.json$|ui\/clips\/index\.json$|tools\/real_names\.js$|tests\/renamed\.test\.mjs$|tests\/stoats-book\.test\.mjs$)/;

// Where one of them does stand, and why. Only these names, and only in these files: anywhere else they are faults still.
// LISTS are made from the pages and racks that hold the names, or hold their words for a translator.
const LISTS = 'ui/locales/en/(play|studio|tree)\\.ftl|ui/lib/l10n/catalog-en\\.js|ui/spl/(commands|racks|scripts|strings)\\.json|ui/os/app/spl-catalog\\.js|' +
  'ui/presets/(library|alike)\\.json|ui/library-index\\.json|ui/docs/|tools/manual/data/|tools/l10n-data\\.txt|ui/music-labels\\.js';
const ABOUT = [
  // The Synth Book is a book about these machines: each has a page, a rack and an example (ui/synthbook-pages.js).
  { names: ['Prophet(-5)?', 'Juno', 'TR-808', 'TB-303', 'DX7', 'PPG', 'CZ', 'Solina', 'Fairlight'],
    files: 'ui/synthbook[^/]*\\.js|ui/synthbook/index\\.json|ui/os/core/lab-synthbook\\.js|ui/spl/racks/sb-|ui/spl/examples/tr-808\\.spl|' +
      'tests/browser/(synthbook-real|labs|classics-plots|rack-machines)\\.mjs|tests/commands/labs\\.js|' + LISTS },
  // Its machines stand whole in a rack too, each by the name of its page (ui/os/core/rack-whole.js).
  { names: ['Prophet(-5)?', 'Juno', 'DX7', 'PPG', 'CZ', 'Solina'],
    files: 'ui/os/core/rack-whole\\.js|ui/kit/shelf\\.js|tests/rack-whole\\.test\\.mjs|tests/browser/rack-whole(-hands)?\\.mjs' },
  // A record of the book tells who made a machine and when, and names its neighbours and the books it was read in.
  { names: NAMES.concat(CASED), files: 'ui/synthbook/records/' },
  // What a kind of music is: who played it, on what, the records to hear and the articles read (docs/GENRE-READING.md). Not
  // what plays it here: a sound, a player or a kit with one of these names is a fault still.
  { names: NAMES, files: 'ui/spl/(genres|theory)/', but: /\b(name|sound|kit|player|style):/ },
  // Two labs are drawings of one old instrument each, and say which.
  { names: ['Moog', 'Buchla'], files: 'ui/faults\\.json|tools/grid-off\\.json|tests/browser/looks\\.mjs|ui/(buchla-100|model-d|studio-labs|rack-studio|room)\\.|ui/kit/shelf\\.js|tests/browser/(buchla-100|workshop-movie)\\.mjs|tests/sketch-spl\\.test\\.mjs|' + LISTS },
  // The engine's struck model has this name, and songs keep it. Taking it out takes a new name in the engine, and
  // S.RENAMED for the songs, in one change.
  { names: ['Clavinet'], files: 'src/stellate88/(BuiltKind|Kinds|StruckKeys|SynthParts)\\.|ui/model\\.js|ui/kit/synth-icons\\.js|ui/os/core/net-units\\.js|tools/(fit|model_lab)/|ui/genres\\.json|ui/spl/genres/|' + LISTS },
  // What people call their tracks, and what the export's own library calls its sounds: read, to choose a sound.
  { names: ['Rhodes', 'Leslie', 'Clavinet', 'Motown'], files: 'ui/os/export/|ui/os/doc/note-score\\.js|tools/ableton/donor/' },
  // The folders of the recordings that models are measured against, as whoever made them named them.
  { names: ['Rhodes', 'Wurlitzer', 'Yamaha', 'Kawai', 'Steinway'], files: 'tools/fit/' },
  // Prophets, of religions.
  { names: ['Prophet'], files: 'tools/atlas/spaces/' },
].map(q => ({ names: new RegExp('^(' + q.names.join('|') + ')$', 'i'), files: new RegExp('^(' + q.files + ')'), but: q.but }));

function scan() {
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...SCOPE], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(f => f && !SKIP.test(f) && fs.existsSync(path.join(ROOT, f)));
  const bad = [];
  for (const f of files) {
    const buf = fs.readFileSync(path.join(ROOT, f));
    if (buf.includes(0)) continue; // (binary)
    const here = ABOUT.filter(q => q.files.test(f));
    let off = false;
    buf.toString('utf8').split('\n').forEach((l, i) => {
      if (/^ui\/(spl\/)?presets\//.test(f)) l = l.replace(/"?was"?: ?\[[^\]]*\]/g, ''); // (the names a preset had: kept so that old songs find it)
      l = l.replace(/Roland Goretzki/g, ''); // (a person: who encoded two of the scores)
      if (/real-names: off/.test(l)) off = true;
      if (!off) { const m = [...l.matchAll(RE), ...l.matchAll(RE_CASED)].find(q => !here.some(x => x.names.test(q[1]) && !x.but?.test(l))); if (m) bad.push(f + ':' + (i + 1) + ' "' + m[1] + '": ' + l.trim().slice(0, 100)); }
      if (/real-names: on/.test(l)) off = false;
    });
  }
  return bad;
}

// the names the screen shows: none a model number (the files, and the keys in them that hold a name)
const SHOWN = /** @type {[string, string[]][]} */ ([['ui/presets/patches.json', ['name', 'sample', 'table']], ['ui/presets/kits.json', ['name', 'cat', 'sample', 'table']], ['ui/presets/fx.json', ['name']],
  ['ui/presets/inserts.json', ['name']], ['ui/presets/chains.json', ['name']], ['ui/presets/mangles.json', ['name']], ['ui/presets/grooves.json', ['name']],
  ['ui/samples.json', ['name', 'group']], ['ui/tables.json', ['name']], ['ui/cards/gm.json', ['name', 'group']], ['ui/songs/index.json', ['name', 'title']],
  ['ui/genres.json', ['who']]]);
const NUMBER = /(?<![0-9A-Za-z.])(303|808|909)(?![0-9])/;
function shown() {
  const bad = /** @type {string[]} */ ([]);
  const songs = fs.readdirSync(path.join(ROOT, 'ui/songs')).filter(f => f.endsWith('.json') && f !== 'index.json').map(f => /** @type {[string, string[]]} */ (['ui/songs/' + f, ['name', 'sample', 'table']]));
  for (const [f, keys] of SHOWN.concat(songs)) {
    const seen = new Set();
    const walk = (/** @type {any} */ o) => {
      if (Array.isArray(o)) { o.forEach(walk); return; }
      if (!o || typeof o !== 'object') return;
      for (const k of Object.keys(o)) {
        const v = o[k], vs = keys.includes(k) ? (Array.isArray(v) ? v : [v]) : [];
        for (const x of vs) if (typeof x === 'string' && NUMBER.test(x) && !seen.has(x)) { seen.add(x); bad.push(f + ' "' + x + '": a model number in a name the screen shows'); }
        if (v && typeof v === 'object') walk(v);
      }
    };
    walk(JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')));
  }
  return bad;
}

module.exports = { NAMES, CASED, scan, shown };
if (require.main === module) {
  const bad = scan().concat(shown());
  for (const b of bad) console.log(b);
  console.log(bad.length ? bad.length + ' real names (tools/real_names.js)' : 'no real names');
  process.exit(bad.length ? 1 : 0);
}
