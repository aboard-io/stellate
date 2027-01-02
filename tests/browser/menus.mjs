// Every menu of the page, opened as a hand opens it: node tests/browser/menus.mjs
// A menu has names and nothing else: no words under or beside an item but the keys that do the same (ui/kit/plain.js). No item
// is there twice, and no group is longer than nine unless it is a list of things. PRINT=1 prints them all, PRINT=json as data.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

// (what is chosen from a list as long as it is: scales, songs, sounds to move)
const LISTS = /lock|key-menu|metre|deck|lfoto|Language|known|scale/i;
const print = process.env.PRINT, found = new Map(), errors = [];
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

/** what is in the menu that is open, or null */
const read = p => p.evaluate(() => {
  const box = document.querySelector('.pl-pop:last-of-type .pl-sub:last-of-type') || document.querySelector('.pl-pop:last-of-type');
  if (!box) return null;
  const rows = [];
  for (const e of box.children) {
    if (e.matches('hr')) rows.push('-');
    else if (e.matches('h4')) rows.push({ head: e.textContent });
    else if (e.matches('button')) rows.push({ label: e.querySelector('span')?.textContent ?? e.textContent, side: e.querySelector('small, em')?.textContent || '', keys: e.querySelector('kbd')?.textContent || '', off: e.disabled || undefined, on: e.getAttribute('aria-checked') === 'true' || undefined, bad: e.classList.contains('bad') || undefined });
    else rows.push({ part: e.className || e.tagName.toLowerCase(), words: [...e.querySelectorAll('button, label, h4, p, small')].map(b => (b.getAttribute('aria-label') || b.textContent).trim()).filter(Boolean).slice(0, 40) });
  }
  return { name: box.getAttribute('aria-label'), rows };
});
const shut = async p => { for (let i = 0; i < 3 && await p.locator('.pl-pop').count(); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(30); } };
async function keep(p, name) {
  await p.waitForTimeout(120);
  const m = await read(p);
  if (m && m.rows.length && !found.has(name)) found.set(name, m);
  return m;
}
/** every button on screen that says it has a menu. Of the same kind (track 1, track 2), the first */
async function buttons(p, where) {
  const keys = await p.evaluate(() => [...document.querySelectorAll('[aria-haspopup=menu]')].filter(b => b.checkVisibility() && !b.disabled && b.getClientRects().length)
    .map((b, i) => { b.dataset.nth = i; return [i, b.dataset.k || b.getAttribute('aria-label') || b.textContent.trim()]; }));
  const seen = new Set();
  for (const [i, k] of keys) {
    const kind = k.replace(/\d+/g, '#');
    if (seen.has(kind)) continue;
    seen.add(kind);
    // (the page draws again after some, so a button is found by its key where it has one)
    const b = p.locator(`[data-nth="${i}"]`).first(), again = p.locator(`[data-k="${k}"]`).first();
    const at = await b.count() ? b : again;
    if (!await at.count()) continue;
    await at.evaluate(e => e.click()).catch(() => {});
    await keep(p, where + ': ' + kind);
    await shut(p);
  }
}
/** the right button on a thing, and then through the items named, each of which opens another menu */
async function right(p, sel, name, ...into) {
  const at = p.locator(sel).first();
  if (!await at.count()) { console.error('nothing at ' + sel); return; }
  await at.evaluate(e => { const r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.x + Math.min(20, r.width / 2), clientY: r.y + r.height / 2 })); });
  await keep(p, name);
  for (const x of into) {
    const it = p.locator('.pl-pop button').filter({ hasText: x }).first();
    if (!await it.count()) break;
    await it.click();
    await keep(p, name + ' > ' + String(x.source || x));
  }
  await shut(p);
}
async function through(p, sel, name, ...into) {
  await p.locator(sel).first().evaluate(e => e.click());
  await p.waitForTimeout(100);
  for (const x of into) {
    const it = p.locator('.pl-pop button').filter({ hasText: x }).first();
    if (!await it.count()) {
      // Previous songs depend on history. Every step of the Settings paths is required.
      if (/Settings/.test(name)) errors.push('no item ' + x + ' in ' + name);
      break;
    }
    await it.click();
    await keep(p, name + ' > ' + String(x.source || x));
  }
  await shut(p);
}

