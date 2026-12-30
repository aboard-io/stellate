// Compare raw processor and host output for every preset in the selected banks.
// The comparison is exact, including signed zero. Missing renders fail.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const [baked, previous, current, ...ids] = process.argv.slice(2);
if (!baked || !previous || !current || !ids.length) throw new Error('compare.mjs BAKED OLD NEW ID ...');
let presets = 0, parameters = 0;
for (const id of ids) {
  const product = JSON.parse(fs.readFileSync(path.join(baked, id, 'plugin.json'), 'utf8'));
  const { name, params } = product;
  assert.equal(product.id, id);
  /** @type {number[]} */
  const tags = fs.readFileSync(path.join(current, name + '.ids'), 'utf8').trim().split(/\r?\n/).map(Number);
  const seen = new Set(tags);
  assert.equal(seen.size, tags.length, name + ' duplicate host parameter');
  // The legacy wrappers hashed the parameter key, independent of the label.
  for (const knob of params) {
    let key = 0;
    for (const letter of knob.id) key = (31 * key + letter.charCodeAt(0)) & 0x7fffffff;
    assert(seen.delete(key), name + ' missing parameter ' + knob.id);
    ++parameters;
  }
  for (let i = 1; i <= product.presets.length; ++i) {
    const file = name + ' ' + i + '.f32';
    /** @type {Buffer} */
    const a = fs.readFileSync(path.join(previous, file));
    const b = fs.readFileSync(path.join(current, file));
    assert.equal(a.length, Math.floor(3 * 48000 / 512) * 512 * 2 * 4, file);
    assert(a.equals(b), file + ' differs');
    ++presets;
  }
}
console.log(presets, 'identical renders and', parameters, 'parameter IDs checked');
