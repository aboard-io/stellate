// Write, in the note editor (ui/daw-note-write.js): a piece in 3/4 begun, written in its lines and by what is offered, a line that
// is wrong, a command found by its own words. At a desk and on a phone. SHOTS=dir keeps pictures
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch(), errors = [];
try {
  for (const phone of [false, true]) {
    const c = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const p = await c.newPage(), why = phone ? 'phone: ' : 'desk: ';
    p.on('pageerror', e => errors.push(why + String(e.stack).slice(0, 400)));
    await p.goto(home('#t2.notes'));
    await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
    const k = q => p.locator(`[data-k="${q}"]:visible`).first(), rest = (ms = 350) => p.waitForTimeout(ms), shot = async n => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${phone ? 'phone' : 'desk'}-${n}.png` }); };
    const tap = async q => { if (phone) await k(q).tap(); else await k(q).click(); await rest(); };
    const type = async (q, text) => { await k(q).fill(text); await k(q).press('Enter'); await rest(500); };
    const bars = h => p.evaluate(h => { const Q = window.S88Piece, s = window.S88.song; return Q.notes(s, Q.hands(s, 0)[h], 0, Q.long(s)).length; }, h);
    await p.evaluate(async () => { await window.S88C.run('score.begin', { meter: '3/4', key: 'G', bars: 8 }); await window.S88Surface.visit('t0.notes', 0); });
    await rest(900);
    await tap('ne:write'); await shot('1-begun');
    // the bars of the grid are the metre's
    assert.equal(await p.evaluate(() => window.S88Piece.metre(window.S88.song).bar), 12);
    await type('write:right', 'd5 [g5 f#5] [g5 a5] | [g5 e5] c5@2'); assert.equal(await bars('right'), 8, why + 'the line is written');
    assert.match(await k('write:right').inputValue(), /^d5@?/); await shot('2-tune');
    // a wrong line stays, and says where
    await type('write:right', 'd5 x9 g5'); assert.equal(await bars('right'), 8); assert.match(await p.locator('.newr .came').innerText(), /bar 1/); assert.equal(await k('write:right').inputValue(), 'd5 x9 g5'); await shot('3-wrong');
    await k('write:right').press('Escape'); await rest();
    // what is offered is done with a press
    const first = await k('write:next0').innerText(); await tap('write:next0'); assert(await bars('left') > 0, why + first); await shot('4-under');
    // a command by its own words
    await k('write:find').fill('repeat the first bars'); await rest(600); await shot('5-found'); await tap('write:found0'); await shot('6-form');
    await k('write:bars').fill('1-2'); await tap('write:do'); assert.equal(await bars('right'), 16, why + 'copied');
    await shot('7-copied');
    const wide = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert(wide[0] <= wide[1], why + 'nothing goes sideways ' + wide);
    const out = await p.evaluate(() => { const q = document.querySelector('.newr'), r = q.getBoundingClientRect(); return [...q.querySelectorAll('button, input, select')].filter(e => { const z = e.getBoundingClientRect(); return z.width && (z.left < r.left - 1 || z.right > r.right + 1); }).map(e => e.dataset.k); }); assert.deepEqual(out, [], why + 'nothing sticks out');
    await c.close();
  }
  assert.deepEqual(errors, []);
  console.log('ok note-write');
} catch (e) { console.log('FAIL', e.message.slice(0, 900), errors); process.exitCode = 1; } finally { await b.close(); process.exit(); }