for (const [size, viewport] of [['desk', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const small = size === 'phone', p = await browser.newPage(small ? { viewport, isMobile: true, hasTouch: true } : { viewport });
  p.on('pageerror', e => errors.push(String(e.stack || e)));
  await p.goto(home('#song'));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.evaluate(() => window.S88Surface.page.g.browse.ready());
  const go = async at => { await p.evaluate(a => window.S88App.nav.open(a), at).catch(() => {}); await p.waitForTimeout(700); };
  await buttons(p, size + ' song');
  // (the song's menu lies open at the top of what the mark opens)
  await p.evaluate(`S88App.nav.side(true)`);
  const song = (/** @type {string} */ name) => `.finder .of-song button:text-is("${name}")`;
  await through(p, song('Settings'), size + ' song, Settings', /^Language/);
  await through(p, song('Settings'), size + ' song, Settings', /^Note nam/);
  await through(p, song('Settings'), size + ' song, Settings', /^Shortcuts/);
  await through(p, song('Open'), size + ' song, Open', /^Previous/);
  for (const name of ['New', 'Share']) await through(p, song(name), size + ' song, ' + name);
  await p.evaluate(`S88App.nav.side(false)`);
  await right(p, '.surface .track[data-t="1"] .rh, .surface .track[data-t="1"]', size + ' track');
  await right(p, '.surface .cell, .surface [data-k^=cell]', size + ' cell');
  await right(p, '.parts [data-k^=sec]', size + ' section');
  for (const at of ['t1.notes', 't1.sound', 't1.effects', 't0.sound', 't0.notes', 'mix', 'chords', 'tempo', 'video']) { await go(at); await buttons(p, size + ' ' + at); }
  for (const at of ['room:remix/in', 'room:compose/in', 'room:harmony/in', 'room:score/in', 'room:script/in', 'room:learn/in', 'room:recording/in', 'room:model/in', 'room:decks/in', 'room:reference/in', 'room:export/in', 'room:tuning/in']) {
    await p.evaluate(a => { location.hash = '#' + a; }, at);
    await p.waitForTimeout(1200);
    await buttons(p, size + ' ' + at);
  }
  await p.close();
}
await browser.close();

if (print === 'json') console.log(JSON.stringify([...found], null, 1));
else if (print) for (const [k, m] of found) console.log(`\n${k}  [${m.name}]\n` + m.rows.map(r => r === '-' ? '   ----' : r.head ? '   # ' + r.head : r.part ? '   {' + r.part + '} ' + r.words.join(' | ') : '   ' + (r.on ? '* ' : '') + r.label + (r.side ? '  <<' + r.side + '>>' : '') + (r.keys ? '  [' + r.keys + ']' : '') + (r.off ? '  (off)' : '') + (r.bad ? '  (last)' : '')).join('\n'));
console.log(found.size + ' menus');
assert(found.size > 100);
const wrong = [];
for (const [k, { rows }] of found) {
  for (const r of rows) if (r.side) wrong.push([k, r.label, 'words beside it: ' + r.side]);
  // (under heads of its own, a name can come again: a scale of two regions, a track that is an output and an instrument)
  let names = new Set(), group = [], headed = false;
  const over = () => {
    const doing = group.filter(r => r.label);
    if (!headed && !LISTS.test(k) && doing.length > 9) wrong.push([k, 'a group of ' + doing.length]);
    group = [];
  };
  for (const r of rows) {
    if (r === '-' || r.head) { over(); headed = !!r.head; if (r.head) names = new Set(); continue; }
    group.push(r);
    if (!r.label) continue;
    if (names.has(r.label)) wrong.push([k, r.label, 'twice']);
    names.add(r.label);
  }
  over();
}
assert.deepEqual(wrong, []);
assert.deepEqual(errors, []);
process.exit();
