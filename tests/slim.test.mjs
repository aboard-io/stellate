// The build's scripts (tools/targets/slim.mjs): the same program, each line where it was, in plain characters
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { slim } from '../tools/targets/slim.mjs';

const TEXT = `'use strict';
// a comment, with an arrow →
const say = (first, ...rest) => {
  /* of
     two lines */
  return (
    \`\${first} → \${rest
      .map(x => x * 2) /* doubled */
      .join(', ')}
  and a line of its own\`
  );
};
const raw = String.raw\`a\\nb
c\`;
const at = () => new Error('here');
const list = 'one\\ntwo → three', odd = '\\→', sort = /[→—]\\n/u;
let n = 1
const m = n
++n
out = [say('a', 1, 2), raw, list, odd, sort.test('→\\n'), m, n, at.toString().length > 0, at()];
`;
const run = text => { const box = { out: null, Error }; vm.runInNewContext(text, box, { filename: 'x.js' }); return box.out; };
const short = slim(TEXT, 'x.js'), a = run(TEXT), b = run(short), line = e => /x\.js:(\d+)/.exec(e.stack)[1];
assert.deepEqual([...b].slice(0, 8), [...a].slice(0, 8), 'the same program');
assert.equal(line(b[8]), line(a[8]), 'a fault is told by the same line');
assert(!/comment|doubled/.test(short) && !/[^\x00-\xff]/.test(short), 'no comments, and plain characters');
assert.equal(slim('const = ;', 'bad.js'), 'const = ;', 'what cannot be read is left alone');

for (const f of ['model.js', 'stellate.js', 'os/core/micro-ported.js', 'os/app/sketches.js', 'lib/l10n/catalog-en.js', 'worklet.js']) {
  const text = fs.readFileSync(new URL('../ui/' + f, import.meta.url), 'utf8'), s = slim(text, f.split('/').pop());
  assert(s !== text && s.length < text.length * (/[^\x00-\xff]/.test(text) ? 1.5 : 1), f + ' takes less room'); assert(!/[^\x00-\xff]/.test(s), f + ' is plain');
  assert(s.split('\n').length <= text.split('\n').length, f + ' has no more lines than it had');
}
console.log('ok   the build\'s scripts: the same program, line for line, without comments, one byte a character');
