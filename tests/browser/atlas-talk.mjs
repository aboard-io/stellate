// Voices and screens between people in one map (ui/lib/atlas/talk.js), on the page as it is, over the real server:
// the microphone is asked for by a press alone, its sound arrives and stops when muted, a screen arrives, one who
// comes late has both, and whoever leaves leaves nothing on. Chromium with a microphone and a screen it makes up.
// SHOTS=folder keeps pictures. BROWSER=chromium or webkit runs one alone.
// MIT
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { createAtlas } from '../../tools/atlas/server.mjs';
import { buildIndex } from '../../tools/atlas/index.mjs';
import { chromium, root, webkit } from './site.mjs';
/** @typedef {import('./site.mjs').Page} Page */
/** @typedef {[width: number, height: number]} Size */

const shots = process.env['SHOTS'] || '';
if (shots) mkdirSync(shots, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), 'atlas-talk-'));
mkdirSync(join(dir, 'src'));
mkdirSync(join(dir, 'docs'));
for (const name of ['wave', 'reverb', 'delay', 'mixer', 'score']) {
  writeFileSync(join(dir, `src/${name}.js`), `export const ${name} = 1;\n`.repeat(60));
}
writeFileSync(join(dir, 'docs/README.md'), '# A small place\n\nTwo people work on it.\n');

/** @type {Readonly<Record<string, string>>} */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const inst = createAtlas({ index: buildIndex(dir), watch: false, watchWorktrees: false, persist: false });
const server = createServer((q, r) => {
  const { pathname } = new URL(q.url || '/', 'http://x');
  if (pathname.startsWith('/atlas/')) {
    inst.atlas(q, r);
    return;
  }
  const f = join(root, 'ui', normalize(pathname));
  if (!existsSync(f) || !extname(f)) {
    r.writeHead(404).end();
    return;
  }
  r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }).end(readFileSync(f));
});
server.on('upgrade', (q, socket, head) => inst.live.handleUpgrade(q, socket, head));
await new Promise(ok => server.listen(0, '127.0.0.1', () => ok(null)));
const addr = server.address();
assert(addr && typeof addr === 'object');
const base = `http://127.0.0.1:${addr.port}`;
const invite = (/** @type {string} */ id, /** @type {string} */ name) => {
  const made = inst.live.createInvite('owner', { id, name, role: 'guest' });
  assert('token' in made);
  return made.token;
};

