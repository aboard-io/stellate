// THE TAPE IN THE ROOM, BY HAND AND IN TIME (ui/table/tape.js): a head that is dragged stops on a beat, and with Shift anywhere; the tape
// runs backwards, and stands still while a hand is on it; a marble let go on the move is flicked, and that is one step of undo.
//   node tests/browser/run.mjs room-tape-hand
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const errors = [], browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const open = async name => { const p = await room(browser, 'room', { errors, viewport: { width: 1200, height: 900 } }); await p.evaluate(n => S88C.exec('tabletop.use', { preset: n }), name); await p.waitForFunction(() => S88Table.page.room.state.shown); await p.evaluate(() => S88Table.page.room.all(true)); await p.waitForTimeout(400); return p; };
const tape = p => p.evaluate(() => JSON.parse(JSON.stringify(S88.song.tapeTable)));
const spot = (p, id) => p.place(id => { const r = S88Table.page.room, a = r.at(r.middle(id).slice(0, 3)), b = document.querySelector('.tb canvas').getBoundingClientRect(); return [b.left + a[0], b.top + a[1]]; }, id);
await Promise.all([
  (async () => { // ---- in time
    const p = await open('bark'); await p.evaluate(() => S88C.exec('tapeTable.bars', { value: 4 })); await p.waitForTimeout(400);
    const off = async () => { const t = await tape(p), v = (t.heads[2].at - t.heads[1].at) * await p.evaluate(() => S88App.tapeSteps()); return Math.abs(v - Math.round(v / 4) * 4); };
    /** the finger goes along the tape itself, so many sixteenths, or as many as are clear of what stands there */
    const slide = async steps => {
      await p.evaluate(() => S88Table.page.choose('h2')); await p.waitForTimeout(700);
      const way = await p.place(l => { const R = S88Table.page.room, P = S88TapePath, X = S88TapeTime, t = S88.song.tapeTable, o = S88App.tabletopTape(S88App.tabletop()), path = P.solve(t), n = S88App.tapeSteps(), b = document.querySelector('.tb canvas').getBoundingClientRect(), h = t.heads[2].at, up = R.middle('h2')[1], k = l.find(d => X.free(t, 'h2', X.one(h + d / n), path)); return k && Array.from({ length: 13 }, (_, i) => { const q = P.point(path, X.one(h + k / n * i / 12)), [x, y] = R.at([q.x + o.x, up, q.y + o.y]); return [b.left + x, b.top + y]; }); }, steps);
      assert(way, 'a clear place for it'); const at = await spot(p, 'h2'); await p.mouse.move(...at); await p.mouse.down(); for (const q of way) await p.mouse.move(at[0] + q[0] - way[0][0], at[1] + q[1] - way[0][1]); await p.mouse.up(); await p.waitForTimeout(200);
    };
    const was = (await tape(p)).heads[2].at; await slide([4.4, -4.4, 8.4, -8.4, 12.4, 16.4]); assert.notEqual((await tape(p)).heads[2].at, was); assert(await off() < 0.02, 'dragged, it stops on a beat of another head: ' + await off());
    await p.page.keyboard.down('Shift'); let free = 0; for (const l of [[1.4, -1.4], [-1.7, 1.7]]) { await slide(l); free = Math.max(free, await off()); } await p.page.keyboard.up('Shift'); assert(free > 0.05, 'with Shift, anywhere: ' + free); await p.page.close();
  })(),
  (async () => { // ---- backwards, and held
    const p = await open('bark'); await p.evaluate(() => S88C.exec('tapeTable.chord', { value: 'PAD' })); await p.waitForFunction(() => S88App.tapeNow()?.state === 'PLAY' && S88App.tapeNow().speed > 15, null, { timeout: 60000 });
    await p.evaluate(() => S88C.exec('tapeTable.back', { value: 1 })); await p.waitForFunction(() => S88App.tapeNow().speed < -15, null, { timeout: 15000 });
    const at = await p.place(() => { const R = S88Table.page.room, P = S88TapePath, path = P.solve(S88App.tabletopTape(S88App.tabletop())?.table || S88.song.tapeTable), o = S88App.tabletopTape(S88App.tabletop()), b = document.querySelector('.tb canvas').getBoundingClientRect(); for (let i = 0; i < 200; ++i) { const q = P.point(path, i / 200), [x, y] = R.at([q.x + o.x, q.z, q.y + o.y]); if (!R.pick(x, y, 30)) return [b.left + x, b.top + y]; } return null; }); assert(at, 'a bare stretch of tape');
    await p.mouse.move(...at); await p.mouse.down(); await p.waitForFunction(() => Math.abs(S88App.tapeNow().speed) < 0.5, null, { timeout: 10000 }); await p.mouse.up(); await p.waitForFunction(() => S88App.tapeNow().speed < -15, null, { timeout: 15000 }); await p.page.close();
  })(),
  (async () => { // ---- a marble, thrown in one go in the page: it says itself when each move was, so a busy machine throws it too
    const p = await open('bark'); await p.evaluate(() => S88C.exec('tapeTable.add', { kind: 'MARBLE' })); await p.waitForTimeout(1500); const k = await p.evaluate(() => S88.song.tapeTable.things.findIndex(t => t.kind === 'MARBLE')), was = (await tape(p)).things[k];
    await p.waitForFunction(id => { const R = S88Table.page.room, c = document.querySelector('.tb canvas'), [x, y] = R.at(R.middle(id).slice(0, 3)), r = c.getBoundingClientRect(), got = R.pick(x, y, 12); if (!got || got.id !== id) return false; const t0 = performance.now(), say = (type, i) => c.dispatchEvent(Object.defineProperty(new PointerEvent(type, { pointerId: 77, pointerType: 'mouse', isPrimary: true, bubbles: true, buttons: 1, clientX: r.left + x + 7 * i, clientY: r.top + y - 2 * i }), 'timeStamp', { value: t0 + 16 * i })); c.setPointerCapture = () => {}; say('pointerdown', 0); for (let i = 1; i < 9; ++i) say('pointermove', i); say('pointerup', 8); delete c.setPointerCapture; return true; }, 't' + k, { timeout: 30000 });
    assert((await tape(p)).things[k].vx > 6, 'let go on the move, it is flicked (nothing is on the tape yet, so it starts so)'); await p.evaluate(() => S88Doc.undo()); const t = await tape(p); assert.deepEqual(t.things[k], was, 'one step'); await p.page.close();
  })(),
]);
assert.deepEqual(errors, []); await browser.close(); console.log('the tape is held, turned round, thrown at and kept in time');
