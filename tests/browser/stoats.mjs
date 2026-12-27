// Stoats, played for real at a phone's width and a desk's: the finger, the keys, the steps, the plain table, less motion, and
// that a stoat strikes when the drum is heard. The book of patterns and the coach are stoats-book.mjs. SHOTS=folder node tests/browser/run.mjs stoats
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'); await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
try {
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    const phone = width === 390, p = await room(browser, 'lab:stoats', { errors, viewport: { width, height }, isMobile: phone, hasTouch: phone });
    const shot = name => p.page.screenshot({ path: join(shots, `stoats-${name}-${width}.png`) });
    const ready = () => p.waitForFunction(() => S88Stoats.page?.stage?.place() && !document.querySelector('.st-wait:not([hidden])'));
    const row = who => p.evaluate(who => { const s = S88App.stoats, at = s.place(), v = s.view(S88.song, at.t, at.p); return s.text(v.lines.find(q => q.who === who)); }, who);
    const count = () => p.locator('.st-count').textContent();
    const words = await p.evaluate(() => S88L10n.t('stoats-own-about')); await p.waitForSelector('.st-tile'); await p.click('[data-k=shut]'); await ready(); await shot('own');
    assert((await p.locator('.st-words').textContent()).startsWith(words)); assert.equal(await p.locator('.st-do button:visible').count(), 1);
    // a beat to mend, and its own track, with the song as it was
    const before = await p.evaluate(() => JSON.stringify(S88.song.tracks));
    await p.click('[data-k=level]'); await p.click('[data-id=four]'); await ready(); await p.waitForTimeout(600); await p.click('[data-k=listen]'); await p.waitForFunction(() => !S88App.playing(), null, { timeout: 3000 });
    assert.equal(await p.evaluate(n => JSON.stringify(S88.song.tracks.slice(0, n)), JSON.parse(before).length), before);
    assert.match(await count(), /5 of 6 found/);
    // everything to press is big enough, inside the page, and at the top
    const size = await p.evaluate(() => { const f = document.querySelector('.st-field').getBoundingClientRect(), b = [...document.querySelectorAll('.st-head button')].map(e => e.getBoundingClientRect()), c = document.querySelector('.st-cell').getBoundingClientRect(); return { over: document.documentElement.scrollWidth - innerWidth, small: b.filter(r => r.width < 40 || r.height < 40).length, low: b.filter(r => r.bottom > f.top).length, cell: [c.width, c.height] }; });
    assert(size.over <= 0 && size.small === 0 && size.low === 0, JSON.stringify(size)); assert(size.cell[0] >= 44 && size.cell[1] >= 44, 'a pace is ' + size.cell);
    // a finger on a cell, where the cell is drawn
    const centre = async (who, s) => { const b = await p.locator(`.st-cell[aria-label^="${who}, "][data-step="${s}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const tap = async (who, s) => { const [x, y] = await centre(who, s); if (phone) await p.page.touchscreen.tap(x, y); else await p.page.mouse.click(x, y); };
    await p.waitForTimeout(500); await tap('Kick', 8); await p.waitForTimeout(200); assert.equal(await row('maud'), 'x...x...x...x...'); assert.match(await count(), /6 of 6 found/); assert.match(await p.locator('.st-words').textContent(), /All 6 right/); assert.equal(await p.evaluate(() => S88App.playing()), true); await p.click('[data-k=mine]'); await shot('done');
    await p.evaluate(() => S88C.exec('edit.undo')); assert.equal(await row('maud'), 'x...x.......x...'); assert.match(await count(), /5 of 6 found/);
    // a drag is many paces and one step of undo
    const depth = await p.evaluate(() => S88Doc.history.length), was = await row('alder'), [x0, y0] = await centre('Clap', 0), [x1] = await centre('Clap', 3);
    if (!phone) { await p.page.mouse.move(x0, y0); await p.page.mouse.down(); await p.page.mouse.move((x0 + x1) / 2, y0, { steps: 4 }); await p.page.mouse.move(x1, y0, { steps: 4 }); await p.page.mouse.up(); }
    else { const cdp = await p.page.context().newCDPSession(p.page), send = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y0 }] }); await send('touchStart', x0); for (let i = 1; i <= 8; ++i) await send('touchMove', x0 + (x1 - x0) * i / 8); await send('touchEnd'); }
    await p.waitForTimeout(150); assert.equal((await row('alder')).slice(0, 4), 'xxxx'); assert.equal(await p.evaluate(() => S88Doc.history.length), depth + 1);
    await p.evaluate(() => S88C.exec('edit.undo')); assert.equal(await row('alder'), was);
    // the keys: they move over the paths, choose what is in the hand, put down and take away
    await p.evaluate(() => { const c = document.querySelector('.st-cell[aria-label^="Kick, "][data-step="0"]'); c.tabIndex = 0; c.focus(); });
    const typed = async k => { await p.page.keyboard.press(k); await p.waitForTimeout(40); return (await row('maud')).slice(0, 4); }; await p.page.keyboard.press('ArrowRight'); await p.page.keyboard.press('ArrowRight'); await p.page.keyboard.press('1');
    assert.deepEqual([await typed(' '), await typed(' '), await typed('Enter'), await typed(' '), await typed('r'), await typed('Control+Enter')], ['x.x.', 'x.X.', 'x.o.', 'x...', 'x.x2', 'x.x3']);
    assert.match(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), /Kick, bar 1, beat 1, step 3: Hit, 3 times/); assert.match(await p.locator('.st-sr').textContent(), /3 times/);
    await p.page.keyboard.press('4'); assert.equal(await p.locator('[data-k=roll]').getAttribute('aria-checked'), 'true'); await p.page.keyboard.press('1'); await p.page.keyboard.press('Delete'); await p.waitForTimeout(60); assert.equal((await row('maud')).slice(0, 4), 'x...');
    // what is struck on the screen is what is heard, within a frame: the kick alone, its blows found in the sound itself
    await p.evaluate(() => { const s = S88App.stoats, at = s.place(), clap = s.padOf(S88.song.tracks[at.t], 'alder'); S88C.exec('stoats.put', { t: at.t, p: at.p, cells: [[clap, 4, '.'], [clap, 12, '.'], [0, 8, 'x']] }); });
    const sync = await p.evaluate(async () => {
      const ac = S88Web.context(), code = `registerProcessor('peaks',class extends AudioWorkletProcessor{process(i){const x=i[0][0];if(x){let m=0;for(const v of x)m=Math.max(m,Math.abs(v));this.port.postMessage([currentFrame,m])}return true}})`;
      await ac.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      const n = new AudioWorkletNode(ac, 'peaks'), pk = [], on = []; n.port.onmessage = e => pk.push(e.data); S88Web.output().connect(n); n.connect(ac.destination);
      const page = S88Stoats.page; page.struck.length = 0; await new Promise(r => setTimeout(r, 300)); document.querySelector('[data-k=mine]').click(); await new Promise(r => setTimeout(r, 6500)); S88Web.output().disconnect(n);
      for (let i = 12; i < pk.length; i++) { const w = Math.max(...pk.slice(i - 12, i - 1).map(q => q[1])); if (pk[i][1] > 0.03 && pk[i][1] > w * 1.8 && !(on.length && pk[i][0] - on.at(-1) < 9600)) on.push(pk[i][0]); }
      const zero = performance.now() - ac.currentTime * 1000 + (ac.outputLatency + ac.baseLatency) * 1000, hits = page.struck.filter(q => q.pad === 0);
      return on.slice(1, 12).map(f => { const at = zero + f / ac.sampleRate * 1000, q = hits.reduce((a, b) => Math.abs(b.ms - at) < Math.abs(a.ms - at) ? b : a); return { exact: q.ms - q.late - at, frame: q.ms - at }; });
    });
    const mid = a => a.toSorted((x, y) => x - y)[a.length >> 1]; assert(sync.length >= 8, 'too few blows heard: ' + sync.length);
    assert(Math.abs(mid(sync.map(q => q.exact))) < 17, 'the blow is off by ' + sync.map(q => Math.round(q.exact))); assert(Math.abs(mid(sync.map(q => q.frame))) < 25, sync.map(q => Math.round(q.frame)).join());
    await p.click('[data-k=mine]'); await p.waitForFunction(() => !S88App.playing(), null, { timeout: 3000 });
    // begun while something plays, it is heard, and not only said to be: stop and play in one moment
    await p.click('[data-k=mine]'); await p.waitForFunction(() => S88App.playing()); await p.waitForTimeout(400); await p.click('[data-k=listen]');
    const loud = await p.evaluate(async () => { const ac = S88Web.context(), a = ac.createAnalyser(), f = new Float32Array(a.fftSize); await new Promise(r => setTimeout(r, 700)); S88Web.output().connect(a); let m = 0; for (let i = 0; i < 60; ++i) { a.getFloatTimeDomainData(f); for (const v of f) m = Math.max(m, Math.abs(v)); await new Promise(r => setTimeout(r, 20)); } S88Web.output().disconnect(a); return m; });
    assert(loud > 0.03, 'it says Listen and is silent: ' + loud); await p.click('[data-k=listen]'); await p.waitForFunction(() => !S88App.playing(), null, { timeout: 3000 });
    // a mouse that wandered over the path before it pressed has not drawn on it
    if (!phone) { await p.evaluate(() => S88C.exec('stoats.level', { id: 'four', again: true })); await p.waitForTimeout(400); const [ax, ay] = await centre('Kick', 1), [bx] = await centre('Kick', 6), clean = await row('maud'); await p.page.mouse.move(ax, ay); await p.page.mouse.move(bx, ay, { steps: 6 }); await p.page.mouse.down(); await p.page.mouse.move(bx + 2, ay + 1); await p.page.mouse.up(); await p.waitForTimeout(150); assert.equal(await row('maud'), clean.slice(0, 6) + 'x' + clean.slice(7)); }
    // a finger that rests, or Command with a click, makes a roll; a second press on a hit makes it loud
    await p.evaluate(() => S88C.exec('stoats.level', { id: 'four', again: true })); await p.waitForTimeout(400); const [kx, ky] = await centre('Kick', 2);
    if (phone) { const cdp = await p.page.context().newCDPSession(p.page); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: kx, y: ky }] }); await p.waitForTimeout(650); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else { await p.page.keyboard.down('Meta'); await p.page.mouse.click(kx, ky); await p.page.keyboard.up('Meta'); }
    await p.waitForTimeout(150); assert.equal((await row('maud')).slice(0, 5), 'x.x2.'); await tap('Kick', 0); await p.waitForTimeout(100); assert.equal((await row('maud')).slice(0, 2), 'X.');
    await p.evaluate(() => S88C.exec('stoats.level', { id: 'four', again: true }));
    // the plain table: the same notes, every drum, and the same hand
    await p.click('[data-k=more]'); await p.getByRole('menuitemradio', { name: 'Plain table' }).click(); assert.equal(await p.locator('.st-line').count(), 8);
    const cell = p.locator('.st-pick[aria-label="Kick, bar 1, beat 3, step 1: Nothing"]'); await p.click('[data-k=hit]'); await cell.click(); assert.equal(await row('maud'), 'x...x...x...x...'); assert.match(await count(), /6 of 6 found/); await p.evaluate(() => S88C.exec('transport.stop')); await shot('plain');
    const wide = await p.evaluate(() => { const r = document.querySelector('.st-pick').getBoundingClientRect(); return [document.documentElement.scrollWidth <= innerWidth, r.width >= 42, r.height >= 42]; }); assert.deepEqual(wide, [true, true, true]); // (42 with a mouse: docs/GRID.md)
    // nothing is drawn for a table, or once it has stopped
    const frames = () => p.evaluate(async () => { const s = S88Stoats.page.stage, d = s.draw; let n = 0; s.draw = q => { ++n; d(q); }; await new Promise(r => setTimeout(r, 300)); s.draw = d; return n; });
    await p.evaluate(() => S88C.exec('transport.play', {})); await p.waitForTimeout(200); assert.equal(await frames(), 0); await p.evaluate(() => S88C.exec('transport.stop'));
    await p.click('[data-k=more]'); await p.getByRole('menuitemradio', { name: 'Plain table' }).click(); await ready(); await p.waitForTimeout(500); assert.equal(await frames(), 0);
    // less motion: nobody moves, and the beat is still told
    await p.page.emulateMedia({ reducedMotion: 'reduce' }); await p.evaluate(() => S88C.exec('transport.play', {})); await p.waitForTimeout(500);
    const seen = async () => (await p.locator('.st-field canvas').screenshot()).toString('base64'), beats = await p.evaluate(async () => { const s = new Set(); for (let i = 0; i < 20; ++i) { s.add(document.querySelector('.st-beat.now')?.textContent); await new Promise(r => setTimeout(r, 100)); } return s.size; }); assert(beats >= 3, 'beats ' + beats);
    await p.evaluate(() => { document.querySelector('.st-grid').style.visibility = 'hidden'; }); const one = await seen(); await p.waitForTimeout(330); const still = one === await seen(); await p.evaluate(() => { document.querySelector('.st-grid').style.visibility = ''; }); assert(still, 'it moves');
    // shut, it leaves nothing: the song is heard as it was, and Undo takes all of it away
    await p.evaluate(() => S88C.exec('transport.stop')); await p.out(); assert.equal(await p.page.evaluate(() => S88App.audition.holds('stoats')), false);
    const back = await p.page.evaluate(n => { while (S88.song.tracks.length > n) if (S88C.exec('edit.undo') === false) break; return JSON.stringify(S88.song.tracks); }, JSON.parse(before).length); assert.equal(back, before);
    await p.page.close();
  }
  assert.deepEqual(errors, []); console.log('stoats: played at both sizes');
} finally { await browser.close(); }
