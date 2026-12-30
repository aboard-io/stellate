// The Synth Book's records (docs/SYNTH-BOOK.md): every one is whole, was heard as it stands and passed, and the contents are
// theirs; what the form refuses; how a tune is read; and that the page can draw every one. What an audit does in the engine is
// tools/synthbook.mjs: here only its results are read.   node tests/synthbook-records.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { records } from '../tools/synthbook.mjs';

const tool = fileURLToPath(new URL('../tools/synthbook.mjs', import.meta.url));
const built = spawnSync(process.execPath, [tool, '--check', '--short'], { encoding: 'utf8' });
assert.equal(built.status, 0, built.stdout + built.stderr);

const { ready } = await import('../tools/synthbook/bench.mjs');
const { Form, Play } = await ready(), all = records(), clarinet = all.find(r => r.id === 'model/wind/clarinet').record;
assert.deepEqual(new Set(all.map(r => Form.familyOf(r.id))).has(null), false);

// what the form refuses
const broken = (change, says) => {
  const r = structuredClone(clarinet);
  change(r);
  const faults = Form.shape(r, clarinet.id).join('\n');
  assert.match(faults, says);
};
assert.deepEqual(Form.shape(clarinet, clarinet.id), []);
broken(r => { r.defines.pop(); }, /defines: must be 3/);
broken(r => { r.defines[1].remove = r.defines[0].remove; }, /two are taken away in the same way/);
broken(r => { r.range = [50, 90]; }, /has range, which no record has/);
broken(r => { r.question = 'It is hollow.'; }, /must be a question/);
broken(r => { r.history.text[0].from = [9]; }, /name a source/);
const far = structuredClone(clarinet);
far.defines[1].remove = { tongue: 500 };
assert.match((await Form.check(far, far.id, all.map(r => r.id))).join('\n'), /tongue cannot be 500/);

// a tune
assert.deepEqual(Play.notesOf('C4! _, E4+G4;').notes.map(n => [n.n, n.s, n.v]), [[60, 0, 122], [64, 6, 92], [67, 6, 92]]);
assert.throws(() => Play.notesOf('H4'), /cannot be read/);

// every drawing of the notebook has its record
const sounds = new Set(all.map(r => r.record.sound));
for (const p of window.S88SynthbookLab.PAGES) assert(sounds.has('page:' + p.id), p.title + ' has no record');

// Related operators share the desk's engine. A late load or timeout must
// never start or silence the next preview.
{
  let created = 0, active = '', ended = 0;
  /** @type {(() => void)[]} */
  const timers = [];
  const host = {
    S88SynthbookPlay: Play, S88Web: { engine: true }, AudioContext: true,
    S88Audition: { player() {
      ++created;
      return {
        /** @param {string} id */
        play(id) { active = id; return true; },
        stop() { active = ''; },
        end() { ++ended; }
      };
    } }
  };
  vm.runInNewContext(readFileSync(new URL('../ui/synthbook/desk.js', import.meta.url), 'utf8'),
    { window: host, setTimeout: /** @param {() => void} fn */ fn => timers.push(fn) });
  /** @type {typeof host & {S88SynthbookDesk?: {preview(id: string): Promise<unknown>, end(): void}}} */
  const loaded = host;
  const desk = loaded.S88SynthbookDesk;
  if (!desk) throw Error('Desk did not load');
  function fire() {
    const callback = timers.shift();
    if (!callback) throw Error('Missing preview timeout');
    callback();
  }
  await desk.preview('op:PHYS.CONGA');
  await desk.preview('op:PHYS.BAYAN');
  assert.equal(created, 1);
  fire();
  assert.equal(active, 'book:op:PHYS.BAYAN');
  fire();
  assert.equal(active, '');
  const pending = desk.preview('op:PHYS.BELL');
  desk.end();
  await pending;
  assert.equal(ended, 1);
  assert.equal(created, 1);
  assert.equal(active, '');
}
console.log(`synth book records ok: ${all.length}`);
process.exit(0);
