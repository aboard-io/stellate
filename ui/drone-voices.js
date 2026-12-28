// The Drone Lab's sound, as data. One state, which the engine's drone unit plays whole (src/stellate88/Drone.h, docs/DRONE.md):
//   voices   four, each a wave cube at a pitch of the tuning, with noise of a colour
//   modules  eight for the feedback; ties, the lines of the circle, run between any two of the twelve
//   inserts  up to sixteen, eight of them the voices' own (gear: whose), eight for all. A voice, its own inserts, its place in the
//            room, the filter bank, the shared inserts, OUT (wires say otherwise, a line at a time: D.onward, D.joins)
//   lfos     twelve, and routes from them to any control
// The lab plays it on an engine of its own (ui/drone-lab.js); KEEP makes it a track's instrument (os/core/host-studios.js).
// Defines window.S88DroneVoices.
'use strict';
(function (root) {
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const T = root.S88DroneTunings || (typeof require === 'function' ? require('./drone-tunings.js') : null);
const M = () => root.S88;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), clone = x => JSON.parse(JSON.stringify(x));
const D = { VOICES: 4, MODULES: 8, LFOS: 12, INSERTS: 16, TRAY: 8 };

// the filter bank: LOW, everything under them, and twelve bands half an octave apart
D.BANDS = [88, 125, 175, 250, 350, 500, 700, 1000, 1400, 2000, 2800, 4000, 5600];
D.bandName = (b, unit) => (!b ? 'LOW' : D.BANDS[b] < 1000 ? D.BANDS[b] + (unit ? ' Hz' : '') : D.BANDS[b] / 1000 + (unit ? ' kHz' : 'k'));
D.NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// the cubes that need no instrument card (docs/CUBE.md)
D.CUBES = ['VOWEL CUBE', 'ANALOG CUBE', 'DIGITAL CUBE', 'FM CUBE', 'ORGAN CUBE', 'FORMANT CUBE', 'SYNC CUBE', 'SAMPLED CUBE'];
D.COLORS = ['BROWN', 'PINK', 'WHITE', 'BLUE', 'VIOLET'];
D.MODULE_KINDS = [['STRING', 'Rings at its pitch, like a string'], ['HOWL', 'Whistles at its pitch, like a microphone too close'], ['ECHO', 'Comes back later'], ['FOLD', 'Bends the wave over on itself'],
  ['SHIFT', 'Moves every frequency by the same amount'], ['RING', 'Multiplies by a tone'], ['BREATH', 'Louder in, quieter out']];

// ---------------------------------------------------------------- the LFOs
// a shape (M.LFO_SHAPES; CUBE reads a wave set where x, y, z stand), a free rate (0 is 50 s a cycle, 10.58 an octave, down to
// D.SLOWEST), a division of the bar or a wheel and ratio, depth, phase in degrees. Each voice hears an LFO `spread` degrees after the one before
D.SLOWEST = -48; D.FASTEST = 127; D.RANDOM = [6, 7, 12]; // (SAMPLE & HOLD, SMOOTH RANDOM, GLIDE S&H)
D.rateAt = secs => clamp(-Math.log2(0.02 * secs) * 127 / 12, D.SLOWEST, D.FASTEST); D.rateOf = secs => Math.round(D.rateAt(secs) * 10) / 10;
D.lfoSecs = (l, bpm = 120, s) => {
  if (l.wheel) {
    if (!s) return null;
    const tick = s.pulse.div ? M()._internal.LFO_DIV_BEATS[s.pulse.div] * 60 / bpm : 60 / D.ticks(s.pulse.rate);
    return tick * s.voices[l.wheel - 1].holes * l.under / l.over;
  }
  return l.div ? M()._internal.LFO_DIV_BEATS[l.div] * 60 / bpm : 1 / (0.02 * Math.pow(2, l.rate / 127 * 12));
};
D.lfoTime = (l, bpm) => { if (l.wheel) return msg('drone-lab-wheel', { index: l.wheel }) + ' × ' + l.over + '/' + l.under; if (l.div) return M().LFO_DIVS[l.div]; const t = D.lfoSecs(l, bpm); return t >= 90 ? (t / 60).toFixed(1) + ' min' : t >= 10 ? Math.round(t) + ' s' : t > 1 ? t.toFixed(1) + ' s' : (1 / t).toFixed(1 / t < 10 ? 1 : 0) + ' Hz'; };
const START = [[0, 30], [1, 45], [7, 20], [0, 60], [7, 8], [0, 4], [1, 12], [6, 3], [9, 24], [2, 16], [0, 0.2], [7, 2]];
// A wheel turns once per circuit of its holes. The grip visits each distinct ratio once, slowest first.
D.GEAR = 8;
D.gears = [];
for (let over = 1; over <= D.GEAR; ++over) for (let under = 1; under <= D.GEAR; ++under)
  if (!D.gears.some(g => g.over * under === g.under * over)) D.gears.push({ over, under });
D.gears.sort((a, b) => a.over * b.under - b.over * a.under);
D.lfo = o => {
  const l = { shape: 0, rate: 20, div: 0, depth: 100, phase: 0, table: 'ANALOG CUBE', x: 0, y: 0, z: 0, wheel: 0, over: 1, under: 1 };
  for (const k of Object.keys(LFO)) if (Number.isFinite(o?.[k])) l[k] = clamp(o[k], LFO[k][1], LFO[k][2]);
  const whole = (k, lo, hi) => Number.isFinite(o?.[k]) ? clamp(Math.round(o[k]), lo, hi) : lo;
  l.shape = whole('shape', 0, M().LFO_SHAPES.length - 1);
  if (typeof o?.table === 'string') l.table = o.table;
  l.wheel = whole('wheel', 0, D.VOICES);
  l.div = l.wheel ? 0 : whole('div', 0, M().LFO_DIVS.length - 1);
  l.over = whole('over', 1, D.GEAR);
  l.under = whole('under', 1, D.GEAR);
  return l;
};
D.tooth = (beat, swing) => {
  const whole = Math.floor(beat);
  return whole % 2 && beat - whole < swing / 200 ? whole - 1 : whole;
};
D.tied = (s, k) => s.lfos.flatMap((l, i) => l.wheel === k + 1 ? [i + 1] : []);
// a voice's way round your head, when `orbit` is on (its pan is not heard then): an ellipse with the head at a focus. size 0..100
// (its long half, 0.5 to 6 m), stretch 0..95 (its eccentricity), turn (where its far end lies, 0 ahead, 90 to the right), tilt,
// period 0..100 (a turn in half a second to five minutes), start (degrees from the near end), back (the other way round)
const ORBIT = [[42, 45, 25, 58, 150, 0], [55, 60, 130, 66, 60, 1], [30, 30, 220, 74, 250, 0], [66, 70, 310, 52, 200, 1]].map(([size, stretch, turn, period, start, back]) => ({ orbit: 0, size, stretch, turn, tilt: 0, period, start, back }));
D.metres = v => 0.5 * Math.pow(12, v / 100); D.sizeOf = m => clamp(100 * Math.log(m / 0.5) / Math.log(12), 0, 100);
D.turnSecs = v => 0.5 * Math.pow(600, v / 100); D.periodOf = secs => clamp(100 * Math.log(secs / 0.5) / Math.log(600), 0, 100);
D.sweep = (m, e) => { m = (m - Math.floor(m + 0.5)) * 2 * Math.PI; let E = e > 0.8 ? (m < 0 ? -Math.PI : Math.PI) : m; for (let i = 0; i < 7; ++i) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E)); return E; };
/** where a voice is, in metres [right, ahead, up], at E round its ellipse (0 the near end) */
D.orbitAt = (v, E) => { const a = D.metres(v.size), e = v.stretch / 100, t = v.turn * Math.PI / 180, i = v.tilt * Math.PI / 180, p = a * (e - Math.cos(E)), q = a * Math.sqrt(1 - e * e) * Math.sin(E), f = q * Math.cos(i); return [p * Math.sin(t) - f * Math.cos(t), p * Math.cos(t) + f * Math.sin(t), q * Math.sin(i)]; };
D.orbits = o => { const d = { for: o && o.for === 'SPEAKERS' ? 'SPEAKERS' : 'PHONES', speed: 50, doppler: 100 }; if (o && Number.isFinite(o.speed)) d.speed = clamp(o.speed, 0, 100); if (o && Number.isFinite(o.doppler)) d.doppler = clamp(o.doppler, 0, 300); return d; };
// a voice's pulse (the state's `pulse` is the clock: rate 0..100 for 5 to 300 ticks a minute, or div; soft; swing): each tick moves
// its wheel on by one of its `holes`, 1 to 16. A peg there, 0..100, opens it; it falls shut again, `shut` how far, `fall` how slowly
D.HOLES = 16; const PEGS = o => Array.from({ length: D.HOLES }, (_, i) => clamp(Number.isFinite(o && o[i]) ? o[i] : o || i ? 0 : 100, 0, 100));
D.ticks = v => 5 * Math.pow(60, v / 100); D.rateFor = n => clamp(100 * Math.log(n / 5) / Math.log(60), 0, 100);
D.pulse = o => { const d = { rate: 60, div: 0, soft: 12, swing: 0, follower: 0, bar: 0 }; for (const k in d) if (o && Number.isFinite(o[k])) d[k] = clamp(o[k], k === 'bar' ? -100 : 0, k === 'div' ? M().LFO_DIVS.length - 1 : 100); d.div = Math.round(d.div); return d; };
D.voice = (o, i = 0) => { const v = voice(o, i);
  v.shut = Number.isFinite(v.shut) ? clamp(v.shut, 0, 100) : 0;
  v.fall = Number.isFinite(v.fall) ? clamp(v.fall, 0, 100) : 45;
  v.pegs = PEGS(v.pegs); v.holes = Number.isFinite(v.holes) ? clamp(Math.round(v.holes), 1, D.HOLES) : 8; return v; };
