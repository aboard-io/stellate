// What musicians and designers wrote, from SPL to the files the page loads (docs/SPL-CONTENT.md): each kind below is a folder of
// scripts under ui/spl, a script leaves its data in a name (`let styles = {...}`), and here it is run (the language alone: no
// screen, no commands), looked over, and written as the page reads it. Change the script, then run this.
//   node tools/content.mjs               every kind: write what it makes
//   node tools/content.mjs --check       the same, written nowhere: fails unless each file is what its scripts make
//   node tools/content.mjs KIND [NAME]   one kind's things, or one of them, printed as data
//   node tools/content.mjs --prints      write tests/golden/content.txt again, after a change that was meant (tests/content.test.mjs)
// The words that people read in it are ui/locales/en/content.ftl, made here too: a translator has them by their ids.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

const ROOT = join(import.meta.dirname, '..'), SPL = process.env.S88_CONTENT_SPL || join(ROOT, 'ui/spl'); // (the test makes from a copy)
const read = (/** @type {string} */ f) => readFileSync(join(ROOT, f), 'utf8'), isMap = (/** @type {unknown} */ v) => v && typeof v === 'object' && !Array.isArray(v);
export const PRINTS = join(ROOT, 'tests/golden/content.txt');

// ---------------------------------------------------------------- SPL, headless
const page = vm.createContext({ window: {}, console });
vm.runInContext(read('ui/os/core/spl.js'), page);
const Spl = page.window.S88Spl, HOST = { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => '',
  lib: (/** @type {string} */ n) => { const f = join(ROOT, 'ui/spl/libraries', n + '.spl'); return existsSync(f) ? readFileSync(f, 'utf8') : null; } };
/** a script run: what it leaves in NAME, as plain data @param {string} file under ui/spl @param {string} name */
async function left(file, name) {
  const s = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 }, r = await Spl.run(readFileSync(join(SPL, file), 'utf8'), HOST, s);
  if (!r.ok) throw Error('ui/spl/' + file + ':' + r.line + ': ' + r.error);
  if (!s.vars.has(name)) throw Error('ui/spl/' + file + ' leaves nothing called ' + name + '. Write let ' + name + ' = ...');
  return JSON.parse(JSON.stringify(s.vars.get(name)));
}
/** the scripts of a folder, by name */
const scripts = (/** @type {string} */ folder) => readdirSync(join(SPL, folder)).filter(f => f.endsWith('.spl')).map(f => f.slice(0, -4)).sort();
/** the line of a script where TEXT first stands, for an error */
const lineOf = (/** @type {string} */ file, /** @type {string} */ text) => { const n = readFileSync(join(SPL, file), 'utf8').split('\n').findIndex(l => l.includes(text)); return 'ui/spl/' + file + (n < 0 ? '' : ':' + (n + 1)); };

/** a generator, to ask it what a style may say: loaded without the styles, which may not be written yet */
const generator = id => { const W = page.window; W.S88Styles ??= new Proxy({}, { get: () => ({ none: {} }) });
  for (const f of ['core', id]) vm.runInContext(read('ui/generators/' + f + '.js'), page); return W['S88' + id[0].toUpperCase() + id.slice(1)]; };

