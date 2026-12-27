// WHAT IS SAID WHEN SOMETHING GOES WRONG (ui/faults.js, docs/FAULTS.md): a fault made on purpose in the page, in a room, in a
// promise, in a command, in a worker, in the audio worklet, by the engine and by a file that is not there. Each is told once, with
// its part and its place in ui/, from the source and from the built version (which is built here). In Chromium, and in WebKit
// where there is one.   node tests/browser/faults.mjs     ONLY=built or ONLY=source, BROWSER=webkit or chromium, SAY=1 prints them
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, webkit, root, serve } from './site.mjs';
import { held } from './room.mjs';
import { hash } from '../../tools/later.mjs';

const { ONLY = '', BROWSER = '', SAY = '', PICTURES = '', S88_ENGINE_DIR: ENGINE = '' } = process.env;
/** what is put into the program: [the file, the words it goes after, what goes there]. It adds no line, so a place is the file's own */
const MADE = [
  ['stoats-stage.js', 'function draw(now) {', ' if (root.breaks) { let data; data.len; }'],
  ['stoats.js', "'use strict';", ' root.S88Broken = { async promise() { let data; await 0; data.len; } };'],
  ['feedback.js', "'use strict';", ` root.S88Broken = {
    async promise() { let data; await 0; data.len; }, warn() { root.S88Faults.warn('a picture was left out', new Error('it is too large')); }, helper() { root.S88Faults.error('no picture'); },
    file() { document.head.append(Object.assign(document.createElement('script'), { src: 'gone.js' })); },
    worker() { new root.Worker('reference-meter-worker.js').postMessage({ breaks: true }); }, noWorker() { new root.Worker('gone-worker.js'); } };`.replace(/\n */g, ' ')],
  ['reference-meter-worker.js', 'self.onmessage = ({ data: { rate, port', ', breaks'],
  ['reference-meter-worker.js', 'port, breaks } }) => {', ' if (breaks) { let data; data.len; }'],
  ['worklet.js', 'process(inputs, outputs) {', ' if (globalThis.breaks) { globalThis.breaks = false; let data; data.len; }'],
  ['worklet.js', "if (d.type === 'call') {", " if (d.cmd === 'refuses') return void this.port.postMessage({ type: 'result', id: d.id, json: '{\"error\":\"no memory for 12 MB\"}' }); if (d.cmd === 'breaks') globalThis.breaks = true; if (d.cmd === 'full') this.m._s88_call = () => { throw new RangeError('Out of memory'); };"],
  ['os/app/feedback.js', "C.defs('ui', [", " one('test.breaks', 'BREAK', 'Break', (c, a) => { let data; data.len; }, { secret: 'str' }),"
    + " one('test.breaksLater', 'BREAK LATER', 'Break', async (c, a) => { let data; await 0; data.len; }), one('test.refuses', 'REFUSE', 'Refuse', () => { throw new Error('Not today'); }),"],
];
const source = f => fs.readFileSync(path.join(root, 'ui', f), 'utf8');
/** the line of a file that has these words */
const line = (file, words) => { const i = source(file).split('\n').findIndex(s => s.includes(words)); assert(i >= 0, file + ' has no ' + words); return i + 1; };

