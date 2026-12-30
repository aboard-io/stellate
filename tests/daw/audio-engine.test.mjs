import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function runNode(relPath) {
  return execFileSync(process.execPath, [path.join(ROOT, relPath)], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 60000,
  });
}

describe('Layer 4: Musical, Command-Graph & Audio Engine Gate', () => {
  it('passes C++ <-> UI DSP registry parity audit', () => {
    const out = runNode('tools/dsp_registry_audit.mjs');
    expect(out).toMatch(/PASS/);
  });

  it('passes command graph audit with zero gaps', () => {
    const out = runNode('tools/command_graph_audit.mjs');
    expect(out).toMatch(/PASS|0 gaps/i);
  });

  it('meets genre model evaluation quality floor', () => {
    const out = runNode('tools/genre_model_eval.mjs');
    expect(out.length).toBeGreaterThan(0);
    const scoreMatch = out.match(/^Overall: (\d+(?:\.\d+)?)\s*\/\s*100/m);
    expect(scoreMatch, 'overall genre score').not.toBeNull();
    expect(Number(scoreMatch?.[1]), 'genre score floor').toBeGreaterThanOrEqual(85);
  });

  it('passes multi-workflow 24-song composition suite', () => {
    const out = runNode('tests/compose-songs.test.mjs');
    expect(out).toBeTruthy();
  });

  it('passes genre signal audio verification', () => {
    const out = runNode('tests/genre-signal.test.mjs');
    expect(out).toBeTruthy();
  });

  it('passes insert FX level verification', () => {
    const out = runNode('tests/insert-levels.test.mjs');
    expect(out).toBeTruthy();
  });
});
