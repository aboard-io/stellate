// The Drone Lab's sound, as data. One state, which the engine's drone unit plays whole (src/stellate88/Drone.h, docs/DRONE.md):
//   voices   four, each a wave cube at a pitch of the tuning, with noise of a colour
//   modules  eight for the feedback; ties, the lines of the circle, run between any two of the twelve
//   inserts  up to sixteen, eight of them the voices' own (gear: whose), eight for all. A voice, its own inserts, its place in the
//            room, the filter bank, the shared inserts, OUT (wires say otherwise, a line at a time: D.onward, D.joins)
//   lfos     twelve, and routes from them to any control
// The lab plays it on an engine of its own (ui/drone-lab.js); KEEP makes it a track's instrument (os/core/host-studios.js).
// Defines window.S88DroneVoices.
'use strict';
(function (/** @type {typeof globalThis} */ root) {
/** @param {unknown} v @returns {v is { t(id: string, vars?: Record<string, string | number>): string }} */
const hasT = v => typeof v === 'object' && v !== null && 't' in v && typeof v.t === 'function';
const l10n = root.S88L10n || (typeof require === 'function' ? require('./lib/l10n/index.js') : null);
/** @param {string} id @param {Record<string, string | number>} [vars] @returns {string} */
const msg = (id, vars) => (hasT(l10n) ? l10n.t(id, vars) : id);
/** @param {unknown} v @returns {v is S88DroneTuningsApi} */
const isTunings = v => typeof v === 'object' && v !== null && 'get' in v && typeof v.get === 'function' && 'nearest' in v && typeof v.nearest === 'function';
const rawT = root.S88DroneTunings || (typeof require === 'function' ? require('./drone-tunings.js') : null);
const T = isTunings(rawT) ? rawT : null;
/** @returns {S88DroneTuningsApi} */
const tunings = () => {
  if (!T) throw new Error('S88DroneTunings not loaded');
  return T;
};
const M = () => root.S88;
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @template T @param {T} x @returns {T} */
const clone = x => JSON.parse(JSON.stringify(x));

const VOICES = 4, MODULES = 8, LFOS = 12, INSERTS = 16, TRAY = 8;
const BANDS = [88, 125, 175, 250, 350, 500, 700, 1000, 1400, 2000, 2800, 4000, 5600];
/** @param {number} b @param {boolean | number} [unit] */
const bandName = (b, unit) => {
  const hz = BANDS[b] ?? 0;
  return !b ? 'LOW' : hz < 1000 ? hz + (unit ? ' Hz' : '') : hz / 1000 + (unit ? ' kHz' : 'k');
};
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const CUBES = ['VOWEL CUBE', 'ANALOG CUBE', 'DIGITAL CUBE', 'FM CUBE', 'ORGAN CUBE', 'FORMANT CUBE', 'SYNC CUBE', 'SAMPLED CUBE'];
const COLORS = ['BROWN', 'PINK', 'WHITE', 'BLUE', 'VIOLET'];
/** @type {[string, string][]} */
const MODULE_KINDS = [
  ['STRING', 'Rings at its pitch, like a string'],
  ['HOWL', 'Whistles at its pitch, like a microphone too close'],
  ['ECHO', 'Comes back later'],
  ['FOLD', 'Bends the wave over on itself'],
  ['SHIFT', 'Moves every frequency by the same amount'],
  ['RING', 'Multiplies by a tone'],
  ['BREATH', 'Louder in, quieter out'],
];

// ---------------------------------------------------------------- the LFOs
const SLOWEST = -48, FASTEST = 127, RANDOM = [6, 7, 12];
/** @param {number} secs */
const rateAt = secs => clamp(-Math.log2(0.02 * secs) * 127 / 12, SLOWEST, FASTEST);
/** @param {number} secs */
const rateOf = secs => Math.round(rateAt(secs) * 10) / 10;
/** @type {S88DroneVoicesApi['lfoSecs']} */
const lfoSecs = (l, bpm = 120, s) => {
  if (l.wheel) {
    if (!s) return null;
    const divBeats = M()._internal.LFO_DIV_BEATS[s.pulse.div] ?? 1;
    const tick = s.pulse.div ? divBeats * 60 / bpm : 60 / ticks(s.pulse.rate);
    const v = s.voices[l.wheel - 1];
    return tick * (v ? v.holes : 8) * (l.under ?? 1) / (l.over ?? 1);
  }
  const divBeats = l.div ? (M()._internal.LFO_DIV_BEATS[l.div] ?? 1) : 0;
  return l.div ? divBeats * 60 / bpm : 1 / (0.02 * Math.pow(2, l.rate / 127 * 12));
};
/** @type {S88DroneVoicesApi['lfoTime']} */
const lfoTime = (l, bpm) => {
  if (l.wheel) return msg('drone-lab-wheel', { index: l.wheel }) + ' × ' + (l.over ?? 1) + '/' + (l.under ?? 1);
  if (l.div) return M().LFO_DIVS[l.div] ?? '';
  const t = lfoSecs(l, bpm) ?? 1;
  return t >= 90 ? (t / 60).toFixed(1) + ' min' : t >= 10 ? Math.round(t) + ' s' : t > 1 ? t.toFixed(1) + ' s' : (1 / t).toFixed(1 / t < 10 ? 1 : 0) + ' Hz';
};
/** @type {readonly [number, number][]} */
const START = [[0, 30], [1, 45], [7, 20], [0, 60], [7, 8], [0, 4], [1, 12], [6, 3], [9, 24], [2, 16], [0, 0.2], [7, 2]];
const GEAR = 8;
/** @type {{ over: number, under: number }[]} */
const gears = [];
for (let over = 1; over <= GEAR; ++over) for (let under = 1; under <= GEAR; ++under)
  if (!gears.some(g => g.over * under === g.under * over)) gears.push({ over, under });
gears.sort((a, b) => a.over * b.under - b.over * a.under);

/** @param {number} beat @param {number} swing */
const tooth = (beat, swing) => {
  const whole = Math.floor(beat);
  return whole % 2 && beat - whole < swing / 200 ? whole - 1 : whole;
};
/** @param {DroneLabPlainState} s @param {number} k */
const tied = (s, k) => s.lfos.flatMap((l, i) => l.wheel === k + 1 ? [i + 1] : []);

// ---------------------------------------------------------------- orbits & pulse
/** @type {readonly [number, number, number, number, number, number][]} */
const ORBIT_ROWS = [[42, 45, 25, 58, 150, 0], [55, 60, 130, 66, 60, 1], [30, 30, 220, 74, 250, 0], [66, 70, 310, 52, 200, 1]];
const ORBIT = ORBIT_ROWS.map(([size, stretch, turn, period, start, back]) => ({ orbit: 0, size, stretch, turn, tilt: 0, period, start, back }));
/** @param {number} v */
const metres = v => 0.5 * Math.pow(12, v / 100);
/** @param {number} m */
const sizeOf = m => clamp(100 * Math.log(m / 0.5) / Math.log(12), 0, 100);
/** @param {number} v */
const turnSecs = v => 0.5 * Math.pow(600, v / 100);
/** @param {number} secs */
const periodOf = secs => clamp(100 * Math.log(secs / 0.5) / Math.log(600), 0, 100);
/** @param {number} m @param {number} e */
const sweep = (m, e) => { m = (m - Math.floor(m + 0.5)) * 2 * Math.PI; let E = e > 0.8 ? (m < 0 ? -Math.PI : Math.PI) : m; for (let i = 0; i < 7; ++i) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E)); return E; };
/** @type {S88DroneVoicesApi['orbitAt']} */
const orbitAt = (v, E) => {
  const a = metres(v.size), e = v.stretch / 100, t = v.turn * Math.PI / 180, i = v.tilt * Math.PI / 180;
  const p = a * (e - Math.cos(E)), q = a * Math.sqrt(1 - e * e) * Math.sin(E), f = q * Math.cos(i);
  return [p * Math.sin(t) - f * Math.cos(t), p * Math.cos(t) + f * Math.sin(t), q * Math.sin(i)];
};
/** @param {Partial<DroneLabOrbits> | null} [o] @returns {DroneLabOrbits} */
const orbits = o => {
  /** @type {DroneLabOrbits} */
  const d = { for: o && o.for === 'SPEAKERS' ? 'SPEAKERS' : 'PHONES', speed: 50, doppler: 100 };
  if (o && typeof o.speed === 'number' && Number.isFinite(o.speed)) d.speed = clamp(o.speed, 0, 100);
  if (o && typeof o.doppler === 'number' && Number.isFinite(o.doppler)) d.doppler = clamp(o.doppler, 0, 300);
  return d;
};

