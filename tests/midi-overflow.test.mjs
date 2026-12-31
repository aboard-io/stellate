import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, peak } from './table/harness.mjs';

test('a full WASM input block still releases a sounding key', async () => {
  const e = await engine();
  const patch = { filter: 0, ops: [{ type:'OSC', wave:0 }] };
  assert.equal(e.call('setSong',JSON.stringify({ v: 5, tracks:[{ midiCh:1, patch }], mix:{ dither:0 } })),true);
  e.render(.1);
  for (const off of [0x80,0x90]) {
    e.midi(0x90,60,100);
    e.render(.4);
    assert.ok(peak(e.render(.2)) > .05);
    for (let i=0;i<256;i++) e.midi(0xb0,1,0);
    e.midi(off,60,0);
    e.render(.6);
    assert.ok(peak(e.render(.2)) < .001);
  }
});

test('duplicate releases on a full block leave an unrelated held key sounding', async () => {
  const e = await engine();
  const patch = { filter: 0, ops: [{ type:'OSC', wave:0 }] };
  assert.equal(e.call('setSong', { v: 5, tracks:[{ midiCh:1, patch }], mix:{ dither:0 } }), true);
  e.render(.1);
  e.midi(0x90,60,100);
  e.render(.4);
  for (let i=0;i<257;i++) e.midi(i%2 ? 0x80 : 0x90,10+i%3,0);
  e.render(.6);
  assert.ok(peak(e.render(.2)) > .05);
  e.midi(0x80,60,0);
  e.render(.6);
  assert.ok(peak(e.render(.2)) < .001);
});

test('collapsing distinct releases preserves All Sound Off in either position', async () => {
  const e = await engine();
  const patch = { filter:0, ops:[{ type:'OSC', wave:0, env:{a:0,d:10,s:100,r:100} }] };
  for (const first of [true,false]) {
    assert.equal(e.call('setSong',{v: 5, tracks:[{midiCh:1,patch}],mix:{dither:0}}),true);
    e.midi(0x90,60,100);
    assert.ok(peak(e.render(.4)) > .05);
    if (first) e.midi(0xb0,120,0);
    e.midi(0x80,10,0);
    if (!first) e.midi(0xb0,120,0);
    for (let i=0;i<255;i++) e.midi(0x81+(i>>7),i&127,0);
    e.render(.05);
    assert.ok(peak(e.render(.1)) < .001, 'no release tail after CC 120');
  }
});
