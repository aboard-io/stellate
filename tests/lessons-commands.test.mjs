// Every command that a lesson runs for the learner is one the page has: a button of a lesson with an old name on it does nothing.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
const ROOT = new URL('../', import.meta.url), have = JSON.stringify(JSON.parse(readFileSync(new URL('ui/spl/commands.json', ROOT))));
const files = [...readdirSync(new URL('ui/tutorials/', ROOT)).map(f => 'ui/tutorials/' + f),
  ...readdirSync(new URL('ui/spl/studios/', ROOT), { recursive: true }).map(f => 'ui/spl/studios/' + f)].filter(f => f.endsWith('.spl'));
test('the commands of the lessons are there', () => {
  let n = 0;
  for (const f of files) for (const [, id] of readFileSync(new URL(f, ROOT), 'utf8').matchAll(/\brun: "([a-zA-Z]+(?:\.[a-zA-Z]+)+)"/g)) { ++n; assert(have.includes('"' + id + '"'), f + ' runs ' + id + ', which is no command'); }
  assert(n >= 4, n + ' found');
});
