// Real names kept out of the STELLATE 88 (node tools/real_names.js; also run by node tools/check_copy.js): the
// instruments, makers, studios, people and products the machine was drawn from are described by technique, never
// named, on the screen, in a saved value, in the spec or in the code. NAMES is the one list of the ones taken out;
// a name back in any file of SCOPE fails, with its file and line. The bare model numbers players use as words for a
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
  'Lexicon 224', 'RMX16', 'Big Muff', 'Cry Baby', 'Mu-Tron', 'Brownface', 'DECtalk', 'Ableton', 'Strudel', 'Clavinet',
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
const RE = word(NAMES, 'i'), RE_CASED = word(CASED, '');

// where they may not be: the machine's screen, data, engine, spec, tools and tests. Not here: the sample library's
// own credits and source paths (ui/CREDITS.txt, ui/samples.json, the library tools), the film clips' sources
// (tools/clips.json, ui/clips/index.json: their titles), the pronouncing dictionary, the old songs kept as fixtures,
// the roadmap and its history, the C64 plugin the repository began as (src/*.cpp at the top), and this file.
const SCOPE = ['ui', 'src/stellate88', 'src/vse88', 'src/machine', 'docs/STELLATE88.md', 'docs/machine', 'docs/datasheet.html', 'tools', 'tests', 'wasm', 'CMakeLists.txt'];
const SKIP = /^(ui\/cards\/[^/]*\.bin$|tools\/cmudict\/|tests\/fixtures\/|ui\/CREDITS\.txt$|tools\/\w*_library\.py$|tools\/make_cube\.py$|tools\/clips\.json$|ui\/clips\/index\.json$|tools\/real_names\.js$|tests\/renamed\.test\.mjs$)/;

function scan() {
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...SCOPE], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(f => f && !SKIP.test(f) && fs.existsSync(path.join(ROOT, f)));
  const bad = [];
  for (const f of files) {
    const buf = fs.readFileSync(path.join(ROOT, f));
    if (buf.includes(0)) continue; // (binary)
    let off = false;
    buf.toString('utf8').split('\n').forEach((l, i) => {
      if (/^ui\/(spl\/)?presets\//.test(f)) l = l.replace(/"?was"?: ?\[[^\]]*\]/g, ''); // (the names a preset had: kept so that old songs find it)
      l = l.replace(/Roland Goretzki/g, ''); // (a person: who encoded two of the scores)
      if (/real-names: off/.test(l)) off = true;
      if (!off) { const m = RE.exec(l) || RE_CASED.exec(l); if (m) bad.push(f + ':' + (i + 1) + ' "' + m[1] + '": ' + l.trim().slice(0, 100)); }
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
