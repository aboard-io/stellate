// Two benches that make sound, as the labs' store has them (lab-store.js).
// radiophonic: three tape decks. A deck has a sound (one of the three that are found there, or a take: lab-takes.js), cut in and out,
//   sped up, turned round, repeated, and laid in the mix from a second on.
// chordHarp: a chord, sixteen strings that sound its notes, and the take of what was plucked, four bars at most.
// What they sound like is worked out here, so a mix is made with no page and no screen; hearing it needs a browser's sound.
// The commands are ui/os/app/lab-benches.js, the pages ui/sound-workshops.js.
// Defines window.S88LabBenches { mix(state, deck?), sound(name, k), pitch(state, i), CHORDS, player }.
(function (/** @type {typeof globalThis & { S88LabBenches?: S88LabBenchesApi }} */ root) {
'use strict';
const Store = root.S88LabStore, Takes = root.S88LabTakes; if (!Store || !Takes) return;
const rate = 48000, tau = 2 * Math.PI;
/** @param {unknown} v @param {number} lo @param {number} hi @param {number} d */
const fit = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : typeof v === 'boolean' ? +v : d);
const blank = (/** @type {number} */ secs) => new Float32Array(Math.max(1, Math.round(secs * rate)));

// ---------------------------------------------------------------- the Radiophonic Bench
const FOUND = ['STRUCK METAL', 'SWEEP OSCILLATOR', 'NOISE PULSES'];
/** @typedef {[keyof Omit<RadioDeckState, 'source'>, string, number, number, number, string, (k: number) => number]} DeckSpec */
/** @type {Record<string, DeckSpec>} */
const DECK = {
  in: ['begin', 'IN', 0, 99, 1, '%', () => 0],
  out: ['end', 'OUT', 1, 100, 1, '%', () => 100],
  speed: ['speed', 'SPEED', 0.25, 3, 0.05, '×', k => [0.5, 1, 2][k] ?? 1],
  start: ['start', 'START', 0, 8, 0.025, ' s', k => k * 0.5],
  copies: ['count', 'COPIES', 1, 32, 1, '', () => 1],
  level: ['level', 'LEVEL', 0, 100, 1, '%', () => 65],
  reverse: ['reverse', 'REVERSE', 0, 1, 1, '', k => +(k === 1)],
};
/** @param {unknown} o @returns {RadioBenchState} */
const decks = o => {
  const rawDecks = typeof o === 'object' && o !== null && 'decks' in o && Array.isArray(o.decks) ? o.decks : [];
  return {
    decks: [0, 1, 2].map(k => {
      /** @type {unknown} */
      const raw = rawDecks[k];
      const q = typeof raw === 'object' && raw !== null ? raw : {};
      const src = Reflect.get(q, 'source');
      /** @type {RadioDeckState} */
      const d = { source: typeof src === 'string' && src ? src : (FOUND[k] || FOUND[0] || ''), begin: 0, end: 100, speed: 1, start: 0, count: 1, level: 65, reverse: 0 };
      for (const spec of Object.values(DECK)) {
        const [f, , lo, hi, step, , def] = spec;
        const v = fit(Reflect.get(q, f), lo, hi, def(k));
        d[f] = step === 1 ? Math.round(v) : v;
      }
      return d;
    }),
  };
};
/** @param {RadioBenchState} _ @param {string} key @returns {LabSettingDef | null} */
const deck = (_, key) => {
  const m = /^([1-3])\.(\w+)$/.exec(key);
  if (!m || !m[1] || !m[2]) return null;
  const k = +m[1] - 1, prop = m[2];
  if (prop === 'source') return { path: ['decks', k, 'source'], name: 'DECK ' + m[1] + ' SOUND', names: FOUND.concat(Takes.list.map(t => t.name)) };
  const x = Object.prototype.hasOwnProperty.call(DECK, prop) ? DECK[prop] : undefined;
  return x ? { path: ['decks', k, x[0]], name: 'DECK ' + m[1] + ' ' + x[1], lo: x[2], hi: x[3], step: x[4], int: x[4] === 1, def: x[6](k), show: v => (prop === 'reverse' ? (v ? 'ON' : 'OFF') : +v.toFixed(3) + x[5]) } : null;
};
Store.define({ id: 'radiophonic', title: 'RADIOPHONIC', fresh: () => decks(null), read: decks, setting: deck, keys: () => ['1', '2', '3'].flatMap(k => ['source', ...Object.keys(DECK)].map(x => k + '.' + x)) });
/** @type {Map<number, Float32Array<ArrayBuffer>>} */
const made = new Map();
/** one of the three sounds that are there, two seconds long @param {number} which */
const found = which => {
  const have = made.get(which); if (have) return have; const data = blank(2); let seed = 37;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate; seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = which === 0 ? 0.38 * (Math.sin(tau * t * 490) + 0.6 * Math.sin(tau * t * 1281)) * Math.exp(-4 * t) : which === 1 ? 0.4 * Math.sin(tau * (60 * t + 130 * t * t)) * 0.5 * (1 - Math.cos(Math.PI * t)) : 0.28 * (seed / 2147483648 - 1) * Math.exp(-5 * (t % 0.4));
  }
  made.set(which, data); return data;
};
/** a deck's sound by its name: { data, loop }; a take that is gone is the sound the deck has of its own (k) @param {string} name @param {number} [k] */
const sound = (name, k = 0) => { const t = Takes.named(name), i = FOUND.indexOf(name); return t ? { data: t.data, loop: t.loop } : { data: found(i < 0 ? k : i), loop: false }; };
/** the decks mixed, or one alone: { data, no: why not, or '' } @param {RadioBenchState} s @param {number} [only] */
const mix = (s, only) => {
  const list = s.decks.map((d, k) => ({ ...d, ...sound(d.source, k) })).filter((_, k) => only == null || k === only), none = new Float32Array(1);
  if (!list.length) return { data: none, no: '' };
  if (list.some(d => d.end <= d.begin)) return { data: none, no: 'Move Out past In on each deck' };
  /** @param {RadioDeckState & { data: Float32Array }} d */
  const size = d => Math.floor(d.data.length * (d.end - d.begin) / 100 / d.speed);
  const secs = Math.max(...list.map(d => d.start + d.count * size(d) / rate));
  if (secs > 120) return { data: none, no: 'Shorten the mix to two minutes' };
  const data = blank(secs);
  for (const d of list) {
    const seamless = d.loop && d.begin === 0 && d.end === 100, n = size(d), first = Math.floor(d.data.length * d.begin / 100), at = Math.round(d.start * rate);
    for (let i = 0; i < n * d.count; i++) {
      const j = i % n, x = first + (d.reverse ? n - j - 1 : j) * d.speed, a = Math.floor(x);
      const s0 = d.data[a] ?? 0, s1 = d.data[a + 1] ?? s0;
      const v = s0 + (s1 - s0) * (x - a);
      const pos = at + i;
      if (pos >= 0 && pos < data.length) data[pos] = (data[pos] ?? 0) + v * (d.level / 100) * Math.min(1, (seamless ? i : j) / 120, (seamless ? n * d.count - i : n - j) / 120);
    }
  }
  for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i] ?? 0);
  return { data, no: '' };
};

