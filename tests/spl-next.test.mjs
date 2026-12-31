// WHAT COMES NEXT IN SPL (docs/SPL-NEXT.md): the book reads, a guess follows what is typed, the script's own habits count,
// and the REPL and the editor offer it.
import S88L10n from '../ui/lib/l10n/index.js';
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module';
globalThis.window = globalThis; const need = createRequire(import.meta.url), read = (/** @type {string} */ f) => readFileSync(new URL('../ui/' + f, import.meta.url), 'utf8'), N = need('../ui/spl-next.js'), book = JSON.parse(read('spl/next.json'));
assert(Object.keys(book.next).length > 3000); assert(Buffer.byteLength(read('spl/next.json')) < 700000, 'small enough to load');
for (const row of Object.values(book.next))
  for (let i = 0; i < row.length; i += 2) assert.match(row[i], /^[\w"]/);
assert.deepEqual(N.words('let a = osc("saw", 1.5) # a note'), ['let', 'a', '=', 'osc', '(', '"saw"', ',', '1.5', ')']);
assert.deepEqual(N.next('let x = '), []); // (no book yet, and nothing said)
N.use(book); const genre = N.next('  tempo: [112, 136],\n  dru', { names: true }); assert.equal(genre[0].word, 'drums'); assert.equal(genre[0].typed, 'dru');
assert(N.next('drums: {plays: ').some(x => /true|false/.test(x.word)) || N.next('drums: {').length > 0);
assert.equal(N.next('let warble = 3\nlet y = warble + 1\nlet z = war')[0].word, 'warble', 'its own names');
assert.deepEqual(N.rank([{ n: 'zebra' }, { n: 'drums' }], 'bass: {level: 2},\n  dru', x => x.n)[0].n, 'drums');
for (const cmd of ['op.kind', 'design.dsp', 'design.model', 'bus.mute', 'bus.send', 'bus.eq', 'audio.sample', 'chord.beats'])
  assert(N.next(cmd + ' ', { names: true }).length, cmd);
window.S88L10n = S88L10n; for (const f of ['os/core/spl.js', 'os/music/theory.js', 'os/music/phrase.js', 'os/doc/ops.js', 'repl-engine.js', 'wb-ide.js']) (0, eval)(read(f));
const list = window.S88Ide.getCompletions('  tempo: [112, 136],\n  dru', 26 - 1 + 1, '', '', 'music', 'spl').items; assert.equal(list[0].label, 'drums'); assert.equal(list[0].insert, 'ms');
const repl = window.S88Repl.create({ song: () => null, where: () => null }), s = repl.suggest('let k = {drums: {ki'); assert(s.items.some(i => i.insert === 'let k = {drums: {kick' || /^let k = \{drums: \{ki\w+/.test(i.insert)), JSON.stringify(s.items)); assert(repl.suggest('bpm ').items.every(i => i.cat === 'BPM'), 'a command keeps its own list');
console.log('ok   what comes next in SPL');
