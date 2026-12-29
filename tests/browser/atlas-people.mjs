// Two identities on the real live service, with the host's bar CSS and only keyboard input. MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { BRIDGE, plain } from '../../tools/atlas/plain.mjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { startServer } from '../../tools/atlas/server.mjs';

const shots = process.env['SHOTS'];
/** @typedef {import('./site.mjs').Page} Page */
/** (one made by hand has only what this service asks for) @typedef {import('../../tools/atlas/index.mjs').Index} Index */
/** @type {string[]} */ const errors = [];
const limit = setTimeout(() => {
  console.error('Atlas people browser test timed out');
  process.exit(1);
}, 75000);
limit.unref();
/** @type {Awaited<ReturnType<typeof startServer>> | undefined} */ let server;
/** @type {import('./site.mjs').Browser | undefined} */ let browser;
let stage = 'port';
async function page(/** @type {number} */ width, /** @type {string} */ token) {
  assert(browser && server);
  const p = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width < 820 });
  p.setDefaultTimeout(6000);
  p.on('pageerror', err => errors.push(err.message));
  await p.goto(server.url + '/manifest.json');
  await p.setContent('<header class="ab" id="bar"></header><main id="map"></main>');
  for (const file of ['vendor/tlo/text', 'lib/atlas/look', 'atlas-page', 'lib/atlas/people-view', 'lib/atlas/rich']) {
    await p.addStyleTag({ path: 'ui/' + file + '.css' });
  }
  for (const file of ['doc', 'text']) await p.addScriptTag({ path: 'ui/vendor/tlo/' + file + '.js' });
  await p.addScriptTag({ content: plain(BRIDGE) });
  await p.evaluate(token => {
    window.beats = new Set();
    const begin = window.setInterval, end = window.clearInterval;
    window.setInterval = (/** @type {TimerHandler} */ f, /** @type {number} */ ms, /** @type {unknown[]} */ ...a) => { const n = begin(f, ms, ...a); if (ms === 30000) beats.add(n); return n; };
    window.clearInterval = n => { beats.delete(Number(n)); end(n); };
    window.place = 'f:sample.js';
    const source = window.source = S88AtlasSourceHttp.create({ base: '/atlas', mode: 'server', token });
    window.people = S88AtlasPeople.create({
      source, me: token ? 'ada' : 'owner', parts: { talk: null },
      goTo: id => { window.visited = id; },
      placeOf: () => ({ id: place, quote: 'const size = 1;', block: 0 }),
      nameOf: id => id === 'system' ? 'System' : 'sample.js',
      say: text => { window.said = text; }
    });
    document.querySelector('#bar')?.append(people.button);
    document.body.append(people.panel);
  }, token);
  return p;
}
async function focus(/** @type {Page} */ p, /** @type {string} */ selector, text = '') {
  for (let n = 0; n < 30; n++) {
    const hit = await p.evaluate(({ selector, text }) => {
      const a = document.activeElement;
      return a?.matches(selector) && (!text || a.textContent === text);
    }, { selector, text });
    if (hit) return;
    await p.keyboard.press('Tab');
  }
  assert.fail('Unreachable by Tab: ' + selector + ' ' + text);
}
async function press(/** @type {Page} */ p, /** @type {string} */ text) {
  await focus(p, 'button', text);
  await p.keyboard.press('Enter');
}
async function shot(/** @type {Page} */ p, /** @type {string} */ name) {
  if (!shots) return;
  fs.mkdirSync(shots, { recursive: true });
  await p.screenshot({ path: path.join(shots, 'people-' + name + '.png') });
}
async function check(/** @type {Page} */ p, /** @type {string} */ ground, /** @type {number} */ scale) {
  const result = await p.evaluate(({ ground, scale }) => {
    for (const node of [people.panel, people.button]) {
      node.dataset['ground'] = ground;
      node.style.setProperty('--atlas-u', String(scale));
    }
    function light(/** @type {string} */ color) {
      const rgb = (color.match(/\d+/g) || []).slice(0, 3).map(v => Number(v) / 255);
      const [r = 0, g = 0, b = 0] = rgb.map(v => v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
      return .2126 * r + .7152 * g + .0722 * b;
    }
    function contrast(/** @type {number} */ a, /** @type {number} */ b) {
      return (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
    }
    const panel = people.panel;
    let words = 100;
    const nodes = document.querySelectorAll('.people-panel *, .people-button, .people-button b');
    for (const node of nodes) {
      if (!node.getClientRects().length) continue;
      /** @type {Element | null} */ let parent = node;
      while (parent && getComputedStyle(parent).backgroundColor === 'rgba(0, 0, 0, 0)') parent = parent.parentElement;
      if (!parent) continue;
      const bg = light(getComputedStyle(parent).backgroundColor);
      words = Math.min(words, contrast(light(getComputedStyle(node).color), bg));
    }
    const tx = panel.querySelector('.tx'), editor = panel.querySelector('to-text');
    if (!tx || !editor) throw new Error('missing panel elements');
    const style = getComputedStyle(tx);
    return { words, edge: contrast(light(getComputedStyle(editor).borderColor), light(getComputedStyle(panel).backgroundColor)),
      type: parseFloat(style.fontSize), width: panel.offsetWidth,
      overflow: panel.scrollWidth > panel.clientWidth };
  }, { ground, scale });
  assert(result.words >= 7 && result.edge >= 3, JSON.stringify(result));
  assert.equal(result.type, 16 * scale);
  assert(!result.overflow);
  const wide = p.viewportSize()?.width;
  assert(wide);
  if (wide === 390) assert.equal(result.width, 390);
  else assert(result.width < wide);
}

async function run() {
  const nodes = new Map(['system', 'f:sample.js'].map(id => [id, { id, name: id, size: 1, ...(id === 'f:sample.js' ? { hasContent: true } : {}) }]));
  const index = { root: process.cwd(), nodes, rootId: 'system', likes: () => [], rev: '1',
    readContent: async () => ({ type: 'text', lines: ['const size = 2;'], total: 1 }) };
  server = await startServer({ index, watch: false, memory: true, port: 0 });
  stage = 'browser';
  /** @type {{ chromium: typeof import('./site.mjs').chromium }} */
  const pw = createRequire(import.meta.url)('playwright');
  const { chromium } = pw;
  browser = await chromium.launch({ timeout: 10000 });
  stage = 'test';
  const live = server.live;
  const made = live.createInvite('owner', { name: 'Ada', id: 'ada', role: 'guest' });
  assert('token' in made);
  const { token } = made;
  const phone = await page(390, token);
  const desk = await page(1280, '');
  const key = (/** @type {string} */ k) => phone.keyboard.press(k);
  await phone.waitForFunction(() => people.marks().some(m => m.kind === 'person'));
  assert.equal(live.stats().wsClients, 2);
  await focus(phone, '.people-button');
  await key('Enter');
  const words = '[contenteditable=true]';
  await phone.locator(words).waitFor();
  await focus(phone, words);
  const hostile = '<img src=x onerror=alert(1)> [here](javascript:alert(1)) ';
  const field = phone.locator(words);
  const boxOf = async (/** @type {import('playwright-core').Locator} */ l) => { const at = await l.boundingBox(); assert(at); return at; };
  const height = (await boxOf(field)).height;
  await phone.keyboard.insertText(hostile);
  // bold from its button, with the keyboard still where it was, then off again
  const tool = (/** @type {string} */ name) => phone.locator('.rt-bar').getByRole('button', { name, exact: true });
  await tool('Bold').click();
  assert.equal(await tool('Bold').getAttribute('aria-pressed'), 'true');
  await phone.keyboard.type('Louder');
  await tool('Bold').click();
  await phone.keyboard.type(' then');
  await key('Enter');
  await tool('List').click();
  assert.equal(await tool('List').getAttribute('aria-pressed'), 'true');
  for (const word of ['One', 'Two', 'Three']) { await phone.keyboard.type(word); await key('Enter'); }
  await phone.keyboard.type('Four');
  assert.equal(await field.locator('li').count(), 4);
  assert.equal(await field.locator('strong, b').innerText(), 'Louder');
  assert((await boxOf(field)).height > height);
  await tool('Undo').click();
  assert(!(await field.innerText()).includes('Four'));
  await key('Meta+Shift+z');
  assert((await field.innerText()).includes('Four'));
  for (const b of await phone.locator('.rt-b').all()) {
    const at = await boxOf(b);
    assert(at.width >= 44 && at.height >= 44, 'a button big enough for a finger');
  }
  assert((await boxOf(phone.locator('.pp-send'))).y < (await boxOf(field)).y, 'Send is above the words, clear of a phone\'s keyboard');
  await shot(phone, 'writing');
  const typed = await field.innerText();
  await key('Escape');
  await key('Enter');
  assert.equal(await field.innerText(), typed, 'what was being written is still there');
  await focus(phone, words);
  await key('Meta+Enter');
  await desk.waitForFunction(() => people.button.querySelector('b')?.textContent === '1');
  await focus(desk, '.people-button');
  await desk.keyboard.press('Enter');
  const seen = desk.locator('.pp-words').first();
  await seen.waitFor();
  assert((await seen.innerText()).includes('<img src=x onerror=alert(1)>'), 'shown, not run');
  assert.equal(await seen.locator('strong, b').innerText(), 'Louder');
  assert.equal(await seen.locator('li').count(), 4);
  assert((await seen.innerText()).includes('[here](javascript:alert(1))'), 'an address that is not followed is shown as typed');
  assert.equal(await desk.locator('a[href^="javascript" i]').count(), 0);
  assert.equal(await desk.locator('img').count(), 0);
  await shot(desk, 'desktop');
  await press(desk, 'Mark all read');
  await desk.waitForFunction(() => people.button.querySelector('b')?.hidden);
  await press(desk, 'Reply');
  await desk.keyboard.insertText('Ready for review');
  await desk.keyboard.press('Control+Enter');
  await phone.getByText('Ready for review').waitFor();
  await press(phone, 'Resolve');
  await desk.getByText('Reopen').waitFor();
  await press(desk, 'Reopen');
  await phone.getByText('Resolve', { exact: true }).waitFor();
  await key('Escape');
  await key('Enter');
  await shot(phone, 'phone');
  for (const ground of ['paper', 'white', 'black']) {
    await check(phone, ground, 2.5);
    await check(desk, ground, 2.5);
    await shot(phone, ground);
  }
  await key('ArrowRight');
  await focus(phone, words);
  await phone.keyboard.insertText('@owner Look at #f:sample.js and #f:my_long_file.js');
  await key('Control+Enter');
  await desk.keyboard.press('Escape');
  await desk.keyboard.press('Enter');
  await desk.keyboard.press('ArrowRight');
  await desk.getByText('@owner Look at #f:sample.js and #f:my_long_file.js').waitFor();
  await press(desk, 'sample.js');
  assert.equal(await desk.evaluate(() => window.visited), 'f:sample.js');
  live.recordDoing('owner', { id: 'f:sample.js', who: 'Ben', kind: 'agent', verb: 'edit', from: 0,
    what: 'Adjusting zoom' });
  await key('Escape');
  await key('Enter');
  await key('ArrowRight');
  await phone.locator('.pp-work', { hasText: 'Ben' }).filter({ hasText: 'sample.js' }).waitFor();
  await shot(phone, 'now');
  await press(phone, 'Follow');
  await phone.waitForFunction(() => window.visited === 'f:sample.js');
  await desk.evaluate(() => {
    window.place = 'system';
    people.panel.dispatchEvent(new Event('atlas-place'));
  });
  await phone.waitForFunction(() => window.visited === 'system');
  const id = live.notes()[0]?.id;
  const file = path.resolve('tools/atlas/notes.mjs');
  const args = { env: { ...process.env, ATLAS_URL: server.url, ATLAS_TOKEN: '', ATLAS_OFFLINE: '' },
    timeout: 8000 };
  const input = JSON.stringify({ id, action: 'reply', text: 'From model' });
  const response = await fetch(server.url + '/notes/answer', { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers: input }) });
  assert.equal(response.status, 200);
  const exported = await promisify(execFile)(process.execPath, [file, 'export', '--json'], args);
  /** @type {{ notes: { thread: { text: string }[], original: string, current: string }[] }} */
  const exportedJson = JSON.parse(String(exported.stdout));
  const [note] = exportedJson.notes;
  assert.equal(note?.thread.at(-1)?.text, 'From model');
  assert.equal(note?.original, 'const size = 1;');
  assert.equal(note?.current, 'const size = 2;');
  // the same from the page: a line that is wrong adds nothing and is named; right ones go in, fence and all
  if (!await desk.locator('.people-panel').isVisible()) await desk.locator('.people-button').click();
  await desk.locator('.pp-tabs button', { hasText: 'Notes' }).click();
  await desk.getByRole('button', { name: 'Paste answers' }).click();
  const box = desk.getByLabel('Answers from a model');
  const good = JSON.stringify({ id, action: 'reply', text: 'Pasted from a model' });
  await box.fill(good + '\n{"id":"nobody","action":"resolve"}');
  await desk.getByRole('button', { name: 'Add answers' }).click();
  await desk.locator('.people-panel', { hasText: 'Nothing was added. Line 2: Unknown note' }).waitFor();
  assert.equal(live.notes().some(n => n.text === 'Pasted from a model'), false);
  await shot(desk, 'answers');
  await box.fill('```json\n' + good + '\n```');
  await desk.getByRole('button', { name: 'Add answers' }).click();
  await desk.locator('.people-panel', { hasText: 'Added 1 answer.' }).waitFor();
  await desk.locator('.pp-list', { hasText: 'Pasted from a model' }).waitFor();
  assert.equal(await box.isVisible(), false);
  // nothing runs each half minute while the page is not seen, nor after it has gone
  const beating = await desk.evaluate(() => {
    const out = [beats.size], turn = (/** @type {boolean} */ hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      document.dispatchEvent(new Event('visibilitychange'));
      out.push(beats.size);
    };
    turn(true); turn(false); turn(false); turn(true);
    dispatchEvent(new Event('pagehide'));
    turn(false);
    return out;
  });
  assert.deepEqual(beating, [1, 0, 1, 1, 0, 0]);
  assert.deepEqual(errors, []);
  console.log('PASS two people, phone, desktop, keyboard, type, contrast, follow and server round trip');
}
try {
  await run();
} catch (e) {
  const code = e && typeof e === 'object' && 'code' in e && typeof e.code === 'string' ? e.code : '';
  const message = e instanceof Error ? e.message : String(e);
  if (stage === 'port' && ['EPERM', 'EACCES'].includes(code) ||
      stage === 'browser' && /launch|denied|sandbox|EPERM|EACCES|not find module/i.test(message)) {
    console.log('SKIPPED ' + stage + ': ' + message.split('\n')[0]);
  } else throw e;
} finally {
  await browser?.close();
  await server?.close();
  clearTimeout(limit);
}
