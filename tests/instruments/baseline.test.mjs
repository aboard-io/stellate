// Stereo hashes captured before the round 4 compiler and Room changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine } from '../table/harness.mjs';

const golden = {
  'celesta': 'c1873dd1d94a8ec5867335207a0d3a9e4314f3793506743421d191421785f77a',
  'clarinet': '7c13d4cc456f5c2d01e05975b6952bf06893ad0200d3f8ef540e9bd908227cd2',
  'flute': '90eb8bb57b9675f1ad6d65e22a9abde041a36fcda2e64a67ced3169b648c2ea5',
  'marimba': '4507ddad882c6e28cb6c76d341162c835480f20aa14b27be44a92e1e7a37cbdf',
  'melodic-tom': '7d5af48f5860179e7c013cc50eeb3dc3dcc230d63a85e61f3229fbabe1027f06',
  'oboe': 'bc8721066773b2588add29e68917e1f4a595a08c803d864ca0c286ad76f00f2a',
  'steel-guitar': '366f6fed5af40cb0c1c442f7ca2d3b6fee001426dfc8732b8fe4b6c9c02df157',
  'violin': '1a60219eee47a15f3fe37c3e324771e2203c2b4d59b25b1b29451fbad699d444',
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
