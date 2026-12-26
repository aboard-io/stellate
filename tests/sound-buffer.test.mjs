// The page's buffer (ui/sound-buffer.js): gaps are counted from the two clocks and AUTO grows after too many, at the next stop.
import assert from 'node:assert';
import { createRequire } from 'node:module';
const B = createRequire(import.meta.url)('../ui/sound-buffer.js');
const store = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; }, tick = () => new Promise(r => setTimeout(r, 0));
/** a page looked at thirty times a second, whose sound's clock goes in steps of a buffer and stands still in each gap */
const page = (b, state) => ({ run(secs, playing, gaps = []) { for (let i = 0; i < secs * 30; ++i) { state.wall += 1 / 30; for (const g of gaps) if (Math.abs(i / 30 - g) < 0.016) state.lost += 0.03;
  b.look({ wall: state.wall, sound: Math.floor((state.wall - state.lost) / 0.0107) * 0.0107, runs: true, playing }); } } });
{ // no gaps, none counted; three of them, and it opens larger, but only once the song has stopped
  let opened = 0; const s = store(), b = B.create({ store: s, reopen: async () => { ++opened; return true; } }), at = { wall: 5, lost: 0 }, p = page(b, at);
  assert.equal(b.hint, 0.02); p.run(60, true); assert.equal(b.told.gaps, 0);
  p.run(12, true, [2, 5, 8]); assert.equal(b.told.gaps, 3); assert.ok(Math.abs(b.told.lost - 0.09) < 0.02); await tick(); assert.equal(opened, 0, 'not under a song');
  p.run(1, false); await tick(); assert.equal(opened, 1); assert.equal(b.hint, 0.045);
  assert.equal(B.create({ store: s, reopen: async () => true }).hint, 0.045, 'kept on this computer');
  p.run(120, true, [10, 60, 110]); await tick(); p.run(1, false); await tick(); assert.equal(opened, 1, 'one now and then is let pass'); }
{ // a choice stands: LIVE stays the smallest, whatever is missed
  const b = B.create({ store: store(), reopen: async () => true }), at = { wall: 5, lost: 0 }; b.choose('LIVE'); await tick(); assert.equal(b.hint, 'interactive'); page(b, at).run(12, false, [2, 4, 6, 8]); await tick(); assert.equal(b.hint, 'interactive');
  b.choose('SONGS'); await tick(); assert.equal(b.hint, 0.09); b.choose('NONSENSE'); assert.equal(b.choice, 'SONGS'); }
{ // a browser with no storage, and one whose kept words are broken
  assert.equal(B.create({ store: null, reopen: async () => true }).hint, 0.02); assert.equal(B.kept({ getItem: () => '{oops' }).choice, 'AUTO'); }
console.log('ok   gaps are counted, and the buffer grows when it may');
