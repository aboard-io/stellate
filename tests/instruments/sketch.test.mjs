import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assembleRoom, parseParts } from '../../tools/instrument.mjs';

const bag = `fit trumpet
lips player
bag stock feeds player radius=0.075 length=0.22
tube tenor after stock length=0.368
tube bass after stock length=0.736
mouthpiece cup after player
tube lead after cup
slide bow after lead
valve third after bow number=3
valve second after third number=2
valve first after second number=1
tube tail after first
bell flare after tail`;

const piano = `fit upright grand-piano low=48
frame harp of=maple width=0.96 height=0.72 depth=0.50 wall=0.04
bank key keys after harp count=61
bank hammer action after keys count=61
bank string wires after action count=61 of=springSteel diameter=0.001 length=6.096`;

test('unregistered SPL files need no private compiler or calibration file',()=>{
  const cwd=mkdtempSync(join(tmpdir(),'instrument sketches '));
  try {
    const cli=fileURLToPath(new URL('../../tools/instrument.mjs',import.meta.url));
    writeFileSync(join(cwd,'brass sketch.spl'),bag);
    writeFileSync(join(cwd,'harp.spl'),piano);
    const out=execFileSync(process.execPath,[cli,'brass sketch.spl',join(cwd,'harp.spl')],{cwd,encoding:'utf8'});
    assert.match(out,/brass trumpet/);
    assert.match(out,/upright grand-piano/);
  } finally { rmSync(cwd,{recursive:true}); }
  const horn=assembleRoom(parseParts(bag));
  assert.deepEqual(horn.drones,[.368,.736]);
  const harp=assembleRoom(parseParts(piano));
  assert.equal(harp.draw.filter(q=>q.rod?.[1]===609.6).length,61);
  assert(harp.voices.every(v=>v.ratio===1));
  assert.throws(()=>assembleRoom(parseParts(piano.replace('low=48','low=48 pull=8000'))),/stiffer frame/);
  assert.throws(()=>assembleRoom(parseParts('use upright-piano\nset wires length=6.096')),/lower rail/);
});
