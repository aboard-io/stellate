// Two identities on the real live service, with the host's bar CSS and only keyboard input. MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { startServer } from '../../tools/atlas/server.mjs';

const shots = process.env.SHOTS;
const errors = [];
const limit = setTimeout(() => {
  console.error('Atlas people browser test timed out');
  process.exit(1);
}, 75000);
limit.unref();
let server;
let browser;
let stage = 'port';
async function page(width, token) {
  const p = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width < 820 });
  p.setDefaultTimeout(6000);
  p.on('pageerror', err => errors.push(err.message));
  await p.goto(server.url + '/manifest.json');
  await p.setContent('<header class="ab" id="bar"></header><main id="map"></main>');
  for (const file of ['atlas-page', 'lib/atlas/people-view']) {
    await p.addStyleTag({ path: 'ui/' + file + '.css' });
  }
  for (const file of ['source-http', 'marks', 'people-view']) {
    await p.addScriptTag({ path: 'ui/lib/atlas/' + file + '.js' });
  }
  await p.evaluate(token => {
    window.place = 'f:sample.js';
    window.source = S88AtlasSourceHttp.create({ base: '/atlas', mode: 'server', token });
    window.people = S88AtlasPeople.create({
      source, me: token ? 'ada' : 'owner',
      goTo: id => { window.visited = id; },
      placeOf: () => ({ id: place, quote: 'const size = 1;', block: 0 }),
      nameOf: id => id === 'system' ? 'System' : 'sample.js',
      say: text => { window.said = text; }
    });
    document.querySelector('#bar').append(people.button);
    document.body.append(people.panel);
  }, token);
  return p;
}
async function focus(p, selector, text) {
  for (let n = 0; n < 30; n++) {
    const hit = await p.evaluate(([selector, text]) => {
      const a = document.activeElement;
      return a.matches(selector) && (!text || a.textContent === text);
    }, [selector, text]);
    if (hit) return;
    await p.keyboard.press('Tab');
  }
  assert.fail('Unreachable by Tab: ' + selector + ' ' + (text || ''));
}
async function press(p, text) {
  await focus(p, 'button', text);
  await p.keyboard.press('Enter');
}
async function shot(p, name) {
  if (!shots) return;
  fs.mkdirSync(shots, { recursive: true });
  await p.screenshot({ path: path.join(shots, 'people-' + name + '.png') });
}
async function check(p, ground, scale) {
  const result = await p.evaluate(([ground, scale]) => {
    for (const node of [people.panel, people.button]) {
      node.dataset.ground = ground;
      node.style.setProperty('--atlas-u', scale);
    }
    function light(color) {
      const rgb = color.match(/\d+/g).slice(0, 3).map(v => Number(v) / 255);
      const [r,g,b] = rgb.map(v => v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
      return .2126 * r + .7152 * g + .0722 * b;
    }
    function contrast(a, b) {
      return (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
    }
    const panel = people.panel;
    let words = 100;
    const nodes = document.querySelectorAll('.people-panel *, .people-button, .people-button b');
    for (const node of nodes) {
      if (!node.getClientRects().length) continue;
      let parent = node;
      while (getComputedStyle(parent).backgroundColor === 'rgba(0, 0, 0, 0)') parent = parent.parentNode;
      const bg = light(getComputedStyle(parent).backgroundColor);
      words = Math.min(words, contrast(light(getComputedStyle(node).color), bg));
    }
    const style = getComputedStyle(panel.querySelector('textarea'));
    return { words, edge: contrast(light(style.borderColor), light(getComputedStyle(panel).backgroundColor)),
      type: parseFloat(style.fontSize), width: panel.offsetWidth,
      overflow: panel.scrollWidth > panel.clientWidth };
  }, [ground, scale]);
  assert(result.words >= 7 && result.edge >= 3, JSON.stringify(result));
  assert.equal(result.type, 16 * scale);
  assert(!result.overflow);
  if (p.viewportSize().width === 390) assert.equal(result.width, 390);
  else assert(result.width < p.viewportSize().width);
}

async function run() {
  const nodes = new Map(['system', 'f:sample.js'].map(id => [id, { id, name: id, size: 1 }]));
  nodes.get('f:sample.js').hasContent = true;
  const index = { root: process.cwd(), nodes, rootId: 'system', likes: () => [], rev: '1',
    readContent: async () => ({ type: 'text', lines: ['const size = 2;'], total: 1 }) };
  server = await startServer({ index, watch: false, memory: true, port: 0 });
  stage = 'browser';
  const { chromium } = createRequire(import.meta.url)('playwright');
  browser = await chromium.launch({ timeout: 10000 });
  stage = 'test';
  const live = server.live;
  const { token } = live.createInvite('owner', { name: 'Ada', id: 'ada', role: 'guest' });
  const phone = await page(390, token);
  const desk = await page(1280, '');
  const key = k => phone.keyboard.press(k);
  await phone.waitForFunction(() => people.marks().some(m => m.kind === 'person'));
  assert.equal(live.stats().wsClients, 2);
  await focus(phone, '.people-button');
  await key('Enter');
  await focus(phone, 'textarea');
  const hostile = '<img src=x onerror=alert(1)> **keep as text**';
  const draft = hostile + '\nOne\nTwo\nThree\nFour';
  const field = phone.locator('textarea');
  const height = (await field.boundingBox()).height;
  await phone.keyboard.insertText(draft);
  assert((await field.boundingBox()).height > height);
  await key('Escape');
  await key('Enter');
  assert.equal(await field.inputValue(), draft);
  await focus(phone, 'textarea');
  await key('Meta+Enter');
  await desk.waitForFunction(() => people.button.querySelector('b').textContent === '1');
  await focus(desk, '.people-button');
  await desk.keyboard.press('Enter');
  await desk.getByText(hostile, { exact: false }).first().waitFor();
  assert.equal(await desk.locator('img').count(), 0);
  await shot(desk, 'desktop');
  await press(desk, 'Mark all read');
  await desk.waitForFunction(() => people.button.querySelector('b').textContent === '0');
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
  await focus(phone, 'textarea');
  await phone.keyboard.insertText('@owner Look at #f:sample.js');
  await key('Control+Enter');
  await desk.keyboard.press('Escape');
  await desk.keyboard.press('Enter');
  await desk.keyboard.press('ArrowRight');
  await desk.getByText('@owner Look at #f:sample.js').waitFor();
  await press(desk, 'sample.js');
  assert.equal(await desk.evaluate(() => window.visited), 'f:sample.js');
  live.recordDoing('owner', { id: 'f:sample.js', who: 'Ben', kind: 'agent', verb: 'edit', from: 0,
    what: 'Adjusting zoom' });
  await key('Escape');
  await key('Enter');
  await key('ArrowRight');
  await phone.getByText(/Ben is editing/).first().waitFor();
  await shot(phone, 'now');
  await press(phone, 'Follow');
  await phone.waitForFunction(() => window.visited === 'f:sample.js');
  await desk.evaluate(() => {
    window.place = 'system';
    people.panel.dispatchEvent(new Event('atlas-place'));
  });
  await phone.waitForFunction(() => window.visited === 'system');
  const id = live.notes()[0].id;
  const file = path.resolve('tools/atlas/notes.mjs');
  const args = { env: { ...process.env, ATLAS_URL: server.url, ATLAS_TOKEN: '', ATLAS_OFFLINE: '' },
    timeout: 8000 };
  const input = JSON.stringify({ id, action: 'reply', text: 'From model' });
  const response = await fetch(server.url + '/notes/answer', { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers: input }) });
  assert.equal(response.status, 200);
  const exported = await promisify(execFile)(process.execPath, [file, 'export', '--json'], args);
  const [note] = JSON.parse(exported.stdout).notes;
  assert.equal(note.thread.at(-1).text, 'From model');
  assert.equal(note.original, 'const size = 1;');
  assert.equal(note.current, 'const size = 2;');
  assert.deepEqual(errors, []);
  console.log('PASS two people, phone, desktop, keyboard, type, contrast, follow and server round trip');
}
try {
  await run();
} catch (err) {
  if (stage === 'port' && ['EPERM', 'EACCES'].includes(err.code) ||
      stage === 'browser' && /launch|denied|sandbox|EPERM|EACCES|not find module/i.test(err.message)) {
    console.log('SKIPPED ' + stage + ': ' + err.message.split('\n')[0]);
  } else throw err;
} finally {
  await browser?.close();
  await server?.close();
  clearTimeout(limit);
}
