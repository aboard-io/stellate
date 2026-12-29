// A sound file dropped on the plane: on a bar it is a recording there, on a new row or on a row of recordings; on a pad's card it is
// the pad's sample; on a pitched sound's card the sound plays it; each is one step of undo, a mark says where it will land, and a
// file that can't be read is named. Then River's voice: it comes with the program, is heard in the song, and has its name in the text.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const rate = 44100, n = rate * 3, wav = Buffer.alloc(44 + n * 2);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round(Math.sin(i / rate * 2 * Math.PI * 220) * 20000), 44 + i * 2);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errors = []; p.on('pageerror', e => errors.push(String(e.stack || e)));
  await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole && !window.S88Takes.lost().length, null, { timeout: 60000 });
  const ev = (f, a) => p.evaluate(f, a), json = () => ev(() => JSON.stringify(window.S88.song)), first = await json(), steps = () => ev(() => window.S88Doc.history.length), undo = async () => { await ev(() => window.S88Doc.undo()); assert.equal(await json(), first, 'one undo takes it all off'); };
  // Notices share one display with the engine's memory and take updates.
  // Observe each actual notice, even if another arrives before the next paint.
  await ev(() => {
    /** @type {string[]} */
    const list = [];
    Reflect.set(window, 'dropNotices', list);
    new MutationObserver(changes => {
      for (const change of changes) for (const el of change.addedNodes)
        if (el instanceof Element && el.matches('.say:not(.newer)')) list.push(el.textContent || '');
    }).observe(document.body, { childList:true });
  });
  /** files held over a point, and let go when `go`. The mark's words */
  const drag = (files, x, y, go = true) => ev(([l, x, y, go]) => { const list = Reflect.get(window, 'dropNotices'); if (go && Array.isArray(list)) list.length = 0; const d = new DataTransfer(); for (const [name, type, b] of l) d.items.add(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], name, { type })); const el = document.elementFromPoint(x, y), at = { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: d }; el.dispatchEvent(new DragEvent('dragover', at)); const m = document.querySelector('.dropmark b'), says = m && m.textContent; if (go) el.dispatchEvent(new DragEvent('drop', at)); return says; }, [files.map(([a, t, b]) => [a, t, b.toString('base64')]), x, y, go]);
  const TONE = ['My tone.wav', 'audio/wav', wav], BAD = ['Broken.mp3', 'audio/mpeg', Buffer.from('no sound at all')], said = re => p.waitForFunction((/** @type {string} */ s) => { const list = Reflect.get(window, 'dropNotices'); return Array.isArray(list) && list.some((/** @type {string} */ text) => new RegExp(s).test(text)); }, re, { timeout: 15000 });
  /** a place of the page: by its row and bar, or the middle of a card of the sound that is open */
  const spot = (t, bar) => ev(([t, bar]) => { const e = document.querySelector(`.surface .track[data-t="${t}"]`); e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), one = (r.width - 52) / window.S88Surface.page.g.bars(); return [r.left + (bar - 0.5) * one, r.top + r.height / 2]; }, [t, bar]);
  const card = async id => { await ev(i => window.S88Surface.visit(i), id); await p.waitForTimeout(500); return ev(i => {
    const [, pad] = /\.pad(\d+)$/.exec(i) || [], e = pad ? document.querySelector(`.draw [data-k="pad${pad}"]`) : document.querySelector('.draw [data-card^="model"], .draw [data-card]'), r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  // ---- on a bar beside the song: a new row
  await ev(() => { window.S88Surface.page.g.U.t = 0; window.S88Surface.visit('song', 0); }); await p.waitForTimeout(600);
  let [x, y] = await spot(1, 21); assert.equal(await drag([TONE], x, y, false), 'Bar 21, a new row'); assert.equal(await json(), first, 'only held: nothing changes'); let was = await steps();
  await drag([TONE, BAD, TONE], x, y); await said('can.t read Broken.mp3'); assert.equal(await p.locator('.dropmark').count(), 0);
  let r = await ev(() => { const s = window.S88.song, t = s.tracks.at(-1); return [s.tracks.length, t.mode, t.name, t.clips.map(c => [c.at, c.name])]; }); assert.deepEqual(r, [10, 4, 'My tone', [[320, 'My tone'], [352, 'My tone']]]); assert.equal(await steps(), was + 1); await undo();
  // ---- on a row of recordings: that row
  await ev(() => { const V = window.S88Surface; V.visit('t8.c0', 0); }); await p.waitForTimeout(600); [x, y] = await spot(8, 1); assert.equal(await drag([TONE], x, y, false), 'Bar 1, Voice');
  await drag([TONE], x, y); await said('My tone starts at bar 1'); r = await ev(() => { const s = window.S88.song; return [s.tracks.length, s.tracks[8].clips.length, s.tracks[8].clips.some(c => c.at === 0 && c.name === 'My tone')]; }); assert.deepEqual(r, [9, 16, true]); await undo();
  // ---- on a pad's card: its sample, and only that
  [x, y] = await card('t0.pad1'); assert.equal(await drag([TONE], x, y, false), 'Snare, as its sample'); await drag([TONE], x, y); await said('My tone is on'); r = await ev(() => window.S88.song.tracks[0].kit[1].ops.filter(o => o.type !== 'OFF').map(o => [o.type, window.S88.samples[o.sample].name])); assert.deepEqual(r, [['SAMPLE', 'MY TONE']]); await undo();
  // ---- on a pitched sound's card
  [x, y] = await card('t2.sound'); assert.equal(await drag([TONE], x, y, false), 'Keys plays it'); await drag([TONE], x, y); await said('Keys plays My tone'); r = await ev(() => window.S88.song.tracks[2].patch.ops.filter(o => o.type !== 'OFF').map(o => [o.type, window.S88.samples[o.sample].name])); assert.deepEqual(r, [['SAMPLE', 'MY TONE']]); await undo();
  // ---- nothing but a file that can't be read
  was = await steps(); await drag([BAD], x, y); await said('^Stellate can.t read Broken.mp3$'); assert.equal(await steps(), was); assert.equal(await json(), first);

  // ---- River's voice: here from the start, in the sound of the song, named in its text, and never kept in the browser's storage
  assert.deepEqual(await ev(() => { const t = window.S88.takes.find(q => q.id === 900001); return [t.name, t.rate, t.frames > 44100 * 10]; }), ['To the River', 44100, true]);
  assert.match(await ev(() => window.S88SongSpl.write(window.S88.song)), /recording: "to-the-river"/); assert.equal(await ev(async () => (await window.S88Takes.kept()).has(900001)), false);
  const loud = await ev(async () => { for (let t = 0; t < 8; t++) window.S88C.exec('track.mute', { t }); const f = await window.S88ExportPage.run({ range: 'bars', from: 1, to: 2, tail: 0, format: '16', rate: 44100 }, { keep: true }), v = new DataView(await f.blob.arrayBuffer()); let e = 0, k = 0; for (let i = 44; i + 1 < v.byteLength; i += 2, k++) e += (v.getInt16(i, true) / 32768) ** 2; for (let t = 0; t < 8; t++) window.S88C.exec('track.mute', { t }); return Math.sqrt(e / k); }); assert.ok(loud > 0.03, 'the voice is in the exported sound: ' + loud);
  // (another song open: a deck, a file and a copy are still given it)
  assert.equal(await ev(async () => (await window.S88.audioOut([900001]))[0].name), 'To the River');
  // ---- the library's Listen has an engine of its own, and the voice in it
  const heard = await ev(async () => { const a = window.S88Audition.player(), s = structuredClone(window.S88.song); for (let t = 0; t < 8; t++) s.tracks[t].mute = 1; await a.play('river', s); let most = 0; for (let i = 0; i < 40 && most < 0.02; i++) { await new Promise(q => setTimeout(q, 100)); most = Math.max(most, a.peak()); } a.end(); return most; }); assert.ok(heard > 0.02, 'the voice is heard before the song is opened: ' + heard);
  assert.deepEqual(errors, []); console.log('drop audio: a bar, a row, a pad and a sound take a file, each undone in one step; River\'s voice is in the song');
} finally { await browser.close(); }
