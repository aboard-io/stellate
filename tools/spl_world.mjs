// The theory shelf (docs/THEORY-PLAN.md): every rhythm, scale and tuning of ui/spl/theory/{rhythm,scale,tuning}/PLACE/NAME.spl, and every example of ui/spl/theory/SUBJECT/PLACE/NAME.spl,
// run, checked, and written as one file the program reads, ui/spl/theory/index.json. What a genre's composer needs of the
// rhythms, scales and tunings, their steps and strokes without the words about them, goes to ui/generators/shelf.js too.
//   node tools/spl_world.mjs           write it
//   node tools/spl_world.mjs --words   print the translator's Fluent template
//   node tools/spl_world.mjs --check   say if it is out of date, or if a value is wrong
// What is checked: a name, a place, who plays it, how it is used, a source and how sure (sources, varies, own); a rhythm's
// groups add up to its pulses, there is a stroke or nothing for every pulse, every stroke is one its drums have, every
// drum is a pad of a kit the program has; a scale's steps climb inside its period, and its ways, rests and phrases
// name notes it has; an example's parts are the same length, no longer than a pattern, each on a sound the program has.
import S88L10n from '../ui/lib/l10n/index.js';
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const UI = fileURLToPath(new URL('../ui/', import.meta.url)), DIR = join(UI, 'spl/theory'), OUT = join(DIR, 'index.json'), SHELF = join(UI, 'generators/shelf.js');
const read = f => readFileSync(join(UI, f), 'utf8');
const box = vm.createContext({ S88L10n, window: { S88: {} }, console });
for (const f of ['os/core/spl.js', 'os/music/world.js']) vm.runInContext(read(f), box, { filename: f });
const { S88Spl: Spl, S88World: W } = box.window;
const kits = new Map(JSON.parse(read('presets/kits.json')).map(k => [k.name.toUpperCase(), (k.kit || []).map(p => String(p.name).toUpperCase())]));
const patches = new Set((l => Array.isArray(l) ? l : l.presets)(JSON.parse(read('presets/patches.json'))).map(p => p.name));
const FIELDS = {
  rhythm: ['id', 'name', 'native', 'said', 'kind', 'place', 'region', 'who', 'pulses', 'groups', 'step', 'triple', 'ends', 'tempo', 'hands', 'counts', 'strokes', 'hits', 'lines', 'late', 'kit', 'use', 'varies', 'sure', 'source'],
  scale: ['id', 'name', 'native', 'said', 'kind', 'place', 'region', 'who', 'steps', 'keys', 'period', 'names', 'up', 'down', 'king', 'second', 'rests', 'parts', 'phrases', 'time', 'use', 'varies', 'sure', 'source'],
  tuning: ['id', 'name', 'native', 'said', 'kind', 'place', 'region', 'who', 'steps', 'period', 'names', 'ratios', 'phrases', 'use', 'varies', 'sure', 'source'],
  example: ['id', 'name', 'native', 'said', 'kind', 'place', 'region', 'who', 'bpm', 'parts', 'marks', 'use', 'varies', 'sure', 'source'],
};
export const REGIONS = ['Everywhere', 'Africa', 'West Asia', 'South Asia', 'Southeast Asia', 'East Asia', 'Central and North Asia', 'Europe', 'The Caribbean', 'North America', 'South America', 'Oceania', 'New'];
const HANDS = ['sam', 'clap', 'wave', 'laghu', 'drutam', 'anudrutam'];
export function check(kind, x) {
  const bad = [], no = (t, why) => { if (t) bad.push(why); }, int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  for (const k of Object.keys(x)) no(!FIELDS[kind].includes(k), 'has ' + k + ', which no ' + kind + ' has');
  for (const k of ['name', 'kind', 'place', 'region', 'who', 'use']) no(typeof x[k] !== 'string' || !x[k], 'has no ' + k);
  no(!REGIONS.includes(x.region), 'is in the region ' + x.region + ', not one of ' + REGIONS.join(', '));
  no(!['sources', 'varies', 'own'].includes(x.sure), 'does not say how sure it is (sources, varies or own)');
  no(!Array.isArray(x.source) || !x.source.length, 'names no source'); no(x.sure === 'varies' && !x.varies, 'varies, and does not say how');
  if (kind === 'example') {
    const q = W.score(x); no(!(x.bpm >= 20 && x.bpm <= 300), 'has no bpm'); no(!q.parts.length || q.parts.length > 8, 'has no parts, or more than 8'); no(!q.len || q.len > 256, 'is not 1 to 256 steps long');
    for (const p of q.parts) { no(!p.name || p.name !== String(p.name).toUpperCase() || p.name.length > 16, 'has a part with no name, or one that is not in capitals or is over 16 letters'); no(!patches.has(p.sound), 'has the sound ' + p.sound + ', which the program does not'); no(p.bad, 'has ' + p.bad + ' in ' + p.name); no(p.len !== q.len, 'has ' + p.name + ' ' + p.len + ' steps long, of ' + q.len); no(!p.notes.length, 'has ' + p.name + ' with no notes'); }
    for (const p of q.parts) {
      no(!Number.isFinite(p.tune) || Math.abs(p.tune) > 100, p.name + ' needs tune in cents from -100 to 100');
    }
    for (const m of q.marks) no(!int(m.at, 0, q.len - 1) || !int(m.len, 1, q.len - m.at) || !m.says, 'has a mark that is outside it, or says nothing');
    return bad;
  }
  if (kind === 'rhythm') {
    const n = x.pulses, rows = (x.kit || []).map(k => k.name);
    no(!int(n, 1, 64), 'has no pulses'); no(!int(x.step, 1, 8), 'has no step (grid steps a pulse, 1 to 8)'); no(n * x.step > 256, 'is longer than a pattern'); no(!(x.tempo >= 20 && x.tempo <= 900), 'has no tempo');
    no(!Array.isArray(x.groups) || x.groups.reduce((a, b) => a + b, 0) !== n, 'has groups that do not add up to its pulses');
    if (x.hands) { no(x.hands.length !== x.groups.length, 'has a hand sign too many or too few'); for (const h of x.hands) no(!HANDS.includes(h), 'has the hand sign ' + h + ', not one of ' + HANDS.join(', ')); }
    if (x.counts) no(x.counts.length !== n, 'has counts for ' + x.counts.length + ' pulses of ' + n);
    no(!x.strokes && !x.lines, 'has neither strokes nor lines');
    if (x.strokes) { const p = W.pulsesOf(x.strokes); no(p.length !== n, 'has strokes for ' + p.length + ' pulses of ' + n); for (const w of new Set(p.flat())) no(w !== '-' && !(x.hits || {})[w], 'has the stroke ' + w + ', which its drums do not'); for (const [w, l] of Object.entries(x.hits || {})) for (const r of l) no(!rows.includes(r), 'plays ' + w + ' on ' + r + ', which its kit has not'); }
    for (const [r, l] of Object.entries(x.lines || {})) { no(!rows.includes(r), 'has a line for ' + r + ', which its kit has not'); no(!/^[xXo.]+$/.test(l), 'has a line that is not x, X, o and .: ' + l); no(l.length > n, 'has a line longer than its cycle: ' + r); }
    for (const k of x.kit || []) { const [kit, pad] = String(k.from).split('/'); no(!(kits.get(kit.toUpperCase()) || []).includes(String(pad).toUpperCase()), 'plays ' + k.from + ', which no kit has'); no(!int(k.level, 1, 127), 'has a drum with no level'); }
    no(!(x.kit || []).length || x.kit.length > 8, 'has no kit, or one of more than 8 drums');
    const hits = bad.length ? [] : W.hits(x); no(!bad.length && !hits.length, 'plays nothing');
  } else {
    const s = x.steps || [], per = x.period || 1200, n = s.length; no(s[0] !== 0, 'does not start at 0'); no(s.some((c, i) => i && !(c > s[i - 1])) || s[n - 1] >= per, 'has steps that do not climb inside its period'); no(!n || n > 64, 'has no steps');
    if (x.keys) no(!Array.isArray(x.keys) || x.keys.length !== n || x.keys[0] !== 0 || !x.keys.every(k => int(k, 0, 11)), 'needs a key from 0 to 11 for each of its notes');
    if (x.names) no(x.names.length !== n, 'has ' + x.names.length + ' names for ' + n + ' notes'); if (x.ratios) no(x.ratios.length !== n, 'has ratios for some notes only');
    for (const k of ['up', 'down', 'rests']) for (const d of x[k] || []) no(!int(d, 1, n), 'has ' + k + ' with the note ' + d); for (const k of ['king', 'second']) if (x[k] != null) no(!int(x[k], 1, n), 'has no note ' + x[k] + ' for ' + k);
    for (const p of x.phrases || []) for (const d of p) no(!int(d, 1 - n, 2 * n + 1), 'has a phrase with the note ' + d);
    if (!bad.length && W.fits(x)) { const keys = W.keys(x); no(new Set(keys).size !== n || keys.some((k, i) => i && k <= keys[i - 1]), 'does not fit on the keys: ' + keys); const t = W.tuning(x); no(t && t.scale.some((c, i) => i && c <= t.scale[i - 1]), 'makes a tuning that does not climb'); }
  }
  return bad;
}
const files = dir => readdirSync(join(DIR, dir), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1).flatMap(f => f.isDirectory() ? files(dir + '/' + f.name) : f.name.endsWith('.spl') ? [dir + '/' + f.name] : []);
export async function gather() {
  const list = [], errors = [];
  for (const root of ['rhythm', 'scale', 'tuning', ...W.EXAMPLES]) for (const f of existsSync(join(DIR, root)) ? files(root) : []) {
    const kind = W.sort({ id: f });
    const id = f.slice(0, -4), text = readFileSync(join(DIR, f), 'utf8'); let got = null;
    const r = await Spl.run(text, { song: () => ({}), has: c => c === 'theory.use', check: () => [], whyNot: () => '', lib: n => { try { return read('spl/libraries/' + n + '.spl'); } catch { return null; } }, exec: (c, a) => { got = a; return true; } });
    if (!r.ok) { errors.push(f + ', line ' + r.line + ': ' + r.error); continue; }
    if (!got || got.id !== id || !got.thing) { errors.push(f + ': its last line is not  theory.use id="' + id + '" thing=' + kind); continue; }
    if (f.split('/').length !== 3) errors.push(f + ': a file is ' + root + '/PLACE/NAME.spl');
    if (!/^# @title .+/.test(text) || !/^# @about .+/m.test(text)) errors.push(f + ': no # @title or # @about');
    const x = JSON.parse(JSON.stringify(Object.assign({ id }, got.thing))); errors.push(...check(kind, x).map(b => f + ' ' + b)); list.push(x);
  }
  return { list, errors, text: '[\n' + list.map(x => JSON.stringify(x)).join(',\n') + '\n]\n' };
}
// ---- the composer's part of it: a script, since a genre is composed at once, in the page and in node, with nothing to wait for
const NEEDS = { rhythm: ['name', 'kind', 'pulses', 'groups', 'step', 'triple', 'ends', 'tempo', 'hands', 'strokes', 'hits', 'lines', 'late', 'kit'], scale: ['name', 'kind', 'steps', 'keys', 'period'], tuning: ['name', 'kind', 'steps', 'period'] };
export function shelf(list) {
  const line = x => { const o = { id: x.id }; for (const k of NEEDS[W.sort(x)]) if (x[k] !== undefined) o[k] = x[k];
    if (o.hits) { const used = new Set(W.pulsesOf(o.strokes).flat()); o.hits = Object.fromEntries(Object.entries(o.hits).filter(([w]) => used.has(w))); } return JSON.stringify(o); };
  return `// Made by tools/spl_world.mjs from ui/spl/theory: change the record there, then run it. The rhythms, scales and tunings of the
// theory shelf as a genre's composer needs them. The rest of each record is in ui/spl/theory/index.json.
(function (/** @type {any} */ root) {
'use strict';
const LIST = [
${list.filter(x => NEEDS[W.sort(x)]).map(line).join(',\n')}
];
const AT = new Map(LIST.map(x => [x.id, x]));
const API = { list: LIST, get: (/** @type {string | undefined} */ id) => AT.get(String(id || '')) || null };
root.S88TheoryShelf = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
`; }
// ---- the lessons: ui/spl/studios/theory-SUBJECT/NAME.spl, each with an @order line, and the lessons there were before
export const SUBJECTS = ['sound', 'rhythm', 'pitch', 'melody', 'harmony', 'form', 'colour', 'words', 'writing', 'chance'];
const ALSO = { sound: ['learn:ear', 'studio:oscillator-study'], rhythm: ['course:drums', 'studio:pulse', 'studio:drum-and-bass'], pitch: ['learn:cof', 'studio:tonnetz-lattice'], melody: ['course:counterpoint', 'studio:melody', 'studio:fux'], harmony: ['learn:chords', 'course:harmony', 'course:bass', 'studio:chord-compass'],
  form: ['learn:form', 'studio:form'], colour: ['studio:mix', 'studio:horns'], words: ['studio:sing-a-line'], writing: ['room:score'], chance: ['studio:life-sequencer', 'studio:gravity-arp'] };
const nice = t => { const l = t.toLowerCase(); return l[0].toUpperCase() + l.slice(1); };
export function lessons(errors) {
  const base = join(UI, 'spl/studios'), tag = (text, t) => (new RegExp('^#\\s*@' + t + '\\s+(.+)$', 'm').exec(text) || [])[1] || '';
  return SUBJECTS.map(id => { const dir = join(base, 'theory-' + id); let names = []; try { names = readdirSync(dir).filter(f => f.endsWith('.spl')).sort(); } catch { /* none yet */ }
    const own = names.map(f => { const text = readFileSync(join(dir, f), 'utf8'), o = +tag(text, 'order'); if (!o) errors.push('studios/theory-' + id + '/' + f + ' has no # @order'); return { id: 'studio:' + f.slice(0, -4), title: tag(text, 'title'), about: tag(text, 'about'), order: o }; }).sort((a, b) => a.order - b.order);
    const also = ALSO[id].map(a => { const m = /^studio:(.+)$/.exec(a); return m ? { id: a, title: nice(tag(readFileSync(join(base, m[1] + '.spl'), 'utf8'), 'title') || m[1].replace(/-/g, ' ')) } : { id: a }; });
    return { id, lessons: own.map(({ order, ...x }) => x), also }; });
}
// Run the lessons too. A library or helper can supply a whole step, or part of a sentence.
export async function template(list, subjects, errors) {
  const lines = [], seen = new Set();
  const say = (id, text) => {
    if (!/^[a-z][a-z0-9_-]*$/.test(id) || seen.has(id)) errors.push('Bad or repeated message ' + id);
    seen.add(id);
    const value = text.replace(/[{}]/g, c => '{ "' + c + '" }').replace(/\n/g, '\n    ');
    lines.push(id + ' = ' + value);
    return text;
  };
  lines.push('## Regions');
  for (const r of REGIONS) W.regionWords(r, say);
  for (const x of list) {
    lines.push('\n## ' + x.id);
    W.recordWords(x, (id, text) => id.startsWith('world-region-') ? text : say(id, text));
  }
  for (const subject of subjects) for (const item of subject.lessons) {
    const name = item.id.slice(7), file = 'spl/studios/theory-' + subject.id + '/' + name + '.spl';
    const session = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
    const result = await Spl.run(read(file), {
      song: () => ({}), has: () => false, exec: () => false, check: () => [], whyNot: () => '',
      lib: n => { try { return read('spl/libraries/' + n + '.spl'); } catch { return null; } }
    }, session);
    const room = session.vars.get('room');
    if (!result.ok || !Array.isArray(room?.lesson)) {
      errors.push(file + ': ' + (result.error || 'missing lesson'));
      continue;
    }
    lines.push('\n## ' + file);
    W.lessonWords(name, { ...item, lesson: room.lesson }, say);
  }
  return lines.join('\n') + '\n';
}

export async function worldWords() {
  const { list, errors } = await gather();
  const words = await template(list, lessons(errors), errors);
  if (errors.length) throw Error(errors.join('\n'));
  return words;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--words')) process.stdout.write(await worldWords());
  else await build();
}
async function build() {
  const { list, errors, text } = await gather(), subjects = lessons(errors);
  await template(list, subjects, errors);
  const less = '[\n' + subjects.map(x => JSON.stringify(x)).join(',\n') + '\n]\n', LESS = join(DIR, 'lessons.json');
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  const n = k => list.filter(x => x.id.startsWith(k)).length, said = n('rhythm') + ' rhythms, ' + n('scale') + ' scales, ' + n('tuning') + ' tunings, ' + list.filter(x => W.sort(x) === 'example').length + ' examples';
  if (process.argv.includes('--check')) { let was = ''; try { was = readFileSync(OUT, 'utf8'); } catch { /* none yet */ } let said2 = ''; try { said2 = readFileSync(LESS, 'utf8'); } catch { /* none yet */ } let made = ''; try { made = readFileSync(SHELF, 'utf8'); } catch { /* none yet */ } if (was !== text || said2 !== less || made !== shelf(list)) { console.error('ui/spl/theory/index.json, lessons.json or ui/generators/shelf.js is out of date: node tools/spl_world.mjs'); process.exit(1); } console.log('ui/spl/theory/index.json: up to date (' + said + ')'); }
  else { writeFileSync(OUT, text); writeFileSync(LESS, less); writeFileSync(SHELF, shelf(list)); console.log(said); }
  // (the scales a genre may name that had no record yet: each goes from generators/scales.js when it has one)
  const { WAITING, IDS } = createRequire(import.meta.url)('../ui/generators/scales.js'), here = Object.keys(WAITING).filter(k => list.some(x => x.id === IDS[k]));
  if (here.length) console.log('Now on the shelf, so take them out of WAITING in ui/generators/scales.js: ' + here.join(', '));
}
