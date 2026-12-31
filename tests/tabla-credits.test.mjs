// The tabla was measured from somebody's recordings (docs/HANDS.md): they are credited where our credits are, and no decoded copy of
// them is kept in a checkout.
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('the tabla\'s dataset is credited: its title, its maker, its record and its licence', () => {
  for (const f of ['ui/CREDITS.txt', 'docs/HANDS.md']) for (const what of ['Tabla strokes dataset', 'Subodh Deolekar', 'https://zenodo.org/records/4327350', '10.5281/zenodo.4327350', /Creative Commons Attribution 4\.0/])
    assert(typeof what === 'string' ? read(f).includes(what) : what.test(read(f)), f + ' has ' + what);
});
test('decoded audio stays in the untracked build cache', () => {
  const cache = read('tools/pluck/refs.py').match(/^CACHE = (.*)$/m)[1];
  assert.equal(cache.split('#')[0].trim(), "os.path.join(ROOT, 'build/fit-cache/pluck')");
  assert.equal(execFileSync('git', ['check-ignore', 'build/fit-cache/pluck/take.npy'],
    { encoding: 'utf8' }).trim(), 'build/fit-cache/pluck/take.npy');
});
