// The packager of the Mac plug-ins never replaces a folder that it did not make (tools/package_mac_vsts.mjs, tools/out-folder.mjs). The
// commands themselves are not run here: they are asked what they would refuse, and only folders made for the test are replaced.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { refused, refusedFile, replace } from '../tools/out-folder.mjs';
import { downloadPage } from '../plugins/installer/page.mjs';
import { signer } from '../tools/mac-sign.mjs';
import { BANK, FORMATS, lighten, notices, settle, taken } from '../tools/package_mac_vsts.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

test('a new package takes the place of an old one, and of nothing else', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stellate-pack-')), out = path.join(dir, 'out');
  const made = (/** @type {string} */ word) => { const d = fs.mkdtempSync(path.join(dir, '.out-')); fs.mkdirSync(path.join(d, 'installer')); fs.writeFileSync(path.join(d, 'installer/a.pkg'), word); return d; }, has = () => fs.readFileSync(path.join(out, 'installer/a.pkg'), 'utf8');
  try {
    assert.equal(taken(out), ''); settle(made('one'), out); assert.equal(has(), 'one'); fs.writeFileSync(path.join(out, '.DS_Store'), ''); settle(made('two'), out); assert.equal(has(), 'two');
    fs.writeFileSync(path.join(out, 'installer/mine.txt'), 'mine'); assert.throws(() => settle(made('three'), out), /mine\.txt/); assert.equal(has(), 'two'); assert(fs.existsSync(path.join(out, 'installer/mine.txt')));
    fs.rmSync(path.join(out, 'installer/mine.txt')); assert.equal(taken(out), ''); fs.writeFileSync(path.join(out, 'installer/a.pkg'), 'mine'); assert.match(taken(out), /a\.pkg/, 'one of its files with other words in it'); assert.throws(() => settle(made('three'), out)); assert.equal(has(), 'mine');
    fs.writeFileSync(path.join(out, 'installer/a.pkg'), 'two'); assert.equal(taken(out), ''); fs.rmSync(path.join(out, 'installer/a.pkg')); fs.symlinkSync('/etc/hosts', path.join(out, 'installer/a.pkg')); assert.match(taken(out), /a\.pkg/); fs.rmSync(path.join(out, 'installer/a.pkg')); fs.writeFileSync(path.join(out, 'installer/a.pkg'), 'two');
    const src = path.join(dir, 'src'); fs.mkdirSync(src); assert.equal(taken(src), ''); fs.writeFileSync(path.join(src, 'a.cpp'), ''); assert.notEqual(taken(src), '');
    const link = path.join(dir, 'link'); fs.symlinkSync(out, link); assert.notEqual(taken(link), ''); // (a link to one of ours is not ours to replace)
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the licences of the bodies\' engine travel with the page and with the plug-ins', () => {
  const plain = (/** @type {string} */ t) => t.replace(/^ \* ?/gm, '').replace(/\s+/g, ' ').trim(), read = (/** @type {string} */ f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), box = 'third_party/box3d/';
  const own = [read(box + 'LICENSE'), /Copyright \(c\) 2023-2025[^]*?(?=\*\/)/.exec(read(box + 'src/verstable.h'))?.[0], /Copyright[^]*?(?= \*\/)/.exec(read(box + 'src/qsort.h'))?.[0]];
  const packed = plain(notices().parts.map((/** @type {string[]} */ q) => q[1]).join('\n')), page = plain(read('ui/CREDITS.txt'));
  for (const t of own) { assert(t && t.length > 900); assert(page.includes(plain(t)), 'ui/CREDITS.txt: ' + t.slice(0, 60)); assert(packed.includes(plain(t)), 'the plug-ins: ' + t.slice(0, 60)); }
  for (const f of ['clap/LICENSE', 'clap-wrapper/LICENSE', 'AudioUnitSDK/LICENSE.txt', 'vst3sdk/LICENSE.txt'])
    assert(packed.includes(plain(read('third_party/' + f).replace(
      'Copyright [yyyy] [name of copyright owner]', 'Copyright (c) 2000-2025 Apple Inc. All rights reserved.'))));
});

test('the Apache notices identify the right holders and contain no template', async () => {
  const {pluginCredits}=await import('../tools/credits.mjs');
  /** @type {{id:string,text:string,licenseText:string}[]} */
  const entries=pluginCredits(ROOT);
  const ara=entries.find(e=>e.id==='ara'), au=entries.find(e=>e.id==='AudioUnitSDK');
  assert(ara && au);
  assert(!String(ara.text).includes('AudioUnitSDK'));
  assert.match(ara.licenseText,/Celemony Software GmbH/);
  assert.match(au.licenseText,/2000-2025 Apple Inc\. All rights reserved\./);
  for (const entry of [ara,au]) assert.match(entry.licenseText,/Apache License[^]*END OF TERMS AND CONDITIONS/);
  const {licenseText}=await import('../tools/package_mac_vsts.mjs');
  assert(!/\[yyyy\]|\[name of copyright owner\]/i.test(licenseText()));
});

test('the disk has an icon each for the installer, the remover, the notices and a link to the source',async()=>{
  const {diskPositions,sourceUrl,webloc}=await import('../tools/package_mac_vsts.mjs');
  const positions=diskPositions();
  assert('Licenses.txt' in positions && 'Source code.webloc' in positions);
  const xs=Object.values(positions).map(([x])=>x).sort((a,b)=>a-b);
  assert.equal(xs.length,4);
  assert(xs.every((x,i)=>x>=48 && x<=632 && (!i || x-Number(xs[i-1])>=96)));
  // (a link weighs nothing, and names the very commit that was built)
  assert.equal(sourceUrl('abc123'),'https://github.com/aboard-io/stellate/tree/abc123');
  const file=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'s88-link-')),'Source code.webloc');
  fs.writeFileSync(file,webloc(sourceUrl('abc123')));
  if (process.platform==='darwin') assert.equal(execFileSync('plutil',['-extract','URL','raw',file],{encoding:'utf8'}).trim(),sourceUrl('abc123'));
  fs.rmSync(path.dirname(file),{recursive:true});
});

