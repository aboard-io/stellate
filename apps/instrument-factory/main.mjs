import {
  createModelSpec,
  addPart,
  addJoin,
  setPlay,
  validateModelSpec,
  modelSpecToSpl,
} from '../../kits/model-kit/index.mjs';
import { song } from '../../kits/composition-kit/index.mjs';
export const initial = {
  exciter: 'mallet',
  body: 'bar',
  output: 'air',
  touch: 49,
  ring: 57,
  bpm: 108,
  sequence: [0, -1, 4, 7, -1, 9, 7, -1, 3, -1, 2, 5, 4, -1, 0, -1],
};
export const choices = {
  exciter: ['mallet', 'plectrum', 'bow'],
  body: ['bar', 'plate.free', 'string.wave', 'drum'],
  output: ['air', 'body'],
};
export const names = {
  mallet: 'Mallet',
  plectrum: 'Pick',
  bow: 'Bow',
  bar: 'Wood bar',
  'plate.free': 'Metal plate',
  'string.wave': 'String',
  drum: 'Drumhead',
  air: 'Open air',
  body: 'Soundbox',
};
const gain = { mallet: [1.6, 4, 1, 2], plectrum: [190, 700, 12, 30], bow: [620, 950, 1, 80] };

export function instrument(s) {
  const m = createModelSpec(names[s.exciter] + ' · ' + names[s.body]);
  const a = s.touch / 100,
    b = s.ring / 100;
  const strike = {
    mallet: { K: 1e7 * 300 ** a },
    plectrum: { stiffness: 300 * 16 ** a },
    bow: { force: 0.3 + 3 * a, speed: 0.35 },
  };
  const bodies = {
    bar: { t60: 0.35 + 6 * b },
    'plate.free': { t60: 0.4 + 8 * b },
    'string.wave': { loss: 0.99 + 0.0096 * b, strike: 0.13 },
    drum: { radiation: 20 - 18 * b, strike: 0.55 },
  };
  addPart(m, 'hand', s.exciter, strike[s.exciter]);
  addPart(m, 'source', s.body, bodies[s.body]);
  addPart(m, 'out', s.output);
  addJoin(m, { excite: 'hand', on: 'source' });
  m.radiate.push({ from: 'source', to: 'out' });
  setPlay(m, { exciters: ['hand'], dampers: ['source'], soft: 0.3, loud: 1, release: 0.08 });
  m.gain = gain[s.exciter][choices.body.indexOf(s.body)];
  const check = validateModelSpec(m);
  if (!check.ok) throw new Error(check.errors.join(' '));
  return m;
}
export const source = (s) => modelSpecToSpl(instrument(s));
export function project(s) {
  const inst = instrument(s);
  const op = { type: 'BUILT', inst, ratio: 3, level: 100, env: { a: 0, d: 400, s: 100, r: 320 } };
  const patch = {
    name: inst.instrument,
    algo: 11,
    filter: 0,
    level: 90,
    ops: [op, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }],
  };
  const notes = s.sequence.flatMap((n, i) => (n < 0 ? [] : [{ s: i, n: 60 + n, l: 2, v: i % 4 ? 86 : 110 }]));
  return song(inst.instrument, [{ name: inst.instrument, steps: 16, notes, patch }], s.bpm);
}
export function panel(s, ui) {
  const row = (key, label) =>
    ui.choices(
      key,
      label,
      choices[key].map((value) => [value, names[value]]),
    );
  return (
    row('exciter', '01 · Play with') +
    row('body', '02 · Vibrate') +
    row('output', '03 · Radiate') +
    ui.slider(
      'touch',
      s.exciter === 'bow' ? 'Pressure' : s.exciter === 'plectrum' ? 'Stiffness' : 'Hardness',
    ) +
    ui.slider('ring', 'Resonance')
  );
}
