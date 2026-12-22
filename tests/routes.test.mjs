// The Studio's addresses (ui/routes.js): a view as the text after #, and back.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = vm.createContext({});
vm.runInContext(readFileSync(new URL('../ui/routes.js', import.meta.url), 'utf8'), ctx);
const R = ctx.S88Routes, plain = x => JSON.parse(JSON.stringify(x));
for (const h of ['#/', '#/track/2', '#/track/2/pad/3', '#/row/buses', '#/video/2', '#/video/2/change', '#/video/1/thing/3', '#/overview', '#/score?section=3&track=2', '#/?view=sound&rows=2.arrange,5.ops',
  '#/modules/songs/song:river.json', '#/open/room/acid-line', '#/source/micro/fuzz-2x/effect:FUZZ+2X', '#/source/ui/ui-prim',
  '#/?over=notes/1/2/new', '#/modules/genres/genre:house?over=scope', '#/?over=compose/DRUM+%26+BASS', '#/source/songs/a%2Fb.json'])
  assert.equal(R.format(R.parse(h)), h, h);
assert.deepEqual(plain(R.parse('#/?over=compose/DRUM+%26+BASS').over), ['compose', 'DRUM & BASS']);
assert.equal(R.format({ at: [], section: 1, track: 1 }), '#/', 'the first section and track go without saying');
for (const h of ['', '#s=1z.abc', '#p=abc', '#arrange', '#/nowhere']) assert.equal(R.parse(h), null, h);
const odd = plain(R.parse('#/score?section=-4&track=x&view=nope&rows=0.ops,2.sound,3.bad&over=%E0%A4%A'));
assert.deepEqual([odd.section, odd.track, odd.view, odd.rows], [1, 1, '', { 2: 'sound' }], 'what cannot be read is left out');
assert.equal(R.place('#/?section=2'), R.place('#/'), 'picking a section is not a step for Back');
assert.notEqual(R.place('#/score'), R.place('#/'));
console.log('ok   routes');
