// The Room loads these command files together. Each must match the shipped index.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hash } from '../../tools/later.mjs';
import '../../ui/later-index.js';

test('the lazy index matches the Room sequencer command group',()=>{
  const files = globalThis.S88LaterIndex.files;
  const group = files.find(f=>f.file==='os/app/room-seq.js').with;
  for (const file of group) {
    const src = readFileSync(new URL('../../ui/'+file,import.meta.url),'utf8');
    const entry = files.find(f=>f.file===file);
    assert.equal(entry.hash,hash(src),file);
    assert.equal(entry.lines,src.split('\n').length,file);
  }
});
