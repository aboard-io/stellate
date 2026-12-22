// Small pictures of every room the Library lists (studios, labs, lessons, the two pages): each is opened, given time to
// draw, and photographed. The Library's inspector shows them. Everything else there is drawn live from the thing itself.
//   node tools/shelf_thumbs.mjs [names matching]      writes ui/kit/shelf/KIND-ID.webp, about 6 KB each
// Run it when a room's look changes, or when one is added (tests/shelf.test.mjs says which is missing).
import { chromium, studio, root } from '../tests/browser/site.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const want = new RegExp(process.argv[2] || '.'), out = root + 'ui/kit/shelf/', W = 480, H = 300;
mkdirSync(out, { recursive: true });
const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
const first = await ctx.newPage(); await first.goto(studio('index.html') + '#/library/all'); await first.waitForFunction(() => window.S88SplHome?.ui.ready && document.querySelector('.sys-mod-row'), null, { timeout: 60000 });
const list = (await first.evaluate(async () => { await S88Shelf.ready; return S88Shelf.items().filter(i => S88Shelf.preview(i) === 'room').map(i => ({ name: S88Shelf.thumb(i), to: i.kind === 'components' ? '#/components' : i.kind === 'eurorack' ? '#/rack' : i.kind === 'cof' ? '#/?over=chords/1/1' : '#/open/' + S88SysModules.classifyAction(i).replace('workspace_', '') + '/' + i.id })); })).filter(x => want.test(x.name));
const todo = [...list]; let bytes = 0;
// these four write a piece with sounds from the sample banks and stop there: the whole machine runs them, and the piece is drawn
const STUDY = /^studio-(grain-keys|grain-study|splice-study|tape-study)$/;
const drawn = async (p, id) => {
  await p.goto(studio('machine.html')); await p.waitForTimeout(3000); await p.mouse.click(600, 400); await p.waitForTimeout(14000);
  const song = await p.evaluate(async id => { const src = await (await fetch('spl/studios/' + id + '.spl')).text(); await S88C.exec('song.init', {}, { confirmed: true }); S88Doc.begin(); try { const r = await S88Spl.run(src, S88App.splHost); if (!r.ok) throw new Error(r.error); } finally { S88Doc.end(); } return JSON.parse(JSON.stringify(S88.song)); }, id);
  await p.goto(studio('index.html') + '#/library/songs'); await p.waitForFunction(() => window.S88SplHome?.ui.ready && document.querySelector('.shelf-pic'), null, { timeout: 60000 });
  await p.evaluate(s => { document.body.innerHTML = '<div id="study" class="shelf-pic" data-shelf-preview="song" style="width:960px;padding:20px;background:#fff;box-sizing:border-box">' + S88ShelfPictures.songSvg(s) + '</div>'; }, song);
  return p.locator('#study').screenshot();
};
const one = async p => {
  for (let x; (x = todo.shift());) {
    try {
      let png;
      if (STUDY.test(x.name)) png = await drawn(p, x.name.slice(7));
      else {
      await p.goto('about:blank'); await p.goto(studio('index.html') + x.to); await p.waitForFunction(() => window.S88SplHome?.ui.ready, null, { timeout: 60000 });
      await p.waitForTimeout(1500); const f = p.locator('.mf-frame'), framed = await f.count() > 0;
      if (framed) { await p.waitForFunction(() => { const w = document.querySelector('.mf-frame')?.contentWindow; return w && w.S88 && w.S88.song && w.document.querySelector('canvas'); }, null, { timeout: 30000 }); await p.waitForTimeout(3500); }
      const thin = !framed && await p.evaluate(() => { const e = document.querySelector('.raw-modal, #sys-components-frame, #sys-eurorack-stage, #sys-modules-app-host'), r = e && e.getBoundingClientRect(); return !!r && r.height < r.width * 0.42; });
      if (thin) { await p.setViewportSize({ width: 620, height: 900 }); await p.waitForTimeout(600); } // (a few controls in a wide page: nearer)
      const clip = framed ? await p.evaluate(() => { const r = document.querySelector('.mf-frame').getBoundingClientRect(), k = Math.min(r.width / 1072, r.height / 670), phone = !document.querySelector('.mf-frame').contentWindow.S88V; if (phone) return { x: r.x + r.width / 2 - 236, y: r.y + 210, width: 472, height: 295 }; return { x: r.x + (r.width - 1072 * k) / 2 + 4 * k, y: r.y + 62 * k, width: 1064 * k, height: 545 * k }; })
        : await p.evaluate(() => { const e = document.querySelector('.raw-modal, #sys-components-frame, #sys-eurorack-stage, #sys-modules-app-host') || document.body, r = e.getBoundingClientRect(), y = Math.max(0, r.y); return { x: Math.max(0, r.x), y, width: Math.min(1280, r.width), height: Math.min(r.height, 900 - y, r.width * 0.625) }; });
      png = await p.screenshot({ clip }); if (thin) await p.setViewportSize({ width: 1280, height: 900 });
      }
      const url = await first.evaluate(async ([src, W, H]) => { const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode(); const k = Math.min(W / i.width, H / i.height), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/webp', 0.72); }, [png.toString('base64'), W, H]);
      const d = Buffer.from(url.split(',')[1], 'base64'); bytes += d.length; writeFileSync(out + x.name + '.webp', d);
    } catch (e) { console.log(x.name + ': ' + String(e.message).split('\n')[0]); }
  }
};
await Promise.all([one(await ctx.newPage()), one(await ctx.newPage()), one(await ctx.newPage())]);
await b.close(); console.log(list.length + ' rooms, ' + Math.round(bytes / 1024) + ' KB');