test('one disk image, and a link to the source', () => {
  assert.deepEqual(FORMATS.map(f => f.ext), ['clap', 'vst3', 'component', 'app']);
  const disk = { file: 'plug.dmg', bytes: 1000 }, page = { disk, version: '1', plugins: [] };
  const html = downloadPage({ ...page, source: 'https://example.org/tree/abc' });
  assert.match(html,/href="https:\/\/example.org\/tree\/abc">Source code/);
  assert.equal(html.match(/ download>/g)?.length,1);
});

test('nothing is built over the source, even where a build says a folder is its own', () => {
  for (const out of ['.', '..', '/', 'plugins', 'plugins/ui', 'products', 'src', 'tests', '.git', 'package.json', 'dist/../ui']) { const at = path.resolve(ROOT, out); assert.notEqual(refused(ROOT, at, () => true), '', out); assert.notEqual(taken(at), '', out); }
  assert.equal(refused(ROOT, path.join(ROOT, 'dist/plugin-package-test'), () => false), '');
});

test('the file a build leaves beside its folder is written over nothing but its own', () => {
  const ours = (/** @type {string} */ t) => JSON.parse(t).target === 'web', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stellate-beside-')), at = path.join(dir, 'web.json'), real = path.join(dir, 'real.json');
  try {
    for (const f of ['package.json', 'tsconfig.json', 'plugins/catalog.json']) if (fs.existsSync(path.join(ROOT, f))) assert.notEqual(refusedFile(ROOT, path.join(ROOT, f), () => true), '', f);
    assert.equal(refusedFile(ROOT, at, ours), ''); replace(at, '{"target":"web"}'); assert.equal(refusedFile(ROOT, at, ours), ''); replace(at, '{"target":"web","n":2}'); assert.equal(JSON.parse(fs.readFileSync(at, 'utf8')).n, 2); assert.deepEqual(fs.readdirSync(dir), ['web.json']);
    for (const t of ['{"name":"mine"}', 'words', '']) { fs.writeFileSync(at, t); assert.notEqual(refusedFile(ROOT, at, ours), '', t); }
    fs.writeFileSync(real, '{"target":"web"}'); fs.rmSync(at); fs.symlinkSync(real, at); assert.match(refusedFile(ROOT, at, ours), /link/); replace(at, 'new'); assert.equal(fs.readFileSync(real, 'utf8'), '{"target":"web"}', 'a link is not followed'); assert(!fs.lstatSync(at).isSymbolicLink());
    fs.rmSync(at); fs.mkdirSync(at); assert.notEqual(refusedFile(ROOT, at, ours), '');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  const code = fs.readFileSync(path.join(ROOT, 'tools/build.mjs'), 'utf8'); assert.match(code, /refusedFile\(root, beside/); assert(!/writeFileSync/.test(code), 'the build writes it by replace');
});

test('the native licence file includes shipped code, banks and learned sounds', async ()=>{
  const {pluginCredits}=await import('../tools/credits.mjs');
  /** @type {{id:string,licenseText:string}[]} */
  const credits=pluginCredits(ROOT);
  const {mit,parts}=notices();
  const text=[mit,...parts.flat()].join('\n');
  for(const term of ['Frank Wen','VocalSet 1.2','CMU ARCTIC','TinySOL','MTG','ChoraleBricks','This voice is free for use','creativecommons.org/licenses/by/4.0/'])
    assert(text.includes(term),term);
  for(const id of ['fmt','psl','ara','fluent']) assert(credits.some(e=>e.id===id),id);
  assert(!credits.some(e=>e.id==='mts-esp'));
  for(const c of credits) assert(text.includes(c.licenseText),c.id);
});

test('a bundle is whole without its sounds and with them, and not with others', { skip: process.platform !== 'darwin' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stellate-seal-')), at = path.join(dir, 'T.vst3'), bank = path.join(at, BANK), kept = path.join(dir, 'kept'), sig = signer({ env: {} });
  try {
    for (const f of ['Contents/MacOS/T', BANK]) fs.mkdirSync(path.dirname(path.join(at, f)), { recursive: true });
    fs.copyFileSync('/usr/bin/true', path.join(at, 'Contents/MacOS/T')); fs.writeFileSync(bank, 'sounds'); fs.writeFileSync(kept, 'sounds'); fs.writeFileSync(path.join(at, 'Contents/Resources/Licenses.txt'), 'words');
    fs.writeFileSync(path.join(at, 'Contents/Info.plist'), '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleExecutable</key><string>T</string><key>CFBundleIdentifier</key><string>test.seal</string><key>CFBundlePackageType</key><string>BNDL</string></dict></plist>');
    sig.bundle(at); lighten(at, sig); assert(!fs.existsSync(bank));
    execFileSync('/bin/ln', [kept, bank]); sig.verify(at);
    fs.rmSync(bank); fs.writeFileSync(bank, 'others'); assert.throws(() => sig.verify(at), /sealed resource/);
    fs.rmSync(bank); fs.rmSync(path.join(at, 'Contents/Resources/Licenses.txt')); assert.throws(() => sig.verify(at), /sealed resource/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
