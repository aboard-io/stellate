// Model a recording, against the real page, engine, workers and speakers: a guitar made in the test plays five notes, the page
// finds them and comes closer; what the speakers get is listened to; the sound is kept, played by the song's own engine, and undone.
//   node tests/browser/model.mjs            SHOTS=dir keeps pictures. SLOW=4 makes the page and every worker
//   take four times as long over everything, and says how long it all took. BROWSER=webkit runs it there
import { chromium, home, root, serve, webkit } from './site.mjs';
import { record, recordEngine, named } from '../model-recording.mjs';
import { writeWav } from '../../tools/wind_measure.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

/** @typedef {{patch?: {name?: string}}} Track */
const shots = process.env.SHOTS, slow = Number(process.env.SLOW || 0);
if (shots) await mkdir(shots, { recursive: true });
const { x } = await record(named('Nylon guitar'), [45, 50, 55, 59, 64], { pos: 104, posY: 34, damp: 66, snap: 30 });
const file = { name: 'Attic secret.wav', mimeType: 'audio/wav', buffer: Buffer.from(writeWav(48000, x)) };
// (the browser's own throttling reaches the page and not its workers: they are made to wait as long again, three times over)
const line = 'const value = await worker[ask](rest);';
const there = slow ? await serve(join(root, 'ui'), (path, data) => {
  if (!/fit-worker\.js$/.test(path)) return data;
  assert.ok(String(data).includes(line));
  return Buffer.from(String(data).replace(line, `const t0 = performance.now(); ${line} for (const end = performance.now() + ${slow - 1} * (performance.now() - t0); performance.now() < end;);`));
}) : null;
const safari = process.env.BROWSER === 'webkit';
const browser = await (safari ? webkit.launch() : chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }));
// what the microphone hears: a cello, three notes
const spoken = Buffer.from(writeWav(48000, (await record(named('Cello'), [43, 50, 57], {}, 0.4)).x)).toString('base64');
try {
  for (const width of [390, 1366]) {
    const height = width === 390 ? 844 : 800;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: shots ? 2 : 1, hasTouch: width === 390, reducedMotion: width === 390 ? 'reduce' : 'no-preference' });
    /** @type {string[]} */
    const errors = [];
    /** @type {string[]} */
    const sent = [];
    page.on('pageerror', (/** @type {Error} */ e) => errors.push(e.message));
    page.on('request', (/** @type {{method():string,url():string}} */ r) => { if (!/^(GET|HEAD)$/.test(r.method())) sent.push(r.url()); });
    // what the speakers get, and how many workers are alive
    await page.addInitScript((/** @type {string} */ spoken) => {
      Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => {
        const ac = new AudioContext(), to = ac.createMediaStreamDestination(), from = ac.createBufferSource();
        from.buffer = await ac.decodeAudioData(Uint8Array.from(atob(spoken), c => c.charCodeAt(0)).buffer);
        from.connect(to);
        await ac.resume();
        from.start();
        return to.stream;
      } } });
      const connect = AudioNode.prototype.connect, W = window.Worker;
      window.workers = 0;
      window.Worker = class extends W { constructor(/** @type {string|URL} */ url, /** @type {WorkerOptions} */ options) { super(url, options); if (/fit-worker/.test(String(url))) { this.fit = true; ++window.workers; } } terminate() { if (this.fit) { this.fit = false; --window.workers; } super.terminate(); } };
      /** @type {AnalyserNode[]} */
      const taps = [];
      AudioNode.prototype.connect = function (to, ...rest) {
        const r = connect.call(this, to, ...rest);
        if (to === this.context.destination && !(this.context instanceof OfflineAudioContext)) { const a = this.context.createAnalyser(); a.fftSize = 8192; a.smoothingTimeConstant = 0; connect.call(this, a); taps.push(a); }
        return r;
      };
      /** the first eight harmonics of A2 at the speakers, dB against the strongest */
      window.harmonics = () => { const a = taps.at(-1); if (!a) throw Error("No audio tap"); const all = taps.map(t => { const f = new Float32Array(t.frequencyBinCount); t.getFloatFrequencyData(f); return f; }), hz = a.context.sampleRate / a.fftSize; const l = Array.from({ length: 8 }, (_, h) => Math.max(...all.flatMap(f => [-1, 0, 1].map(d => f[Math.round(110 * (h + 1) / hz) + d] ?? -Infinity)))), top = Math.max(...l); return l.map(v => v - top); };
      // (a context that has been closed is silent, and its meter keeps the last thing it saw)
      window.speakers = () => Math.max(-120, ...taps.filter(a => a.context.state !== 'closed').map(a => { const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); return 10 * Math.log10(d.reduce((s, v) => s + v * v, 1e-12) / d.length); }));
    }, spoken);
    await page.goto(there ? there + '#room:model/in' : home('#room:model/in'));
    await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
    const room = page.locator('.r-model'), at = (/** @type {string} */ id) => room.locator(`[data-mf=${id}]`), says = room.locator('.mf-says[role=status]');
    const shot = async (/** @type {string} */ name) => { if (shots) { await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: join(shots, `model-${width}-${name}.png`) }); } };
    const song = () => page.evaluate(() => JSON.stringify([{ ...window.S88.song, tracks: window.S88.song.tracks.map((/** @type {object} */ t) => ({ ...t, cur: 0 })) }, window.S88Doc.history.length]));
    const state = (/** @type {string} */ expr) => page.waitForFunction(`(s => ${expr})(window.S88App.modelFrom)`, null, { timeout: 240000 });
    const fits = async () => {
      assert.ok(await room.evaluate((/** @type {HTMLElement} */ e) => e.scrollWidth <= e.clientWidth), 'nothing sideways');
      const small = await room.evaluate(e => [...e.querySelectorAll('button, input:not([type=file])')].filter(b => b.offsetParent).filter(b => { const r = b.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(b => b.outerHTML.slice(0, 90)));
      assert.deepEqual(small, []);
      assert.deepEqual(await room.evaluate(e => [...e.querySelectorAll('button')].filter(b => b.offsetParent && !(b.getAttribute('aria-label') || b.innerText.trim())).length), 0, 'every button is named');
    };

    await room.locator('.mf-kinds svg').nth(5).waitFor();
    assert.match(await room.innerText(), /Drum kits, voices and chords can’t/);
    await fits();
    await shot('empty');
    const before = await song();
    await room.locator('input[type=file]').setInputFiles({ ...file, buffer: Buffer.from('no sound') });
    await room.getByText(/Can’t read this file/).waitFor();
    if (slow) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slow });
    let began = Date.now();
    await room.locator('input[type=file]').setInputFiles(file);
    await state('s.start && !s.busy');
    const found = Date.now() - began;
    assert.deepEqual(await page.evaluate(() => window.S88App.modelFrom.notes.map((/** @type {{key:number}} */ n) => n.key)), [45, 50, 55, 59, 64]);
    assert.equal(await page.evaluate(() => window.S88App.modelFrom.model.name), 'Nylon guitar');
    assert.equal(await room.locator('.mf-tile').count(), 4);
    assert.equal(await room.locator('.mf-stands svg').count(), 1);
    const bars = await room.locator('.mf-plot svg').count();
    assert.equal(bars, 2);
    for (const what of [says, room.locator('.mf-stands'), at('make'), room.getByRole('button', { name: 'Model', exact: true })]) {
      const r = await what.boundingBox();
      assert.ok(r.y >= 0 && r.y + r.height <= height, 'on the first screen: ' + JSON.stringify(r));
    }
    await fits();
    await shot('begins');

    // the library's guitar is plainly another at the speakers, before the search, and nearly the same after it
    const apart = async () => {
      /** @type {number[][]} */
      const l = [];
      for (const model of [false, true]) {
        await page.evaluate((/** @type {boolean} */ model) => { window.S88C.exec('model.compare', { model }); window.S88C.exec('model.play', { n: 0 }); }, model);
        await page.waitForTimeout(450);
        l.push(await page.evaluate(() => window.harmonics()));
      }
      await page.evaluate(() => window.S88C.exec('model.play', { on: false }));
      await page.waitForTimeout(450);
      const [reference, fitted] = l;
      assert.ok(reference && fitted);
      return reference.reduce((s, v, i) => s + Math.abs(v - (fitted[i] ?? -Infinity)), 0) / 8;
    };
    const first = await apart();

    // the search: closer while it goes on, heard at once, and the song's own sound goes on
    began = Date.now();
    await at('make').click();
    await state("s.busy === 'fitting' && s.best.values && s.progress > 0");
    await shot('closer');
    assert.ok(await at('stop').isVisible());
    await state('s.made');
    const made = Date.now() - began, { now, was } = await page.evaluate(() => window.S88App.modelFrom.nearness());
    console.log(`${width}: found and guessed in ${(found / 1000).toFixed(1)} s, made in ${(made / 1000).toFixed(1)} s; the note held back ${was.toFixed(1)} dB to ${now.toFixed(1)} dB`);
    assert.ok(now < was * 0.5 && now < 2);
    assert.match(await says.innerText(), /Very close\. The model is/);
    assert.equal(await page.evaluate(() => window.workers), 0, 'no worker is left');
    await shot('made');
    if (shots && width === 390) for (const [name, y] of [['curves', '.mf-curves'], ['notes', '.mf-list']]) { await room.locator(y).evaluate((/** @type {HTMLElement} */ e) => e.scrollIntoView({ block: 'start' })); await shot(name); }
    await room.evaluate((/** @type {HTMLElement} */ e) => { e.scrollTop = 0; });

    const then = await apart();
    console.log(`${width}: harmonics at the speakers ${first.toFixed(1)} dB apart, then ${then.toFixed(1)}`);
    assert.ok(then < first * 0.6, first + ' ' + then);

    // Recording and Model at the speakers: both sound, as loud as each other, and then it is quiet again
    assert.ok(await page.evaluate(() => window.speakers?.() ?? -99) < -70);
    const loud = [];
    for (const model of [false, true]) {
      await page.evaluate((/** @type {boolean} */ model) => { window.S88C.exec('model.compare', { model }); window.S88C.exec('model.play', { n: 0 }); }, model);
      await page.waitForTimeout(450);
      loud.push(await page.evaluate(() => window.speakers()));
    }
    console.log(`${width}: at the speakers, recording ${loud[0].toFixed(1)} dB, model ${loud[1].toFixed(1)} dB`);
    assert.ok(loud.every(v => v > -45) && Math.abs(loud[0] - loud[1]) < 2.5, loud.join());
    await page.keyboard.press('b');
    assert.equal(await room.getByRole('button', { name: 'Recording', exact: true }).getAttribute('aria-pressed'), 'true');
    await page.keyboard.press('n');
    await room.getByRole('button', { name: 'Stop playing' }).waitFor();
    await page.keyboard.press('n');
    await page.waitForTimeout(400);
    assert.ok(await page.evaluate(() => window.speakers()) < -70);
    assert.equal(await song(), before, 'listening and searching are no edits');

    // kept: one undo, on the track, in the library, in a script; and no recording, nor its name, goes with it
    await at('keep').click();
    const name = page.locator('.pl-pop input');
    assert.equal(await name.inputValue(), 'My nylon guitar');
    await name.fill('Attic guitar');
    await name.press('Enter');
    await room.getByText(/Kept as Attic guitar/).waitFor();
    await shot('kept');
    const kept = await page.evaluate(async () => {
      const t = window.S88.song.tracks.find((/** @type {Track} */ x) => x.patch?.name === 'Attic guitar');
      return { t: window.S88.song.tracks.indexOf(t), from: t.patch.from, user: window.S88L.user.patches.map((/** @type {{name:string}} */ p) => p.name), text: JSON.stringify(window.S88.song) };
    });
    assert.match(kept.from, /^Modelled from a recording of 5 notes, A2 to E4, starting from Nylon guitar$/);
    assert.ok(kept.user.includes('Attic guitar'));
    assert.ok(!/secret/.test(kept.text) && kept.text.length < before.length + 8000);
    assert.deepEqual(sent, [], 'nothing was sent');
    await page.evaluate((/** @type {number} */ t) => window.S88.liveNoteOn(t, 45, 100), kept.t);
    await page.waitForTimeout(400);
    assert.ok(await page.evaluate(() => window.speakers()) > -50, 'the engine plays it');
    await page.evaluate((/** @type {number} */ t) => window.S88.liveNoteOff(t, 45), kept.t);
    await page.evaluate(() => window.S88C.exec('edit.undo'));
    assert.equal(JSON.parse(await song())[0].tracks.some((/** @type {Track} */ t) => t.patch?.name === 'Attic guitar'), false);

    // a note is corrected by hand, and the microphone works
    await room.locator('.mf-note').nth(1).click();
    await room.getByRole('button', { name: 'A semitone higher' }).click();
    await state('s.notes[1].key === 51 && !s.made && s.start && !s.busy');
    await at('record').click();
    await room.getByRole('button', { name: /^Stop · (9|1\d)/ }).waitFor({ timeout: 30000 });
    await at('record').click();
    await state('!s.busy && s.start && s.notes.length !== 5');
    assert.deepEqual(await page.evaluate(() => [window.S88App.modelFrom.model?.name, window.S88App.modelFrom.notes.map((/** @type {{key:number}} */ n) => n.key)]), ['Cello', [43, 50, 57]]);
    // when the guess is not sure the page asks, with four to press, and pressing one is the answer
    await page.evaluate(() => { const s = window.S88App.modelFrom; s.chosen = false; s.guesses.forEach((/** @type {{p:number}} */ q, /** @type {number} */ i) => { q.p = 0.4 - i * 0.1; }); s.changed(); });
    assert.match(await says.innerText(), /Hard to tell/);
    await fits();
    await shot('unsure');
    const third = room.locator('.mf-tile').nth(2), name3 = await third.locator('b').innerText();
    await third.click();
    await state(`!s.busy && s.start && s.model.name === ${JSON.stringify(name3)}`);
    assert.doesNotMatch(await says.innerText(), /Hard to tell/);
    // Cornett and Melodic tom: shipped-engine fixtures, end-to-end guess, fit, keep, reopen after reload, play in song, undo, and wrong-instrument refusal
    if (width === 1366) {
      /** @param {ReturnType<typeof named>} m @param {{pos:number,posY?:number,posZ:number,damp?:number,cons?:number,fine?:number,env:Record<string, number>}} set */
      const patchWith = (m, set) => {
        const p = structuredClone(m.patch), { env, ...rest } = set;
        Object.assign(p.ops[0], rest);
        if (env) p.ops[0].env = { ...p.ops[0].env, ...env };
        return p;
      };
      const corRec = await recordEngine(patchWith(named('Cornett'), { pos: 68, posY: 58, posZ: 62, damp: 64, cons: 28, env: { a: 60 } }), [60, 64, 67, 72], { dur: 1.1, gap: 1.6 });
      const tomRec = await recordEngine(patchWith(named('Melodic tom'), { pos: 102, posZ: 34, fine: -35, env: { a: 0, d: 1800, s: 0, r: 900 } }), [45, 50, 55, 60], { dur: 1.2, gap: 1.7 });
      const corFile = { name: 'cornett.wav', mimeType: 'audio/wav', buffer: Buffer.from(writeWav(48000, corRec.x)) };
      const tomFile = { name: 'tom.wav', mimeType: 'audio/wav', buffer: Buffer.from(writeWav(48000, tomRec.x)) };
      /** @param {number} track @param {number} key @param {string} label */
      const playSaved = async (track, key, label) => {
        assert.ok(track >= 0, label + ' on track');
        await page.evaluate((/** @type {{t:number,k:number}} */ { t, k }) => window.S88.liveNoteOn(t, k, 100), { t: track, k: key });
        await page.waitForTimeout(350);
        assert.ok(await page.evaluate(() => window.speakers()) > -50, label + ' plays in song');
        await page.evaluate((/** @type {{t:number,k:number}} */ { t, k }) => window.S88.liveNoteOff(t, k), { t: track, k: key });
        await page.waitForTimeout(250);
      };
      /** @type {[string, typeof corFile, number, string][]} */
      const cases = [['Cornett', corFile, 64, 'Saved cornett'], ['Melodic tom', tomFile, 50, 'Saved tom']];
      for (const [label, f, key, savedName] of cases) {
        await room.locator('input[type=file]').setInputFiles(f);
        await state('!s.busy && (s.start || s.unsure())');
        if (await page.evaluate(() => window.S88App.modelFrom.unsure()))
          await room.locator('.mf-tile').filter({ hasText: label }).click();
        await state(`s.start && !s.busy && s.model?.name === ${JSON.stringify(label)}`);
        assert.equal(await page.evaluate(() => window.S88App.modelFrom.model.name), label);
        await fits();
        await at('make').click();
        await state('s.made');
        const nr = await page.evaluate(() => window.S88App.modelFrom.nearness());
        console.log(`1366 ${label}: held ${nr.was.toFixed(1)} dB -> ${nr.now.toFixed(1)} dB`);
        assert.ok(nr.now < nr.was * 0.5 && nr.now < 1.5, `${label}: ${nr.was} -> ${nr.now}`);
        await at('keep').click();
        const nm = page.locator('.pl-pop input');
        await nm.fill(savedName);
        await nm.press('Enter');
        await room.getByText(new RegExp(`Kept as ${savedName}`)).waitFor();
        const trIdx = await page.evaluate((/** @type {string} */ n) => window.S88.song.tracks.findIndex((/** @type {Track} */ t) => t.patch?.name === n), savedName);
        await playSaved(trIdx, key, savedName);
        await page.evaluate(() => window.S88C.exec('edit.undo'));
        assert.equal(await page.evaluate((/** @type {string} */ n) => window.S88.song.tracks.some((/** @type {Track} */ t) => t.patch?.name === n), savedName), false, savedName + ' undone');
      }
      // Reopen after full page reload: both saved user presets persist in IndexedDB and play in the song by their own sound.
      await page.reload();
      await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
      await page.evaluate(() => window.S88L.presetsReady('patches'));
      const reopened = await page.evaluate(() => window.S88L.user.patches.filter((/** @type {{name:string}} */ p) => p.name === 'Saved cornett' || p.name === 'Saved tom').map(p => ({ name: p.name, type: p.json?.patch?.ops?.[0]?.type, wave: p.json?.patch?.ops?.[0]?.wave, patch: p.json?.patch })));
      assert.equal(reopened.length, 2, 'both kept presets persist after reopen: ' + JSON.stringify(reopened));
      assert.ok(reopened.some((/** @type {{name:string,type:string,wave:number}} */ p) => p.name === 'Saved cornett' && p.type === 'BRASS' && p.wave === 5));
      assert.ok(reopened.some((/** @type {{name:string,type:string,wave:number}} */ p) => p.name === 'Saved tom' && p.type === 'PHYS' && p.wave === 45));
      for (const [, , key, savedName] of cases) {
        const idx = await page.evaluate((/** @type {string} */ n) => {
          const item = window.S88L.user.patches.find((/** @type {{name:string}} */ p) => p.name === n);
          window.S88App.addTrack({ name: n, mode: 0, patch: item.json.patch });
          return window.S88.song.tracks.findIndex((/** @type {Track} */ t) => t.patch?.name === n);
        }, savedName);
        await playSaved(idx, key, savedName);
      }
      // Wrong instrument: Cornett recording forced into Melodic tom reports a different sound.
      await room.locator('input[type=file]').setInputFiles(corFile);
      await state('!s.busy && (s.start || s.unsure())');
      await page.evaluate(() => window.S88C.exec('model.begin', { name: 'Melodic tom' }));
      await state("s.start && !s.busy && s.model?.name === 'Melodic tom'");
      await at('make').click();
      await state('s.made');
      assert.match(await says.innerText(), /different sound.*Try another instrument/);
    }
    // leaving ends everything
    await page.evaluate(() => window.S88Surface.page.enter('room:reference'));
    await page.waitForFunction(() => !window.S88App.modelFrom.room && window.workers === 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('model: all good');
} finally { await browser.close(); }
