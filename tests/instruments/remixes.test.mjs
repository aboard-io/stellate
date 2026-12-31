import test from 'node:test';
import { solidBody } from './fixture.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assemble, assembleRoom, header, parseParts, performance, readParts } from '../../tools/instrument.mjs';
import { engine, start, table, rms, peak, db, SR, T } from '../table/harness.mjs';
import { drawn } from '../table/drawn.mjs';

const room = async (id, set = {}) =>
  (await start(table([[id,0,0,set]]), { note:60 })).render(.45);

async function track(parts) {
  const { patch } = performance(assemble(parts),60);
  const e = await engine();
  assert.equal(e.call('setSong', JSON.stringify({ v: 5, tracks:[{ patch, midiCh:1, sends:[0,0,0], mode:1 }] })), true);
  e.midi(0x90,60,100);
  return e.render(.45);
}

// First difference weights power at f by 4 sin²(pi f/sr).
// Dividing by input power makes the comparison insensitive to gain.
function brightness(a) {
  let energy = 0;
  for (const x of [a.L,a.R]) for (let i=1; i<x.length; ++i) energy += (x[i]-x[i-1])**2;
  return db(Math.sqrt(energy/(2*a.L.length))/rms(a));
}

for (const id of ['jazz-snare','room-snare','jazz-kick','room-kick','closed-hat',
  'open-hat','jazz-ride','crash','floor-tom']) {
  test(id+' renders the kit graph and responds to stick hardness', async () => {
    const p = readParts(id), clean = await track(p);
    p.beater.of = 'springSteel';
    const spec = assemble(p), op = performance(spec,60).patch.ops[0];
    assert.equal(op.inst.controls[0].param,'strike');
    assert(op.pos > 64);
    assert.match(header('Test',spec),/STRIKE/);
    const hard = await track(p), a = await room(id), b = await room(id,{ HARD:100 });
    for (const take of [clean,hard,a,b]) assert(rms(take) > .001 && peak(take) < 4);
    const change = brightness(b)-brightness(a), direct = brightness(hard)-brightness(clean);
    console.log(id, db(rms(a)).toFixed(2), 'dBFS, high-frequency change, Room and track',
      change.toFixed(4), direct.toFixed(4), 'dB');
    assert(change > .01 && Math.abs(direct) > .01);
  });
}

// Hann-windowed modal peak. Follow the same low mode in both snares,
// even when a higher mode dominates the tail.
function mode({ L }, lo, hi, end) {
  const x = L.slice(600,end);
  for (let i=0; i<x.length; ++i) x[i] *= 1-Math.cos(2*Math.PI*i/x.length);
  let max = 0, found;
  for (let hz=lo; hz<=hi; ++hz) {
    let a = 0, b = 0;
    for (let i=0; i<x.length; ++i) {
      const t = 2*Math.PI*hz*i/SR;
      a += x[i]*Math.cos(t);
      b += x[i]*Math.sin(t);
    }
    const power = a*a+b*b;
    if (power > max) { max = power; found = hz; }
  }
  assert(found > lo && found < hi);
  return found;
}

for (const [source,id,expected] of [
  ['marimba','steel-marimba',1.272],
  ['steel-guitar','plucked-cello',.65/.69],
  ['jazz-snare','wood-hoop-snare',Math.sqrt(.5/.8)]
]) {
  test(id+' stands, moves and shifts the resonance in the Room', async () => {
    const spec = assemble(readParts(id));
    assert.equal(T.kind(id).native,'fitted');
    const points = drawn(id).flatMap(q => q.points);
    assert(Math.abs(Math.min(...points.map(p => p[1]))) < .02);
    assert.equal(drawn(id,{ more:spec.frame(60,1) }).length,assembleRoom(readParts(id)).draw.length);
    const a = await room(source), b = await room(id);
    const skin = spec.family === 'drum';
    const before = skin ? mode(a,195,255,4000) : mode(a,200,380,12000);
    const after = skin ? mode(b,145,205,4000) : mode(b,200,380,12000);
    const tail = q => db(rms(q,12000)/rms(q,0,4800));
    console.log(id,before,after,'Hz',db(rms(b)).toFixed(1),'dBFS, tail/attack',
      tail(a).toFixed(1),tail(b).toFixed(1),'dB');
    assert(rms(b) > .001 && peak(b) < 4);
    assert(Math.abs(after/before-expected) < .02);
    assert.equal(spec.name,source);
    assert(Math.abs(spec.voices[0].ratio-expected) < .002);
    if (skin) {
      assert(tail(b) < tail(a)-4);
      const thin = parseParts('use jazz-snare\nset hoops of=maple wall=.009 height=.023');
      assert.equal(assemble(thin).voices[0].ratio,1);
      assert(assemble(thin).voices[0].controls.damp > 1);
    }
  });
}

