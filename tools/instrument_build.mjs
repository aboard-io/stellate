// THE INSTRUMENT GRAPH's scripts (docs/INSTRUMENT.md 10, 11): runs each ui/spl/instruments/NAME.spl through
// tools/spl.js (the app's own SPL: `use "instrument"`, then design.instrument instrument=i), keeps the description it gives
// the operator as ui/spl/instruments/NAME.json, tunes it key by key (build/s88instrumenttune: what each key sounds,
// kept in it as its table) and checks it. Then the engine's library of the shipped ones, in the MODEL row's order:
// src/stellate88/BuiltLib.h (their descriptions and the card's fields), and their slots on the screen (ui/model.js
// M.BUILT_SLOTS, ui/stellate.js B.BUILT_SLOTS). tests/instrument.cpp plays every NAME.json, tests/s88kinds.cpp the
// shipped ones through the engine.
//   node tools/instrument_build.mjs            all of it (build/s88instrumenttune built first)
//   node tools/instrument_build.mjs NAME ...   those scripts only (the library written again from every NAME.json)
//   node tools/instrument_build.mjs --lib      the library only, from the NAME.json files as they are
//   node tools/instrument_build.mjs --no-lib NAME   that script built and tuned, the library left as it is
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = path.join(root, 'ui/spl/instruments');
const tune = process.env.S88_TUNE || path.join(root, 'build/s88instrumenttune'); // (S88_TUNE: another build's)
// the shipped instruments, in the MODEL row's order (a new one goes at the end: a song keeps its instrument by number)
export const SHIPPED = [
  ['STRUCK', 'struck-string'], ['PLUCKED', 'plucked-string'], ['CLAVI', 'clavi'], ['BOWED BAR', 'bowed-bar'],
  ['REED PIPE', 'reed-pipe'], ['FLUTEPIANO', 'flutepiano'], ['HAMMER VOX', 'hammered-voice'], ['TROMBORGAN', 'tromborgan'],
  ['SAXOFLUTE', 'saxoflute'], ['KETTLE', 'kettle'], ['PICKUP', 'pickup-string'],
  ['SLAP TUBE', 'slap-tube'], ['BOWED PLATE', 'bowed-plate'], ['WIND HARP', 'wind-harp'], ['PREPARED', 'prepared-string'],
];
const KEYS = ['pos', 'posY', 'posZ', 'damp', 'snap', 'cons', 'breath'];