/** @type {string[]} */ const errors = [];
/** Someone's own browser, at the map. What it asked for and what it connected is counted. */
/** @type {Page[]} */ const pages = [];
async function person(/** @type {import('./site.mjs').Browser} */ browser, /** @type {string} */ token, /** @type {Size} */ size, before = () => {}) {
  const phone = size[0] < 820;
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: phone,
    deviceScaleFactor: phone ? 2 : 1, reducedMotion: 'reduce' });
  context.setDefaultTimeout(12000);
  await context.addInitScript(() => {
    try { localStorage.setItem('s88.atlas.seen', '1'); } catch { /* no storage */ }
    window.pcs = [];
    window.asked = { mic: 0, screen: 0 };
    window.streams = [];
    const Real = window.RTCPeerConnection;
    if (Real) {
      class TrackedPeerConnection extends Real {
        /** @param {ConstructorParameters<typeof RTCPeerConnection>} a */ constructor(...a) { super(...a); window.pcs.push(this); window.config = a[0]; }
      }
      window.RTCPeerConnection = TrackedPeerConnection;
    }
    const m = navigator.mediaDevices;
    for (const [fn, name] of /** @type {const} */ ([['getUserMedia', 'mic'], ['getDisplayMedia', 'screen']])) {
      if (!m || !m[fn]) continue;
      const was = m[fn].bind(m);
      m[fn] = async o => {
        ++window.asked[name];
        const s = await was(o);
        window.streams.push(s);
        return s;
      };
    }
  });
  await context.addInitScript(before);
  const p = await context.newPage();
  pages.push(p);
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  p.on('console', m => { if (/talk:|peer-link:|TypeError/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await p.goto(`${base}/atlas.html?key=${token}`);
  await p.waitForFunction(() => window.map && window.map.ready);
  assert(!p.url().includes(token), 'the key stays in the address');
  return p;
}
const button = (/** @type {Page} */ p, /** @type {string} */ name) => p.locator('.pp-talk').getByRole('button', { name, exact: true });
const panel = (/** @type {Page} */ p) => p.locator('.people-button').click();
const row = (/** @type {Page} */ p, /** @type {string} */ text) => p.locator('.pp-voices li', { hasText: text });
const why = (/** @type {Page} */ p, /** @type {string} */ text) => p.locator('.pp-why', { hasText: text }).waitFor();
const shot = async (/** @type {Page} */ p, /** @type {string} */ name) => { if (shots) await p.screenshot({ path: join(shots, name + '.png') }); };
const lines = (/** @type {Page} */ p, /** @type {number} */ n) => p.waitForFunction(k => window.pcs.filter(c => c.connectionState === 'connected').length === k, n);
/** What came to a page: packets and loudness of sound, all its lines together. */
const sound = (/** @type {Page} */ p) => p.evaluate(async () => {
  const sum = { packets: 0, energy: 0 };
  for (const pc of window.pcs) {
    for (const s of (await pc.getStats()).values()) {
      if (s.type === 'inbound-rtp' && s.kind === 'audio') {
        sum.packets += s.packetsReceived ?? NaN;
        sum.energy += s.totalAudioEnergy || 0;
      }
    }
  }
  return sum;
});
async function hears(/** @type {Page} */ p, /** @type {string} */ what) {
  const a = await sound(p);
  for (let i = 0; i < 60; ++i) {
    await p.waitForTimeout(150);
    const b = await sound(p);
    if (b.packets > a.packets + 5 && b.energy > a.energy + 1e-5) return;
  }
  assert.fail('no sound came: ' + what);
}
const picture = (/** @type {Page} */ p) => p.waitForFunction(() => {
  const v = document.querySelector('.pp-view video');
  return v instanceof HTMLVideoElement && v.videoWidth > 0 && v.videoHeight > 0 && v.currentTime > 0;
});
const live = (/** @type {Page} */ p) => p.evaluate(() => window.streams.flatMap(s => s.getTracks())
  .filter(t => t.readyState === 'live').length);

async function inChromium() {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream', '--auto-select-desktop-capture-source=Entire screen'] });
  const [ta, tb, tc] = [invite('ada', 'Ada'), invite('ben', 'Ben'), invite('cleo', 'Cleo')];
  const ada = await person(browser, ta, [1280, 800]);
  const ben = await person(browser, tb, [390, 844]);
  await Promise.all([lines(ada, 1), lines(ben, 1)]);
  assert.deepEqual(await ada.evaluate(() => window.config?.iceServers), [], 'someone outside is asked');
  // (the server passes on 16 KB of it: tools/atlas/signals.mjs)
  const size = await ada.evaluate(() => window.pcs.at(-1)?.localDescription?.sdp.length);
  assert(size && size < 13000, 'the call is nearly longer than the server takes: ' + size);

  // ---- nothing is asked for before the press
  await panel(ada);
  await panel(ben);
  await button(ada, 'Talk').waitFor();
  assert.deepEqual(await ada.evaluate(() => window.asked), { mic: 0, screen: 0 });
  assert.equal(await ada.locator('.pp-voices li').count(), 0);
  await shot(ada, '1-desk-before');
  await shot(ben, '1-phone-before');

  // ---- by the keyboard: she talks, he hears it and sees who it is and where she is
  await ada.evaluate(() => window.map.go('f:src/mixer.js'));
  await button(ada, 'Talk').focus();
  await ada.keyboard.press('Enter');
  await button(ada, 'Mute').waitFor();
  assert.equal(await ada.evaluate(() => document.activeElement?.textContent), 'Mute', 'the focus is lost');
  await row(ben, 'Ada').waitFor();
  await hears(ben, 'Ada, by Ben');
  await row(ben, 'talking').waitFor();
  await row(ada, 'You').waitFor();
  assert.equal(await ben.evaluate(() => window.asked.mic), 0, 'who only hears was asked for a microphone');
  assert.match(await ada.locator('.people-button').getAttribute('aria-label') || '', /your microphone is on/);
  // (on the map too, and not by colour: another sign, and the word where there is room)
  await ben.locator('.pp-close').first().click();
  await ben.waitForFunction(() => /Ada at mixer.js, talking/.test(
    document.querySelector('.people-button')?.getAttribute('aria-description') || ''));
  await shot(ben, '2-phone-map-talking');
  await panel(ben);
  await shot(ada, '2-desk-talking');
  await shot(ben, '2-phone-hearing');

  // ---- muted, nothing is heard; then again
  await button(ada, 'Mute').click();
  await row(ben, 'muted').waitFor();
  await ben.waitForTimeout(500);
  const quiet = await sound(ben);
  await ben.waitForTimeout(700);
  assert((await sound(ben)).energy - quiet.energy < 1e-6, 'muted, and heard');
  await shot(ada, '3-desk-muted');
  await button(ada, 'Unmute').click();
  await hears(ben, 'Ada, no longer muted');

  // ---- her screen, in his panel and large
  await button(ada, 'Share screen').click();
  await button(ada, 'Stop sharing').waitFor();
  await picture(ben);
  await shot(ada, '4-desk-sharing');
  await shot(ben, '4-phone-screen');
  await ben.locator('.pp-view').click();
  await ben.waitForFunction(() => {
    const v = document.querySelector('.pp-large video');
    return v instanceof HTMLVideoElement && v.videoWidth > 0;
  });
  await shot(ben, '5-phone-large');
  await ben.getByRole('button', { name: 'Actual size' }).click();
  await shot(ben, '5-phone-actual');
  await ben.keyboard.press('Escape');
  assert.equal(await ben.locator('.pp-large').isVisible(), false);
  assert(await ben.locator('.people-panel').first().isVisible(), 'Escape closed more than the screen');
  assert(await ben.evaluate(() => document.activeElement?.matches('.pp-view')), 'the focus is lost');

  // ---- this map alone, picked with no list; she needs no picture of the picture
  await button(ada, 'Stop sharing').click();
  await ben.waitForFunction(() => !document.querySelector('.pp-view'));
  await button(ada, 'Share this map').click();
  await picture(ben);
  assert.equal(await ada.locator('.pp-view').count(), 0);
  await row(ada, 'sharing this map').waitFor();

  // ---- every button is large enough for a finger, and nothing is wider than the page
  for (const b of await ben.locator('.pp-talk button:visible').all()) {
    const at = await b.boundingBox();
    assert(at && at.width >= 44 && at.height >= 44, 'too small: ' + await b.innerText());
  }
  assert.equal(await ben.evaluate(() => document.querySelector('.people-panel')?.scrollWidth), 390);

  // (nor with type two and a half times as large, on black)
  const look = (/** @type {number} */ times, /** @type {string} */ name) => ben.evaluate(({ times: t, name: n }) => {
    window.map.run('type.size', { times: t });
    window.map.run('type.ground', { name: n });
  }, { times, name });
  await look(2.5, 'black');
  await ben.waitForFunction(() => document.querySelector('.people-panel')?.getAttribute('data-ground') === 'black');
  assert.equal(await ben.evaluate(() => document.querySelector('.people-panel')?.scrollWidth), 390);
  await shot(ben, '5-phone-large-type');
  await look(1, 'paper');

  // ---- he answers, and one who comes late has her voice, her screen and his
  await button(ben, 'Talk').click();
  await hears(ada, 'Ben, by Ada');
  const cleo = await person(browser, tc, [1280, 800]);
  await lines(cleo, 2);
  await panel(cleo);
  await row(cleo, 'Ada').waitFor();
  await row(cleo, 'Ben').waitFor();
  await picture(cleo);
  await hears(cleo, 'both, by the one who came late');
  const each = await cleo.evaluate(async () => Promise.all(window.pcs.map(async pc => [...(await pc.getStats()).values()]
    .filter(s => s.type === 'inbound-rtp' && s.kind === 'audio').reduce((n, s) => n + (s.packetsReceived ?? NaN), 0))));
  assert(each.length === 2 && each.every(n => n > 5), 'not heard from both: ' + each);
  await shot(cleo, '6-desk-late');
  await cleo.locator('.pp-view').click();
  await cleo.waitForFunction(() => {
    const v = document.querySelector('.pp-large video');
    return v instanceof HTMLVideoElement && v.videoWidth > 0;
  });
  await shot(cleo, '6-desk-large');
  await cleo.keyboard.press('Escape');

  // ---- a listener may stop hearing, and then nothing is even sent to them
  await button(cleo, 'Stop listening').click();
  await cleo.waitForTimeout(700);
  const still = await sound(cleo);
  await cleo.waitForTimeout(500);
  assert((await sound(cleo)).packets - still.packets < 3, 'it is sent all the same');
  await button(cleo, 'Listen').click();
  await hears(cleo, 'listening again');

  // ---- another tab of the same browser says where the voices are, and takes them with a press
  const tab = await ben.context().newPage();
  await tab.goto(`${base}/atlas.html?key=${tb}`);
  await tab.waitForFunction(() => window.map && window.map.ready);
  await panel(tab);
  await why(tab, 'another tab of this browser');
  assert.equal(await tab.evaluate(() => window.pcs.length), 0, 'both tabs have lines');
  await shot(tab, '7-phone-other-tab');
  await button(tab, 'Talk').click();
  await why(ben, 'another tab of this browser');
  assert.equal(await live(ben), 0, 'the first tab still has the microphone');
  await lines(tab, 2);
  await hears(tab, 'in the tab that took them');
  await tab.close();
  await lines(ben, 2);

  // ---- one press and she is out of it: nothing is on, and the others see it go
  await button(ada, 'Leave').click();
  assert.equal(await live(ada), 0, 'a track is still on');
  await ada.waitForFunction(() => !window.pcs.filter(c => c.connectionState !== 'closed')
    .some(c => c.getSenders().some(q => q.track)));
  assert.equal(await ada.evaluate(() => document.activeElement?.textContent), 'Talk');
  await cleo.waitForFunction(() => !document.querySelector('.pp-voices li'));
  await cleo.waitForFunction(() => !document.querySelector('.pp-view'));
  await cleo.waitForFunction(() => !/talking/.test(
    document.querySelector('.people-button')?.getAttribute('aria-description') || ''));
  await ada.close();
  await Promise.all([lines(ben, 1), lines(cleo, 1)]);
  assert(await cleo.evaluate(() => window.pcs.filter(c => c.connectionState !== 'closed').length) === 1,
    'a line to one who is gone');

  // ---- what cannot be, in words that say what still can
  const no = await person(browser, ta, [390, 844], () => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); };
  });
  await panel(no);
  await button(no, 'Talk').click();
  await why(no, 'You can still hear the others');
  await button(no, 'Talk').waitFor();
  await shot(no, '8-phone-refused');
  await no.close();
  const many = await cleo.evaluate(async token => {
    // (three more who are in the room and answer nobody)
    const open = async () => {
      const ws = new WebSocket(`ws://${location.host}/atlas/ws?token=${token}`);
      const key = btoa(String(Math.random())).replace(/=/g, '');
      const peer = await window.S88AtlasPeerLink.peerName('ada', key);
      await new Promise(ok => {
        ws.onmessage = (/** @type {MessageEvent<string>} */ e) => {
          /** @type {{ type?: string }} */ const msg = JSON.parse(e.data);
          if (msg.type === 'hello') ws.send(JSON.stringify({ type: 'rtc.join', room_id: 'all', peer, key }));
          if (msg.type === 'rtc.peers') ok(null);
        };
      });
      return ws;
    };
    window.crowd = [];
    for (let i = 0; i < 4; ++i) window.crowd.push(await open());
    return window.crowd.length;
  }, ta);
  assert.equal(many, 4);
  const seventh = await person(browser, ta, [390, 844]);
  await panel(seventh);
  await why(seventh, 'the most that can talk at once');
  await shot(seventh, '9-phone-full');
  assert.equal(await cleo.evaluate(() => window.pcs.filter(c => c.connectionState === 'connected').length), 1,
    'one more came, and those who were talking were cut off');
  await browser.close();
  assert.deepEqual(errors, []);
  console.log(`PASS chromium (a call is ${size} characters): talk, mute, a screen, a late third, another tab,`
    + ' leaving, and what cannot be');
}

