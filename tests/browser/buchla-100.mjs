// BUCHLA 100: the cabinet's panels hold what is on them, at 1440 and at 390 px; its plates answer to where they are touched and
// can be slid along; START runs the clock and the stages light; a stage held stays; cords by hand and by keyboard; a turn
// printed, kept as notes and kept as a loop; another patch picked.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, studio } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
const page = async (width, height) => { const p = await b.newPage({ viewport: { width, height } }); p.setDefaultTimeout(15000); p.on('pageerror', e => errors.push(e.message)); await p.goto(studio('#/open/lab/buchla-100')); await p.locator('.hp-plate').first().waitFor(); await p.waitForFunction(() => !S88RackStudio.state.busy && S88RackStudio.state.rack3); return p; };
/** what stands over its panel's edge or on another control, and the page's own width */
const faults = p => p.evaluate(() => { const out = [], hit = (a, c) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1;
  const panels = [...document.querySelectorAll('.rk-mod')].map(m => [m.dataset.rkModule, m, m.getBoundingClientRect()]);
  for (const [n, m, r] of panels) { for (const [o, , q] of panels) if (n < o && hit(r, q)) out.push(n + ' on ' + o);
    for (const e of m.querySelectorAll('.pt-ink path, .hp-stage, .hp-plate, .rk-jack i')) { const q = e.getBoundingClientRect(); if (q.width && (q.left < r.left - 1 || q.right > r.right + 1 || q.top < r.top - 1 || q.bottom > r.bottom + 1)) out.push(n + ' spills ' + (e.className.baseVal || e.className)); }
    const parts = [...m.querySelectorAll('.hp-stage, .hp-plate, .rk-jack i')].map(e => e.getBoundingClientRect()); parts.forEach((x, i) => parts.slice(i + 1).forEach(y => { if (hit(x, y)) out.push(n + ' parts meet'); })); }
  const c = document.querySelector('.rk-case').getBoundingClientRect(); if (c.right > innerWidth + 1) out.push('the case is wider than the page'); if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways'); return out; });
try {
  { const p = await page(390, 844); assert.deepEqual(await faults(p), []); await p.close(); }
  const p = await page(1440, 1250), key = () => p.evaluate(() => S88RackStudio.state.key), press = name => p.locator('.b1').getByText(name, { exact: true }).click();
  const jack = (m, n, d) => p.evaluate(([m, n, d]) => { const j = S88RackStudio.state.rack3.modules.find(q => q.name === m).jacks.find(q => q.name === n && q.dir === d); return `[data-rk-jack="${d}|${j.node}|${j.port}"]`; }, [m, n, d]);
  const cables = () => p.evaluate(() => S88RackStudio.state.rack3.cables.map(c => c.a + ' ' + c.from.name + ' > ' + c.b + ' ' + c.to.name));
  assert.deepEqual(await faults(p), []);
  // the plates
  await p.evaluate(() => { window.sent = []; const m = S88Web.midi; S88Web.midi = (...a) => { window.sent.push(a); m(...a); }; });
  const at = async (i, y) => { const r = await p.locator('.hp-plate').nth(i).boundingBox(); return [r.x + r.width / 2, r.y + r.height * y]; };
  await p.mouse.move(...await at(0, 0.8)); await p.mouse.down(); assert.equal(await key(), 48);
  const low = await p.evaluate(() => window.sent.at(-1)[1]); await p.mouse.move(...await at(0, 0.1), { steps: 4 }); assert(await p.evaluate(() => window.sent.at(-1)[1]) > low + 60, 'higher on the plate is harder');
  await p.mouse.move(...await at(4, 0.3), { steps: 12 }); assert.equal(await key(), 52); assert.equal(await p.locator('.hp-plate.is-under').count(), 1);
  await p.mouse.up(); assert.equal(await key(), 0); assert.equal(await p.locator('.is-under').count(), 0); assert.equal(await p.evaluate(() => window.sent.at(-1)[1]), 0);
  // the clock, and its stages in turn
  const lit = () => p.evaluate(() => [...document.querySelectorAll('[data-rk-stage]')].filter(e => e.querySelector('.is-lit, .is-on, [style*="--v:1"], [style*="--v: 1"]')).map(e => +e.dataset.rkStage));
  await p.locator('[data-rk-act="run"]').click(); const seen = new Set(); for (let i = 0; i < 60; ++i) { for (const s of await lit()) seen.add(s); await p.waitForTimeout(50); } assert(seen.size >= 6, 'the stages light in turn: ' + [...seen]);
  const three = await p.locator('[data-rk-stage="3"]').boundingBox(), steps = await p.evaluate(() => JSON.stringify(S88.song.micro)); await p.mouse.move(three.x + 15, three.y + 15); await p.mouse.down(); await p.waitForTimeout(900);
  const stay = new Set(); for (let i = 0; i < 16; ++i) { for (const s of await lit()) stay.add(s); await p.waitForTimeout(50); } assert.deepEqual([...stay], [3], 'a stage held stays'); await p.mouse.up(); assert.equal(await p.evaluate(() => JSON.stringify(S88.song.micro)), steps, 'and leaves the song as it was');
  await p.locator('[data-rk-act="run"]').click(); assert.equal(await key(), 0);
  // cords: by hand, by keyboard, and undone
  const n = (await cables()).length, noise = await jack('165 RANDOM', 'NOISE', 'out'), three3 = await jack('106 MIXER', 'IN 3', 'in'), mid = async q => { const r = await p.locator(q + ' i').boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  await p.mouse.move(...await mid(noise)); await p.mouse.down(); await p.mouse.move(...await mid(three3), { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(200); assert((await cables()).includes('165 RANDOM NOISE > 106 MIXER IN 3'));
  await p.locator(await jack('140 CLOCK', 'ODD', 'out')).focus(); await p.keyboard.press('Enter'); await p.locator(await jack('123 SEQUENCER', 'RESET', 'in')).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(200); assert((await cables()).includes('140 CLOCK ODD > 123 SEQUENCER RESET'));
  for (let i = 0; i < 2; ++i) await p.click('[data-rk-act="undo"]'); assert.equal((await cables()).length, n);
  // a turn: printed, kept as a loop, kept as notes
  const [file] = await Promise.all([p.waitForEvent('download'), press('Print WAV')]), data = readFileSync(await file.path()); assert.equal(data.toString('ascii', 0, 4), 'RIFF'); assert.equal(data.readUInt32LE(4) + 8, data.length);
  let top = 0; for (let i = 44; i + 1 < data.length; i += 2) top = Math.max(top, Math.abs(data.readInt16LE(i))); assert(top > 1500 && top < 32700, 'heard, unclipped: ' + top);
  await p.getByLabel('Loop name').fill('Tin'); await press('Keep loop'); await p.waitForFunction(() => S88Workshop.takes.length === 1); assert.equal(await p.evaluate(() => S88Workshop.takes[0].data.length), Math.round(48000 * 240 / 112));
  await press('Keep notes'); await p.waitForFunction(() => S88.song.tracks.some(t => t.patterns.some(q => q.name === 'HUNDRED' && q.notes.length === 8)));
  // another patch
  await p.evaluate(async () => { location.hash = '#/open/lab/buchla-100'; }); await p.locator('.hp-plate').first().waitFor();
  await p.evaluate(async () => { await S88RackStudio.mountRack('hundred-uplink'); S88RackStudio.refresh(); }); await p.waitForFunction(() => S88RackStudio.state.rack === 'hundred-uplink'); assert.equal(await p.locator('.hp-plate').first().getAttribute('data-rk-key'), '33'); assert.deepEqual(await faults(p), []);
  assert.deepEqual(errors, []); console.log('the Hundred: panels, plates, clock, stages, cords, prints OK');
} catch (e) { console.log(errors); throw e; } finally { await b.close(); }
