// THE MANUAL'S EXAMPLES SHOW WHAT THEY MAKE, AND CAN BE TURNED: every kind of control is drawn and changes what its cell makes, and
// notes, steps, waves, effects, pictures and songs are drawn as such.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1440, height: 1000 } }), errors = []; p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
const CELLS = [['knob', 'use "widgets"\nlet a = knob("a", "Bright", 20, 127, 90)', '[role=slider]'], ['slider', 'use "widgets"\nlet a = slider("a", "Bright", 20, 127, 90)', '.pcsl [role=slider]'], ['toggle', 'use "widgets"\nlet a = toggle("a", "On", true)', '.doc-toggle'], ['choice', 'use "widgets"\nlet a = choice("a", "Which", ["One", "Two"], 0)', '.doc-choice button'], ['steps', 'use "widgets"\nlet a = steps("a", "Kick", [1, 0, 0, 0, 1, 0, 0, 0])', '.doc-grid button'],
  ['notes', 'let a = [{s: 0, n: 60, l: 4}, {s: 4, n: 64, l: 4}, {s: 8, n: 67, l: 8}]\na', '.pcview svg'], ['on and off', 'let a = [1, 0, 0, 1, 0, 0, 1, 0]\na', '.pcview .doc-step-cells']];
try {
  await p.goto(home('')); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.evaluate(async cells => { const box = document.createElement('div'), pl = document.querySelector('.pl'); box.id = 'cells'; box.style.cssText = 'position:fixed;inset:70px 40px 10px;overflow:auto;background:#fff;z-index:9999;columns:2;padding:14px'; box.innerHTML = cells.map(() => '<pre></pre>').join(''); pl.append(box); await window.S88Rooms.need('doc-cells-plane.js'); window.S88PlaneCells.dress(box, { name: 'a-test', md: cells.map(c => '```spl alone\n' + c[1] + '\n```').join('\n\n') }, window.S88Surface.page.g); }, CELLS);
  await p.waitForFunction(n => document.querySelectorAll('#cells .pcell').length === n, CELLS.length, { timeout: 20000 });
  for (const [i, [name, , want]] of CELLS.entries()) { const c = p.locator(`#cells [data-cell="a-test:${i}"]`); await c.locator('.pcrow button').first().click(); await c.locator(want).first().waitFor({ timeout: 30000 }).catch(async e => { throw new Error(name + ': ' + await c.innerText() + ' ' + e.message.slice(0, 80)); }); }
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/cells.png' });
  await p.evaluate(() => document.querySelector('#cells').remove());
  // in a chapter: a control turned while its song sounds, and the song goes on with it
  await p.evaluate(() => window.S88Surface.visit('manual.documents/in')); await p.locator('.pcell').first().waitFor(); const n = await p.locator('.pcell').count(); let drawn = 0, turned = 0;
  for (let i = 0; i < n; ++i) { const c = p.locator('.pcell').nth(i); await c.locator('.pcrow button').first().click(); await p.waitForFunction(i => { const c = document.querySelectorAll('.pcell')[i]; return !/Working/.test(c.innerText); }, i, { timeout: 30000 }); await p.waitForTimeout(250); drawn += await c.locator('.pcview > *').count(); turned += await c.locator('.pcturn > *').count(); if (await c.locator('.pcout.bad').count()) errors.push('documents ' + i + ': ' + await c.locator('.pcout').innerText()); }
  assert.deepEqual([drawn, turned], [2, 9], 'a staff, a wave and nine controls');
  const says = t => p.waitForFunction(t => [...document.querySelectorAll('.pcell .pcout')].some(x => x.textContent.includes(t)), t, { timeout: 30000 }); // (the cell below prints what the controls stand at)
  await says('switch true, choice 1'); await p.locator('.pcell .doc-toggle').click(); await says('switch false, choice 1'); await p.locator('.pcell .doc-choice button').nth(2).click(); await says('switch false, choice 2');
  await p.locator('.pcell .pcturn [role=slider]').first().focus(); await p.keyboard.press('ArrowRight'); await says('slider 41, '); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/chapter.png' });
  // tests in cells: each says what it came to, the one that listens to the engine too
  await p.evaluate(() => window.S88Surface.visit('manual.spl-tests/in'));
  await p.waitForFunction(() => /seven semitones/.test(document.querySelector('.pcell')?.textContent + document.querySelector('.pcell textarea')?.value));
  const tests = await p.locator('.pcell').count();
  for (let i = 0; i < tests; ++i) {
    await p.locator('.pcell').nth(i).locator('.pcrow button').first().click();
    await p.waitForFunction(i => /^ok {2}|FAIL/m.test(document.querySelectorAll('.pcell')[i].querySelector('.pcout')?.textContent || ''), i, { timeout: 60000 });
    assert.doesNotMatch(await p.locator('.pcell').nth(i).innerText(), /FAIL/);
  }
  assert.equal(tests, 8);
  assert.deepEqual(errors, []); console.log('ok: ' + drawn + ' drawings and ' + turned + ' controls in the chapter on cells');
} finally { await b.close(); }
process.exit(0);
