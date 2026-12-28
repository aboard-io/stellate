// Three benches that make sound, as the labs' store has them (lab-store.js).
// radiophonic: three tape decks. A deck has a sound (one of the three that are found there, or a take: lab-takes.js), cut in and out,
//   sped up, turned round, repeated, and laid in the mix from a second on.
// chordHarp: a chord, sixteen strings that sound its notes, and the take of what was plucked, four bars at most.
// graphical: a picture of 32 steps by 16 rows heard from left to right, its rows a drawn scale or the harmonics of one low note.
// What they sound like is worked out here, so a mix is made with no page and no screen; hearing it needs a browser's sound.
// The commands are ui/os/app/lab-benches.js, the pages ui/sound-workshops.js.
// Defines window.S88LabBenches { mix(state, deck?), sound(name, k), pitch(state, i), tones(state, step), notes(state), CHORDS, player, beat }.
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore, Takes = root.S88LabTakes; if (!Store || !Takes) return;
const rate = 48000, tau = 2 * Math.PI, hz = (/** @type {number} */ n) => 440 * 2 ** ((n - 69) / 12), fit = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : typeof v === 'boolean' ? +v : d), whole = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ d) => Math.round(fit(v, lo, hi, d));
const blank = (/** @type {number} */ secs) => new Float32Array(Math.max(1, Math.round(secs * rate)));

// ---------------------------------------------------------------- the Radiophonic Bench
const FOUND = ['STRUCK METAL', 'SWEEP OSCILLATOR', 'NOISE PULSES'];
/** @type {Record<string, any>} */
const DECK = { in: ['begin', 'IN', 0, 99, 1, '%', () => 0], out: ['end', 'OUT', 1, 100, 1, '%', () => 100], speed: ['speed', 'SPEED', 0.25, 3, 0.05, '×', (/** @type {number} */ k) => [0.5, 1, 2][k]], start: ['start', 'START', 0, 8, 0.025, ' s', (/** @type {number} */ k) => k * 0.5], copies: ['count', 'COPIES', 1, 32, 1, '', () => 1], level: ['level', 'LEVEL', 0, 100, 1, '%', () => 65], reverse: ['reverse', 'REVERSE', 0, 1, 1, '', (/** @type {number} */ k) => +(k === 1)] };
const decks = (/** @type {any} */ o) => ({ decks: [0, 1, 2].map(k => { const q = ((o || {}).decks || [])[k] || {}, /** @type {any} */ d = { source: typeof q.source === 'string' && q.source ? q.source : FOUND[k] }; for (const id in DECK) { const [f, , lo, hi, step, , def] = DECK[id], v = fit(q[f], lo, hi, def(k)); d[f] = step === 1 ? Math.round(v) : v; } return d; }) });
const deck = (/** @type {any} */ _, /** @type {string} */ key) => {
  const m = /^([1-3])\.(\w+)$/.exec(key), k = m ? +m[1] - 1 : 0; if (!m) return null; if (m[2] === 'source') return { path: ['decks', k, 'source'], name: 'DECK ' + m[1] + ' SOUND', names: FOUND.concat(Takes.list.map((/** @type {any} */ t) => t.name)) };
  const x = Object.prototype.hasOwnProperty.call(DECK, m[2]) && DECK[m[2]]; return x ? { path: ['decks', k, x[0]], name: 'DECK ' + m[1] + ' ' + x[1], lo: x[2], hi: x[3], step: x[4], int: x[4] === 1, def: x[6](k), show: (/** @type {number} */ v) => (m[2] === 'reverse' ? (v ? 'ON' : 'OFF') : +v.toFixed(3) + x[5]) } : null;
};
Store.define({ id: 'radiophonic', title: S88L10n.t('ui-lab-benches-radiophonic-title'), fresh: () => decks(null), read: decks, setting: deck, keys: () => ['1', '2', '3'].flatMap(k => ['source', ...Object.keys(DECK)].map(x => k + '.' + x)) });
/** @type {Map<number, Float32Array>} */ const made = new Map();
/** one of the three sounds that are there, two seconds long */
const found = (/** @type {number} */ which) => {
  const have = made.get(which); if (have) return have; const data = blank(2); let seed = 37;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate; seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = which === 0 ? 0.38 * (Math.sin(tau * t * 490) + 0.6 * Math.sin(tau * t * 1281)) * Math.exp(-4 * t) : which === 1 ? 0.4 * Math.sin(tau * (60 * t + 130 * t * t)) * 0.5 * (1 - Math.cos(Math.PI * t)) : 0.28 * (seed / 2147483648 - 1) * Math.exp(-5 * (t % 0.4));
  }
  made.set(which, data); return data;
};
/** a deck's sound by its name: { data, loop }; a take that is gone is the sound the deck has of its own (k) */
const sound = (/** @type {string} */ name, k = 0) => { const t = Takes.named(name), i = FOUND.indexOf(name); return t ? { data: t.data, loop: t.loop } : { data: found(i < 0 ? k : i), loop: false }; };
/** the decks mixed, or one alone: { data, no: why not, or '' } @param {any} s @param {number} [only] */
const mix = (s, only) => {
  const list = s.decks.map((/** @type {any} */ d, /** @type {number} */ k) => ({ ...d, ...sound(d.source, k) })).filter((/** @type {any} */ _, /** @type {number} */ k) => only == null || k === only), none = new Float32Array(1);
  if (list.some((/** @type {any} */ d) => d.end <= d.begin)) return { data: none, no: S88L10n.t('ui-lab-benches-move-out-past-in-on-each-notice') };
  const size = (/** @type {any} */ d) => Math.floor(d.data.length * (d.end - d.begin) / 100 / d.speed), secs = Math.max(...list.map((/** @type {any} */ d) => d.start + d.count * size(d) / rate)); if (secs > 120) return { data: none, no: S88L10n.t('ui-lab-benches-shorten-the-mix-to-two-minutes-notice') };
  const data = blank(secs);
  for (const d of list) {
    const seamless = d.loop && d.begin === 0 && d.end === 100, n = size(d), first = Math.floor(d.data.length * d.begin / 100), at = Math.round(d.start * rate);
    for (let i = 0; i < n * d.count; i++) { const j = i % n, x = first + (d.reverse ? n - j - 1 : j) * d.speed, a = Math.floor(x), v = d.data[a] + ((d.data[a + 1] ?? d.data[a]) - d.data[a]) * (x - a); data[at + i] += v * (d.level / 100) * Math.min(1, (seamless ? i : j) / 120, (seamless ? n * d.count - i : n - j) / 120); }
  }
  for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i]); return { data, no: '' };
};