const HOLES = 16;
/** @param {readonly number[] | null | undefined} o @returns {number[]} */
const PEGS = o => Array.from({ length: HOLES }, (_, i) => {
  const val = o && o[i];
  return clamp(typeof val === 'number' && Number.isFinite(val) ? val : o || i ? 0 : 100, 0, 100);
});
/** @param {number} v */
const ticks = v => 5 * Math.pow(60, v / 100);
/** @param {number} n */
const rateFor = n => clamp(100 * Math.log(n / 5) / Math.log(60), 0, 100);
/** @param {Partial<DroneLabPulse> | null} [o] @returns {DroneLabPulse} */
const pulse = o => {
  const d = { rate: 60, div: 0, soft: 12, swing: 0, follower: 0, bar: 0 };
  /** @type {readonly (keyof DroneLabPulse)[]} */
  const keys = ['rate', 'div', 'soft', 'swing', 'follower', 'bar'];
  for (const k of keys) {
    const val = o && o[k];
    if (typeof val === 'number' && Number.isFinite(val)) {
      d[k] = clamp(val, k === 'bar' ? -100 : 0, k === 'div' ? M().LFO_DIVS.length - 1 : 100);
    }
  }
  d.div = Math.round(d.div);
  return d;
};
/** @param {DroneLabVoiceInput | null} [o] @param {number} [i] @returns {DroneLabVoice} */
const voice = (o, i = 0) => {
  const baseOrb = ORBIT[i] ?? ORBIT[0] ?? { orbit: 0, size: 42, stretch: 45, turn: 25, tilt: 0, period: 58, start: 150, back: 0 };
  const merged = Object.assign({}, baseOrb, {
    still: 0, shut: 0, fall: 45, holes: 8, mute: 0, solo: 0, ratio: 4, fine: 0, level: 80, pan: 0, noise: 0, color: 1, cube: 'ANALOG CUBE', x: 40, y: 40, z: 20,
  }, o || {});
  const shut = Number.isFinite(merged.shut) ? clamp(merged.shut, 0, 100) : 0;
  const fall = Number.isFinite(merged.fall) ? clamp(merged.fall, 0, 100) : 45;
  const holes = Number.isFinite(merged.holes) ? clamp(Math.round(merged.holes), 1, HOLES) : 8;
  return { ...merged, shut, fall, holes, pegs: PEGS(o ? o.pegs : null) };
};
/** @param {DroneLabVoice} v @param {number} i @param {number | null} [high] */
const peg = (v, i, high) => {
  if (v.shut < 1) { v.pegs = v.pegs.map(() => 0); v.shut = 100; }
  v.pegs[i] = high == null ? ((v.pegs[i] ?? 0) > 0 ? 0 : 100) : clamp(Math.round(high), 0, 100);
  if (!v.pegs.slice(0, v.holes).some(q => q > 0)) v.shut = 0;
};
/** @param {Partial<DroneLabModule> | null} [o] @param {number} [i] @returns {DroneLabModule} */
const moduleOf = (o, i = 0) => Object.assign({ kind: MODULE_KINDS[i % 7]?.[0] ?? 'STRING', tune: 0, tone: 60, level: 50 }, o || {});
/** @param {string} type @returns {DroneSoundPreset[]} */
const sounds = type => {
  const x = M().insert({ type }), sheet = root.S88D?.effectSheet(x, M().song), lab = M().LABS?.[type];
  const t = M().INSERT_TYPES.find(q => q.name === type);
  if (!sheet || !lab || !t) return [];
  /** @param {string} n */
  const named = n => 'labs-sound-' + n.toLowerCase().replaceAll(' ', '-');
  return sheet.presets.map((q, i) => ({
    name: q.name,
    label: root.S88L10n ? root.S88L10n.fromKey(named(q.name)) : q.name,
    mix: lab.mixes[i],
    p: t.params.map((k, j) => q.values[j] ?? k.def),
  }));
};
/** @param {Pick<DroneLabInsert, 'type' | 'p'>} x */
const soundOf = x => sounds(x.type).find(q => q.p.every((v, i) => Math.abs(v - (x.p[i] ?? 0)) < 0.001)) || null;
/** @param {string} type */
const knobs = type => Math.min(M().LABS?.[type] ? 4 : 7, (M().INSERT_TYPES.find(q => q.name === type) || { params: [] }).params.length);
/** @param {string} type @param {number} id @param {Partial<DroneLabInsertInput> | null} [o] @returns {DroneLabInsert} */
const insert = (type, id, o) => {
  const t = M().INSERT_TYPES.find(x => x.name === type) || M().INSERT_TYPES[0];
  const defs = t ? t.params.map(q => q.def) : [];
  const raw = o ? clone(o) : {};
  const p = defs.slice();
  if (raw.p) {
    if (Array.isArray(raw.p)) {
      for (let i = 0; i < raw.p.length; ++i) {
        const val = raw.p[i];
        if (typeof val === 'number') p[i] = val;
      }
    } else {
      for (const [k, val] of Object.entries(raw.p)) {
        const idx = Number(k);
        if (Number.isInteger(idx) && idx >= 0 && typeof val === 'number') p[idx] = val;
      }
    }
  }
  return {
    id,
    type,
    gear: raw.gear ?? 1,
    mode: raw.mode ?? 0,
    on: raw.on ?? 1,
    mix: raw.mix ?? (t && t.mix != null ? t.mix : 100),
    p,
  };
};
const EFFECTS = () => M().INSERT_TYPES.filter(t => !t.idle).map(t => t.name).filter(n => !['OFF', 'USER', 'PITCHLAB', 'LAUGH TRACK'].includes(n));

// ---------------------------------------------------------------- the tuning
/** @param {Pick<DroneLabPlainState, 'tuning'>} s */
const tuning = s => tunings().get(s.tuning);
/** @param {Pick<DroneLabPlainState, 'tuning'>} s @param {Pick<DroneLabVoice, 'ratio'>} v @returns {DroneTuningRatio} */
const ratio = (s, v) => {
  const p = tuning(s).pitches;
  return p[clamp(Math.round(v.ratio), 0, p.length - 1)] ?? ['1', 1];
};
/** @param {DroneLabPlainState} s @param {string} id */
const retune = (s, id) => {
  const was = s.voices.map(v => ratio(s, v)[1]);
  s.tuning = tunings().get(id).id;
  s.voices.forEach((v, k) => { v.ratio = tunings().nearest(tuning(s), was[k] ?? 1); });
};
/** @param {DroneLabPlainState} s @param {number} i */
const example = (s, i) => {
  const x = tuning(s).tries[i];
  if (x) s.voices.forEach((v, k) => { v.ratio = tunings().nearest(tuning(s), x.ratios[k] ?? 1); v.fine = 0; });
};
/** @param {Pick<DroneLabPlainState, 'oct' | 'root'>} s */
const rootNote = s => (s.oct + 1) * 12 + s.root;
/** @param {Pick<DroneLabPlainState, 'oct' | 'root' | 'tuning'>} s @param {Pick<DroneLabVoice, 'ratio' | 'fine'>} v */
const pitch = (s, v) => { const at = rootNote(s) + 12 * Math.log2(ratio(s, v)[1]) + v.fine / 100; return { note: at, hz: 440 * Math.pow(2, (at - 69) / 12) }; };
/** @param {Pick<DroneLabPlainState, 'voices'>} s @param {Pick<DroneLabVoice, 'solo' | 'mute'>} v */
const heard = (s, v) => (s.voices.some(x => x.solo) ? !!v.solo : !v.mute);

