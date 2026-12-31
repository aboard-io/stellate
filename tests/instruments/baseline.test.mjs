// Stereo references include the revised bow (6f2022361), reeds (c1975bef6),
// tom (363d576ca) and measured player onsets (25ecfed83).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine } from '../table/harness.mjs';

const golden = {
  'celesta': 'c1873dd1d94a8ec5867335207a0d3a9e4314f3793506743421d191421785f77a',
  'clarinet': 'f54c99877dd2ed9917fff5d4da68782ed56a7cade64b31ff50d709c4ea8d92a4',
  'flute': 'a38e8f851097949f0fa3b9113e2954b436abf73b688634391686c78234d85278',
  'marimba': '4507ddad882c6e28cb6c76d341162c835480f20aa14b27be44a92e1e7a37cbdf',
  'melodic-tom': 'ad512893965c0fb59009383703563a9f347c92cf499f35f71b43471234f2ece3',
  'oboe': 'b2075d4ab3618a6f02adb3fe2c64b28dbaaaa3e7e3404af4ef71b3ff2a8005b0',
  'steel-guitar': '366f6fed5af40cb0c1c442f7ca2d3b6fee001426dfc8732b8fe4b6c9c02df157',
  // Room violin after the bow changes, rendered independently on 61a044b37.
  'violin': 'ea9e4bad7cec8ed79c9df771e0e7b2fbc5325ef13424fd229b08bddf9d701847',
};

for (const [id, hash] of Object.entries(golden)) {
  test(id + ' preserves the original stereo samples', async () => {
    const { patch } = performance(assemble(readParts(id)),64);
    const e = await engine(17);
    const tracks = [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }];
    assert.equal(e.call('setSong', JSON.stringify({ v: 5, tracks })), true);
    e.midi(0x90,64,96);
    const { L, R } = e.render(.35);
    assert.equal(createHash('sha256').update(L).update(R).digest('hex'), hash);
  });
}
