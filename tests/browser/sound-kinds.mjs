// The six kinds of sound at the start of a track's sound row: each press changes the kind, sounds, keeps the notes and is one
// undo step; the menu has that kind's sounds; the row holds its buttons at every width.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1360, height: 900 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300))); p.setDefaultTimeout(15000);
const HAS = { NEURON: 'Woodwind', CUBE: 'Cubes', SAMPLE: 'General MIDI', AUDIO: 'Found', STUDIO: 'Racks', VOICE: 'Engines' };
try {
  await p.goto(studio()); await p.waitForFunction(() => window.S88SplHome?.ui.ready && document.querySelector('.row-track'), null, { timeout: 60000 });
  const ti = await p.evaluate(() => window.S88.song.tracks.findIndex(t => t.mode === 0));
  await p.goto(studio('#/?rows=' + (ti + 1) + '.sound')); await p.reload(); await p.waitForFunction(() => window.S88SplHome?.ui.ready && document.querySelector('.raw-kinds'), null, { timeout: 60000 });
  const at = () => p.evaluate(t => ({ kind: window.S88SoundKinds.kindOf(window.S88.song, t), notes: JSON.stringify(window.S88.song.tracks[t].patterns), steps: window.S88Doc.history.length }), ti);
  const btn = k => p.locator('[data-sound-kind=' + k + ']'), lit = k => p.waitForFunction(k => document.querySelector('[data-sound-kind=' + k + ']').getAttribute('aria-pressed') === 'true', k);
  const first = await at(), order = Object.keys(HAS).filter(k => k !== first.kind).concat(first.kind);
  for (const k of order) {
    const was = await at(); await btn(k).click(); await lit(k); const now = await at();
    assert.equal(now.kind, k); assert.equal(now.notes, first.notes, k + ' keeps the notes'); assert.equal(now.steps, was.steps + 1, k + ' is one step');
    assert.equal(await p.locator('.raw-kinds [aria-pressed=true]').count(), 1);
    await p.locator('[data-raw-menu=track_inst]').click(); await p.locator('.raw-menu-col').getByText(HAS[k]).first().waitFor(); await p.keyboard.press('Escape');
    if (k === 'AUDIO') continue; // (its clips are heard with the song)
    await p.waitForTimeout(400); await p.evaluate(t => window.S88SplHome.act({ do: 'preview_note', track: t, pitch: 60, ms: 900 }), ti);
    await p.waitForFunction(t => window.S88.meters[t] > 0.0005, ti).catch(() => assert.fail(k + ' is silent')); await p.waitForTimeout(700);
  }
  await p.keyboard.press('Escape'); await p.evaluate(() => window.S88Doc.undo()); await lit(order.at(-2));
  for (const [width, height] of [[1360, 900], [1024, 768], [390, 844]]) {
    await p.setViewportSize({ width, height }); await p.waitForTimeout(500);
    assert.deepEqual(await p.locator('.raw-kinds button').evaluateAll(l => l.filter(x => x.scrollWidth > x.clientWidth).map(x => x.textContent)), [], 'cut at ' + width);
  }
  assert.deepEqual(errors, []); console.log('the kinds of sound: ok');
} finally { await b.close(); }
