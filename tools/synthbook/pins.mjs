// Render the three comparisons a page offers. The slider and its pin
// use the same setting. One change per render, on the written phrase.
//   node tools/synthbook/pins.mjs [section/page] > build/pins.tsv
import { readFileSync } from 'node:fs';
import { seen, apart as bandDistance } from '../../tests/synthbook-kit.mjs';
import { ready, render, RATE } from './bench.mjs';

const read = id => JSON.parse(readFileSync(new URL('../../ui/synthbook/pages/' + id + '.json', import.meta.url), 'utf8'));
const { Play } = await ready();
const word = process.argv[2] || '';
const failures = [];
function features(x) {
  let peak = 0, energy = 0, slope = 0, start = 0;
  for (let i = 1; i < x.length; ++i) {
    peak = Math.max(peak, Math.abs(x[i]));
    energy += x[i] ** 2;
    slope += (x[i] - x[i - 1]) ** 2;
    if (i < RATE / 10) start += x[i] ** 2;
  }
  return { peak, rms: Math.sqrt(energy / x.length), bright: RATE / (2 * Math.PI) * Math.sqrt(slope / energy), start: start / energy };
}
function distance(x, y) {
  let change = 0, signal = 0;
  for (let i = 0; i < x.length; ++i) {
    change += Math.abs(x[i] - y[i]);
    signal += Math.abs(x[i]);
  }
  return change / signal;
}
const db = ratio => 20 * Math.log10(ratio);
console.log('page\tsound\tdial\tfrom\tto\tcomparison\tL1/base\tbrightness Hz\tthen Hz\tdB RMS change\tfirst 100ms share change dB\tband distance dB');
for (const section of read('index')) for (const [key, p] of Object.entries(read(section.id))) {
  const id = section.id + '/' + key;
  if (!p.pins || !word.split(",").some(w => id.includes(w))) continue;
  const fx = Play.works(p.sound), knobs = await Play.settings(p.sound, p.set);
  const tune = fx ? null : { ...Play.notesOf(p.riff), bpm: p.bpm };
  async function take(set, on = true) {
    const song = fx ? await Play.through(p, { set, on }) : await Play.song(p, { ...tune, set });
    const seconds = fx ? 2.5 : 2, sound = await render(song, seconds);
    return { x: sound.l, bands: seen([[sound, 0]], seconds) };
  }
  const { x: base, bands } = await take({}), was = features(base);
  if (!(was.peak > .01)) failures.push(id + ' silent');
  for (const name of [...Object.keys(p.dials), ...fx ? ['bypass'] : []]) {
    const dry = name === 'bypass', [value, words] = dry ? [0, 'Dry'] : p.pins[name];
    let from = 1;
    if (!dry) {
      let knob = knobs.find(q => q.name === name);
      if (!knob) {
        const song = await Play.bare(p.sound);
        const q = Play.placesOf(song, name)[0];
        knob = { ...q, now: p.set?.[name] ?? q.path.reduce((o, k) => o[k], song.tracks[0].patch) };
      }
      from = knob.now;
      if (!(value >= knob.lo && value <= knob.hi && from !== value)) failures.push(id + ' invalid ' + name);
    }
    const changed = dry ? await take({}, false) : await take({ [name]: value });
    const y = changed.x, difference = bandDistance(bands, changed.bands);
    const f = features(y), apart = distance(base, y), ratio = f.bright / was.bright, level = db(f.rms / was.rms);
    const onset = db(f.start / was.start) / 2;
    console.log([id, p.sound, name, from, value, words, apart.toFixed(4), was.bright.toFixed(1), f.bright.toFixed(1), level.toFixed(2), onset.toFixed(2), difference.toFixed(2)].join('\t'));
    const claims = { Brighter: ratio > 1.1, Darker: ratio < .9, Louder: level > 1, Softer: level < -1, 'Slower start': onset < -1 };
    if (!(difference >= 3 && apart >= .05 && f.peak > .003 && Number.isFinite(level)) || claims[words] === false) failures.push(id + ' ' + name + ' ' + words);
  }
}
if (failures.length) throw Error(failures.join('\n'));
