import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import M from '../ui/model.js';
import { layout, pathCode } from '../tools/spl_labs.mjs';
await import('../ui/os/app/lab-bank.js');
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
const wired = trial.replace('["Test", {PUSH: 20}]',
  '["Test", "motion", "Move the push control.", 50, [], {}, [["Wave2","PUSH",-18,"Env2"]]]');
const [,route] = (await layout(wired)).bank[0];
assert.deepEqual(route,{SRC1:2 + 8*6,DST1:15,DEPTH1:41});
await assert.rejects(layout(wired.replace('Wave2','Wave9')), /source/);
await assert.rejects(layout(wired.replace(',"PUSH"', ',"JOIN"')), /continuous/);
await assert.rejects(layout(wired.replace(',"PUSH"', ',"Depth1"')), /itself/);
await assert.rejects(layout(wired.replace('-18','-101')), /range/);
assert.throws(()=>pathCode([['input','unknown','output']]));
console.log('ok   SPL paths, movement capacity and unknown fields');
const room=await layout('use "verblab"');
assert.equal(room.count,8);
assert.deepEqual(room.fields[53][3].filter((/** @type {string} */ _,/** @type {number} */ i)=>i%5===0),
  ['Hollow','GoldPlat','Spring','Box1x12','Box4x12','Sample'], 'saved v5 impulse positions');
assert.match(pathCode(room.paths),/input\(\); reflections\(\); tank\(\); part\(0\); .*part\(7\); output\(\)/);
assert.equal(room.geometry.prices.length,room.fields[4][3].length);
assert.equal(room.geometry.parts.length,room.fields[9][3].length);
assert.equal(room.geometry.beats.length,room.fields[7][3].length);
assert.equal(room.geometry.walls.length,8);
assert.ok(room.geometry.walls.every(t=>t>0 && t*1.55<.08));
assert.ok(room.geometry.four.every(t=>t>0 && t*2<.14));
const mod=await layout('use "modlab"');
const faces=JSON.parse(readFileSync(new URL('../kits/effect-kit/faces.json',import.meta.url)));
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

// Check the source recipes, the generated picker metadata and the same
// admission budget used when a song loads. A folder must demonstrate a
// real signal path, not just have an example carrying its name.
for (const [type, model] of Object.entries(M.LABS)) {
  const lab = await layout('use "' + type.toLowerCase() + '"');
  assert.equal(lab.bank.length, model.presets.length, type);
  const names = new Set(), parts = new Set(), sources = new Set(), waves = new Set(), folders = new Set();
  let layered = 0, via = false, depth = false;
  for (const [i, [title, changes, mix, folder, about]] of lab.bank.entries()) {
    const where = type + ' / ' + title;
    const item = model.presets[i];
    assert.equal(item.name, title, where);
    assert.equal(item.folder, folder, where);
    assert.equal(model.mixes[i], mix < 0 ? model.mix : mix, where);
    assert(!names.has(title) && item.about.length > 0, where);
    names.add(title);
    folders.add(folder);
    const p = lab.fields.map(([id,,initial]) => changes[id] ?? initial);
    assert(M.labCost(type, p) <= 1536, where);
    let active = 0;
    for (let j = 9; j < 9 + lab.count * lab.stride; j += lab.stride) {
      const choices = lab.fields[j][3];
      const part = Math.round(p[j] * (choices.length - 1) / 100);
      if (part) { parts.add(choices[part]); active++; }
    }
    if (!about || about.startsWith('Up to ')) continue;
    assert.equal(item.about, about, where);
    let routes = 0;
    for (let j = lab.matrix; j < lab.matrix + 96; j += 3) {
      const source = p[j] % 8;
      if (!source) continue;
      sources.add(source);
      if (source <= 4) waves.add(Math.round(p[lab.sources + (source - 1) * 3 + 1] * 3 / 100));
      via ||= p[j] >= 8;
      depth ||= p[j + 1] === 64;
      assert.notEqual(p[j + 2], 50, where);
      routes++;
    }
    if (active >= Math.min(3,lab.count) && routes>=2) layered++;
    if (i>=lab.nativeBank.length) assert(active && routes, where);
  }
  assert.deepEqual(folders, new Set(['repair', 'warm', 'move', 'break', 'space']), type);
  assert.deepEqual(parts, new Set(lab.fields[9][3].slice(1)), type);
  assert.deepEqual(sources, new Set([1, 2, 3, 4, 5, 6, 7]), type);
  assert.deepEqual(waves, new Set([0, 1, 2, 3]), type);
  assert(layered >= 12 && via && depth, type);
  console.log('ok  ', type, names.size, 'presets, every part and all modulation sources');
}

const delay = await layout('use "delaylab"');
assert.deepEqual(delay.fields[9][3], ['Off', 'Grain', 'Reverse', 'On']);
assert.deepEqual(delay.fields.slice(209,213).map((/** @type {string[]} */ [id]) => id), ['REPEAT', 'GRAINSIZE', 'DENSITY', 'SCATTER']);
assert.deepEqual(delay.fields.slice(213).map((/** @type {string[]} */ [id]) => id), Array.from({length:16},(_,i)=>'TAPCOLOUR'+(i+1)));
const routes = new Set(delay.bank.flatMap(([,values]) =>
  Object.entries(values).filter(([id]) => id.startsWith('DST')).map(([,code]) => code)));
for (const code of [48.25, 49.25, 50.25]) assert(routes.has(code), 'Missing grain destination ' + code);
