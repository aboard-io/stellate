import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
const room=await layout('use "verblab"');
assert.equal(room.count,8);
assert.match(pathCode(room.paths),/input\(\); reflections\(\); tank\(\); part\(0\); .*part\(7\); output\(\)/);
assert.equal(room.geometry.prices.length,room.fields[4][3].length);
assert.equal(room.geometry.parts.length,room.fields[9][3].length);
assert.equal(room.geometry.beats.length,room.fields[7][3].length);
assert.equal(room.geometry.walls.length,8);
assert.ok(room.geometry.walls.every(t=>t>0 && t*1.55<.08));
assert.ok(room.geometry.four.every(t=>t>0 && t*2<.14));
const mod=await layout('use "modlab"');
const faces=JSON.parse(readFileSync(new URL('../docs/EFFECT-LABS-FACES.json',import.meta.url)));
const spec=faces.find(x=>x.name==='Modlab');
assert.deepEqual(mod.fields[9][3].slice(1),spec.parts);
assert.deepEqual(mod.bank.slice(0,6).map(x=>x[0]),spec.presets);
assert.equal(mod.geometry.parts.length,1+spec.parts.length);
assert.equal(mod.count,8);
assert.match(pathCode(mod.paths),/input\(\); part\(0\); .*part\(7\); output\(\)/);
for(let i=0;i<4;i++) {
  const [,name,v]=mod.fields[i];
  assert.equal(name,spec.front[i].name);
  assert.ok(Math.abs(v/100-spec.front[i].at)<.00001);
}

const pitch=await layout('use "pitchlab"');
const vocal=faces.find(x=>x.name==='Pitchlab');
assert.deepEqual(pitch.fields[9][3].slice(1),vocal.parts);
assert.deepEqual(pitch.bank.slice(0,6).map(p=>p[0]),vocal.presets);
for(const [i,q] of vocal.front.slice(0,4).entries()) {
  const [,name,start,,lo,hi]=pitch.fields[i];
  assert.equal(name,q.name);
  assert.equal(start/100,q.at);
  assert.deepEqual([lo,hi],[q.lo,q.hi]);
}

const beat=await layout('use "beatlab"');
const cuts=faces.find(x=>x.name==='Beatlab');
assert.deepEqual(beat.fields[9][3].slice(1),cuts.parts);
assert.deepEqual(beat.fields.slice(0,4).map(q=>q[1]),cuts.front.slice(0,4).map(q=>q.name));
assert.equal(beat.geometry.parts.length,cuts.parts.length+1);
assert.equal(beat.fields.length,224);
