// The Studio in a browser, driven from the command line: to do a manual's steps as they are written, and to take its figures.
//   node tools/manual/drive.mjs '#/ADDRESS' ACTION ...        (Playwright by NODE_PATH, as tests/browser)
// Actions, in order. TARGET is what is written on a control, what its tip starts with, or a CSS selector after "css=".
//   click:TARGET  dbl:TARGET  right:TARGET  hover:TARGET     a press; "TARGET#2" is the second one that fits, of the ones not covered
//   drag:TARGET:DX,DY    key:Shift+ArrowUp    type:WORDS    go:#/ADDRESS    wait:MS
//   list[:TARGET]        every control on the screen (in TARGET): what is written on it, and its tip
//   text[:TARGET]        the words there          eval:JAVASCRIPT      say what it gives (S88.song is the song)
//   shot:FILE.png[:TARGET]   a picture            size:390,844         the window's size, first
//   machine              the full machine's page instead of the Studio (the address is then its query, as ?page=notes)
import { chromium, serve, root } from '../../tests/browser/site.mjs';

/** a page of the Studio, ready: { page, at, browser, find, act } */
export async function open({ size = [1280, 900], scale = 1, machine = false } = {}) {
  const at = await serve(root + '/ui'), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: scale });
  const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300))); page.on('dialog', d => d.accept());
  const go = async a => { if (page.url().startsWith(at) && a.startsWith('#') && !machine) await page.evaluate(h => { location.hash = h; }, a); else { await page.goto(at + (machine ? 'machine.html' : '') + a); await page.waitForFunction(() => window.S88 && window.S88.song && window.S88.song.tracks, null, { timeout: 60000 }); await page.waitForTimeout(2500); } await page.waitForTimeout(900); };
  const mark = t => page.evaluate(t => { const [, name, nth] = /^(.*?)(?:#(\d+))?$/.exec(t), seen = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, k = +(nth || 1) - 1, norm = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(), want = norm(name);
    document.querySelectorAll('[data-drive]').forEach(e => e.removeAttribute('data-drive')); let l = name.startsWith('css=') ? [...document.querySelectorAll(name.slice(4))].filter(seen) : null;
    if (!l) { const all = [...document.querySelectorAll('button,a,input,select,textarea,summary,label,canvas,[title],[role],[data-do],h1,h2,h3')].filter(seen); for (const f of [e => norm(e.innerText) === want, e => norm(e.getAttribute('aria-label')) === want || norm(e.title) === want, e => norm(e.title).startsWith(want) || norm(e.getAttribute('aria-label')).startsWith(want), e => norm(e.innerText).split(' ').slice(0, want.split(' ').length).join(' ') === want]) { l = all.filter(f); const top = l.filter(e => { const r = e.getBoundingClientRect(), x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return x && (e.contains(x) || x.contains(e)); }); if (top.length) l = top; if (l.length) break; } }
    if (!l[k]) return null; l[k].setAttribute('data-drive', '1'); return true; }, t);
  const find = async t => { for (let i = 0; i < 20; ++i) { if (await mark(t)) return page.locator('[data-drive]').first(); await page.waitForTimeout(150); } throw Error('Nothing on the screen is called ' + t); };
  const list = t => page.evaluate(t => { const box = t ? document.querySelector('[data-drive]') : document, out = [], had = new Set(); for (const e of box.querySelectorAll('button,a,input,select,textarea,summary,[title],[role=slider]')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue; const s = (e.tagName.toLowerCase() + ' | ' + (e.innerText || e.value || '').replace(/\s+/g, ' ').slice(0, 40) + ' | ' + (e.title || e.getAttribute('aria-label') || '').slice(0, 110)); if (!had.has(s)) { had.add(s); out.push(s); } } return out; }, t);
  const act = async a => { const [, w, rest = ''] = /^(\w+)(?::([\s\S]*))?$/.exec(a);
    if (['click', 'dbl', 'right', 'hover'].includes(w)) { const x = await find(rest); await x.scrollIntoViewIfNeeded().catch(() => {}); if (w === 'click') await x.click({ timeout: 5000 }); if (w === 'dbl') await x.dblclick({ timeout: 5000 }); if (w === 'right') await x.click({ button: 'right', timeout: 5000 }); if (w === 'hover') await x.hover(); }
    else if (w === 'drag') { const [, t, dx, dy] = /^(.*):(-?\d+),(-?\d+)$/.exec(rest), b = await (await find(t)).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + +dx, y + +dy, { steps: 8 }); await page.mouse.up(); }
    else if (w === 'key') await page.keyboard.press(rest); else if (w === 'type') await page.keyboard.type(rest); else if (w === 'go') await go(rest); else if (w === 'wait') await page.waitForTimeout(+rest);
    else if (w === 'list') { if (rest) await find(rest); return (await list(rest)).join('\n'); }
    else if (w === 'text') return rest ? (await find(rest)).innerText() : page.evaluate(() => document.body.innerText);
    else if (w === 'eval') return JSON.stringify(await page.evaluate(rest));
    else if (w === 'shot') { const [, f, t] = /^([^:]+?\.png)(?::(.*))?$/.exec(rest); if (t) await (await find(t)).screenshot({ path: f }); else await page.screenshot({ path: f }); return 'took ' + f; }
    else throw Error('No action ' + w); await page.waitForTimeout(250); return ''; };
  return { page, at, browser, find, act, go, errors };
}
if (process.argv[1].endsWith('drive.mjs')) {
  let a = process.argv.slice(2), size = [1280, 900]; const machine = a.includes('machine'), s = a.find(x => x.startsWith('size:')); if (s) size = s.slice(5).split(',').map(Number); a = a.filter(x => x !== 'machine' && !x.startsWith('size:'));
  const d = await open({ size, machine }); let bad = 0;
  try { await d.go(a[0] || '#/'); for (const x of a.slice(1)) { const r = await d.act(x); console.log('- ' + x + (r ? '\n' + r : '')); } console.log('now at ' + await d.page.evaluate(() => location.hash)); } catch (e) { console.log('STOPPED: ' + String(e.message).split('\n')[0]); bad = 1; }
  for (const e of new Set(d.errors)) console.log('page error: ' + e); await d.browser.close(); process.exit(bad);
}
