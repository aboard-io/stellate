// The factory's genres from their scripts (docs/STELLATE88.md 54, step 6): each genre is an SPL program,
// ui/spl/genres/NAME.spl, in the words of ui/spl/libraries/genres.spl (GENRE DESIGN's commands) and ui/spl/libraries/grooves.spl (the drum
// patterns, themes and changes many genres share). Here each is run from an empty machine (the screen booted headless,
// tests/ui/harness.js) and the genre it leaves is written as data: ui/genres.json, which the band reads.
//   node tools/genres.js                  run every script in ui/spl/genres/index.json's order, write ui/genres.json
//   node tools/genres.js --check          the same, written nowhere: fails unless it equals ui/genres.json to the byte
//   node tools/genres.js NAME             one genre ("HOUSE", or its file's name), printed as data
//   node tools/genres.js --port [--force] the other way, once: ui/genres.json as scripts, grooves.spl and the index (a script
//                                         tidied by hand, its heading no longer the port's, is kept unless --force)
'use strict';
const { named } = require('../ui/library.js'); // (a preset by the name it has or one it had)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), UI = path.join(ROOT, 'ui'), DIR = path.join(UI, 'spl', 'genres'), OUT = path.join(UI, 'genres.json');

// ---------------------------------------------------------------- the file, as it has always been written
// (a genre a line; x and y as decimals even when whole; letters past ASCII escaped; `place` before `yearSource` when
// the date is Stellate's own, after it otherwise, and left out when nobody agrees where)
const KEYS = ['name', 'family', 'tradition', 'score', 'motion', 'tuning', 'practice', 'bpm', 'swing', 'key', 'meter', 'mode', 'subj', 'follow', 'chord', 'plan', 'secbars', 'hold', 'anchor', 'keys', 'walk', 'sent', 'kit', 'cycles', 'cycleNames',
  'sounds', 'who', 'look', 'amp', 'flags', 'drums', 'themes', 'glue', 'trim', 'tone', 'colour', 'notes', 'tags', 'bpmLo', 'bpmHi', 'progs', 'tunes', 'beats', 'sections', 'vars', 'vary', 'each', 'barsLo', 'barsHi', 'must', 'norep', 'curve', 'lift', 'code', 'x', 'y', 'placed', 'order', 'parent', 'kin', 'year'];
