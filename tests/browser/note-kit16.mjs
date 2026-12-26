// The note editor on a drum kit of 16 pads: a row a pad with the kit's own names, a hit put and moved on the rows past the
// eighth; a kit of 8 keeps its eight rows.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { whole } from './room.mjs';
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 } }), errors = [];
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300))); p.setDefaultTimeout(15000);
try {
  await p.goto(home()); await whole(p); await p.evaluate(() => { window.S88Surface.visit('song', 0); }); await p.waitForTimeout(500);
  const ti = await p.evaluate(() => window.S88.song.tracks.findIndex(t => t.mode === 3)), k = n => p.locator(`[data-k="${n}"]:visible`).first();
  const open = async n => { await p.evaluate(({ ti, n }) => { const M = window.S88, O = window.S88Ops, at = ['tracks', ti], g = window.S88Surface.page.g;
    window.S88Doc.dispatch([O.set(at.concat('kit'), Array.from({ length: n }, (_, k) => M.patch({ name: 'VOICE ' + (k + 1), note: 36 + k }))), O.set(at.concat('padMute'), 0), O.set(at.concat('patterns'), [M.newPattern('A', 16)]),
      ...M.song.scenes.map((s, i) => O.set(['scenes', i, 'pats'], s.pats.map((x, t) => t === ti ? 0 : x)))], { label: 'A KIT' }); g.U.t = ti; g.U.k = 0; g.U.tab = 'notes'; g.U.shut = false; g.paint(); }, { ti, n }); await p.waitForTimeout(500); };
  const names = () => p.locator('.nerow [data-k^=row]:not([data-k^=rowmenu]):visible').allTextContents(), notes = async () => (await p.evaluate(ti => window.S88.song.tracks[ti].patterns[0].notes.map(n => [n.s, n.n]), ti)).sort((a, b) => a[0] - b[0]);
  await open(16); const rows = await names(); assert.equal(rows.length, 16, 'a row a pad'); assert.match(rows[15], /VOICE 16/i);
  // a page that is drawn again in the very frame of a scroll keeps the scroll: the next press is on the row one sees
  const kept = await p.evaluate(async () => { const roll = () => document.querySelector('.roll'); roll().scrollTop = 150; window.S88Surface.page.g.paint(); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); return roll().scrollTop; });
  assert.equal(kept, 150, 'where the notes are scrolled to is kept');
  // a place: the middle of a step, level with its pad's name
  const at = async (pad, step) => { const name = k('row' + pad); await p.evaluate(q => { /* (found and scrolled to in one go: the page may be drawn again between two) */ document.querySelector(q).scrollIntoView({ block: 'center' }); }, `.roll [data-k=row${pad}]`); await p.waitForTimeout(150); const r = await name.boundingBox(), g = await k('roll').boundingBox(); return [g.x + (step + 0.5) * g.width / 16, r.y + r.height / 2]; };
  await k('tool:Pencil').click();
  for (const [pad, step] of [[15, 4], [8, 2]]) { await p.mouse.click(...await at(pad, step)); await p.waitForTimeout(250); }
  assert.deepEqual(await notes(), [[2, 8], [4, 15]], 'a hit on pad 9 and one on pad 16');
  await k('tool:Pointer').click(); await at(10, 2); // (both rows in view at once)
  const from = [...await at(10, 2)], to = [...from], y = async n => { const r = await k('row' + n).boundingBox(); return r.y + r.height / 2; }; from[1] = await y(8); to[1] = await y(12); await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move(...to, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  assert.deepEqual(await notes(), [[2, 12], [4, 15]], 'dragged to pad 13');
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  await open(8); assert.equal((await names()).length, 8, 'a kit of 8: eight rows');
  assert.deepEqual(errors, []); console.log('a kit of 16 in the note editor: ok');
} finally { await b.close(); }