/**
 * WebKit as Playwright has it makes up no microphone, and asks for one in a window that is not there. So here the page
 * is given a tone and a drawing in their place, before the page's own scripts; the lines and what comes over them are
 * WebKit's.
 */
async function inWebkit() {
  const browser = await webkit.launch();
  const madeUp = () => {
    const m = navigator.mediaDevices;
    m.getUserMedia = async () => {
      ++window.asked.mic;
      const context = new AudioContext();
      const tone = context.createOscillator();
      const out = context.createMediaStreamDestination();
      tone.connect(out);
      tone.start();
      await context.resume();
      window.streams.push(out.stream);
      return out.stream;
    };
    m.getDisplayMedia = async () => {
      const c = document.createElement('canvas');
      Object.assign(c, { width: 640, height: 400 });
      const g = c.getContext('2d');
      if (!g) throw new Error('no 2d context');
      setInterval(() => { g.fillStyle = `hsl(${Date.now() / 20 % 360} 60% 50%)`; g.fillRect(0, 0, 640, 400); }, 60);
      const s = c.captureStream(15);
      window.streams.push(s);
      return s;
    };
  };
  const wim = await person(browser, invite('wim', 'Wim'), [390, 844], madeUp);
  const wes = await person(browser, invite('wes', 'Wes'), [390, 844], madeUp);
  await Promise.all([lines(wim, 1), lines(wes, 1)]);
  const size = await wim.evaluate(() => window.pcs.at(-1)?.localDescription?.sdp.length);
  assert(size && size < 13000, 'the call is nearly longer than the server takes: ' + size);
  await panel(wim);
  await panel(wes);
  await button(wim, 'Talk').click();
  await button(wim, 'Mute').waitFor();
  await row(wes, 'Wim').waitFor();
  await hears(wes, 'Wim, by Wes');
  await row(wes, 'talking').waitFor();
  await button(wim, 'Share screen').click();
  await picture(wes);
  await shot(wes, '10-webkit-phone');
  await button(wim, 'Mute').click();
  await row(wes, 'muted').waitFor();
  await button(wim, 'Leave').click();
  await wes.waitForFunction(() => !document.querySelector('.pp-voices li'));
  assert.equal(await live(wim), 0, 'a track is still on');
  await browser.close();
  assert.deepEqual(errors, []);
  console.log(`PASS webkit (a call is ${size} characters): talk, a screen, mute and leave, over its own lines`);
}

const only = process.env['BROWSER'] || '';
try {
  if (only !== 'webkit') await inChromium();
  if (only !== 'chromium' && existsSync(webkit.executablePath())) await inWebkit();
} catch (e) {
  console.error(e);
  console.log(errors.join('\n'));
  for (const p of pages) {
    console.log(await p.evaluate(() => JSON.stringify({
      button: document.querySelector('.people-button')?.getAttribute('aria-label'),
      said: document.querySelector('.people-button')?.getAttribute('aria-description'),
      strip: (() => { const el = document.querySelector('.pp-talk'); return el instanceof HTMLElement ? el.innerText : undefined; })(),
      lines: window.pcs.map(c => c.connectionState),
      asked: window.asked,
    })).catch(() => 'closed'));
  }
  process.exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
  process.exit(process.exitCode || 0);
}
