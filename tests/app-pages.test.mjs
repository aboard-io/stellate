// The folder of pages that the Mac and iOS apps show (tools/build.mjs pages, cmake/app-pages.cmake): whatever a page of it
// loads is in it, nothing is that only a browser needs to work offline, and it is made again only when the pages change.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadList } from '../tools/os_files.mjs';

const root = path.resolve(import.meta.dirname, '..'), at = fs.mkdtempSync(path.join(os.tmpdir(), 's88-pages-')), out = path.join(at, 'pages');
const make = () => execFileSync(process.execPath, ['tools/build.mjs', 'pages', '--out', out, '--if-changed'], { cwd: root, encoding: 'utf8' });
try {
  assert.match(make(), /^build: pages/);
  const files = new Set(Object.keys(JSON.parse(fs.readFileSync(out + '.json', 'utf8')).files));
  for (const f of ['index.html', 'script.html', 'room.html', 'bridge.js', 'samples.json', 'samples.wav', 'tables.wav', 'cards/gm.bin', 'songs/river.json']) assert(files.has(f), f);
  // song scripts run in a page of their own, which has the browser's engine in an app too (ui/kernel.js)
  for (const f of ['web-backend.js', 's88engine.js', 's88engine.wasm', ...loadList]) assert(files.has(f), f);
  for (const f of files) assert(!/^(sw\.js|sheet\.html|offline-.*|.*\.wav\.bin)$/.test(f), f + ' is of no use in an app');
  for (const page of ['index.html', 'script.html', 'room.html']) {
    const html = fs.readFileSync(path.join(out, page), 'utf8'), [, scripts, data] = /const scripts = (\{.*?\}), data = (\{.*?\}), v = /.exec(html) || assert.fail(page + ' has no list');
    for (const f of [...Object.values(JSON.parse(scripts)), ...Object.keys(JSON.parse(data)), ...Object.values(JSON.parse(data))]) assert(files.has(f), page + ' loads ' + f);
    assert(!html.includes('@BUILD@'), page);
  }
  // the sounds are asked for as they are: there is no packed copy to ask for
  const model = fs.readFileSync(path.join(out, 'model.js'), 'utf8');
  assert.match(model, /const PARTS = \/\*\* @type \{BankParts \| null\} \*\/ \(null\);/);
  assert.match(model, /if \(base \|\| !packed\(\)\) return filedBank\(base \+ name \+ '\.wav', json\);/);
  for (const f of files) assert(!f.startsWith('banks/'), f);
  assert.equal(make(), '', 'nothing changed, so nothing is made');
  const old = new Date(2000, 0, 1); fs.utimesSync(out + '.json', old, old);
  assert.match(make(), /^build: pages/, 'a page is newer than the folder');
} finally { fs.rmSync(at, { recursive: true, force: true }); }
console.log('app pages: all there, and no more than is needed');
