// INSTRUMENTS FROM PARTS (docs/INSTRUMENT.md 12; ui/spl/libraries/parts.spl): the words as a script says them, run
// through the app's own SPL host. Every player on everything it can play builds; what cannot be joined is refused in
// words that say what to do; the shipped scripts give the descriptions kept beside them.
//   node tests/parts.test.mjs [DIR]     (DIR: each pairing's description written there, for build/s88instrumentmeasure)
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url), root = path.resolve(import.meta.dirname, '..');
const { boot } = require('./headless');
const H = boot(); await H.ready;
const A = global.window.S88App, C = global.window.S88C;
await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
const run = async (body, lib = 'use "parts"\n') => {
  const Doc = global.window.S88Doc; Doc.begin();
  try { return await global.window.S88Spl.run(lib + body, A.splHost); } finally { Doc.end(); }
};
const inst = () => global.window.S88.song.tracks.flatMap(t => [t.patch, ...(t.kit || [])].flatMap(p => (p && p.ops) || [])).find(o => o && o.type === 'BUILT' && o.inst)?.inst;
let passed = 0;
const T = async (name, fn) => { await fn(); ++passed; console.log('ok  ' + name); };
const end = '\ndesign.instrument instrument=i';

await T('every player on everything it can play: one line and it builds', async () => {
  const solid = ['pluck', 'hammer', 'strike', 'bow'], air = ['reed', 'slap'];
  const pairs = [...solid.flatMap(x => ['string', 'bar', 'membrane', 'plate'].map(r => [x, r])), ...air.flatMap(x => ['pipe', 'flue', 'tube', 'string'].map(r => [x, r])), ['wind', 'string'], ['breath', 'flue'], ['lips', 'flue']];
  for (const [x, r] of pairs) {
    if (x === 'slap' && r === 'string') continue;
    const q = await run(`let i = build("${x} ${r}", [${x}({}), ${r}({}), room({})])` + end);
    assert(q.ok, x + ' on ' + r + ': ' + q.error);
    const d = inst();
    assert.strictEqual(d.instrument, x + ' ' + r);
    assert.deepStrictEqual(d.play.exciters, [x]);
    if (process.argv[2]) fs.writeFileSync(path.join(process.argv[2], x + '-' + r + '.json'), JSON.stringify(d));
  }
});
await T('side by side: strings on a board, pipes on a chest, breath with a reed, something wedged on a string', async () => {
  for (const [n, body] of Object.entries({
    board: 'let i = build("B", [hammer({}), [string({detune: -1}), string({detune: 1})], board({}), body({})])',
    chest: 'let i = build("C", [reed({}), [tube({}), tube({radius: 0.005})], bell({})])',
    two: 'let i = build("T", [[reed({}), breath({})], tube({}), bell({}), room({})])',
    rubber: 'let i = build("R", [pluck({}), string({}), body({})])\nfix(i, rubber({}), "string", 0.5)',
    rattle: 'let i = build("N", [pluck({}), string({}), body({})])\nfix(i, rattle({}), "string", 0.5)\nring_on(i)\nknob(i, "NUT", "The nut", "rattle.play", 0.0001, 0.001)',
  })) {
    const q = await run(body + end);
    assert(q.ok, n + ': ' + q.error);
    if (process.argv[2]) fs.writeFileSync(path.join(process.argv[2], n + '.json'), JSON.stringify(inst()));
  }
});
await T('what cannot be joined is refused, and the words say what to do', async () => {
  const s = 'let i = build("X", [pluck({}), string({}), body({})])\n';
  for (const [body, want] of [
    ['build("X", [bow({}), pipe({})])', /a bow needs something solid, and a pipe is a column of air\. Play it with reed or slap, or breath or lips in a flue/],
    ['build("X", [reed({}), plate({})])', /a reed moves air, and a plate is solid\. Play it with strike, hammer, pluck or bow/],
    ['build("X", [breath({}), pipe({})])', /only finds its note in a flue\. Play the pipe with reed or slap/],
    ['build("X", [slap({}), string({})])', /slap shuts the open end of a pipe\. Play the string with strike/],
    ['build("X", [wind({}), bar({})])', /only a string/],
    ['build("X", [string({}), body({})])', /starts with a string, which cannot start a sound/],
    ['build("X", [pluck({}), body({})])', /nothing rings between pluck and body/],
    ['build("X", [pluck({})])', /wants a name and a list/],
    ['build("X", [pluck({}), string({}), pipe({})])', /pipe comes too late/],
    ['build("X", [strike({}), [string({}), pipe({})]])', /strike needs something solid|one is solid and one is air/],
    ['build("X", [[pluck({}), bow({})], string({})])', /would each decide how the same place moves/],
    ['build("X", [strike({}), plate({}), board({})])', /strings meet at a board, and a plate has no end to rest on it/],
    ['build("X", [pluck({}), string({}), room({}), body({})])', /Put it last/],
    ['build("X", [pluck({}), string({}), bolt({})])', /write fix\(i, bolt/],
    ['build("X", [pluck({}), string({colour: 3})])', /string has no setting called colour\. It takes place, loss/],
    ['build("X", [pluck({}), string({loss: "a lot"})])', /string: loss is a number/],
    [s + 'fix(i, bolt({}), "pipe", 0.4)', /There is no pipe to fix a bolt to/],
    [s + 'fix(i, bolt({}), "body", 0.4)', /wedged on a string, and body is not one/],
    [s + 'fix(i, bolt({}), "string", 0.1)', /between where string is played/],
    [s + 'fix(i, bolt({}), "string", 0.4)\nfix(i, rattle({}), "string", 0.6)', /already holds something/],
    [s + 'knob(i, "K", "A tip", "string.colour", 0, 1)', /string has no setting called colour/],
    [s + 'knob(i, "K", "A tip", "horn.size", 0, 1)', /no such part\. There are pluck, string, body/],
    [s + 'knob(i, "K", "A tip", "string.loss", 0.1, 0.5)', /runs from 0\.1 to 0\.5, and string\.loss starts at/],
  ]) {
    const q = await run(body);
    assert(!q.ok && want.test(q.error), body + '\n  said: ' + (q.ok ? 'nothing, it built' : q.error));
  }
});
await T('the shipped scripts give the descriptions kept beside them', async () => {
  for (const n of ['slap-tube', 'bowed-plate', 'wind-harp', 'prepared-string']) {
    const dir = path.join(root, 'ui/spl/instruments', n), q = await run(fs.readFileSync(dir + '.spl', 'utf8'), '');
    assert(q.ok, n + ': ' + q.error);
    const kept = JSON.parse(fs.readFileSync(dir + '.json', 'utf8')), now = JSON.parse(JSON.stringify(inst()));
    for (const k of ['keys', 'range', 'slots']) { delete kept[k]; delete now[k]; } // (the tuning pass's)
    assert.deepStrictEqual(now, kept, n + ': node tools/instrument_build.mjs ' + n);
    assert(now.controls.length >= 3 && now.controls.length <= 7);
  }
});
console.log(passed + ' passed');
process.exit(0);
