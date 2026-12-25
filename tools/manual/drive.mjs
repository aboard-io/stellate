// The page in a browser, driven from the command line: to do a manual's steps as they are written, and to take its figures.
//   node tools/manual/drive.mjs '#ADDRESS' ACTION ...        (Playwright by NODE_PATH, as tests/browser)
// An address is one of the page's own: #song, #t2.sound, #room:export/in, #sounds.keys, #studio:acid/in, #manual.notes.
// Actions, in order. TARGET is what is written on a control, what its tip or its name for a screen reader starts with, a CSS
// selector after "css=", a thing on the plane by its address after "plane=" (plane=t1.filter), or a place in the window "X,Y".
// "drawer=NAME" looks in the drawer only: what is open there is often on the plane too, with the same names.
//   click:TARGET  dbl:TARGET  right:TARGET  hover:TARGET     a press; "TARGET#2" is the second one that fits, of the ones not covered
//   drag:TARGET:DX,DY    key:Shift+ArrowUp    type:WORDS    go:#ADDRESS    wait:MS    wheel:X,Y:DY    zoom:X,Y:DY (nearer under 0, further over 0)
//   hold:FILE:TARGET  drop:FILE:TARGET     a file from this computer, held over a place and let go there
//   track:3             choose the third track, wherever it stands
//   frame:on  frame:off  the targets after it are in the studio, lab or rack that is open (a page of its own in the window)
//   list[:TARGET]        every control on the screen (in TARGET): what is written on it, and what it says of itself
//   text[:TARGET]        the words there          eval:JAVASCRIPT      say what it gives (S88.song is the song)
//   shot:FILE.png[:TARGET]   a picture            size:390,844         the window's size, first
import { readFileSync } from 'node:fs';
import { chromium, serve, root } from '../../tests/browser/site.mjs';