/** where these words end in a text, from a place on, or -1: in a joined file they are without their spaces, and with any quotes (tools/targets/slim.mjs) */
const endOf = (text, words, from) => {
  const re = new RegExp(words.match(/\w+|\S/g).map(w => /['"]/.test(w) ? '[\'"`]' : /\w/.test(w) ? w : '\\' + w).join('\\s*'), 'g'); re.lastIndex = from; return re.exec(text) ? re.lastIndex : -1; };

const PACK = /pack: ?(\{"file".*?\}\}),/;
/** the build's file of parts and the index's word of it, with the faults in them */
let laid = null;
const parts = () => {
  if (laid) return laid;
  const dir = String(made), pack = JSON.parse(PACK.exec(fs.readFileSync(path.join(dir, 'later-index.js'), 'utf8'))[1]), all = fs.readFileSync(path.join(dir, pack.file));
  let text = '';
  for (const [f, [from, long]] of Object.entries(pack.at)) {
    let js = all.toString('latin1', from, from + long);
    for (const [g, after, more] of MADE) if (g === f) { const i = endOf(js, after, 0); assert(i >= 0, f + ' has no ' + after); js = js.slice(0, i) + more + js.slice(i); }
    pack.at[f] = [text.length, js.length, hash(Buffer.from(js, 'latin1').toString('utf8'))]; text += js + '\n;\n';
  }
  pack.size = text.length; return laid = { text, pack };
};

/** a file on its way out, with the faults in it: the file itself, or a joined one that has it in it */
function broken(at, data) {
  const file = at.replace(/^[\\/]/, '');
  if (ENGINE && /^s88engine\.(js|wasm)$/.test(file)) return fs.readFileSync(path.join(root, ENGINE, file));
  if (!/\.js$/.test(file)) return data;
  let text = data.toString('utf8'), some = false;
  // (the scripts that wait are one text in the build, and the index says where in it each is: both as they are with the faults in them)
  if (/^parts-\w+\.js$/.test(file)) return Buffer.from(parts().text, 'latin1');
  if (/^(bundle-later-\d+|later-index)\.js$/.test(file)) return Buffer.from(text.replace(PACK, () => PACK.exec(text)[0].replace(/\{.*\}/, () => JSON.stringify(parts().pack)))
    // (and what each is by itself, for one that is asked for before they have come)
    .replace(/^(\{"file":["`]([^"`]+)["`].*?"hash":["`])\w+/gm, (all, to, f) => MADE.some(m => m[0] === f) ? to + hash(broken('/' + f, fs.readFileSync(path.join(String(made), f))).toString('utf8')) : all));
  for (const [f, after, more] of MADE) {
    const from = file === f ? 0 : text.indexOf(`/* ${f} */\n`), i = from < 0 ? -1 : endOf(text, after, from);
    if (i < 0) continue;
    text = text.slice(0, i) + more + text.slice(i); some = true;
  }
  return some ? Buffer.from(text) : data;
}

const wait = ms => new Promise(ok => setTimeout(ok, ms));
async function run(kind, name, site, built) {
  const browser = await kind.launch(name === 'chromium' ? { args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' }); // (the offline copy is the build's own, without the faults)
  // (a browser that is not a test's, so that its own notice of the same error is held back, as it is for a person)
  await ctx.addInitScript(() => Object.defineProperty(Object.getPrototypeOf(navigator), 'webdriver', { get: () => false }));
  const said = [], raw = [];
  const page = await ctx.newPage();
  page.on('console', m => { if (/^STELLATE/.test(m.text())) said.push(m.text()); });
  page.on('pageerror', e => raw.push(String(e.message)));
  /** the blocks that DO makes */
  const from = async (about, wants, doIt) => {
    const n = said.length; await doIt();
    for (let i = 0; i < 60 && !said.slice(n).some(s => wants.every(w => w instanceof RegExp ? w.test(s) : s.includes(w))); ++i) await wait(100);
    await wait(300);
    const got = said.slice(n);
    if (SAY) console.log(`--- ${name}, ${built ? 'built' : 'source'}: ${about}\n${got.join('\n\n')}\n`);
    for (const w of wants) assert(got.some(s => w instanceof RegExp ? w.test(s) : s.includes(w)), `${about}: nothing says ${w}\n${got.join('\n\n')}`);
    assert.equal(got.filter(s => !/^STELLATE  again/.test(s)).length, 1, `${about}: it is told once\n${got.join('\n\n')}`);
    return got[0];
  };
  const reading = /TypeError: .*(data\.len|reading 'len')/, foot = new RegExp(`while: .* before; not playing    address #\\S*    ${built ? 'build \\d+ [0-9a-f]{7,9}\\+?' : 'not built'}    ${name === 'webkit' ? 'Safari' : 'Chrome'} \\d+`);
  try {
    // ---- a room: its picture is drawn each frame, and each one is a fault
    await page.goto(site); await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });
    assert.deepEqual(said, [], 'nothing is said while nothing is wrong');
    await page.evaluate(() => S88C.exec('transport.metro'));
    const p = held(page, 'lab:stoats'); await p.enter('lab:stoats'); await p.waitForSelector('[data-ready]', { timeout: 30000 }); await wait(1500);
    assert.deepEqual(said, [], 'nor in the room');
    const at = line('stoats-stage.js', 'function draw(now) {');
    await from('a room that draws', ['STELLATE  fault in Stoats (room lab:stoats)', reading, `at draw, ui/stoats-stage.js:${at}:`, 'from ', /ui\/stoats\.js:\d+/, 'playing    address #lab:stoats/in    '], async () => { if (!await p.locator('.st-shelf').isVisible()) await p.click('[data-k=level]'); await p.locator('.st-shelf [data-k=find]').fill('four on the floor'); await p.locator('.st-shelf').getByText('Four on the floor', { exact: true }).first().click(); await wait(500); await p.evaluate(() => { window.breaks = true; S88C.exec('transport.play', {}); }); });
    await wait(5500);
    const again = said.filter(s => /^STELLATE  again/.test(s));
    assert(again.length >= 1 && again.length <= 2, 'the flood is counted: ' + again); assert.match(again[0], new RegExp(`again, \\d+ times: fault in Stoats \\(room lab:stoats\\)\\..*at draw, ui/stoats-stage\\.js:${at}:`));
    await p.evaluate(() => { window.breaks = false; S88C.exec('transport.stop'); });
    await from('a promise in a room', ['fault in Stoats (room lab:stoats)', reading, '(in a promise)', `at promise, ui/stoats.js:${line('stoats.js', "'use strict';")}:`], () => p.evaluate(() => { void S88Broken.promise(); }));
    await p.out(); await wait(5500);

    // ---- the page
    const fb = line('feedback.js', "'use strict';"), call = f => () => page.evaluate(k => { void S88Broken[k](); }, f);
    await from('a promise', ['fault in Feedback', reading, '(in a promise)', `at promise, ui/feedback.js:${fb}:`, foot], call('promise'));
    await from('our own warning', ['STELLATE  warning in Feedback', 'a picture was left out: it is too large', `at warn, ui/feedback.js:${fb}:`], call('warn'));
    await from('our own words', ['STELLATE  fault in Feedback', '\nno picture\n', `at helper, ui/feedback.js:${fb}:`], call('helper'));
    await from('a file', ['ui/gone.js did not load (404)', foot], call('file'));
    await from('a worker that is not there', ['(worker gone-worker.js)', 'did not load'], call('noWorker'));
    await from('a worker', ['(worker reference-meter-worker.js)', reading, `ui/reference-meter-worker.js:${line('reference-meter-worker.js', 'self.onmessage = ')}:`], call('worker'));

    // ---- commands: a slip of the program, one that is late, and a refusal in words
    const secret = 'My private title', cmd = line('os/app/feedback.js', "C.defs('ui', [");
    await page.evaluate(s => { S88C.exec('song.name', { value: s }); }, secret).catch(() => {});
    // (the page runs this file when it is first used: ui/later.js. The commands made for this test are in no index, so it is asked for by its name)
    await page.evaluate(() => { S88Later.need('os/app/feedback.js'); });
    const block = await from('a command', [reading, 'in the command test.breaks, given secret', `ui/os/app/feedback.js:${cmd}:`, 'while: '], () => page.evaluate(s => { try { S88C.exec('test.breaks', { secret: s }); } catch { /* as a button would */ } }, secret));
    assert(!block.includes(secret), 'nothing that it was given is told');
    await page.getByText('A fault stopped Break. Your song is unchanged.').first().waitFor({ timeout: 3000 });
    await from('a command that is late', [reading, 'in the command test.breaksLater'], () => page.evaluate(() => { void S88C.exec('test.breaksLater'); }));
    await from('a refusal in words', ['\nNot today\n', 'in the command test.refuses'], () => page.evaluate(() => { try { S88C.exec('test.refuses'); } catch (e) { S88Faults.error('', e); } }));

    // ---- the engine and its worklet
    await page.mouse.click(5, 5); await page.evaluate(() => window.S88Web.start?.()); await wait(500);
    await from('the engine refuses', ['the sound engine', 'the engine refused refuses: no memory for 12 MB'], () => page.evaluate(() => { void S88Web.call('refuses'); }));
    await from('the audio worklet', ['fault in the sound engine (audio worklet)', reading, `ui/worklet.js:${line('worklet.js', 'process(inputs, outputs) {')}:`], () => page.evaluate(() => { void S88Web.call('breaks'); }));
    await wait(4000);
    await from('the engine has no memory', ['fault in the sound engine (audio worklet)', 'Out of memory', 'the engine\'s full: ', `ui/worklet.js:${line('worklet.js', "if (d.type === 'call') {")}:`], () => page.evaluate(() => { void S88Web.call('full'); }));

    // ---- what is sent, by command and with a comment
    const text = await page.evaluate(async () => (await S88C.exec('faults.copy')).text);
    assert(text.split('STELLATE  ').length > 5 && !text.includes(secret) && !/https?:|127\.0\.0\.1|\/Users\//.test(text), text);
    assert.equal((await page.evaluate(() => S88C.exec('faults.list'))).n, 10);
    // (WebKit has its own words for the worker that is not there, which nothing holds back)
    assert.deepEqual(raw.filter(s => !/gone-worker|^TypeError: Load failed$/.test(s)), [], 'the browser says none of them a second time');
    await page.reload(); await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });
    assert.equal(await page.evaluate(() => S88Faults.list.length), 10, 'they are there after the page is loaded again');
    await page.evaluate(() => { S88C.exec('feedback.add', { text: 'it stopped' }); }); await wait(500);
    assert.match(await page.evaluate(() => S88App.feedback.notes().find(n => n.text === 'it stopped').faults), /STELLATE  fault in/);
  } finally { await browser.close(); }
  console.log(`ok ${name}, ${built ? 'built' : 'source'}`);
}

const sites = [];
if (ONLY !== 'built') sites.push([path.join(root, 'ui'), false]);
let made = null;
if (ONLY !== 'source') {
  made = fs.mkdtempSync(path.join(os.tmpdir(), 'faults-'));
  execFileSync('node', ['tools/build.mjs', 'web', '--out', made], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
  sites.push([made, true]);
}
try {
  for (const [dir, built] of sites) for (const [name, kind] of [['chromium', chromium], ['webkit', webkit]]) {
    if (BROWSER && BROWSER !== name) continue;
    if (!fs.existsSync(kind.executablePath())) { console.log('left out: there is no ' + name + ' here'); continue; }
    await run(kind, name, await serve(dir, broken) + '?demo=river', built);
  }
} finally { if (made) fs.rmSync(made, { recursive: true, force: true }); }
