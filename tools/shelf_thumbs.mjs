// Small photographs of every room the library lists (studios, labs, lessons, the rack page, the whole instruments): each is opened in the page, given time
// to draw, and photographed. The map and the library show them.
//   node tools/shelf_thumbs.mjs [names matching]      writes ui/kit/shelf/KIND-ID.webp, about 6 KB each
//   node tools/shelf_thumbs.mjs --missing             those that have none
//   SECONDS=8 node tools/shelf_thumbs.mjs lab-X       for a room that has a sound to work out first
// Run it when a room's look changes, or when one is added (tests/shelf.test.mjs says which is missing).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { UI, photographs, read } from './shelf_catalog.mjs';

const missing = process.argv.includes('--missing');
const want = new RegExp(process.argv.slice(2).find(a => !a.startsWith('--')) || '.');
const out = UI + '/kit/shelf/', W = 480, H = 300;
// Room machines have their own shots, separate from the library's lab pages.
// node tools/shelf_thumbs.mjs '^machine-'
const model = {};
vm.runInNewContext(read('model.js'),{ window:model });
const shots = photographs();
for (const type of Object.keys(model.S88.LABS)) shots.set('machine-'+type,'room');
const todo = [...shots].filter(([name]) =>
  want.test(name) && !(missing && existsSync(out + name + '.webp')));
const n = todo.length;
if (!n) {
  console.log('0 rooms, 0 KB');
  process.exit(0);
}

mkdirSync(out, { recursive: true });
const { chromium } = await import('../tests/browser/site.mjs');
const { room } = await import('../tests/browser/room.mjs');
const b = await chromium.launch({
  args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : []
});
const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
const first = await ctx.newPage();
let bytes = 0;
/** a room that opens on a list is photographed with something of it open */
const BEFORE = {
  'room-looplab': async p => {
    await p.click('[data-k=looplab-add]');
    await p.click('.lab-presets [aria-expanded]');
    await p.locator('.lab-pick-btn').first().click();
  },
  'lab-stoats': async p => { await p.waitForSelector('.st-tile'); await p.fill('[data-k=find]', 'Batucada'); await p.locator('.st-one[data-id="samba-batucada"]').click(); await p.waitForSelector('[data-ready]'); await p.click('[data-k=show]'); await p.locator('[role=menuitem], [role=menuitemradio]').last().click(); } };
async function machineShot(p,type) {
  await p.page.setViewportSize({ width:1280,height:800 });
  const slot = await p.evaluate(lab => {
    const { S88C:C, S88App:A, S88Tabletop:T } = window;
    C.exec('room.use',{ t:0,preset:'first' });
    for (const t of [...A.tabletop().things])
      if (!T.plain(t.kind)) C.exec('room.take',{ slot:t.slot });
    const args = { kind:'machine',lab,x:0,y:0 };
    if (!C.when('room.add',args)) throw Error(C.whyNot('room.add',args));
    C.exec('room.add',args);
    return A.tabletop().things.at(-1).slot;
  },type);
  await p.waitForFunction(slot => window.S88RoomDesk?.laid.get(slot)?.panel?.trace,slot);
  // (from in front and a little to the side: the whole of it, with what moves on its top)
  await p.evaluate(() => {
    const { state } = window.S88Table.page.room;
    Object.assign(state,{ follow:false,goal:null });
    state.view = { ...state.view,x:0,y:0,h:95,d:130,yaw:.35,pitch:.3,lens:1.6 };
  });
}
const one = async () => {
  let p = null; for (let x; (x = todo.shift());) try {
    if (p) await p.page.close(); p = await room(ctx, x[1]);
    const machine = x[0].startsWith('machine-');
    if (machine) await machineShot(p,x[0].slice(8));
    if (x[0].startsWith('preset-')) await p.page.waitForFunction(id => window.S88Rooms.view() === id, x[1].slice(5));
    const whole = p.locator('.rk-case .cl-face, .rk-case .wh-sheet').first(), is = x[0].startsWith('rack-') && await whole.count() > 0; if (is) await p.page.setViewportSize({ width: 1280, height: 1500 }); await BEFORE[x[0]]?.(p); await p.page.waitForTimeout((+process.env.SECONDS || 2.5) * 1000);
    // (a room to begin with: only its picture, with nothing that is pressed on it)
    const preset = machine || x[0].startsWith('preset-'); if (preset) await p.addStyleTag({ content: '.rh-root > :not(canvas), .tb-stage > :not(canvas), .tb > .tt-bar { visibility: hidden !important }' });
    const cabinet = p.locator('.rk-case').first(), cased = !is && x[0].startsWith('rack-') && await cabinet.count() > 0; // (a cabinet of modules: the cabinet alone, all of it)
    if (cased) { await p.page.setViewportSize({ width: 2400, height: x[0] === 'rack-matrix-cabinet' ? 2000 : 3200 }); await p.addStyleTag({ content: 'body * { visibility: hidden } .rk-case, .rk-case * { visibility: visible }' }); await p.page.waitForTimeout(1500); }
    const png = preset ? await p.page.screenshot({ clip: await p.locator('.rh-canvas.tt-room, .tb-stage').first().boundingBox(), timeout: 60000 }) // (a picture that never rests is not waited for)
      : await (is ? whole : cased ? cabinet : p.page.locator('.room')).screenshot({ timeout: 60000 }); // (a whole instrument: its face, all of it)
    const url = await first.evaluate(async ([src, W, H, is, cased]) => { const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode(); const k = Math[is || cased ? 'min' : 'max'](W / i.width, H / i.height), c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; if (is) { q.fillStyle = '#23262b'; q.fillRect(0, 0, W, H); } q.drawImage(i, (W - i.width * k) / 2, is ? (H - i.height * k) / 2 : 0, i.width * k, i.height * k); return c.toDataURL('image/webp', 0.72); }, [png.toString('base64'), W, H, !!is, cased && x[0] !== 'rack-matrix-cabinet']);
    const d = Buffer.from(url.split(',')[1], 'base64'); bytes += d.length; writeFileSync(out + x[0] + '.webp', d); console.log(x[0]);
  } catch (e) { p = null; console.log(x[0] + ' was not photographed: ' + String(e.message).split('\n')[0]); }
};
await Promise.all(Array.from({ length: +process.env.AT_ONCE || 3 }, one)); await b.close(); console.log(n + ' rooms, ' + Math.round(bytes / 1024) + ' KB'); process.exit(0);
