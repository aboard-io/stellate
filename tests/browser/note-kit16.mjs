// The note editor on a drum kit of 16 pads: a row a pad with the kit's own names, a hit put, muted and moved on the rows past
// the eighth; a kit of 8 keeps its eight rows.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300))); p.setDefaultTimeout(15000);
try {
  await p.goto(studio()); await p.waitForFunction(() => window.S88SplHome?.ui.ready && document.querySelector('.row-track'), null, { timeout: 60000 });
  const ti = await p.evaluate(() => window.S88.song.tracks.findIndex(t => t.mode === 3));
  const open = n => p.evaluate(({ ti, n }) => { const M = window.S88, O = window.S88Ops, at = ['tracks', ti];
    window.S88Doc.dispatch([O.set(at.concat('kit'), Array.from({ length: n }, (_, k) => M.patch({ name: 'VOICE ' + (k + 1), note: 36 + k }))), O.set(at.concat('padMute'), 0), O.set(at.concat('patterns'), [M.newPattern('A', 16)]),
      ...M.song.scenes.map((s, i) => O.set(['scenes', i, 'pats'], s.pats.map((x, t) => t === ti ? 0 : x)))], { label: 'A KIT' }); }, { ti, n });
  const rows = () => p.locator('#ne-grid .ne-row.drum'), notes = () => p.evaluate(ti => window.S88.song.tracks[ti].patterns[0].notes.map(n => [n.s, n.n]), ti);
  await open(16); await p.goto(studio('#/?over=notes/1/' + (ti + 1) + '/1')); await p.waitForSelector('#ne-grid .ne-row.drum'); await p.waitForTimeout(500);
  if (await rows().count() !== 16) { await open(16); await p.waitForTimeout(700); }
  assert.equal(await rows().count(), 16, 'a row a pad'); assert.match(await rows().nth(15).getAttribute('aria-label'), /VOICE 16/);
  const grid = async (row, step) => { await rows().nth(row).scrollIntoViewIfNeeded(); const r = await rows().nth(row).boundingBox(), h = await p.locator('#ne-grid .ne-step-num').nth(step).boundingBox(); return [h.x + h.width / 2, r.y + r.height / 2]; };
  for (const [row, step] of [[15, 4], [8, 2]]) { const [x, y] = await grid(row, step); await p.mouse.click(x, y); await p.waitForTimeout(250); }
  assert.deepEqual((await notes()).sort((a, b) => a[0] - b[0]), [[2, 8], [4, 15]], 'a hit on pad 9 and one on pad 16');
  const from = await grid(8, 2), to = await grid(12, 2); await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move(...to, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  assert.deepEqual((await notes()).sort((a, b) => a[0] - b[0]), [[2, 12], [4, 15]], 'dragged to pad 13');
  await rows().nth(15).locator('.p-btn.t-red').click(); assert.equal(await p.evaluate(ti => window.S88.song.tracks[ti].padMute, ti), 1 << 15, 'pad 16 muted');
  await p.screenshot({ path: process.env.SHOT || 'build/note-kit16.png' });
  await open(8); await p.waitForTimeout(700); assert.equal(await rows().count(), 8, 'a kit of 8: eight rows');
  assert.deepEqual(errors, []); console.log('a kit of 16 in the note editor: ok');
} finally { await b.close(); }