/** a peg put in, taken out, or set to a height. The first lowers the damper; without any the voice sounds on */
D.peg = (v, i, high) => { if (v.shut < 1) { v.pegs = v.pegs.map(() => 0); v.shut = 100; } v.pegs[i] = high == null ? (v.pegs[i] > 0 ? 0 : 100) : clamp(Math.round(high), 0, 100); if (!v.pegs.slice(0, v.holes).some(q => q > 0)) v.shut = 0; };
const voice = (o, i = 0) => Object.assign({}, ORBIT[i], { still: 0, shut: 0, fall: 45, holes: 8, pegs: null, mute: 0, solo: 0, ratio: 4, fine: 0, level: 80, pan: 0, noise: 0, color: 1, cube: 'ANALOG CUBE', x: 40, y: 40, z: 20 }, o);
D.module = (o, i = 0) => Object.assign({ kind: D.MODULE_KINDS[i % 7][0], tune: 0, tone: 60, level: 50 }, o);
/** an effect's own sounds, those its lab has: [{ name, label, p: every knob, mix }] */
D.sounds = type => {
  const x = M().insert({ type }), sheet = root.S88D?.effectSheet(x, M().song), lab = M().LABS?.[type]; if (!sheet || !lab) return [];
  const t = M().INSERT_TYPES.find(q => q.name === type), named = n => 'labs-sound-' + n.toLowerCase().replaceAll(' ', '-');
  return sheet.presets.map((q, i) => ({ name: q.name, label: root.S88L10n ? root.S88L10n.t(named(q.name)) : q.name, mix: lab.mixes[i], p: t.params.map((k, j) => q.values[j] ?? k.def) }));
};
/** the sound an effect is set to, or null. Its mix is the drone's own */
D.soundOf = x => D.sounds(x.type).find(q => q.p.every((v, i) => Math.abs(v - x.p[i]) < 0.001)) || null;
/** how many of its knobs the drone shows and can move: a lab's first four, which are its main ones, or seven */
D.knobs = type => Math.min(M().LABS?.[type] ? 4 : 7, (M().INSERT_TYPES.find(q => q.name === type) || { params: [] }).params.length);
/** knobs: a list of all of them, or only those that are not as they come, by number */
D.insert = (type, id, o) => {
  const t = M().INSERT_TYPES.find(x => x.name === type) || M().INSERT_TYPES[0];
  const x = Object.assign({ id, type, gear: 1, mode: 0, on: 1, mix: t.mix ?? 100 }, clone(o || {}));
  x.p = Object.assign(t.params.map(q => q.def), x.p);
  return x;
};
D.EFFECTS = () => M().INSERT_TYPES.filter(t => !t.idle).map(t => t.name).filter(n => !['OFF', 'USER', 'PITCHLAB', 'LAUGH TRACK'].includes(n));

// ---------------------------------------------------------------- the tuning
D.tuning = s => T.get(s.tuning);
D.ratio = (s, v) => { const p = D.tuning(s).pitches; return p[clamp(Math.round(v.ratio), 0, p.length - 1)]; };
/** another tuning, each voice on the pitch there nearest its own */
D.retune = (s, id) => { const was = s.voices.map(v => D.ratio(s, v)[1]); s.tuning = T.get(id).id; s.voices.forEach((v, k) => { v.ratio = T.nearest(D.tuning(s), was[k]); }); };
/** a tuning's example: its four pitches, a voice each */
D.example = (s, i) => { const x = D.tuning(s).tries[i]; if (x) s.voices.forEach((v, k) => { v.ratio = T.nearest(D.tuning(s), x.ratios[k]); v.fine = 0; }); };
D.root = s => (s.oct + 1) * 12 + s.root;
D.pitch = (s, v) => { const at = D.root(s) + 12 * Math.log2(D.ratio(s, v)[1]) + v.fine / 100; return { note: at, hz: 440 * Math.pow(2, (at - 69) / 12) }; };
D.heard = (s, v) => (s.voices.some(x => x.solo) ? !!v.solo : !v.mute);