const args = process.argv.slice(2), libOnly = args.includes('--lib'), noLib = args.includes('--no-lib');
const only = args.filter(a => !a.startsWith('--'));
let bad = 0;
if (!libOnly) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'instrument-'));
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.spl')).sort()) {
    const name = f.replace(/\.spl$/, '');
    if (only.length && !only.includes(name)) continue;
    const song = path.join(tmp, 'song.json');
    try { execFileSync(process.execPath, [path.join(root, 'tools/spl.js'), path.join(dir, f), song], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { console.error(f + ': ' + String(e.stderr || e.message).trim()); bad++; continue; }
    const s = JSON.parse(fs.readFileSync(song, 'utf8'));
    const op = (s.tracks || []).flatMap(t => [t.patch, ...(t.kit || [])].flatMap(p => (p && p.ops) || [])).find(o => o && o.type === 'BUILT' && o.inst);
    if (!op) { console.error(f + ': gave no operator an instrument (end it with design.instrument instrument=i)'); bad++; continue; }
    const desc = op.inst;
    delete desc.slots;
    const out = path.join(dir, name + '.json');
    fs.writeFileSync(out, JSON.stringify(desc) + '\n');
    const [lo, hi] = desc.range || [36, 84];
    // the tuning pass: measured over the range and three keys either side, the run that speaks kept
    try {
      execFileSync(tune, [out, String(Math.max(0, lo - 3)), String(Math.min(127, hi + 3)), '--write'], { encoding: 'utf8' });
      const want = desc.range || [lo, hi], got = JSON.parse(fs.readFileSync(out, 'utf8'));
      // the range kept is what it was asked for, where the keys speak
      got.range = [Math.max(want[0], got.range[0]), Math.min(want[1], got.range[1])];
      fs.writeFileSync(out, JSON.stringify(got) + '\n');
      const r = execFileSync(tune, [out, '--check'], { encoding: 'utf8' });
      console.log(r.split('\n')[0]);
    } catch (e) { console.error(f + ': ' + String(e.stdout || '').split('\n')[0] + ' ' + String(e.stderr || '').trim()); bad++; }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ---- the library: the descriptions as the engine's text, the card's fields, the slots
if (noLib) process.exit(bad ? 1 : 0);
const descs = SHIPPED.map(([model, file]) => JSON.parse(fs.readFileSync(path.join(dir, file + '.json'), 'utf8')));
/** @type {Map<string, {key: string, label: string, tip: string, mask: number}>} */
const fields = new Map();
descs.forEach((d, m) => (d.controls || []).slice(0, 7).forEach((c, k) => {
  const id = KEYS[k] + '\u0000' + c.name + '\u0000' + (c.tip || '');
  if (!fields.has(id)) fields.set(id, { key: KEYS[k], label: c.name, tip: c.tip || '', mask: 0 });
  fields.get(id).mask |= 1 << m;
}));
const ordered = [...fields.values()].sort((a, b) => KEYS.indexOf(a.key) - KEYS.indexOf(b.key));
const cstr = s => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
for (const f of ordered) if (/'/.test(f.tip) || /'/.test(f.label)) { console.error('a tip with an apostrophe (the screen table quotes with them): ' + f.tip); bad++; }
const h = [
  '// Generated by node tools/instrument_build.mjs from ui/spl/instruments: edit the scripts, not this.',
  '// BUILT\'s library (Built.h; docs/INSTRUMENT.md 11): the shipped instruments in the MODEL row\'s order, each one\'s',
  '// description as the engine reads it, and the card\'s fields (Kinds.cpp: a control on its key, bit m model m).',
  '#pragma once',
  '#define S88_BUILT_MODEL_NAMES(X) ' + SHIPPED.map(([m]) => 'X(' + cstr(m) + ')').join(' '),
  '#define S88_BUILT_FIELDS \\',
  ...ordered.map((f, i) => '    { ' + cstr(f.key) + ', ' + cstr(f.label) + ', ' + cstr(f.tip) + ', ' + (f.mask >>> 0) + 'u },' + (i < ordered.length - 1 ? ' \\' : '')),
  '#ifdef S88_BUILT_LIB_TEXT',
  'static const char* const LIB[] = {',
  ...descs.map((d, i) => '    // ' + SHIPPED[i][0] + ' (ui/spl/instruments/' + SHIPPED[i][1] + '.spl)\n    R"S88J(' + JSON.stringify(d) + ')S88J",'),
  '};',
  '#endif',
  '',
];
fs.writeFileSync(path.join(root, 'src/stellate88/BuiltLib.h'), h.join('\n'));
console.log('src/stellate88/BuiltLib.h: ' + descs.length + ' instruments, ' + ordered.length + ' fields');
// the slots a voice of each, as the engine estimates them (build/s88instrumenttune prints the estimate)
try {
  const slots = SHIPPED.map(([, file]) => {
    const r = execFileSync(tune, [path.join(dir, file + '.json'), '--slots'], { encoding: 'utf8' }).trim();
    return Number(r);
  });
  for (const [p, re, pre] of [['ui/model.js', /^M\.BUILT_SLOTS = \[.*\];$/m, 'M'], ['ui/stellate.js', /^B\.BUILT_SLOTS = \[.*\];$/m, 'B']]) {
    const f = path.join(root, p), src = fs.readFileSync(f, 'utf8'), line = pre + '.BUILT_SLOTS = [' + slots.join(', ') + '];';
    if (!re.test(src)) { console.error(p + ': no ' + pre + '.BUILT_SLOTS line'); bad++; continue; }
    fs.writeFileSync(f, src.replace(re, line));
  }
  console.log('slots a voice: ' + SHIPPED.map(([m], i) => m + ' ' + slots[i]).join(', '));
} catch (e) { console.error('slots: ' + e.message); bad++; }
process.exit(bad ? 1 : 0);