// ---------------------------------------------------------------- the controls an LFO can move, by id
/** @typedef {[string, number, number | null, number, (((v: number) => string) | undefined)?, (number | undefined)?, ((((text: string, shown?: string) => number | null) | null) | undefined)?, (number | undefined)?]} ControlSpec */
/** @param {number} v */
const pct = v => Math.round(v) + '%';
/** @param {number} v */
const stFmt = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(+v.toFixed(2)) + 'st';
/** @param {string | undefined} text */
const parse = text => {
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+))\s*(.*)$/.exec(String(text).trim().replace(/−/g, '-').replace(/^[×x]\s*/i, '').replace(',', '.'));
  return m ? { n: +(m[1] ?? 0), unit: (m[2] ?? '').trim() } : null;
};
/** @param {number} [by] @returns {(text: string) => number | null} */
const plainRead = by => text => { const p = parse(text); return p ? p.n * (by || 1) : null; };
/** @type {readonly [RegExp, (x: number) => number][]} */
const TIME = [[/^s(ec\w*)?$/i, x => x], [/^ms$/i, x => x / 1000], [/^m(in\w*)?$/i, x => 60 * x], [/^h(rs?|ours?)?$/i, x => 3600 * x], [/^hz$/i, x => 1 / x]];
/** @type {readonly [RegExp, (x: number) => number][]} */
const LENGTH = [[/^m(et\w*)?$/i, x => x], [/^cm$/i, x => x / 100], [/^(ft|feet|')$/i, x => 0.3048 * x]];
/** @param {readonly [RegExp, (x: number) => number][]} units @param {number} lo @param {number} hi @param {(v: number) => number} at @returns {(text: string, shown?: string) => number | null} */
const measured = (units, lo, hi, at) => (text, shown) => {
  const clock = units === TIME && /^(\d+):(\d+(?:\.\d+)?)$/.exec(String(text).trim());
  if (clock) return at(clamp(+(clock[1] ?? 0) * 60 + +(clock[2] ?? 0), lo, hi));
  const p = parse(text);
  /** @param {string} u */
  const unit = u => units.find(x => x[0].test(u));
  if (!p) return null;
  if (p.unit) { const u = unit(p.unit); return u ? at(clamp(u[1](p.n), lo, hi)) : null; }
  const firstUnit = units[0];
  if (!firstUnit) return null;
  const now = unit((parse(shown) || { unit: '' }).unit) || firstUnit;
  const fits = [now, ...units].find(u => { const x = u[1](p.n); return x >= lo * 0.98 && x <= hi * 1.02; });
  return at(clamp((fits || now)[1](p.n), lo, hi));
};
/** @param {readonly string[]} list @returns {(text: string) => number | null} */
const oneOf = list => text => {
  const t = String(text).trim().toLowerCase();
  /** @type {((x: string) => boolean)[]} */
  const tests = [x => x === t, x => x.startsWith(t), x => x.includes(t)];
  const i = t ? tests.reduce((at, f) => (at < 0 ? list.findIndex(x => f(String(x).toLowerCase())) : at), -1) : -1;
  const p = parse(text);
  return i >= 0 ? i : p && !p.unit ? clamp(Math.round(p.n), 0, list.length - 1) : null;
};
const reads = { plain: plainRead(), list: oneOf, time: (/** @type {number} */ lo, /** @type {number} */ hi, /** @type {(v: number) => number} */ at) => measured(TIME, lo, hi, at) };
/** @param {string} text @returns {number | null} */
const ratioOf = text => {
  const t = String(text).trim().replace(/−/g, '-');
  const q = /^(\d+(?:\.\d+)?)\s*[/:]\s*(\d+(?:\.\d+)?)$/.exec(t);
  const p = parse(t);
  if (q) { const a = +(q[1] ?? 0), b = +(q[2] ?? 0); return a > 0 && b > 0 ? a / b : null; }
  return !p ? null : /^(ct|c|cents?|¢)$/i.test(p.unit) ? Math.pow(2, p.n / 1200) : !p.unit && p.n > 0 ? p.n : null;
};
/** @param {readonly DroneTuningRatio[]} p @returns {(text: string) => number | null} */
const pitched = p => text => {
  /** @param {string} x */
  const same = x => String(x).toLowerCase().replace(/−/g, '-').replace(/\s/g, '');
  const i = p.findIndex(x => same(x[0]) === same(text));
  const r = i < 0 ? ratioOf(text) : null;
  return i >= 0 ? i : r ? tunings().nearest({ pitches: p }, r) : null;
};
/** @param {string} text */
const turned = text => {
  const t = String(text).trim(), side = /^([LRC])|([LR])$/i.exec(t), p = parse(t.replace(/^[LRC]|[LR]$/gi, ''));
  return side && /c/i.test(side[0]) ? 0 : !p ? null : side && /l/i.test(side[0]) ? -Math.abs(p.n) : p.n;
};
/** @param {string} text */
const semis = text => { const r = /[/:]|ct|cent/i.test(text) ? ratioOf(text) : null; return r ? 12 * Math.log2(r) : plainRead()(text); };

/** @type {Record<keyof Pick<DroneLabVoice, 'ratio' | 'fine' | 'level' | 'pan' | 'noise' | 'color' | 'x' | 'y' | 'z' | 'size' | 'stretch' | 'turn' | 'tilt' | 'period' | 'start' | 'shut' | 'fall' | 'holes'>, ControlSpec>} */
const VOICE = {
  ratio: ['RATIO', 0, null, 1],
  fine: ['FINE', -50, 50, 0.5, v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(+v.toFixed(2)) + 'ct', 0, null, 0.01],
  level: ['LEVEL', 0, 100, 1, pct, 80],
  pan: ['PAN', -100, 100, 1, v => (v ? (v < 0 ? 'L' : 'R') + Math.abs(Math.round(v)) : 'C'), 0, turned],
  noise: ['NOISE', 0, 100, 1, pct, 0],
  color: ['COLOUR', 0, 4, 0.05, v => COLORS[Math.round(v)] ?? '', 1, oneOf(COLORS)],
  x: ['CUBE X', 0, 127, 1, v => pct(v / 1.27), 40, plainRead(1.27)],
  y: ['CUBE Y', 0, 127, 1, v => pct(v / 1.27), 40, plainRead(1.27)],
  z: ['CUBE Z', 0, 127, 1, v => pct(v / 1.27), 20, plainRead(1.27)],
  size: ['ORBIT SIZE', 0, 100, 1, v => metres(v).toFixed(1) + ' m', 42, measured(LENGTH, 0.5, 6, sizeOf)],
  stretch: ['ORBIT STRETCH', 0, 95, 1, pct, 45],
  turn: ['ORBIT FAR END', 0, 360, 5, v => Math.round(v) + '°', 0],
  tilt: ['ORBIT TILT', -90, 90, 5, v => Math.round(v) + '°', 0],
  period: ['ORBIT TIME', 0, 100, 1, v => { const t = turnSecs(v); return t < 10 ? t.toFixed(1) + ' s' : t < 100 ? Math.round(t) + ' s' : (t / 60).toFixed(1) + ' min'; }, 58, measured(TIME, 0.5, 300, periodOf)],
  start: ['ORBIT START', 0, 360, 5, v => Math.round(v) + '°', 0],
  shut: ['DAMPER', 0, 100, 1, pct, 0],
  fall: ['FALL', 0, 100, 1, v => { const t = 0.02 * Math.pow(300, v / 100); return t < 1 ? Math.round(t * 1000) + ' ms' : t.toFixed(1) + ' s'; }, 45, measured(TIME, 0.02, 6, t => 100 * Math.log(t / 0.02) / Math.log(300))],
  holes: ['HOLES', 1, 16, 1, v => String(Math.round(v)), 8],
};
/** @type {Record<keyof Pick<DroneLabPulse, 'rate' | 'soft' | 'swing' | 'follower' | 'bar'>, ControlSpec>} */
const PULSE = {
  rate: ['TEMPO', 0, 100, 0.5, v => (ticks(v) < 20 ? ticks(v).toFixed(1) : Math.round(ticks(v))) + ' /min', 60, text => { const p = parse(text); return p && p.n > 0 ? rateFor(/^s/i.test(p.unit) ? 60 / p.n : p.n) : null; }],
  soft: ['SOFT', 0, 100, 1, pct, 12],
  swing: ['SWING', 0, 100, 1, pct, 0],
  follower: [msg('drone-lab-damper-weight'), 0, 100, 1, pct, 0],
  bar: [msg('drone-lab-damper-bar'), -100, 100, 1, v => (v > 0 ? '+' : '') + pct(v), 0],
};
/** @type {Record<keyof Pick<DroneLabOrbits, 'speed' | 'doppler'>, ControlSpec>} */
const ORBITS = {
  speed: ['SPEED', 0, 100, 1, v => { const x = Math.pow(2, (v - 50) / 12.5); return '×' + (x < 1 ? x.toFixed(2) : x.toFixed(1)); }, 50, text => { const p = parse(text); return p && p.n > 0 ? 50 + 12.5 * Math.log2(p.n) : null; }],
  doppler: ['DOPPLER', 0, 300, 5, pct, 100],
};
/** @type {Record<keyof Pick<DroneLabModule, 'tune' | 'tone' | 'level'>, ControlSpec>} */
const MODULE = { tune: ['TUNE', -36, 36, 1, stFmt, 0, semis], tone: ['TONE', 0, 100, 1, pct, 60], level: ['LEVEL', 0, 100, 1, pct, 50] };
/** @type {Record<keyof Pick<DroneLabLfo, 'rate' | 'depth' | 'phase' | 'x' | 'y' | 'z'>, ControlSpec>} */
const LFO = {
  rate: ['RATE', SLOWEST, FASTEST, 1, v => lfoTime({ rate: v }), 20, measured(TIME, 1 / (0.02 * Math.pow(2, 12)), 1 / (0.02 * Math.pow(2, SLOWEST / 127 * 12)), rateAt)],
  depth: ['DEPTH', 0, 100, 1, pct, 100],
  phase: ['PHASE', 0, 360, 5, v => Math.round(v) + '°', 0],
  x: ['CUBE X', 0, 127, 1, v => pct(v / 1.27), 0, plainRead(1.27)],
  y: ['CUBE Y', 0, 127, 1, v => pct(v / 1.27), 0, plainRead(1.27)],
  z: ['CUBE Z', 0, 127, 1, v => pct(v / 1.27), 0, plainRead(1.27)],
};
/** @type {Record<keyof Pick<DroneLabPlainState, 'drive' | 'space' | 'level' | 'feed'>, ControlSpec>} */
const ALL = { drive: ['DRIVE', 0, 100, 1, pct, 0], space: ['SPACE', 0, 100, 1, pct, 50], level: ['LEVEL', 0, 100, 1, pct, 80], feed: ['FEEDBACK', 0, 100, 1, pct, 80] };
/** @type {Record<keyof Pick<DroneLabDelay, 'time' | 'feedback' | 'tone' | 'mix'>, ControlSpec>} */
const DELAY = { time: ['TIME', 0, 100, 0.5, v => delayTime(v), 62, measured(TIME, 0.02, 6, secs => 100 * Math.log(secs / 0.02) / Math.log(300))], feedback: ['FEEDBACK', 0, 100, 1, pct, 45], tone: ['TONE', 0, 100, 1, pct, 55], mix: ['MIX', 0, 100, 1, pct, 0] };

/** @param {Partial<DroneLabLfo> | null} [o] @returns {DroneLabLfo} */
const lfo = o => {
  const l = { shape: 0, rate: 20, div: 0, depth: 100, phase: 0, table: 'ANALOG CUBE', x: 0, y: 0, z: 0, wheel: 0, over: 1, under: 1 };
  /** @type {readonly (keyof typeof LFO)[]} */
  const lfoKeys = ['rate', 'depth', 'phase', 'x', 'y', 'z'];
  for (const k of lfoKeys) {
    const val = o && o[k];
    const spec = LFO[k];
    if (typeof val === 'number' && Number.isFinite(val)) l[k] = clamp(val, spec[1], spec[2] ?? 100);
  }
  /** @param {keyof Pick<DroneLabLfo, 'shape' | 'wheel' | 'div' | 'over' | 'under'>} k @param {number} lo @param {number} hi */
  const whole = (k, lo, hi) => {
    const val = o && o[k];
    return typeof val === 'number' && Number.isFinite(val) ? clamp(Math.round(val), lo, hi) : lo;
  };
  l.shape = whole('shape', 0, M().LFO_SHAPES.length - 1);
  if (o && typeof o.table === 'string') l.table = o.table;
  l.wheel = whole('wheel', 0, VOICES);
  l.div = l.wheel ? 0 : whole('div', 0, M().LFO_DIVS.length - 1);
  l.over = whole('over', 1, GEAR);
  l.under = whole('under', 1, GEAR);
  return l;
};

/** @param {() => number} get @param {(v: number) => void} set @param {string} id @param {string} who @param {ControlSpec} spec @returns {DroneControl} */
const make = (get, set, id, who, [name, lo, hi, step, show, def, read, fine]) => {
  const top = hi ?? 100;
  return {
    id, name: (who ? who + ' ' : '') + name, label: name, lo, hi: top, step,
    show: show || String, def: def ?? 0, read: read || plainRead(), fine: fine || 0,
    get, set: v => { set(clamp(v, lo, top)); },
  };
};
/** @template {string} K @param {Record<K, number>} o @param {K} key @param {string} id @param {string} who @param {ControlSpec} spec */
const makeField = (o, key, id, who, spec) => make(() => o[key], v => { o[key] = v; }, id, who, spec);
/** @param {number[]} arr @param {number} idx @param {string} id @param {string} who @param {ControlSpec} spec */
const makeIndex = (arr, idx, id, who, spec) => make(() => arr[idx] ?? 0, v => { arr[idx] = v; }, id, who, spec);

/** @param {DroneLabPlainState} s @param {string} a @param {string} b */
const lineOf = (s, a, b) => (s.ties || []).find(x => x.from === a && x.to === b);
/** @param {DroneLabPlainState} s @param {string} a @param {string} b */
const wireOf = (s, a, b) => (s.wires || []).find(x => x.from === a && x.to === b);
/** @param {number} t */
const span = t => (t < 0.05 ? 'At once' : t < 10 ? +t.toFixed(1) + ' s' : t < 90 ? Math.round(t) + ' s' : t < 5400 ? (t / 60).toFixed(1) + ' min' : (t / 3600).toFixed(1) + ' h');
/** @param {string} id */
const label = id => {
  const m = /^([vfip])(\d+)$/.exec(id);
  /** @type {Record<string, string>} */
  const pref = { v: 'VOICE ', f: 'FEEDBACK ', i: 'INSERT ', p: 'PLACE ' };
  /** @type {Record<string, string>} */
  const fixed = { fb: 'FEEDBACK', bank: 'FILTER BANK', out: 'OUT' };
  return m ? (pref[m[1] ?? ''] ?? '') + (m[2] ?? '') : (fixed[id] ?? id);
};

/** @template {object} O @param {O} obj @param {string} key @returns {key is Extract<keyof O, string>} */
const hasKey = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

/** @type {S88DroneVoicesApi['control']} */
const control = (s, id) => {
  if (id === 'weight') return makeField(s, 'weight', id, '', ['WEIGHT', 0, HEAVIEST, 1, span, 0, measured(TIME, 0, HEAVIEST, t => t)]);
  if (id === 'travel.time') return makeField(s, 'secs', id, '', ['TRAVEL TIME', 1, LONGEST, 1, span, 60, measured(TIME, 1, LONGEST, t => t)]);
  if (id === 'travel.to' || id === 'travel.store') {
    const goFlag = id === 'travel.to';
    return {
      id, name: goFlag ? 'TRAVEL TO' : 'STORE AS', label: goFlag ? msg('drone-travel-to') : msg('drone-travel-store'),
      lo: 0, hi: 4, step: 1, fine: 0, def: 0,
      show: v => STOPS[Math.round(v) - 1] || 'NONE',
      read: oneOf(['NONE', ...STOPS]),
      get: () => (goFlag && s.travel && isStopKey(s.travel.to) ? STOPS.indexOf(s.travel.to) + 1 : 0),
      set: v => {
        const k = STOPS[Math.round(v) - 1];
        if (!k) return;
        if (goFlag) { if (!s.travel || s.travel.to !== k) go(s, k); } else store(s, k);
      },
    };
  }
  if (hasKey(ALL, id)) return makeField(s, id, id, '', ALL[id]);
  const line = /^(\w+)([>:])(\w+)$/.exec(id);
  if (line) {
    const a = line[1] ?? '', sep = line[2] ?? '', b = line[3] ?? '';
    const x = (sep === '>' ? lineOf : wireOf)(s, a, b);
    return x ? makeField(x, 'amt', id, '', [label(a) + ' TO ' + label(b), 0, 100, 1, pct, 60]) : null;
  }
  const m = /^([a-z]+)(\d*)\.(\w+)$/.exec(id); if (!m) return null;
  const kind = m[1] ?? '', numStr = m[2] ?? '', n = +numStr - 1, key = m[3] ?? '';
  if (kind === 'delay') return !numStr && hasKey(DELAY, key) ? makeField(s.delay, key, id, 'DELAY', DELAY[key]) : null;
  if (kind === 'orbit') return !numStr && hasKey(ORBITS, key) ? makeField(s.orbit, key, id, 'ORBIT', ORBITS[key]) : null;
  if (kind === 'pulse') return !numStr && hasKey(PULSE, key) ? makeField(s.pulse, key, id, 'PULSE', PULSE[key]) : null;
  const vAt = s.voices[n];
  const pegMatch = kind === 'v' && vAt && /^peg(\d+)$/.exec(key);
  if (pegMatch && vAt) {
    const pIdx = +(pegMatch[1] ?? 0);
    return pIdx >= 1 && pIdx <= HOLES ? makeIndex(vAt.pegs, pIdx - 1, id, 'VOICE ' + (n + 1), ['PEG ' + pIdx, 0, 100, 1, pct, 0]) : null;
  }
  if (kind === 'bank') { const b = +key - 1; return b >= 0 && b < BANDS.length ? makeIndex(s.bank, b, id, '', [bandName(b, 1), 0, 100, 1, pct, 50]) : null; }
  if (kind === 'v' && vAt && hasKey(VOICE, key)) {
    const base = VOICE[key];
    /** @type {ControlSpec} */
    const d = [base[0], base[1], base[2], base[3], base[4], base[5], base[6], base[7]];
    if (key === 'ratio') {
      const p = tuning(s).pitches;
      d[2] = p.length - 1;
      d[4] = i => p[clamp(Math.round(i), 0, p.length - 1)]?.[0] ?? '1';
      d[5] = tuning(s).home;
      d[6] = pitched(p);
    }
    return makeField(vAt, key, id, 'VOICE ' + (n + 1), d);
  }
  const fAt = s.modules[n];
  if (kind === 'f' && fAt && hasKey(MODULE, key)) return makeField(fAt, key, id, 'FEEDBACK ' + (n + 1), MODULE[key]);
  const lAt = s.lfos[n];
  if (kind === 'lfo' && lAt && hasKey(LFO, key)) return makeField(lAt, key, id, 'LFO ' + (n + 1), LFO[key]);
  const x = kind === 'i' ? s.inserts.find(q => q.id === n + 1) : undefined;
  const t = x ? M().INSERT_TYPES.find(q => q.name === x.type) : undefined;
  if (!x || !t) return null;
  if (key === 'mix') return makeField(x, 'mix', id, x.type, ['MIX', 0, 100, 1, pct, t.mix ?? 100]);
  const q = /^p[1-7]$/.test(key) ? t.params[+(key[1] ?? 0) - 1] : undefined;
  if (!q) return null;
  const pIndex = +(key[1] ?? 1) - 1;
  const qList = q.list;
  return Object.assign(makeIndex(x.p, pIndex, id, x.type, [
    q.label, q.min, q.max, 1,
    qList ? v => qList[clamp(Math.round(v), 0, qList.length - 1)] ?? '' : v => String(Math.round(v)),
    q.def, qList ? oneOf(qList) : null,
  ]), { list: qList || null });
};

// ---------------------------------------------------------------- the patch: one line of each kind between two ends
/** @template T @param {T[]} list @param {(x: T) => boolean} same @param {() => T} create @returns {T} */
const upsert = (list, same, create) => { let x = list.find(same); if (!x) list.push(x = create()); return x; };
/** @param {DroneLabPlainState} s @param {string} to */
const ratePaused = (s, to) => {
  if (to === 'pulse.rate') return !!s.pulse.div;
  const m = /^lfo(\d+)\.rate$/.exec(to), l = m ? s.lfos[+(m[1] ?? 0) - 1] : undefined;
  return !!(l && (l.div || l.wheel));
};
/** @param {DroneLabPlainState} s @param {number} lfoNum @param {string} to */
const route = (s, lfoNum, to) => s.routes.find(r => r.lfo === lfoNum && r.to === to) || null;
/** @param {DroneLabPlainState} s @param {string} to */
const routes = (s, to) => s.routes.filter(r => r.to === to);
/** @type {S88DroneVoicesApi['connect']} */
const connect = (s, lfoNum, to, amt) => {
  if (!Number.isInteger(lfoNum) || lfoNum < 1 || lfoNum > LFOS || typeof to !== 'string' || (amt != null && !Number.isFinite(amt))) return null;
  const w = /^(\w+):(\w+)$/.exec(to);
  if (w && !control(s, to)) {
    const a = w[1] ?? '', b = w[2] ?? '';
    const own = wires(s).find(x => x.own && x.from === a && x.to === b);
    if (own) wire(s, a, b, own.amt); else if (b === 'out') mix(s, a, 0);
  }
  if (!control(s, to) || to === 'weight' || /\.holes$/.test(to) || to.startsWith('travel.') || to.startsWith('lfo' + lfoNum + '.') || (s.routes.length >= 256 && !route(s, lfoNum, to))) return null;
  const r = upsert(s.routes, q => q.lfo === lfoNum && q.to === to, () => ({ lfo: lfoNum, to, amt: 30 }));
  if (amt != null) r.amt = clamp(amt, -100, 100);
  return r;
};
/** @param {DroneLabPlainState} s @param {number} lfoNum @param {string} to */
const unroute = (s, lfoNum, to) => { s.routes = s.routes.filter(r => r.lfo !== lfoNum || r.to !== to); };
const NODES = ['v1', 'v2', 'v3', 'v4', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'];
/** @type {S88DroneVoicesApi['tie']} */
const tie = (s, from, to, amt) => {
  if (!NODES.includes(from) || !NODES.includes(to)) return null;
  const x = upsert(s.ties, q => q.from === from && q.to === to, () => ({ from, to, amt: 50 }));
  if (amt != null) x.amt = clamp(amt, 0, 100);
  return x;
};
/** @param {DroneLabPlainState} s @param {string} from @param {string} to */
const untie = (s, from, to) => {
  s.ties = s.ties.filter(x => x.from !== from || x.to !== to);
  s.routes = s.routes.filter(r => r.to !== from + '>' + to);
};
const PLACES = ['p1', 'p2', 'p3', 'p4'];
/** @param {DroneLabPlainState} s @param {string} id */
const part = (s, id) => id === 'bank' || PLACES.includes(id) || s.inserts.some(x => 'i' + x.id === id);
/** @param {DroneLabPlainState} s */
const sources = s => ['v1', 'v2', 'v3', 'v4', 'fb', ...s.inserts.map(x => 'i' + x.id), ...PLACES, 'bank'];
/** @param {number} id @returns {1 | 2} */
const tray = id => (id > TRAY ? 2 : 1);
/** @param {DroneLabPlainState} s @param {string} id */
const onward = (s, id) => (id[0] === 'v' ? 'p' + (id[1] ?? '') : id[0] === 'i' ? (tray(+id.slice(1)) === 2 ? 'out' : 'p' + (s.inserts.find(x => 'i' + x.id === id) || { gear: 1 }).gear) : id === 'bank' ? 'out' : 'bank');
/** @param {string} id */
const before = id => id[0] === 'v' || (id[0] === 'i' && tray(+id.slice(1)) === 1);
/** @param {string} from @param {string} to */
const joins = (from, to) => from !== to && (before(from) ? before(to) || to[0] === 'p' : !before(to) && to[0] !== 'p');
/** @type {S88DroneVoicesApi['wire']} */
const wire = (s, from, to, amt) => {
  if (!joins(from, to) || !sources(s).includes(from) || !(to === 'out' || part(s, to))) return null;
  const x = upsert(s.wires, q => q.from === from && q.to === to, () => ({ from, to, amt: 100 }));
  if (amt != null) x.amt = clamp(amt, 0, 100);
  return x;
};
/** @param {DroneLabPlainState} s @param {string} from @param {number} amt */
const mix = (s, from, amt) => { if (!s.wires.some(w => w.from === from) && onward(s, from) !== 'out') wire(s, from, onward(s, from), 100); return wire(s, from, 'out', amt); };
/** @param {DroneLabPlainState} s @param {string} from @param {string} to */
const unwire = (s, from, to) => {
  s.wires = s.wires.filter(x => x.from !== from || x.to !== to);
  s.routes = s.routes.filter(r => r.to !== from + ':' + to);
};
/** @param {DroneLabPlainState} s @returns {DroneLabWire[]} */
const wires = s => s.wires.concat(sources(s).filter(a => !s.wires.some(w => w.from === a)).map(from => ({ from, to: onward(s, from), amt: 100, own: true })));
/** @type {S88DroneVoicesApi['addInsert']} */
const addInsert = (s, type, trayNo = 1, o) => {
  let id = trayNo === 2 ? TRAY + 1 : 1;
  const end = id + TRAY;
  while (id < end && s.inserts.some(x => x.id === id)) ++id;
  if (id >= end) return null;
  const x = insert(type, id, o);
  s.inserts.push(x);
  s.inserts.sort((a, b) => a.id - b.id);
  return x;
};
/** @param {DroneLabPlainState} s @param {number} k */
const branch = (s, k) => {
  const mine = s.inserts.filter(x => tray(x.id) === 1 && x.gear === k + 1), allWires = wires(s);
  /** @type {DroneLabInsert[]} */ const out = [];
  let at = 'v' + (k + 1);
  for (;;) {
    const n = mine.find(x => !out.includes(x) && allWires.some(w => w.from === at && w.to === 'i' + x.id));
    if (!n) break;
    out.push(n); at = 'i' + n.id;
  }
  return { on: out, off: mine.filter(x => !out.includes(x)), end: at };
};
/** @param {DroneLabPlainState} s @param {DroneLabInsert} x @param {number} k */
const fit = (s, x, k) => {
  x.gear = k + 1; const me = 'i' + x.id, { end } = branch(s, k);
  if (end === me) return;
  /** @type {[string, number][]} */
  const old = wires(s).filter(w => w.from === end && w.to !== me).map(w => [w.to, w.amt]);
  for (const [to, amt] of old) { unwire(s, end, to); wire(s, me, to, amt); }
  wire(s, end, me, 100);
};
/** @param {DroneLabPlainState} s @param {DroneLabInsert} x */
const through = (s, x) => {
  if (tray(x.id) === 1) { fit(s, x, x.gear - 1); return; }
  const me = 'i' + x.id, to = 'out';
  /** @type {[string, number][]} */
  const old = wires(s).filter(w => w.to === to && w.from !== me && (w.from === 'bank' || w.from[0] === 'i')).map(w => [w.from, w.amt]);
  for (const [from, amt] of old) { unwire(s, from, to); wire(s, from, me, amt); }
  if (old.length) wire(s, me, to, 100);
};
/** @param {DroneLabPlainState} s @param {number} id */
const removeInsert = (s, id) => {
  const me = 'i' + id;
  s.inserts = s.inserts.filter(x => x.id !== id);
  s.wires = s.wires.filter(w => w.from !== me && w.to !== me);
  s.routes = s.routes.filter(r => !r.to.startsWith(me + '.') && !new RegExp('(^|:)' + me + '(:|$)').test(r.to));
};
/** @param {DroneLabPlainState} s @param {number} id */
const without = (s, id) => {
  const me = 'i' + id, all = wires(s), into = all.filter(w => w.to === me && w.from !== me), out = all.filter(w => w.from === me && w.to !== me);
  removeInsert(s, id);
  for (const a of into) for (const b of out) wire(s, a.from, b.to, Math.round(a.amt * b.amt / 100));
};
/** @type {S88DroneVoicesApi['carry']} */
const carry = (s, id, k) => {
  const x = s.inserts.find(q => q.id === id);
  /** @type {1 | 2} */
  const trayNo = k == null ? 2 : 1;
  if (!x || (tray(id) !== trayNo && s.inserts.filter(q => tray(q.id) === trayNo).length >= TRAY)) return false;
  const moves = s.routes.filter(r => r.to.startsWith('i' + id + '.')).map(r => ({ ...r }));
  const { id: _id, type, ...rest } = clone(x);
  without(s, id);
  const y = addInsert(s, type, trayNo, { ...rest, gear: (k || 0) + 1 });
  if (!y) return false;
  for (const r of moves) connect(s, r.lfo, 'i' + y.id + r.to.slice(r.to.indexOf('.')), r.amt);
  through(s, y);
  return y;
};

// ---------------------------------------------------------------- the state, whole and in range, from any part of one
const DELAY_DIVS = 15;
/** @param {Partial<DroneLabDelay> | null} [o] @returns {DroneLabDelay} */
const delay = o => {
  const d = { time: 62, div: 0, feedback: 45, tone: 55, mix: 0 };
  /** @type {readonly (keyof DroneLabDelay)[]} */
  const keys = ['time', 'div', 'feedback', 'tone', 'mix'];
  for (const k of keys) {
    const val = o && o[k];
    if (typeof val === 'number' && Number.isFinite(val)) d[k] = clamp(val, 0, k === 'div' ? DELAY_DIVS : 100);
  }
  d.div = Math.round(d.div);
  return d;
};
/** @param {number} v */
const delayTime = v => { const t = 0.02 * Math.pow(300, v / 100); return t < 1 ? Math.round(t * 1000) + ' ms' : t.toFixed(1) + ' s'; };
/** @param {number} secs */
const delayAt = secs => clamp(Math.round(1000 * Math.log(secs / 0.02) / Math.log(300)) / 10, 0, 100);

/** @type {DroneLabStopKey[]} */
const STOPS = ['A', 'B', 'C', 'D'];
const HEAVIEST = 3600, LONGEST = 14400;
/** @param {string} s @returns {s is DroneLabStopKey} */
const isStopKey = s => s === 'A' || s === 'B' || s === 'C' || s === 'D';

/** @param {DroneLabStateInput | null | undefined} o @param {boolean} withStops @returns {DroneLabState} */
const buildState = (o, withStops) => {
  const src = o || {};
  const defArrange = [0, -28, 24, -40];
  /** @type {DroneLabState} */
  const s = {
    preset: src.preset || '',
    root: typeof src.root === 'number' && Number.isFinite(src.root) ? src.root : 2,
    oct: typeof src.oct === 'number' && Number.isFinite(src.oct) ? src.oct : 2,
    tuning: tunings().get(src.tuning).id,
    glide: typeof src.glide === 'number' && Number.isFinite(src.glide) ? src.glide : 30,
    drive: typeof src.drive === 'number' && Number.isFinite(src.drive) ? src.drive : 0,
    space: typeof src.space === 'number' && Number.isFinite(src.space) ? src.space : 50,
    level: typeof src.level === 'number' && Number.isFinite(src.level) ? src.level : 80,
    feed: typeof src.feed === 'number' && Number.isFinite(src.feed) ? src.feed : 80,
    spread: typeof src.spread === 'number' && Number.isFinite(src.spread) ? src.spread : 0,
    delay: delay(src.delay),
    orbit: orbits(src.orbit),
    pulse: pulse(src.pulse),
    arrange: [0, 1, 2, 3].map(i => {
      const a = src.arrange && src.arrange[i];
      return typeof a === 'number' && Number.isFinite(a) ? a : (defArrange[i] ?? 0);
    }),
    bank: Array.from(BANDS, (_, i) => clamp((src.bank || [])[i] ?? 50, 0, 100)),
    voices: [0, 1, 2, 3].map(i => voice((src.voices || [])[i], i)),
    modules: Array.from({ length: 8 }, (_, i) => moduleOf((src.modules || [])[i], i)),
    lfos: Array.from({ length: 12 }, (_, i) => {
      const start = START[i] ?? [0, 20];
      return lfo(Object.assign({ shape: start[0], rate: rateOf(start[1]) }, (src.lfos || [])[i]));
    }),
    inserts: [],
    ties: [],
    wires: [],
    routes: [],
    weight: clamp(+(src.weight ?? 0) || 0, 0, HEAVIEST),
    secs: clamp(+(src.secs ?? 60) || 60, 1, LONGEST),
    stops: {},
    travel: null,
  };
  s.root = clamp(Math.round(s.root), 0, 11);
  s.oct = clamp(Math.round(s.oct), 0, 5);
  for (const x of src.inserts || []) {
    if (x.id >= 1 && x.id <= 16 && !s.inserts.some(q => q.id === x.id) && M().INSERT_TYPES.some(t => t.name === x.type && t.name !== 'OFF')) {
      s.inserts.push(insert(x.type, x.id, x));
    }
  }
  for (const x of src.ties || []) tie(s, x.from, x.to, x.amt);
  for (const x of src.wires || []) wire(s, x.from, x.to, x.amt);
  for (const x of src.routes || []) connect(s, x.lfo, x.to, x.amt);
  if (withStops) {
    for (const k of STOPS) {
      const stopIn = src.stops && src.stops[k];
      if (stopIn) s.stops[k] = plain(buildState(stopIn, false));
    }
    const t = src.travel;
    if (t && t.from) {
      s.travel = {
        to: t.to && isStopKey(t.to) ? t.to : '',
        n: Math.max(1, Math.round(t.n ?? 1) || 1),
        secs: clamp(+(t.secs ?? 60) || 60, 0.05, LONGEST),
        at: clamp(+(t.at ?? 0) || 0, 0, 1),
        hold: t.hold ? 1 : 0,
        from: plain(buildState(t.from, false)),
      };
    }
  }
  return s;
};
/** @param {DroneLabStateInput | null} [o] @returns {DroneLabState} */
const state = o => buildState(o, true);

/** @param {DroneLabPlainState} s @returns {DroneLabPlainState} */
const plain = s => {
  const c = clone(s);
  return {
    preset: c.preset, root: c.root, oct: c.oct, tuning: c.tuning, glide: c.glide,
    drive: c.drive, space: c.space, level: c.level, feed: c.feed, spread: c.spread,
    delay: c.delay, orbit: c.orbit, pulse: c.pulse, arrange: c.arrange, bank: c.bank,
    voices: c.voices, modules: c.modules, lfos: c.lfos, inserts: c.inserts,
    ties: c.ties, wires: c.wires, routes: c.routes,
  };
};
/** @param {DroneLabState} s @param {DroneLabPlainState} o */
const become = (s, o) => Object.assign(s, clone(plain(o)));
/** @param {DroneLabState} s @param {string} letter @param {number} [x] */
const store = (s, letter, x = 1) => { if (!isStopKey(letter)) return false; s.stops[letter] = here(s, x); return true; };
/** @param {DroneLabState} s @param {number} [x] @returns {DroneLabPlainState} */
const here = (s, x = 1) => (s.travel && x < 1 ? between(s.travel.from, plain(s), x) : plain(s));
/** @param {DroneLabState} s @param {DroneLabPlainState} from @param {DroneLabPlainState} dest @param {string} to @param {number} secs */
const move = (s, from, dest, to, secs) => {
  const n = (s.travel ? s.travel.n : 0) % 1e6 + 1;
  become(s, dest);
  s.travel = { to, n, secs: clamp(Math.round(secs * 100) / 100, 0.05, LONGEST), at: 0, hold: 0, from: plain(from) };
  return true;
};
/** @param {DroneLabState} s @param {string} letter @param {number} [x] */
const go = (s, letter, x = 1) => {
  if (!isStopKey(letter)) return false;
  const dest = s.stops[letter];
  if (!dest || (s.travel && s.travel.to === letter && x < 1)) return false;
  return move(s, here(s, x), dest, letter, s.secs);
};
/** @param {DroneLabState} s @param {number} [x] */
const back = (s, x = 1) => {
  if (!s.travel || x <= 0) return false;
  const was = s.travel.from;
  const wasJson = JSON.stringify(plain(was));
  const to = STOPS.find(k => s.stops[k] && JSON.stringify(s.stops[k]) === wasJson) || '';
  return move(s, here(s, x), was, to, Math.max(1, s.travel.secs * x));
};
/** @param {DroneLabState} s @param {number} [x] */
const stay = (s, x = 1) => { if (!s.travel) return false; become(s, here(s, x)); s.travel = null; return true; };

/** @param {DroneLabPlainState} a @param {DroneLabPlainState} b @param {number} x @returns {DroneLabPlainState} */
const between = (a, b, x) => {
  const e = x * x * (3 - 2 * x), near = e < 0.5 ? a : b, s = clone(near);
  /** @param {number} v */
  const r = v => Math.round(v * 1000) / 1000;
  /** @param {number} p @param {number} q */
  const mixVal = (p, q) => r(p + (q - p) * e);
  /** @template {string} K @param {Record<K, number>} to @param {Record<K, number>} p @param {Record<K, number>} q @param {readonly K[]} keys */
  const each = (to, p, q, keys) => { for (const k of keys) to[k] = mixVal(p[k], q[k]); };
  /** @param {number} p @param {number} q */
  const round = (p, q) => r((((p + ((((q - p) % 360) + 540) % 360 - 180) * e) % 360) + 360) % 360);
  /** @param {number} p @param {number} q */
  const loud = (p, q) => r(100 * Math.pow(Math.pow(p / 100, 1.5) * (1 - e) + Math.pow(q / 100, 1.5) * e, 2 / 3));

  each(s, a, b, ['drive', 'space', 'level', 'feed', 'spread', 'glide']);
  s.bank = a.bank.map((v, i) => mixVal(v, b.bank[i] ?? v));
  each(s.delay, a.delay, b.delay, a.delay.div || b.delay.div ? ['feedback', 'tone', 'mix'] : ['feedback', 'tone', 'mix', 'time']);
  each(s.orbit, a.orbit, b.orbit, ['speed', 'doppler']);
  each(s.pulse, a.pulse, b.pulse, a.pulse.div || b.pulse.div ? ['soft', 'swing', 'follower', 'bar'] : ['soft', 'swing', 'follower', 'bar', 'rate']);
  const rootVal = Math.round(rootNote(a) + (rootNote(b) - rootNote(a)) * e);
  s.root = rootVal % 12; s.oct = Math.floor(rootVal / 12) - 1;
  s.voices.forEach((v, k) => {
    const p = a.voices[k], q = b.voices[k];
    if (!p || !q) return;
    if (p.holes === q.holes) v.pegs = p.pegs.map((h, i) => mixVal(h, q.pegs[i] ?? h));
    each(v, p, q, p.cube === q.cube ? ['level', 'pan', 'noise', 'color', 'shut', 'fall', 'x', 'y', 'z'] : ['level', 'pan', 'noise', 'color', 'shut', 'fall']);
    if (p.orbit === q.orbit && p.back === q.back) {
      each(v, p, q, ['size', 'stretch', 'tilt', 'period']);
      v.turn = round(p.turn, q.turn); v.start = round(p.start, q.start);
    }
    /** @param {DroneLabPlainState} o @param {DroneLabVoice} w */
    const pitchAt = (o, w) => Math.log2(ratio(o, w)[1]) + w.fine / 1200;
    const at = pitchAt(a, p) + (pitchAt(b, q) - pitchAt(a, p)) * e;
    v.ratio = tunings().nearest(tuning(s), Math.pow(2, at));
    v.fine = clamp(r(1200 * (at - Math.log2(ratio(s, v)[1]))), -50, 50);
  });
  s.modules.forEach((m, k) => {
    const ma = a.modules[k], mb = b.modules[k];
    if (!ma || !mb) return;
    each(m, ma, mb, ma.kind === mb.kind ? ['tune', 'tone', 'level'] : ['level']);
  });
  s.lfos.forEach((l, k) => {
    const p = a.lfos[k], q = b.lfos[k];
    if (!p || !q) return;
    l.depth = mixVal(p.depth, q.depth);
    if (p.shape === q.shape && p.div === q.div && p.wheel === q.wheel && (!p.wheel || (p.over * q.under === q.over * p.under)) && p.table === q.table) {
      each(l, p, q, ['rate', 'x', 'y', 'z']); l.phase = round(p.phase, q.phase);
    }
  });
  /** @param {DroneLabInsert} ins */
  const lists = ins => (M().INSERT_TYPES.find(t => t.name === ins.type) || { params: [] }).params;
  let alike = a.inserts.length === b.inserts.length;
  s.inserts.forEach(i => {
    const p = a.inserts.find(q => q.id === i.id), q = b.inserts.find(o => o.id === i.id);
    if (!p || !q || p.type !== q.type || p.mode !== q.mode || p.on !== q.on) { alike = false; return; }
    i.mix = mixVal(p.mix, q.mix);
    lists(i).forEach((d, k) => { if (!d.list) i.p[k] = mixVal(p.p[k] ?? 0, q.p[k] ?? 0); });
  });
  /** @template {{ amt: number }} T @param {readonly T[]} p @param {readonly T[]} q @param {(l: T, o: T) => boolean} same @param {(a: number, b: number) => number} amtFn @returns {T[]} */
  const union = (p, q, same, amtFn) => {
    const out = p.map(l => ({ ...l, amt: amtFn(l.amt, (q.find(o => same(l, o)) || { amt: 0 }).amt) }));
    for (const l of q) if (!p.some(o => same(l, o))) out.push({ ...l, amt: amtFn(0, l.amt) });
    return out;
  };
  /** @param {{ from: string, to: string }} l @param {{ from: string, to: string }} o */
  const sameLine = (l, o) => l.from === o.from && l.to === o.to;
  s.ties = union(a.ties, b.ties, sameLine, mixVal);
  if (alike) s.wires = union(wires(a).map(({ from, to, amt }) => ({ from, to, amt })), wires(b).map(({ from, to, amt }) => ({ from, to, amt })), sameLine, loud);
  s.routes = union(a.routes, b.routes, (l, o) => l.lfo === o.lfo && l.to === o.to, mixVal);
  return plain(state(s));
};

/** @param {DroneLabPlainState} s */
const toldPlain = s => Object.assign({}, plain(s), {
  ratios: tuning(s).pitches.map(p => +p[1].toFixed(8)),
  inserts: s.inserts.map(x => ({
    ...x,
    // The seven tray controls retain their own routes. Select the original
    // Modlab path separately, leaving its four settings at the same addresses.
    steps: (M().INSERT_TYPES.find(t => t.name === x.type) || { params: [] }).params.slice(0, 7).reduce((n, q, i) => n | (q.list ? 1 << i : 0), 0),
  })),
});
/** @param {DroneLabState} s */
const spec = s => JSON.stringify(Object.assign(toldPlain(s), { weight: s.weight || 0 }, s.travel ? { travel: { ...s.travel, from: toldPlain(s.travel.from) } } : {}));

// ---------------------------------------------------------------- the kinds it starts from (ui/drone-kinds.js)
/** @param {unknown} v @returns {v is DronePreset[]} */
const isPresetList = v => Array.isArray(v);
const rawKinds = root.S88DroneKinds || (typeof require === 'function' ? require('./drone-kinds.js') : []);
/** @type {DronePreset[]} */
const PRESETS = isPresetList(rawKinds) ? rawKinds : [];
const GROUPS = [...new Set(PRESETS.map(p => p.group))];
/** @param {string} [id] @returns {DroneLabState} */
const preset = id => {
  const found = PRESETS.find(x => x.id === id) || PRESETS.find(x => x.id === 'cab55');
  const s = state(found ? found.state : {}), all = s.inserts;
  // (one after another, as a hand puts them in: with all of them there already, the last would feed the first)
  s.inserts = [];
  for (const x of all) { s.inserts.push(x); if (!s.wires.some(w => w.to === 'i' + x.id)) through(s, x); }
  return s;
};

// ---------------------------------------------------------------- what the pictures work out
/** @param {number} f1 @param {number} f2 */
const beats = (f1, f2) => {
  /** @type {{ a: number, b: number, hz: number } | null} */ let best = null;
  for (let a = 1; a <= 8; ++a) for (let b = 1; b <= 8; ++b) {
    const d = Math.abs(a * f1 - b * f2), c = 1200 * Math.abs(Math.log2(a * f1 / (b * f2)));
    if (c < 45 && (!best || a + b < best.a + best.b)) best = { a, b, hz: d };
  }
  return best;
};
/** @param {ArrayLike<number>} db @param {number} binHz @param {number} [n] @param {number} [floor] */
const partials = (db, binHz, n = 10, floor = -78) => {
  /** @type {{ hz: number, db: number }[]} */ const out = [];
  for (let i = 2; i < db.length - 2; ++i) {
    const y = db[i] ?? -Infinity, l = db[i - 1] ?? -Infinity, r = db[i + 1] ?? -Infinity, l2 = db[i - 2] ?? -Infinity, r2 = db[i + 2] ?? -Infinity;
    if (y < floor || y < l || y <= r || y < l2 || y < r2) continue;
    const q = l - 2 * y + r, d = q ? clamp((l - r) / (2 * q), -0.5, 0.5) : 0;
    out.push({ hz: (i + d) * binHz, db: y - (l - r) * d / 4 });
  }
  out.sort((a, b) => b.db - a.db);
  /** @type {{ hz: number, db: number }[]} */ const kept = [];
  for (const p of out) { if (p.hz < 18 || kept.some(q => Math.abs(q.hz - p.hz) < 3 * binHz)) continue; kept.push(p); if (kept.length >= n) break; }
  return kept.sort((a, b) => a.hz - b.hz);
};
/** @param {number} hz */
const noteName = hz => {
  const m = 69 + 12 * Math.log2(hz / 440), n = Math.round(m), c = Math.round((m - n) * 100);
  return { name: (NOTES[((n % 12) + 12) % 12] ?? 'C') + (Math.floor(n / 12) - 1), cents: c };
};

// ---------------------------------------------------------------- the song that plays it, and KEEP
/** @param {DroneLabState} s @param {number} [i] @returns {Track} */
const track = (s, i = 0) => {
  const m = M(), env = { a: 0, d: 100, s: 100, r: 1400 };
  const tr = m.newTrack(i, {
    name: 'DRONE', mode: 1,
    patch: m.patch({ name: 'DRONE', filter: 0, cut: 127, res: 0, level: 0, glide: 0, ops: [m.op({ type: 'OSC', level: 0, vel: 0, env })] }),
    out: 0, follow: 'OFF',
    inserts: [Object.assign(m.insert({ type: 'USER' }), { p: Array(16).fill(50), mix: 100, on: 1, prog: -1, drone: spec(s) }), m.insert({ type: 'OFF' }), m.insert({ type: 'OFF' })],
  });
  tr.level = 80; tr.pan = 0; tr.sends = [0, 0, 0]; return tr;
};
/** @param {DroneLabState} s @returns {Song} */
const song = s => {
  const m = M(), g = m.initSong(1);
  return Object.assign(g, {
    name: 'DRONE', id: 'drone-lab', scale: 'CHROMATIC', buses: [], tracks: [track(s)],
    mix: Object.assign(m.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, monoBass: 1, limiter: 1, ceiling: -3 }),
  });
};
/** @type {S88DroneVoicesApi['told']} */
const told = (s, trackIdx = 0) => [[['tracks', trackIdx, 'inserts', 0, 'drone'], spec(s)]];
/** @type {S88DroneVoicesApi['kept']} */
const kept = (s, i, E, bars = 8) => {
  const m = M(), tr = track(s, i), len = Math.min(256, bars * 16), p = m.newPattern('DRONE', len);
  p.notes = [m.note({ s: 0, n: rootNote(s), l: len, v: 100 })];
  tr.inserts = []; tr.patterns = [E.fillPattern(p)]; tr.midiCh = Math.min(16, i + 1); tr.color = m.COLORS[i % 8] ?? '#1D5BFF';
  tr.host = { id: 'drone', v: 2, name: (PRESETS.find(q => q.id === s.preset) || { name: 'DRONE LAB' }).name.slice(0, 24), notes: 'OWN', state: clone(s) };
  return tr;
};
/** @type {S88DroneVoicesApi['newSong']} */
const newSong = (s, E, bpmVal = 120, bars = 8) => {
  const g = song(s); g.id = M().newId(); g.bpm = bpmVal;
  const sec0 = g.sections[0]; if (sec0) sec0.bars = bars;
  g.tracks = [kept(s, 0, E, bars)]; return g;
};
/** @type {S88DroneVoicesApi['keep']} */
const keep = (s, curSong, O, E, bars = 8) => {
  const n = curSong.tracks.length, max = M().MAX_TRACKS || 8;
  if (n >= max) return { error: 'The song has no free track.', full: true };
  const ops = [O.insert(['tracks'], n, kept(s, n, E, bars))];
  curSong.scenes.forEach((sc, k) => ops.push(O.set(['scenes', k, 'pats'], Array.from({ length: n }, (_, t) => sc.pats[t] ?? -1).concat([k === (curSong.curScene || 0) ? 0 : -1]))));
  return { ops };
};

/** @type {S88DroneVoicesApi} */
const D = {
  VOICES, MODULES, LFOS, INSERTS, TRAY, BANDS, bandName, NOTES, CUBES, COLORS, MODULE_KINDS,
  SLOWEST, FASTEST, RANDOM, rateAt, rateOf, lfoSecs, lfoTime, GEAR, gears, lfo, tooth, tied,
  metres, sizeOf, turnSecs, periodOf, sweep, orbitAt, orbits, HOLES, ticks, rateFor, pulse,
  voice, peg, module: moduleOf, sounds, soundOf, knobs, insert, EFFECTS,
  tuning, ratio, retune, example, root: rootNote, pitch, heard, reads, ratioOf, span, label, control,
  ratePaused, route, routes, connect, unroute, NODES, tie, untie, sources, tray, PLACES, onward, joins,
  wire, mix, unwire, wires, addInsert, branch, fit, through, carry, without, removeInsert,
  state, DELAY_DIVS, delay, delayTime, delayAt, STOPS, HEAVIEST, LONGEST,
  plain, store, here, go, back, stay, between, spec, PRESETS, GROUPS, preset,
  beats, partials, noteName, track, song, told, kept, newSong, keep,
};

if (typeof module !== 'undefined' && module.exports) module.exports = D;
root.S88DroneVoices = D;
})(typeof window !== 'undefined' ? window : globalThis);
