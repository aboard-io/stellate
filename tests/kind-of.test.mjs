// A search asks each command for its kind and no more (C.kindOf), for a whole description of two thousand commands takes most of a
// second. The short answer and the long one have to be the same, for every command, in an empty song and in a full one.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url), H = require('./headless.js').boot(); await H.ready;
const C = window.S88C, other = () => C.all().map(c => c.id).filter(id => { let long; try { long = C.describe(id, {}).kind; } catch { return false; } return C.kindOf(id, {}) !== long; });
let n = 0;
for (const name of [null, 'river']) {
  if (name) { const s = JSON.parse(readFileSync(new URL('../ui/songs/' + name + '.json', import.meta.url), 'utf8')); window.S88Doc.load(window.S88Schema.readSong(s)); }
  assert.deepEqual(other(), [], 'the kinds of these are told in two ways' + (name ? ', with ' + name + ' open' : '')); n = C.all().length;
}
assert.ok(n > 500, 'the commands are there: ' + n); console.log('the kind of ' + n + ' commands, told alike both ways'); process.exit(0);
