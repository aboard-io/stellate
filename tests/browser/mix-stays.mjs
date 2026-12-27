// node tests/browser/mix-stays.mjs
// Every control in the mix opens or turns where it is. Nothing in it, no address of a stage of it, and no link of the manual leads
// to an empty place or to a block without a name.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { chromium, home, root } from './site.mjs';

const browser = await chromium.launch(), errors = [];
const texts = readdirSync(root + 'ui/docs').filter(f => f.endsWith('.md')).map(f => readFileSync(root + 'ui/docs/' + f, 'utf8')).join('\n');
const links = [...new Set([...texts.matchAll(/\]\((#(?:\/|[\w-]+[:.])[^)\s]*)\)/g)].map(m => m[1]))];
for (const [width, height] of [[1280, 800], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', e => errors.push(`${width}: ${e.message}`));
  await page.goto(home('#mix'));
  await page.waitForFunction(() => window.S88Surface?.whole && document.querySelector('.draw .mxall')?.children.length);
  await page.waitForTimeout(500);
  const nameOf = '(e => (e.getAttribute("aria-label") || e.textContent).trim())';
  const names = await page.evaluate(`[...new Set([...document.querySelectorAll('.draw button')].map(${nameOf}))]`);
  assert(names.length > 25 && names.every(Boolean), 'a control of the mix has no name');
  for (const name of names) {
    await page.evaluate(() => { S88Plain.closeMenu(); document.querySelector('dialog[open]')?.close(); S88Surface.visit('mix'); });
    await page.waitForFunction(() => location.hash.startsWith('#mix'));
    const pressed = await page.evaluate(`(() => { window.was = S88Doc.history.length; const e = [...document.querySelectorAll('.draw button')].find(e => ${nameOf}(e) === ${JSON.stringify(name)}); if (e && !e.disabled) e.click(); return !!e; })()`);
    if (!pressed) continue;
    await page.waitForTimeout(60);
    // (what it opens is drawn when it can be: a slow machine takes longer over it)
    await page.waitForFunction(() => { const f = [...document.querySelectorAll('#daw .za-f:not(.rest)')].filter(f => f.querySelector('.draw')).at(-1); return f?.querySelector('.draw').innerText.trim().length > 20; }, null, { timeout: 5000 }).catch(() => {});
    const now = await page.evaluate(() => {
      const front = [...document.querySelectorAll('#daw .za-f:not(.rest)')].filter(f => f.querySelector('.draw')), pane = front.at(-1)?.querySelector('.draw');
      const out = { hash: location.hash, open: S88Surface.app.state.open.map(o => o.id).filter(id => id !== 'library').at(-1), title: front.at(-1)?.getAttribute('aria-label') || front.at(-1)?.querySelector('h2')?.textContent || '', words: pane?.innerText.trim().length || 0 };
      while (S88Doc.history.length > window.was) S88C.exec('edit.undo');
      document.querySelector('.ff [data-k=done]')?.click();
      return out;
    });
    // (it says that it goes to a room, and the room has its own tests)
    if (now.open === 'room:reference') { await page.evaluate(() => S88Surface.page.leave()); continue; }
    assert(now.title && now.words > 20, `${width}, ${name}: an empty place: ${JSON.stringify(now)}`);
    assert(/^(mix|master|(bus|group)\d+|t\d+\.(sound|effects|notes))$/.test(now.open), `${width}, ${name}: goes to ${JSON.stringify(now)}`);
  }
  await page.evaluate(() => S88Plain.closeMenu());
  for (const id of ['master', 'master.glue', 'master.tape', 'master.limit', 'master.bus', 'master.gain', 'master.tone', 'master.out', 'bus0', 't0.filter', 't2.source', 't2.play', 't1.strip', 't1.tone', 't1.fx0', 't1.add']) {
    await page.evaluate(i => S88Surface.visit(i), id);
    await page.waitForTimeout(400);
    const at = await page.evaluate(i => {
      const { card, control, place } = S88SurfacePlaces.address(i), pane = [...document.querySelectorAll('.draw')].findLast(e => e.checkVisibility());
      // (a shared channel is its devices: the control that is asked for, and all of them when none is)
      const e = place && pane?.querySelector('.dv') ? control && (pane.querySelector(`[data-k="${control}"]`) || document.createElement('i')) : card && pane?.querySelector(`[data-card="${card}"]`), r = e && e.getBoundingClientRect();
      return { card, control, words: pane?.innerText.trim().length || 0, seen: !e || r.width > 0 && r.left < innerWidth && r.right > 0 && r.top < innerHeight && r.bottom > 0 };
    }, id);
    assert(at.words > 20 && at.seen, `${width}, #${id}: ${JSON.stringify(at)}`);
  }
  if (width > 1000) {
    await page.evaluate(() => S88Surface.visit('manual'));
    await page.waitForFunction(() => S88Surface.page.g.browse.get('manual.mixing')).catch(() => {});
    const lost = await page.evaluate(async links => {
      await S88Rooms.need('doc-cells-plane.js').catch(() => {});
      return links.filter(l => { const to = l[1] === '/' ? window.S88PlaneCells.address(l) : l.slice(1), id = to?.replace(/\/in$/, ''); return !to || !(/^manual/.test(id) || S88SurfacePlaces.address(id) || S88Surface.known(id) || S88Rooms.of(id) || S88Surface.page.g.browse.get(id) || S88Surface.page.g.browse.shelves.some(s => s.id === id.split('.')[0])); });
    }, links);
    assert.deepEqual(lost, [], 'links of the manual that lead nowhere');
  }
  await page.close();
}
assert.deepEqual(errors, []);
console.log(`ok   mix-stays (${links.length} links of the manual)`);
await browser.close();
process.exit();
