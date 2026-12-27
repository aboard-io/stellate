// What a blow does to the piano: which part it meets, how loud and how bright it is, and that all of it is still in the end
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)), dir = root + 'build/piano-blows', math = root + 'third_party/musl-math';
test('a brick, a ball, iron and a coin on each part of the piano', () => {
  mkdirSync(dir, { recursive: true });
  execFileSync('cc', ['-c', '-std=gnu99', '-O2', '-ffp-contract=off', '-fno-builtin', '-w', '-U__FP_FAST_FMA', '-U__FP_FAST_FMAF', '-I' + math, '-include', math + '/s88m_prefix.h', ...readdirSync(math).filter(f => f.endsWith('.c')).map(f => math + '/' + f)], { cwd: dir });
  const src = root + 'src/stellate88/';
  execFileSync('c++', ['-std=c++20', '-O2', '-ffp-contract=off', root + 'tests/table/piano-blows.cpp', src + 'PreparedStrings.cpp', src + 'Piano.cpp', ...readdirSync(dir).filter(f => f.endsWith('.o')).map(f => dir + '/' + f), '-o', dir + '/check']);
  assert.equal(String(execFileSync(dir + '/check')).trim(), 'ok');
});
