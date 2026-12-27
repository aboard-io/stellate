// The linter (ui/os/core/spl-lint.js) and the two commands that keep the scripts in order: npm run spl -- lint, fmt.
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const page = vm.createContext({ window: {} });
for (const f of ['micro', 'spl', 'spl-lint']) vm.runInContext(readFileSync(new URL('../ui/os/core/' + f + '.js', import.meta.url), 'utf8'), page);
const { S88Spl, S88SplLint } = page.window;
const LIBS = {
  room: 'def first(name)\n  return name\nend\ndef cable(from, to)\n  return [from, to]\nend',
  line: 'def first(s)\n  return s\nend\ndef bend(n, by=2)\n  return n + by\nend',
  open: 'export def seen()\n  return hidden()\nend\ndef hidden()\n  return 1\nend',
};
const COMMANDS = {
  'track.level': { kind: 'number', args: [{ name: 't', word: 'track', type: 'int' }, { name: 'value', word: 'value', type: 'num' }] },
  'insert.add': { kind: 'action', args: [{ name: 't', word: 'track', type: 'int' }, { name: 'type', word: 'type', type: 'str', choices: ['FILTER', 'DRIVE'] }] },
};
const host = { parse: S88Spl.parse, near: S88Spl.nearby, builtins: S88Spl.FUNCS, lib: n => LIBS[n] ?? null, command: id => COMMANDS[id], commands: () => Object.keys(COMMANDS) };
const lint = src => S88SplLint.lint(src, host).map(f => f.line + ' ' + (f.bad ? 'error' : 'tidy') + ' ' + f.text);

// [a script, what the linter says of it]
const rows = [
  ['let a = 1\nsay a', []],
  ['say 1 +', [/^1 error /]],
  ['let a = 1', [/^1 tidy a is never used$/]],
  ['let kick = 1\nsay kik', [/never used/, /^2 error There is no name kik\. Did you mean kick\?$/]],
  ['let a = 1\ndef f()\n  return a\nend\nsay f()', [/never used/, /^3 error a is outside this function: give it as a parameter$/]],
  ['if true\n  let b = 1\nend\nsay b', [/^1 tidy This if is always true$/]],
  ['for i in 0..2\n  let b = i\nend\nsay b', [/^2 tidy b is never used/, /^4 error There is no name b/]],
  ['let x = 1\nlet x = 2\nsay x', [/^2 error x is already a name here/]],
  ['x = 2', [/^1 error There is no name x\. Make it with let$/]],
  ['def f(a, b=1)\n  return a + b\nend\nsay f()\nsay f(1, 2, 3)\nsay f(1, c=2)', [/^4 error f wants a too/, /^5 error f takes 2, not 3/, /^6 error f takes no c/]],
  ['def f()\n  return 1\n  say 2\nend\nsay f()', [/^3 tidy Nothing after return runs/]],
  ['def f()\n  return 1\nend\nsay 2', [/^1 tidy Nothing calls f/]],
  ['def twice(f, x)\n  return f(f(x))\nend\ndef add(x)\n  return x + 1\nend\nsay twice(add, 1)\nsay map([1], add)', []],
  ['say [x * 2 for x in 0..4 if x > 1]\nlet g = (a, b) => a + b\nsay g(1, 2)', []],
  ['use "nowhere"\nsay 1', [/^1 error There is no library "nowhere"/]],
  ['use "room"\nsay 1', [/^1 tidy Nothing of "room" is used/]],
  ['use "room" # lint: kept for its words\nsay 1', []],
  ['use "room"\nuse "line"\nsay first(1)', [/^3 tidy first is in "room" and "line"/]],
  ['use "room" as r\nuse "line"\nsay r.first(1)\nsay first(2)', []],
  ['use "room" as r\nsay r.frist(1)', [/^2 error "room" has no function frist\. Did you mean first\?/]],
  ['use "line"\nsay bend(1)\nsay bend()', [/^3 error bend wants n too/]],
  ['use "open"\nsay seen()\nsay hidden()', [/^3 error There is no function hidden/]],
  ['use "room"\nlet room = 1', []], // (a studio's: the program reads room)
  ['track.level track=0 value="70%"', []],
  ['track.level t=0 value=1', [/takes no t\. Its word is track/]],
  ['track.level track="one" value=1', [/^1 error track\.level track= wants a whole number, not "one"/]],
  ['track.levl track=0 value=1', [/^1 error There is no command track\.levl\. Did you mean track\.level\?/]],
  ['insert.add track=0 type="FILTR"', [/^1 error insert\.add has no type "FILTR"\. Did you mean FILTER\?/]],
  ['test "it holds" for n in [1, 2]\n  let m = n\n  expect m is n\n  expect nn is 1\nend', [/^4 error There is no name nn/]],
];
let bad = 0;
for (const [src, want] of rows) {
  const got = lint(src);
  if (got.length === want.length && want.every((w, i) => w.test(got[i]))) continue;
  ++bad; console.log('FAIL ' + JSON.stringify(src) + '\n  said ' + JSON.stringify(got));
}
assert.equal(bad, 0);
console.log('ok   the linter says what is wrong or left over: ' + rows.length + ' scripts');

const spl = (...a) => spawnSync(process.execPath, ['tools/spl-cli.mjs', ...a], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
const all = spl('lint'), laid = spl('fmt', 'ui/spl', '--check');
assert.equal(all.status, 0, all.stdout.split('\n').slice(-12).join('\n'));
console.log('ok   every script is clean: ' + all.stdout.trim());
assert.equal(laid.status, 0, laid.stderr.slice(-800));
console.log('ok   every script is laid out one way');
