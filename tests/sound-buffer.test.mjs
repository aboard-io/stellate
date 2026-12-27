// The page's buffer (ui/sound-buffer.js): gaps are counted on the sound's own thread (ui/worklet.js) and AUTO grows after too many, at
// the next rest. A page that hears of it late counts none; a change that cannot be made is asked for again, a little later each time.
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { worklet } from './worklet-scope.mjs';
const B = createRequire(import.meta.url)('../ui/sound-buffer.js');
const store = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; }, tick = () => new Promise(r => setTimeout(r, 0));
/** an engine that makes silence, and says so */
const silence = () => { const m = { HEAPF32: new Float32Array(1024), HEAPU8: new Uint8Array(4096), _malloc: () => 1024, _free() {}, lengthBytesUTF8: s => s.length, stringToUTF8() {}, UTF8ToString: () => '{}',
  _s88_init() {}, _s88_process() {}, _s88_out_left: () => 0, _s88_out_right: () => 512, _s88_status: () => 0, _s88_call: () => 0 }; return m; };
/** a sound card that asks for a buffer at a time, and stands still in each gap @param {any} b */
const page = async (b, buffer = 0.02) => {
  const w = await worklet({ engine: silence() }), blocks = Math.round(buffer * 375), at = { wall: 5, seen: 0 };
  return { at, w, run(secs, rest, gaps = [], heard = !rest) {
    const from = at.wall; gaps = [...gaps];
    while (at.wall < from + secs) {
      at.wall += blocks / 375; if (gaps.length && at.wall - from > gaps[0]) { at.wall += 0.03; gaps.shift(); }
      w.turn(blocks, at.wall * 1000);
      for (; at.seen < w.said.length; ++at.seen) { const d = w.said[at.seen]; if (d.type === 'status') b.look({ wall: d.wall, behind: d.behind, heard, rest }); }
    } } };
};
{ // no gaps, none counted, whatever the buffer; three of them, and it opens larger, but only once all is at rest
  const opened = [], s = store(), b = B.create({ store: s, reopen: async h => { opened.push(h); return true; } });
  for (const buffer of [0.0027, 0.0107, 0.02, 0.09, 0.18]) { const c = B.create({ store: null, reopen: async () => true }); (await page(c, buffer)).run(30, false); assert.equal(c.told.gaps, 0, 'a buffer of ' + buffer); }
  const p = await page(b); assert.equal(b.hint, 0.02);
  p.run(12, false, [2, 5, 8]); assert.equal(b.told.gaps, 3); assert.ok(Math.abs(b.told.lost - 0.09) < 0.02, String(b.told.lost)); await tick(); assert.deepEqual(opened, [], 'not under a song');
  p.run(1, true); await tick(); assert.deepEqual(opened, [0.045]); assert.equal(b.hint, 0.045);
  assert.equal(B.create({ store: s, reopen: async () => true }).hint, 0.045, 'kept on this computer');
  p.run(120, false, [10, 60, 110]); await tick(); p.run(1, true); await tick(); assert.equal(opened.length, 1, 'one now and then is let pass');
  p.run(12, true, [2, 5, 8]); await tick(); assert.equal(opened.length, 1, 'nor does one count that nobody hears'); }
{ // a page kept busy: the statuses come in heaps, late, and the sound had no gap
  const b = B.create({ store: null, reopen: async () => true }), w = await worklet({ engine: silence() }); let seen = 0;
  for (let k = 1; k <= 60 * 50; ++k) { w.turn(8, 5000 + k * 8 / 0.375);
    if (k % 25 === 0) for (; seen < w.said.length; ++seen) { const d = w.said[seen]; if (d.type === 'status') b.look({ wall: d.wall, behind: d.behind, heard: true, rest: false }); } }
  assert.equal(b.told.gaps, 0); }
{ // a choice stands: LIVE stays the smallest, whatever is missed
  const b = B.create({ store: store(), reopen: async () => true }); b.choose('LIVE'); await tick(); assert.equal(b.hint, 'interactive'); (await page(b)).run(12, false, [2, 4, 6, 8]); await tick(); assert.equal(b.told.gaps, 4); assert.equal(b.hint, 'interactive');
  b.choose('SONGS'); await tick(); assert.equal(b.hint, 0.09); b.choose('NONSENSE'); assert.equal(b.choice, 'SONGS'); }
{ // one that cannot be made: the size is as it was, and it is tried a few times a minute, not thirty times a second
  let tries = 0, may = false; const b = B.create({ store: null, reopen: async () => { ++tries; return may; } }), p = await page(b); b.choose('SONGS'); await tick(); assert.equal(b.told.size, 1);
  for (let k = 0; k < 600; ++k) { p.run(0.1, true); await tick(); } assert.ok(tries >= 4 && tries <= 8, tries + ' tries in a minute');
  may = true; for (let k = 0; k < 700; ++k) { p.run(0.1, true); await tick(); } assert.equal(b.told.size, 3); const all = tries; p.run(5, true); await tick(); assert.equal(tries, all, 'and once made, no more'); }
{ // another chosen while one is being made: that one next
  const asked = []; let done = () => {}; const b = B.create({ store: null, reopen: h => { asked.push(h); return new Promise(ok => { done = () => ok(true); }); } }), p = await page(b);
  b.choose('SONGS'); b.choose('LIVE'); assert.deepEqual(asked, [0.09]); done(); await tick(); p.run(0.1, true); done(); await tick(); assert.deepEqual(asked, [0.09, 'interactive']); assert.equal(b.told.size, 0); }
{ // a browser with no storage, and one whose kept words are broken
  assert.equal(B.create({ store: null, reopen: async () => true }).hint, 0.02); assert.equal(B.kept({ getItem: () => '{oops' }).choice, 'AUTO'); }
{ // the page keeps the sound ready itself: the next size at once, under the song, the second time in ten minutes that it ran out
  const s = store(), b = B.create({ store: s, reopen: async () => true }), look = async (wall, dry, heard = true) => { b.look({ wall, behind: 0, dry, heard, rest: false }); await tick(); };
  assert.equal(b.ready(false), 0.04); assert.equal(b.ready(true), 0.01); await look(0, 0.2); await look(1, 0.21); assert.equal(b.ready(false), 0.04); await look(700, 0.22); assert.equal(b.ready(false), 0.04, 'one now and then');
  await look(701, 0.3, false); assert.equal(b.told.gaps, 2, 'not one that nobody hears'); await look(900, 0.31); assert.equal(b.ready(false), 0.09); assert.equal(b.told.size, 2); assert.equal(b.told.gaps, 3); assert.ok(Math.abs(b.told.lost - 0.03) < 1e-9);
  for (let k = 1; k < 9; ++k) await look(900 + k, 0.31 + k / 100); assert.equal(b.ready(false), 0.32, 'and no more than the most'); assert.equal(b.ready(true), 0.02); assert.equal(B.create({ store: s, reopen: async () => true }).ready(false), 0.32); }
{ // the engine's chores have a turn of their own between two blocks: process() asks for one, and for no more until it is done
  const engine = silence(); let within = false, done = 0;
  engine._s88_status = () => { assert.ok(!within, 'no status inside process()'); ++done; return 0; };
  const w = await worklet({ engine, options: { turns: true } }), turn = n => { within = true; w.turn(n, 5000); within = false; }, asked = () => w.said.filter(d => d.type === 'turn').length;
  turn(200); assert.equal(asked(), 1); assert.equal(done, 0); w.tell({ type: 'turn' }); assert.equal(done, 1); assert.equal(w.said.filter(d => d.type === 'status').length, 1);
  turn(200); assert.equal(asked(), 2); w.tell({ type: 'turn' }); assert.equal(done, 2); }
console.log('ok   gaps are counted where the sound is made, and the buffer grows when it may');