// ---------------------------------------------------------------- the Chord Harp
/** @type {Record<string, number[]>} */ const CHORDS = { C: [0, 4, 7, 12], Dm: [2, 5, 9, 14], Em: [4, 7, 11, 16], F: [5, 9, 12, 17], G7: [7, 11, 14, 17], Am: [9, 12, 16, 21], 'B°': [11, 14, 17, 23] };
const pitch = (/** @type {any} */ s, /** @type {number} */ i) => 48 + CHORDS[s.chord][i % 4] + 12 * Math.floor(i / 4), room = (/** @type {any} */ s) => 64 / s.grid;
const harp = (/** @type {any} */ o) => { o = o || {}; const s = { chord: CHORDS[o.chord] ? o.chord : 'C', grid: o.grid === 2 ? 2 : 1, take: [] }; s.take = (Array.isArray(o.take) ? o.take : []).filter((/** @type {any} */ v) => Number.isInteger(v) && v >= 0 && v <= 127).slice(0, room(s)); return s; };
const string = (/** @type {any} */ v) => Number.isInteger(v) && v >= 1 && v <= 16;
/** @type {Record<string, (s: any, a: any) => any>} */
const harpActs = {
  pluck: (s, a) => { if (!string(a.value)) return S88L10n.t('ui-lab-benches-the-strings-are-1-to-16-notice'); if (s.take.length < room(s)) s.take.push(pitch(s, a.value - 1)); },
  sweep: (s, a) => { if (!string(a.from) || !string(a.to)) return S88L10n.t('ui-lab-benches-the-strings-are-1-to-16-notice'); for (let i = a.from, d = Math.sign(a.to - a.from); ; i += d) { if (s.take.length < room(s)) s.take.push(pitch(s, i - 1)); if (i === a.to) break; } },
  erase: s => { if (!s.take.length) return S88L10n.t('ui-lab-benches-nothing-has-been-played-yet-notice'); s.take = []; },
};
Store.define({ id: 'chordHarp', title: S88L10n.t('ui-lab-benches-chord-harp-title'), fresh: () => harp(null), read: harp, keys: () => ['chord', 'grid'], acts: harpActs,
  setting: (/** @type {any} */ _, /** @type {string} */ k) => (k === 'chord' ? { path: ['chord'], name: 'CHORD', names: Object.keys(CHORDS) } : k === 'grid' ? { path: ['grid'], name: 'GRID', names: ['SIXTEENTHS', 'EIGHTHS'], values: [1, 2], also: (/** @type {any} */ s, /** @type {number} */ v) => (s.take.length > 64 / v ? [[['take'], s.take.slice(0, 64 / v)]] : []) } : null) });

