// Render the three comparisons a page offers. The slider and its pin
// use the same setting. One change per render, on the written phrase.
//   node tools/synthbook/pins.mjs [section/page] > build/pins.tsv
import { readFileSync } from 'node:fs';
import { seen, apart as bandDistance } from '../../tests/synthbook-kit.mjs';
import { ready, render, RATE } from './bench.mjs';

const read = (/** @type {string} */ id) => JSON.parse(readFileSync(new URL('../../ui/synthbook/pages/' + id + '.json', import.meta.url), 'utf8'));
const { Play } = await ready();
const word = process.argv[2] || '';
/** @type {string[]} */
const failures = [];
function features(/** @type {Float32Array} */ x) {
  let peak = 0, energy = 0, slope = 0, start = 0;
  let last = x[0] ?? 0;
  for (const [i, v] of x.subarray(1).entries()) {
    peak = Math.max(peak, Math.abs(v));
    energy += v ** 2;
    slope += (v - last) ** 2;
    if (i + 1 < RATE / 10) start += v ** 2;
    last = v;
  }
  return { peak, rms: Math.sqrt(energy / x.length), bright: RATE / (2 * Math.PI) * Math.sqrt(slope / energy), start: start / energy };
}
function distance(/** @type {Float32Array} */ x, /** @type {Float32Array} */ y) {
  let change = 0, signal = 0;
  for (const [i, v] of x.entries()) {
    change += Math.abs(v - (y[i] ?? 0));
    signal += Math.abs(v);
  }
  return change / signal;
}
const db = (/** @type {number} */ ratio) => 20 * Math.log10(ratio);
// Timbre is comparable only at similar levels. A faint residue can have
// a very high slope even when the instrument itself has stopped speaking.
/**
 * @param {{ dials: Record<string, string>, sound: string, input?: string }} p
 * @param {string} name @param {number} from @param {number} value @param {string} words
 * @param {{ ratio: number, level: number, onset: number, rms: number }} measured
 */
function truthful(p, name, from, value, words, { ratio, level, onset, rms }) {
  const faint = db(rms) <= -48 || level <= -16;
  if (faint || words === 'Almost silent') return faint && words === 'Almost silent';
  const up = value > from;
  /** @type {Record<string, string[]>} */
  const actions = {
    decay: up ? ['Longer ring'] : ['Shorter ring'],
    tremolo: up ? ['More pulse', 'Faster bows'] : ['One long bow', 'Slower tremble'],
    detune: up ? ['More beating'] : ['Less beating'],
    'out-of-tune': up ? ['More beating'] : ['Less beating'],
    players: up ? ['More players'] : ['Fewer players'],
    singers: value === 0 ? ['Solo per part', 'Solo voice'] : up ? ['More singers'] : ['Fewer singers'],
    body: up ? ['More body'] : ['Less body']
  };
  if (Object.hasOwn(actions, name)) return !!actions[name]?.includes(words);
  if (p.dials[name] === 'Cymbal pitch') return words === 'Retune cymbals';
  if (p.dials[name] === 'Drive') return words === (up ? 'More drive' : 'Less drive');
  if (name === 'mix' && p.sound.startsWith('op:SPLICE.')) return words === (up ? 'More recording' : 'Less recording');
  switch (words) {
    case 'Dry chord': return p.input === 'chord' && name === 'mix' && value === 0;
    case 'Brighter': return Math.abs(level) <= 3 && ratio > 1.1;
    case 'Darker': return Math.abs(level) <= 3 && ratio < .9;
    case 'Louder': return level > 1;
    case 'Softer': return level < -1;
    case 'Slower start': return onset < -1;
    default: return true; // Other labels describe a control action, not a measured feature.
  }
}
function peakOf(/** @type {{ l: Float32Array, r: Float32Array }} */ { l, r }) {
  let peak = 0;
  for (const side of [l, r]) for (const v of side) peak = Math.max(peak, Math.abs(v));
  return peak;
}
console.log('page\tsound\tdial\tfrom\tto\tcomparison\tL1/base\tbrightness Hz\tthen Hz\tdB RMS change\tfirst 100ms share change dB\tband distance dB\tbase dBFS\tthen dBFS\tbase peak\tthen peak');
for (const section of read('index')) for (const [key, p] of Object.entries(read(section.id))) {
  const id = section.id + '/' + key;
  if (!p.pins || !word.split(",").some(w => id.includes(w))) continue;
  const fx = Play.works(p.sound), knobs = await Play.settings(p.sound, p.set);
  const tune = fx ? null : { ...Play.notesOf(p.riff), bpm: p.bpm };
  async function take(/** @type {Record<string, number>} */ set, on = true) {
    const song = fx ? await Play.through(p, { set, on }) : await Play.song(p, { ...tune, set });
    const seconds = fx ? 2.5 : 2;
    const sound = await render(song, Math.max(seconds, song.tracks[0].patterns[0].len * 15 / song.bpm));
    const peak = peakOf(sound);
    // Keep the same comparison window as the original audit.
    const head = { l: sound.l.subarray(0, RATE * seconds), r: sound.r.subarray(0, RATE * seconds) };
    return { x: head.l, bands: seen([[head, 0]], seconds), peak };
  }
  const { x: base, bands, peak } = await take({}), was = features(base);
  if (!(was.peak > .01 && db(was.rms) > -48)) failures.push(id + ' silent');
  if (!(peak < 1)) failures.push(id + ' clips at ' + peak);
  for (const name of [...Object.keys(p.dials), ...fx ? ['bypass'] : []]) {
    const dry = name === 'bypass', [value, words] = dry ? [0, 'Dry'] : p.pins[name];
    let from = 1;
    if (!dry) {
      let knob = knobs.find((/** @type {{ name: string }} */ q) => q.name === name);
      if (!knob) {
        const song = await Play.bare(p.sound);
        const q = Play.placesOf(song, name)[0];
        knob = { ...q, now: p.set?.[name] ?? q.path.reduce((/** @type {Record<string, object | number | string>} */ o, /** @type {string} */ k) => o[k], song.tracks[0].patch) };
      }
      from = knob.now;
      if (!(value >= knob.lo && value <= knob.hi && from !== value)) failures.push(id + ' invalid ' + name);
    }
    const changed = dry ? await take({}, false) : await take({ [name]: value });
    const y = changed.x, difference = bandDistance(bands, changed.bands);
    const f = features(y), apart = distance(base, y), ratio = f.bright / was.bright, level = db(f.rms / was.rms);
    const onset = db(f.start / was.start) / 2;
    console.log([id, p.sound, name, from, value, words, apart.toFixed(4), was.bright.toFixed(1), f.bright.toFixed(1), level.toFixed(2), onset.toFixed(2), difference.toFixed(2), db(was.rms).toFixed(2), db(f.rms).toFixed(2), peak.toFixed(4), changed.peak.toFixed(4)].join('\t'));
    if (!(changed.peak < 1)) failures.push(id + ' ' + name + ' clips at ' + changed.peak);
    const valid = dry || truthful(p, name, from, value, words, { ratio, level, onset, rms: f.rms });
    if (!(difference >= 3 && apart >= .05 && f.peak > .003 && Number.isFinite(level)) || !valid) failures.push(id + ' ' + name + ' ' + words);
  }
}
if (failures.length) throw Error(failures.join('\n'));