// ---------------------------------------------------------------- the controls an LFO can move, by id
const pct = v => Math.round(v) + '%', st = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(+v.toFixed(2)) + 'st';
// What a typed text means: read(text, shown) is the control's value, or null. A number alone is in the unit the readout is in,
// or, where the control cannot go there, in the first of its others that it can (3 at a delay that shows ms is 3 seconds)
const parse = text => { const m = /^([+-]?(?:\d+\.?\d*|\.\d+))\s*(.*)$/.exec(String(text).trim().replace(/−/g, '-').replace(/^[×x]\s*/i, '').replace(',', '.')); return m && { n: +m[1], unit: m[2].trim() }; };
const plain = by => text => { const p = parse(text); return p ? p.n * (by || 1) : null; };
const TIME = [[/^s(ec\w*)?$/i, x => x], [/^ms$/i, x => x / 1000], [/^m(in\w*)?$/i, x => 60 * x], [/^h(rs?|ours?)?$/i, x => 3600 * x], [/^hz$/i, x => 1 / x]];
const LENGTH = [[/^m(et\w*)?$/i, x => x], [/^cm$/i, x => x / 100], [/^(ft|feet|')$/i, x => 0.3048 * x]];
const measured = (units, lo, hi, at) => (text, shown) => {
  const clock = units === TIME && /^(\d+):(\d+(?:\.\d+)?)$/.exec(String(text).trim()); if (clock) return at(clamp(+clock[1] * 60 + +clock[2], lo, hi));
  const p = parse(text), unit = u => units.find(x => x[0].test(u)); if (!p) return null; if (p.unit) { const u = unit(p.unit); return u ? at(clamp(u[1](p.n), lo, hi)) : null; }
  const now = unit((parse(shown) || { unit: '' }).unit) || units[0], fits = [now, ...units].find(u => { const x = u[1](p.n); return x >= lo * 0.98 && x <= hi * 1.02; }); return at(clamp((fits || now)[1](p.n), lo, hi));
};
const oneOf = list => text => { const t = String(text).trim().toLowerCase(), i = t ? [x => x === t, x => x.startsWith(t), x => x.includes(t)].reduce((at, f) => (at < 0 ? list.findIndex(x => f(String(x).toLowerCase())) : at), -1) : -1, p = parse(text); return i >= 0 ? i : p && !p.unit ? clamp(Math.round(p.n), 0, list.length - 1) : null; };
D.reads = { plain: plain(), list: oneOf, time: (lo, hi, at) => measured(TIME, lo, hi, at) };
/** a ratio as it is written: 3/2, 3:2, 1.5, or 702 ct */
D.ratioOf = text => { const t = String(text).trim().replace(/−/g, '-'), q = /^(\d+(?:\.\d+)?)\s*[/:]\s*(\d+(?:\.\d+)?)$/.exec(t), p = parse(t); if (q) return +q[1] > 0 && +q[2] > 0 ? q[1] / q[2] : null; return !p ? null : /^(ct|c|cents?|¢)$/i.test(p.unit) ? Math.pow(2, p.n / 1200) : !p.unit && p.n > 0 ? p.n : null; };
const pitched = p => text => { const same = x => String(x).toLowerCase().replace(/−/g, '-').replace(/\s/g, ''), i = p.findIndex(x => same(x[0]) === same(text)), r = i < 0 ? D.ratioOf(text) : null; return i >= 0 ? i : r ? T.nearest({ pitches: p }, r) : null; };
const turned = text => { const t = String(text).trim(), side = /^([LRC])|([LR])$/i.exec(t), p = parse(t.replace(/^[LRC]|[LR]$/gi, '')); return side && /c/i.test(side[0]) ? 0 : !p ? null : side && /l/i.test(side[0]) ? -Math.abs(p.n) : p.n; };
const semis = text => { const r = /[/:]|ct|cent/i.test(text) ? D.ratioOf(text) : null; return r ? 12 * Math.log2(r) : plain()(text); };
const VOICE = { ratio: ['RATIO', 0, null, 1], fine: ['FINE', -50, 50, 0.5, v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(+v.toFixed(2)) + 'ct', 0, null, 0.01], level: ['LEVEL', 0, 100, 1, pct, 80], pan: ['PAN', -100, 100, 1, v => (v ? (v < 0 ? 'L' : 'R') + Math.abs(Math.round(v)) : 'C'), 0, turned], noise: ['NOISE', 0, 100, 1, pct, 0],
  color: ['COLOUR', 0, 4, 0.05, v => D.COLORS[Math.round(v)], 1, oneOf(D.COLORS)], x: ['CUBE X', 0, 127, 1, v => pct(v / 1.27), 40, plain(1.27)], y: ['CUBE Y', 0, 127, 1, v => pct(v / 1.27), 40, plain(1.27)], z: ['CUBE Z', 0, 127, 1, v => pct(v / 1.27), 20, plain(1.27)],
  size: ['ORBIT SIZE', 0, 100, 1, v => D.metres(v).toFixed(1) + ' m', 42, measured(LENGTH, 0.5, 6, D.sizeOf)], stretch: ['ORBIT STRETCH', 0, 95, 1, pct, 45], turn: ['ORBIT FAR END', 0, 360, 5, v => Math.round(v) + '°', 0], tilt: ['ORBIT TILT', -90, 90, 5, v => Math.round(v) + '°', 0],
  period: ['ORBIT TIME', 0, 100, 1, v => { const t = D.turnSecs(v); return t < 10 ? t.toFixed(1) + ' s' : t < 100 ? Math.round(t) + ' s' : (t / 60).toFixed(1) + ' min'; }, 58, measured(TIME, 0.5, 300, D.periodOf)], start: ['ORBIT START', 0, 360, 5, v => Math.round(v) + '°', 0],
  shut: ['DAMPER', 0, 100, 1, pct, 0], fall: ['FALL', 0, 100, 1, v => { const t = 0.02 * Math.pow(300, v / 100); return t < 1 ? Math.round(t * 1000) + ' ms' : t.toFixed(1) + ' s'; }, 45, measured(TIME, 0.02, 6, t => 100 * Math.log(t / 0.02) / Math.log(300))], holes: ['HOLES', 1, 16, 1, v => String(Math.round(v)), 8] };
const PULSE = { rate: ['TEMPO', 0, 100, 0.5, v => (D.ticks(v) < 20 ? D.ticks(v).toFixed(1) : Math.round(D.ticks(v))) + ' /min', 60, text => { const p = parse(text); return p && p.n > 0 ? D.rateFor(/^s/i.test(p.unit) ? 60 / p.n : p.n) : null; }], soft: ['SOFT', 0, 100, 1, pct, 12], swing: ['SWING', 0, 100, 1, pct, 0],
  follower: [msg('drone-lab-damper-weight'), 0, 100, 1, pct, 0],
  bar: [msg('drone-lab-damper-bar'), -100, 100, 1, v => (v > 0 ? '+' : '') + pct(v), 0] };
const ORBITS = { speed: ['SPEED', 0, 100, 1, v => { const x = Math.pow(2, (v - 50) / 12.5); return '×' + (x < 1 ? x.toFixed(2) : x.toFixed(1)); }, 50, text => { const p = parse(text); return p && p.n > 0 ? 50 + 12.5 * Math.log2(p.n) : null; }], doppler: ['DOPPLER', 0, 300, 5, pct, 100] };
const MODULE = { tune: ['TUNE', -36, 36, 1, st, 0, semis], tone: ['TONE', 0, 100, 1, pct, 60], level: ['LEVEL', 0, 100, 1, pct, 50] };
const LFO = { rate: ['RATE', D.SLOWEST, D.FASTEST, 1, v => D.lfoTime({ rate: v }), 20, measured(TIME, 1 / (0.02 * Math.pow(2, 12)), 1 / (0.02 * Math.pow(2, D.SLOWEST / 127 * 12)), D.rateAt)], depth: ['DEPTH', 0, 100, 1, pct, 100], phase: ['PHASE', 0, 360, 5, v => Math.round(v) + '°', 0], x: ['CUBE X', 0, 127, 1, v => pct(v / 1.27), 0, plain(1.27)], y: ['CUBE Y', 0, 127, 1, v => pct(v / 1.27), 0, plain(1.27)], z: ['CUBE Z', 0, 127, 1, v => pct(v / 1.27), 0, plain(1.27)] };
const ALL = { drive: ['DRIVE', 0, 100, 1, pct, 0], space: ['SPACE', 0, 100, 1, pct, 50], level: ['LEVEL', 0, 100, 1, pct, 80], feed: ['FEEDBACK', 0, 100, 1, pct, 80] };
const DELAY = { time: ['TIME', 0, 100, 0.5, v => D.delayTime(v), 62, measured(TIME, 0.02, 6, secs => 100 * Math.log(secs / 0.02) / Math.log(300))], feedback: ['FEEDBACK', 0, 100, 1, pct, 45], tone: ['TONE', 0, 100, 1, pct, 55], mix: ['MIX', 0, 100, 1, pct, 0] };
const make = (o, key, id, who, [name, lo, hi, step, show, def, read, fine]) => ({ id, name: (who ? who + ' ' : '') + name, label: name, lo, hi, step, show: show || String, def, read: read || plain(), fine: fine || 0, get: () => o[key], set: v => { o[key] = clamp(v, lo, hi); } });
const lineOf = (s, a, b) => (s.ties || []).find(x => x.from === a && x.to === b), wireOf = (s, a, b) => (s.wires || []).find(x => x.from === a && x.to === b);
D.span = t => (t < 0.05 ? 'At once' : t < 10 ? +t.toFixed(1) + ' s' : t < 90 ? Math.round(t) + ' s' : t < 5400 ? (t / 60).toFixed(1) + ' min' : (t / 3600).toFixed(1) + ' h');
D.label = id => { const m = /^([vfip])(\d+)$/.exec(id); return m ? ({ v: 'VOICE ', f: 'FEEDBACK ', i: 'INSERT ', p: 'PLACE ' })[m[1]] + m[2] : ({ fb: 'FEEDBACK', bank: 'FILTER BANK', out: 'OUT' })[id] || id; };
/** a control: { id, name, lo, hi, step, fine (its step under Shift, 0 for none), def, show(v), read(text, shown), get(), set(v) }, or null. LFO control ids: v1.x, f3.tune, lfo2.rate, bank.4,
 * i5.p2, i5.mix, drive, v1>f3 (a feedback line's amount), v1:i2 (an insert line's) */
D.control = (s, id) => {
  if (id === 'weight') return make(s, 'weight', id, '', ['WEIGHT', 0, D.HEAVIEST, 1, D.span, 0, measured(TIME, 0, D.HEAVIEST, t => t)]);
  if (id === 'travel.time') return make(s, 'secs', id, '', ['TRAVEL TIME', 1, D.LONGEST, 1, D.span, 60, measured(TIME, 1, D.LONGEST, t => t)]);
  if (id === 'travel.to' || id === 'travel.store') { const go = id === 'travel.to'; return { id, name: go ? 'TRAVEL TO' : 'STORE AS', label: go ? msg('drone-travel-to') : msg('drone-travel-store'), lo: 0, hi: 4, step: 1, fine: 0, def: 0, show: v => D.STOPS[Math.round(v) - 1] || 'NONE', read: oneOf(['NONE', ...D.STOPS]), get: () => (go && s.travel ? D.STOPS.indexOf(s.travel.to) + 1 : 0), set: v => { const k = D.STOPS[Math.round(v) - 1]; if (!k) return; if (go) { if (!s.travel || s.travel.to !== k) D.go(s, k); } else D.store(s, k); } }; }
  if (ALL[id]) return make(s, id, id, '', ALL[id]);
  const line = /^(\w+)([>:])(\w+)$/.exec(id);
  if (line) { const x = (line[2] === '>' ? lineOf : wireOf)(s, line[1], line[3]); return x ? make(x, 'amt', id, '', [D.label(line[1]) + ' TO ' + D.label(line[3]), 0, 100, 1, pct, 60]) : null; }
  const m = /^([a-z]+)(\d*)\.(\w+)$/.exec(id); if (!m) return null; const n = +m[2] - 1, key = m[3];
  if (m[1] === 'delay') return !m[2] && DELAY[key] ? make(s.delay, key, id, 'DELAY', DELAY[key]) : null;
  if (m[1] === 'orbit') return !m[2] && ORBITS[key] ? make(s.orbit, key, id, 'ORBIT', ORBITS[key]) : null;
  if (m[1] === 'pulse') return !m[2] && PULSE[key] ? make(s.pulse, key, id, 'PULSE', PULSE[key]) : null;
  const peg = m[1] === 'v' && s.voices[n] && /^peg(\d+)$/.exec(key); if (peg) return +peg[1] >= 1 && +peg[1] <= D.HOLES ? make(s.voices[n].pegs, +peg[1] - 1, id, 'VOICE ' + (n + 1), ['PEG ' + peg[1], 0, 100, 1, pct, 0]) : null;
  if (m[1] === 'bank') { const b = +key - 1; return b >= 0 && b < D.BANDS.length ? make(s.bank, b, id, '', [D.bandName(b, 1), 0, 100, 1, pct, 50]) : null; }
  if (m[1] === 'v' && s.voices[n] && VOICE[key]) { const d = VOICE[key].slice(), v = s.voices[n]; if (key === 'ratio') { const p = D.tuning(s).pitches; d[2] = p.length - 1; d[4] = i => p[clamp(Math.round(i), 0, p.length - 1)][0]; d[5] = D.tuning(s).home; d[6] = pitched(p); } return make(v, key, id, 'VOICE ' + (n + 1), d); }
  if (m[1] === 'f' && s.modules[n] && MODULE[key]) return make(s.modules[n], key, id, 'FEEDBACK ' + (n + 1), MODULE[key]);
  if (m[1] === 'lfo' && s.lfos[n] && LFO[key]) return make(s.lfos[n], key, id, 'LFO ' + (n + 1), LFO[key]);
  const x = m[1] === 'i' && s.inserts.find(q => q.id === n + 1), t = x && M().INSERT_TYPES.find(q => q.name === x.type); if (!t) return null;
  if (key === 'mix') return make(x, 'mix', id, x.type, ['MIX', 0, 100, 1, pct, t.mix ?? 100]);
  const q = /^p[1-7]$/.test(key) && t.params[+key[1] - 1]; if (!q) return null;
  return Object.assign(make(x.p, +key[1] - 1, id, x.type, [q.label, q.min, q.max, 1, q.list ? v => q.list[clamp(Math.round(v), 0, q.list.length - 1)] : v => String(Math.round(v)), q.def, q.list ? oneOf(q.list) : null]), { list: q.list || null });
};

// ---------------------------------------------------------------- the patch: one line of each kind between two ends
const upsert = (list, same, make) => { let x = list.find(same); if (!x) list.push(x = make()); return x; };
const less = (s, key, keep) => { s[key] = s[key].filter(keep); };
// Keep rate routes while another clock is in use, so they can be removed or resumed.
D.ratePaused = (s, to) => {
  if (to === 'pulse.rate') return !!s.pulse.div;
  const m = /^lfo(\d+)\.rate$/.exec(to), l = m && s.lfos[+m[1] - 1];
  return !!(l && (l.div || l.wheel));
};
D.route = (s, lfo, to) => s.routes.find(r => r.lfo === lfo && r.to === to) || null;
D.routes = (s, to) => s.routes.filter(r => r.to === to);
/** LFO n (1..12) onto a control. Null when it cannot go there */
D.connect = (s, lfo, to, amt) => {
  if (!Number.isInteger(lfo) || lfo < 1 || lfo > D.LFOS || typeof to !== 'string' || (amt != null && !Number.isFinite(amt))) return null;
  const w = /^(\w+):(\w+)$/.exec(to); if (w && !D.control(s, to)) { const own = D.wires(s).find(x => x.own && x.from === w[1] && x.to === w[2]); if (own) D.wire(s, w[1], w[2], own.amt); else if (w[2] === 'out') D.mix(s, w[1], 0); }
  if (!D.control(s, to) || to === 'weight' || /\.holes$/.test(to) || to.startsWith('travel.') || to.startsWith('lfo' + lfo + '.') || (s.routes.length >= 256 && !D.route(s, lfo, to))) return null; const r = upsert(s.routes, q => q.lfo === lfo && q.to === to, () => ({ lfo, to, amt: 30 })); if (amt != null) r.amt = clamp(amt, -100, 100); return r; };
D.unroute = (s, lfo, to) => less(s, 'routes', r => r.lfo !== lfo || r.to !== to);
D.NODES = ['v1', 'v2', 'v3', 'v4', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'];
D.tie = (s, from, to, amt) => { if (!D.NODES.includes(from) || !D.NODES.includes(to)) return null; const x = upsert(s.ties, q => q.from === from && q.to === to, () => ({ from, to, amt: 50 })); if (amt != null) x.amt = clamp(amt, 0, 100); return x; };
D.untie = (s, from, to) => { less(s, 'ties', x => x.from !== from || x.to !== to); less(s, 'routes', r => r.to !== from + '>' + to); };
const part = (s, id) => id === 'bank' || D.PLACES.includes(id) || s.inserts.some(x => 'i' + x.id === id);
D.sources = s => ['v1', 'v2', 'v3', 'v4', 'fb', ...s.inserts.map(x => 'i' + x.id), ...D.PLACES, 'bank'];
D.tray = id => (id > D.TRAY ? 2 : 1); D.PLACES = ['p1', 'p2', 'p3', 'p4'];
/** where a source goes when no line of its own says: a voice and its own inserts to its place, the places and the feedback to the bank; the rest OUT */
D.onward = (s, id) => (id[0] === 'v' ? 'p' + id[1] : id[0] === 'i' ? (D.tray(+id.slice(1)) === 2 ? 'out' : 'p' + (s.inserts.find(x => 'i' + x.id === id) || { gear: 1 }).gear) : id === 'bank' ? 'out' : 'bank');
/** before the room: a voice and its own inserts. After it: all that is shared. A line goes on from one to the other only through a place */
const before = id => id[0] === 'v' || (id[0] === 'i' && D.tray(+id.slice(1)) === 1);
D.joins = (from, to) => from !== to && (before(from) ? before(to) || to[0] === 'p' : !before(to) && to[0] !== 'p');
D.wire = (s, from, to, amt) => { if (!D.joins(from, to) || !D.sources(s).includes(from) || !(to === 'out' || part(s, to))) return null; const x = upsert(s.wires, q => q.from === from && q.to === to, () => ({ from, to, amt: 100 })); if (amt != null) x.amt = clamp(amt, 0, 100); return x; };
/** a source's amount straight to OUT, the lines it had left as they are */
D.mix = (s, from, amt) => { if (!s.wires.some(w => w.from === from) && D.onward(s, from) !== 'out') D.wire(s, from, D.onward(s, from), 100); return D.wire(s, from, 'out', amt); };
D.unwire = (s, from, to) => { less(s, 'wires', x => x.from !== from || x.to !== to); less(s, 'routes', r => r.to !== from + ':' + to); };
/** every line as it is heard: the drawn ones, and those nobody drew ({ own: true }) */
D.wires = s => s.wires.concat(D.sources(s).filter(a => !s.wires.some(w => w.from === a)).map(from => ({ from, to: D.onward(s, from), amt: 100, own: true })));
/** an effect into a tray, 1 or 2: null when the tray is full */
D.addInsert = (s, type, tray = 1, o) => { let id = tray === 2 ? D.TRAY + 1 : 1; const end = id + D.TRAY; while (id < end && s.inserts.some(x => x.id === id)) ++id; if (id >= end) return null; const x = D.insert(type, id, o); s.inserts.push(x); s.inserts.sort((a, b) => a.id - b.id); return x; };
/** a voice's own inserts, as its sound comes to them; then any of its that nothing feeds */
D.branch = (s, k) => { const mine = s.inserts.filter(x => D.tray(x.id) === 1 && x.gear === k + 1), wires = D.wires(s), out = []; let at = 'v' + (k + 1); for (;;) { const n = mine.find(x => !out.includes(x) && wires.some(w => w.from === at && w.to === 'i' + x.id)); if (!n) break; out.push(n); at = 'i' + n.id; } return { on: out, off: mine.filter(x => !out.includes(x)), end: at }; };
/** an effect put at the end of voice k's own (0..3), before its place */
D.fit = (s, x, k) => { x.gear = k + 1; const me = 'i' + x.id, { end } = D.branch(s, k); if (end === me) return; const old = D.wires(s).filter(w => w.from === end && w.to !== me).map(w => [w.to, w.amt]); for (const [to, amt] of old) { D.unwire(s, end, to); D.wire(s, me, to, amt); } D.wire(s, end, me, 100); };
/** an effect put in the way of the sound: a voice's own at the end of its tube, one of the second tray after the others there */
D.through = (s, x) => { if (D.tray(x.id) === 1) { D.fit(s, x, x.gear - 1); return; } const me = 'i' + x.id, to = 'out', old = D.wires(s).filter(w => w.to === to && w.from !== me && (w.from === 'bank' || w.from[0] === 'i')).map(w => [w.from, w.amt]); for (const [from, amt] of old) { D.unwire(s, from, to); D.wire(s, from, me, amt); } if (old.length) D.wire(s, me, to, 100); };
/** and taken out again: what came to it goes on to where it went */
/** taken from where it is to a voice's own (k 0..3), or to the shared ones (k null), with its settings and what moves them. False: that tray is full */
D.carry = (s, id, k) => { const x = s.inserts.find(q => q.id === id), tray = k == null ? 2 : 1; if (!x || (D.tray(id) !== tray && s.inserts.filter(q => D.tray(q.id) === tray).length >= D.TRAY)) return false;
  const moves = s.routes.filter(r => r.to.startsWith('i' + id + '.')).map(r => ({ ...r })), { id: _, type, ...rest } = clone(x); D.without(s, id); const y = D.addInsert(s, type, tray, { ...rest, gear: (k || 0) + 1 }); for (const r of moves) D.connect(s, r.lfo, 'i' + y.id + r.to.slice(r.to.indexOf('.')), r.amt); D.through(s, y); return y; };
D.without = (s, id) => { const me = 'i' + id, all = D.wires(s), into = all.filter(w => w.to === me && w.from !== me), out = all.filter(w => w.from === me && w.to !== me); D.removeInsert(s, id); for (const a of into) for (const b of out) D.wire(s, a.from, b.to, Math.round(a.amt * b.amt / 100)); };
D.removeInsert = (s, id) => { const me = 'i' + id; less(s, 'inserts', x => x.id !== id); less(s, 'wires', w => w.from !== me && w.to !== me); less(s, 'routes', r => !r.to.startsWith(me + '.') && !new RegExp('(^|:)' + me + '(:|$)').test(r.to)); };

// ---------------------------------------------------------------- the state, whole and in range, from any part of one
D.state = o => {
  const s = plainState(o), t = o && o.travel; s.weight = clamp(+(o && o.weight) || 0, 0, D.HEAVIEST); s.secs = clamp(+(o && o.secs) || 60, 1, D.LONGEST); s.stops = {};
  for (const k of D.STOPS) if (o && o.stops && o.stops[k]) s.stops[k] = plainState(o.stops[k]);
  s.travel = t && t.from ? { to: D.STOPS.includes(t.to) ? t.to : '', n: Math.max(1, Math.round(t.n) || 1), secs: clamp(+t.secs || 60, 0.05, D.LONGEST), at: clamp(+t.at || 0, 0, 1), hold: t.hold ? 1 : 0, from: plainState(t.from) } : null;
  return s;
};
const plainState = o => {
  o = o || {};
  const s = { preset: o.preset || '', root: 2, oct: 2, tuning: 'just', glide: 30, drive: 0, space: 50, level: 80, feed: 80, spread: 0, delay: D.delay(o.delay), orbit: D.orbits(o.orbit), pulse: D.pulse(o.pulse), arrange: [0, 1, 2, 3].map(i => (o.arrange && Number.isFinite(o.arrange[i]) ? o.arrange[i] : [0, -28, 24, -40][i])) };
  for (const k of ['root', 'oct', 'glide', 'drive', 'space', 'level', 'feed', 'spread']) if (Number.isFinite(o[k])) s[k] = o[k];
  s.root = clamp(Math.round(s.root), 0, 11); s.oct = clamp(Math.round(s.oct), 0, 5); s.tuning = T.get(o.tuning).id;
  s.bank = Array.from(D.BANDS, (_, i) => clamp((o.bank || [])[i] ?? 50, 0, 100));
  s.voices = [0, 1, 2, 3].map(i => D.voice((o.voices || [])[i], i)); s.modules = Array.from({ length: 8 }, (_, i) => D.module((o.modules || [])[i], i));
  s.lfos = Array.from({ length: 12 }, (_, i) => D.lfo(Object.assign({ shape: START[i][0], rate: D.rateOf(START[i][1]) }, (o.lfos || [])[i])));
  s.inserts = []; for (const x of o.inserts || []) if (x.id >= 1 && x.id <= 16 && !s.inserts.some(q => q.id === x.id) && M().INSERT_TYPES.some(t => t.name === x.type && t.name !== 'OFF')) s.inserts.push(D.insert(x.type, x.id, x));
  s.ties = []; s.wires = []; s.routes = [];
  for (const x of o.ties || []) D.tie(s, x.from, x.to, x.amt); for (const x of o.wires || []) D.wire(s, x.from, x.to, x.amt); for (const x of o.routes || []) D.connect(s, x.lfo, x.to, x.amt);
  return s;
};
// the delay on the way out: time 0..100 (20 ms to 6 s) or a division of the bar, feedback, tone, mix
D.DELAY_DIVS = 15; // (the longest it is offered: two bars)
D.delay = o => { const d = { time: 62, div: 0, feedback: 45, tone: 55, mix: 0 }; for (const k in d) if (o && Number.isFinite(o[k])) d[k] = clamp(o[k], 0, k === 'div' ? D.DELAY_DIVS : 100); d.div = Math.round(d.div); return d; };
D.delayTime = v => { const t = 0.02 * Math.pow(300, v / 100); return t < 1 ? Math.round(t * 1000) + ' ms' : t.toFixed(1) + ' s'; };
D.delayAt = secs => clamp(Math.round(1000 * Math.log(secs / 0.02) / Math.log(300)) / 10, 0, 100);
// ---------------------------------------------------------------- how it changes (src/stellate88/Drone.cpp does it; docs/DRONE.md)
// weight: the seconds any change takes, 0 at once. stops: up to four states kept, A to D. travel: a move to one of them, which the
// state then is: { to, secs, n (another number is another move), at (how much is done as a note begins), hold, from: a state }
D.STOPS = ['A', 'B', 'C', 'D']; D.HEAVIEST = 3600; D.LONGEST = 14400;
const OWN = ['stops', 'travel', 'weight', 'secs']; // (the instrument's, not a stop's)
D.plain = s => { const o = clone(s); for (const k of OWN) delete o[k]; return o; };
const become = (s, o) => Object.assign(s, clone(D.plain(o)));
/** the state as it is now, kept as A, B, C or D */
D.store = (s, letter, x = 1) => { if (!D.STOPS.includes(letter)) return false; s.stops[letter] = D.here(s, x); return true; };
/** what sounds, X of the way along its move, as a state */
D.here = (s, x = 1) => (s.travel && x < 1 ? D.between(s.travel.from, D.plain(s), x) : D.plain(s));
const move = (s, from, dest, to, secs) => { const n = (s.travel ? s.travel.n : 0) % 1e6 + 1; become(s, dest); s.travel = { to, n, secs: clamp(Math.round(secs * 100) / 100, 0.05, D.LONGEST), at: 0, hold: 0, from: D.plain(from) }; return true; };
/** off to a stop, from wherever it is, X of the way along the move it is on. False: nothing there, or already on its way */
D.go = (s, letter, x = 1) => { if (!s.stops[letter] || (s.travel && s.travel.to === letter && x < 1)) return false; return move(s, D.here(s, x), s.stops[letter], letter, s.secs); };
/** back to where this move began, in the time it took to come */
D.back = (s, x = 1) => { if (!s.travel || x <= 0) return false; const was = s.travel.from, to = D.STOPS.find(k => s.stops[k] && JSON.stringify(s.stops[k]) === JSON.stringify(D.plain(was))) || ''; return move(s, D.here(s, x), was, to, Math.max(1, s.travel.secs * x)); };
/** the move over, and the sound kept as it is here */
D.stay = (s, x = 1) => { if (!s.travel) return false; become(s, D.here(s, x)); s.travel = null; return true; };
/** a state between two, X of the way. What has no middle is the nearer one's */
D.between = (a, b, x) => {
  const e = x * x * (3 - 2 * x), near = e < 0.5 ? a : b, s = clone(near), r = v => Math.round(v * 1000) / 1000, mix = (p, q) => r(p + (q - p) * e), each = (to, p, q, keys) => { for (const k of keys) to[k] = mix(p[k], q[k]); };
  const round = (p, q) => r((((p + ((((q - p) % 360) + 540) % 360 - 180) * e) % 360) + 360) % 360), loud = (p, q) => r(100 * Math.pow(Math.pow(p / 100, 1.5) * (1 - e) + Math.pow(q / 100, 1.5) * e, 2 / 3));
  each(s, a, b, ['drive', 'space', 'level', 'feed', 'spread', 'glide']); s.bank = a.bank.map((v, i) => mix(v, b.bank[i])); each(s.delay, a.delay, b.delay, ['feedback', 'tone', 'mix'].concat(a.delay.div || b.delay.div ? [] : ['time'])); each(s.orbit, a.orbit, b.orbit, ['speed', 'doppler']); each(s.pulse, a.pulse, b.pulse, ['soft', 'swing', 'follower', 'bar'].concat(a.pulse.div || b.pulse.div ? [] : ['rate']));
  const root_ = Math.round(D.root(a) + (D.root(b) - D.root(a)) * e); s.root = root_ % 12; s.oct = Math.floor(root_ / 12) - 1;
  s.voices.forEach((v, k) => { const p = a.voices[k], q = b.voices[k]; if (p.holes === q.holes) v.pegs = p.pegs.map((h, i) => mix(h, q.pegs[i])); each(v, p, q, ['level', 'pan', 'noise', 'color', 'shut', 'fall'].concat(p.cube === q.cube ? ['x', 'y', 'z'] : [])); if (p.orbit === q.orbit && p.back === q.back) { each(v, p, q, ['size', 'stretch', 'tilt', 'period']); v.turn = round(p.turn, q.turn); v.start = round(p.start, q.start); }
    const pitch = (o, w) => Math.log2(D.ratio(o, w)[1]) + w.fine / 1200, at = pitch(a, p) + (pitch(b, q) - pitch(a, p)) * e; v.ratio = T.nearest(D.tuning(s), Math.pow(2, at)); v.fine = clamp(r(1200 * (at - Math.log2(D.ratio(s, v)[1]))), -50, 50); });
  s.modules.forEach((m, k) => each(m, a.modules[k], b.modules[k], a.modules[k].kind === b.modules[k].kind ? ['tune', 'tone', 'level'] : ['level']));
  s.lfos.forEach((l, k) => { const p = a.lfos[k], q = b.lfos[k]; l.depth = mix(p.depth, q.depth); if (p.shape === q.shape && p.div === q.div && p.wheel === q.wheel && (!p.wheel || (p.over * q.under === q.over * p.under)) && p.table === q.table) { each(l, p, q, ['rate', 'x', 'y', 'z']); l.phase = round(p.phase, q.phase); } });
  const lists = x => (M().INSERT_TYPES.find(t => t.name === x.type) || { params: [] }).params; let alike = a.inserts.length === b.inserts.length;
  s.inserts.forEach(i => { const p = a.inserts.find(q => q.id === i.id), q = b.inserts.find(o => o.id === i.id); if (!p || !q || p.type !== q.type || p.mode !== q.mode || p.on !== q.on) { alike = false; return; } i.mix = mix(p.mix, q.mix); lists(i).forEach((d, k) => { if (!d.list) i.p[k] = mix(p.p[k], q.p[k]); }); });
  const union = (p, q, same, amt) => { const out = p.map(l => ({ ...l, amt: amt(l.amt, (q.find(o => same(l, o)) || { amt: 0 }).amt) })); for (const l of q) if (!p.some(o => same(l, o))) out.push({ ...l, amt: amt(0, l.amt) }); return out; }, line = (l, o) => l.from === o.from && l.to === o.to;
  s.ties = union(a.ties, b.ties, line, mix); if (alike) s.wires = union(D.wires(a).map(({ from, to, amt }) => ({ from, to, amt })), D.wires(b).map(({ from, to, amt }) => ({ from, to, amt })), line, loud);
  s.routes = union(a.routes, b.routes, (l, o) => l.lfo === o.lfo && l.to === o.to, mix); return D.plain(D.state(s));
};
/** what the engine's drone unit is given: the state, the tuning's ratios, and which knobs of an insert are lists */
const told = s => Object.assign({}, D.plain(s), { ratios: D.tuning(s).pitches.map(p => +p[1].toFixed(8)), inserts: s.inserts.map(x => ({
  ...x,
  // The seven tray controls retain their own routes. Select the original
  // Modlab path separately, leaving its four settings at the same addresses.
  steps: (M().INSERT_TYPES.find(t => t.name === x.type) || { params: [] }).params.slice(0, 7).reduce((n, q, i) => n | (q.list ? 1 << i : 0), 0) })) });
D.spec = s => JSON.stringify(Object.assign(told(s), { weight: s.weight || 0 }, s.travel ? { travel: { ...s.travel, from: told(s.travel.from) } } : {}));

// ---------------------------------------------------------------- the kinds it starts from (ui/drone-kinds.js)
D.PRESETS = (root.S88DroneKinds || (typeof require === 'function' ? require('./drone-kinds.js') : []));
D.GROUPS = [...new Set(D.PRESETS.map(p => p.group))];
D.preset = id => {
  const s = D.state((D.PRESETS.find(x => x.id === id) || D.PRESETS.find(x => x.id === 'cab55')).state), all = s.inserts;
  // (one after another, as a hand puts them in: with all of them there already, the last would feed the first)
  s.inserts = []; for (const x of all) { s.inserts.push(x); if (!s.wires.some(w => w.to === 'i' + x.id)) D.through(s, x); }
  return s;
};

// ---------------------------------------------------------------- what the pictures work out
// where two voices beat: the lowest pair of partials that nearly meet, and how far apart they are in Hz
D.beats = (f1, f2) => {
  let best = null;
  for (let a = 1; a <= 8; ++a) for (let b = 1; b <= 8; ++b) { const d = Math.abs(a * f1 - b * f2), c = 1200 * Math.abs(Math.log2(a * f1 / (b * f2))); if (c < 45 && (!best || a + b < best.a + best.b)) best = { a, b, hz: d }; }
  return best;
};
// the strongest partials in a spectrum (dB, one value a bin): peaks above the floor, their frequency between the bins
D.partials = (db, binHz, n = 10, floor = -78) => {
  const out = [];
  for (let i = 2; i < db.length - 2; ++i) {
    const y = db[i]; if (y < floor || y < db[i - 1] || y <= db[i + 1] || y < db[i - 2] || y < db[i + 2]) continue;
    const l = db[i - 1], r = db[i + 1], q = l - 2 * y + r, d = q ? clamp((l - r) / (2 * q), -0.5, 0.5) : 0;
    out.push({ hz: (i + d) * binHz, db: y - (l - r) * d / 4 });
  }
  out.sort((a, b) => b.db - a.db);
  const kept = [];
  for (const p of out) { if (p.hz < 18 || kept.some(q => Math.abs(q.hz - p.hz) < 3 * binHz)) continue; kept.push(p); if (kept.length >= n) break; }
  return kept.sort((a, b) => a.hz - b.hz);
};
D.noteName = hz => { const m = 69 + 12 * Math.log2(hz / 440), n = Math.round(m), c = Math.round((m - n) * 100); return { name: D.NOTES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1), cents: c }; };

// ---------------------------------------------------------------- the song that plays it, and KEEP
// one track, silent itself, whose first insert is the unit
D.track = (s, i = 0) => {
  const m = M(), env = { a: 0, d: 100, s: 100, r: 1400 };
  const tr = m.newTrack(i, { name: 'DRONE', mode: 1, patch: m.patch({ name: 'DRONE', filter: 0, cut: 127, res: 0, level: 0, glide: 0, ops: [m.op({ type: 'OSC', level: 0, vel: 0, env })] }), out: 0, follow: 'OFF',
    inserts: [Object.assign(m.insert({ type: 'USER' }), { p: Array(16).fill(50), mix: 100, on: 1, prog: -1, drone: D.spec(s) }), m.insert({ type: 'OFF' }), m.insert({ type: 'OFF' })] });
  tr.level = 80; tr.pan = 0; tr.sends = [0, 0, 0]; return tr;
};
/** the song the lab's own engine plays */
D.song = s => { const m = M(), g = m.initSong(1); return Object.assign(g, { name: 'DRONE', id: 'drone-lab', scale: 'CHROMATIC', buses: [], tracks: [D.track(s)], mix: Object.assign(m.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, monoBass: 1, limiter: 1, ceiling: -3 }) }); };
/** a new state for a song that is playing, as the engine's setValues takes it */
D.told = (s, track = 0) => [[['tracks', track, 'inserts', 0, 'drone'], D.spec(s)]];
/** a track of the song with the lab as its instrument, holding the note for `bars` */
D.kept = (s, i, E, bars = 8) => { const m = M(), tr = D.track(s, i), len = Math.min(256, bars * 16), p = m.newPattern('DRONE', len); p.notes = [m.note({ s: 0, n: D.root(s), l: len, v: 100 })];
  tr.inserts = []; tr.patterns = [E.pattern3(p)]; tr.midiCh = Math.min(16, i + 1); tr.color = m.COLORS[i % 8]; tr.host = { id: 'drone', v: 2, name: (D.PRESETS.find(q => q.id === s.preset) || { name: 'DRONE LAB' }).name.slice(0, 24), notes: 'OWN', state: clone(s) }; return tr; };
D.newSong = (s, E, bpm = 120, bars = 8) => { const g = D.song(s); g.id = M().newId(); g.bpm = bpm; g.sections[0].bars = bars; g.tracks = [D.kept(s, 0, E, bars)]; return g; };
/** ops for the user's song (one undo step), or { error } */
D.keep = (s, song, O, E, bars = 8) => {
  const n = song.tracks.length, max = M().MAX_TRACKS || 8; if (n >= max) return { error: 'The song has no free track.', full: true };
  const ops = [O.insert(['tracks'], n, D.kept(s, n, E, bars))];
  song.scenes.forEach((sc, k) => ops.push(O.set(['scenes', k, 'pats'], Array.from({ length: n }, (_, t) => sc.pats[t] ?? -1).concat([k === (song.curScene || 0) ? 0 : -1]))));
  return { ops };
};

if (typeof module !== 'undefined' && module.exports) module.exports = D;
root.S88DroneVoices = D;
})(typeof window !== 'undefined' ? window : globalThis);