// ---------------------------------------------------------------- data as JavaScript
const word = (/** @type {string} */ k) => /^[A-Za-z_$][\w$]*$/.test(k) ? k : quoted(k), quoted = (/** @type {string} */ s) => "'" + s.replace(/[\\']/g, '\\$&').replace(/\n/g, '\\n') + "'";
/** a value in one line */
export const js = v => Array.isArray(v) ? '[' + v.map(js).join(', ') + ']' : isMap(v) ? '{ ' + Object.entries(v).map(([k, x]) => word(k) + ': ' + js(x)).join(', ') + ' }' : typeof v === 'string' ? quoted(v) : JSON.stringify(v);
/** a value as JSON a person can read: a line to each key of a thing and to each row of a table, and a row on one line (tools/spl_strings.mjs says which line a word is on) */
const inLine = v => Array.isArray(v) ? '[' + v.map(inLine).join(', ') + ']' : isMap(v) ? '{' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + inLine(x)).join(', ') + '}' : JSON.stringify(v);
const laid = (v, pad = '') => '{\n' + Object.entries(v).map(([k, x]) => pad + '  ' + JSON.stringify(k) + ': ' + (Array.isArray(x) && typeof x[0] === 'object'
  ? '[\n' + x.map(y => pad + '    ' + (isMap(y) && !y.op ? laid(y, pad + '    ') : inLine(y))).join(',\n') + '\n' + pad + '  ]' : inLine(x))).join(',\n') + '\n' + pad + '}';
const L10N = "const msg = (root.S88L10n || /** @type {{ t(id: string): string }} */ (require('../lib/l10n/' + 'index.js'))).t; // (in two parts so that the type check of stellate.js does not follow it)\n";
/** a script of the page that puts BODY's `name` on the page as S88... */
const script = (about, global, name, body) => `// ${about}\n(function (/** @type {typeof globalThis} */ root) {\n'use strict';\n${body}root.${global} = ${name};\nif (typeof module !== 'undefined') module.exports = root.${global};\n})(typeof window !== 'undefined' ? window : globalThis);\n`;
/** a title in capitals, as a person writes it */
const nice = s => s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase().replace(/\bfm\b/, 'FM').replace(/\bvs\b/, 'VS') : s;
/** a name as a part of an id: "ab c" is ab-c */
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

// ---------------------------------------------------------------- the rooms
const lines = (open, l, close) => open + '\n' + l.map(x => '  ' + x + ',\n').join('') + close + ';\n', but = (o, ...no) => Object.fromEntries(Object.entries(o).filter(([k]) => !no.includes(k)));
const rows = (l, ...names) => l.map(r => Object.fromEntries(names.map((n, i) => [n, r[i]])));
/** presets as a sequencer has them, each made anew; SAY what the ids of their names begin with, SHAPE what a row in one stands for */
const made = (say, shape = o => o) => all => lines('const PRESETS = [', all.map(([id, o]) => `{ id: ${quoted(id)}, say: ${quoted(say + id)}, make: () => (${js(shape(but(o, 'name')))}) }`), ']');
/** a world of the lab THE YARD: a list to each kind of thing, as the lab has them, all in one */
const YARD = { balls: ['ball', 'note', 'x', 'y', 'vx', 'vy', 'every', 'loud'], swings: ['swing', 'note', 'x', 'y', 'long', 'lean', 'loud'], planets: ['planet', 'note', 'x', 'y', 'wide', 'turn', 'hits', 'steps', 'chord', 'drops', 'loud'], flies: ['fly', 'x', 'y', 'fast'], flowers: ['flower', 'note', 'x', 'y', 'loud'], stones: ['stone', 'note', 'x', 'y', 'loud'], strings: ['string', 'note', 'x', 'y', 'long', 'tilt', 'loud'] };
const yard = o => ({ ...but(o, ...Object.keys(YARD), 'lfos'), things: Object.entries(YARD).flatMap(([k, [kind, ...names]]) => rows(o[k] ?? [], ...names).map(t => ({ kind, ...but(t, ...Object.keys(t).filter(n => t[n] === undefined)) }))), ...(o.lfos && { lfos: rows(o.lfos, 'to', 'rate', 'depth', 'shape') }) });
/** a thing whose about is asked for by its id */
const told = (o, id) => `{ name: ${quoted(o.name)}, get about() { return msg(${quoted(id)}); }, ${js(but(o, 'name', 'about')).slice(2)}`;
const map = (name, all, f) => lines('const ' + name + ' = {', all.map(([id, o]) => word(id) + ': ' + f(o, id)), '}');
// a room: the page's file, where its things go between two lines of a comment; the name the script leaves; the words a thing may have; what
// the id of its name begins with, and what a translator is told (about: the same for what it says of itself); and the things as JavaScript
const ROOMS = {
  frogs: { js: 'ui/os/core/lab-frogs.js', keys: 'name seed calls apart reach breath loose frogs herons bars low loud', say: 'frogs-p-', note: 'A preset of the sequencer FROGS', write: made('frogs-p-') },
  tide: { js: 'ui/os/core/lab-tide.js', keys: 'name seed waves day moon swell slant wear rocks surges bars low loud', say: 'tide-p-', note: 'A preset of the sequencer TIDE', write: made('tide-p-', o => ({ ...o, rocks: rows(o.rocks, 'x', 'y', 'note') })) },
  purl: { js: 'ui/os/core/lab-purl.js', keys: 'name seed cast chart gauge flat lean climb yarns stripe bars low loud', say: 'purl-p-', note: 'A preset of the sequencer PURL, called after knitting', write: made('purl-p-') },
  proof: { js: 'ui/os/core/lab-proof.js', keys: 'name seed bold axiom bars low loud', say: 'proof-p-', note: 'A preset of the sequencer PROOF', write: made('proof-p-', o => ({ ...o, axiom: rows(o.axiom, 's', 'd', 'l') })) },
  yard: { js: 'ui/os/core/lab-yard.js', keys: 'name seed gravity bounce air wind ground tight len voice balls swings planets flies flowers stones strings lfos bars low loud most near', say: 'yard-p-', note: 'A start of the lab THE YARD', write: (/** @type {[string, object][]} */ all) => '/** @type {YardPreset[]} */\n' + made('yard-p-', yard)(all) },
  sextant: { js: 'ui/os/core/lab-sextant.js', keys: 'name family alg fb ops all smooth', say: 'sextant-p-', note: 'A sound of the SEXTANT',
    write: all => '/** @type {[string, string, BuildSpec][]} */\n' + lines('const SOUNDS = [', all.map(([id, o]) => js([o.family, 'sextant-p-' + id, but(o, 'name', 'family')])), ']') },
  stages: { js: 'ui/os/app/stage.js', keys: 'name size walls ear mix seats rest drums', say: 'stage-preset-', note: 'A way to stand on the stage of the mixer', write: all => map('PRESETS', all, o => js(but(o, 'name'))) },
  tunings: { js: 'ui/drone-tunings.js', name: 'tunings', keys: 'name group about whole ratios cents equal pitches names period tries', about: ['tuning-about-', 'What a tuning is'], write: all => map('TUNINGS', all, (o, id) => told(o, 'tuning-about-' + id)) },
  drones: { js: 'ui/drone-kinds.js', name: 'drones', keys: 'name about group root oct tuning glide drive space level feed spread bank delay orbit voices modules ties wires lfos routes inserts', about: ['drone-about-', 'What a drone is, in the Drone Lab'], write: all => map('DRONES', all, (o, id) => told(o, 'drone-about-' + id)) },
  west: { js: 'ui/west-distributor-dsp.js', keys: 'name scale rootMidi master spring mixer distLevel vsKnobs rates matrixBias', write: all => map('PRESETS', all, (o, id) => js({ id, ...o })) },
  visuals: { js: 'ui/os/core/lab-visuals.js', keys: 'name picture steps', say: 'visual-look-', note: 'A look of the Visual Lab',
    write: all => '/** @type {S88VisualPreset[]} */\n' + lines('const PRESETS = [', all.map(([id, o]) => `{ id: ${quoted(id)}, get name() { return msg(${quoted('visual-look-' + id)}); }, ${js(but(o, 'name')).slice(2)}`), ']') },
  'mono3': { js: 'ui/mono3-dsp.js', keys: 'name about tune glide glideOn decayOn modMix oscMod filterMod modWheel osc osc3Ctrl mix cutoff emphasis contourAmt kbd1 kbd2 fAtk fDec fSus aAtk aDec aSus volume a440 riff', about: ['mono3-about-', 'What a patch of the three-oscillator mono room is'], say: 'mono3-patch-', note: 'A patch of the three-oscillator mono room',
    write: all => map('DEMO_RIFFS', all, o => js(rows(o.riff, 'midi', 'len'))) + map('PRESETS', all, (o, id) => `{ id: ${quoted(id)}, get label() { return msg(${quoted('mono3-patch-' + id)}); }, get about() { return msg(${quoted('mono3-about-' + id)}); }, patch: ${js(but(o, 'name', 'about', 'riff'))} }`) },
};

// ---------------------------------------------------------------- the band
const keyed = (open, all, f = js) => lines(open + ' = {', all.map(([id, o]) => word(id) + ': ' + f(o)), '}');
/** a mix, with the names it is for as a pattern */
const mix = ([id, { match, eqOnly, ...o }]) => { new RegExp(match); return `{ id: ${quoted(id)}, ${eqOnly ? 'eqOnly: true, ' : ''}match: /${match}/, ${js(o).slice(2)}`; };
// a script: the type of what it leaves, the words a thing may have, and the things as JavaScript
const BAND = {
  lyrics: ['Record<string, Record<string, BandLyricText>>', '', all => keyed('const LYRICS', all)],
  progressions: ['Record<string, [string, string, number, string][]>', '', all => keyed('const IDIOMS', all, l => js(l.map(([name, chords, bars, mode]) => {
    const m = { major: 'M', minor: 'm', '': '' }[mode]; if (m == null) throw Error(lineOf('band/progressions.spl', quoted(name).replaceAll("'", '"')) + ': ' + name + ' is for "major", "minor" or "", not ' + mode); return [name, chords, bars, m]; })))],
  fills: ['Record<string, BandFill>', 'K S T R H O C clear', all => keyed('const FILLS', all)],
  drummers: ['Record<string, BandDrummer>', 'fills answer bridge intro outro vel back hatOff ghosts off crash', all => keyed('const DRUMMERS', all, o => 'DR(' + js(o) + ')')],
  spaces: ['', 'tail rev hall wet spread ens dbl lufs limit drr voice', all => keyed('B.STYLE_SOUND', all)],
  mixes: ['', 'match eqOnly src note roleDb drums space master eq dyn', all => lines('B.MIX_PROFILES = [', all.map(mix), ']')],
};

// ---------------------------------------------------------------- what stands ready to begin from
/** a macro of a chip, as `mac` in ui/os/app/chip.js takes it: the values, where they loop, where they wait for the key, the mode */
const macro = ({ v, loop = -1, rel = -1, mode = 0 }) => { const a = [v, loop, rel, mode], none = [0, -1, -1, 0]; while (a.length > 1 && a.at(-1) === none[a.length - 1]) a.pop(); return 'mac(' + a.map(js).join(', ') + ')'; };
// a script: as in BAND, and the page's file
const STARTS = {
  chips: ['', 'tip voice buzz sq ratio wram arp pitch vol duty noise cube cubeY cubeZ clock semi rate sync mix', all => lines('const STARTS = [', all.map(([name, { tip, ...chip }]) =>
    `{ name: ${quoted(name)}, tip: ${quoted(tip)}, chip: { ${Object.entries(chip).map(([k, v]) => k + ': ' + (isMap(v) ? macro(v) : js(v))).join(', ')} } }`), ']'), 'ui/os/app/chip.js'],
  envelopes: ['Record<string, Partial<Env>>', 'pts sus ls le loop r', all => keyed('A.MSEG_SHAPES', all), 'ui/os/app/vintage.js'],
  sounds: ['Record<string, Sound>', 'preset kit low gate mono level pan echo room fold swing cut res', all => keyed('const SOUNDS', all), 'ui/os/app/one-line.js'],
  skies: ['', 'sky far near grass leaf sun falls air winter', all => keyed('const SKY', all), 'ui/stoats-land.js'],
};
/** a folder's scripts by such a table: what they leave (got), the things, and the blocks */
async function shelf(folder, table) {
  const items = {}, blocks = [], got = {};
  for (const [name, [type, keys, write, file = 'ui/stellate.js']] of Object.entries(table)) {
    const at = folder + '/' + name + '.spl', all = Object.entries(got[name] = await left(at, name));
    for (const [id, o] of all) { const odd = keys && Object.keys(o).find(k => !keys.split(' ').includes(k)); if (odd) throw Error(lineOf(at, id) + ': ' + id + ' has ' + odd + ', which is not one of ' + keys.replaceAll(' ', ', ')); items[name + ' ' + id] = o; }
    blocks.push([file, name, at, (type ? '/** @type {' + type + '} */\n' : '') + write(all)]);
  }
  return { items, blocks, got };
}

// ---------------------------------------------------------------- the kinds
// each: { id, about, make() } where make gives { files: {path: text}, items: {name: data}, words: [[id, text, note]], blocks }.
// A block, [file, name, script, text], is a part of a file that is otherwise written by hand: it stands between // <spl NAME> and // </spl>
const KINDS = [{
  id: 'styles', about: 'The ways a genre\'s players know by name (ui/spl/styles, a file to a player)',
  async make() {
    // each player's words: what an id begins with, and what a translator is told
    const SAY = { bassline: ['bass-style-', 'What a way to play the bass is'], comping: ['chord-style-', 'What a way to play chords is'], melody: ['tune-style-', 'What a kind of tune is'],
      beat: ['beat-style-', 'What a drummer is'], flow: ['rap-style-', 'What a way to rap is'] };
    const items = {}, words = [], parts = [];
    for (const [id, [start, note]] of Object.entries(SAY)) {
      const file = 'styles/' + id + '.spl', styles = await left(file, 'styles'), { FIELDS, check } = generator(id), rows = [];
      for (const [name, { about, ...rest }] of Object.entries(styles)) {
        const fail = say => { throw Error(lineOf(file, name) + ': ' + name + ' ' + say); };
        if (name !== name.toLowerCase()) fail('is written in small letters'); if (typeof about !== 'string' || !about) fail('says nothing of itself: give it an about');
        for (const [k, v] of Object.entries(rest)) if (k !== 'bar') { if (!FIELDS[k] || k === 'style') fail('has ' + k + ', which is not one of ' + Object.keys(FIELDS).slice(1).join(', ')); const bad = check(k, v, rest.bar || 16); if (bad) fail(k + ' ' + bad); }
        items[id + ' ' + name] = { about, ...rest }; words.push([start + slug(name), about, note + ': ' + name]);
        rows.push('  ' + word(name) + ': { get about() { return msg(' + quoted(start + slug(name)) + '); }' + Object.entries(rest).map(([k, v]) => ', ' + word(k) + ': ' + js(v)).join('') + ' },\n');
      }
      parts.push(id + ': {\n' + rows.join('') + '},\n');
    }
    const top = 'STELLATE 88: the ways the generators know by name. Made by tools/content.mjs from ui/spl/styles: change them there.';
    return { items, words, files: { 'ui/generators/styles.js': script(top, 'S88Styles', 'STYLES', L10N + 'const STYLES = {\n' + parts.join('') + '};\n') } };
  },
}, {
  id: 'rooms', about: 'What stands ready in the rooms: presets, sounds, drones and tunings (ui/spl/rooms, a file to a room)',
  async make() {
    const items = {}, words = [], blocks = [];
    for (const [room, { js: file, name = 'presets', keys, say, note, about, write }] of Object.entries(ROOMS)) {
      const at = 'rooms/' + room + '.spl', all = Object.entries(await left(at, name));
      for (const [id, o] of all) {
        const fail = say => { throw Error(lineOf(at, id) + ': ' + id + ' ' + say); }, odd = Object.keys(o).find(k => !keys.split(' ').includes(k));
        if (typeof o.name !== 'string' || !o.name) fail('has no name'); if (odd) fail('has ' + odd + ', which is not one of ' + keys.replaceAll(' ', ', '));
        items[room + ' ' + id] = o; if (say) words.push([say + id, o.name, note]);
        if (about) { if (typeof o.about !== 'string' || !o.about) fail('says nothing of itself: give it an about'); words.push([about[0] + id, o.about, about[1] + ': ' + o.name]); }
      }
      blocks.push([file, room, at, write(all)]);
    }
    return { items, words, blocks };
  },
}, {
  id: 'band', about: 'What the band knows of each style: words, chords, fills, drummers, rooms, mixes (ui/spl/band), written into ui/stellate.js',
  async make() {
    const { items, blocks, got } = await shelf('band', BAND);
    for (const [id, o] of Object.entries(got.drummers)) { const no = (o.fills || []).find(f => !got.fills[f]); if (no) throw Error(lineOf('band/drummers.spl', id) + ': there is no fill called ' + no + ' in fills.spl'); }
    return { items, blocks };
  },
}, {
  id: 'starts', about: 'What stands ready to begin from: chips, envelopes, picture sources, a one-line song\'s sounds, skies (ui/spl/starts)',
  make: () => shelf('starts', STARTS),
}, {
  id: 'stoats', about: 'The drum patterns of STOATS (ui/spl/stoats, a file to a family, and index.spl for the book)',
  async make() {
    const files = {}, items = {}, { groups, families, kits } = await left('stoats/index.spl', 'book'), there = scripts('stoats').filter(n => n !== 'index');
    const odd = families.find(n => !there.includes(n)) || there.find(n => !families.includes(n)); if (odd) throw Error('ui/spl/stoats/index.spl: ' + odd + ' is a family without a script, or a script that is not in families');
    const book = { groups: Object.entries(groups).map(([id, name]) => ({ id, name })), families, kits }; items.index = book; files['ui/stoats/index.json'] = JSON.stringify(book, null, 1) + '\n';
    const KEYS = 'name tempo grid metre groups swing kit names sounds level from drums adds why listen'.split(' ');
    for (const id of families) {
      const file = 'stoats/' + id + '.spl', { name, about, group, kit, sky, patterns } = await left(file, 'family'), head = { id, name, group, kit, sky, about };
      if (!groups[group]) throw Error(lineOf(file, 'group:') + ': there is no group ' + group + ' in index.spl');
      items[id] = head; const rows = Object.entries(patterns).map(([k, p]) => {
        const no = say => { throw Error(lineOf(file, k) + ': ' + k + ' ' + say); }, bad = Object.keys(p).find(x => !KEYS.includes(x)); if (bad) no('has ' + bad + ', which is not one of ' + KEYS.join(', '));
        for (const x of ['name', 'tempo', 'level', 'from', 'drums', 'adds', 'why', 'listen']) if (p[x] == null) no('has no ' + x);
        return items[id + ' ' + k] = { id: k, ...p }; });
      // (a line to a pattern: the page reads it, a person reads the script)
      files['ui/stoats/' + id + '.json'] = JSON.stringify(head).slice(0, -1) + ',"patterns":[\n' + rows.map(p => JSON.stringify(p)).join(',\n') + '\n]}\n';
    }
    return { files, items };
  },
}, {
  id: 'film', about: 'Transitions and the Loss Studio\'s panels (ui/spl/film). What is in a thing is looked over by npm run spl:index, which reads what is made here',
  async make() {
    const files = {}, items = {}, put = (at, kind, file, id, d, keys, more) => { const odd = Object.keys(d).find(k => !keys.split(' ').includes(k)), no = keys.split(' ').find(k => d[k] == null && !'preset pad variants'.includes(k));
      if (odd || no) throw Error(lineOf(at, id) + ': ' + id + (odd ? ' has ' + odd + ', which is not one of ' + keys.replaceAll(' ', ', ') : ' has no ' + no)); const f = 'ui/' + kind + '/' + file + '.json';
      if (files[f]) throw Error(lineOf(at, id) + ': there are two of ' + file); items[kind + ' ' + file] = more; files[f] = laid(more) + '\n'; };
    for (const [name, d] of Object.entries(await left('film/transitions.spl', 'transitions'))) put('film/transitions.spl', 'transitions', slug(name), name, d, 'icon about slot colour pad steps', { name, ...d });
    for (const [id, d] of Object.entries(await left('film/loss.spl', 'loss'))) put('film/loss.spl', 'loss', id, id, d, 'title about panel', d);
    return { files, items };
  },
}, {
  id: 'sounds', about: 'The pages of the Synth Book, a file to a section, and index.spl for the book (ui/spl/sounds; docs/SYNTH-BOOK.md). Every record of ui/synthbook/records is a page too, unless a page here has it',
  async make() {
    const files = {}, items = {}, { sections, families, others, dials = {}, words = {}, fittings = {}, order, aliases } = await left('sounds/index.spl', 'book'), there = scripts('sounds').filter(n => n !== 'index'), taken = new Map(), shelves = [];
    const odd = sections.find(n => !there.includes(n)) || there.find(n => !sections.includes(n)); if (odd) throw Error('ui/spl/sounds/index.spl: ' + odd + ' is a section without a script, or a script that is not in sections');
    const PAGE = 'title say sound of set dials pins photo input draw record history riff bpm trim'.split(' '), SOUND = /^(patches|racks|thing|page|ops?|effect|circuit|filter):.+/, WORKS = /^(effect|circuit|filter):/, INPUTS = ['voice', 'drums', 'chord', 'noise', 'track'], old = JSON.parse(read('ui/synthbook/index.json')).records;
    const recordOf = id => JSON.parse(read('ui/synthbook/records/' + id + '.json')), byRecord = new Map();
    for (const id of sections) {
      const at = 'sounds/' + id + '.spl', { name, kind, about, pages } = await left(at, 'section'), out = {};
      if (!name || !about || !['sound', 'effect'].includes(kind)) throw Error(lineOf(at, 'name:') + ': a section has a name, an about and a kind, sound or effect');
      for (const [k, p] of Object.entries(pages || {})) {
        const no = say => { throw Error(lineOf(at, k) + ': ' + k + ' ' + say); }, bad = Object.keys(p).find(x => !PAGE.includes(x)), ends = (String(p.say).match(/[.?!](\s|$)/g) || []).length;
        if (slug(k) !== k) no('is not an address: small letters, figures and hyphens'); if (bad) no('has ' + bad + ', which is not one of ' + PAGE.join(', '));
        if (typeof p.title !== 'string' || p.title.length > 40) no('needs a title of 40 letters at most'); if (typeof p.say !== 'string' || p.say.length > 420 || ends < 2) no('needs a say: two or three sentences, 420 letters at most');
        if (!SOUND.test(p.sound || '')) no('needs a sound: patches:, racks:, thing:, page:, op:, ops:, effect:, circuit: or filter:, and a name'); if (WORKS.test(p.sound) !== (kind === 'effect')) no('is ' + p.sound + ', in a section of ' + kind + 's');
        const n = Object.keys(p.dials || {}).length; if (n ? n < 3 || n > 6 : !p.record) no('has ' + n + ' dials: three to six'); if (p.input && !INPUTS.includes(p.input)) no('has input ' + p.input + ', which is not one of ' + INPUTS.join(', '));
        if (p.record) { if (byRecord.has(p.record)) no('has the record of ' + byRecord.get(p.record)); if (!old.some(r => r.id === p.record)) no('has a record that is not there: ' + p.record); byRecord.set(p.record, id + '/' + k); }
        if (p.trim != null && !(!WORKS.test(p.sound) && Number.isFinite(p.trim) && p.trim < 0 && p.trim >= -24)) no('has an invalid trim');
        if (p.pins) {
          if (Object.keys(p.dials).some(k => /^eq\./.test(k) || (/\.fine$/.test(k) && !/pitch|tuning/i.test(p.title)))) no('uses track EQ or fine tuning');
          const args = (p.draw || []).flatMap(row => row.slice(1)).filter(k => typeof k === 'string');
          if (new Set(args).size !== args.length) no('repeats a drawing control');
          if (Object.keys(p.pins).length !== 3) no('needs three pins');
          for (const [dial, pin] of Object.entries(p.pins)) {
            if (!Object.hasOwn(p.dials, dial) || !Array.isArray(pin) || pin.length !== 2 ||
                !Number.isFinite(pin[0]) || typeof pin[1] !== 'string' || !pin[1].trim()) no('has a bad pin on ' + dial);
          }
        }
        if (p.photo && (slug(p.photo) !== p.photo || !existsSync(join(ROOT, 'ui/kit/shelf/inst-' + p.photo + '.webp')))) no('has no photo of ' + p.photo);
        out[k] = p;
      }
      shelves.push({ id, name, kind, about, at, pages: out });
    }
    // (a record nobody has written a page for is one as it stands: its sentence and its question, and what it says can be taken away)
    const dialsOf = r => Object.fromEntries([...new Set(r.defines.flatMap(d => Object.keys(d.remove)))].filter(k => k !== 'model').slice(0, 6).map(k => [k, words[r.id]?.[k] || (/^page:/.test(recordOf(r.id).sound) && words.drawings?.[k]) || '']));
    for (const r of old) {
      const own = byRecord.get(r.id), rec = recordOf(r.id), family = Object.keys(families).find(f => r.id.startsWith(f + '/')), s = shelves.find(x => x.id === (own ? own.split('/')[0] : others[r.id] || families[family]));
      if (!s) throw Error('ui/spl/sounds/index.spl: no section for the record ' + r.id); const name = own ? own.split('/')[1] : r.id.split('/').pop(), p = s.pages[name];
      if (p && !own) throw Error(lineOf(s.at, name) + ': ' + name + ' has the name of the record ' + r.id + ': give it as its record, or call it something else');
      s.pages[name] = { title: nice(rec.title), say: rec.sentence + ' ' + rec.question, sound: rec.sound, record: r.id, ...(rec.set ? { set: rec.set } : {}), ...p, of: [...(rec.also || []), ...((p || {}).of || []), ...(fittings[r.id] || [])], dials: (p || {}).dials || dials[r.id] || dialsOf(rec) };
    }
    const index = shelves.map(({ id, name, kind, about, pages }) => {
      const keys = order[id];
      if (new Set(keys).size !== keys.length || keys.some(k => !pages[k])) throw Error('Bad contents order in ' + id);
      const all = [...keys, ...Object.keys(pages).filter(k => !keys.includes(k))].map(k => [k, pages[k]]);
      items[id] = { name, kind, about };
      for (const [k, p] of all) { const at = taken.get(p.title.toLowerCase()); if (at) throw Error('two pages are called ' + p.title + ': ' + at + ' and ' + id + '/' + k); taken.set(p.title.toLowerCase(), id + '/' + k); items[id + ' ' + k] = p; }
      files['ui/synthbook/pages/' + id + '.json'] = '{\n' + all.map(([k, p]) => JSON.stringify(k) + ': ' + JSON.stringify(p)).join(',\n') + '\n}\n';
      return { id, name, kind, about, pages: all.map(([k, p]) => [k, p.title, p.sound, p.of || [], aliases[id + '/' + k] || []]) };
    });
    files['ui/synthbook/pages/index.json'] = '[\n' + index.map(s => JSON.stringify(s)).join(',\n') + '\n]\n';
    return { files, items };
  },
}];

// ---------------------------------------------------------------- all of it
/** every kind made: { files, items: {'KIND NAME': data} } @param {string} [only] */
export async function build(only) {
  const files = {}, items = {}, words = new Map();
  for (const kind of KINDS) {
    if (only && kind.id !== only) continue;
    const made = await kind.make(); Object.assign(files, made.files);
    for (const [f, name, at, body] of made.blocks || []) {
      const was = files[f] ?? read(f), from = was.indexOf('// <spl ' + name + '>'), to = was.indexOf('// </spl>\n', from); if (from < 0 || to < 0) throw Error(f + ' has no place for ' + name + ': // <spl ' + name + '> and // </spl>');
      files[f] = was.slice(0, from) + '// <spl ' + name + '> made by tools/content.mjs from ui/spl/' + at + ': change it there\n' + body + was.slice(to);
    }
    for (const [k, v] of Object.entries(made.items)) items[kind.id + ' ' + k] = v;
    for (const [id, text, note] of made.words || []) { if (words.has(id)) throw Error(kind.id + ': two texts are called ' + id); words.set(id, [text, note]); }
  }
  if (!only) files['ui/locales/en/content.ftl'] = '### What is written in SPL: made by tools/content.mjs. Change the words in the scripts under ui/spl.\n\n' +
    [...words].map(([id, [text, note]]) => '# ' + note + '.\n' + id + ' = ' + text.replace(/[{}]/g, '{"$&"}') + '\n').join('');
  return { files, items };
}
/** what each thing means: a room's as the page has it (PAGE: tests/content-page.mjs), any other's as its script says it. The Synth Book's
 *  pages have no print: many hands add them at once, and their file already is what the script says */
export const meant = (items, page) => ({ ...Object.fromEntries(Object.entries(items).filter(([k]) => !/^(rooms|sounds) /.test(k))), ...page });
/** a print of each thing, a line each: its kind, its name and what it says @param {Record<string, any>} items */
/** a power is not the same in its last figure on every machine: twelve figures are printed */
const figures = (_, v) => typeof v === 'number' && !Number.isInteger(v) ? Number(v.toPrecision(12)) : v;
export const prints = items => Object.entries(items).map(([k, v]) => k + '\t' + createHash('sha256').update(JSON.stringify(v, figures)).digest('hex').slice(0, 16) + '\n').join('');

async function main() {
  const argv = process.argv.slice(2), rest = argv.filter(a => !a.startsWith('--'));
  if (rest[0]) {
    if (!KINDS.some(k => k.id === rest[0])) throw Error('no kind ' + rest[0] + ' (' + KINDS.map(k => k.id).join(', ') + ')');
    const { items } = await build(rest[0]), all = Object.fromEntries(Object.entries(items).map(([k, v]) => [k.slice(rest[0].length + 1), v])), one = rest.slice(1).join(' ');
    if (one && !all[one]) throw Error('no ' + one + ' in ' + rest[0]); console.log(JSON.stringify(one ? all[one] : all, null, 1)); return;
  }
  const { files, items } = await build(), stale = [];
  for (const [f, text] of Object.entries(files)) { const at = join(ROOT, f); if (existsSync(at) && readFileSync(at, 'utf8') === text) continue; stale.push(f); if (!argv.includes('--check')) { mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, text); } }
  if (argv.includes('--prints')) writeFileSync(PRINTS, prints(meant(items, await (await import('../tests/content-page.mjs')).rooms(ROOT))));
  if (argv.includes('--check') && stale.length) throw Error(stale.join(', ') + ': not what the scripts make. Run node tools/content.mjs');
  if (stale.length) console.log('wrote ' + stale.join(', '));
  console.log(Object.keys(items).length + ' things of ' + KINDS.map(k => k.id).join(', ') + ', in ' + Object.keys(files).length + ' files' + (argv.includes('--check') ? ': up to date' : ''));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main().catch(e => { console.error(e.message); process.exit(1); });
