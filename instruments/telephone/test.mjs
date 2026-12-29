import test from 'node:test';
import assert from 'node:assert/strict';
import { geometry, gap, crosses } from '../../tests/instruments/clearance.mjs';

test('both plungers stay seated and the lead reaches the receiver', () => {
  const { pose } = geometry('telephone');
  for (const HANDSET of [0, 5, 50, 100]) {
    const parts = pose({ set: { HANDSET } });
    const handle = parts.find(m => m.q.line && m.q.colour === 'blue');
    const plungers = parts.filter(m => m.q.of === 'chrome' && m.q.motion?.dial === 'HANDSET');
    assert.equal(plungers.length, 2);
    for (const pin of plungers) {
      const fork = parts.find(m => m.q.size && m.q.at[0] === pin.q.at[0] && !m.q.at[2]);
      assert(gap(pin, fork, .1) < .001);
      assert(!crosses(pin, handle));
      if (!HANDSET) assert(gap(pin, handle, .1) < .001);
    }
    const lead = parts.find(m => m.q.of === 'rubber' && m.q.motion?.dial === 'HANDSET');
    const ear = parts.find(m => m.q.rings && m.q.colour === 'blue' && m.q.at[0] < 0);
    assert(gap(lead, ear, .1) < .001);
  }
});

test('the clapper reaches both rims and rests between rings', () => {
  const { pose } = geometry('telephone');
  for (const age of [0, .5 / 19.94, 3]) {
    const parts = pose({ told: [60, .5, 0, age, 1] });
    const head = parts.find(m => m.q.rings && m.q.motion?.osc);
    const bells = parts.filter(m => m.q.glow);
    assert.equal(bells.length, 2);
    assert(bells.every(b => !crosses(head, b)));
    const range = bells.map(b => gap(head, b, 1));
    if (age === 3) assert(Math.min(...range) > .35);
    else assert(range[age ? 1 : 0] < .001);
  }
});