const dec = n => Number.isInteger(n) ? n + '.0' : String(n);
const ascii = s => s.replace(/[\u0080-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const line = g => {
  const tail = g.yearSource === 'stellate' ? ['place', 'yearSource'] : ['yearSource', 'place'];
  return '{' + KEYS.concat(tail).filter(k => g[k] !== undefined).map(k => JSON.stringify(k) + ':' + (k === 'x' || k === 'y' ? dec(g[k]) : JSON.stringify(g[k]))).join(',') + '}';
};
const file = (head, genres) => ascii('{\n"about": ' + JSON.stringify(head.about) + ',\n"fields": ' + JSON.stringify(head.fields) + ',\n"genres": [\n' + genres.map(line).join(',\n') + '\n],\n"studies": [\n' + head.studies.map(s => JSON.stringify(s)).join(',\n') + '\n]}\n');
// a genre's file: its name in small letters, a space a hyphen, anything else an underscore (MUSIC HALL music-hall, MUSIC-HALL music_hall)
const slug = name => String(name).trim().toLowerCase().replace(/[^a-z0-9 ]/g, '_').replace(/ /g, '-');

// ---------------------------------------------------------------- scripts to data
// The score's bars use local sixteenths, including fractional onsets.
// Only whole transport blocks can become scenes.
function compileStudy(study, band) {
  const { steps, block, id, transport, starts } = band.pulse(study.meter);
  if (study.accents?.length !== starts.length || id !== study.meter || transport !== steps ||
      !band.SCALE_NAME[study.mode] || !named(band.presets().patches, study.instrument))
    throw Error('Check meter, accents, mode and patch for ' + study.name);
  if (!Number.isInteger(study.pickup ?? 0) || study.pickup < 0 || study.pickup >= steps ||
      (study.related && !band.stellateGenre(study.related))) throw Error('Check pickup or related genre for ' + study.name);
  const { bars, sections, dynamics, ...entry } = study;
  entry.parts = {};
  let first = 0;
  for (const [name, length] of Object.entries(sections)) {
    const where = study.name + ' ' + name;
    if (!Number.isInteger(length) || length <= 0 || length % block || length * steps > 256 ||
        (dynamics && dynamics[name]?.length !== length)) throw Error('Check length and dynamics in ' + where);
    const notes = [];
    for (let i = 0; i < length; ++i) {
      for (const [at, key, len, staff, accent = 0] of bars[first + i]) {
        if (!Number.isFinite(at) || at < 0 || at > steps - 0.5 ||
            ![key, staff].every(Number.isInteger) || !Number.isFinite(len) || key < 0 || key > 127 || staff < 0 ||
            len < 0.01 || at + len > (length - i) * steps + 0.0001 || ![0, 1].includes(accent))
          throw Error('Check event in ' + where + ', bar ' + (i + 1));
        const note = [i * steps + at, key, len, staff];
        if (accent) note.push(accent);
        notes.push(note);
      }
    }
    if (study.melody && !notes.some(n => n[3] === study.melody[name])) throw Error('Missing melody staff in ' + where);
    entry.parts[name] = { bars: length, notes, dynamics: dynamics?.[name] };
    first += length;
  }
  if (first !== bars.length || !entry.order.length || entry.order.some(k => !Object.hasOwn(entry.parts, k)))
    throw Error('Check sections and repeats in ' + study.name);
  const measures = entry.order.reduce((n, k) => n + sections[k], 0);
  if (!Number.isInteger(entry.cue) || entry.cue < 1 || entry.cue > measures)
    throw Error('Check listening cue in ' + study.name);
  return entry;
}

async function build(only) {
  const { boot } = require('../tests/ui/harness');
  const H = boot(); await H.ready;
  const A = global.window.S88App, C = global.window.S88C, U = global.window.S88State.U, Spl = global.window.S88Spl;
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')), out = [];
  for (const [i, name] of index.genres.entries()) {
    if (only && name !== only) continue;
    const src = fs.readFileSync(path.join(DIR, name + '.spl'), 'utf8');
    U.design.g = null;
    const r = await Spl.run(src, A.splHost);
    if (!r.ok) throw new Error('ui/spl/genres/' + name + '.spl:' + r.line + ': ' + r.error);
    const g = U.design.g; if (!g) throw new Error('ui/spl/genres/' + name + '.spl made no genre');
    if (slug(g.name) !== name) throw new Error('ui/spl/genres/' + name + '.spl makes ' + g.name + ': its file would be ' + slug(g.name) + '.spl');
    g.order = i; // (the band's order is the index's)
    out.push(JSON.parse(JSON.stringify(g)));
  }
  U.design.g = null;
  // Each repertoire entry owns its score, edition and listening cues.
  const dir = path.join(UI, 'spl', 'repertoire');
  index.studies = [];
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.spl')).sort()) {
    if (only && only + '.spl' !== file) continue;
    const session = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
    const result = await Spl.run(fs.readFileSync(path.join(dir, file), 'utf8'), { ...A.splHost, has: () => false }, session);
    if (!result.ok) throw Error(file + ':' + result.line + ': ' + result.error);
    const study = session.vars.get('study');
    if (!study || slug(study.name) + '.spl' !== file || index.genres.includes(slug(study.name))) throw Error('Check study name in ' + file);
    index.studies.push(compileStudy(study, require('../ui/stellate.js')));
  }
  return { index, genres: out };
}

// ---------------------------------------------------------------- data to scripts (the port)
// (the script's text is the screen's own: A.designGenreScript, what SCRIPT shows for a genre on GENRE DESIGN)
const MADE = /^# [^\n]*(?::| ·) \d+ BPM, (straight|swung \d+), [0-9/]+, in [A-G]#? [A-Z]+\.\n# Run from an empty machine/; // (a script as the port writes it: its heading)
async function port(force) {
  const { boot } = require('../tests/ui/harness');
  const H = boot(); await H.ready;
  const A = global.window.S88App, say = A.designGenreScript, fn = name => A.designGenreFile(name).replace(/_/g, '__').replace(/-/g, '_');
  const J = JSON.parse(fs.readFileSync(OUT, 'utf8')), G = J.genres;
  const part = (g, word) => new RegExp('^' + word + '\\((.*)\\)$', 'm').exec(say(g))[1]; // (a line of a genre's script)
  const drumsText = d => part(Object.assign({}, G[0], { drums: d }), 'drums'), numerals = c => part(Object.assign({}, G[0], { cycles: [c], cycleNames: [] }), 'verse');
  // what many genres share, named after the first that plays it
  const count = keyOf => { const m = new Map(); for (const g of G) { const k = keyOf(g); if (!m.has(k)) m.set(k, { first: g, n: 0, all: [] }); m.get(k).n++; m.get(k).all.push(g.name); } return m; };
  const D = count(g => JSON.stringify(g.drums)), T = count(g => JSON.stringify(g.themes));
  const cyc = new Map(); for (const g of G) g.cycleNames.forEach((n, i) => { if (n) cyc.set(n, g.cycles[i]); });
  const sharedD = [...D.values()].filter(v => v.n > 1 && Object.keys(v.first.drums).length), sharedT = [...T.values()].filter(v => v.n > 1);
  const who = v => '# ' + v.all.join(', ').replace(/(.{96}[^,]*,) /g, '$1\n# ') + '\n';
  let lib = '# The grooves many genres share (THE LIBRARY\'s, spec 50), each named after the first genre that plays it: the changes\n'
    + '# players know by name, drum patterns, and sets of three themes (bass, third chair, lead). A genre\'s script says\n'
    + '# drums(drums_house()) or themes(themes_house()) where it plays one of these. use "grooves" (with "genres": a\n'
    + '# pattern here may be said in its words, four(), backbeat(), spread(5, 16, 0))\n\n'
    + '# ---- the changes: a bar a chord, numerals of the mode\ndef cycle(name)\n  let all = {}\n'
    + [...cyc].map(([n, c]) => '  all[' + JSON.stringify(n) + '] = ' + numerals(c) + '\n').join('')
    + '  if not has(all, name)\n    fail "NO CHANGES CALLED " + name\n  end\n  return {name: name, chords: all[name]}\nend\n\n# ---- the drum patterns (' + sharedD.length + '), and who plays each\n';
  for (const v of sharedD) lib += who(v) + 'def drums_' + fn(v.first.name) + '()\n  return ' + drumsText(v.first.drums) + '\nend\n\n';
  lib += '# ---- the themes (' + sharedT.length + ' sets: the bass\'s, the third chair\'s, the lead\'s), and who plays each\n';
  for (const v of sharedT) lib += who(v) + 'def themes_' + fn(v.first.name) + '()\n  return [' + v.first.themes.map(t => JSON.stringify(t)).join(', ') + ']\nend\n\n';
  fs.writeFileSync(path.join(UI, 'spl', 'libraries', 'grooves.spl'), lib.replace(/\n+$/, '\n'));
  fs.mkdirSync(DIR, { recursive: true });
  const seen = new Set(); let wrote = 0;
  for (const g of G) {
    const s = slug(g.name); if (seen.has(s)) throw new Error('two genres would be ' + s + '.spl'); seen.add(s);
    if (s !== A.designGenreFile(g.name)) throw new Error('the screen would call ' + g.name + '\'s script ' + A.designGenreFile(g.name) + '.spl');
    const at = path.join(DIR, s + '.spl'); if (fs.existsSync(at) && !force && !MADE.test(fs.readFileSync(at, 'utf8'))) continue; // (tidied by hand: kept)
    const d = D.get(JSON.stringify(g.drums)), t = T.get(JSON.stringify(g.themes));
    fs.writeFileSync(at, say(g, { drums: d.n > 1 && Object.keys(g.drums).length ? 'drums_' + fn(d.first.name) : '', themes: t.n > 1 ? 'themes_' + fn(t.first.name) : '', cycles: true, run: 'Run from an empty machine: node tools/genres.js ' + s })); wrote++;
  }
  fs.writeFileSync(path.join(DIR, 'index.json'), JSON.stringify({ about: J.about, fields: J.fields, genres: G.map(g => slug(g.name)) }, null, 1) + '\n');
  process.stderr.write('wrote ' + wrote + ' scripts (' + (G.length - wrote) + ' kept), ui/spl/libraries/grooves.spl (' + cyc.size + ' changes, ' + sharedD.length + ' drum patterns, ' + sharedT.length + ' theme sets) and the index\n');
}

(async () => {
  const argv = process.argv.slice(2), rest = argv.filter(a => !a.startsWith('--'));
  if (argv.includes('--port')) { await port(argv.includes('--force')); process.exit(0); }
  const t0 = Date.now(), one = rest[0] ? (fs.existsSync(path.join(DIR, rest[0] + '.spl')) ? rest[0] : slug(rest[0])) : '';
  const { index, genres } = await build(one);
  if (one) { if (index.studies.length) genres.push(index.studies[0]); if (!genres.length) throw new Error('no genre ' + rest[0]); process.stdout.write(JSON.stringify(genres[0], null, 1) + '\n'); process.exit(0); }
  const text = file(index, genres), had = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (argv.includes('--check')) {
    if (text !== had) { const a = text.split('\n'), b = had.split('\n'), i = a.findIndex((l, k) => l !== b[k]); let j = 0; while (a[i] && b[i] && a[i][j] === b[i][j]) ++j;
      process.stderr.write('ui/genres.json is not what the scripts make: line ' + (i + 1) + (genres[i - 4] ? ' (' + genres[i - 4].name + ')' : '') + '\n  scripts: ' + String(a[i]).slice(Math.max(0, j - 40), j + 60) + '\n  file:    ' + String(b[i]).slice(Math.max(0, j - 40), j + 60) + '\n'); process.exit(1); }
    process.stderr.write(genres.length + ' genres and ' + index.studies.length + ' studies from their scripts equal ui/genres.json (' + (Date.now() - t0) + ' ms)\n'); process.exit(0);
  }
  if (text !== had) fs.writeFileSync(OUT, text);
  process.stderr.write((text === had ? 'ui/genres.json is as the scripts make it: ' : 'wrote ui/genres.json: ') + genres.length + ' genres and ' + index.studies.length + ' studies (' + (Date.now() - t0) + ' ms)\n'); process.exit(0);
})().catch(e => { process.stderr.write(String(e && e.message || e) + '\n'); process.exit(2); });