test('a longer tube changes the radiation of the same steel bar', async () => {
  const p = readParts('steel-marimba');
  const long = await track(p), a = assemble(p);
  p.pipes12.length = .62;
  const short = await track(p), b = assemble(p);
  assert(a.tables.resonators[12] > b.tables.resonators[12]);
  assert(a.voices[12].controls.posZ < b.voices[12].controls.posZ);
  console.log('tube alone, short and long',db(rms(short)),db(rms(long)));
  assert(db(rms(short)/rms(long)) > .5);
});

test('the start file is published with the instrument', () => {
  const read = path => readFileSync(new URL('../../'+path, import.meta.url),'utf8');
  assert.equal(read('ui/table/things/jazz-snare/start.json'),read('instruments/jazz-snare/room/start.json'));
});

test('a shallow drum keeps both sets of lugs off the stand', () => {
  const p = readParts('melodic-tom');
  p.rim.height = .06;
  const lugs = assemble(p).draw.filter(q => q.rod?.[0] === .7);
  assert.equal(lugs.length,12);
  for (const q of lugs) assert(q.at[1] > 2 && q.at[1]+q.rod[1] < 8);
});

test('bridge and tail meet the crown, changing bridge stiffness reaches BODY', () => {
  const p = readParts('steel-guitar'), a = assemble(p);
  for (const foot of [p.bridge,p.tail]) {
    const q = a.draw.find(q => q.size?.[2] === 8 && q.size[0] === 2 &&
      Math.abs(q.at[1]+q.size[1]/2-100*(foot.y+foot.height/2)) < .001);
    const crown = p.back.rise+p.sides.height+p.top.rise*Math.cos(Math.PI*foot.x/p.top.length);
    assert(Math.abs(q.at[1]-q.size[1]/2-100*crown) < .001);
  }
  p.bridge.of = 'maple';
  assert.notEqual(assemble(p).voices[0].controls.snap,1);
});

test('a solid guitar, a layered disc and a non-tube piano', () => {
  assert.match(header('Disc',assemble(readParts('paired-disc'))),/model = 7/);
  const g = assemble(readParts('overdriven-guitar'));
  solidBody(g,'maple',4.5);
  assert.match(header('Guitar',g),/FUZZLAB/);
  const piano = parseParts(`fit keys grand-piano low=60
frame base clearance=.25
bank key keys after base count=3
bank hammer heads after keys count=3
bank bar notes after heads count=3
bank resonator boxes after notes count=3 length=.18`);
  piano.boxes0.length = .22;
  assert.equal(assemble(piano).voices[0].controls.posZ,1);
});

test('hoop losses and plate area are audible with the pitch held fixed', async () => {
  const snare = readParts('wood-hoop-snare');
  const wood = await track(snare);
  Object.assign(snare.hoops,readParts('jazz-snare').hoops);
  const metal = await track(snare);
  const tail = q => db(rms(q,12000)/rms(q,0,4800));
  assert(tail(wood) < tail(metal)-5);
  console.log('thick head, metal and wood tail/attack',tail(metal),tail(wood));

  const cello = readParts('plucked-cello');
  const large = await track(cello), ratio = assemble(cello).voices[0].ratio;
  const guitar = readParts('steel-guitar');
  for (const key of ['top','back']) for (const field of ['length','width'])
    cello[key][field] = guitar[key][field];
  const small = await track(cello);
  assert.equal(assemble(cello).voices[0].ratio,ratio);
  console.log('plate area alone, small and large',db(rms(small)),db(rms(large)));
  assert(db(rms(small)/rms(large)) > .1);
});

test('a bank edit has the same validation as the original part list', () => {
  for (const bad of ['set notes of=unobtainium','set pipes length=-.1','set notes index=2',
    'set ghost length=.1','set notes count=3','remove missing']) {
    assert.throws(() => parseParts('use marimba\n'+bad));
  }
  assert.equal(readParts('marimba').notes0.of,'rosewood');
  assert.equal(readParts('steel-marimba').notes36.of,'springSteel');
});

test('all sixteen built pads keep their graph and acquire an effective strike binding', () => {
  const kits = JSON.parse(readFileSync(new URL('../../ui/presets/kits.json',import.meta.url)));
  const pads = kits.filter(k => k.name.endsWith(', model')).flatMap(k => k.kit)
    .filter(p => p.ops[0].type === 'BUILT');
  assert(pads.length >= 16);
  for (const pad of pads) {
    const id = pad.name.toLowerCase().replaceAll(' ','-');
    const p = parseParts('fit drum '+id+'\nframe base\n' +
      (/hat|ride|crash/.test(id) ? 'cymbal top after base' :
        'shell rim after base\nskin top after rim')+'\nstick player');
    p.player.of = 'springSteel';
    const op = performance(assemble(p),60).patch.ops[0];
    assert.equal(op.inst.parts[1].set.program,pad.ops[0].inst.parts[1].set.program);
    assert(op.pos > 64);
    assert.equal(op.inst.controls[0].param,'strike');
  }
});
