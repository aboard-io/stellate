// The factory's genres from their scripts: each genre is an SPL program, ui/spl/genres/FOLDER/NAME.spl, that says what it takes
// from another genre and what differs (ui/genre-spl.js has every field). Here each is run and written as data:
// ui/genres.json, which the band reads. A script is in a folder by family (tools/genre-folders.js); its id is its name.
//   node tools/genres.js                  run every script in ui/spl/genres/index.json's order, write ui/genres.json
//   node tools/genres.js --check          the same, written nowhere: fails unless it equals ui/genres.json to the byte
//   node tools/genres.js --map            place the genres again by how alike they are (ui/spl/genres/map.json), then write
//   node tools/genres.js NAME             one genre ("HOUSE", or its file's name), printed as data
'use strict';
const { named } = require('../ui/library.js');
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), UI = path.join(ROOT, 'ui'), DIR = path.join(UI, 'spl', 'genres'), OUT = path.join(UI, 'genres.json');

// ---------------------------------------------------------------- the file, as it has always been written
// (a genre a line; x and y as decimals even when whole; letters past ASCII escaped; `place` before `yearSource` when
// the date is Stellate's own, after it otherwise, and left out when nobody agrees where)
const KEYS = ['name', 'folder', 'family', 'tradition', 'motion', 'tuning', 'theory', 'practice', 'turns', 'timeline', 'free', 'written', 'mutes', 'loops', 'opens', 'chop', 'octaves', 'dials', 'played', 'returns', 'melody', 'bassline', 'comping', 'beat', 'flow', 'bpm', 'swing', 'key', 'meter', 'mode', 'subj', 'follow', 'chord', 'plan', 'secbars', 'into', 'wait', 'hold', 'anchor', 'keys', 'walk', 'sent', 'kit', 'cycles', 'cycleNames',
  'sounds', 'who', 'look', 'amp', 'flags', 'drums', 'themes', 'glue', 'console', 'room', 'era', 'space', 'stage3d', 'performer', 'transform', 'qualities', 'notation', 'canvas', 'performance', 'vocal', 'trim', 'tone', 'colour', 'extras', 'chance', 'always', 'never', 'contour', 'choose', 'changes', 'then', 'blend', 'feel', 'form', 'scale', 'blues', 'majorTonic', 'style', 'tag', 'air', 'chant', 'voice', 'words', 'as', 'notes', 'tags', 'bpmLo', 'bpmHi', 'progs', 'tunes', 'beats', 'sections', 'vars', 'vary', 'each', 'barsLo', 'barsHi', 'must', 'norep', 'curve', 'lift', 'code', 'x', 'y', 'placed', 'order', 'parent', 'kin', 'year'];
