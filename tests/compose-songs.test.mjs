import test from 'node:test';
import assert from 'node:assert/strict';
import { composeAllSongs } from '../tools/compose_songs_suite.mjs';

test('all 24 composed songs across 4 workflows validate cleanly and meet musical floors', async () => {
  const results = await composeAllSongs();
  assert.equal(results.length, 24, 'Expected exactly 24 songs');

  const workflows = new Set(results.map(r => r.workflow));
  assert.equal(workflows.size, 4, 'Expected all 4 workflows represented');

  for (const r of results) {
    assert.deepEqual(r.schemaErrors, [], `${r.title} schema errors: ${r.schemaErrors.join('; ')}`);
    assert.equal(r.schemaValid, true, `${r.title} must be schema valid`);
    assert.ok(r.sections >= 1, `${r.title} must have >= 1 section`);
    assert.ok(r.bars >= 8, `${r.title} must have >= 8 bars`);
    assert.ok(r.activeTracks >= (/TAQSIM/i.test(r.title + r.genre) ? 2 : 3), `${r.title} must have >= 3 active tracks`);   // (a taqsim is one player over a drone)
    assert.ok(r.totalNotes >= 20, `${r.title} must have >= 20 notes`);
    assert.ok(r.score >= 60, `${r.title} score too low: ${r.score}`);
    if (r.workflow === 'Motif Builder (SPL)') {
      assert.equal(r.svgOk, true, `${r.title} mini preview SVG failed`);
    }
  }
});
