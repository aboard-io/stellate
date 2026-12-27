// Every room of the studios opens from the library, as a press on it there does, and none of them says that it did not.
//   node tests/browser/rooms-open.mjs [part of an id…]
import { chromium, home } from './site.mjs';
const want = process.argv.slice(2), b = await chromium.launch({ args: ['--disable-audio-output', '--use-angle=metal', '--enable-gpu'] }), bad = [];
const page = async () => { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); return p; };
let p = await page();
const ids = await p.evaluate(() => window.S88Surface.page.g.browse.shelves.filter(s => s.id === 'studios' || s.id === 'learn').flatMap(s => s.families).flatMap(f => f.items).map(x => x.id));
const some = want.length ? ids.filter(id => want.some(w => id.includes(w))) : ids.filter(id => !/^(studio|tut):/.test(id)); // (a tutorial runs beside the song)
for (const id of some) {
  const wrong = []; p.on('pageerror', e => wrong.push(String(e.message || e)));
  await p.evaluate(x => { const { g } = window.S88Surface.page; g.enter(g.browse.get(x)); }, id);
  let said = '', there = false;
  for (let i = 0; i < 60 && !said && !(there && i > 8); ++i) {
    await p.waitForTimeout(250);
    for (const f of p.frames()) { const t = await f.evaluate(() => document.body?.innerText || '').catch(() => ''); said ||= /This (?:room )?did not open[^\n]*/.exec(t)?.[0] || ''; }
    there = await p.evaluate(() => !!window.S88Surface.room) && (await p.frames().at(-1).evaluate(() => (document.querySelector('canvas,svg,button') ? 1 : 0)).catch(() => 0)) === 1;
  }
  if (said || wrong.length || !there) { bad.push(id); console.log('FAIL', id, said || wrong[0] || 'nothing came'); }
  await p.close(); p = await page();
}
await b.close();
console.log(bad.length ? bad.length + ' of ' + some.length + ' FAILED' : 'ok   ' + some.length + ' rooms open'); process.exit(bad.length ? 1 : 0);
