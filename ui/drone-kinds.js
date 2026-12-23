// The kinds of drone the lab starts from, as data (their form: ui/drone-voices.js). Written short: a voice is
// [ratio, level, cube, x, y, z, more]; an LFO [shape, seconds a cycle, more]; a module [n, kind, tune, tone, level]; an insert
// [its place 1..8 before the room, 9..16 after it, effect, knobs, mix, and before the room the voice it belongs to]; lines and routes as "from>to amount"; the delay [seconds, feedback, tone, mix]. level is set by measuring them all
// (tests/drone-lab.test.mjs). Defines window.S88DroneKinds.
'use strict';
(function (root) {
const T = root.S88DroneTunings || (typeof require === 'function' ? require('./drone-tunings.js') : null);
const SINE = 0, TRI = 1, UP = 2, DOWN = 3, SQUARE = 4, PULSE = 5, HOLD = 6, SMOOTH = 7, BOUNCE = 9, GLIDE = 12;
const rate = secs => Math.round(Math.max(-48, Math.min(127, -Math.log2(0.02 * secs) * 127 / 12)) * 10) / 10;
const K = [];
const flat = (n, v = 60) => Array(n).fill(v), EVEN = flat(13);
// [seconds or a division of the bar, feedback, tone, mix]
const DIVS = { '1/8 DOT': 7 }, delay = d => d && { ...(DIVS[d[0]] ? { div: DIVS[d[0]] } : { time: Math.round(1000 * Math.log(d[0] / 0.02) / Math.log(300)) / 10 }), feedback: d[1], tone: d[2], mix: d[3] };
// a way round the head: nearest and farthest in metres, seconds a turn (below 0, the other way), where the far end lies, tilt, start
const orb = (near, far, secs, turn = 0, tilt = 0, start = 0) => ({ orbit: 1, size: Math.round(1000 * Math.log((near + far) / 2 / 0.5) / Math.log(12)) / 10, stretch: Math.round(100 * (far - near) / (far + near)), turn, tilt, start, period: Math.round(1000 * Math.log(Math.abs(secs) / 0.5) / Math.log(600)) / 10, back: secs < 0 ? 1 : 0 });
function kind(id, name, about, o) {
  const tn = T.get(o.tuning), lines = (text, sep) => (text || []).map(q => { const [ends, amt] = q.split(' '), at = ends.indexOf(sep); return [ends.slice(0, at), ends.slice(at + 1), +amt]; });
  const s = { preset: id, root: o.root, oct: o.oct, tuning: tn.id, glide: o.glide ?? 30, drive: o.drive || 0, space: o.space || 0, level: o.level ?? 60, feed: o.feed ?? 80, spread: o.spread || 0, bank: o.bank || EVEN, lfos: [], modules: [], delay: delay(o.delay), orbit: o.orbit,
    voices: o.voices.map(([r, level, cube, x, y, z, more]) => Object.assign({ ratio: T.nearest(tn, r), level, cube: cube + ' CUBE', x, y, z }, more)),
    inserts: (o.inserts || []).map(([at, type, p, mix, gear]) => Object.assign({ id: at, type }, p && { p }, mix != null && { mix }, gear && { gear })),
    ties: lines(o.ties, '>').map(([from, to, amt]) => ({ from, to, amt })), wires: lines(o.wires, '>').map(([from, to, amt]) => ({ from, to, amt })), routes: lines(o.routes, '>').map(([l, to, amt]) => ({ lfo: +l, to, amt })) };
  (o.lfos || []).forEach(([shape, secs, more], i) => { s.lfos[i] = Object.assign({ shape, rate: rate(secs) }, more); }); for (let i = 0; i < 12; ++i) if (!s.lfos[i]) delete s.lfos[i]; s.lfos = Array.from(s.lfos, x => x || undefined);
  (o.modules || []).forEach(([n, what, tune, tone, level]) => { s.modules[n - 1] = { kind: what, tune, tone, level }; }); s.modules = Array.from(s.modules, x => x || undefined);
  K.push({ id, name, group: o.group, about, state: s });
}

// ================================================================ strings and reeds
kind('tanpura', 'TANPURA', 'Root and fifth, plucked by nobody, buzzing upward.', { group: 'STRINGS AND REEDS', root: 0, oct: 2, tuning: 'shruti', drive: 24, space: 58, bank: [20, 20, 35, 65, 50, 85, 75, 95, 55, 80, 60, 45, 35],
  voices: [[1, 80, 'FORMANT', 30, 50, 30, { pan: -10, fine: 3 }], [1.5, 74, 'FORMANT', 70, 40, 50, { pan: 40, fine: -4 }], [0.5, 66, 'ANALOG', 30, 20, 20], [2, 54, 'SYNC', 30, 70, 20, { pan: -45, fine: 6 }]],
  modules: [[1, 'STRING', 0, 78, 55], [2, 'STRING', 7, 74, 50], [3, 'STRING', 12, 82, 45]], ties: ['v1>f1 45', 'f1>f1 88', 'v2>f2 45', 'f2>f2 86', 'v4>f3 40', 'f3>f3 84', 'v3>v3 20'],
  lfos: [[DOWN, 5], [DOWN, 5, { phase: 120 }], [DOWN, 5, { phase: 240 }], [SMOOTH, 14], [TRI, 31]], routes: ['1>v1.level 32', '2>v2.level 34', '3>v4.level 40', '1>f1.tone 22', '2>f2.tone 22', '4>v1.x 45', '5>v2.x 40', '4>v4.pan 40'] });
kind('harmonium', 'HARMONIUM', 'Free reeds and a hand on the bellows.', { group: 'STRINGS AND REEDS', root: 2, oct: 2, tuning: 'ptolemy', space: 34, bank: [40, 40, 60, 75, 80, 90, 80, 70, 70, 60, 45, 30, 20],
  voices: [[1, 80, 'SYNC', 0, 50, 70, { noise: 8, color: 1, pan: -15 }], [1.5, 62, 'SYNC', 0, 50, 60, { fine: 3, pan: 20 }], [2, 48, 'ORGAN', 60, 50, 30, { fine: -4, noise: 5 }], [0.5, 60, 'SYNC', 0, 30, 90]],
  lfos: [[SINE, 6.5], [SMOOTH, 3], [SINE, 0.19]], routes: ['1>level 9', '1>v1.y 18', '1>v2.y 18', '2>v1.fine 5', '2>v2.fine -6', '3>v3.level 7'], inserts: [[9, 'EXCITER'], [10, 'ROOM', null, 30]] });
kind('pipes', 'BAGPIPES', 'Two drones and a chanter with no one to stop them.', { group: 'STRINGS AND REEDS', root: 10, oct: 2, tuning: 'just', drive: 30, space: 24, bank: [30, 30, 45, 60, 70, 70, 85, 95, 90, 100, 85, 60, 40],
  voices: [[0.5, 74, 'SYNC', 30, 80, 20, { pan: -30 }], [1, 66, 'SYNC', 50, 90, 10, { fine: 4, pan: -10 }], [1, 60, 'SYNC', 45, 90, 10, { fine: -5, pan: 15 }], [2, 60, 'FORMANT', 90, 70, 60, { pan: 35 }]],
  lfos: [[SMOOTH, 9], [SMOOTH, 4], [HOLD, 2.4]], routes: ['1>v1.fine 6', '2>v3.fine 8', '3>v4.ratio 7', '2>v4.x 14'], inserts: [[9, 'DRIVE', [30, 70, 30, 60]]] });
kind('hurdy', 'HURDY-GURDY', 'A rosined wheel, and the trompette rattling in time.', { group: 'STRINGS AND REEDS', root: 7, oct: 2, tuning: 'pythagoras', space: 28, bank: [30, 30, 50, 70, 70, 80, 90, 90, 80, 90, 70, 50, 30],
  voices: [[1, 72, 'ANALOG', 90, 20, 30, { noise: 12, color: 2, pan: -25 }], [1.5, 60, 'ANALOG', 90, 25, 40, { noise: 10, color: 2, pan: 25 }], [0.5, 70, 'ANALOG', 80, 40, 20], [2, 60, 'SYNC', 60, 40, 0, { pan: 10 }]],
  modules: [[1, 'STRING', 0, 90, 45], [4, 'FOLD', 10, 80, 55]], ties: ['v1>f1 60', 'f1>f1 70', 'v4>f4 80', 'v2>f1 30'], lfos: [[SMOOTH, 1.2], [BOUNCE, 0.8, { div: 9 }], [SINE, 0.45]], routes: ['1>v1.noise 14', '2>f4.level 45', '2>v4.level 30', '3>v3.level 12', '3>v1.level 10'] });
kind('strings', 'SLOW STRINGS', 'A section that never changes its bow.', { group: 'STRINGS AND REEDS', root: 9, oct: 2, tuning: 'ptolemy', space: 70, bank: [50, 50, 65, 70, 70, 75, 75, 70, 60, 55, 50, 40, 30],
  voices: [[1, 96, 'ANALOG', 80, 50, 40, { fine: -6, pan: -50 }], [1.2, 80, 'ANALOG', 85, 55, 50, { fine: 6, pan: 40 }], [1.5, 82, 'ANALOG', 80, 45, 30, { fine: 3, pan: 0 }], [0.5, 94, 'ANALOG', 80, 70, 30, { fine: -2 }]],
  lfos: [[SMOOTH, 11], [SINE, 27], [SINE, 0.18], [TRI, 41]], routes: ['1>v1.y 26', '2>v2.y 30', '4>v3.y 30', '1>v2.level 24', '2>v3.level 26', '3>v1.fine 4', '3>v3.fine -5'], inserts: [[9, 'ENSEMBLE', [26, 60, 90, 55], 60], [10, 'HALL', null, 25]] });
kind('bowed', 'BOWED CYMBAL', 'Metal that sings when it is stroked slowly.', { group: 'STRINGS AND REEDS', root: 6, oct: 3, tuning: 'golden', space: 74, feed: 88, bank: [5, 5, 8, 15, 25, 40, 60, 80, 90, 100, 95, 85, 70],
  voices: [[1, 40, 'FM', 100, 20, 0, { noise: 40, color: 2, pan: -30 }], [1.618, 40, 'FM', 70, 30, 20, { noise: 30, color: 3, pan: 30 }], [2.618, 34, 'FM', 40, 20, 0], [0.618, 40, 'ORGAN', 90, 90, 90]],
  modules: [[1, 'HOWL', 7, 80, 60], [2, 'HOWL', 17, 80, 60], [3, 'RING', 11, 90, 40]], ties: ['v1>f1 40', 'f1>f1 70', 'v2>f2 40', 'f2>f2 72', 'f1>f3 50', 'f3>f2 30'], lfos: [[TRI, 13], [TRI, 17], [SMOOTH, 6]], routes: ['1>f1.level 45', '2>f2.level 45', '1>v1.level 30', '2>v2.level 30', '3>f3.tune 12'] });

// ================================================================ voices and breath
kind('choir', 'SPECTRAL CHOIR', 'Vowels held and slowly changed.', { group: 'VOICES AND BREATH', root: 9, oct: 2, tuning: 'just', drive: 12, space: 84, spread: 45, bank: [10, 10, 15, 25, 95, 35, 98, 20, 18, 82, 70, 25, 12],
  voices: [[1, 96, 'VOWEL', 20, 60, 40, { fine: 5, pan: -40, noise: 8 }], [1.5, 74, 'VOWEL', 80, 40, 60, { fine: -6, pan: 40 }], [0.5, 68, 'VOWEL', 40, 20, 20], [2, 80, 'VOWEL', 100, 90, 80, { fine: 7 }]],
  modules: [[1, 'HOWL', 12, 60, 40]], ties: ['v2>f1 30', 'f1>f1 40'], lfos: [[SINE, 19], [TRI, 23], [SMOOTH, 9], [SINE, 0.2]], routes: ['1>v1.x 55', '2>v2.x 60', '1>v3.x 35', '2>v4.x 65', '3>v1.level 22', '3>v4.level 34', '3>f1.tune 20', '4>v1.fine 6', '4>v2.fine 6'], inserts: [[9, 'ENSEMBLE', [30, 50, 80, 60], 50]] });
kind('monks', 'LOW MONKS', 'One syllable, an octave under where you can sing.', { group: 'VOICES AND BREATH', root: 0, oct: 1, tuning: 'just', space: 62, drive: 16, bank: [80, 80, 90, 95, 90, 80, 70, 50, 40, 45, 40, 20, 10],
  voices: [[1, 84, 'VOWEL', 10, 80, 0, { pan: -20 }], [1, 80, 'VOWEL', 30, 70, 0, { fine: 9, pan: 25 }], [0.5, 80, 'VOWEL', 0, 90, 0, { fine: -4 }], [2, 40, 'VOWEL', 50, 50, 20, { noise: 10, color: 0 }]],
  modules: [[1, 'FOLD', 0, 50, 0]], ties: ['v3>v1 14', 'v3>v2 12'], lfos: [[SMOOTH, 7], [SMOOTH, 11], [SINE, 0.17], [TRI, 9]], routes: ['1>v1.x 40', '2>v2.x 40', '4>v3.x 40', '1>v1.level 20', '2>v2.level 22', '3>v2.fine 7'] });
kind('throat', 'THROAT SINGING', 'One held note, and a whistle climbing its harmonics.', { group: 'VOICES AND BREATH', root: 7, oct: 1, tuning: 'harmonic', space: 38, feed: 88, bank: [70, 70, 80, 70, 55, 60, 75, 90, 100, 95, 80, 50, 25],
  voices: [[1, 80, 'FORMANT', 20, 10, 100, { noise: 6 }], [1, 52, 'FORMANT', 40, 0, 110, { fine: 5, pan: 20 }], [8, 20, 'ORGAN', 0, 0, 0, { pan: -10 }], [0.5, 60, 'VOWEL', 10, 80, 0]],
  modules: [[1, 'HOWL', 36, 90, 70]], ties: ['v1>f1 70', 'f1>f1 66', 'v2>f1 40'], lfos: [[HOLD, 1.7], [GLIDE, 2.3], [SINE, 0.18]], routes: ['1>v3.ratio 24', '2>f1.tune 14', '3>v3.fine 12', '3>f1.level 14'] });
kind('lung', 'THE LUNG', 'In, and out, and in.', { group: 'VOICES AND BREATH', root: 4, oct: 2, tuning: 'septimal', space: 48, bank: [40, 40, 50, 55, 60, 70, 75, 80, 80, 70, 60, 50, 40],
  voices: [[1, 34, 'VOWEL', 60, 30, 90, { noise: 62, color: 1 }], [1.5, 28, 'VOWEL', 90, 30, 60, { noise: 58, color: 3, pan: 30 }], [0.5, 60, 'VOWEL', 0, 60, 0], [7 / 4, 30, 'VOWEL', 40, 50, 90, { pan: -35 }]],
  modules: [[1, 'BREATH', -8, 70, 60], [2, 'HOWL', 14, 60, 50]], ties: ['v1>f1 80', 'v2>f1 50', 'f1>f2 60', 'f2>f2 40'], lfos: [[SINE, 7], [SINE, 7, { phase: 180 }], [SMOOTH, 13]], routes: ['1>v1.level 50', '2>v2.level 50', '1>f2.tune 18', '1>v1.color 30', '2>bank.9 40', '3>v3.x 30'] });
kind('didj', 'DIDGERIDOO', 'A hollow branch, and a mouth moving at the end of it.', { group: 'VOICES AND BREATH', root: 2, oct: 1, tuning: 'harmonic', drive: 34, space: 26, bank: [100, 100, 95, 80, 60, 70, 80, 75, 60, 40, 30, 20, 10],
  voices: [[1, 90, 'FORMANT', 10, 30, 20, { noise: 10, color: 0 }], [1, 40, 'VOWEL', 40, 20, 40, { fine: 3 }], [0.5, 40, 'ANALOG', 0, 30, 0], [3, 24, 'FORMANT', 60, 60, 60, { pan: 20 }]],
  modules: [[1, 'STRING', 0, 34, 50]], ties: ['v1>f1 60', 'f1>v1 26', 'f1>f1 60'], lfos: [[SINE, 0.9, { div: 11 }], [TRI, 1.35], [HOLD, 0.45], [PULSE, 3.6]], routes: ['1>v1.x 38', '2>v1.y 40', '3>v2.x 60', '4>v4.level 50', '1>v1.level 16', '2>f1.tone 24'] });

// ================================================================ metal, glass and wood
kind('glass', 'GLASS CATHEDRAL', 'High glassy voices in a large space.', { group: 'METAL AND GLASS', root: 4, oct: 3, tuning: 'just', drive: 8, space: 92, delay: [1.9, 50, 70, 34], spread: 90, bank: [5, 5, 8, 18, 32, 45, 70, 88, 95, 92, 84, 72, 55],
  voices: [[1, 66, 'ORGAN', 60, 30, 70, { pan: -30, fine: 2 }], [1.5, 74, 'ORGAN', 90, 60, 50, { pan: 30, fine: -3 }], [0.5, 40, 'ORGAN', 20, 0, 30], [4, 60, 'FM', 20, 10, 20, { pan: 65, fine: 4 }]],
  modules: [[1, 'STRING', 12, 85, 55], [2, 'STRING', 19, 85, 50], [3, 'HOWL', 24, 80, 40]], ties: ['v1>f1 50', 'f1>f1 90', 'v2>f2 50', 'f2>f2 88', 'v4>f3 40', 'f3>f3 50'], lfos: [[SINE, 24], [TRI, 29], [SMOOTH, 37], [SMOOTH, 12]], routes: ['1>v1.level 36', '2>v2.level 38', '3>v1.z 40', '3>v2.z 40', '4>f3.level 40', '4>v4.pan 30', '2>v4.level 40'] });
kind('bowls', 'SINGING BOWLS', 'Four bowls, each beating against itself.', { group: 'METAL AND GLASS', root: 5, oct: 3, tuning: 'unisons', space: 66, delay: [3.7, 45, 40, 30], bank: [30, 30, 40, 50, 60, 70, 70, 65, 60, 55, 45, 30, 20],
  voices: [[1, 60, 'FM', 64, 8, 0, { pan: -40 }], [1.0029, 60, 'FM', 64, 8, 0, { pan: 40 }], [1.5, 46, 'FM', 100, 12, 0, { fine: -2, pan: 15 }], [0.5, 50, 'ORGAN', 0, 0, 0]],
  modules: [[1, 'RING', 17, 90, 24], [2, 'STRING', 28, 90, 24]], ties: ['v1>f1 50', 'v3>f2 40', 'f2>f2 92'], lfos: [[DOWN, 14], [DOWN, 14, { phase: 90 }], [DOWN, 21, { phase: 200 }], [SINE, 0.3]], routes: ['1>v1.level 38', '1>v2.level 38', '3>v3.level 42', '2>f1.level 40', '1>v1.y 8', '4>v3.level 8'] });
kind('bronze', 'BRONZE SHADOW', 'A gamelan heard through a wall, long after.', { group: 'METAL AND GLASS', root: 1, oct: 3, tuning: 'pelog', space: 76, bank: [40, 40, 60, 70, 70, 80, 75, 60, 60, 50, 40, 30, 20],
  voices: [[1, 58, 'FM', 90, 20, 0, { pan: -35 }], [1.366, 52, 'FM', 90, 24, 10, { pan: 35 }], [2.1435, 44, 'FM', 40, 20, 0, { fine: 6 }], [0.25, 74, 'FM', 40, 10, 0, { fine: -3 }]],
  modules: [[1, 'ECHO', -12, 50, 50]], ties: ['v1>f1 40', 'v2>f1 40', 'f1>f1 60'], lfos: [[DOWN, 2, { div: 14 }], [DOWN, 3, { div: 12 }], [DOWN, 1, { div: 9, phase: 90 }], [HOLD, 2, { div: 14 }], [DOWN, 8, { div: 17 }]],
  routes: ['1>v1.level 45', '2>v2.level 45', '3>v3.level 45', '4>v3.ratio 9', '4>v2.ratio 6', '5>v4.level 45', '1>v1.y 14', '2>v2.y 14'] });
kind('wires', 'LONG WIRES', 'Fence wire in the wind, a mile of it.', { group: 'METAL AND GLASS', root: 7, oct: 1, tuning: 'harmonic', space: 56, feed: 92, bank: [70, 70, 70, 60, 60, 65, 70, 75, 80, 80, 70, 60, 50],
  voices: [[1, 26, 'ANALOG', 0, 0, 0, { noise: 60, color: 1, pan: -40 }], [1.5, 24, 'ANALOG', 0, 0, 0, { noise: 56, color: 2, pan: 40 }], [1, 20, 'ANALOG', 0, 0, 0, { noise: 60, color: 2 }], [0.5, 30, 'ANALOG', 40, 60, 0]],
  modules: [[1, 'STRING', 0, 80, 70], [2, 'STRING', 7, 82, 66], [3, 'STRING', 26, 88, 50], [4, 'SHIFT', 2, 80, 0]], ties: ['v1>f1 30', 'f1>f1 90', 'v2>f2 30', 'f2>f2 90', 'v3>f3 24', 'f3>f3 90', 'f1>f4 40', 'f4>f2 24'], lfos: [[SMOOTH, 8], [SMOOTH, 5], [SMOOTH, 11]], routes: ['1>v1.noise 30', '2>v2.noise 34', '3>v3.noise 34', '1>f1.tone 24', '3>f3.tone 20', '2>f2.level 26'] });
kind('tines', 'MUSIC BOX, STOPPED', 'The comb still ringing after the drum has gone round.', { group: 'METAL AND GLASS', root: 0, oct: 4, tuning: 'et31', space: 70, delay: [1.3, 62, 55, 44], bank: [10, 10, 20, 30, 45, 60, 80, 90, 85, 80, 70, 60, 50],
  voices: [[1, 46, 'SAMPLED', 100, 60, 60, { pan: -30 }], [1.25, 42, 'SAMPLED', 100, 70, 60, { pan: 30 }], [1.4955, 40, 'FM', 30, 6, 0, { pan: -60 }], [0.5, 36, 'ORGAN', 20, 0, 20, { pan: 60 }]],
  modules: [[1, 'STRING', 0, 92, 50], [2, 'STRING', 12, 92, 40]], ties: ['v1>f1 40', 'v2>f1 40', 'f1>f1 90', 'v3>f2 40', 'f2>f2 90', 'f2>f1 20'], lfos: [[HOLD, 1.1], [HOLD, 1.7], [DOWN, 1.1], [DOWN, 1.7], [SMOOTH, 9]], routes: ['1>v1.ratio 10', '2>v2.ratio 9', '3>v1.level 40', '4>v2.level 40', '5>v3.level 40'] });

// ================================================================ electric
kind('cab55', 'CABINET 55', 'Low oscillators drifting against each other through fixed bands.', { group: 'ELECTRIC', root: 2, oct: 2, tuning: 'just', drive: 18, space: 72, bank: [12, 12, 22, 92, 24, 22, 100, 22, 22, 90, 20, 12, 8],
  voices: [[1, 90, 'ANALOG', 20, 30, 10, { fine: -2, pan: -20, noise: 12 }], [1.5, 68, 'ANALOG', 60, 60, 20, { fine: 5, pan: 45 }], [0.5, 80, 'ANALOG', 0, 20, 0, { fine: 3 }], [3, 36, 'SYNC', 50, 40, 0, { fine: -6, pan: -55 }]],
  modules: [[1, 'STRING', 0, 55, 40], [2, 'HOWL', 9, 60, 40]], ties: ['v1>f1 40', 'f1>f1 50', 'v2>f2 34', 'f2>f2 40', 'v3>v3 18', 'v4>v1 10'], lfos: [[SINE, 16], [TRI, 23], [SMOOTH, 60], [SMOOTH, 35], [SINE, 41]], routes: ['1>v1.x 22', '2>v2.y 30', '3>v1.z 30', '4>f2.tune 18', '4>v2.pan 25', '5>v4.x 36', '3>bank.7 -30', '5>bank.10 -34'] });
kind('unison', 'SUPER UNISON', 'One note, four times, never quite.', { group: 'ELECTRIC', root: 9, oct: 1, tuning: 'unisons', drive: 24, space: 40, bank: [70, 70, 75, 75, 70, 70, 70, 70, 70, 70, 65, 55, 45],
  voices: [[1, 70, 'ANALOG', 85, 0, 20, { pan: -70 }], [1.00696, 70, 'ANALOG', 85, 0, 30, { pan: 70 }], [0.99309, 70, 'ANALOG', 85, 0, 60, { pan: -25 }], [2, 48, 'ANALOG', 100, 10, 80, { pan: 25, fine: 4 }]],
  lfos: [[TRI, 32], [TRI, 45, { phase: 90 }], [SMOOTH, 9]], routes: ['1>v1.y 30', '1>v2.y 30', '2>v3.y 40', '2>v4.y 40', '3>v3.fine 8', '1>v4.z 60'], inserts: [1, 2, 3].map(k => [k, 'MULTIMODE', [70, 34, 50, 10], 100, k]), wires: ['p4>bank 60'] });
for (const k of [1, 2, 3]) K[K.length - 1].state.routes.push({ lfo: 1, to: 'i' + k + '.p1', amt: 24 });
kind('hum', 'TRANSFORMER', 'The substation at the end of the road.', { group: 'ELECTRIC', root: 11, oct: 1, tuning: 'harmonic', drive: 44, space: 12, bank: [100, 100, 90, 70, 80, 50, 60, 40, 50, 40, 45, 30, 30],
  voices: [[1, 80, 'ANALOG', 10, 10, 20], [2, 62, 'ANALOG', 110, 10, 100, { fine: 2, pan: -20 }], [3, 34, 'SYNC', 100, 0, 0, { pan: 30 }], [1, 16, 'ANALOG', 0, 0, 0, { noise: 40, color: 3 }]],
  modules: [[1, 'RING', 0, 70, 40], [2, 'FOLD', 12, 70, 34]], ties: ['v2>f1 50', 'v1>f1 40', 'f1>f2 60', 'v1>f2 40'], lfos: [[HOLD, 0.35], [SMOOTH, 2.4], [SINE, 0.5]], routes: ['1>v4.level 28', '2>f2.level 30', '1>f2.tune 9', '3>v2.level 9'] });
kind('amp', 'AMP HOWL', 'A guitar left leaning on the speaker.', { group: 'ELECTRIC', root: 4, oct: 2, tuning: 'just', drive: 38, space: 34, delay: [0.34, 48, 45, 30], feed: 90, bank: [40, 40, 55, 70, 80, 90, 90, 80, 80, 75, 60, 35, 20],
  voices: [[1, 50, 'ANALOG', 80, 30, 20, { pan: -15 }], [1.5, 44, 'ANALOG', 80, 30, 30, { pan: 15, fine: 3 }], [0.5, 46, 'ANALOG', 60, 40, 20], [3, 10, 'ANALOG', 0, 0, 0]],
  modules: [[1, 'STRING', 0, 80, 40], [2, 'FOLD', 18, 70, 0], [3, 'HOWL', 19, 70, 64], [4, 'HOWL', 28, 70, 52]], ties: ['v1>f1 60', 'v2>f1 50', 'f1>f2 80', 'f2>f1 46', 'f2>f3 60', 'f3>f1 34', 'f3>f3 60', 'f2>f4 50', 'f4>f4 58', 'f4>f1 24', 'f3>v3 12'],
  lfos: [[SMOOTH, 6], [SMOOTH, 9], [TRI, 17], [SINE, 0.17]], routes: ['1>f3.level 50', '2>f4.level 60', '3>f2.tune 18', '1>f3.tune 9', '4>f3.tune 1', '2>f1.tone 20'], inserts: [[9, 'AMP', [70, 55, 60, 55, 50, 2], 100], [10, 'SPRING', null, 30]] });
kind('radio', 'SHORTWAVE', 'Between two stations, at night.', { group: 'ELECTRIC', root: 5, oct: 3, tuning: 'primes', space: 30, delay: [0.52, 66, 30, 40], bank: [5, 5, 10, 30, 60, 85, 100, 100, 95, 80, 40, 15, 5],
  voices: [[1, 44, 'VOWEL', 40, 30, 60, { noise: 20, color: 2, pan: -20 }], [1.1875, 40, 'SAMPLED', 40, 60, 40, { pan: 20 }], [2, 24, 'ORGAN', 0, 0, 0], [0.5, 14, 'ANALOG', 0, 0, 0, { noise: 60, color: 1 }]],
  modules: [[1, 'SHIFT', 14, 70, 56], [2, 'RING', 24, 80, 30], [3, 'ECHO', 20, 50, 30]], ties: ['v1>f1 70', 'v2>f1 60', 'f1>f2 50', 'f1>f3 50', 'f3>f3 50'], lfos: [[SMOOTH, 9], [HOLD, 1.3], [TRI, 27], [GLIDE, 4]], routes: ['1>delay.time 5', '1>f1.tune 24', '2>v1.x 70', '2>v2.ratio 6', '3>v3.fine 90', '4>v3.ratio 12', '1>v4.level 30', '4>v4.color 50'], inserts: [[9, 'LO-FI', [1, 40, 20, 60], 80]] });
kind('west', 'FOLDED DRIFT', 'FM voices that bend one another, slowly and then not.', { group: 'ELECTRIC', root: 7, oct: 2, tuning: 'just', drive: 42, space: 72, spread: 90, bank: [40, 40, 85, 30, 90, 25, 55, 90, 30, 70, 85, 35, 20],
  voices: [[1, 78, 'FM', 40, 60, 30, { fine: -8, pan: -35 }], [1.5, 64, 'FM', 70, 30, 60, { fine: 7, pan: 35 }], [0.5, 80, 'SYNC', 20, 20, 0, { fine: -4, noise: 15 }], [7 / 4, 62, 'FM', 90, 80, 40, { fine: 9, pan: 60 }]],
  modules: [[1, 'FOLD', 0, 60, 34], [2, 'HOWL', 7, 60, 40]], ties: ['v1>v1 34', 'v1>v2 30', 'v2>v4 30', 'v4>v1 22', 'v3>f1 60', 'f1>f2 40', 'f2>f2 50'], lfos: [[SINE, 18], [TRI, 27], [SMOOTH, 7], [GLIDE, 5], [HOLD, 6]], routes: ['1>v1>v1 40', '2>v1.x 55', '1>v2.y 50', '3>v2>v4 70', '4>f2.tune 26', '5>v4.x 40', '5>v4.pan 50', '3>f1.tune 30'] });

// ================================================================ weather
kind('surf', 'SURF', 'No notes. Brown noise coming in, white noise going out.', { group: 'WEATHER', root: 0, oct: 1, tuning: 'just', space: 30, bank: [70, 70, 75, 75, 70, 70, 70, 70, 70, 70, 70, 70, 70],
  voices: [[0.5, 30, 'ANALOG', 0, 0, 0, { noise: 100, color: 0.3, pan: -20 }], [0.5, 22, 'ANALOG', 0, 0, 0, { noise: 100, color: 1.5, pan: 50 }], [0.5, 18, 'ANALOG', 0, 0, 0, { noise: 100, color: 2.5, pan: -60 }], [1, 10, 'ANALOG', 0, 0, 0, { noise: 20 }]],
  lfos: [[UP, 9], [SINE, 9, { phase: 270 }], [DOWN, 9, { phase: 40 }], [SMOOTH, 23]], routes: ['1>v1.level 44', '2>v2.level 60', '3>v3.level 60', '4>v1.color 14', '2>v2.color 24', '4>v2.pan 40', '3>v3.pan 30'], inserts: [[9, 'WIDER', null, 60]] });
kind('wind', 'WIND IN A DOORWAY', 'Air finding a note, and losing it.', { group: 'WEATHER', root: 9, oct: 2, tuning: 'just', space: 46, feed: 92, bank: [45, 45, 60, 80, 90, 100, 100, 100, 90, 75, 60, 45, 35],
  voices: [[1, 34, 'ANALOG', 0, 0, 0, { noise: 100, color: 1, pan: -30 }], [1, 30, 'ANALOG', 0, 0, 0, { noise: 90, color: 1.6, pan: 40 }], [0.5, 16, 'ANALOG', 0, 0, 0, { noise: 90, color: 0 }], [1, 0, 'ANALOG', 0, 0, 0]],
  modules: [[1, 'HOWL', 7, 70, 100], [2, 'HOWL', 16, 70, 90], [3, 'HOWL', -5, 60, 90]], ties: ['v1>f1 60', 'f1>f1 84', 'v2>f2 60', 'f2>f2 82', 'v3>f3 60', 'f3>f3 84'], lfos: [[SMOOTH, 7], [SMOOTH, 4.4], [SMOOTH, 13], [SMOOTH, 3]], routes: ['1>f1.tune 16', '2>f2.tune 18', '3>f3.tune 12', '4>v1.noise 24', '2>v2.noise 40', '1>f1.level 40', '3>v3.level 30'] });
kind('tin', 'RAIN ON TIN', 'Blue noise in short lengths of pipe.', { group: 'WEATHER', root: 3, oct: 3, tuning: 'et7', space: 42, feed: 90, bank: [20, 20, 30, 45, 55, 65, 75, 85, 90, 90, 85, 80, 75],
  voices: [[1, 26, 'ANALOG', 0, 0, 0, { noise: 100, color: 3, pan: -50 }], [1.219, 26, 'ANALOG', 0, 0, 0, { noise: 100, color: 4, pan: 50 }], [1, 20, 'ANALOG', 0, 0, 0, { noise: 100, color: 2 }], [0.25, 16, 'ANALOG', 0, 0, 0, { noise: 70, color: 0 }]],
  modules: [[1, 'STRING', 3, 95, 60], [2, 'STRING', 10, 95, 60], [3, 'STRING', 17, 95, 50], [4, 'RING', 13, 95, 30]], ties: ['v1>f1 50', 'f1>f1 76', 'v2>f2 50', 'f2>f2 76', 'v3>f3 50', 'f3>f3 72', 'f1>f4 60'], lfos: [[HOLD, 0.07], [HOLD, 0.11], [HOLD, 0.05], [SMOOTH, 14]], routes: ['1>v1.level 55', '2>v2.level 55', '3>v3.level 50', '4>f1.level 30', '1>f1.tune 6', '2>f2.tune 8'] });
kind('cicadas', 'CICADAS', 'August, all of it at once.', { group: 'WEATHER', root: 6, oct: 4, tuning: 'primes', space: 26, bank: [0, 0, 0, 5, 10, 15, 20, 30, 50, 70, 95, 100, 100],
  voices: [[4, 30, 'FM', 90, 60, 60, { noise: 26, color: 4, pan: -70 }], [4.6, 30, 'FM', 100, 70, 80, { noise: 26, color: 3, pan: 70 }], [3.25, 26, 'SYNC', 100, 40, 0, { noise: 20, color: 4, pan: 10 }], [6.5, 20, 'FM', 40, 80, 100, { pan: -20 }]],
  modules: [[1, 'RING', 33, 100, 40]], ties: ['v1>f1 60', 'v2>f1 60'], lfos: [[SQUARE, 0.05], [TRI, 0.034], [PULSE, 0.08], [UP, 11], [SMOOTH, 7], [BOUNCE, 17]], routes: ['1>v1.level 44', '2>v2.level 44', '3>v3.level 48', '4>v1.noise 24', '5>v2.level 24', '6>v4.level 48', '5>lfo1.rate 6', '4>lfo2.rate 5'] });
kind('ice', 'PACK ICE', 'Slow, very large, and moving.', { group: 'WEATHER', root: 1, oct: 1, tuning: 'undertone', space: 86, bank: [100, 100, 95, 90, 85, 75, 75, 80, 90, 95, 100, 100, 90],
  voices: [[1, 90, 'FM', 20, 20, 0, { pan: -20 }], [8 / 7, 80, 'DIGITAL', 60, 60, 40, { pan: 30 }], [2, 56, 'ORGAN', 0, 10, 80, { pan: 60 }], [0.5, 70, 'ANALOG', 10, 60, 0, { noise: 30, color: 0 }]],
  modules: [[1, 'SHIFT', -7, 60, 40], [2, 'ECHO', -30, 40, 50]], ties: ['v2>f1 60', 'f1>f2 60', 'f2>f1 50'], lfos: [[SMOOTH, 19], [SMOOTH, 28], [HOLD, 13], [TRI, 70]], routes: ['1>v1.fine 40', '2>f1.tune 20', '3>v2.ratio 14', '1>v3.level 40', '4>v2.x 60', '2>v4.level 34'], inserts: [[9, 'SHIMMER', [80, 60, 40, 90], 34], ...[2, 3].map(k => [k, 'GRANULAR', [40, 70, 50, 50, 60, 30, 0], 50, k])] });

// ================================================================ machines
kind('engine', 'ENGINE ROOM', 'Below decks, a long way from land.', { group: 'MACHINES', root: 4, oct: 1, tuning: 'harmonic', drive: 40, space: 44, bank: [100, 100, 95, 80, 60, 45, 55, 40, 30, 35, 25, 20, 10],
  voices: [[1, 78, 'ANALOG', 60, 70, 30, { noise: 20, color: 0 }], [0.5, 74, 'ANALOG', 100, 60, 90], [11 / 8, 30, 'DIGITAL', 80, 70, 20, { pan: -40 }], [1, 24, 'ANALOG', 0, 0, 0, { noise: 60, color: 1, pan: 40 }]],
  modules: [[1, 'STRING', -5, 50, 50], [2, 'RING', 6, 60, 30]], ties: ['v4>f1 60', 'v1>f1 40', 'f1>f1 78', 'v3>f2 60', 'f2>f1 30'], lfos: [[PULSE, 0.5, { div: 6 }], [SQUARE, 1, { div: 9 }], [DOWN, 0.5, { div: 9 }], [SMOOTH, 9]], routes: ['1>v4.level 48', '2>v2.level 22', '3>v3.level 48', '3>v1.y -20', '4>f1.tone 24'] });
kind('motorik', 'MOTORIK', 'A drone with somewhere to be.', { group: 'MACHINES', root: 9, oct: 1, tuning: 'just', drive: 26, space: 36, delay: ['1/8 DOT', 58, 50, 42], bank: [80, 80, 80, 75, 70, 70, 70, 70, 70, 65, 60, 50, 40],
  voices: [[1, 72, 'ANALOG', 85, 30, 30], [1.5, 54, 'SYNC', 40, 40, 20, { pan: -40 }], [2, 48, 'ANALOG', 85, 20, 60, { pan: 40 }], [0.5, 70, 'ANALOG', 10, 30, 0]],
  modules: [[1, 'ECHO', 10, 60, 36]], ties: ['v2>f1 60', 'f1>f1 60'], lfos: [[DOWN, 0.25, { div: 3 }], [DOWN, 0.5, { div: 6, phase: 180 }], [TRI, 16, { div: 18 }], [HOLD, 0.5, { div: 6 }]], routes: ['1>v1.level 36', '2>v3.level 44', '1>v2.level 40', '3>v1.y 40', '3>v2.x 60', '4>v2.ratio 10', '3>v3.y 40'], inserts: [[9, 'PING-PONG', null, 30]], wires: ['p2>i9 100', 'p3>i9 100', 'i9>bank 100'] });
kind('rise', 'ENDLESS RISE', 'It goes up. It has always been going up.', { group: 'MACHINES', root: 0, oct: 2, tuning: 'et12', space: 60, feed: 94, bank: [40, 40, 55, 65, 75, 80, 80, 75, 65, 55, 45, 35, 25],
  voices: [[1, 40, 'ANALOG', 60, 50, 30, { pan: -30 }], [1.122, 36, 'ANALOG', 60, 50, 30, { pan: 30 }], [2, 24, 'ORGAN', 40, 40, 40], [0.5, 40, 'ANALOG', 30, 50, 0]],
  modules: [[1, 'SHIFT', 7, 66, 60], [2, 'ECHO', -4, 60, 40], [3, 'SHIFT', 10, 66, 50]], ties: ['v1>f1 50', 'v2>f3 50', 'f1>f2 86', 'f2>f1 84', 'f3>f3 78', 'v3>f1 30'], lfos: [[TRI, 40], [SMOOTH, 12]], routes: ['1>f3.tune 6', '2>f2.tone 20', '2>v3.level 34'] });
kind('noinput', 'NO INPUT', 'A mixer plugged into itself.', { group: 'MACHINES', root: 2, oct: 2, tuning: 'just', drive: 30, space: 34, feed: 96, bank: [60, 60, 60, 65, 70, 75, 75, 70, 70, 70, 65, 60, 50],
  voices: [[1, 24, 'ANALOG', 0, 0, 0, { noise: 30, color: 2 }], [1, 0, 'ANALOG', 0, 0, 0], [1, 0, 'ANALOG', 0, 0, 0], [0.5, 34, 'ANALOG', 0, 0, 0]],
  modules: [[1, 'HOWL', 5, 80, 50], [2, 'FOLD', 14, 80, 40], [3, 'STRING', -7, 60, 50], [4, 'SHIFT', 5, 70, 30], [5, 'HOWL', 22, 80, 40], [6, 'BREATH', 0, 60, 30]], ties: ['v1>f1 40', 'f1>f2 80', 'f2>f3 70', 'f3>f1 70', 'f3>f4 50', 'f4>f5 70', 'f5>f5 80', 'f5>f6 60', 'f6>f1 70', 'f1>f1 70', 'v1>f3 40', 'f2>f5 40'],
  lfos: [[HOLD, 4.2], [SMOOTH, 3], [GLIDE, 6], [HOLD, 1.9]], routes: ['1>f1.tune 26', '2>f2.tune 30', '3>f5.tune 24', '4>f3>f1 60', '1>f4.tune 20', '2>f6>f1 50', '3>f3.tune 14'] });
kind('tape', 'LOST TAPE', 'The same bar for forty years, a little less of it each time.', { group: 'MACHINES', root: 5, oct: 2, tuning: 'et12', drive: 26, space: 50, delay: [2.4, 76, 28, 50], bank: [50, 50, 65, 75, 80, 80, 70, 60, 50, 35, 25, 15, 8],
  voices: [[1, 58, 'SAMPLED', 60, 50, 20, { pan: -20 }], [1.1892, 50, 'SAMPLED', 60, 60, 20, { pan: 25 }], [1.4983, 46, 'SAMPLED', 30, 60, 30, { fine: -4 }], [0.5, 50, 'ORGAN', 30, 30, 0]],
  modules: [[1, 'ECHO', -28, 44, 60]], ties: ['v1>f1 60', 'v2>f1 60', 'f1>f1 74'], lfos: [[DOWN, 6.4], [DOWN, 6.4, { phase: 130 }], [DOWN, 6.4, { phase: 250 }], [SMOOTH, 1.4]], routes: ['1>delay.time 2', '1>v1.level 46', '2>v2.level 46', '3>v3.level 46', '4>v1.fine 14', '4>v2.fine 14', '4>v3.fine 12', '4>f1.tune 1'], inserts: [[9, 'TAPE', [40, 60, 14, 0], 100], [10, 'VINYL', [0, 40, 40, 0], 70]] });

// ================================================================ slow and still
kind('sines', 'SINE ROOM', 'Four sines and a room. Move your head.', { group: 'STILL', root: 11, oct: 3, tuning: 'welltuned', space: 0, bank: flat(12, 70),
  voices: [[1, 50, 'ANALOG', 0, 0, 0, { pan: -100 }], [9 / 8, 48, 'ANALOG', 0, 0, 0, { pan: 100 }], [7 / 4, 40, 'ANALOG', 0, 0, 0, { pan: -60 }], [441 / 256, 40, 'ANALOG', 0, 0, 0, { pan: 60 }]], lfos: [[SINE, 300], [SINE, 420]], routes: ['1>v3.level 14', '2>v4.level 14'] });
kind('sub', 'SUBTERRANEAN', 'Almost all below the bass.', { group: 'STILL', root: 2, oct: 1, tuning: 'just', drive: 42, space: 45, bank: [100, 100, 92, 75, 45, 22, 14, 8, 6, 5, 4, 3, 2],
  voices: [[1, 86, 'ANALOG', 10, 40, 10, { noise: 20, color: 0 }], [1.5, 40, 'SYNC', 40, 30, 0, { pan: -30, fine: 4 }], [2, 80, 'ANALOG', 0, 10, 0, { fine: -2 }], [3, 20, 'FORMANT', 60, 60, 60, { pan: 50, noise: 30, color: 0 }]],
  modules: [[1, 'STRING', -12, 30, 40]], ties: ['v1>v1 36', 'v3>f1 50', 'f1>f1 60'], lfos: [[SMOOTH, 70], [TRI, 50], [SMOOTH, 30]], routes: ['1>v1>v1 40', '1>v1.z 25', '2>v2.pan 40', '3>v4.z 60', '2>f1.level 40', '3>v2.level 40'] });
kind('wander', 'WANDERING RATIOS', 'Four voices looking for a chord. They find one, and leave.', { group: 'STILL', root: 3, oct: 2, tuning: 'septimal', space: 72, delay: [4.4, 55, 50, 40], bank: [40, 40, 50, 60, 70, 75, 75, 70, 65, 55, 45, 35, 25],
  voices: [[1, 58, 'ORGAN', 60, 30, 20, { pan: -50 }], [1.5, 54, 'ORGAN', 40, 50, 30, { pan: 50 }], [2, 46, 'FORMANT', 20, 80, 40, { pan: -15 }], [0.5, 60, 'ORGAN', 30, 10, 0]],
  lfos: [[GLIDE, 11], [GLIDE, 17], [HOLD, 7], [HOLD, 29], [SINE, 11], [SINE, 17]], routes: ['1>v1.ratio 12', '2>v2.ratio 12', '3>v3.ratio 14', '4>v4.ratio 5', '5>v1.level 24', '6>v2.level 24', '6>v3.x 50'], inserts: [[9, 'ENSEMBLE', null, 40]] });
kind('dust', 'COLOURED DUST', 'The noise is the instrument: it goes from brown to violet and back.', { group: 'STILL', root: 7, oct: 2, tuning: 'just', space: 52, feed: 86, bank: flat(12, 70),
  voices: [[1, 30, 'ORGAN', 0, 0, 0, { noise: 80, color: 2, pan: -60 }], [1.5, 30, 'ORGAN', 0, 0, 0, { noise: 80, color: 2, pan: 60 }], [0.5, 40, 'ORGAN', 0, 0, 0, { noise: 50, color: 0 }], [2, 24, 'ORGAN', 0, 0, 0, { noise: 60, color: 3 }]],
  modules: [[1, 'STRING', 0, 90, 50], [2, 'HOWL', 19, 80, 40]], ties: ['v1>f1 30', 'v2>f1 30', 'f1>f1 86', 'v4>f2 40', 'f2>f2 70'], lfos: [[SINE, 34], [SINE, 21, { phase: 90 }], [TRI, 55]], routes: ['1>v1.color 100', '2>v2.color 100', '3>v4.color 50', '3>f2.tune 20', '1>bank.13 40', '2>bank.4 40'] });

// ================================================================ round your head
kind('planets', 'PLANETS', 'Four of them, near ones quick and far ones slow, and you are the sun.', { group: 'IN ORBIT', root: 2, oct: 2, tuning: 'just', space: 30, bank: [50, 50, 60, 70, 75, 80, 80, 75, 70, 65, 60, 50, 40],
  voices: [[2, 50, 'FORMANT', 40, 60, 40, orb(0.6, 1, 7, 40, 10)], [1.5, 62, 'ANALOG', 40, 50, 20, orb(1, 1.9, 17, 160, -14, 90)], [1, 78, 'SYNC', 30, 50, 30, orb(1.8, 3.2, 38, 250, 20, 200)], [0.5, 92, 'ANALOG', 20, 30, 10, orb(3, 5.4, 83, 320, 6, 300)]],
  lfos: [[SMOOTH, 23], [SINE, 31]], routes: ['1>v1.x 25', '2>v3.x 25', '1>v2.z 30'] });
kind('comet', 'COMET', 'Three hold still in the dark. The fourth comes in, whips round your ears, and is gone.', { group: 'IN ORBIT', root: 9, oct: 1, tuning: 'harmonic', space: 56, orbit: { doppler: 180 }, bank: [80, 80, 80, 70, 60, 60, 70, 80, 85, 85, 80, 70, 55],
  voices: [[4, 90, 'DIGITAL', 60, 50, 60, { noise: 34, color: 3, ...orb(0.25, 8.5, 26, 20, 24, 120) }], [1, 60, 'ORGAN', 30, 20, 10, { pan: -40 }], [1.5, 44, 'ORGAN', 40, 30, 20, { pan: 40, fine: 4 }], [2, 34, 'FORMANT', 20, 40, 30]],
  lfos: [[SMOOTH, 40], [TRI, 57]], routes: ['1>v2.x 30', '2>v4.x 40'] });
kind('hornets', 'HORNETS', 'Four of them, cross, at arm\'s length.', { group: 'IN ORBIT', root: 4, oct: 3, tuning: 'et24', space: 14, orbit: { doppler: 160 }, bank: [10, 10, 20, 40, 60, 75, 85, 90, 90, 85, 80, 65, 45],
  voices: [[1, 60, 'SYNC', 60, 60, 20, orb(0.3, 1.5, 2.3, 60, 30)], [1.03, 58, 'SYNC', 70, 40, 30, orb(0.4, 2.4, -3.1, 170, -25, 90)], [0.97, 58, 'SYNC', 50, 70, 10, orb(0.35, 1.9, 1.7, 280, 50, 180)], [1.06, 50, 'ANALOG', 80, 60, 40, orb(0.5, 3, -4.3, 330, -40, 270)]],
  lfos: [[SMOOTH, 1.3], [SMOOTH, 1.9], [SMOOTH, 0.8], [SMOOTH, 13]], routes: ['1>v1.fine 40', '2>v2.fine 50', '3>v3.fine 40', '1>v1.turn 20', '2>v4.size 30', '4>orbit.speed 12'] });
kind('carousel', 'CAROUSEL', 'A chord on a turntable, with you at the middle of it.', { group: 'IN ORBIT', root: 5, oct: 2, tuning: 'ptolemy', space: 38, bank: [45, 45, 60, 70, 80, 85, 80, 75, 70, 60, 50, 40, 25],
  voices: [[1, 72, 'ORGAN', 60, 50, 40, orb(1.6, 1.6, 21, 0, 0, 0)], [1.25, 58, 'ORGAN', 60, 50, 40, orb(1.6, 1.6, 21, 0, 0, 90)], [1.5, 62, 'ORGAN', 60, 50, 40, orb(1.6, 1.6, 21, 0, 0, 180)], [2, 48, 'ORGAN', 60, 50, 40, orb(1.6, 1.6, 21, 0, 0, 270)]],
  lfos: [[SINE, 0.16], [SMOOTH, 19], [SINE, 60]], routes: ['1>v1.level 8', '1>v3.level 8', '2>v2.x 30', '3>orbit.speed 9'] });
kind('moths', 'MOTHS', 'Soft noise circling a light you cannot see, each on a path that itself turns.', { group: 'IN ORBIT', root: 0, oct: 3, tuning: 'slendro', space: 48, bank: [15, 15, 25, 40, 55, 65, 70, 75, 75, 75, 70, 60, 50],
  voices: [[1, 50, 'FORMANT', 20, 60, 20, { noise: 55, color: 1, ...orb(0.4, 2.2, 5.3, 0, 35) }], [1.5, 46, 'FORMANT', 40, 60, 40, { noise: 60, color: 2, ...orb(0.4, 2.8, -7.1, 90, -30, 90) }], [2, 40, 'FORMANT', 60, 40, 30, { noise: 50, color: 3, ...orb(0.3, 1.8, 4.1, 180, 60, 180) }], [0.5, 60, 'ORGAN', 20, 20, 10, { pan: 0 }]],
  lfos: [[UP, 47], [DOWN, 61], [UP, 37], [SMOOTH, 6]], routes: ['1>v1.turn 50', '2>v2.turn 50', '3>v3.turn 50', '4>v1.level 30', '4>v2.level -30'] });

for (const k of K) k.state.level = ({ tanpura: 40, harmonium: 50, pipes: 27, hurdy: 47, strings: 100, bowed: 79, choir: 83, monks: 50, throat: 70, lung: 91, didj: 39, glass: 37, bowls: 58, bronze: 55, wires: 65, tines: 63, cab55: 72, unison: 60, hum: 28, amp: 58, radio: 62, west: 35, surf: 70, wind: 81, tin: 65, cicadas: 41, ice: 76, engine: 32, motorik: 39, rise: 96, noinput: 56, tape: 51, sines: 60, sub: 32, wander: 91, dust: 73, planets: 49, comet: 71, hornets: 33, carousel: 45, moths: 71 })[k.id] ?? k.state.level;
if (typeof module !== 'undefined' && module.exports) module.exports = K;
root.S88DroneKinds = K;
})(typeof window !== 'undefined' ? window : globalThis);
