import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';
import { geometry } from '../../tests/instruments/clearance.mjs';

test('concert vibraphone has 37 level aluminum bars, turning fans and damper pedal', () => {
  const s = assemble(readParts('concert-vibraphone'));
  assert.equal(s.voices.length, 37);
  // All bars sit at one level; blue fan discs and pedal move on play.
  const ch = s.frame(65, 1);
  assert.equal(ch[37 + 12], 1); // pedal channel
  const fans = drawing(s).filter(q => q.rings && q.motion?.rpm);
  assert.equal(fans.length,37);
  assert(fans.every(q => q.motion?.rpm === 90 && q.motion.channel == null));
  const {pose}=geometry('concert-vibraphone');
  const heel=(/** @type {number} */ force)=>pose({told:[65,force,0]}).find(a=>
    a.q.of==='rubber' && a.q.motion?.pivot && a.hi[1]<10).lo[1];
  const travel=heel(0)-heel(1);
  assert(travel>1.5 && travel<2.5,'pedal travel in cm '+travel);
  assert(s.grams > 25000 && s.grams < 65000, 'weight ' + s.grams);
});

test('longer or rosewood vibraphone bars lower pitch, shorten decay and change weight', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 65, .28)).L;
  const stock = assemble(readParts('concert-vibraphone'));
  const before = await play(stock);

  // Remix: rosewood bars (lower wave speed, higher loss, lower density than aluminium)
  const p = readParts('concert-vibraphone');
  for (const k of Object.keys(p)) if (part(p, k).bank === 'notes') {
    part(p, k).of = 'rosewood';
    part(p, k).length *= 1.1;
  }
  const remix = assemble(p);
  assert(remix.grams < stock.grams);
  assert(remix.voices[0].ratio < .7);
  assert(remix.voices[0].controls.damp < 1);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = maxDelta(after, before);
  assert(delta > 1e-4);
});
