// The drawer's tabs: each shows what it is named for, soon after it is pressed, and the tape machine is walked into from Perform.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = []; p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
try {
  await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); const names = await p.locator('.dock .dtop .pl-seg button').allTextContents(); assert.ok(names.length > 5);
  for (const round of [0, 1]) for (const n of names) { const was = await p.evaluate(() => document.querySelector('.dock .body').textContent); await p.locator('.dock .dtop .pl-seg button', { hasText: n }).click(); await p.waitForTimeout(250);
    const now = await p.evaluate(() => [document.querySelector('.dock .dtop [aria-pressed=true], .dock .dtop [aria-selected=true], .dock .dtop .on')?.textContent.trim(), document.querySelector('.dock .body').textContent]); assert.equal(now[0], n.trim(), n + ' is lit'); if (round || n !== names[0]) assert.notEqual(now[1], was, n + ' shows its own'); }
  await p.locator('.dock .dtop .pl-seg button', { hasText: 'Perform' }).click(); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT }); await p.locator('[data-k=doortape]').click(); const f = p.frameLocator('iframe[src*="tape-table"]'); await f.locator('.tt-room').waitFor({ timeout: 60000 }); await p.waitForTimeout(800); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '2.png') });
  await p.locator('.crumb [data-k=leave]').click(); await p.waitForTimeout(400); assert.equal(await p.locator('.room').count(), 0); assert.deepEqual(errors, []); console.log('ok');
} finally { await b.close(); }