// ---------------------------------------------------------------- the picture that is heard
const ROWS = [48, 50, 52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84], STEPS = 32, first = () => Array.from({ length: STEPS }, (_, x) => (x % 2 ? 0 : 1 << Math.round(7 + 5 * Math.sin(x * 0.3))));
const drawing = (/** @type {any} */ o) => { o = o || {}; const was = Array.isArray(o.columns) ? o.columns : first(); return { tuning: o.tuning === 'partials' ? 'partials' : 'draw', columns: Array.from({ length: STEPS }, (_, x) => whole(was[x], 0, 65535, 0)) }; };
const rows = (/** @type {number} */ c) => ROWS.map((_, y) => y).filter(y => c >> y & 1);
/** @type {Record<string, (s: any, a: any) => any>} */
const drawn = {
  cell: (s, a) => { const x = a.step - 1, y = a.row - 1; if (!(Number.isInteger(x) && x >= 0 && x < STEPS && Number.isInteger(y) && y >= 0 && y < 16)) return S88L10n.t('ui-lab-benches-the-picture-is-32-steps-by-notice'); const on = a.on == null ? !(s.columns[x] >> y & 1) : !!a.on; s.columns[x] = on ? s.columns[x] | 1 << y : s.columns[x] & ~(1 << y); },
  /** Cowell's: each harmonic beats as many times in the picture as its number */
  rhythmicon: s => { s.tuning = 'partials'; s.columns = s.columns.map((/** @type {number} */ _, /** @type {number} */ x) => { let c = 0; for (let i = 1; i <= 8; i++) if (Math.floor((x + 1) * i / STEPS) !== Math.floor(x * i / STEPS)) c |= 1 << i - 1; return c; }); },
  wipe: s => { if (!s.columns.some(Boolean)) return S88L10n.t('ui-lab-benches-it-is-empty-already-notice'); s.columns = s.columns.map(() => 0); },
};
Store.define({ id: 'graphical', title: S88L10n.t('ui-lab-benches-graphical-title'), fresh: () => drawing(null), read: drawing, keys: () => ['tuning'], setting: (/** @type {any} */ _, /** @type {string} */ k) => (k === 'tuning' ? { path: ['tuning'], name: 'TUNING', names: ['DRAWN SCALE', 'HARMONIC SERIES'], values: ['draw', 'partials'] } : null), acts: drawn,
  rest: (/** @type {any} */ was, /** @type {any} */ is) => is.columns.flatMap((/** @type {number} */ c, /** @type {number} */ x) => ROWS.map((_, y) => y).filter(y => (c ^ was.columns[x]) >> y & 1).map(y => ['cell', { step: x + 1, row: y + 1, on: !!(c >> y & 1) }])) });
/** the picture as notes: the harmonics at the nearest key */
const notes = (/** @type {any} */ s) => s.columns.flatMap((/** @type {number} */ c, /** @type {number} */ x) => rows(c).map(y => ({ s: x, n: s.tuning === 'draw' ? ROWS[y] : Math.round(36 + 12 * Math.log2(y + 1)), l: 1, v: 86 })));
/** a step as it is heard, the harmonics at their true pitches */
const tones = (/** @type {any} */ s, /** @type {number} */ step) => { const buf = blank(0.3), on = rows(s.columns[step]); for (const y of on) { const f = s.tuning === 'draw' ? hz(ROWS[y]) : hz(36) * (y + 1); for (let i = 0; i < buf.length; i++) buf[i] += 0.16 * Math.sin(tau * i * f / rate) * Math.min(1, i / 100) * Math.exp(-i / 3100) / Math.sqrt(on.length); } return buf; };

// ---------------------------------------------------------------- heard, in a browser
/** @type {any} */ let ac = null; const live = new Set();
const player = {
  can: () => typeof root.AudioContext === 'function',
  context: () => { if (!ac) ac = new root.AudioContext(); if (ac.state === 'suspended') ac.resume(); return ac; },
  play: (/** @type {Float32Array} */ data) => { const a = player.context(), src = a.createBufferSource(), buf = a.createBuffer(1, data.length, rate); buf.copyToChannel(data, 0); src.buffer = buf; src.connect(a.destination); live.add(src); src.onended = () => live.delete(src); src.start(); },
  playing: () => live.size > 0,
  stop: () => { for (const src of live) src.stop(); live.clear(); },
};
/** the picture going round: { on, step, changed, start(), stop() } @type {any} */
const beat = { on: false, step: -1, changed: null }; /** @type {any} */ let timer = 0;
const each = () => { beat.step = (beat.step + 1) % STEPS; player.play(tones(Store.state('graphical'), beat.step)); if (beat.changed) beat.changed(); };
beat.start = () => { beat.stop(); beat.on = true; each(); timer = setInterval(each, 15000 / ((root.S88 && root.S88.song && root.S88.song.bpm) || 120)); };
beat.stop = () => { clearInterval(timer); if (beat.on) player.stop(); beat.on = false; beat.step = -1; if (beat.changed) beat.changed(); };
root.S88LabBenches = { mix, sound, pitch, tones, notes, rows, CHORDS, player, beat };
})(typeof window !== 'undefined' ? window : globalThis);
