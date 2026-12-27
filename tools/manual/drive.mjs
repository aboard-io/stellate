// The page in a browser, driven from the command line: to do a manual's steps as they are written, and to take its figures.
//   node tools/manual/drive.mjs '#ADDRESS' ACTION ...        (Playwright by NODE_PATH, as tests/browser)
// An address is one of the page's own: #song, #t2.sound, #room:export/in, #sounds.keys, #studio:acid/in, #manual.notes,
// #map (the map of the library).
// The song that is open is River, the example. new:song before the actions opens an empty one instead.
// Actions, in order. TARGET is what is written on a control, what its tip or its name for a screen reader starts with, a CSS
// selector after "css=", or a place in the window "X,Y". "editor=NAME" looks only in the editor that is open.
//   click:TARGET  dbl:TARGET  right:TARGET  hover:TARGET     a press; "TARGET#2" is the second one that fits, of the ones not covered
//   drag:TARGET:DX,DY    key:Shift+ArrowUp    type:WORDS    go:#ADDRESS    wait:MS    wheel:X,Y:DY    zoom:X,Y:DY (nearer under 0, further over 0)
//   hold:FILE:TARGET  drop:FILE:TARGET     a file from this computer, held over a place and let go there
//   track:3             choose the third track, wherever it stands
//   shell:map  shell:classic     the buttons Map and Song in the bar
//   see:TARGET          bring a control into the middle of the row it is in
//   frame:on  frame:off  the targets after it are in the studio, lab or rack that is open (a page of its own in the window)
//   list[:TARGET]        every control on the screen (in TARGET): what is written on it, and what it says of itself
//   text[:TARGET]        the words there          eval:JAVASCRIPT      say what it gives (S88.song is the song)
//   shot:FILE.png[:TARGET]   a picture            size:390,844         the window's size, first
import { readFileSync } from 'node:fs';
import { chromium, serve, root } from '../../tests/browser/site.mjs';

const ARGS = ['--disable-audio-output', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
/** where an editor stands: under the song, over it on a phone, and grown from its place on the map */
const EDITOR = '[data-in=work], [data-in=screen], [data-in=lock]';
const KINDS = { wav: 'audio/wav', mid: 'audio/midi', mp3: 'audio/mpeg' };

// ---- what runs in the page
/** marks the control that a target names. false: there is none */
function mark([t, EDITOR]) {
  const inEditor = t.startsWith('editor='), [, name, nth] = /^(.*?)(?:#(\d+))?$/.exec(inEditor ? t.slice(7) : t);
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(), want = norm(name), words = want.split(' ').length;
  const seen = e => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && getComputedStyle(e).visibility !== 'hidden';
  };
  const onTop = e => {
    const r = e.getBoundingClientRect(), x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return x && (e.contains(x) || x.contains(e));
  };
  document.querySelectorAll('[data-drive]').forEach(e => e.removeAttribute('data-drive'));
  let l = [];
  if (name.startsWith('css=')) l = [...document.querySelectorAll(name.slice(4))].filter(seen);
  else {
    const any = 'button,a,input,select,textarea,summary,label,canvas,[title],[role],[data-k],h1,h2,h3';
    const all = [...document.querySelectorAll(any)].filter(e => seen(e) && (!inEditor || e.closest(EDITOR)));
    const says = e => [e.getAttribute('aria-label'), e.title].map(norm);
    const ways = [
      e => norm(e.innerText) === want,
      e => says(e).includes(want),
      e => says(e).some(x => x.startsWith(want)),
      e => norm(e.innerText).split(' ').slice(0, words).join(' ') === want,
    ];
    for (const way of ways) {
      l = all.filter(way);
      const top = l.filter(onTop);
      if (top.length) l = top;
      if (l.length) break;
    }
  }
  const e = l[Number(nth || 1) - 1];
  e?.setAttribute('data-drive', '1');
  return !!e;
}
/** every control in the page, or in the marked one, a line each */
function everything(inOne) {
  const box = inOne ? document.querySelector('[data-drive]') : document, out = new Set();
  const any = 'button,a,input,select,textarea,summary,[title],[role=slider],[role=switch],[role=menuitem]';
  for (const e of box.querySelectorAll(any)) {
    const r = e.getBoundingClientRect(), said = (e.innerText || e.value || '').replace(/\s+/g, ' ').slice(0, 40);
    if (!r.width || !r.height) continue;
    out.add([e.tagName.toLowerCase(), said, (e.getAttribute('aria-label') || '').slice(0, 70), (e.title || '').slice(0, 110)].join(' | '));
  }
  return [...out];
}
/** a file over the page, and let go there */
function hold([b, name, type, x, y, drop]) {
  const dataTransfer = new DataTransfer(), e = document.elementFromPoint(x, y) || document.body;
  dataTransfer.items.add(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], name, { type }));
  for (const k of drop ? ['dragover', 'drop'] : ['dragover'])
    e.dispatchEvent(new DragEvent(k, { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer }));
}

