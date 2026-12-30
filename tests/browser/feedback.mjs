// Comments on the page itself (ui/feedback.js, tools/feedback): on eight screens, at a desk and on a phone, a thing is chosen, no
// control works meanwhile, the comment is in the keeper's folder, and its answer is seen in the list. Then a draft and a reload, the
// keys alone, a page with no keeper, and what waited in the browser going over when there is one. The folder is a temporary one.
import { listeningPort } from '../../tools/listening-port.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { server } from '../../tools/feedback/serve.mjs';
import { open as store } from '../../tools/feedback/store.mjs';
import { chromium, home, root } from './site.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'feedback-')), kept = store(dir), errors = [];
const gather = (...words) => execFileSync(process.execPath, [path.join(root, 'tools/feedback/gather.mjs'), ...words],
  { encoding: 'utf8', env: { ...process.env, STELLATE_FEEDBACK: dir } });
const host = server(path.join(root, 'ui'), { dir });
await new Promise(ok => host.listen(0, '127.0.0.1', ok));
host.unref();
const site = `http://127.0.0.1:${listeningPort(host)}/`, browser = await chromium.launch();

const DESK = { viewport: { width: 1280, height: 800 } }, PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const whole = p => p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });
async function open(url, how = DESK) {
  const context = await browser.newContext(how), p = await context.newPage();
  p.on('pageerror', e => errors.push(url + ' ' + String(e.stack).slice(0, 300)));
  await p.goto(url);
  await whole(p);
  await p.waitForTimeout(1200);
  return p;
}
const icon = (p, key = 'feedback') => p.locator(`.fb [data-k=${key}]`).last();
const press = (p, what) => p.viewportSize().width < 600 ? what.tap() : what.click();
/** what must not change while one chooses and writes */
const state = p => p.evaluate(() => JSON.stringify([window.S88.song, window.S88Doc.history.length, location.hash, !!window.S88Start.open, !!window.S88.playing]));
/** and when the page has written where it is, after the test itself has scrolled it */
const settled = async p => { await p.waitForTimeout(600); return state(p); };
/** the editor, the room or the map that is in front */
const where = p => p.evaluate(() => { const q = window.S88App.nav.where(); return /map$/.test(q.view) ? 'map' : q.at; });
/** the same as it was; if not, only the first place where it differs */
const same = (now, was, label) => {
  let i = 0;
  while (i < was.length && now[i] === was[i]) ++i;
  assert(now === was, `${label}: ...${was.slice(i - 40, i + 60)}... is now ...${now.slice(i - 40, i + 60)}...`);
};
/** the middle of what is seen of the first of these, on the page or in the frame of a room */
async function middle(p, selector) {
  const first = await p.waitForFunction(q => {
    const pages = [document, ...[...document.querySelectorAll('iframe')].map(f => f.contentDocument).filter(Boolean)];
    return pages.flatMap(d => [...d.querySelectorAll(q)]).find(e => e.getClientRects().length);
  }, selector, { timeout: 30000 });
  await first.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
  await p.waitForTimeout(300);
  const [x, y, w, h] = await p.evaluate(el => window.S88FeedbackNames.seenOf(el), first);
  return [x + w / 2, y + h / 2];
}

