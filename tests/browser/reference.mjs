// Run with node tests/browser/reference.mjs against the real worklet.
import { chromium, home } from './site.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const shots = process.env.SHOTS;
if (shots) await mkdir(shots, { recursive: true });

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
    const height = width === 390 ? 844 : 800;
    const page = await browser.newPage({ viewport: { width, height },
      hasTouch: width === 390, reducedMotion: width === 390 ? 'reduce' : 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // Observe the last node actually connected to the speakers. A switch
    // that only updates its label or changes a disconnected gain fails.
    await page.addInitScript(() => {
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (dest, ...rest) {
        const result = connect.call(this, dest, ...rest);
        // (a rehearsal of the song's sounds is made offline, and heard by nobody)
        if (dest === this.context.destination && !(this.context instanceof OfflineAudioContext)) {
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
    // (without which pattern each track is on: playing notes that by itself)
    const snapshot = () => page.evaluate(() => JSON.stringify([
      { ...window.S88.song, tracks: window.S88.song.tracks.map(t => ({ ...t, cur: 0 })) }, window.S88Doc.history, window.S88Doc.future
    ]));
    const shown = async (id, message) => {
      if (shots) await page.screenshot({ path: join(shots, `reference-${width}-${id}.png`) });
      console.log(`${width}×${height}  ${message}`);
    };
    const ref = room.getByRole('button', { name: 'Reference', exact: true });
    const measure = room.locator('[data-ref=measure]');
    const stop = room.locator('[data-ref=stop]');
    const progress = room.locator('progress');
    const hearing = page.locator('.bar').getByRole('button', { name: 'Hearing Reference' });
    const pictures = async loaded => {
      await room.locator('canvas[aria-label]').last().waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await room.evaluate(e => e.scrollTop), 0);
      assert.ok(await room.evaluate(e => e.scrollWidth <= e.clientWidth));
      assert.equal(await room.locator('canvas[aria-label]').count(), 2);
      const first = async (loc, whole = true) => {
        const r = await loc.boundingBox();
        assert.ok(r && r.width > 0 && r.height > 0 && r.x >= 0 && r.x + r.width <= width + 1 &&
          r.y >= 0 && r.y + (whole ? r.height : 40) <= height, JSON.stringify(r));
      };
      await first(room.locator('.ref-result'));
      await first(room.locator('.ref-pair > section').first());
      await first(room.locator('canvas').last(), width === 1280);
      if (loaded) {
        await first(ref);
        assert.ok((await ref.boundingBox()).height >= (width > 1000 ? 42 : 45)); // (--tap, docs/GRID.md: with a mouse, under a finger)
      }
    };
    const more = async name => {
      await room.locator('[data-ref=menu]').click();
      await page.getByRole('menuitem', { name, exact: true }).click();
    };
    const advancing = () => page.waitForFunction(() => {
      const el = document.querySelector('.r-reference progress');
      return el?.offsetWidth && el.value > 0 && el.value < 100;
    }, null, { timeout: 60000 });

    await file.waitFor({ state: 'attached' });
    await pictures(false);
    await shown('empty', 'Advice and pictures on the first screen');
    const before = await snapshot();
    await file.setInputFiles({ ...tone(), buffer: Buffer.from('not audio') });
    await room.getByText(/Can’t read/).waitFor();
    await shown('error', 'Unreadable recording explained');
    await file.setInputFiles(tone());
    await ref.waitFor();
    assert.equal(await snapshot(), before);
    await page.reload();
    await ref.waitFor();
    await room.getByText(/Local.wav/).waitFor();
    await pictures(true);
    await shown('restored', 'Recording and switch restored after reload');
    await measure.click();
    await advancing();
    const target = room.locator('.ref-actions select');
    await target.selectOption('speech');
    assert.equal(await target.inputValue(), 'speech');
    assert.ok(await progress.isVisible());
    await shown('progress', 'Measurement advances with a change of target');
    await stop.click();
    await measure.waitFor();
    assert.ok(await progress.isHidden());
    assert.equal(await page.evaluate(() => window.S88App.reference.job), null);
    await shown('stopped', 'Stop releases the measurement');
    await target.selectOption('streaming');

    await play.click();
    await page.waitForFunction(() => window.heard()?.mine && window.S88.status.mix.lufsI > -65);
    const playing = await snapshot(), start = Date.now();
    await measure.click();
    await advancing();
    await pictures(true);
    await shown('mine', 'Playing Mine while measuring, pictures and switch in view');
    await ref.click();
    await page.waitForFunction(() => window.heard().ref);
    await hearing.waitFor();
    // (nothing of the bar is on another part of it, or past its edge)
    assert.deepEqual(await page.evaluate(() => {
      const all = [...document.querySelectorAll('.bar button, .bar .lcd')].filter(e => e.checkVisibility() && !e.parentElement.closest('button, .lcd'))
        .map(e => [e.dataset.k || e.textContent, e.getBoundingClientRect(), e]);
      return all.filter(([, a, e]) => a.left < 0 || a.right > innerWidth || e.scrollWidth > e.clientWidth + 1 ||
        all.some(([, b, o]) => o !== e && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)).map(q => q[0]);
    }), []);
    // (the song's name has the room it has without it, at every width)
    if (width > 820) {
      for (const w of [1440, 1280, 1024, 844]) {
        await page.setViewportSize({ width: w, height });
        await page.waitForFunction(w => document.querySelector('header.bar').clientWidth === w, w);
        await page.waitForTimeout(200);
        assert.ok(await page.evaluate(() => {
          const name = document.querySelector('.bar .song span'), over = document.querySelector('.bar .hearing'), q = over.getBoundingClientRect();
          return name.scrollWidth <= name.clientWidth && over.scrollWidth <= over.clientWidth && document.elementFromPoint(q.left + 6, q.top + q.height / 2) === over;
        }), `${w}: the song's name is whole, and there is one thing to press`);
      }
      await page.setViewportSize({ width, height });
    }
    await pictures(true);
    await shown('reference', 'Hearing Reference at the speakers and in the top bar');
    await hearing.click();
    await page.waitForFunction(() => window.heard().mine);
    await hearing.waitFor({ state: 'hidden' });
    await shown('return', 'One press in the top bar returns to Mine');
    await ref.click();
    await page.waitForFunction(() => window.heard().ref);
    await page.keyboard.press('b');
    await page.waitForFunction(() => window.heard().mine);
    await shown('keyboard', 'B returns to Mine');
    await measure.waitFor({ timeout: 240000 });
    const done = await page.evaluate(() => {
      const state = window.S88App.reference;
      return { level: state.current()?.lufsI, error: state.error, reason: state.reason,
        playing: window.S88App.playing(), heard: window.heard().mine };
    });
    assert.ok(done.level > -65 && !done.error && done.playing && done.heard, JSON.stringify(done));
    assert.match(await room.locator('canvas').first().getAttribute('aria-label'), /Whole song/);
    await shown('measured', `River measured in ${(Date.now() - start) / 1000} s while playing`);

    await more('Loop part');
    await room.getByLabel('From (s)').fill('1');
    await room.getByLabel('To (s)').fill('3');
    await room.locator('[data-ref=apply]').click();
    await room.getByText(/Loop on/).waitFor();
    await ref.click();
    await page.waitForFunction(() => window.heard().ref);
    assert.equal(await snapshot(), playing);
    await shown('loop', 'Loop heard without changing the song or undo history');
    await play.click();
    await page.waitForFunction(() => !window.S88App.playing());
    await play.click();
    await page.waitForFunction(() => window.heard().mine);
    await shown('restart', 'Playback restarts on Mine');
    await ref.click();
    await page.waitForFunction(() => window.heard().ref);
    await page.keyboard.press('Escape');
    await room.waitFor({ state: 'detached' });
    await page.waitForFunction(() => window.heard().mine);
    await shown('closed', 'Leaving the page restores Mine');
    await page.goto(home('#room:reference/in'));
    await ref.waitFor();
    await more('Remove');
    await ref.waitFor({ state: 'hidden' });
    await page.reload();
    await room.getByText('Compare with a record').waitFor();
    assert.equal(await page.evaluate(async () => {
      const db = await new Promise(resolve => {
        const r = indexedDB.open('stellate88_reference');
        r.onsuccess = () => resolve(r.result);
      });
      const count = db.transaction('private').objectStore('private').count();
      db.close();
      return new Promise(resolve => { count.onsuccess = () => resolve(count.result); });
    }), 0);
    await shown('removed', 'Remove clears the private recording across reloads');
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally { await browser.close(); }
