// The modelled instruments drawn (ui/kit/model-shapes.js, model-pictures.js), and the engine's microphones placed by the same table.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const H = createRequire(import.meta.url)('./headless.js').boot(); await H.ready; const M = H.M;
await import('../ui/music-labels.js'); await import('../ui/kit/keybed.js'); await import('../ui/kit/model-shapes.js'); await import('../ui/kit/model-pictures.js');
const X = globalThis.S88ModelShapes, P = globalThis.S88ModelPictures;

test('every model of the kinds the microphones know is drawn, at any setting and key, inside its own area', () => {
  for (const type of X.TYPES) M.KINDS[type].models.forEach((name, wave) => {
    const s = X.of({type, wave}); assert(s && s.name, type + ' ' + name);
    for (const v of [0, .5, 1]) for (const key of [20, 60, 110]) {
      const op = {type, wave, pos: v * 127, posY: v * 127, posZ: v * 127, damp: v * 100, snap: v * 100, sub: v * 100}, art = P.draw(op, {micPair: 1}, 310, 156, {key}), side = P.beside(op, {micPair: 1}, 280, 360);
      assert(!/NaN|undefined|Infinity/.test(art + side), name + ' ' + v + ' ' + key); assert(/data-g="L"/.test(art) && /mp-say/.test(art));
      for (const which of ['hi', 'lo']) { const [x, y] = X.source(s, which, key); assert(x >= 0 && y >= 0 && x <= s.w && y <= s.d, name + ' ' + which); }
      const c = X.look(op, Math.min(s.k[1], Math.max(s.k[0], key))), t = s.touch(c), [x, y] = t.at(v); assert(x > -.05 && y > -.05 && x < s.w + .05 && y < s.d + .05, name + ' is played at ' + x + ', ' + y);
    } });
  assert.equal(X.of({type: 'TABLE'}), null); assert.equal(X.of({type: 'BUILT', wave: 0, inst: {parts: []}}), null);
});
test('what moves has a grip and what stays has none', () => {
  for (const type of X.TYPES) M.KINDS[type].models.forEach((name, wave) => {
    const op = {type, wave, posY: 64}, s = X.of(op), list = X.moves(s, X.look(op, X.middle(s))), ids = art => [...art.matchAll(/data-g="(\w+)"/g)].map(m => m[1]).filter(id => !/^[LR]y$/.test(id));
    assert.deepEqual(ids(P.draw(op, {}, 600, 300)), list.map(m => m.id), name + ': no microphones until they are up');
    assert.deepEqual(ids(P.draw(op, {micPair: 1}, 600, 300)), [...list.map(m => m.id), 'L', 'R'], name);
    assert.deepEqual(ids(P.draw(op, {micPair: 1}, 600, 300, {still: true})), [], name + ' in a picture that is only looked at');
    for (const m of list) {
      const a = m.at(0), b = m.at(1);
      assert(m.name && m.say(0) && Math.hypot(a[0] - b[0], a[1] - b[1]) > 0, name + ' ' + m.id + ' goes somewhere');
      assert(M.kindFields(op).some(f => f[0] === m.field), name + ' has the setting ' + m.field + ' that ' + m.id + ' moves');
    }
  });
  const names = (type, wave) => X.moves(X.of({type, wave}), X.look({type, wave}, 60)).map(m => m.name);
  assert.deepEqual(names('GUITAR', 2), ['Pick', 'Hand', 'Pickup']); assert.deepEqual(names('PIANO', 0), ['Hammer', 'Lid']); assert.deepEqual(names('WIND', 10), []);
});
test('the numbers are the engine\'s: strings, plucks and the table of its microphones', () => {
  const src = f => readFileSync(new URL('../src/stellate88/' + f, import.meta.url), 'utf8'); execFileSync(process.execPath, [new URL('../tools/model_shapes.mjs', import.meta.url).pathname]);
  assert(/LENGTH\[\] = \{ \{ 21, 2\.00 \}, \{ 33, 1\.85 \}, \{ 45, 1\.30 \}, \{ 60, 0\.62 \}/.test(src('Piano.cpp'))); assert(/beta = 0\.03 \+ 0\.22 \*/.test(src('Bowed.cpp')));
  const cello = X.of({type: 'PHYS', wave: 11}), op = {type: 'PHYS', wave: 11, posY: 0}; assert.match(cello.touch(X.look(op, 36)).say(0), /2\.1 cm/); // (3 % of 69 cm)
});
test('a microphone at the low end of a marimba hears its low bars louder, and the high ones quieter', async () => {
  const m = await createRequire(import.meta.url)('../ui/s88engine.js')({wasmBinary: readFileSync(new URL('../ui/s88engine.wasm', import.meta.url)), print() {}, printErr() {}});
  const play = key => { m._s88_init(48000, 128); const str = x => { const b = Buffer.from(x + '\0'), p = m._malloc(b.length); m.HEAPU8.set(b, p); return p; }, call = (c, ...a) => m._s88_call(str(c), str(JSON.stringify(a))), sum = [0, 0];
    const patch = JSON.parse(JSON.stringify(M.newTrack(0, {name: 'X', mode: 0}).patch)); patch.ops[0] = Object.assign(patch.ops[0], {type: 'STRUCK', wave: 6}); Object.assign(patch, {micPair: 1, micLX: 5, micRX: 95, micLY: 60, micRY: 60, micHeight: 10, micPattern: 0});
    call('setSong', JSON.stringify({v: 4, mix: {monoBass: 0, comp: 0, tape: 0, limiter: 0, dither: 0}, tracks: [{mode: 0, patch}], machine: {dac: 'CLEAN'}})); call('noteOn', 0, key, 100);
    for (let i = 0; i < 100; ++i) { m._s88_process(128); [m._s88_out_left(), m._s88_out_right()].forEach((p, c) => { for (const v of m.HEAPF32.subarray(p >> 2, (p >> 2) + 128)) sum[c] += v * v; }); } return Math.sqrt(sum[0] / sum[1]); };
  const low = play(38), high = play(94); assert(low > 2, 'low bar ' + low); assert(high < .5, 'high bar ' + high);
});