const SCREENS = [
  { name: 'Front page', at: null, on: '.start-choice', is: /Write my first song/ },
  { name: 'Song', at: '#song', on: '.track [data-k^=cl]', is: /^Song, / },
  { name: 'Bass, Sound', at: '#t1.sound', on: '[role=slider][data-k*=level]', is: /^Bass, .*Level slider$/ },
  { name: 'Keys, Notes', at: '#t2.p3', on: '[data-k=roll]', is: /^Keys, (Note )?[A-G]/, drawn: true },
  { name: 'Mix', at: '#mix', on: '[data-card=t1] [aria-label*=Mute]', is: /Mute Bass/ },
  { name: 'Library', at: '#map/at/lib', on: '.za-map canvas', is: /^(Map|Library), \w+/, drawn: true },
  { name: 'Orrery Kestrel', at: '#rack:orrery-kestrel/in', on: '[role=slider][aria-label*=CUTOFF]', is: /CUTOFF$/ },
  { name: 'A first song', at: '#manual.first-song/in', on: '.room h1', is: /A first song/ },
];
try {
  for (const [size, how] of [['desk', DESK], ['phone', PHONE]]) for (const s of SCREENS) {
    const label = s.name + ', ' + size, p = await open(s.at === null ? site : site + '?demo=river' + s.at, how), said = `${label}: too bright`;
    const [x, y] = await middle(p, s.on), was = await settled(p), place = await where(p), b = await icon(p).boundingBox();
    const least = size === 'phone' ? 44 : 42; // (docs/GRID.md: what is pressed is 42 px at a desk, more under a finger)
    assert(b.width >= least && b.height >= least && b.y < 130 && b.x > how.viewport.width * 0.6, `${label}: the icon is at the top right, ${JSON.stringify(b)}`);
    await press(p, icon(p));
    if (how.hasTouch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
    const sheet = p.locator('.fb-sheet');
    await sheet.waitFor();
    assert.match(await sheet.locator('h2').textContent(), s.is, label);
    same(await state(p), was, `${label}: nothing was worked`);
    await sheet.locator('textarea').fill(said);
    if (size === 'desk') await p.keyboard.press('Control+Enter'); else await press(p, sheet.locator('[data-k=feedback-send]'));
    await assert.doesNotReject(p.waitForFunction(() => window.S88Feedback.notes()[0]?.served, null, { timeout: 10000 }), label);
    const note = kept.notes().find(n => n.text === said);
    assert(note && note.screen.name === s.name, `${label}: it is kept, on ${note?.screen.name}`);
    assert.equal(!!note.thing.at, !!s.drawn, `${label}: a point is kept in a drawing alone`);
    assert.match(kept.song(note.song.file), /song\.put/);
    gather('answer', note.id, 'It is darker now', '--commit', 'abc1234');
    await press(p, icon(p, 'feedback-list'));
    const answer = p.locator(`.fb-panel [data-note="${note.id}"] blockquote`);
    await answer.waitFor();
    assert.match(await answer.textContent(), /It is darker now\s*abc1234/);
    same(await state(p), was, `${label}: the song is as it was`);
    // ---- and from another screen it goes back there
    if (size === 'desk' && s.at && s.name !== 'Song') {
      await p.evaluate(() => window.S88App.nav.song());
      await p.waitForTimeout(600);
      if (!await p.locator('.fb-panel').count()) await icon(p, 'feedback-list').click();
      await p.locator(`[data-k="go ${note.id}"]`).click();
      await p.locator('.fb-ring').waitFor({ timeout: 15000 });
await p.waitForTimeout(400);
      assert.equal(await where(p), place, label);
    }
    gather('close', note.id);
    await p.context().close();
  }

  // ---- by the keys alone, and a draft that outlives the page
  let p = await open(site + '?demo=river#mix');
  await icon(p).focus();
  await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(() => window.S88Feedback.open), 'choose');
  await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(() => window.S88Feedback.open + document.activeElement.dataset.k), 'feedback');
  await p.keyboard.press('Enter');
  await p.locator('[data-k=play]').first().focus();
  const was = await state(p);
  await p.keyboard.press('Space');
  await p.locator('.fb-sheet textarea').waitFor();
  same(await state(p), was, 'the key chose it and did not play');
  await p.keyboard.type('half a thought');
  const name = await p.locator('.fb-sheet h2').textContent();
  await p.reload();
  await whole(p);
  await p.waitForTimeout(800);
  await icon(p, 'feedback-list').click();
  await p.locator('.fb-panel [data-k^="draft "]').click();
  assert.deepEqual([await p.locator('.fb-sheet h2').textContent(), await p.locator('.fb-sheet textarea').inputValue()], [name, 'half a thought']);
  await p.keyboard.press('Escape');
  assert.equal(kept.notes().filter(n => n.text === 'half a thought').length, 0);
  await p.context().close();

  // ---- with no keeper it stays here; and when there is one, it goes over
  p = await open(home('#mix'));
  await p.evaluate(() => window.S88C.exec('feedback.add', { text: 'only here' }));
  await p.waitForTimeout(500);
  await icon(p, 'feedback-list').click();
  assert.equal(await p.locator('.fb-panel [data-k=feedback-copy], .fb-panel [data-k=feedback-file]').count(), 2);
  await p.reload();
  await whole(p);
  assert.deepEqual(await p.evaluate(() => window.S88Feedback.notes().map(n => n.text)), ['only here']);
  await p.context().route('**/feedback*', async route => {
    const q = route.request(), r = await fetch(site + 'feedback', { method: q.method(), headers: { 'Content-Type': 'application/json', Origin: site.slice(0, -1) }, body: q.postData() || undefined });
    await route.fulfill({ status: r.status, contentType: r.headers.get('content-type'), body: await r.text() });
  });
  // (a server with a keeper says so with the page)
  await p.context().route(u => u.pathname === '/', async route => route.request().method() === 'HEAD'
    ? route.fulfill({ status: 200, headers: { 'x-stellate-feedback': 'kept' }, body: '' }) : route.fallback());
  await p.evaluate(() => window.S88Feedback.load());
  assert.equal(kept.notes().filter(n => n.text === 'only here' && n.song.file).length, 1);
  assert.equal(await p.evaluate(() => localStorage.getItem('s88.feedback.waiting')), '[]');
  assert.deepEqual(errors, []);
  console.log('comments: eight screens at two sizes, the keys, a draft, and a page with no keeper');
} finally {
  await browser.close();
  host.closeAllConnections();
  host.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