const dec = n => Number.isInteger(n) ? n + '.0' : String(n);
const ascii = s => s.replace(/[\u0080-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const line = g => {
  const tail = g.yearSource === 'stellate' ? ['place', 'yearSource'] : ['yearSource', 'place'];
  const lost = Object.keys(g).find(k => g[k] !== undefined && !KEYS.includes(k) && !tail.includes(k)); if (lost) throw Error(g.name + ' has ' + lost + ', which ui/genres.json has no place for');
  return '{' + KEYS.concat(tail).filter(k => g[k] !== undefined).map(k => JSON.stringify(k) + ':' + (k === 'x' || k === 'y' ? dec(g[k]) : JSON.stringify(g[k]))).join(',') + '}';
};
const file = (head, genres) => ascii('{\n"about": ' + JSON.stringify(head.about) + ',\n"fields": ' + JSON.stringify(head.fields) + ',\n"genres": [\n' + genres.map(line).join(',\n') + '\n],\n"studies": [\n' + head.studies.map(s => JSON.stringify(s)).join(',\n') + '\n]}\n');
// a genre's file: its name in small letters, a space a hyphen, anything else an underscore (MUSIC HALL music-hall, MUSIC-HALL music_hall)
const slug = name => String(name).trim().toLowerCase().replace(/[^a-z0-9 ]/g, '_').replace(/ /g, '-');

/** every script on disk: its id to its folder */
const folders = () => { const at = new Map(); for (const d of fs.readdirSync(DIR, { withFileTypes: true })) if (d.isDirectory()) for (const f of fs.readdirSync(path.join(DIR, d.name))) if (f.endsWith('.spl')) {
  const id = f.slice(0, -4); if (at.has(id)) throw Error(id + '.spl is in two folders: ' + at.get(id) + ' and ' + d.name); at.set(id, d.name); } return at; };
/** a genre's script, by its name or its id */
const fileOf = (name, at = folders()) => { const id = at.has(name) ? name : slug(name), dir = at.get(id); if (!dir) throw Error('no script for ' + name + ' in ui/spl/genres'); return path.join(DIR, dir, id + '.spl'); };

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

globalThis.window ??= {};   // (the model and the band write themselves there)
const G = require('../ui/genre-spl.js'), MAP = path.join(DIR, 'map.json');
const loadSpl = () => { const box = vm.createContext({ window: { S88: require('../ui/model.js') }, console }); for (const f of ['os/core/spl.js', 'os/music/tuning-line.js', 'os/music/world.js', 'generators/shelf.js', 'os/core/defs.js']) vm.runInContext(fs.readFileSync(path.join(UI, f), 'utf8'), box); return box.window; };
const HOST = { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => '', lib: () => null };
// who stands where in the machine's band picture, by who plays
const looks = who => { const of = (w, own) => /SINGER|CHOIR|VOX|MC|CANTE|BARITONE/.test(w) ? 'SINGER' : /GUITAR|GTR|OUD|LUTE|BANJO|SITAR|KOTO|DULCIMER|TAR$/.test(w) ? 'GUITAR' : /SAX|FLUTE|TRUMPET|HORN|FIDDLE|VIOLIN|CELLO|CLARINET|SHAKU|BRASS/.test(w) ? 'HORN' : /SYNTH|PAD|ARP|STAB|SQUARE/.test(w) ? 'SYNTH' : own; return [of(who[1] || '', 'KEYS'), of(who[2] || '', 'KEYS')]; };

/** every genre's script run, each after the one it is from: { maps, wholes, genres, readings } by name, in the index's order */
async function run(names, need) {
  const W = loadSpl(), Spl = W.S88Spl, D = W.S88D, read = f => JSON.parse(fs.readFileSync(path.join(UI, 'presets', f), 'utf8'));
  const list = d => (Array.isArray(d) ? d : d.presets || d.patches || d.kits || Object.values(d)).map(p => String(p.name).toUpperCase());
  const have = f => { const s = new Set(list(read(f)).map(n => n.toLowerCase())); return n => s.has(n.toLowerCase()); };
  const o = { Spl, host: HOST, sound: have('patches.json'), kit: have('kits.json'), tuning: n => D.tuningNamed(n) || undefined };
  const maps = new Map(), wholes = new Map(), genres = new Map(), readings = new Map(), src = new Map(), at = folders();
  for (const id of names) {
    const file = fileOf(id, at), where = path.relative(ROOT, file), text = fs.readFileSync(file, 'utf8'), session = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 }, r = await Spl.run(text, HOST, session);
    if (!r.ok) throw Error(where + ':' + r.line + ': ' + r.error);
    const m = session.vars.get('genre'); if (!m || !m.name) throw Error(where + ' makes no genre. Write let genre = {name: ...}');
    if (slug(m.name) !== id) throw Error(where + ' makes ' + m.name + ': its file would be ' + slug(m.name) + '.spl');
    // what the music is, beside what is played: checked for its shape here, against the songs by tools/genre-check.js
    const reading = session.vars.get('reading'); if (reading) { const wrong = require('./genre-check.js').shape(reading); if (wrong.length) throw Error(where + ': the reading: ' + wrong.join('. ')); readings.set(m.name, JSON.parse(JSON.stringify(reading))); }
    maps.set(m.name, JSON.parse(JSON.stringify(m))); src.set(m.name, [where, text]);
  }
  const open = new Set(), whole = name => {
    if (wholes.has(name)) return wholes.get(name); const m = maps.get(name); if (!m) return null;
    const [where, text] = src.get(name), at = G.places(text), fail = (p, say) => { throw Error(where + ':' + (at.get(p) || at.get(p.split('.')[0]) || { line: 1 }).line + ': ' + say); };
    if (open.has(name)) fail('from', 'from goes round in a circle: ' + [...open, name].join(', ')); open.add(name);
    let w; try { w = G.resolve(m, whole); } catch (e) { fail(e.path || '', e.message); }
    open.delete(name); wholes.set(name, w);
    const made = G.make(w, o); if (made.errors) fail(made.errors[0].path, made.errors.map(e => e.path + ' ' + e.say).join('. '));
    genres.set(name, made.genre); return w;
  };
  for (const name of need || maps.keys()) whole(name);
  return { maps, wholes, genres, readings };
}

async function build(only) {
  const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')), at = JSON.parse(fs.readFileSync(MAP, 'utf8')), dirs = folders(), out = [];
  const { maps, genres } = await run(index.genres), list = [...maps.keys()].map(n => genres.get(n));
  if (!only || index.genres.includes(only)) list.forEach((g, i) => {
    const p = at[g.name] || { x: 0.5, y: 0.5, near: [] };
    if (only && slug(g.name) !== only) return;
    out.push(Object.assign(g, { folder: dirs.get(slug(g.name)), family: g.tag, look: looks(g.who), x: p.x, y: p.y, placed: 'map', order: i, kin: p.near }));
  });
  // Each repertoire entry owns its score, edition and listening cues.
  const dir = path.join(UI, 'spl', 'repertoire'), Spl = loadSpl().S88Spl, band = require('../ui/stellate.js');
  band.usePresets({ patches: JSON.parse(fs.readFileSync(path.join(UI, 'presets/patches.json'), 'utf8')), kits: JSON.parse(fs.readFileSync(path.join(UI, 'presets/kits.json'), 'utf8')) });
  band.setGenres(list);
  index.studies = [];
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.spl')).sort()) {
    if (only && only + '.spl' !== file) continue;
    const session = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
    const result = await Spl.run(fs.readFileSync(path.join(dir, file), 'utf8'), HOST, session);
    if (!result.ok) throw Error(file + ':' + result.line + ': ' + result.error);
    const study = session.vars.get('study');
    if (!study || slug(study.name) + '.spl' !== file || index.genres.includes(slug(study.name))) throw Error('Check study name in ' + file);
    index.studies.push(compileStudy(study, band));
  }
  return { index, genres: out };
}

