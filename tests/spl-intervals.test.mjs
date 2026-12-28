// Run the contributor's actual panel at every pair of menu positions.
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { distance, get } from '@tonaljs/interval';

const read = path => readFileSync(new URL('../ui/' + path, import.meta.url), 'utf8');
const context = { S88L10n, window:{} };
vm.runInNewContext(read('os/core/spl.js'), context);
const src = read('spl/panels/interval.spl');
const lib = name => read('spl/libraries/' + name + '.spl');
async function panel(first, second) {
  const session = {vars:new Map(), defs:Object.create(null), loaded:new Set(), rng:88};
  const host = {here:()=>({values:{first,second}}), lib, song:()=>({})};
  const result = await context.window.S88Spl.run(src, host, session);
  assert.ok(result.ok,result.error);
  return session.vars;
}
const controls = (await panel(0,0)).get('panel');
const qualities = {M:'major',m:'minor',P:'perfect',d:'diminished',dd:'doubly diminished',A:'augmented',AA:'doubly augmented'};
let checked = 0;
for (const [first,a] of controls[0].options.entries()) {
  for (const [second,b] of controls[1].options.entries()) {
    const vars = await panel(first,second);
    const pair = vars.get('pair'), expected = get(distance(a,b));
    assert.equal(pair.number, Math.abs(expected.num), a+' to '+b);
    assert.equal(pair.semitones, expected.semitones || 0, a+' to '+b);
    assert.equal(pair.quality, qualities[expected.q], a+' to '+b);
    assert.equal(vars.get('panel')[2].label, pair.name);
    ++checked;
  }
}
assert.ok(checked >= 324);
console.log(checked,'interval panel settings agree with Tonal');