/** a page, ready: { page, at, browser, find, act, go, box, errors } */
export async function open({ size = [1440, 900], scale = 1 } = {}) {
  const at = await serve(root + '/ui'), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: scale });
  const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300))); page.on('dialog', d => d.accept()); let inside = page;
  const whole = () => page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });
  /** go to an address: at once, with no flight. The first one opens the page there. #map and #map/ADDRESS are the map, the rest is the song's own page */
  const go = async a => { const whole1 = String(a || '#song').replace(/^#/, '') || 'song', onMap = /^map(\/|$)/.test(whole1), id = onMap ? whole1.slice(4) : whole1; inside = page;
    if (!page.url().startsWith(at)) { await page.goto(at.replace(/\/?$/, '/') + '#song'); /* (the plain address is the start page) */ await whole(); await page.waitForTimeout(800); }
    const ok = await page.evaluate(([i, map]) => { const S = window.S88Surface; window.S88Plain.closeMenu(); S.finder.close(); S.page.leave(); if (S.go && !!S.mapped !== map) S.go(map); return i ? S.visit(i, 0) : true; }, [id, onMap]); if (!ok) throw Error('There is no place ' + a); await page.waitForTimeout(/\/in$/.test(id) ? 1800 : 900); };
  const mark = t => inside.evaluate(t => { const low = t.startsWith('drawer='), [, name, nth] = /^(.*?)(?:#(\d+))?$/.exec(low ? t.slice(7) : t), seen = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && getComputedStyle(e).visibility !== 'hidden'; }, k = +(nth || 1) - 1, norm = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(), want = norm(name);
    document.querySelectorAll('[data-drive]').forEach(e => e.removeAttribute('data-drive')); let l = name.startsWith('css=') ? [...document.querySelectorAll(name.slice(4))].filter(seen) : null;
    if (!l) { const all = [...document.querySelectorAll('button,a,input,select,textarea,summary,label,canvas,[title],[role],[data-k],h1,h2,h3')].filter(e => seen(e) && (!low || e.closest('.dock'))), says = e => [e.getAttribute('aria-label'), e.title].map(norm); for (const f of [e => norm(e.innerText) === want, e => says(e).includes(want), e => says(e).some(x => x.startsWith(want)), e => norm(e.innerText).split(' ').slice(0, want.split(' ').length).join(' ') === want]) { l = all.filter(f); const top = l.filter(e => { const r = e.getBoundingClientRect(), x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return x && (e.contains(x) || x.contains(e)); }); if (top.length) l = top; if (l.length) break; } }
    if (!l[k]) return null; l[k].setAttribute('data-drive', '1'); return true; }, t);
  const find = async t => { for (let i = 0; i < 20; ++i) { if (await mark(t)) return inside.locator('[data-drive]').first(); await page.waitForTimeout(150); } throw Error('Nothing on the screen is called ' + t); };
  /** where a target is in the window: { x, y, width, height } */
  const box = async t => { if (Array.isArray(t)) return { x: t[0], y: t[1], width: t[2] || 0, height: t[3] || 0 }; const at = /^(-?\d+),(-?\d+)$/.exec(t); if (at) return { x: +at[1], y: +at[2], width: 0, height: 0 };
    if (/^plane=/.test(t)) { const b = await page.evaluate(id => { const S = window.S88Surface, it = S.find(id) || S.map.dist.find(d => d.id === id), v = S.view; return it && { x: (it.x - v.x) * v.z, y: (it.y - v.y) * v.z, width: it.w * v.z, height: it.h * v.z }; }, t.slice(6)); if (!b) throw Error('Nothing on the plane is called ' + t); return b; }
    return (await find(t)).boundingBox(); };
  const onPlane = t => /^plane=|^-?\d+,-?\d+$/.test(t), mid = b => [b.x + b.width / 2, b.y + b.height / 2];
  const list = t => inside.evaluate(t => { const box = t ? document.querySelector('[data-drive]') : document, out = [], had = new Set(); for (const e of box.querySelectorAll('button,a,input,select,textarea,summary,[title],[role=slider],[role=switch],[role=menuitem]')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue; const s = (e.tagName.toLowerCase() + ' | ' + (e.innerText || e.value || '').replace(/\s+/g, ' ').slice(0, 40) + ' | ' + (e.getAttribute('aria-label') || '').slice(0, 70) + ' | ' + (e.title || '').slice(0, 110)); if (!had.has(s)) { had.add(s); out.push(s); } } return out; }, t);
  const act = async a => { const [, w, rest = ''] = /^(\w+)(?::([\s\S]*))?$/.exec(a);
    if (['click', 'dbl', 'right', 'hover'].includes(w)) { if (onPlane(rest)) { const [x, y] = mid(await box(rest)); if (w === 'hover') await page.mouse.move(x, y); else await page.mouse.click(x, y, { button: w === 'right' ? 'right' : 'left', clickCount: w === 'dbl' ? 2 : 1 }); await page.waitForTimeout(700); }
      else { const x = await find(rest), at = async () => mid(await x.boundingBox()); await x.evaluate(e => { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); for (const q of ['html', 'body', '#daw']) { const b = document.querySelector(q); if (b) b.scrollLeft = b.scrollTop = 0; } }); /* (the window itself never scrolls: only what is in it) */ await page.waitForTimeout(60); const [px, py] = await at();
        if (w === 'hover') await page.mouse.move(px, py); else await page.mouse.click(px, py, { button: w === 'right' ? 'right' : 'left', clickCount: w === 'dbl' ? 2 : 1 }); } }
    else if (w === 'drag') { const [, t, dx, dy] = /^(.*):(-?\d+),(-?\d+)$/.exec(rest), [x, y] = mid(await box(t)); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + +dx, y + +dy, { steps: 8 }); await page.mouse.up(); }
    else if (w === 'wheel') { const [, x, y, d] = /^(\d+),(\d+):(-?\d+)$/.exec(rest); await page.mouse.move(+x, +y); await page.mouse.wheel(0, +d); }
    else if (w === 'zoom') { const [, x, y, d] = /^(\d+),(\d+):(-?\d+)$/.exec(rest); await page.mouse.move(+x, +y); await page.keyboard.down('Control'); for (let i = 0, n = Math.ceil(Math.abs(d) / 60); i < n; ++i) await page.mouse.wheel(0, d / n); await page.keyboard.up('Control'); await page.waitForTimeout(500); }
    else if (w === 'track') await page.evaluate(n => { const { g } = window.S88Surface.page; g.U.t = n - 1; g.U.pad = 0; g.U.sel = []; g.paint(); }, +rest);
    else if (w === 'frame') { if (rest === 'off') inside = page; else { const e = await page.waitForSelector('.room iframe', { timeout: 5000 }); inside = await e.contentFrame(); await page.waitForTimeout(1500); } }
    else if (w === 'key') await page.keyboard.press(rest); else if (w === 'type') await page.keyboard.type(rest); else if (w === 'go') await go(rest); else if (w === 'wait') await page.waitForTimeout(+rest);
    else if (w === 'list') { if (rest) await find(rest); return (await list(rest)).join('\n'); }
    else if (w === 'text') return rest ? (await find(rest)).innerText() : inside.evaluate(() => document.body.innerText);
    else if (w === 'eval') return JSON.stringify(await inside.evaluate(rest));
    else if (w === 'shot') { const [, f, t] = /^([^:]+?\.png)(?::(.*))?$/.exec(rest); if (t) await page.screenshot({ path: f, clip: await box(t) }); else await page.screenshot({ path: f }); return 'took ' + f; }
    else if (w === 'drop' || w === 'hold') { const [, f, t] = /^(.+?\.\w+):(.+)$/.exec(rest), [x, y] = mid(await box(t)), kind = { wav: 'audio/wav', mid: 'audio/midi', mp3: 'audio/mpeg' }[f.split('.').pop()] || ''; /* (a file over the page, and let go there) */
      await page.evaluate(([b, name, type, x, y, drop]) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], name, { type })); const e = document.elementFromPoint(x, y) || document.body; for (const k of drop ? ['dragover', 'drop'] : ['dragover']) e.dispatchEvent(new DragEvent(k, { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: d })); }, [readFileSync(f).toString('base64'), f.split('/').pop(), kind, x, y, w === 'drop']); await page.waitForTimeout(w === 'drop' ? 1500 : 200); }
    else throw Error('No action ' + w); await page.waitForTimeout(250); return ''; };
  return { page, at, browser, find, act, go, box, errors, get inside() { return inside; } };
}
if (process.argv[1].endsWith('drive.mjs')) {
  let a = process.argv.slice(2), size = [1440, 900]; const s = a.find(x => x.startsWith('size:')); if (s) size = s.slice(5).split(',').map(Number); a = a.filter(x => !x.startsWith('size:'));
  const d = await open({ size }); let bad = 0;
  try { await d.go(a[0]); for (const x of a.slice(1)) { const r = await d.act(x); console.log('- ' + x + (r ? '\n' + r : '')); } console.log('now at ' + await d.page.evaluate(() => location.hash)); } catch (e) { console.log('STOPPED: ' + String(e.message).split('\n')[0]); bad = 1; }
  for (const e of new Set(d.errors)) console.log('page error: ' + e); await d.browser.close(); process.exit(bad);
}
