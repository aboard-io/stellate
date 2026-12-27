// What a hand pulls in the drawings of the odd faces is held by ui/kit/hold.js: let go of, it is one step. Escape, or a second finger, and the
// song and its Undo are as if it had never been, and the hand may go on without changing anything.
//   node tests/browser/run.mjs odd-hold
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const browser = await chromium.launch(), errors = [], ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
/** where the hand takes hold, in the page: the middle of an element, or a place in a picture */
const mid = sel => `(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`, art = (id, q) => `(() => { const v = document.querySelector('.un-pic'), r = v.getBoundingClientRect(), A = window.S88UnrulyArt.${id}, w = v.clientWidth, h = v.clientHeight, x = window.S88Unruly.page.look(), p = ${q}; return [r.left + p[0], r.top + p[1]]; })()`;
/** the first hand of a drum machine's picture, where it stands now: Escape with nothing in the hand closes the page, so the middle of the picture will not do */
const own = `(() => { const c = document.querySelector('.db-pic canvas'), r = c.getBoundingClientRect(), k = r.width / c.parentNode.clientWidth, h = c.hands()[0]; return [r.left + h.x * k, r.top + h.y * k]; })()`;
const FACES = {
  sideboard: ['rack:sideboard', own, -160, -90], glass: ['rack:glass', own, -60, 0], cascade: ['rack:cascade', own, 0, 24], bellwether: ['rack:bellwether', mid('.pc-grip'), 40, 60],
  sextant: ['rack:sextant', mid('.sx-move input'), 40, 0], 'sextant graph': ['rack:sextant', `(() => { const e = document.querySelector('.sx-env canvas, canvas.sx-env'), r = e.getBoundingClientRect(), z = r.width / e.offsetWidth, [x, y] = e.dataset.at.split(' ')[1].split(',').map(Number); return [r.left + x * z, r.top + y * z]; })()`, 30, 20],
  frogs: ['lab:frogs', art('frogs', 'A.place(x.s.frogs[0], w, h)'), 60, -40], purl: ['lab:purl', art('purl', '[A.grid(w, h, x).x0 + A.grid(w, h, x).z / 2, 25]'), 0, 40],
};
async function face(name) {
  const [id, where, dx, dy] = FACES[name], p = await room(browser, id, { errors, viewport: { width: 1440, height: 900 } }); await p.waitForTimeout(1200);
  const at = async () => p.at(...await p.evaluate(where)), song = () => p.evaluate(() => [JSON.stringify(window.S88.song), window.S88Doc.history.length]), rest = () => p.waitForTimeout(350);
  const [x, y] = await at(), was = await song(), m = p.page.mouse;
  const pull = async () => { await m.move(x, y); await m.down(); for (const k of [.3, .6, 1]) { await m.move(x + dx * k, y + dy * k); await p.waitForTimeout(40); } };
  await pull(); await m.up(); await rest(); const one = await song(); assert.notEqual(one[0], was[0], name + ' is pulled'); assert.equal(one[1], was[1] + 1, name + ': one step');
  await p.evaluate(() => window.S88Doc.undo()); await rest(); assert.equal((await song())[0], was[0], name + ' undone'); const start = await song();
  await pull(); await p.page.keyboard.press('Escape'); await m.move(x + dx / 2, y + dy / 2); await m.up(); await rest(); assert.deepEqual(await song(), start, name + ': Escape');
  await pull(); await p.evaluate(() => { for (const [i, first] of [[91, true], [92, false]]) window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: i, pointerType: 'touch', isPrimary: first, bubbles: true })); }); await m.move(x, y + 5); await m.up(); await p.evaluate(() => { for (const i of [91, 92]) window.dispatchEvent(new PointerEvent('pointerup', { pointerId: i, pointerType: 'touch', bubbles: true })); }); await rest(); assert.deepEqual(await song(), start, name + ': a second finger');
  await pull(); await m.up(); await rest(); assert.equal((await song())[1], start[1] + 1, name + ' is pulled again'); await p.close(); console.log('ok  ', name);
}
let bad = 0;
try { const l = Object.keys(FACES).filter(k => !ONLY.length || ONLY.includes(k)); await Promise.all([0, 1, 2].map(async () => { while (l.length) { const k = l.shift(); await face(k).catch(e => { ++bad; console.log('FAIL', k, String(e.message).slice(0, 300)); }); } })); assert.deepEqual(errors, []); } finally { await browser.close(); }
process.exit(bad ? 1 : 0);
