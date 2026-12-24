// The reader, the judge and the runner of tests written in SPL (docs/SPL-TESTS.md), which cannot test
// themselves: that a wrong EXPECT fails and says why, that a failure is made simple and comes back from its
// seed, and that a file with tests in it costs next to nothing to load. What the language and its libraries
// do is tested in SPL (ui/spl/**/*.test.spl).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { ROOT, language } from '../tools/spl_tests.mjs';

const { S88SplTest: T, S88Spl: P } = language();

/** a machine with a song of one number, and a command that sets it */
function machine() {
  let song = { level: 1, name: 'A' };
  /** @type {any[]} */ let past = [],
    future = [];
  const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
  const host = {
    song: () => song,
    has: () => true,
    whyNot: () => 'NO',
    check: () => [],
    lib: () => null,
    exec: (/** @type {string} */ id, /** @type {any} */ args) => {
      if (args.value > 10) return false;
      past.push(clone(song));
      future = [];
      song = { ...song, [id === 'a.name' ? 'name' : 'level']: args.value };
      if (id === 'a.leaky') song.name = 'B';
      return true;
    },
    past: {
      mark: () => past.length,
      back: (/** @type {number} */ to) => {
        while (past.length > to) {
          future.push(clone(song));
          song = past.pop();
        }
      },
      forward: (/** @type {number} */ n) => {
        for (let i = 0; i < n; ++i) {
          past.push(clone(song));
          song = future.pop();
        }
      },
    },
  };
  let t = 0;
  return {
    host,
    natives: {},
    now: () => ++t,
    begin: () => {
      song = { level: 1, name: 'A' };
      past = [];
      future = [];
    },
  };
}
/**
 * the tests of a text, run: each one's result
 * @param {string} src @param {any} [o] @returns {Promise<any[]>}
 */
async function runs(src, o) {
  const file = T.read(src),
    out = [];
  assert.equal(file.error, null, file.error && file.error.line + ': ' + file.error.error);
  for (const t of file.tests) out.push(await T.run(file, t, machine(), o));
  return out;
}
const told = (/** @type {any} */ r) => T.say(r, 'x.test.spl').join('\n');
/** @type {[string, () => Promise<void> | void][]} */ const cases = [];
const test = (/** @type {string} */ name, /** @type {() => Promise<void> | void} */ f) =>
  cases.push([name, f]);

test('every way to expect holds when it is so and fails when it is not', async () => {
  const good = [
    '1 + 1 is 2',
    '[1, {a: 2}] is [1, {a: 2}]',
    '1 is not 2',
    '0.1 + 0.2 near 0.3',
    '5 near 6 within 2',
    '3 between 1 and 3',
    '[1, 2] has 2',
    '{a: 1, b: 2} has {a: 1}',
    '"abc" has "bc"',
    '[60, 64] plays "C4 E4"',
    '[[4, "C4", 2]] plays [[4, 60]]',
    '[1, 2, 1, 2] repeats every 2',
    'sqrt("x") fails "number"',
    '2 > 1',
    'true',
    'a.level value=3 changes "level"',
    'a.level value=11 fails "no"',
  ];
  const bad = [
    '1 + 1 is 3',
    '[1, {a: 2}] is [1, {a: 3}]',
    '1 is not 1',
    '0.1 near 0.3',
    '5 near 8 within 2',
    '4 between 1 and 3',
    '[1, 2] has 3',
    '{a: 1, b: 2} has {a: 2}',
    '"abc" has "cb"',
    '[60, 63] plays "C4 E4"',
    '[[4, "C4", 2]] plays [[5, 60]]',
    '[1, 2, 1, 3] repeats every 2',
    'sqrt("x") fails "letter"',
    'sqrt(4) fails "number"',
    '1 > 2',
    'false',
    'a.level value=3 changes "name"',
    'a.level value=3 changes nothing',
    'a.leaky value=3 changes "level"',
  ];
  for (const line of good) assert.equal((await runs(`test "t"\n  expect ${line}\nend`))[0].ok, true, line);
  for (const line of bad) assert.equal((await runs(`test "t"\n  expect ${line}\nend`))[0].ok, false, line);
});

test('a failure says the file, the line, what was wanted and what came, in SPL', async () => {
  const [r] = await runs('test "a chord"\n  let x = {a: [1, 2]}\n  expect x is {a: [1, 3]}\nend');
  const said = told(r);
  assert.match(said, /x\.test\.spl:3\b/);
  assert.match(said, /expect x is \{a: \[1, 3\]\}/);
  assert.match(said, /wanted +\{a: \[1, 3\]\}/);
  assert.match(said, /got +\{a: \[1, 2\]\}/);
  assert.match(said, /at a\[1\]: wanted 3, got 2/);
});

