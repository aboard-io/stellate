// Run with node tests/browser/reference.mjs against the real worklet.
import { chromium, home } from './site.mjs';
import assert from 'node:assert/strict';

function tone() {
  const rate = 48000, n = rate * 6, b = Buffer.alloc(44 + 2 * n);
  b.write('RIFF');
  b.writeUInt32LE(b.length - 8, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(2 * n, 40);
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(Math.round(22000 * Math.sin(2 * Math.PI * 997 * i / rate)), 44 + 2 * i);
  }
  return { name: 'Local.wav', mimeType: 'audio/wav', buffer: b };
}

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 840 },
      hasTouch: width === 390, reducedMotion: width === 390 ? 'reduce' : 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // Observe the last node actually connected to the speakers. A switch
    // that only updates its label or changes a disconnected gain fails.
    await page.addInitScript(() => {
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (dest, ...rest) {
        const result = connect.call(this, dest, ...rest);
        if (dest === this.context.destination) {
          const a = this.context.createAnalyser();
          a.fftSize = 4096;
          a.smoothingTimeConstant = 0;
          connect.call(this, a);
          window.heard = () => {
            const f = new Float32Array(a.frequencyBinCount);
            a.getFloatFrequencyData(f);
            let other = -Infinity, tone = -Infinity;
            f.forEach((db, i) => {
              const hz = i * a.context.sampleRate / a.fftSize;
              if (Math.abs(hz - 997) < 70) tone = Math.max(db, tone);
              else other = Math.max(db, other);
            });
            return { mine: other > -75 && other > tone - 15,
              ref: tone > -75 && tone > other + 30 };
          };
        }
        return result;
      };
    });
    await page.goto(home('#room:reference/in'));
    await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
    const room = page.locator('.r-reference');
    const play = page.locator('.bar [data-k=play]');
    const file = room.locator('input[type=file]');
    const snapshot = () => page.evaluate(() => JSON.stringify([
      window.S88.song, window.S88Doc.history, window.S88Doc.future
    ]));
    await file.waitFor({ state: 'attached' });
    const before = await snapshot();
    await file.setInputFiles({ ...tone(), buffer: Buffer.from('not audio') });
    await room.getByText(/Can’t read/).waitFor();
    await file.setInputFiles(tone());
    const ref = room.getByRole('button', { name: 'Reference', exact: true });
    await ref.waitFor();
    assert.equal(await snapshot(), before);
    assert.ok(await room.evaluate(e => e.scrollWidth <= e.clientWidth));
    assert.ok((await ref.boundingBox()).height >= 44);
    assert.equal(await room.locator('canvas[aria-label]').count(), 2);
    await play.click();
    await page.waitForFunction(() => window.heard()?.mine && window.S88.status.mix.lufsI > -65);
    const playing = await snapshot();
    await ref.click();
    await page.waitForFunction(() => window.heard().ref);
    await room.getByText(/Hearing Reference/).waitFor();
    await page.keyboard.press('b');
    await page.waitForFunction(() => window.heard().mine);
    await room.locator('[data-ref=loop]').click();
    await room.getByLabel('From (s)').fill('1');
    await room.getByLabel('To (s)').fill('3');
    await room.locator('[data-ref=apply]').click();
    await room.locator('[data-ref=follow]').waitFor();
    await ref.click();
    await page.waitForFunction(() => window.heard().ref);
    assert.equal(await snapshot(), playing);
    await play.click();
    await page.waitForFunction(() => !window.S88App.playing());
    await play.click();
    await page.waitForFunction(() => window.heard().mine);
    await ref.click();
    await page.waitForFunction(() => window.heard().ref);
    await page.keyboard.press('Escape');
    await room.waitFor({ state: 'detached' });
    await page.waitForFunction(() => window.heard().mine);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally { await browser.close(); }
