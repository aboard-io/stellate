// The Mac app brings itself up to date (src/app/Update.mm), from releases that this test makes: the good one takes the app's
// place when it closes, and each of the others leaves it as it was. Nothing is asked of GitHub.
//   node tests/app-update.mjs [APP]      an app built with -DS88_APP_TEST=ON (docs/TARGETS.md), which is build/app/Stellate.app
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const built = path.resolve(process.argv[2] || 'build/app/Stellate.app'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 's88-update-'));
const go = (/** @type {string} */ c, /** @type {string[]} */ a) => execFileSync(c, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const info = (/** @type {string} */ app, /** @type {string} */ key) => go('plutil', ['-extract', key, 'raw', path.join(app, 'Contents/Info.plist')]);
const mine = info(built, 'CFBundleShortVersionString'), next = mine.replace(/\d+$/, n => String(+n + 1));

/** a zip of an app, and what GitHub would say of it
 * @param {string} name @param {{ whole?: boolean, version?: string, id?: string, spoil?: boolean }} [o] */
function pack(name, { whole = false, version = next, id = '', spoil = false } = {}) {
  const at = path.join(dir, name), app = path.join(at, 'Stellate.app'), plist = path.join(app, 'Contents/Info.plist');
  fs.mkdirSync(at);
  if (whole) go('cp', ['-cR', mother, app]);
  else { // (one that is refused is never opened, so it has no pages)
    fs.mkdirSync(path.join(app, 'Contents/MacOS'), { recursive: true });
    fs.copyFileSync(path.join(built, 'Contents/Info.plist'), plist);
    fs.copyFileSync(path.join(built, 'Contents/MacOS/Stellate'), path.join(app, 'Contents/MacOS/Stellate'));
  }
  go('plutil', ['-replace', 'CFBundleShortVersionString', '-string', version, plist]);
  if (id) go('plutil', ['-replace', 'CFBundleIdentifier', '-string', id, plist]);
  go('codesign', ['--force', '--sign', '-', app]);
  if (spoil) fs.writeFileSync(path.join(app, 'Contents/MacOS/more'), 'put in after it was signed');
  const zip = path.join(at, 'Stellate.zip');
  go('ditto', ['-c', '-k', '--keepParent', app, zip]);
  const bytes = fs.readFileSync(zip);
  return { name: 'Stellate.zip', size: bytes.length, digest: 'sha256:' + createHash('sha256').update(bytes).digest('hex'), browser_download_url: pathToFileURL(zip).href };
}
const release = (/** @type {string} */ tag, /** @type {object} */ asset, more = {}) => ({ tag_name: tag, draft: false, prerelease: false, assets: [asset], ...more });

/** a copy of the app in a folder of its own, with work, songs and choices of its own @param {string} name */
function put(name) {
  const at = path.join(dir, 'case ' + name), app = path.join(at, 'Apps/Stellate.app'), suite = `stellate-test-${process.pid}-${name}`;
  fs.mkdirSync(path.dirname(app), { recursive: true });
  go('cp', ['-cR', mother, app]);
  suites.push(suite);
  return { at, app, suite, version: () => info(app, 'CFBundleShortVersionString'),
    same(/** @type {string} */ why) { assert.equal(info(app, 'CFBundleShortVersionString'), mine, why); go('codesign', ['--verify', '--strict', app]); } };
}
/** Opens it with these releases, waits until UNTIL is so of S88Update, and has it close. What it said
 * @param {ReturnType<typeof put>} its @param {object} list @param {string} until @param {Record<string, string>} [more]
 * @returns {Promise<{ state: number, newer: string, trouble: string, version: string }>} */
async function run({ at, app, suite }, list, until, more = {}) {
  const probe = path.join(at, 'probe.js'), feed = path.join(at, 'releases.json');
  fs.rmSync(probe + '.out', { force: true });
  fs.writeFileSync(feed, JSON.stringify(list));
  fs.writeFileSync(probe, `const u = () => window.S88Update || {}; for (const end = Date.now() + 40000; Date.now() < end && !(${until});) await new Promise(ok => setTimeout(ok, 50)); return JSON.stringify(u());`);
  const child = spawn(path.join(app, 'Contents/MacOS/Stellate'), [], { stdio: 'ignore', env: { ...process.env, S88_PROBE: probe, S88_RELEASES: pathToFileURL(feed).href,
    S88_WORK_DIR: path.join(at, 'work'), S88_HOME: path.join(at, 'home'), S88_DEFAULTS: suite, ...more } });
  const late = setTimeout(() => child.kill(), 90000);
  assert.equal(await new Promise(ok => { child.on('close', (/** @type {number | null} */ code) => ok(code)); }), 0, 'it closes by itself');
  clearTimeout(late);
  for (const end = Date.now() + 40000; !fs.existsSync(probe + '.out') && Date.now() < end;) await new Promise(ok => setTimeout(ok, 100)); // (one that opens again says it then)
  return JSON.parse(fs.readFileSync(probe + '.out', 'utf8'));
}
const state = (/** @type {number} */ n) => `u().state === ${n}`, idle = state(0) + ' && performance.now() > 4000', READY = state(3), BY_HAND = state(4), FAILED = state(5);

/** @type {string[]} */
const suites = [];
const mother = path.join(dir, 'Stellate.app');
try {
  // (with one empty page: what the pages do in the app is tests/app.mjs's)
  go('rsync', ['-a', '--exclude', 'Contents/Resources/ui/*', built + '/', mother + '/']);
  fs.writeFileSync(path.join(mother, 'Contents/Resources/ui/index.html'), '<!DOCTYPE html><title>Stellate</title>');
  go('codesign', ['--force', '--sign', '-', mother]); // (as a release is)
  const good = pack('good', { whole: true }), tag = 'mac-v' + next;
  /** @type {[string, () => object, Record<string, string>?][]} */
  const refused = [
    ['another file than GitHub names', () => ({ ...good, digest: 'sha256:' + '0'.repeat(64) })],
    ['another app', () => pack('id', { id: 'com.example.other' })],
    ['another version than its tag', () => pack('version', { version: '9.9.9' })],
    ['changed after it was signed', () => pack('spoilt', { spoil: true })],
    ['no Developer ID', () => good, { S88_UPDATE_STRICT: '1' }],
  ];
  /** @param {[string, () => object, Record<string, string>?]} one @param {number} n @returns {[string, () => Promise<void>]} */
  const no = ([why, asset, more], n) => [why, async () => {
    const its = put('no' + n), said = await run(its, [release(tag, asset())], FAILED, more);
    assert.equal(said.state, 5, JSON.stringify(said));
    assert.ok(said.trouble);
    its.same(why);
  }];
  /** @type {[string, () => Promise<void>][]} */
  const cases = [
    ['what is no update', async () => {
      const its = put('none');
      const said = await run(its, [release('mac-v' + mine, good), release('mac-v0.0.9', good), release('v9.0.0', good), release('mac-v9.0.0', good, { prerelease: true }), release('mac-v9.0.1', good, { draft: true }),
        release('mac-v9.0.2', { ...good, name: 'Stellate.dmg' }), release('mac-v9.0.3', { ...good, digest: null }), release('mac-v9.0.4', { ...good, browser_download_url: 'https://example.com/Stellate.zip' })], idle);
      assert.deepEqual([said.state, said.newer], [0, '']);
      its.same('only a whole release above this one counts');
    }],
    ...refused.map(no),
    ['a folder that is not ours', async () => {
      const its = put('closed'), folder = path.dirname(its.app);
      go('chmod', ['555', folder]);
      try { const said = await run(its, [release(tag, good)], BY_HAND); assert.deepEqual([said.state, said.newer], [4, next]); } finally { go('chmod', ['755', folder]); }
      its.same('left as it was');
    }],
    ['the good one, when the app closes', async () => {
      const its = put('good'), said = await run(its, [release('mac-v' + mine, good), release(tag, good)], READY);
      assert.deepEqual([said.state, said.newer, its.version()], [3, next, next]);
      go('codesign', ['--verify', '--strict', its.app]);
      assert.deepEqual(fs.readdirSync(path.dirname(its.app)), ['Stellate.app'], 'nothing is left beside it');
      assert.ok(!fs.existsSync(path.join(its.at, 'work update')), 'nor the download');
      // and when a person says no, GitHub is not asked
      go('defaults', ['write', its.suite, 'updateAutomatic', '-bool', 'NO']);
      assert.deepEqual((await run(its, [release('mac-v9.0.0', good)], idle)).newer, '');
    }],
    ['the good one, with Restart Now', async () => {
      const its = put('again'), said = await run(its, [release(tag, good)], `u().version === '${next}' && ${idle}`, { S88_RESTART: '1' });
      assert.deepEqual([said.version, said.state], [next, 0], 'the new one is open');
    }],
  ];
  // (four at once: each is an app with an engine)
  /** @type {string[]} */
  const wrong = [];
  await Promise.all([0, 1, 2, 3].map(async () => { for (let c; (c = cases.shift());) { try { await c[1](); } catch (e) { wrong.push(c[0] + ': ' + (e instanceof Error ? e.message : e)); } } }));
  assert.deepEqual(wrong, []);
  console.log('The app puts a newer release in its own place, and nothing else');
} finally {
  for (const s of suites) { spawnSync('defaults', ['delete', s]); fs.rmSync(path.join(process.env.HOME || '', 'Library/Preferences', s + '.plist'), { force: true }); }
  if (!process.env.KEEP) fs.rmSync(dir, { recursive: true, force: true });
}
