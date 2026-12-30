// Open source credits manifest, generator, and checker (credits.json, tools/credits.mjs).
//   node --test tests/credits.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, checkCredits, loadCredits, pluginCredits } from '../tools/credits.mjs';

/**
 * Create a lightweight temporary mirror of ROOT where tests can safely plant folders,
 * edit generated pages, or remove license texts without touching the checkout.
 */
function makeSandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 's88-credits-test-'));
  /** @param {string} srcDir @param {string} dstDir @param {Set<string>} [skip] */
  const linkChildren = (srcDir, dstDir, skip = new Set()) => {
    fs.mkdirSync(dstDir, { recursive: true });
    for (const ent of fs.readdirSync(srcDir)) {
      if (skip.has(ent) || ent === '.git' || ent === 'node_modules' || ent === 'build') continue;
      fs.symlinkSync(path.join(srcDir, ent), path.join(dstDir, ent));
    }
  };
  linkChildren(ROOT, dir, new Set(['credits.json', 'package.json', 'package-lock.json', 'CMakeLists.txt', 'third_party', 'ui', 'docs', 'tools']));
  for (const f of ['credits.json', 'package.json', 'package-lock.json', 'CMakeLists.txt']) {
    fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  }
  linkChildren(path.join(ROOT, 'third_party'), path.join(dir, 'third_party'));
  linkChildren(path.join(ROOT, 'ui'), path.join(dir, 'ui'), new Set(['docs', 'vendor', 'licenses.txt', 'CREDITS.txt']));
  fs.copyFileSync(path.join(ROOT, 'ui/CREDITS.txt'), path.join(dir, 'ui/CREDITS.txt'));
  fs.copyFileSync(path.join(ROOT, 'ui/licenses.txt'), path.join(dir, 'ui/licenses.txt'));
  linkChildren(path.join(ROOT, 'ui/docs'), path.join(dir, 'ui/docs'), new Set(['credits.md']));
  fs.copyFileSync(path.join(ROOT, 'ui/docs/credits.md'), path.join(dir, 'ui/docs/credits.md'));
  linkChildren(path.join(ROOT, 'ui/vendor'), path.join(dir, 'ui/vendor'));
  linkChildren(path.join(ROOT, 'docs'), path.join(dir, 'docs'), new Set(['handbook']));
  linkChildren(path.join(ROOT, 'docs/handbook'), path.join(dir, 'docs/handbook'), new Set(['credits.md']));
  fs.copyFileSync(path.join(ROOT, 'docs/handbook/credits.md'), path.join(dir, 'docs/handbook/credits.md'));
  linkChildren(path.join(ROOT, 'tools'), path.join(dir, 'tools'));
  return dir;
}

test('credits check passes on the repository', () => {
  const res = checkCredits(ROOT);
  assert.deepEqual(res.errors, []);
  assert.equal(res.ok, true);
  assert.ok(loadCredits(ROOT).length >= 50);
});

test('wind recording notices follow the source register in all three editions', () => {
  /** @type {{ id: string; page: string; license: string }[]} */
  const sources = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/sources/sources.json'), 'utf8'));
  /** @type {{ id: string; recording?: boolean; home: string; license: string; author: string; does: string }[]} */
  const entries = loadCredits(ROOT).filter((/** @type {{ recording?: boolean }} */ e) => e.recording);
  const notices = fs.readFileSync(path.join(ROOT, 'ui/CREDITS.txt'), 'utf8');
  assert.ok(!notices.includes('End of wind measurements'));
  const section = (notices.split('23. Wind measurements')[1] ?? '').split('24. The scores')[0] ?? '';
  const chapters = ['docs/handbook/credits.md', 'ui/docs/credits.md'].map(file =>
    (fs.readFileSync(path.join(ROOT, file), 'utf8').split('## Wind measurements')[1] ?? '').split('\n## ')[0] ?? '');
  for (const entry of entries) {
    const source = sources.find(s => s.id === entry.id.slice('wind-'.length));
    assert.ok(source);
    assert.equal(entry.home, source.page);
    assert.equal(entry.license, source.license);
    for (const edition of [section, ...chapters]) {
      for (const field of [entry.home, entry.author, entry.does]) assert.ok(edition.includes(field), field);
    }
  }
  for (const edition of [section, ...chapters]) {
    assert.ok(edition.includes('University of Iowa'));
    assert.equal(edition.split('https://creativecommons.org/licenses/by/4.0/').length - 1,
      entries.filter(e => e.license === 'CC BY 4.0').length);
  }
});

