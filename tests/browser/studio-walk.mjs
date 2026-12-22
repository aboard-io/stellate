// THE STUDIO, walked: a seeded hand presses, drags and types at whatever is on the screen, the least tried first, and
// after each move the song must still be valid, with no error and no action the Studio does not know. It writes what it
// reached and what nothing led to (tests/browser/studio-covered.json, which git ignores). Minutes long, so run it when asked:
//   NODE_PATH=../stellate/node_modules node tests/browser/studio-walk.mjs [--steps 3000] [--seed 1] [--pages 4]
import { writeFileSync, readFileSync } from 'node:fs';
import { chromium, studio, root } from './site.mjs';
const arg = (name, or) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : Number(process.argv[i + 1]); };
const STEPS = arg('steps', 3000), SEED = arg('seed', 1), PAGES = arg('pages', 4);
const START = ['', '#/library/songs', '#/library/racks', '#/library/genres', '#/library/learn', '#/library/studios', '#/source/songs/river', '#/library/pictures', '#/?section=5&over=notes/5/0/1', '#/?section=5&over=notes/5/1/1'];

const inPage = () => { // before the page's own scripts
  const heard = new WeakMap(), add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, ...rest) { if (this instanceof Element) heard.set(this, (heard.get(this) || new Set()).add(type)); return add.call(this, type, ...rest); };
  // nothing leaves the page: no file dialog, download, print, or new window
  const click = HTMLElement.prototype.click;
  HTMLInputElement.prototype.click = function () { if (this.type !== 'file') click.call(this); };
  HTMLAnchorElement.prototype.click = function () { if (!this.download) click.call(this); };
  window.open = () => null; window.print = () => {}; window.alert = () => {}; window.confirm = () => true; window.prompt = () => 'WALK';
  const acts = ['click', 'pointerdown', 'mousedown', 'change', 'input', 'dblclick', 'contextmenu', 'wheel', 'keydown'];
  const seen = new Map(), done = new Set();
  window.__walk = {
    seen, done, trail: [],
    candidates() {
      const out = [];
      for (const el of document.querySelectorAll('body *')) {
        const on = heard.get(el), own = el.matches('button, select, input, textarea, summary, [role=slider], [role=button], a[href^="#"]');
        if (!own && !(on && acts.some(a => on.has(a)))) continue;
        if (el.closest('iframe') || el.disabled || el.type === 'file') continue;
        const r = el.getBoundingClientRect(); if (r.width < 3 || r.height < 3) continue;
        out.push(el);
      }
      return out;
    },
    // what kind of thing it is: its tag, classes and words, without the numbers that make each one of a row its own
    key: el => (el.tagName + '.' + String(el.className.baseVal ?? el.className) + '|' + (el.getAttribute('aria-label') || el.title || el.textContent || '').trim().slice(0, 48)).replace(/active|is-on|\d+(\.\d+)?/g, '#'),
    step(rand) {
      const all = this.candidates(); if (!all.length) return null;
      let low = Infinity; const by = all.map(el => { const k = this.key(el), n = seen.get(k) || 0; if (n < low) low = n; return [el, k, n]; });
      const pool = by.filter(x => x[2] === low), [el, k] = pool[Math.floor(rand() * pool.length)];
      seen.set(k, (seen.get(k) || 0) + 1); this.trail.push(k); if (this.trail.length > 12) this.trail.shift();
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = el.getBoundingClientRect(), at = (u, v) => ({ bubbles: true, cancelable: true, composed: true, clientX: r.left + r.width * u, clientY: r.top + r.height * v, button: 0, buttons: 1, pointerId: 1, isPrimary: true, pointerType: 'mouse' });
      const fire = (C, type, o) => el.dispatchEvent(new C(type, o)), u = rand(), v = rand();
      if (el.tagName === 'SELECT') { if (el.options.length) { el.selectedIndex = Math.floor(rand() * el.options.length); fire(Event, 'input', { bubbles: true }); fire(Event, 'change', { bubbles: true }); } return k; }
      if (el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea')) {
        const words = ['', '0', '-1', '99999', '1e9', 'NaN', 'a b', '<b>x</b>', '"', '= c4 e g', 'bpm 128', 'é♭ 𝄞', 'x'.repeat(300)];
        const set = Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set;
        el.focus(); set.call(el, words[Math.floor(rand() * words.length)]); fire(Event, 'input', { bubbles: true }); fire(Event, 'change', { bubbles: true });
        if (rand() < 0.6) fire(KeyboardEvent, 'keydown', { bubbles: true, cancelable: true, key: 'Enter' }); el.blur(); return k;
      }
      const w = rand();
      fire(PointerEvent, 'pointerdown', at(u, v)); fire(MouseEvent, 'mousedown', at(u, v));
      if (w < 0.3) for (let i = 0; i < 3; ++i) { const o = at(rand(), rand()); fire(PointerEvent, 'pointermove', o); window.dispatchEvent(new PointerEvent('pointermove', o)); }
      const end = { ...at(rand(), rand()), buttons: 0 }; fire(PointerEvent, 'pointerup', end); window.dispatchEvent(new PointerEvent('pointerup', end)); fire(MouseEvent, 'mouseup', end); window.dispatchEvent(new MouseEvent('mouseup', end));
      if (el.click) el.click(); else fire(MouseEvent, 'click', at(u, v));
      if (w > 0.9) fire(MouseEvent, 'dblclick', at(u, v));
      if (w > 0.95) fire(KeyboardEvent, 'keydown', { bubbles: true, cancelable: true, key: ['ArrowUp', 'ArrowDown', 'Delete', 'Home', 'End', ' '][Math.floor(rand() * 6)] });
      return k;
    },
    // what is wrong with the song now, or ''
    wrong() {
      const s = window.S88 && window.S88.song; if (!s) return 'no song';
      const bad = window.S88Schema.validate(s); if (bad.length) return 'the song is not valid: ' + bad.slice(0, 3).map(x => typeof x === 'string' ? x : JSON.stringify(x)).join('; ');
      let nan = ''; const look = (x, at) => { if (nan) return; if (typeof x === 'number' && !Number.isFinite(x)) nan = at; else if (x && typeof x === 'object') for (const k in x) look(x[k], at + '.' + k); }; look(s, 'song');
      return nan && nan + ' is not a number';
    },
  };
};
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const known = new Set([...readFileSync(root + 'ui/spl-ui.js', 'utf8').matchAll(/^ {4}case '.*$/gm)].flatMap(m => [...m[0].matchAll(/case '([a-z0-9_]+)'/g)].map(x => x[1]))
  .concat([...readFileSync(root + 'ui/kit/video.js', 'utf8').matchAll(/^ {2}(video_[a-z0-9_]+)\(/gm)].map(m => m[1]))); // (the video's own actions are there)
const reached = new Map(), faults = new Map();
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const fault = (what, trail) => { const k = what.replace(/127\.0\.0\.1:\d+/g, 'HOST').replace(/\?v=\d+/g, '').slice(0, 260); const f = faults.get(k); if (f) f.n++; else { faults.set(k, { n: 1, trail }); console.log('FAULT', k, '\n   after', trail.slice(-5).join('  >  ')); } };
await Promise.all(Array.from({ length: PAGES }, async (_, w) => {
  const rand = rng(SEED * 1000 + w); let page, trail = [];
  const open = async place => {
    if (page) await page.context().close().catch(() => {});
    page = await (await browser.newContext({ viewport: w % 4 === 3 ? { width: 390, height: 780 } : { width: 1280, height: 860 }, serviceWorkers: 'block' })).newPage();
    page.on('pageerror', e => fault(String(e.stack || e).split('\n').slice(0, 3).join(' '), trail)); page.on('console', m => { if (m.type() === 'error' && /render/i.test(m.text())) fault(m.text().split('\n')[0], trail); }); page.on('dialog', d => d.dismiss().catch(() => {}));
    await page.addInitScript(inPage); await page.goto(studio(place)); await page.waitForFunction(() => window.S88SplHome && window.S88?.song?.tracks, null, { timeout: 60000 }); await page.waitForTimeout(600);
    await page.evaluate(() => { window.S88SplHome.watch = a => window.__walk.done.add(String(a.do)); });
  };
  const collect = async () => { for (const d of await page.evaluate(() => [...window.__walk.done])) reached.set(d, (reached.get(d) || 0) + 1); };
  for (let i = 0; i < STEPS / PAGES; ++i) {
    try {
      if (i % 120 === 0) { if (page) await collect(); await open(START[(w + i / 120) % START.length]); }
      const seed = Math.floor(rand() * 2 ** 31);
      const r = await Promise.race([page.evaluate(async seed => {
        let s = seed; const rnd = () => { s = Math.imul(s ^ s >>> 15, 2246822507) + 0x9E3779B9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; };
        const k = window.__walk.step(rnd); await new Promise(ok => setTimeout(ok, 30)); return { k, wrong: window.__walk.wrong(), trail: window.__walk.trail };
      }, seed), new Promise((_, no) => setTimeout(() => no(new Error('the page did not answer in 20 s')), 20000))]);
      trail = r.trail; if (r.wrong) { fault(r.wrong, trail); await collect(); await open(START[Math.floor(rand() * START.length)]); }
    } catch (e) {
      const m = String(e && e.message || e).split('\n')[0];
      if (!/navigation|context was destroyed/i.test(m)) fault(m, trail);
      await open(START[Math.floor(rand() * START.length)]).catch(() => {});
    }
  }
  await collect().catch(() => {});
}));
await browser.close();
const unknown = [...reached.keys()].filter(d => !known.has(d)), missed = [...known].filter(d => !reached.has(d)).sort();
writeFileSync(root + 'tests/browser/studio-covered.json', JSON.stringify({ steps: STEPS, seed: SEED, reached: [...reached.keys()].sort(), unknown, missed, faults: [...faults].map(([what, f]) => ({ what, ...f })) }, null, 1));
console.log(`${reached.size} actions reached of ${known.size}; ${unknown.length} it does not know${unknown.length ? ': ' + unknown.join(', ') : ''}; ${faults.size} faults`);
process.exit(faults.size || unknown.length ? 1 : 0);
