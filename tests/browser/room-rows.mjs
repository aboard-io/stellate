// On a phone the rows of a room end where the room does, at both sides: node tests/browser/run.mjs room-rows
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

// a room, a row in it, and what stands in that row
const ROWS = [
  ['lab:fork', '.fk-bar', '.pl-b, .pl-pick'],
  ['lab:fork', '.fk-row', '.pl-b'],
  ['lab:handwriting', '.hw-bar', '.hs-halves, .pl-b'],
  ['lab:handwriting', '.lock-row', '.rg, .pl-b, .pl-pick'],
  ['lab:life', '.lf-tabs', '.k-seg'],
  ['lab:film', '.ws-monitor', '.p-btn:not(.ws-frames *), .rg, .ws-frames'],
  ['room:compose', '.w-from', '.pl-seg'],
];
const browser = await chromium.launch(), errors = [];
try {
  const phone = { errors, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
  const p = await room(browser, ROWS[0][0], phone);
  let here = ROWS[0][0];
  for (const [id, row, things] of ROWS) {
    if (id !== here) await p.enter(here = id);
    await p.locator(row).first().waitFor();
    // the ends of each line of things, inside the room's own edges
    const ends = await p.evaluate(([row, things]) => {
      const box = document.querySelector(row), at = box.getBoundingClientRect(), look = getComputedStyle(box);
      const left = at.left + parseFloat(look.paddingLeft), right = at.right - parseFloat(look.paddingRight), lines = {};
      for (const e of box.querySelectorAll(things)) {
        const r = e.getBoundingClientRect(), line = Math.round((r.top + r.bottom) / 12);
        if (!r.width || e.closest('.fk-extra, .hw-extra')) continue;
        const l = lines[line] = lines[line] || [Infinity, -Infinity];
        l[0] = Math.min(l[0], r.left - left); l[1] = Math.max(l[1], r.right - right);
      }
      return Object.values(lines);
    }, [row, things]);
    assert.ok(ends.length, `${id} ${row} is there`);
    for (const [a, b] of ends) assert.ok(Math.abs(a) < 2 && Math.abs(b) < 2, `${id} ${row} ends at ${a}, ${b}`);
  }

  // Each cell of a track says its name once.
  await p.enter('room:io');
  const cell = await p.evaluate(() => {
    const line = document.querySelector('.io-table tr > td:last-child');
    return [line.querySelector('.rg > b').textContent, getComputedStyle(line, '::before').content];
  });
  assert.deepEqual(cell, ['Headphones B', 'none']);

  // What plays has the sign of playing, and not that of a keyboard (which stands in for a sign there is none of).
  assert.ok(await p.evaluate(() => S88Plain.icon('play').innerHTML !== S88Plain.icon('keys').innerHTML));
  assert.deepEqual(errors, []);
  console.log('room rows OK');
} finally { await browser.close(); }
