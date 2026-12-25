// Cords in the racks by hand: a cable in hand lights every jack it fits; an output goes into its own module's input; several in one jack
// share an adapter, each pulled by its own end; OUT is stereo; every hole is in the middle of its ring; a readout keeps its unit still.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const b = await chromium.launch(); try {
  const errors = [], p = await room(b, 'rack:cabinet-55', { errors, viewport: { width: 1600, height: 1000 } }); p.setDefaultTimeout(30000);
  const open = async id => { await p.enter('rack:' + id); await p.waitForFunction(() => document.querySelector('.rk-mod') && !S88RackStudio.state.busy); await p.waitForTimeout(400); };
  const jack = (m, n, d) => p.evaluate(([m, n, d]) => { const x = S88RackStudio.state.rack3.modules.find(q => q.name === m), j = x.jacks.find(q => q.name === n && q.dir === d); return `[data-rk-jack="${d}|${j.node}|${j.port}"]`; }, [m, n, d]);
  const cables = () => p.evaluate(() => S88RackStudio.state.rack3.cables.map(c => c.a + ' ' + c.from.name + ' > ' + c.b + ' ' + c.to.name)), mid = async q => { const r = await p.locator(q + ' i').boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const drag = async (a, c, look) => { await p.locator(a).evaluate(e => e.scrollIntoView({ block: 'center', inline: 'center' })); await p.waitForTimeout(100); const [x, y] = await mid(a), [u, v] = await mid(c); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 20, y + 20, { steps: 3 }); if (look) await look(); await p.mouse.move(u, v, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(200); };
  await open('cabinet-55'); const sq = await jack('901 LFO', 'SQUARE', 'out'), rate = await jack('901 LFO', 'RATE CV', 'in'), n = (await cables()).length;
  await drag(sq, rate, async () => { const s = await p.evaluate(() => { const l = [...document.querySelectorAll('.rk-jack')]; return { open: l.filter(e => e.classList.contains('is-open')).length, ins: l.filter(e => e.classList.contains('is-in')).length, outs: l.filter(e => e.classList.contains('is-out') && e.classList.contains('is-open')).length }; }); assert.equal(s.open, s.ins, 'every input is lit'); assert.equal(s.outs, 0); });
  assert((await cables()).includes('901 LFO SQUARE > 901 LFO RATE CV'), 'patched to itself'); assert.equal(await p.locator('.is-open').count(), 0, 'the lights go out');
  // three more into the same jack: one adapter, four ends, each its own
  for (const o of ['SAWTOOTH', 'TRIANGLE', 'SINE']) await drag(await jack('901 LFO', o, 'out'), rate); assert.equal((await cables()).length, n + 4); const tails = p.locator(`.rk-tail[data-rk-of="${rate.slice(15, -2)}"]`); assert.equal(await tails.count(), 4); assert.equal(await p.locator(`.rk-ad-grip[data-rk-of="${rate.slice(15, -2)}"]`).count(), 1);
  await tails.nth(1).focus(); await p.keyboard.press('Delete'); await p.waitForTimeout(200); assert.equal(await tails.count(), 3); assert((await cables()).includes('901 LFO SQUARE > 901 LFO RATE CV'));
  { const r = await tails.first().boundingBox(); await p.mouse.move(r.x + 8, r.y + 8); await p.mouse.down(); await p.mouse.move(r.x + 8, r.y + 60, { steps: 4 }); const [x, y] = await p.place(() => { const r = document.querySelector('[data-rk-title="903A NOISE"]').getBoundingClientRect(); return [r.x + 20, r.y + 15]; }); await p.mouse.move(x, y, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(200); assert.equal((await cables()).length, n + 2, 'an end pulled out and let go'); }
  for (let i = 0; i < 6; ++i) await p.page.getByRole('button', { name: 'Undo', exact: true }).click(); assert.equal((await cables()).length, n, 'each a step of undo');
  // OUT: both sides, and one cord into it goes to both
  assert.deepEqual(await p.evaluate(() => S88RackStudio.state.rack3.modules.find(m => m.name === 'OUT').jacks.map(j => j.name)), ['L', 'R']); assert.equal(await p.locator('.rk-ad.is-both').count(), 1);
  // the holes and their rings; the values
  for (const id of ['west-cabinet', 'cabinet-55', 'eurorack']) { await open(id); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.rk-jack i')].filter(i => { const a = i.getBoundingClientRect(), r = i.closest('.rk-row > span, .rk-cell').getBoundingClientRect(); return Math.abs(a.left + a.width / 2 - r.left - r.width / 2) > 0.6; }).length), 0, id + ': a hole off its ring'); }
  assert.deepEqual(await p.evaluate(() => { const T = S88Type, unit = t => { const el = document.createElement('div'); el.className = 'pt-ctl'; el.dataset.says = '40,20'; el.innerHTML = '<svg><path class="pt-says"/></svg>'; Object.defineProperty(el, 'offsetWidth', { value: 80 }); S88Parts.write(el, t); return Math.max(...[...el.querySelector('path').getAttribute('d').matchAll(/(-?[\d.]+),-?[\d.]+/g)].map(m => +m[1])).toFixed(2); }; return [...new Set(['1.11 Hz', '8.88 Hz', '10.1 Hz', '99.9 Hz', '100 Hz', '888 Hz'].map(unit))].length; }), 1, 'the unit stays where it is');
  assert.deepEqual(errors, []); console.log('the cords: OK');
} finally { await b.close(); }
