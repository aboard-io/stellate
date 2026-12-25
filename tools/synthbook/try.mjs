// For the writer of a record: a sound's settings, and what every measure of the ear does when one of them moves.
//   node tools/synthbook.mjs try patches:clarinet-model D3,G4,C6                  its settings, and each to both its ends
//   node tools/synthbook.mjs try patches:clarinet-model D3,G4,C6 '{"tongue":0}'   that state alone
// Only what moves the same way on every key at both touches is said, the plainest first: those can be a record's measure.
// "apart" is how far the whole sound went. --sounds=N: the note is heard N semitones from its key.
import { ready, state } from './bench.mjs';

const OFTEN = { ratio: [2, 3, 4, 5, 8, 10], range: [[60, 200], [200, 600], [600, 1500], [1500, 3500], [3500, 9000]] };
const mean = l => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN);

export default async function tryOut(sound, keys, ...more) {
  const { Ear, Play } = await ready(), sounds = +(more.find(a => a.startsWith('--sounds=')) || '').slice(9) || 0;
  const record = { sound, play: { keys: keys.split(','), sounds } }, own = await Play.settings(sound);
  const list = Object.entries(Ear.MEASURES).flatMap(([name, m]) => (m.wants ? OFTEN[m.wants].map(of => [name, of]) : [[name]]));
  const hear = async set => {
    const cells = await state(record, set, { takes: 2 });
    return {
      pictures: cells.map(c => (c.notes.every(Boolean) ? Ear.mix(c.notes.map(Ear.picture)) : null)),
      values: list.map(([n, of]) => cells.map(c => c.notes.map(q => Ear.measure(n, q, of)).filter(v => v != null)))
    };
  };
  const whole = await hear({}), asked = more.filter(a => a.startsWith('{')).map(a => JSON.parse(a));
  console.log(own.map(s => `${s.name} ${s.now}` + (s.choices ? ` of ${s.choices.join(' ')}` : ` (${s.lo} to ${s.hi})`)).join('\n'));
  console.log('\n' + list.map(([n, of], i) => `${n}${of ? ' ' + of : ''} ${mean(whole.values[i].flat()).toFixed(1)}`).join(', '));
  const sets = asked.length ? asked : own.filter(s => !s.choices).flatMap(s => [s.lo, s.hi].filter(v => v !== s.now).map(v => ({ [s.name]: v })));
  for (const set of sets) {
    const is = await hear(set), far = mean(is.pictures.map((p, i) => (p && whole.pictures[i] ? Ear.apart(p, whole.pictures[i]) : NaN)));
    const moves = list.flatMap(([n, of], i) => {
      const { least, pair } = Ear.MEASURES[n], was = whole.values[i];
      let by = is.values[i].map((l, k) => mean(l) - mean(was[k])), own = was.map(l => Math.max(...l) - Math.min(...l));
      if (pair) [by, own] = [[0, 2, 4].map(k => by[k + 1] - by[k]), [0, 2, 4].map(k => Math.max(own[k], own[k + 1]))];
      const way = Math.sign(by[0]);
      return by.every((v, k) => v * way > Math.max(least, own[k])) ? [[Math.min(...by.map(Math.abs)) / least, `${n}${of ? ' ' + of : ''} ${way > 0 ? 'up' : 'down'} ${by.map(v => Math.abs(v).toFixed(1)).join(' ')}`]] : [];
    }).sort((a, b) => b[0] - a[0]);
    console.log(`\n${JSON.stringify(set)} apart ${isNaN(far) ? 'silent' : far.toFixed(1)}\n  ` + (moves.map(m => m[1]).join('\n  ') || 'nothing that holds on every key'));
  }
  return 0;
}
