// Small photographs of every room the library lists (studios, labs, lessons, the rack page, the whole instruments): each is opened in the page, given time
// to draw, and photographed. The map and the library show them.
//   node tools/shelf_thumbs.mjs [names matching]      writes ui/kit/shelf/KIND-ID.webp, about 6 KB each
//   node tools/shelf_thumbs.mjs --instruments         1280 by 800 model bodies, at most 90000 bytes each
//   node tools/shelf_thumbs.mjs --missing             those that have none
//   node tools/shelf_thumbs.mjs --node                offline portraits only (requires cwebp)
//   SECONDS=8 node tools/shelf_thumbs.mjs lab-X       for a room that has a sound to work out first
// Run it when a room's look changes, or when one is added (tests/shelf.test.mjs says which is missing).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { subject } from './shelf_subject.mjs';
import { portrait } from './shelf_portrait.mjs';
import { UI, panelPhotographs, indexPhotos, inNode, projections } from './shelf_catalog.mjs';

const models = process.argv.includes('--instruments');
const missing = process.argv.includes('--missing');
const want = new RegExp(process.argv.slice(2).find(a => !a.startsWith('--')) || '.');
const out = UI + '/kit/shelf/', W = 480, H = 300;
mkdirSync(out, { recursive: true });
const shots = panelPhotographs();
const selected = [...shots].filter(([name,address]) =>
  (!process.argv.includes('--node') || inNode(address)) &&
  (!models || address.startsWith('room/model-panel/')) && want.test(name) && !(missing && existsSync(out + name + '.webp')));
const todo = selected.filter(([,address]) => !inNode(address));
let bytes = 0;
for (const [key,address] of selected) if (inNode(address)) {
  const { solid } = await import('./shelf_solids.mjs');
  const plan = subject(address);
  const data = await solid(plan.entry, plan.method, plan.source);
  writeFileSync(out + key + '.webp', data);
  bytes += data.length;
  console.log(key, data.length);
}
const n = selected.length;
const update = () => {
  if (indexPhotos()) execFileSync(process.execPath, [UI + '/../tools/later.mjs'], { stdio: 'inherit' });
};
if (!todo.length) {
  update();
  console.log(n + ' portraits, ' + Math.round(bytes / 1024) + ' KB');
  process.exit(Number(process.exitCode || 0));
}

const { chromium } = await import('../tests/browser/site.mjs');
const { room } = await import('../tests/browser/room.mjs');
const b = await chromium.launch({
  args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : []
});
const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
const first = await ctx.newPage();
/** a room that opens on a list is photographed with something of it open
 * @type {Record<string, (p: import('playwright-core').Page) => Promise<unknown>>} */
const BEFORE = {
  'lab-genre-studio': async p => {
    await p.click('.gs-landing .pl-primary');
    await p.waitForSelector('.gs-editor .gs-grid');
  },
  'room-looplab': async p => {
    await p.click('[data-k=looplab-add]');
    await p.click('.lab-presets [aria-expanded]');
    await p.locator('.lab-pick-btn').first().click();
  },
  'lab-stoats': async p => { await p.waitForSelector('.st-tile'); await p.fill('[data-k=find]', 'Batucada'); await p.locator('.st-one[data-id="samba-batucada"]').click(); await p.waitForSelector('[data-ready]'); await p.click('[data-k=show]'); await p.locator('[role=menuitem], [role=menuitemradio]').last().click(); } };
const one = async () => {
  let p = null; for (let x; (x = todo.shift());) try {
    if (p) await p.page.close();
    if (x[0].startsWith('inst-')) {
      const model = x[1].startsWith('room/model-panel/');
      p = await room(ctx, 'room');
      if (model) await p.page.setViewportSize({width:1920,height:1280});
      await p.waitForFunction(() => Reflect.get(window, 'S88Table')?.page?.room?.state?.vp);
      const { url, points } = await p.evaluate(portrait, subject(x[1]));
      const data = Buffer.from(url.split(',')[1], 'base64');
      if (data.length > (model ? 90000 : 40000)) throw Error('Portrait exceeds byte budget');
      writeFileSync(out + x[0] + '.webp', data);
      if (points.length) projections[x[0].slice(5)] = points;
      bytes += data.length;
      console.log(x[0]);
      continue;
    }
    p = await room(ctx, x[1]);
    if (x[0].startsWith('preset-')) await p.page.waitForFunction(id => window.S88Rooms.view() === id, x[1].slice(5));
    const whole = p.locator('.rk-case .cl-face, .rk-case .wh-sheet').first(), is = x[0].startsWith('rack-') && await whole.count() > 0; if (is) await p.page.setViewportSize({ width: 1280, height: 1500 }); await BEFORE[x[0]]?.(p); await p.page.waitForTimeout((+process.env.SECONDS || 2.5) * 1000);
    // (a room to begin with: only its picture, with nothing that is pressed on it)
    const preset = x[0].startsWith('preset-'); if (preset) await p.addStyleTag({ content: '.rh-root > :not(canvas), .tb-stage > :not(canvas), .tb > .tt-bar { visibility: hidden !important }' });
    const cabinet = p.locator('.rk-case').first(), cased = !is && x[0].startsWith('rack-') && await cabinet.count() > 0; // (a cabinet of modules: the cabinet alone, all of it)
    if (cased) { await p.page.setViewportSize({ width: 2400, height: x[0] === 'rack-matrix-cabinet' ? 2000 : 3200 }); await p.addStyleTag({ content: 'body * { visibility: hidden } .rk-case, .rk-case * { visibility: visible }' }); await p.page.waitForTimeout(1500); }
    const png = preset ? await p.page.screenshot({ clip: await p.locator('.rh-canvas.tt-room, .tb-stage').first().boundingBox(), timeout: 60000 }) // (a picture that never rests is not waited for)
      : await (is ? whole : cased ? cabinet : p.page.locator('.room')).screenshot({ timeout: 60000 }); // (a whole instrument: its face, all of it)
    const url = await first.evaluate(async ([src, W, H, is, cased]) => { const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode(); const k = Math[is || cased ? 'min' : 'max'](W / i.width, H / i.height), c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; if (is) { q.fillStyle = '#23262b'; q.fillRect(0, 0, W, H); } q.drawImage(i, (W - i.width * k) / 2, is ? (H - i.height * k) / 2 : 0, i.width * k, i.height * k); return c.toDataURL('image/webp', 0.72); }, [png.toString('base64'), W, H, !!is, cased && x[0] !== 'rack-matrix-cabinet']);
    const d = Buffer.from(url.split(',')[1], 'base64'); bytes += d.length; writeFileSync(out + x[0] + '.webp', d); console.log(x[0]);
  } catch (e) { process.exitCode = 1; await p?.page.close(); p = null; console.log(x[0] + ' was not photographed: ' + String(e.message).split('\n')[0]); }
};
await Promise.all(Array.from({ length: Math.min(3, +process.env.AT_ONCE || 3) }, one)); await b.close(); update(); console.log(n + ' rooms, ' + Math.round(bytes / 1024) + ' KB'); process.exit(Number(process.exitCode || 0));
