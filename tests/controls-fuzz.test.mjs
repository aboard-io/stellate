// Hands at random on a control surface (docs/CONTROLS.md, section 6), the same ones each time: touches, turns, pads, steps,
// pages, places, Undo and Play on the three layouts. Nothing throws, no edit is refused, the song stays valid, a touch is
// one step of undo, and Back always comes to the top.
//   node tests/controls-fuzz.test.mjs        SEED=n another walk, STEPS=n a longer one
import assert from 'node:assert/strict';
import test from 'node:test';
import Screen from '../ui/controls-screen.js';
import { C, Doc, H, M, init, mountRack } from './hosts-kit.mjs';

const { S88ControlSurface: S, S88Schema: Schema, S88State: St } = window;
const SEED = Number(process.env.SEED) || 88, STEPS = Number(process.env.STEPS) || 700;
const random = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** the song is as it WAS, or where it is not */
function same(was, what) {
  const differs = (a, b, at) => a && b && typeof a === 'object' && typeof b === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(k => differs(a[k], b[k], at.concat(k))) : a === b ? [] : [at.join('.') + ': ' + JSON.stringify(a) + ' is now ' + JSON.stringify(b)];
  assert.deepEqual(differs(JSON.parse(was), JSON.parse(JSON.stringify(M.song)), []), [], what);
}
/** one thing a hand might do; some of it is wrong on purpose (a knob that is not there) */
function hand(r, v, surface) {
  const n = most => Math.floor(r() * most), by = [-20, -3, -1, 1, 2, 9][n(6)], k = n(surface.knobs + 1), x = r();
  if (x < 0.14) return { type: 'knobTouch', k, on: r() < 0.6 };
  if (x < 0.36) return { type: 'knobDelta', k, by };
  if (x < 0.42) return { type: 'knobAbs', k, to: r() };
  if (x < 0.55) return { type: 'padNote', k: n(surface.pads + 1), on: r() < 0.6, vel: 1 + n(127) };
  if (x < 0.64) return { type: 'stepToggle', s: n(surface.steps + 1) };
  if (x < 0.90) return { type: 'nav', to: ['back', 'menu', 'enter', 'enter', 'up', 'down', 'down', 'down', 'next', 'previous', 'earlier', 'later'][n(12)] };
  if (x < 0.93) return { type: 'track', t: n(v.track.count + 1) };
  if (x < 0.95) return { type: 'octave', by: r() < 0.5 ? -1 : 1 };
  return { type: 'act', what: ['play', 'undo', 'undo', 'redo', 'where'][n(5)] };
}

for (const [name, layout] of Object.entries(S.LAYOUTS)) test(name + ': ' + STEPS + ' things done at random', async () => {
  H.reset(); await init(4); await mountRack('silverfish', 1);
  const r = random(SEED + layout.knobs), desk = S.open(layout), done = [], tell = () => '\nseed ' + SEED + ', after ' + done.slice(-12).map(i => JSON.stringify(i)).join('\n  ');
  assert.deepEqual([desk.view().knobs.length, desk.view().pads.length, desk.view().steps.length], [layout.knobs, layout.pads, layout.steps]);
  for (let i = 0; i < STEPS; ++i) {
    const v = desk.view();
    // (now and then the pads do the things of the place; a row of the menu may be any command there is)
    if (layout.pads && r() < 0.01) C.exec('controls.pads', { mode: v.mode === 'play' ? 'actions' : 'play' });
    const intent = hand(r, v, desk.surface), row = v.rows[v.row]; done.push({ ...intent, at: v.path });
    // (a new song in place of this one is not the walk's to try)
    if (intent.to === 'enter' && row?.kind === 'action' && /^(Song|Library|Design|Program|Studios|Page|Band)/.test(row.path)) continue;
    try { const out = desk.send(intent); if (out && out.then) await out; if (i % 25 === 0) H.frames(1); } catch (e) { throw new Error(e.stack + tell()); }
    const now = desk.view(); assert.ok(Object.isFrozen(now) && Object.isFrozen(now.knobs), 'a view is frozen');
    if (i % 5 === 0) assert.ok(Screen.draw(now, { toast: now.said }).some(Boolean), 'the small screen has a picture' + tell());
    assert.deepEqual([...Doc.errors], [], tell());
    assert.ok(now.page >= 0 && now.page < now.pages && now.row >= 0, 'page ' + now.page + ' of ' + now.pages + tell());
    assert.ok(desk.lights().length <= desk.surface.lights.maxPerFrame, tell());
    if (intent.type === 'knobTouch' && intent.k >= layout.knobs) assert.ok(!intent.on || now.said, 'says why' + tell());
    if (i % 40 === 0) { assert.deepEqual([...Schema.validate(M.song)], [], tell()); assert.deepEqual(St.check().filter(x => x.startsWith('controls')), [], tell()); }
  }
  assert.deepEqual([...Schema.validate(M.song)], [], tell());

  // a touch, however it is turned, is one step
  if (desk.view().playing) desk.send({ type: 'act', what: 'play' });
  C.exec('controls.open', { path: S.HOME }); const k = desk.view().knobs.find(q => q && q.enabled && q.kind === 'turned'), was = JSON.stringify(M.song);
  desk.send({ type: 'knobTouch', k: k.k, on: true }); for (let i = 0; i < 9; ++i) desk.send({ type: 'knobDelta', k: k.k, by: k.at > 0.5 ? -2 : 2 }); desk.send({ type: 'knobTouch', k: k.k, on: false });
  assert.notEqual(JSON.stringify(M.song), was); desk.send({ type: 'act', what: 'undo' }); same(was, 'one undo of ' + k.path);
  // (touched again, it is another step: undo goes back to between the two)
  desk.send({ type: 'knobTouch', k: k.k, on: true }); desk.send({ type: 'knobDelta', k: k.k, by: k.at > 0.5 ? -5 : 5 }); desk.send({ type: 'knobTouch', k: k.k, on: false }); const mid = JSON.stringify(M.song);
  desk.send({ type: 'knobTouch', k: k.k, on: true }); desk.send({ type: 'knobDelta', k: k.k, by: k.at > 0.5 ? -5 : 5 }); desk.send({ type: 'knobTouch', k: k.k, on: false });
  desk.send({ type: 'act', what: 'undo' }); same(mid, 'the first touch stays');

  // from the bottom of every branch, Back is a step up each time, and Enter goes back in
  for (const path of ['Track > Sound > Layer 2 > Envelope', 'Mix > Bus > Tone', 'Arrange > Scene', 'Song']) {
    C.exec('controls.open', { path }); let steps = path.split(' > ').length;
    while (steps--) desk.send({ type: 'nav', to: 'back' });
    assert.equal(desk.view().root, true, path); assert.equal(desk.view().shows, 'menu'); assert.ok(desk.view().rows.length > 10);
    desk.send({ type: 'nav', to: 'enter' }); assert.equal(desk.view().path, path.split(' > ')[0], 'Enter goes back in');
  }
});

test('lights go a few at a time, and all arrive', () => {
  const now = Object.fromEntries(Array.from({ length: 48 }, (_, k) => ['pad ' + k, 1 + k % 3])), was = {}; let sent = 0, times = 0;
  for (let l; (l = S.changes(was, now, 20)).length;) { assert.ok(l.length <= 20); sent += l.length; ++times; }
  assert.deepEqual([sent, times], [48, 3]); assert.deepEqual(was, now);
});
