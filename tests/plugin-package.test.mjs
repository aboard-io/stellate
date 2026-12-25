// The packager of the Mac plug-ins never replaces a folder that it did not make (tools/package_mac_vsts.mjs, tools/out-folder.mjs). The
// commands themselves are not run here: they are asked what they would refuse, and only folders made for the test are replaced.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { refused } from '../tools/out-folder.mjs';
import { settle, taken } from '../tools/package_mac_vsts.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

test('a new package takes the place of an old one, and of nothing else', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stellate-pack-')), out = path.join(dir, 'out');
  const made = (/** @type {string} */ word) => { const d = fs.mkdtempSync(path.join(dir, '.out-')); fs.mkdirSync(path.join(d, 'installer')); fs.writeFileSync(path.join(d, 'installer/a.pkg'), word); return d; }, has = () => fs.readFileSync(path.join(out, 'installer/a.pkg'), 'utf8');
  try {
    assert.equal(taken(out), ''); settle(made('one'), out); assert.equal(has(), 'one'); fs.writeFileSync(path.join(out, '.DS_Store'), ''); settle(made('two'), out); assert.equal(has(), 'two');
    fs.writeFileSync(path.join(out, 'installer/mine.txt'), 'mine'); assert.throws(() => settle(made('three'), out), /mine\.txt/); assert.equal(has(), 'two'); assert(fs.existsSync(path.join(out, 'installer/mine.txt')));
    const src = path.join(dir, 'src'); fs.mkdirSync(src); assert.equal(taken(src), ''); fs.writeFileSync(path.join(src, 'a.cpp'), ''); assert.notEqual(taken(src), '');
    const link = path.join(dir, 'link'); fs.symlinkSync(out, link); assert.notEqual(taken(link), ''); // (a link to one of ours is not ours to replace)
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('nothing is built over the source, even where a build says a folder is its own', () => {
  for (const out of ['.', '..', '/', 'plugins', 'plugins/ui', 'products', 'src', 'tests', '.git', 'package.json', 'dist/../ui']) { const at = path.resolve(ROOT, out); assert.notEqual(refused(ROOT, at, () => true), '', out); assert.notEqual(taken(at), '', out); }
  assert.equal(refused(ROOT, path.join(ROOT, 'dist/plugin-package-test'), () => false), '');
});
