import assert from 'node:assert/strict';
import { layout, pathCode } from '../tools/spl_labs.mjs';
const trial = `use "frame" as F
def layout()
  let k = ["PUSH", "Push", 50, "linear", 0, 100, "%"]
  return F.make("filter", [k,k,k,k], [[k,k,k,k,k,k,k]], ["One", "Pair", "Bands"], [["Test", {PUSH: 20}]])
end`;
const l = await layout(trial);
assert.deepEqual(l.paths[2], ['input','split','part0','sum','output']);
assert.equal(l.fields.length-l.matrix,97);
assert.match(pathCode(l.paths),/split\(\); part\(0\); sum/);
await assert.rejects(layout(trial.replace('PUSH:','NOPE:')),/keys/);
assert.throws(()=>pathCode([['input','unknown','output']]));
console.log('ok   SPL paths, movement capacity and unknown fields');
