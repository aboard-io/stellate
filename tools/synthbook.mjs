// THE SYNTH BOOK, BUILT AND TRIED (docs/SYNTH-BOOK.md).
//   node tools/synthbook.mjs                 checks every record, writes ui/synthbook/index.json, and lists by name every
//                                            sound of the library that has no record (--short: how many, by family)
//   node tools/synthbook.mjs --check         the same, writing nothing: fails if the index is old or a record is faulty
//   node tools/synthbook.mjs audit clarinet  plays the records whose ids hold the word, takes away each of the three and
//                                            sweeps every setting; with no word, every record whose source has changed
//   node tools/synthbook.mjs audit --all     every record, several at once
//   node tools/synthbook.mjs try SOUND KEYS '{"tongue":0}'   what each measure does when a setting moves: for writers
//   node tools/synthbook.mjs pages           the pages of the book, and everything of the app that still lacks one, by section. What lacks
//                                            one is in tests/golden/synthbook-lacking.txt, and this takes out what has one now. It adds nothing:
//                                            a new thing without a page is a fault (--check: writes nothing; --short: the numbers alone)
// What an audit heard is kept beside the records, in ui/synthbook/heard, with a mark of the record it heard.
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ui = fileURLToPath(new URL('../ui/', import.meta.url)), RECORDS = join(ui, 'synthbook/records'), HEARD = join(ui, 'synthbook/heard');
const INDEX = join(ui, 'synthbook/index.json');
const read = f => JSON.parse(readFileSync(f, 'utf8'));
const files = dir => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []).flatMap(e => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.json') ? [join(dir, e.name)] : []));
const idOf = f => relative(RECORDS, f).replace(/\.json$/, '').split('\\').join('/');
const heardOf = id => join(HEARD, id + '.json');
/** what an audit depends on in a record: its words may be mended without a new hearing */
const mark = r => createHash('sha256').update(JSON.stringify([r.sound, r.set, r.play, r.defines.map(d => [d.remove, d.measure]), r.strange.map(s => s.set)])).digest('hex').slice(0, 12);

export function records() {
  return files(RECORDS).sort().map(f => {
    let record = null, fault = null;
    try { record = read(f); } catch (e) { fault = 'cannot be read: ' + e.message; }
    return { id: idOf(f), record, fault };
  });
}
/** what sounds and has no record: every sound of the library that is a model, by the shelf it is on */
function without(Lib, all) {
  const has = new Set(all.flatMap(({ record: r }) => (r ? [r.sound, ...(r.also || [])] : [])));
  const out = new Map();
  for (const item of Lib.items()) {
    if (!SOUNDS.has(item.kind) || has.has(item.id)) continue;
    const at = item.kind + ', ' + (item.family || item.group || 'other');
    out.set(at, [...(out.get(at) || []), item.name]);
  }
  return out;
}
/** how far the partials of a model are from the recordings it was measured against, in dB, by its name (docs/GM-MODELS.md) */
function scores() {
  const out = new Map(), text = readFileSync(new URL('../docs/GM-MODELS.md', import.meta.url), 'utf8');
  for (const line of text.split('\n')) {
    const cells = line.split('|').map(c => c.trim()), name = /\(`([^`]+)`\)/.exec(line), last = /^[\d.]+ \/ ([\d.]+) dB$/.exec(cells[cells.length - 2] || '');
    if (cells.length === 11 && name && last) out.set(name[1], +last[1]);
  }
  return out;
}
const SOUNDS = new Set(['patches', 'models', 'ops', 'kits', 'racks', 'drones', 'programs', 'gm']);

async function build({ write, short }) {
  const { ready } = await import('./synthbook/bench.mjs');
  const { Form, Lib } = await ready(), all = records(), ids = all.map(r => r.id), index = [];
  const score = scores();
  let bad = 0;
  const say = (id, why) => { bad++; console.log(id + ': ' + why); };
  for (const { id, record, fault } of all) {
    if (fault) { say(id, fault); continue; }
    const faults = await Form.check(record, id, ids);
    faults.forEach(f => say(id, f));
    if (faults.length) continue;
    const heard = existsSync(heardOf(id)) ? read(heardOf(id)) : null;
    if (!heard) say(id, 'has not been heard: node tools/synthbook.mjs audit ' + id);
    else if (heard.mark !== mark(record)) say(id, 'has changed since it was heard: node tools/synthbook.mjs audit ' + id);
    else heard.faults.forEach(f => say(id, f));
    const sounds = [record.sound, ...(record.also || [])], beside = sounds.map(n => score.get((Lib.get(n) || {}).name)).find(v => v != null);
    index.push({ id, title: record.title, sentence: record.sentence, sounds, ...(beside != null ? { score: beside } : {}) });
  }
  const order = Object.keys(Form.FAMILIES), at = r => order.indexOf(Form.familyOf(r.id)), page = r => +(String(r.sounds[0]).startsWith('page:') ? PAGES.get(r.sounds[0].slice(5)) : 0);
  const PAGES = new Map(window.S88SynthbookLab.PAGES.map(p => [p.id, p.num]));
  index.sort((a, b) => at(a) - at(b) || page(a) - page(b) || a.title.localeCompare(b.title));
  const missing = without(Lib, all), many = [...missing.values()].reduce((n, l) => n + l.length, 0);
  const text = '{\n"records": [\n' + index.map(r => JSON.stringify(r)).join(',\n') + '\n],\n"without": {\n' + [...missing].map(([k, l]) => JSON.stringify(k) + ': ' + JSON.stringify(l)).join(',\n') + '\n}\n}\n';
  if (write) writeFileSync(INDEX, text);
  else if (!existsSync(INDEX) || readFileSync(INDEX, 'utf8') !== text) say('ui/synthbook/index.json', 'is old: node tools/synthbook.mjs');
  console.log(`\nWithout a record: ${many}`);
  for (const [k, l] of missing) console.log(`  ${k} (${l.length})` + (short ? '' : ': ' + l.join(', ')));
  console.log(`\n${index.length} records, ${bad} faults`);
  return bad;
}

async function hear(id) {
  const { audit } = await import('./synthbook/audit.mjs'), { ready } = await import('./synthbook/bench.mjs');
  const { Form } = await ready(), all = records(), { record, fault } = all.find(r => r.id === id) || {};
  const wrong = !record ? [fault || 'there is no such record'] : await Form.check(record, id, all.map(r => r.id));
  if (wrong.length) { console.log(id + '\n  ' + wrong.join('\n  ')); return 1; }
  const begun = Date.now(), got = await audit(record);
  mkdirSync(dirname(heardOf(id)), { recursive: true });
  const { faults, spectra, ...rest } = got, line = o => JSON.stringify(o);
  writeFileSync(heardOf(id), `{\n"mark": ${line(mark(record))},\n"faults": ${line(faults)},\n` + Object.entries(rest).map(([k, v]) => `"${k}": ${line(v)},\n`).join('') + `"spectra": ${line(spectra)}\n}\n`);
  console.log(`${faults.length ? 'FAILED' : 'passed'} ${id} (${((Date.now() - begun) / 1000).toFixed(0)} s)`);
  got.three.forEach((t, i) => console.log(`  ${record.defines[i].what}: ${record.defines[i].measure.name} ${t.was} -> ${t.is}, moves the sound by ${t.far}, ${t.over} above it`));
  console.log('  sweep: ' + got.sweep.map(s => `${s.name} ${s.to}: ${s.by}`).join(', ') + (got.stops.length ? '; stops: ' + got.stops.map(s => s.name + ' ' + s.to).join(', ') : ''));
  console.log('  trims: ' + got.trims.defines.join(' ') + ' / ' + got.trims.strange.join(' '));
  faults.forEach(f => console.log('  ! ' + f));
  return faults.length ? 1 : 0;
}
/** several records at once, each in its own process: the engine is one to a process */
async function many(ids) {
  const queue = [...ids], bad = [];
  const one = async () => {
    for (let id; (id = queue.shift());) {
      const child = spawn(process.execPath, [fileURLToPath(import.meta.url), 'hear', id], { stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '';
      child.stdout.on('data', d => { out += d; });
      child.stderr.on('data', d => { out += d; });
      const code = await new Promise(done => child.on('close', done));
      console.log(out.trim());
      if (code) bad.push(id);
    }
  };
  await Promise.all(Array.from({ length: Math.min(ids.length, availableParallelism()) }, one));
  console.log(`\n${ids.length - bad.length} of ${ids.length} passed` + (bad.length ? '; failed: ' + bad.join(', ') : ''));
  return bad.length;
}

const LACKING = fileURLToPath(new URL('../tests/golden/synthbook-lacking.txt', import.meta.url));
async function pages({ write, short }) {
  const { list } = await import('./synthbook/pages.mjs'), { pages: got, things, lacking, sections } = await list(), faults = got.flatMap(p => p.faults.map(f => p.id + ': ' + f));
  const row = (id, name) => { const l = lacking.filter(t => t.section === id), n = things.filter(t => t.section === id).length;
    console.log(name.padEnd(28) + String(got.filter(p => p.section === id).length).padStart(4) + ' pages, ' + String(l.length).padStart(3) + ' of ' + n + ' things lack one' + (short || !l.length ? '' : ':\n    ' + l.map(t => t.key).join(', '))); };
  for (const s of sections) row(s.id, s.name);
  row('things', 'On the Table');
  const was = existsSync(LACKING) ? readFileSync(LACKING, 'utf8').trim().split('\n') : lacking.map(t => t.key), now = new Set(lacking.map(t => t.key));
  console.log(`\n${got.length} pages. ${things.length} things, ${things.length - lacking.length} with a page, ${lacking.length} without`);
  for (const k of now) if (!was.includes(k)) faults.push(k + ' has no page. Write one in ui/spl/sounds, or name it in the "of" of a page that speaks for it');
  faults.forEach(f => console.log('! ' + f));
  if (write) writeFileSync(LACKING, was.filter(k => now.has(k)).sort().join('\n') + '\n');
  return faults.length;
}

const [what, ...rest] = process.argv.slice(2);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad;
  if (what === 'hear') bad = await hear(rest[0]);
  else if (what === 'audit') {
    const words = rest.filter(w => !w.startsWith('--'));
    const old = ({ id, record }) => !existsSync(heardOf(id)) || !record || read(heardOf(id)).mark !== mark(record);
    bad = await many(records().filter(r => (words.length ? words.some(w => r.id.includes(w)) : rest.includes('--all') || old(r))).map(r => r.id));
  } else if (what === 'try') bad = await (await import('./synthbook/try.mjs')).default(...rest);
  else if (what === 'pages') bad = await pages({ write: !rest.includes('--check'), short: rest.includes('--short') });
  else if (what === 'shapes') { console.log((await import('./synthbook/shapes.mjs')).shapes(process.argv[3])); bad = 0; }
  else if (what === 'dry') { await (await import('./synthbook/dry.mjs')).dry(); bad = 0; }
  else bad = await build({ write: what !== '--check', short: process.argv.includes('--short') });
  process.exit(bad ? 1 : 0);
}
