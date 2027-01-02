// The Scores room (ui/room-scores.js): the list has the filters' room while it is scrolled, and they are back at its top.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const b = await chromium.launch(), /** @type {string[]} */ errors = [];
try {
  for (const [shape, viewport] of [['phone', { width: 390, height: 844 }], ['desk', { width: 1440, height: 900 }]]) {
    const p = await room(b, 'room:scores', { errors, viewport });
    // (the longest folder of the repertoire that comes with the app)
    await p.waitForSelector('.sc-rows button');
    const look = () => p.evaluate(() => {
      const list = [...document.querySelectorAll('.sc-rows')].sort((a, b) => b.scrollHeight - a.scrollHeight)[0], f = document.querySelector('.sc-filters'), s = document.querySelector('.sc-search');
      if (!list || !f || !s) throw new Error('no list, filters or search');
      return { high: list.clientHeight, all: list.scrollHeight, at: list.scrollTop, filters: f.clientHeight, search: s.getBoundingClientRect().top >= 0 };
    });
    for (let i = 0; i < 2 && (await look()).all < 2000; ++i) {
      await p.evaluate(() => { const rows = [...document.querySelectorAll('.sc-columns section:last-child .sc-row[data-k^=f]')]; const count = (/** @type {Element} */ row) => { const t = row.querySelector('small')?.textContent; if (t == null) throw new Error('a folder with no count'); return parseInt(t.replace(/\D/g, '')); }; const most = rows.sort((a, b) => count(b) - count(a))[0]; if (most instanceof HTMLElement) most.click(); });
      await p.waitForTimeout(400);
    }
    const to = (/** @type {number} */ y) => p.evaluate(async (/** @type {number} */ y) => { const list = [...document.querySelectorAll('.sc-rows')].sort((a, b) => b.scrollHeight - a.scrollHeight)[0]; if (!list) throw new Error('no list'); const from = list.scrollTop; for (let i = 1; i <= 10; ++i) { list.scrollTop = from + (y - from) * i / 10; await new Promise(requestAnimationFrame); } await new Promise(r => setTimeout(r, 60)); }, y);
    const was = await look(); await to(600); const down = await look(); await to(0); const back = await look();
    console.log(shape, JSON.stringify({ was, down, back }));
    assert(was.filters > 40 && was.all > was.high, shape + ': a long list under its filters');
    assert.equal(down.filters, 0, shape + ': the filters have gone');
    assert(down.high >= was.high + was.filters - 2, shape + ': the list has their room'); assert(down.search, shape + ': the search stays');
    assert.deepEqual([back.high, back.filters], [was.high, was.filters], shape + ': and back at the top');
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally { await b.close(); }
