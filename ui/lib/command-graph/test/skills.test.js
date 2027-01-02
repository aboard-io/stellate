// @ts-check
// What the skills tell an agent to do is done here: each example in them runs, each link leads somewhere, and the test that `sync` puts
// into an app passes there, and fails for each thing that it is meant to see.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..'), skills = path.join(root, 'skills');
const read = (/** @type {string} */ f) => fs.readFileSync(f, 'utf8');
const pages = ['rehearsal/SKILL.md', 'rehearsal/CHECKS.md', 'sync/SKILL.md', 'sync/WRITING-TESTS.md'].map(f => path.join(skills, f));
// (the runner tells its children that they are in a test, and then they say nothing)
const env = { ...process.env, NODE_TEST_CONTEXT: undefined, UPDATE: undefined };

test('each example in the guides runs', () => {
  let ran = 0;
  for (const page of pages.filter(p => /CHECKS|WRITING/.test(p))) for (const [, pad = '', code = ''] of read(page).matchAll(/^( *)```js\n([\s\S]*?)^ *```/gm)) {
    const got = spawnSync(process.execPath, ['--input-type=module', '-e', code.replaceAll(new RegExp(`^${pad}`, 'gm'), '')], { cwd: root, encoding: 'utf8', env });
    assert.equal(got.status, 0, path.basename(page) + '\n' + got.stdout + got.stderr); ++ran;
  }
  assert.equal(ran, 3);
});
test('each link leads to a file', () => {
  for (const page of [...pages, path.join(root, 'README.md'), path.join(root, 'TESTING.md'), path.join(root, 'AGENTS.md')]) for (const [, to = ''] of read(page).matchAll(/\]\((?!https?:)([^)#]+)(?:#[^)]*)?\)/g)) assert.ok(fs.existsSync(path.resolve(path.dirname(page), to)), `${path.relative(root, page)}: ${to}`);
});

test('the sync test passes in an app that is in step, and sees each way out of it', () => {
  const app = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-')), at = (/** @type {string} */ f) => path.join(app, f);
  const write = (/** @type {string} */ f, /** @type {string} */ text) => { fs.mkdirSync(path.dirname(at(f)), { recursive: true }); fs.writeFileSync(at(f), text); };
  const run = (/** @type {string} */ update = '') => { const r = spawnSync(process.execPath, ['--test', 'test/sync.test.js'], { cwd: app, encoding: 'utf8', env: { ...env, UPDATE: update } }); return { ok: r.status === 0, said: r.stdout + r.stderr }; };
  const map = `export const parts = [{ name: 'notes', state: { title: '' }, commands: {
    rename: { doc: 'Rename the note', input: { type: 'object', properties: { title: { enum: ['', 'Tea', 'Milk'] } }, required: ['title'] }, examples: [{ say: 'call it Tea', args: { title: 'Tea' } }],
      does: (c, a) => ({ set: { title: a.title }, back: [['rename', { title: c.state.title }]] }) } } }];\n`;
  const page = `import { parts } from './map.js';\nbutton.onclick = () => engine.run('notes:rename', { title: 'Tea' });\nlocalStorage.setItem('x', 1);\n`;
  const ledger = '| What is done | Where | State | Command, or why not |\n| --- | --- | --- | --- |\n| Rename | `src/page.js:2` | map | `notes:rename` |\n| Drag | `src/page.js:3` | todo | needs a command |\n';
  try {
    fs.mkdirSync(at('node_modules'));
    fs.symlinkSync(root, at('node_modules/command-graph'), 'dir');
    write('package.json', '{ "type": "module" }'); write('src/map.js', map); write('src/page.js', page); write('docs/MAP.md', ledger); write('docs/help.md', 'Use `notes:rename`.\n');
    write('test/sync.test.js', read(path.join(skills, 'sync/sync.test.js')));
    assert.match(run().said, /Nothing is saved yet/);
    for (const r of [run('1'), run()]) assert.ok(r.ok, r.said);
    assert.match(read(at('docs/COMMANDS.md')), /notes:rename {2}Rename the note/);
    /** @type {[string, string, string, RegExp][]} */ const slips = [
      ['a name in the docs', 'docs/help.md', 'Use `notes:retitle`.\n', /notes:retitle/],
      ['a name in the code', 'src/page.js', page.replace('notes:rename', 'notes:renam'), /like: 'notes:rename'/],
      ['a way around the Map', 'src/page.js', page + `fetch('/save');\n`, /around: 2, was 1/],
      ['more that is not ported', 'docs/MAP.md', ledger + '| Drop | `src/page.js:3` | todo | needs a command |\n', /todo: 2, was 1/],
      ['a row for a command that is not there', 'docs/MAP.md', ledger.replace('`notes:rename`', '`notes:name`'), /there is no command/],
      ['other words for a command', 'src/map.js', map.replace('Rename the note', 'Name the note'), /Run with UPDATE=1/],
      ['a new command', 'src/map.js', map.replace('commands: {', `commands: { clear: { doc: 'Clear', does: () => ({ set: { title: '' } }) },`), /say why in the commit/],
      ['an undo that is wrong', 'src/map.js', map.replace('{ title: c.state.title }]]', `{ title: 'Milk' }]]`), /level: 'bug'/],
    ];
    for (const [what, file, text, says] of slips) {
      const was = read(at(file)); write(file, text);
      const r = run(); assert.equal(r.ok, false, what); assert.match(r.said, says, what);
      write(file, was);
    }
    // (what may only go down does not go up by asking)
    write('src/page.js', page + `fetch('/save');\n`); run('1');
    assert.match(run().said, /around: 2, was 1/);
    write('src/page.js', page);
    assert.ok(run().ok);
  } finally { fs.rmSync(app, { recursive: true, force: true }); }
});