// ---------------------------------------------------------------- the map: every genre placed by how alike it is to the rest
// Distances from G.likeness, laid flat (classical scaling), then each eased toward its nearest and away from any it covers
async function draw() {
  const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')), { maps, wholes } = await run(index.genres), names = [...maps.keys()], T = names.map(n => G.traits(wholes.get(n))), n = names.length;
  const D = T.map(a => T.map(b => a === b ? 0 : G.likeness(a, b))), B = D.map(r => r.map(d => d * d)), row = B.map(r => r.reduce((a, b) => a + b, 0) / n), all = row.reduce((a, b) => a + b, 0) / n;
  for (let i = 0; i < n; ++i) for (let j = 0; j < n; ++j) B[i][j] = -0.5 * (B[i][j] - row[i] - row[j] + all);
  const axis = (k, but) => { let v = Array.from({ length: n }, (_, i) => Math.sin(i * (k + 1.7) + k)), l = 0; for (let t = 0; t < 300; ++t) { if (but) { const d = v.reduce((s, x, i) => s + x * but[i], 0); v = v.map((x, i) => x - d * but[i]); } const u = B.map(r => r.reduce((s, x, i) => s + x * v[i], 0)); l = Math.hypot(...u) || 1; v = u.map(x => x / l); } return [v, Math.sqrt(l)]; };
  const [a, la] = axis(0), [b, lb] = axis(1, a), P = names.map((_, i) => [a[i] * la, b[i] * lb]), near = D.map((r, i) => r.map((d, j) => [d, j]).filter(x => x[1] !== i).sort((x, y) => x[0] - y[0]).slice(0, 8));
  const fit = () => { for (const k of [0, 1]) { const o = P.map(p => p[k]), lo = Math.min(...o), hi = Math.max(...o); P.forEach(p => { p[k] = (p[k] - lo) / (hi - lo); }); } };
  fit();
  for (let t = 0; t < 400; ++t) { const pull = 0.06 * (1 - t / 500), gap = 0.034; P.forEach((p, i) => { for (const [, j] of near[i].slice(0, 4)) { p[0] += (P[j][0] - p[0]) * pull; p[1] += (P[j][1] - p[1]) * pull; } });
    for (let i = 0; i < n; ++i) for (let j = 0; j < i; ++j) { let dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1]; const d = Math.hypot(dx, dy) || 1e-6; if (d < gap) { if (d < 1e-5) { dx = Math.cos(i); dy = Math.sin(i); } const s = (gap - d) / (Math.hypot(dx, dy) || 1) / 2; P[i][0] += dx * s; P[i][1] += dy * s; P[j][0] -= dx * s; P[j][1] -= dy * s; } } if (t % 20 === 19) fit(); }
  fit();
  const r4 = x => Math.round((0.03 + 0.94 * x) * 1e4) / 1e4, to = Object.fromEntries(names.map((name, i) => [name, { x: r4(P[i][0]), y: r4(P[i][1]), near: near[i].map(x => names[x[1]]) }]));
  fs.writeFileSync(MAP, '{\n' + Object.entries(to).map(([k, v]) => JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n');
  process.stderr.write('placed ' + n + ' genres in ui/spl/genres/map.json\n');
}

module.exports = { run, slug, folders, fileOf, DIR };
if (require.main === module) (async () => {
  const argv = process.argv.slice(2), rest = argv.filter(a => !a.startsWith('--'));
  if (argv.includes('--map')) await draw();
  const t0 = Date.now(), one = rest[0] ? (folders().has(rest[0]) ? rest[0] : slug(rest[0])) : '';
  const { index, genres } = await build(one);
  if (one) { if (index.studies.length) genres.push(index.studies[0]); if (!genres.length) throw new Error('no genre ' + rest[0]); process.stdout.write(JSON.stringify(genres[0], null, 1) + '\n'); process.exit(0); }
  const text = file(index, genres), had = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (argv.includes('--check')) {
    if (text !== had) { const a = text.split('\n'), b = had.split('\n'), i = a.findIndex((l, k) => l !== b[k]); let j = 0; while (a[i] && b[i] && a[i][j] === b[i][j]) ++j;
      process.stderr.write('ui/genres.json is not what the scripts make: line ' + (i + 1) + (genres[i - 4] ? ' (' + genres[i - 4].name + ')' : '') + '\n  scripts: ' + String(a[i]).slice(Math.max(0, j - 40), j + 60) + '\n  file:    ' + String(b[i]).slice(Math.max(0, j - 40), j + 60) + '\n'); process.exit(1); }
    process.stderr.write(genres.length + ' genres and ' + index.studies.length + ' studies from their scripts equal ui/genres.json (' + (Date.now() - t0) + ' ms)\n'); process.exit(0);
  }
  if (text !== had) fs.writeFileSync(OUT, text);
  (await import('./drawers.mjs')).drawers(true); // (what the page reads of them)
  process.stderr.write((text === had ? 'ui/genres.json is as the scripts make it: ' : 'wrote ui/genres.json: ') + genres.length + ' genres and ' + index.studies.length + ' studies (' + (Date.now() - t0) + ' ms)\n'); process.exit(0);
})().catch(e => { process.stderr.write(String(e && e.message || e) + '\n'); process.exit(2); });
