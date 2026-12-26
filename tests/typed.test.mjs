// What a person types on a control, read as the control shows it (ui/kit/typed.js). No page.
//   node tests/typed.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { read } = createRequire(import.meta.url)('../ui/kit/typed.js');

const fixed = (n, d) => n.toFixed(d), minus = s => s.replace('-', '\u2212');
const C = {
  fader: { step: 0.1, format: v => v > 0 ? minus(fixed(40 * Math.log10(v / 80), 1)) + ' dB' : 'Silent' },
  tone: { max: 127, format: v => { const f = 1500 * (16000 / 1500) ** (v / 127); return f >= 1000 ? fixed(f / 1000, 1) + ' kHz' : Math.round(f) + ' Hz'; } },
  wide: { step: 0.1, format: v => { const f = 20 * 1000 ** (v / 100); return f >= 1000 ? fixed(f / 1000, 1) + ' kHz' : Math.round(f) + ' Hz'; } },
  pan: { min: -100, max: 100, format: v => v ? Math.abs(v) + (v < 0 ? ' left' : ' right') : 'Centre', short: v => v ? Math.abs(v) + (v < 0 ? 'L' : 'R') : 'C' },
  headPan: { min: -100, max: 100, format: v => v ? (v < 0 ? 'L' : 'R') + Math.abs(v) : 'C' },
  beats: { max: 8, step: 1, format: v => ['1/16', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2', '1 BAR'][v] },
  under: { max: 31, step: 1, format: v => '8/' + (32 - v) },
  lfo: { max: 127, format: v => { const f = 0.02 * 4096 ** (v / 127); return f < 1 ? fixed(1 / f, 1) + ' s' : fixed(f, 1) + ' Hz'; } },
  height: { min: 20, max: 225, format: v => v < 100 ? v + ' cm' : fixed(v / 100, 2) + ' m' },
  mic: { format: v => { const m = 0.12 * (1 / 0.12) ** (v / 100); return m < 0.995 ? Math.round(m * 100) + ' cm' : fixed(m, 0) + ' m'; } },
  place: { max: 1, step: 0.001, format: v => v * 250 < 100 ? Math.round(v * 250) + ' cm' : fixed(v * 2.5, 2) + ' m' },
  glide: { max: 240, format: v => v < 90 ? v + ' s' : fixed(v / 60, 1) + ' min' },
  grain: { min: 10, max: 500, format: v => v + ' ms' },
  release: { max: 1200, step: 50, format: v => !v ? 'Auto' : v < 1000 ? v + ' ms' : fixed(v / 1000, 1) + ' s' },
  fade: { max: 0.1, step: 0.001, format: v => Math.round(v * 1000) + ' ms' },
  grip: { min: 0.01, max: 50, step: 0.01, format: v => fixed(v, 2) + ' kg/s' },
  ears: { min: -800, max: 800, step: 10, format: v => v ? (v < 0 ? 'Left' : 'Right') + ' first by ' + fixed(Math.abs(v) / 1000, 2) + ' ms' : 'Both together' },
  speed: { min: -12, max: 12, step: 1, format: v => v ? (v < 0 ? 'Down' : 'Up') + ', ' + Math.abs(v) + ' octaves a minute' : 'Still' },
  key: { min: 12, max: 84, format: v => ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][v % 12] + (Math.floor(v / 12) - 1) },
  tune: { min: -12, max: 12, step: 0.01, format: v => minus(fixed(v, 1)) + ' st' },
  kind: { max: 2, step: 1, format: v => ['Sine', 'Saw', 'Square'][v] },
  size: {},
};
const arabic = s => s.replace(/[0-9]/g, d => String.fromCodePoint(0x660 + +d)).replace('.', '\u066b');
C.arabic = { ...C.fader, format: v => arabic(C.fader.format(v)) };

// [control, what is typed, what it says now, where it should go. A text: what the control should say then]
for (const [name, text, shown, want] of [
  ['fader', '-12 dB', '', '\u221212.0 dB'], ['fader', '\u22126', '', '\u22126.0 dB'], ['fader', 'silent', '', 'Silent'], ['fader', '3 s', '', NaN], ['fader', 'purple', '', NaN], ['fader', '', '', NaN],
  ['arabic', '-6', '', arabic('\u22126.0 dB')], ['arabic', '\u2212\u0666', '', arabic('\u22126.0 dB')],
  ['tone', '6k', '', '6.0 kHz'], ['tone', '4 kHz', '', '4.0 kHz'], ['tone', '20', '8.0 kHz', '16.0 kHz'], ['tone', '3', '8.0 kHz', '3.0 kHz'],
  ['wide', '250', '8.0 kHz', '249 Hz'], ['wide', '3', '8.0 kHz', '3.0 kHz'], ['wide', '440 hz', '8.0 kHz', '439 Hz'],
  ['pan', '25 left', '', -25], ['pan', 'L 25', '', -25], ['pan', 'L25', '', -25], ['pan', '25L', '', -25], ['pan', '-25', '', -25], ['pan', '25', '', 25], ['pan', 'C', '', 0], ['pan', 'centre', '', 0], ['headPan', 'L50.2', '', -50], ['headPan', 'r10', '', 10],
  ['beats', '1/8', '', 2], ['beats', '1/16', '', 0], ['beats', '1/4 dot', '', 6], ['beats', '1 bar', '', 8], ['under', '8/5', '', 27],
  ['lfo', '4 Hz', '', '4.0 Hz'], ['lfo', '2 s', '', '2.0 s'], ['lfo', '5', '3.8 Hz', '4.9 Hz'],
  ['height', '1.5 m', '', 150], ['height', '150 cm', '', 150], ['height', '60', '80 cm', 60], ['mic', '1.0 m', '', '1 m'], ['mic', '50', '57 cm', '50 cm'], ['place', '1.5 m', '', 0.6],
  ['glide', '2 min', '', 120], ['glide', '30', '20 s', 30],
  ['grain', '5', '100 ms', 10], ['grain', '0.2 s', '', 200], ['grain', '120', '100 ms', 120], ['release', '200', 'Auto', 200], ['release', '200', '1.0 s', 200], ['release', 'auto', '', 0], ['fade', '20', '50 ms', 0.02],
  ['grip', '100', '1.00 kg/s', 50], ['grip', '2.5', '1.00 kg/s', 2.5],
  ['ears', '0.5 ms', '', 500], ['ears', 'Left first by 0.5 ms', '', -500], ['ears', '-0.5 ms', '', -500], ['speed', 'Down 4', '', -4], ['speed', '4', '', 4],
  ['key', 'D#3', '', 51], ['key', 'C\u266f4', '', 61], ['key', 'db4', '', 61], ['key', 'eb3', '', 51], ['key', '60', '', 60],
  ['tune', '3.25', '', 3.25], ['tune', '-0.5 st', '', -0.5], ['kind', 'sq', '', 2], ['kind', 'saw', '', 1], ['size', '1,5', '', 1.5], ['size', '8k', '', 8000],
]) {
  const o = C[name], got = read(o, text, shown), says = typeof want === 'string' ? o.format(got) : +got.toFixed(4);
  assert.deepEqual(says, want, `${name}: "${text}" beside "${shown}" gave ${got}`);
}
// a long one is not asked for every word it has
let asked = 0; read({ step: 0.01, format: v => { ++asked; return minus(fixed(v - 100, 2)) + ' dB'; } }, '-12.34 dB'); assert.ok(asked < 1100, 'asked ' + asked + ' times');
console.log('ok   what is typed, read as it is shown');