test('pluginCredits exports the plug-ins list with verbatim license texts', () => {
  const list = pluginCredits(ROOT);
  assert.ok(list.length >= 10);
  const ids = new Set(list.map(e => e.id));
  assert.ok(!ids.has('juce'));
  for (const [id, license] of Object.entries({
    clap: 'MIT', 'clap-wrapper': 'MIT', vst3sdk: 'MIT', AudioUnitSDK: 'Apache-2.0',
  })) assert.equal(list.find(e => e.id === id)?.license, license, id);
  assert.ok(ids.has('musl'));
  assert.ok(ids.has('pocketfft'));
  assert.ok(ids.has('yyjson'));
  assert.ok(ids.has('surge-tunings'));
  for (const item of list) {
    assert.ok(item.licenseText.length > 100, `${item.id} has verbatim license text`);
  }
});

test('planting an unlisted folder in third_party/ or ui/vendor/ makes --check fail', () => {
  const dir = makeSandbox();
  try {
    fs.mkdirSync(path.join(dir, 'third_party/mystery-lib'));
    let res = checkCredits(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('third_party/mystery-lib')), res.errors.join('\n'));

    fs.rmSync(path.join(dir, 'third_party/mystery-lib'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'ui/vendor/mystery-web'));
    res = checkCredits(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('ui/vendor/mystery-web')), res.errors.join('\n'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a stale manual chapter, licenses.txt, or handbook block makes --check fail', () => {
  const dir = makeSandbox();
  try {
    const manual = path.join(dir, 'ui/docs/credits.md');
    const origManual = fs.readFileSync(manual, 'utf8');
    fs.writeFileSync(manual, origManual + '\nStale line.\n');
    let res = checkCredits(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('ui/docs/credits.md')), res.errors.join('\n'));
    fs.writeFileSync(manual, origManual);

    const lic = path.join(dir, 'ui/licenses.txt');
    const origLic = fs.readFileSync(lic, 'utf8');
    fs.writeFileSync(lic, origLic + '\nStale notice.\n');
    res = checkCredits(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('ui/licenses.txt')), res.errors.join('\n'));
    fs.writeFileSync(lic, origLic);

    const sounds = path.join(dir, 'ui/CREDITS.txt');
    const notices = fs.readFileSync(sounds, 'utf8');
    fs.writeFileSync(sounds, notices.replace('ChoraleBricks', 'Missing attribution'));
    assert.ok(checkCredits(dir).errors.some(e => e.includes('ui/CREDITS.txt')));
    fs.writeFileSync(sounds, notices);

    const handbook = path.join(dir, 'docs/handbook/credits.md');
    fs.writeFileSync(handbook, fs.readFileSync(handbook, 'utf8').replace('PocketFFT', 'StaleFFT'));
    res = checkCredits(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('docs/handbook/credits.md')), res.errors.join('\n'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a missing license text for a shipped entry makes --check fail', () => {
  const dir = makeSandbox();
  try {
    // 1. Missing license file on disk
    fs.rmSync(path.join(dir, 'third_party/yyjson'));
    fs.mkdirSync(path.join(dir, 'third_party/yyjson'));
    let res = checkCredits(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('third_party/yyjson/LICENSE')), res.errors.join('\n'));

    // 2. Shipped entry with empty text field in credits.json
    const jsonPath = path.join(dir, 'credits.json');
    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    data.entries.find((/** @type {{id:string}} */ e) => e.id === 'pocketfft').text = '';
    fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2));
    res = checkCredits(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('pocketfft') && e.includes('no verbatim license text')), res.errors.join('\n'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('unlisted npm dep, disallowed transitive license, CMake FetchContent, or Python import fails --check', () => {
  const dir = makeSandbox();
  try {
    // Unlisted direct dependency
    const pkgPath = path.join(dir, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    pkg.devDependencies['unlisted-pkg'] = '^1.0.0';
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));
    let res = checkCredits(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('unlisted-pkg')), res.errors.join('\n'));
    delete pkg.devDependencies['unlisted-pkg'];
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));

    // Disallowed transitive license
    const lockPath = path.join(dir, 'package-lock.json');
    const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    lock.packages['node_modules/bad-license-pkg'] = { version: '1.0.0', license: 'GPL-3.0-only' };
    fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2));
    res = checkCredits(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('bad-license-pkg')), res.errors.join('\n'));
    delete lock.packages['node_modules/bad-license-pkg'];
    fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2));

    // Unlisted FetchContent
    const cmakePath = path.join(dir, 'CMakeLists.txt');
    const origCmake = fs.readFileSync(cmakePath, 'utf8');
    fs.writeFileSync(cmakePath, origCmake + '\nFetchContent_Declare(unlisted_dep GIT_REPOSITORY https://example.com/x.git)\n');
    res = checkCredits(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('unlisted_dep')), res.errors.join('\n'));
    fs.writeFileSync(cmakePath, origCmake);

    // Unlisted Python import
    const pyFile = path.join(dir, 'tools/_test_unlisted_import.py');
    fs.writeFileSync(pyFile, 'import some_unlisted_py_pkg\n');
    res = checkCredits(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some(e => e.includes('some_unlisted_py_pkg')), res.errors.join('\n'));
    fs.rmSync(pyFile);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