// ---------------------------------------------------------------- the Chord Harp
/** @type {Record<string, [number, number, number, number]>} */
const CHORDS = { C: [0, 4, 7, 12], Dm: [2, 5, 9, 14], Em: [4, 7, 11, 16], F: [5, 9, 12, 17], G7: [7, 11, 14, 17], Am: [9, 12, 16, 21], 'B°': [11, 14, 17, 23] };
/** @type {[number, number, number, number]} */

/** @param {ChordHarpState} s @param {number} i */
const pitch = (s, i) => { const c = CHORDS[s.chord]; if (!c) throw new TypeError('Unknown chord'); return 48 + Number(c[i % 4]) + 12 * Math.floor(i / 4); };
/** @param {ChordHarpState} s */
const room = s => 64 / s.grid;
/** @param {unknown} v @returns {v is number} */
const isMidi = v => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 127;
/** @param {unknown} o @returns {ChordHarpState} */
const harp = o => {
  const src = typeof o === 'object' && o !== null ? o : {};
  const chordVal = Reflect.get(src, 'chord'), gridVal = Reflect.get(src, 'grid'), takeVal = Reflect.get(src, 'take');
  /** @type {ChordHarpState} */
  const s = { chord: typeof chordVal === 'string' && Object.prototype.hasOwnProperty.call(CHORDS, chordVal) ? chordVal : 'C', grid: gridVal === 2 ? 2 : 1, take: [] };
  s.take = (Array.isArray(takeVal) ? takeVal : []).filter(isMidi).slice(0, room(s));
  return s;
};
/** @param {unknown} v @returns {v is number} */
const string = v => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 16;
/** @typedef {{ value?: unknown, from?: unknown, to?: unknown }} HarpActArgs */
/** @type {Record<string, (s: ChordHarpState, a: HarpActArgs) => string | undefined | void>} */
const harpActs = {
  pluck: (s, a) => { if (!string(a.value)) return 'The strings are 1 to 16'; if (s.take.length < room(s)) s.take.push(pitch(s, a.value - 1)); return undefined; },
  sweep: (s, a) => { if (!string(a.from) || !string(a.to)) return 'The strings are 1 to 16'; for (let i = a.from, d = Math.sign(a.to - a.from); ; i += d) { if (s.take.length < room(s)) s.take.push(pitch(s, i - 1)); if (i === a.to) break; } return undefined; },
  erase: s => { if (!s.take.length) return 'Nothing has been played yet'; s.take = []; return undefined; },
};
Store.define({
  id: 'chordHarp', title: 'CHORD HARP', fresh: () => harp(null), read: harp, keys: () => ['chord', 'grid'], acts: harpActs,
  setting: (_, k) => (k === 'chord' ? { path: ['chord'], name: 'CHORD', names: Object.keys(CHORDS) } : k === 'grid' ? { path: ['grid'], name: 'GRID', names: ['SIXTEENTHS', 'EIGHTHS'], values: [1, 2], also: (s, v) => { const n = Number(v); return n > 0 && s.take.length > 64 / n ? [[['take'], s.take.slice(0, 64 / n)]] : []; } } : null),
});

// ---------------------------------------------------------------- heard, in a browser
/** @type {AudioContext | null} */
let ac = null;
/** @type {Set<AudioBufferSourceNode>} */
const live = new Set();
const player = {
  can: () => typeof root.AudioContext === 'function',
  context: () => { if (!ac) ac = new root.AudioContext(); if (ac.state === 'suspended') ac.resume(); return ac; },
  play: (/** @type {Float32Array<ArrayBuffer>} */ data) => { const a = player.context(), src = a.createBufferSource(), buf = a.createBuffer(1, data.length, rate); buf.copyToChannel(data, 0); src.buffer = buf; src.connect(a.destination); live.add(src); src.onended = () => live.delete(src); src.start(); },
  playing: () => live.size > 0,
  stop: () => { for (const src of live) src.stop(); live.clear(); },
};
/** @type {S88LabBenchesApi} */
const api = { mix, sound, pitch, CHORDS, player };
root.S88LabBenches = api;
})(typeof window !== 'undefined' ? window : globalThis);