test('of a big map, only what differs is shown', async () => {
  const [r] = await runs('test "t"\n  expect {a: 1, b: 2, c: 3} has {a: 1, b: 5}\nend');
  assert.match(told(r), /got +\{b: 2\}/);
});

test('a test that expects nothing fails, and so does a table with no rows', async () => {
  const [none, empty] = await runs(
    'test "none"\n  let a = 1\nend\ntest "empty" for x in []\n  expect x is 1\nend',
  );
  assert.equal(none.ok, false);
  assert.equal(empty.ok, false);
});

test('every case starts from the same song, whatever the one before did', async () => {
  const [r] = await runs(
    'test "t {k}" for k in [2, 3, 4]\n  expect song.level is 1\n  a.level value=k\n' +
      '  expect song.level is k\nend',
  );
  assert.equal(r.ok, true, told(r));
  assert.equal(r.cases, 3);
});

test('a failure FOR ANY is made simple, prints its seed, and comes back from it', async () => {
  const src =
    'test "t" for xs in any_list(any_int(0, 1000))\n  expect len(filter(xs, x => x > 40)) is 0\nend';
  const [r] = await runs(src, { seed: 7 }),
    [again] = await runs(src, { seed: 7 });
  assert.equal(r.ok, false);
  assert.match(told(r), /\[41\]/, 'made as simple as it goes: ' + told(r));
  assert.match(told(r), /seed/);
  assert.equal(told(again), told(r));
});

test('a loop with no end is stopped', async () => {
  const [r] = await runs('test "t"\n  while true\n    let x = 1\n  end\n  expect 1 is 1\nend');
  assert.equal(r.ok, false);
});

test('a file loaded to be played pays only for finding where its tests end', () => {
  const lines = ['test "broken"', '  expect (((', '  let = 3', 'end', 'let a = 1'].join('\n');
  const p = P.parse(lines);
  assert.equal(p.ok, true, 'a mistake in a test does not stop the music: ' + p.error);
  assert.equal(p.prog.length, 1);
  const T100 = Array.from({ length: 400 }, (_, i) => `test "t${i}"\n  expect ${i} is ${i}\nend`).join('\n');
  P.parse(T100);
  const t0 = performance.now();
  P.parse(T100);
  assert.ok(performance.now() - t0 < 100, 'four hundred tests are skipped in under a tenth of a second');
});

test("a mistake in the reading of a test is that test's failure, on its line", async () => {
  const [bad, good] = await runs(
    'test "bad"\n  expect 1 resembles 2\nend\ntest "good"\n  expect 1 is 1\nend',
  );
  assert.equal(bad.ok, false);
  assert.match(told(bad), /:2\b/);
  assert.equal(good.ok, true);
});

test('TEST and EXPECT are still names a script may use', async () => {
  const r = await P.run('let test = 1\nlet expect = 2\nexpect = test + expect\nsay expect', machine().host);
  assert.equal(r.ok, true, r.error);
  assert.equal(String(r.out), '3');
});

test('a block inside a test, and the word end in a string, do not close it', async () => {
  const [r] = await runs(
    'test "t"\n  let n = 0\n  for x in [1, 2]\n    if x == 1\n      n = n + 1 # end\n    end\n  end\n' +
      '  expect "end" is "end"\n  expect n is 1\nend',
  );
  assert.equal(r.ok, true, told(r));
  assert.equal(r.expects, 2);
});

test('the formatter leaves a test meaning what it meant, and a value apart from the word before it', async () => {
  const ctx = createContext({ window: {} });
  runInContext(readFileSync(join(ROOT, 'ui/os/core/spl-fmt.js'), 'utf8'), ctx);
  const src = 'test "t" for a in [1, 2],\n  b in [-1]\n  expect [b] is [-1]\n  expect b is -1\n  expect has([a], a)\n' +
    '  expect song.bpm value=-1 fails "x"\nend\n';
  assert.equal(ctx.window.S88SplFmt.format(src), src);
  const ours = src.replace(/ {2}expect song.*\n/, '');
  assert.equal((await runs(ours))[0].ok, true);
});

let bad = 0;
for (const [name, f] of cases) {
  try {
    await f();
    console.log('ok   ' + name);
  } catch (e) {
    ++bad;
    console.log(
      'not ok ' +
        name +
        '\n     ' +
        String(/** @type {any} */ (e).message)
          .split('\n')
          .slice(0, 12)
          .join('\n     '),
    );
  }
}
console.log(`\nspl-tests: ${cases.length - bad} of ${cases.length} passed`);
process.exit(bad ? 1 : 0);
