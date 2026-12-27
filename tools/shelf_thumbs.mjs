// Small photographs of every room the library lists (studios, labs, lessons, the rack page, the whole instruments): each is opened in the page, given time
// to draw, and photographed. The map and the library show them.
//   node tools/shelf_thumbs.mjs [names matching]      writes ui/kit/shelf/KIND-ID.webp, about 6 KB each
//   node tools/shelf_thumbs.mjs --missing             those that have none
//   SECONDS=8 node tools/shelf_thumbs.mjs lab-X       for a room that has a sound to work out first
// Run it when a room's look changes, or when one is added (tests/shelf.test.mjs says which is missing).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium, root } from '../tests/browser/site.mjs';
import { room } from '../tests/browser/room.mjs';
const missing = process.argv.includes('--missing'), want = new RegExp(process.argv.slice(2).find(a => !a.startsWith('--')) || '.'), out = root + 'ui/kit/shelf/', W = 480, H = 300; mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [] }), ctx = await b.newContext({ viewport: { width: 1280, height: 860 } }), first = await room(ctx, 'room:script');
/** the rooms that open: [name of the photograph, id on the page] */
const list = await first.page.evaluate(() => { const B = window.S88Surface.page.g.browse, S = window.S88Shelf; return B.shelves.flatMap(s => s.families).flatMap(f => f.items).filter(e => e.src && e.src.uid && S.pictured(e.src)).map(e => [S.thumb(e.src), e.id]); });
// (the page's own rooms, which the map shows)
list.push(...await first.page.evaluate(() => Object.entries(window.S88Rooms.LIST).filter(([, r]) => !r.lessons)
  .map(([key]) => ['room-' + key, 'room:' + key])));
// (and the first rack of each family, which stands for it)
list.push(...await first.page.evaluate(() => window.S88Surface.page.g.browse.shelves.find(s => s.id === 'racks').families
  .map(f => f.items[0]).filter(Boolean).map(e => [window.S88Shelf.thumb(e.src), e.id])));
const todo = [...new Map(list)].filter(([n]) => want.test(n) && !(missing && existsSync(out + n + '.webp'))), n = todo.length; let bytes = 0;
/** a room that opens on a list is photographed with something of it open */
const BEFORE = { 'lab-stoats': async p => { await p.waitForSelector('.st-tile'); await p.fill('[data-k=find]', 'Batucada'); await p.locator('.st-one[data-id="samba-batucada"]').click(); await p.waitForSelector('[data-ready]'); await p.click('[data-k=show]'); await p.locator('[role=menuitem], [role=menuitemradio]').last().click(); } };
const one = async () => {
  let p = null; for (let x; (x = todo.shift());) try {
    if (p) await p.page.close(); p = await room(ctx, x[1]);
    if (x[0].startsWith('preset-')) await p.page.waitForFunction(id => window.S88Rooms.view() === id, x[1].slice(5));
    const whole = p.locator('.rk-case .cl-face, .rk-case .wh-sheet').first(), is = x[0].startsWith('rack-') && await whole.count() > 0; if (is) await p.page.setViewportSize({ width: 1280, height: 1500 }); await BEFORE[x[0]]?.(p); await p.page.waitForTimeout((+process.env.SECONDS || 2.5) * 1000);
    // (a room to begin with: only its picture, with nothing that is pressed on it)
    const preset = x[0].startsWith('preset-'); if (preset) await p.addStyleTag({ content: '.tb-stage > :not(canvas), .tb > .tt-bar { visibility: hidden !important }' });
    const png = await (is ? whole : preset ? p.locator('.tb-stage') : p.page.locator('.room')).screenshot({ timeout: 60000 }); // (a whole instrument: its face, all of it)
    const url = await first.page.evaluate(async ([src, W, H, is]) => { const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode(); const k = Math[is ? 'min' : 'max'](W / i.width, H / i.height), c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; if (is) { q.fillStyle = '#23262b'; q.fillRect(0, 0, W, H); } q.drawImage(i, (W - i.width * k) / 2, is ? (H - i.height * k) / 2 : 0, i.width * k, i.height * k); return c.toDataURL('image/webp', 0.72); }, [png.toString('base64'), W, H, !!is]);
    const d = Buffer.from(url.split(',')[1], 'base64'); bytes += d.length; writeFileSync(out + x[0] + '.webp', d); console.log(x[0]);
  } catch (e) { p = null; console.log(x[0] + ' was not photographed: ' + String(e.message).split('\n')[0]); }
};
await Promise.all(Array.from({ length: +process.env.AT_ONCE || 3 }, one)); await b.close(); console.log(n + ' rooms, ' + Math.round(bytes / 1024) + ' KB'); process.exit(0);
