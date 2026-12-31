// The words SPL scripts show people: ui/spl/strings.json is up to date, and a translation of every one of them
// (pseudo: accented, bracketed, a third longer within each string's max) still reads, runs through the catalog's
// checks and keeps every name the scripts use. A translation that is too long or drops a placeholder is refused.
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { wordsOf } from '../tools/spl_strings.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), tool = join(root, 'tools/spl_strings.mjs');
const run = (/** @type {string[]} */ args, env = {}) => execFileSync(process.execPath, args, { cwd: root, env: { ...process.env, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

run([tool, '--check']);
const { strings } = JSON.parse(readFileSync(join(root, 'ui/spl/strings.json'), 'utf8'));
assert(strings.length > 1500 && strings.every((/** @type {any} */ w) => w.id && w.text && w.at.length), 'the words, an id and a place each');
console.log('ok   ' + strings.length + ' strings, up to date');

// what counts as words, and what does not
const found = wordsOf(`# @title Small room
use "room"
say "Hello {name}"
let title = "A title"
let key = "not-words"
design.control knob=0 label="Bright" tip="Turn it up"
let r = {name: "OSC 1", tip: "Two oscillators", keys: ["A", "B"]}
`).map(([t, , how]) => how + ' ' + t);
assert.deepStrictEqual(found.sort(), ['@title Small room', 'design.control label= Bright', 'design.control tip= Turn it up', 'let title A title', 'map:tip Two oscillators', 'say Hello {name}'].sort());
console.log('ok   says, tags, word keys and word lets are words; names and keys are not');

assert.deepEqual(wordsOf('let tutorial = {title: "Club", steps: [{fact: "beat", after: [], goal: "club-kick-title"}]}','tutorials')
  .map(([text])=>text),['Club']);

const tmp = mkdtempSync(join(tmpdir(), 's88-strings-'));
try {
  // refused: too long for its place, a placeholder dropped
  const short = strings.find((/** @type {any} */ w) => w.max), held = strings.find((/** @type {any} */ w) => w.vars);
  for (const [w, t, why] of [[short, 'x'.repeat(short.max + 1), /holds/], held && [held, 'no placeholder', /drops/]].filter(Boolean)) {
    writeFileSync(join(tmp, 'bad.json'), JSON.stringify({ [w.id]: t }));
    assert.throws(() => run([tool, '--apply', 'xx', join(tmp, 'bad.json'), join(tmp, 'bad')]), why);
  }
  console.log('ok   a translation too long for its place, or without its placeholder, is refused');
  run([tool, '--pseudo', join(tmp, 'spl')]);
  const out = run([join(root, 'tools/spl_catalog.mjs')], { S88_SPL: join(tmp, 'spl'), S88_WIPES: join(tmp, 'wipes'), S88_TRANSITIONS: join(tmp, 'transitions'), S88_BACKDROPS: join(tmp, 'backdrops'), S88_LOSS: join(tmp, 'loss'), S88_TUTORIALS: join(tmp, 'tutorials'), S88_SPL_CATALOG: join(tmp, 'cat/spl-catalog.js') });
  const cat = readFileSync(join(tmp, 'cat/spl-catalog.js'), 'utf8'), mine = readFileSync(join(root, 'ui/os/app/spl-catalog.js'), 'utf8');
  assert(cat.includes('"[Twélvé bàrš') && !cat.includes('"Twelve bars"'), 'the catalog carries the translated words');
  assert(cat.includes('"about": "[Añšwér hàlf špééd') && !cat.includes('"about": "Answer half speed'), 'and the transitions\'');
  // Course steps live in the translated script. The catalog only contains metadata.
  const tape=readFileSync(join(tmp,'spl/studios/tape.spl'),'utf8');
  assert(tape.includes('"[Hàlf špééd') && !tape.includes('"Half speed"'), 'the tape lesson carries the translated words');
  assert(cat.includes('"title": "[Lùñàr Rélàý') && !cat.includes('"title": "Lunar Relay"'), 'the catalog carries the translated film title');
  const drop=readFileSync(join(tmp,'tutorials/drop.spl'),'utf8');
  assert(drop.includes('"club-drop-pulse-goal"') && !drop.includes('"A big drop"'), 'translate the lesson title and keep the Fluent key');
  const files = (/** @type {string} */ s) => s.split('\n').filter(l => /^window\.S88App\.(splFiles|splPaths) = /.test(l) || /^  "[a-z-]+\/[^"]+": "/.test(l)).join('\n');
  assert.strictEqual(files(cat), files(mine), 'the same scripts, by the same names, in the same folders');
  console.log('ok   pseudo-translated, every script reads and passes the catalog: ' + out.trim());
} finally { rmSync(tmp, { recursive: true, force: true }); }