/** a page, ready: { page, at, browser, find, act, go, box, errors }. fresh: with an empty song */
export async function open({ size = [1440, 900], scale = 1, fresh = false } = {}) {
  const at = await serve(root + '/ui'), browser = await chromium.launch({ args: ARGS });
  const phone = size[0] < 500 ? { hasTouch: true, isMobile: true } : {};
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: scale, ...phone });
  const errors = [], home = at.replace(/\/?$/, '/') + '#song'; // (the plain address is the start page)
  page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
  page.on('dialog', d => d.accept());
  let inside = page;

  /** go to an address, at once. The first one opens the page */
  const go = async a => {
    const id = String(a || '#song').replace(/^#/, '') || 'song';
    inside = page;
    if (!page.url().startsWith(at)) {
      await page.goto(home);
      await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });
      await page.waitForTimeout(800);
      if (!fresh) await page.evaluate(() => window.S88Start.example());
      await page.waitForTimeout(800);
    }
    const ok = await page.evaluate(id => {
      const S = window.S88Surface;
      window.S88Plain.closeMenu(); S.finder.close(); S.page.leave();
      return /^map(\/|$)/.test(id) ? S.arrive(id) : S.visit(id);
    }, id);
    if (ok === false) throw Error('There is no place ' + a);
    await page.waitForTimeout(/\/in$/.test(id) ? 1800 : 900);
  };
  const find = async t => {
    for (let i = 0; i < 20; ++i) {
      if (await inside.evaluate(mark, [t, EDITOR])) return inside.locator('[data-drive]').first();
      await page.waitForTimeout(150);
    }
    throw Error('Nothing on the screen is called ' + t);
  };
  const point = t => /^(-?\d+),(-?\d+)$/.exec(t);
  /** where a target is in the window: { x, y, width, height } */
  const box = async t => {
    if (Array.isArray(t)) return { x: t[0], y: t[1], width: t[2] || 0, height: t[3] || 0 };
    const p = point(t);
    return p ? { x: Number(p[1]), y: Number(p[2]), width: 0, height: 0 } : (await find(t)).boundingBox();
  };
  const middle = b => [b.x + b.width / 2, b.y + b.height / 2];

  /** the pointer on a target, which is brought into view. The window itself never scrolls: only what is in it */
  const reach = async t => {
    if (point(t)) return middle(await box(t));
    const x = await find(t);
    await x.evaluate(e => {
      e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (window !== window.top) return; // a studio in its frame is a page of its own, and scrolls
      for (const q of ['html', 'body', '#daw']) { const b = document.querySelector(q); if (b) b.scrollLeft = b.scrollTop = 0; }
    });
    await page.waitForTimeout(60);
    return middle(await x.boundingBox());
  };
  const press = how => async rest => page.mouse.click(...await reach(rest), how);
  const acts = {
    click: press({}), dbl: press({ clickCount: 2 }), right: press({ button: 'right' }),
    hover: async rest => page.mouse.move(...await reach(rest)),
    see: async rest => (await find(rest)).evaluate(e => {
      e.scrollIntoView({ block: 'nearest', inline: 'center' });
      for (const q of ['html', 'body', '#daw']) { const b = document.querySelector(q); if (b) b.scrollLeft = b.scrollTop = 0; }
    }),
    drag: async rest => {
      const [, t, dx, dy] = /^(.*):(-?\d+),(-?\d+)$/.exec(rest), [x, y] = middle(await box(t));
      await page.mouse.move(x, y); await page.mouse.down();
      await page.mouse.move(x + Number(dx), y + Number(dy), { steps: 8 }); await page.mouse.up();
    },
    wheel: async rest => {
      const [x, y, d] = rest.split(/[,:]/).map(Number);
      await page.mouse.move(x, y); await page.mouse.wheel(0, d);
    },
    zoom: async rest => {
      const [x, y, d] = rest.split(/[,:]/).map(Number), n = Math.ceil(Math.abs(d) / 60);
      await page.mouse.move(x, y); await page.keyboard.down('Control');
      for (let i = 0; i < n; ++i) await page.mouse.wheel(0, d / n);
      await page.keyboard.up('Control'); await page.waitForTimeout(500);
    },
    track: rest => page.evaluate(n => {
      const { g } = window.S88Surface.page;
      g.U.t = n - 1; g.U.pad = 0; g.U.sel = []; g.paint();
    }, Number(rest)),
    shell: async rest => { await page.evaluate(n => { window.S88App.nav.shell(n); }, rest); await page.waitForTimeout(1200); },
    frame: async rest => {
      if (rest === 'off') { inside = page; return; }
      inside = await (await page.waitForSelector('.room iframe', { timeout: 5000 })).contentFrame();
      await page.waitForTimeout(1500);
    },
    key: rest => page.keyboard.press(rest), type: rest => page.keyboard.type(rest),
    go, wait: rest => page.waitForTimeout(Number(rest)),
    list: async rest => { if (rest) await find(rest); return (await inside.evaluate(everything, !!rest)).join('\n'); },
    text: async rest => rest ? (await find(rest)).innerText() : inside.evaluate(() => document.body.innerText),
    eval: async rest => JSON.stringify(await inside.evaluate(rest)) || '',
    shot: async rest => {
      const [, path, t] = /^([^:]+?\.png)(?::(.*))?$/.exec(rest);
      await page.screenshot({ path, ...(t ? { clip: await box(t) } : {}) });
      return 'took ' + path;
    },
  };
  const file = drop => async rest => {
    const [, f, t] = /^(.+?\.\w+):(.+)$/.exec(rest), [x, y] = middle(await box(t));
    await page.evaluate(hold, [readFileSync(f).toString('base64'), f.split('/').pop(), KINDS[f.split('.').pop()] || '', x, y, drop]);
    await page.waitForTimeout(drop ? 1500 : 200);
  };
  acts.drop = file(true); acts.hold = file(false);
  const act = async a => {
    const [, w, rest = ''] = /^(\w+)(?::([\s\S]*))?$/.exec(a);
    if (!acts[w]) throw Error('No action ' + w);
    const said = await acts[w](rest);
    await page.waitForTimeout(250);
    return typeof said === 'string' ? said : '';
  };
  return { page, at, browser, find, act, go, box, errors, get inside() { return inside; } };
}

if (process.argv[1].endsWith('drive.mjs')) {
  let a = process.argv.slice(2);
  const size = a.find(x => x.startsWith('size:'))?.slice(5).split(',').map(Number), fresh = a.includes('new:song');
  a = a.filter(x => !/^(size|new):/.test(x));
  const d = await open({ size, fresh });
  let bad = 0;
  try {
    await d.go(a[0]);
    for (const x of a.slice(1)) { const r = await d.act(x); console.log('- ' + x + (r ? '\n' + r : '')); }
    console.log('now at ' + await d.page.evaluate(() => location.hash));
  } catch (e) { console.log('STOPPED: ' + String(e.message).split('\n')[0]); bad = 1; }
  for (const e of new Set(d.errors)) console.log('page error: ' + e);
  await d.browser.close(); process.exit(bad);
}
