// LO-RES on an iPhone, upright and on its side: a few pages drawn by the real screen in a real browser (a touch
// screen, 3 device px a CSS px), saved as PNGs for build/review/phone/.
//   node tools/phone_shots.mjs [URL] [OUT_DIR]     (a server on ui/: .claude/launch.json's stellate-web, port 8088)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(join(homedir(), 'node_modules', 'playwright'))); }
const URL = process.argv[2] || 'http://localhost:8088/';
const OUT = process.argv[3] || 'build/review/phone';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
// an iPhone 15: 393 x 852 points upright
for (const [name, w, h] of [['upright', 393, 852], ['side', 852, 393]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(URL + '?lores=1');
  await page.waitForFunction(() => window.S88Boot && window.S88Boot.lines && window.S88Boot.lines.length && window.S88Boot.lines.every(l => l.state !== 'busy'), null, { timeout: 60000 });
  for (let i = 0; i < 40 && await page.evaluate(() => window.S88BootScreen.showing()); ++i) { await page.waitForTimeout(500); await page.keyboard.press('Space'); }
  await page.evaluate(async () => { const M = window.S88; M.loadSong(JSON.parse(await (await fetch('songs/river.json')).text())); });
  await page.waitForTimeout(800);
  const grid = await page.evaluate(() => [window.S88G.W, window.S88G.H]);
  console.log(name, w + 'x' + h, 'grid', grid.join('x'));
  const shots = [['notes', "C.exec('lo.tab', { tab: 'notes' })"], ['play', "C.exec('lo.tab', { tab: 'play' })"], ['mix', "C.exec('lo.tab', { tab: 'mix' })"],
    ['vid', "C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'vid' }); C.exec('lo.view', { page: 'vid', v: 'pic' })"],
    ['vid-chan', "C.exec('lo.view', { page: 'vid', v: 'chan' })"],
    ['vid-cues', "C.exec('vid.cueAdd'); C.exec('vid.cueAdd'); C.exec('lo.view', { page: 'vid', v: 'cues' })"],
    ['vid-wipes', "C.exec('lo.view', { page: 'vid', v: 'wipes' })"],
    ['vid-blocks', "C.exec('lo.view', { page: 'vid', v: 'blocks' })"],
    ['voice', "C.exec('track.select', { t: 0 }); C.exec('op.kind', { k: 3, type: 'VOICE' }); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'own' })"]];
  for (const [k, js] of shots) {
    await page.evaluate(js => { const C = window.S88C; new Function('C', js)(C); }, js);
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(OUT, 'iphone-' + name + '-' + k + '.png') });
  }
  await ctx.close();
}
await browser.close();
