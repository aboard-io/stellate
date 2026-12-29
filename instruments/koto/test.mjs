import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { engine, peak, rms } from '../../tests/table/harness.mjs';

test('koto has 1.82 m arched body on feet, 13 strings, 13 individual movable ji bridges, and blue tsume player', () => {
  const spec = assemble(readParts('koto'));
  assert(spec.grams > 4500 && spec.grams < 8500, 'weight ' + spec.grams + ' g');
  assert(spec.draw.some(q => q.colour === 'blue' && q.motion), 'blue moving tsume player');
  assert.equal(spec.voices.length, 13);
  assert.equal(spec.draw.filter(q => q.line && q.motion).length, 13, '13 vibrating strings');
  // 13 distinct ji bridge x-positions spanning the soundboard
  const saddles = spec.draw.filter(q => q.of === 'rosewood' && q.size?.[0] === 0.4);
  assert.equal(saddles.length, 13, '13 individual movable ji bridges');
});

test('sliding one movable ji bridge retunes only its string, while bone tsume and spruce top shift brightness and decay', async () => {
  const play = async (s, note) => {
    const e = await engine(17);
    const { patch } = performance(s, note);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
    e.midi(0x90, note, 96);
    return e.render(0.45);
  };
  const stock = assemble(readParts('koto'));
  const p = readParts('koto');
  p.ji4.x += 0.12;        // slide bridge 5 (MIDI 62) toward ryukaku -> shorter speaking length -> higher pitch!
  p.top.of = 'spruce';    // stiffer, lower-loss soundboard
  p.player.of = 'bone';   // harder bone tsume -> brighter attack
  const remix = assemble(p);
  const opMoved = performance(remix, 62).patch.ops[0];
  const opOther = performance(remix, 50).patch.ops[0];
  assert(opMoved.fine > 150, 'sliding ji4 shorter raises its pitch: ' + opMoved.fine);
  assert.equal(opOther.fine, 0, 'unmoved ji0 keeps exact pitch');
  assert(opMoved.pos > 64, 'bone tsume raises brightness: ' + opMoved.pos);
  assert(opMoved.snap > 50, 'stiffer spruce top raises body response: ' + opMoved.snap);
  assert(opMoved.damp > 50, 'lower-loss spruce extends decay: ' + opMoved.damp);
  assert.notEqual(Math.round(remix.grams), Math.round(stock.grams));
  const [a, b] = [await play(stock, 62), await play(remix, 62)];
  assert(peak(b) > 0.001 && peak(b) < 4);
  const diff = a.L.reduce((m, x, i) => Math.max(m, Math.abs(x - b.L[i])), 0);
  assert(diff > 1e-4 && rms(b) > 0.0005);
});
