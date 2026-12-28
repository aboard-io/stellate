// A room for a browser script: a studio, a lab or a rack opened in the page (home('#lab:drone/in')), and one thing to hold it by.
// What `room` gives is asked of two places. What is looked for or run (locator, evaluate, click, waitForSelector …) is asked of the
// room's own frame, which has the page's song, commands and engine; the hand, the keys, the size and downloads are the page's.
// A room of the page itself (room:face, room:score, learn:hanon) has no frame: there both are the page, and the rest is the same.
//   const p = await room(context, 'lab:drone', { errors })    a new page in CONTEXT (or a browser), at the room, whole and drawn
//   const p = held(page, 'studio:acid'); await p.moved('studio:acid')   a page that went there by itself
//   await p.enter('rack:cabinet-15')                          another room, without loading the page again
//   await p.moved('studio:loss')                          a control in the room has opened another one: hold that
//   await p.again()                                           the page loaded again, back in the same room
//   await p.out()                                             the room closed. p.page, the page itself, is where to look then
//   await p.at(x, y)                                          a place in the room, as a place in the window (locator.boundingBox() says it so already)
//   await p.place(fn, arg)                                    evaluate, for a FN that finds such a place: [x, y, more], or null
import { home } from './site.mjs';
const OF_ROOM = new Set(['locator', 'getByRole', 'getByText', 'getByLabel', 'getByPlaceholder', 'getByTitle', 'evaluate', 'evaluateHandle', 'waitForFunction', 'waitForSelector', 'click', 'dblclick', 'tap', 'fill', 'focus', 'press', 'selectOption', 'inputValue', 'getAttribute', 'textContent', 'innerText', 'isVisible', 'dragAndDrop', 'addScriptTag', 'addStyleTag', '$', '$$']);
/** the page is whole: the song, the library and the manual are on the plane */
export const whole = page => page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });
export async function room(context, id, { errors, page, ...options } = {}) {
  page = page || await context.newPage(options); if (errors) page.on('pageerror', e => errors.push(String(e.stack || e.message).slice(0, 400)));
  const p = held(page, id); await page.goto(home('#' + id + '/in')); await whole(page); await p.ready(); return p;
}
export function held(page, id) {
  let frame = null, here = id;
  // (a room is ready when the word that waits has gone and what it draws has a size)
  const ready = async () => {
    await page.waitForFunction(() => document.querySelectorAll('.room').length === 1, null, { timeout: 30000 }); // (the last one has gone)
    if (/^(room|learn|course|tut|tutorial):/.test(here)) { frame = page.mainFrame(); await page.waitForFunction(() => { const r = document.querySelector('.room > .nroom'); return r && r.children.length && !r.querySelector(':scope > .rwait'); }, null, { timeout: 60000 }); await page.waitForTimeout(450); return; }
    const el = await page.waitForSelector('.room iframe', { timeout: 60000 }); frame = await el.contentFrame();
    await frame.waitForFunction(() => { const r = document.getElementById('room'); return r && !r.querySelector(':scope > .wait') && r.querySelectorAll('*').length > 5; }, null, { timeout: 60000 })
      .catch(async () => { throw new Error(here + ' did not open: ' + (await frame.evaluate(() => document.body.innerText.slice(0, 200)).catch(() => 'no frame'))); });
    await page.waitForTimeout(450); // (it has grown from its tile to the whole window)
  };
  const own = {
    page, ready, get frame() { return frame; }, whole: () => whole(page),
    async enter(to) { here = to; if (!await page.evaluate(i => window.S88Surface.visit(i + '/in', 0), to)) throw new Error('nothing is called ' + to); await ready(); },
    async moved(to) { here = to; await page.waitForFunction(at => location.hash === '#' + at + '/in', to, { timeout: 30000 }); await ready(); },
    async again() { await page.reload(); await whole(page); await ready(); },
    async out() {
      const btn = page.locator('.za-f:has(.room) > .za-h button[data-key=close]');
      if (await btn.isVisible().catch(() => false)) await btn.click();
      else await page.evaluate(() => window.S88C.exec('go.shell', { name: 'classic' }));
      await page.locator('.room').waitFor({ state: 'detached' });
    },
    async place(fn, arg) { const q = await frame.evaluate(fn, arg); return q && [...await own.at(q[0], q[1]), ...q.slice(2)]; },
    async at(x, y) { const b = frame === page.mainFrame() ? { x: 0, y: 0 } : await page.locator('.room iframe').boundingBox(); return [b.x + x, b.y + y]; },
  };
  return new Proxy(page, { get(_, k) { if (k in own) return own[k]; if (k === 'then') return undefined; const from = OF_ROOM.has(k) ? frame : page, v = from[k]; return typeof v === 'function' ? v.bind(from) : v; } });
}
