import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { solid } from '../tools/shelf_solids.mjs';

const subjects = readFileSync(new URL('../tools/instrument-pictures.tsv',import.meta.url),'utf8');
for (const line of subjects.trim().split('\n')) {
  const [id,,,method,model] = line.split('\t');
  if (method === 'rack-body' || id === 'sample-synths') test('render '+id, async () => {
    assert.ok(id && method && model);
    const bytes = await solid(id, method, model);
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
  });
}
