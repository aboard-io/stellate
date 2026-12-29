// Run alone on the reference desktop, with the film score as the argument.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engine, SR } from './harness.mjs';

const e = await engine();
assert(e.call('setSong', readFileSync(process.argv[2], 'utf8')));
e.call('transport', { mode: 'SONG' });
e.call('play');
const block = 128 / SR;
for (let i = 0; i < 149; ++i) e.render(1);
e.render(.5);
const times = Array.from({ length: 6 / block }, () => e.render(block).ms).sort((a,b) => a-b);
const percent = times.reduce((a,b) => a+b,0) / 60;
const late = times.filter(x => x > 1000 * block).length;
console.log({ percent, late, blocks: times.length, median: times[1125], p95: times[2137] });
assert(percent < 40 && late <= 13);
