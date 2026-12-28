// What a blow does to the piano: which part it meets, how loud and how bright it is, and that all of it is still in the end
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
test('a brick, a ball, iron and a coin on each part of the piano', () => {
  execFileSync('sh', ['tests/table/bodies.sh', 'build/bodies'], { cwd: root, env: { ...process.env, MAIN: 'tests/table/piano-blows.cpp', WITH: 'src/stellate88/PreparedStrings.cpp src/stellate88/Piano.cpp', OUT: 'build/bodies/blows' } });
  assert.equal(String(execFileSync(root + 'build/bodies/blows')).trim(), 'ok');
});
