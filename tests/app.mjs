// The Mac app itself, opened twice: the page comes up in it, its engine plays, and the work is there the second time.
//   node tests/app.mjs [APP]      an app built with -DS88_APP_TEST=ON (docs/TARGETS.md), which is build/app/Stellate.app
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const app = path.resolve(process.argv[2] || 'build/app/Stellate.app'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 's88-app-')), suite = 'stellate-test-' + process.pid;
// (the output this Mac uses now, so that the test is heard nowhere else)
/** @type {{ SPAudioDataType: { _items: { _name: string, coreaudio_default_audio_output_device?: string }[] }[] }} */
const sounds = JSON.parse(spawnSync('system_profiler', ['SPAudioDataType', '-json'], { encoding: 'utf8' }).stdout);
const speaker = sounds.SPAudioDataType.flatMap(x => x._items).find(x => x.coreaudio_default_audio_output_device)?._name;
/** Opens the app, runs SCRIPT in its page, and closes it. What the script returned @param {string} name @param {string} script */
function open(name, script) {
  const at = path.join(dir, name + '.js');
  fs.writeFileSync(at, `const errors = []; addEventListener('error', e => errors.push(e.message)); addEventListener('unhandledrejection', e => errors.push(String(e.reason && e.reason.stack || e.reason)));
const wait = async (what, fn) => { for (const end = Date.now() + 15000; Date.now() < end;) { try { const r = await fn(); if (r) return r; } catch { /* not yet */ } await new Promise(ok => setTimeout(ok, 50)); } throw new Error('Waited for ' + what); };
await wait('the page', () => window.S88Surface && S88Surface.whole);
const out = {}; try { ${script} } catch (e) { out.failed = String(e); } out.errors = errors; return JSON.stringify(out);`);
  const r = spawnSync(path.join(app, 'Contents/MacOS/Stellate'), [], { encoding: 'utf8', timeout: 60000,
    env: { ...process.env, S88_PROBE: at, S88_WORK_DIR: path.join(dir, 'work'), S88_HOME: path.join(dir, 'home'), S88_EXPORT_DIR: path.join(dir, 'out'), S88_DEFAULTS: suite } });
  const said = fs.existsSync(at + '.out') ? fs.readFileSync(at + '.out', 'utf8') : '';
  assert.ok(said.startsWith('{'), `the app said nothing: ${said || r.error || r.status} ${r.stderr}`);
  const out = JSON.parse(said);
  assert.equal(out.failed, undefined, out.failed);
  assert.deepEqual(out.errors, []);
  assert.equal(r.status, 0, 'it closes by itself');
  return out;
}
try {
  const one = open('one', `
    out.plugin = S88.plugin; out.web = !!window.S88Web;
    await S88C.exec('transport.play', { on: true });
    await wait('playing', () => S88.transport.playing);
    const at = S88.transport.posSteps; await wait('the steps to move', () => S88.transport.posSteps > at + 4);
    // the sound device, which this page and the app's Settings both choose: the one that plays, by its name, and another block
    const io = await S88.io.devices(); out.had = io.config;
    const own = io.outputs.find(d => d.name === ${JSON.stringify(speaker)}), r = await S88.io.configure({ output: own.id }); out.named = r.ok && r.config.output === own.id;
    const there = S88.transport.posSteps; await wait('the steps to move again', () => S88.transport.posSteps > there + 4);
    const size = io.bufferSizes.find(b => b !== io.config.bufferSize); out.size = [size, (await S88.io.configure({ bufferSize: size })).config.bufferSize];
    out.back = (await S88.io.configure({ output: '' })).config;
    await S88C.exec('transport.stop');
    await S88C.exec('song.bpm', { value: 101 });
    out.bpm = S88.song.bpm;
    out.saved = await S88.files.saveSong('ONE', btoa('a song'));
    out.songs = (await S88.files.listSongs()).map(s => s.name);
    out.where = await S88.files.exportFile('x.txt', btoa('hello'), 'text/plain');`);
  assert.equal(one.plugin, true);
  assert.equal(one.web, false, 'the browser\u2019s engine is not used');
  assert.equal(one.named, true, 'an output that was chosen');
  assert.equal(one.size[1], one.size[0], 'a block that was chosen');
  assert.deepEqual([one.back.output, one.back.bufferSize], ['', one.size[0]], 'the system\u2019s again, with that block');
  assert.equal(one.bpm, 101);
  assert.deepEqual(one.songs, ['ONE']);
  assert.equal(fs.readFileSync(one.where, 'utf8'), 'hello');
  const two = open('two', `out.bpm = await wait('the song', () => S88.song.bpm === 101 && 101);`);
  assert.equal(two.bpm, 101, 'the work is there the next time');
  console.log('The app opens, plays, keeps files and has its work again' + (process.env.KEEP ? ': ' + dir : ''));
} finally { spawnSync('defaults', ['delete', suite]); fs.rmSync(path.join(process.env.HOME || '', 'Library/Preferences', suite + '.plist'), { force: true }); if (!process.env.KEEP) fs.rmSync(dir, { recursive: true, force: true }); }
