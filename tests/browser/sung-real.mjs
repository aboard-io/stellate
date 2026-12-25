// The note editor on the engine's own ear, with nothing made up: it finds the notes of the song's recording, and a note
// that was dragged is heard in the singer's voice, tuned, when it is let go (ui/daw-sung.js).
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const place = (p, i) => p.evaluate(i => { const A = window.S88App, c = window.S88C.ctx(), t = window.S88.song.tracks.findIndex(q => q.mode === 4), x = window.S88.song.tracks[t].clips[0], n = x.sung.notes[i], q = A.sung.spans(x, A.sung.geo(c, x), n)[0], cv = document.querySelector('.room .sung .neg'), r = cv.getBoundingClientRect(), s0 = Math.floor(x.at / 16) * 16, end = Math.ceil((A.sung.geo(c, x).end - 1e-6) / 16) * 16, k = r.width / (end - s0), keys = [...document.querySelectorAll('.room .sung .nekey')], N = window.S88Sung, p0 = N.pitch(n), row = keys.find(e => e.getAttribute('aria-label') === window.S88MusicLabels.noteName(Math.round(p0))).getBoundingClientRect(); return { x0: r.left + (q[0] - s0) * k, x1: r.left + (q[1] - s0) * k, x: r.left + ((q[0] + q[1]) / 2 - s0) * k, y: row.top + row.height / 2 - (p0 - Math.round(p0)) * row.height, h: row.height, step: k }; }, i);
const show = async (p, i) => { const q = await place(p, i); await p.evaluate(q => { const e = document.querySelector('.room .sung'), r = e.getBoundingClientRect(); e.scrollLeft += q.x - (r.left + r.width / 2); e.scrollTop += q.y - (r.top + r.height / 2); }, q); await p.waitForTimeout(80); return place(p, i); };

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 400)));
await p.addInitScript(() => {
  // every recorded sound that is played: how long after the hand let go, how long it is, and its loudest sample
  window.heard = [];
  addEventListener('pointerup', () => { window.letGo = performance.now(); }, true);
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) {
    const x = this.buffer?.getChannelData(0);
    if (x) window.heard.push({ after: performance.now() - window.letGo, secs: this.buffer.duration, top: x.reduce((m, v) => Math.max(m, Math.abs(v)), 0) });
    return start.apply(this, a);
  };
});
try {
  await p.goto(home());
  await p.waitForFunction(() => window.S88Surface?.whole && window.S88.takes.some(t => t.frames > 0), null, { timeout: 90000 });
  const count = await p.evaluate(async () => {
    const s = window.S88.song, t = s.tracks.findIndex(q => q.mode === 4 && q.clips?.length), media = s.tracks[t].clips[0].media;
    window.S88Doc.dispatch([window.S88Ops.set(['tracks', t, 'clips'], [{ media, at: 16, from: 0, len: 44100 * 10, lock: 0, name: 'Verse' }])], { label: 'TEST' });
    window.S88Surface.page.g.U.t = t;
    await window.S88C.exec('sung.find', { t, k: 0 });
    return window.S88.song.tracks[t].clips[0].sung.notes.length;
  });
  assert(count > 5, 'notes found: ' + count);
  await p.waitForTimeout(400);
  await p.evaluate(() => { const t = window.S88Surface.page.g.U.t; window.S88Surface.page.g.settle(`t${t}.c0`); });
  await p.locator('.room .sung .neg').waitFor();
  await p.waitForTimeout(800);
  // the longest of the first notes, moved up a little by a hand
  const i = await p.evaluate(() => {
    const x = window.S88.song.tracks[window.S88Surface.page.g.U.t].clips[0], list = x.sung.notes.slice(0, 12);
    return list.reduce((m, n, k) => (n.b - n.a > list[m].b - list[m].a ? k : m), 0);
  });
  const q = await show(p, i);
  await p.mouse.move(q.x, q.y); await p.mouse.down();
  await p.mouse.move(q.x, q.y - q.h * 2, { steps: 8 });
  await p.waitForTimeout(150);
  await p.evaluate(() => { window.heard.length = 0; });
  await p.mouse.up();
  await p.waitForTimeout(1200);
  const heard = await p.evaluate(() => window.heard);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/sung-real.png' });
  assert.equal(heard.length, 1, 'the note is heard once: ' + JSON.stringify(heard));
  assert(heard[0].top > 0.005 && heard[0].secs <= 0.601 && heard[0].after <= 600, JSON.stringify(heard));
  console.log(`ok   ${count} notes found; the dragged one is heard ${Math.round(heard[0].after)} ms after it is let go`);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
