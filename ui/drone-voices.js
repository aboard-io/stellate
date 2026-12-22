// The Drone Lab's sound, as data: four voices, their presets, and the STELLATE 88 song that plays them. The lab runs that
// song on an engine of its own (ui/drone-lab.js), so the project is never touched; KEEP adds the same four tracks to it.
// A voice is one mono track: a wave cube with its own phase feedback (operator A), noise (operator B), the machine's four
// LFOs with up to four places each to go (D.dests), and three inserts: DRONE LOOP (the tuned delay and the ringing filter, its two
// feedback paths) and the voice's own two. "Into the next voice" is the engine's track input (patch.n9Input).
// Defines window.S88DroneVoices.
'use strict';
(function (root) {
const P = root.S88DronePrograms || (typeof require === 'function' ? require('./drone-programs.js') : null);
const M = () => root.S88;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const D = {};

D.BANDS = [125, 175, 250, 350, 500, 700, 1000, 1400, 2000, 2800, 4000, 5600];
D.NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// the voices' pitches: just ratios to the root
D.RATIOS = [['1/4', 1 / 4], ['1/2', 1 / 2], ['3/4', 3 / 4], ['7/8', 7 / 8], ['1', 1], ['16/15', 16 / 15], ['9/8', 9 / 8], ['6/5', 6 / 5], ['5/4', 5 / 4], ['4/3', 4 / 3], ['45/32', 45 / 32], ['3/2', 3 / 2],
  ['8/5', 8 / 5], ['5/3', 5 / 3], ['7/4', 7 / 4], ['15/8', 15 / 8], ['2', 2], ['9/4', 9 / 4], ['5/2', 5 / 2], ['3', 3], ['7/2', 7 / 2], ['4', 4], ['5', 5], ['6', 6], ['7', 7], ['8', 8]];
// the cubes that need no instrument card (docs/CUBE.md)
D.CUBES = ['VOWEL CUBE', 'ANALOG CUBE', 'DIGITAL CUBE', 'FM CUBE', 'ORGAN CUBE', 'FORMANT CUBE', 'SYNC CUBE', 'SAMPLED CUBE', 'NOISE'];
D.NEXT_MODES = [['PHASE', 1], ['RING', 2], ['ADD', 4], ['FOLD', 5]]; // (the engine's N9P_* modes)

D.voice = (o = {}) => { const v = Object.assign({ mute: 0, solo: 0, ratio: 4, fine: 0, level: 80, pan: 0, noise: 0, cube: 'ANALOG CUBE', x: 40, y: 40, z: 20,
  fbPitch: 0, fbDelay: 0, fbFilter: 0, tune: 0, tone: 60, cutoff: 50, next: 0, nextMode: 0 }, o); v.lfo = [0, 1, 2, 3].map(k => D.lfo((o.lfo || [])[k])); v.ins = [0, 1].map(k => D.slot((o.ins || [])[k])); return v; };

// ---------------------------------------------------------------- the LFOs
// one LFO: a shape (M.LFO_SHAPES; CUBE reads a wave set where pos, posY, posZ stand), a free rate (the engine's: 0 is 50 s
// a cycle, 10.58 an octave, down to D.SLOWEST) or a division of the song's bar, depth, phase in degrees, four sends {dst, amt}
D.LFOS = 4; D.SENDS = 4; D.SLOWEST = -48; D.FASTEST = 127;
D.RANDOM = [6, 7, 12]; // (SAMPLE & HOLD, SMOOTH RANDOM, GLIDE S&H)
D.lfo = o => { const l = Object.assign({ shape: 0, rate: 20, div: 0, depth: 100, phase: 0, table: 'ANALOG CUBE', pos: 0, posY: 0, posZ: 0 }, o); l.to = Array.from({ length: D.SENDS }, (_, i) => Object.assign({ dst: '', amt: 0 }, ((o && o.to) || [])[i])); return l; };
// LFO i of every voice becomes voice k's. While they sound (now: the engine's lfoNow) each has run on at a rate of its own:
// `trim`, degrees, brings it into step with voice k's, the spread apart. A new start has them in step (D.inStep)
D.copyLfo = (s, k, i, now) => { const from = s.voices[k].lfo[i], spread = s.spread || 0; s.voices.forEach((v, n) => { if (n === k) return; const was = v.lfo[i], l = v.lfo[i] = D.lfo(JSON.parse(JSON.stringify(from)));
  if (now && now[k] && now[n]) l.trim = ((now[k][i][0] - now[n][i][0]) * 360 - k * spread + was.phase + (was.trim || 0) + n * spread - from.phase) % 360; }); };
D.inStep = s => Object.assign({}, s, { voices: s.voices.map(v => Object.assign({}, v, { lfo: v.lfo.map(l => Object.assign({}, l, { trim: 0 })) })) });
D.lfoSecs = (l, bpm = 120) => l.div ? M()._internal.LFO_DIV_BEATS[l.div] * 60 / bpm : 1 / (0.02 * Math.pow(2, l.rate / 127 * 12));
D.lfoTime = (l, bpm) => { if (l.div) return M().LFO_DIVS[l.div]; const t = D.lfoSecs(l, bpm); return t >= 90 ? (t / 60).toFixed(1) + ' min' : t >= 10 ? Math.round(t) + ' s' : t > 1 ? t.toFixed(1) + ' s' : (1 / t).toFixed(1 / t < 10 ? 1 : 0) + ' Hz'; };
// where an LFO can go: [id, what it is called, the engine's destination, an amount of 100 as the engine's, how 100 reads].
// What each does is held to its own range, so no depth takes a feedback past the most its slider gives it.
const semis = a => Math.sign(a) * Math.pow(Math.abs(a) / 100, 3) * 12;
const PLACES = [['X', 'CUBE X', 'OP A TABLE X', 50], ['Y', 'CUBE Y', 'OP A TABLE Y', 50], ['Z', 'CUBE Z', 'OP A TABLE Z', 50], ['PITCH', 'PITCH', 'PITCH'], ['LEVEL', 'LEVEL', 'VOICE VOLUME', 100], ['PAN', 'PAN', 'VOICE PAN', 100],
  ['FBP', 'FB PITCH', 'OP A FB', 100], ['FBD', 'FB DELAY', 'INSERT 1 P1', 100], ['FBF', 'FB FILTER', 'INSERT 1 P4', 100], ['TUNE', 'TUNE', 'INSERT 1 P2', 25], ['TONE', 'TONE', 'INSERT 1 P3', 50], ['CUT', 'CUTOFF', 'INSERT 1 P5', 50]];
const PLACE = {}; for (const [id, name, dst, scale] of PLACES) PLACE[id] = { id, name, dst, scale };
for (let k = 1; k <= 4; ++k) { PLACE['R' + k] = { id: 'R' + k, name: 'LFO ' + k + ' RATE', dst: 'LFO ' + k + ' RATE', scale: 100, lfo: k - 1 }; PLACE['D' + k] = { id: 'D' + k, name: 'LFO ' + k + ' DEPTH', dst: 'LFO ' + k + ' AMOUNT', scale: 100, lfo: k - 1 }; }
for (let i = 0; i < 2; ++i) for (let q = 1; q <= 5; ++q) { const id = 'I' + (i + 1) + (q > 4 ? 'MIX' : 'P' + q); PLACE[id] = { id, name: 'INSERT ' + (i + 1) + (q > 4 ? ' MIX' : ' KNOB ' + q), dst: 'INSERT ' + (i + 2) + (q > 4 ? ' MIX' : ' P' + q), scale: 50, ins: i, knob: q > 4 ? -1 : q - 1 }; }
D.place = id => PLACE[id] || null;
// the places LFO k of a voice can go now: not itself, and an insert's knobs by their names while it is there
D.places = (v, k) => {
  const out = PLACES.map(([id, name]) => [id, name]);
  v.ins.forEach((x, i) => { const t = x.type !== 'OFF' && M().INSERT_TYPES.find(q => q.name === x.type); if (!t) return;
    t.params.slice(0, D.KNOBS).forEach((p, q) => { if (!p.list) out.push(['I' + (i + 1) + 'P' + (q + 1), (i + 1) + ' ' + x.type + ' ' + p.label]); }); out.push(['I' + (i + 1) + 'MIX', (i + 1) + ' ' + x.type + ' MIX']); });
  for (let n = 1; n <= 4; ++n) if (n !== k + 1) out.push(['R' + n, 'LFO ' + n + ' RATE'], ['D' + n, 'LFO ' + n + ' DEPTH']);
  return out;
};
D.amount = to => { const a = to.amt, u = a > 0 ? '+' : a < 0 ? '−' : ''; if (to.dst === 'PITCH') { const s = Math.abs(semis(a)); return u + (s < 1 ? (s * 100).toFixed(s < 0.1 ? 1 : 0) + 'ct' : s.toFixed(1) + 'st'); } return u + Math.abs(Math.round(a)) + '%'; };
const LEVEL_OF = (v, k) => v.lfo.some(l => l.to.some(t => t.dst === 'D' + (k + 1) && t.amt)) ? 100 : v.lfo[k].depth;
// LEVEL's LFOs swing between nothing and the voice's own level, never over it: the track gives back what the swing adds
const headroom = v => v.lfo.reduce((a, l, k) => a * (1 + l.to.reduce((b, t) => b + (t.dst === 'LEVEL' ? Math.abs(t.amt) : 0), 0) / 100 * LEVEL_OF(v, k) / 100), 1);
D.KNOBS = 4; // (the most an insert here shows)
D.slot = o => { const x = Object.assign({ type: 'OFF', mix: 100, mode: 0, on: 1 }, o); x.p = Array.from({ length: D.KNOBS }, (_, i) => (o && o.p && o.p[i]) ?? 50); return x; };

// The six presets the lab had, voiced again: the old root, octave, voice levels, noise, movement, drive, space and bands,
// now with a cube, a place, a pan and a feedback for each voice.
// move, rate, swell: LFO 1 and 2 through the cube, LFO 3 the level; four: LFO 4, and `on`, more sends for the first three
const V = (level, ratio, fine, pan, cube, x, y, z, { move = 25, rate = 30, swell = 20, four, on = {}, ...o } = {}) => { const r = rate * 0.74, to = (k, ...sends) => sends.concat(on[k] || []);
  return D.voice(Object.assign({ level, ratio, fine, pan, cube, x, y, z, lfo: [{ shape: 0, rate: r, to: to(1, { dst: 'X', amt: move }) }, { shape: 1, rate: r * 0.86, to: to(2, { dst: 'Y', amt: move }) }, { shape: 0, rate: r * 0.93, to: to(3, { dst: 'LEVEL', amt: swell * 0.6 }) }, four] }, o)); };
const S = (dst, amt) => ({ dst, amt }), DRIFT = (rate, ...to) => ({ shape: 7, rate, to });
D.PRESETS = [
  { id: 'cab55', level: 98, name: 'CABINET 55 DRONE', root: 2, oct: 2, drive: 0.18, space: 0.72, bands: [0.12, 0.22, 0.92, 0.24, 0.22, 1.0, 0.22, 0.22, 0.9, 0.2, 0.12, 0.08], voices: [
    V(90, 4, -2, -20, 'ANALOG CUBE', 20, 30, 10, { move: 22, rate: 36, noise: 12, fbDelay: 35, tone: 55, four: DRIFT(-8, S('Z', 30), S('FBD', 30)) }),
    V(68, 11, 5, 45, 'ANALOG CUBE', 60, 60, 20, { move: 30, rate: 30, fbFilter: 40, cutoff: 40, four: DRIFT(4, S('CUT', 35), S('PAN', 25)) }),
    V(80, 1, 3, 0, 'ANALOG CUBE', 0, 20, 0, { move: 10, rate: 22, fbPitch: 18, four: DRIFT(-14, S('FBP', 14)) }),
    V(36, 19, -6, -55, 'SYNC CUBE', 50, 40, 0, { move: 40, rate: 40, next: 15, four: DRIFT(0, S('PITCH', 20), S('PAN', 40)) })] },
  { id: 'tanpura', level: 70, name: 'TANPURA / RAGA', root: 0, oct: 2, drive: 0.34, space: 0.58, bands: [0.2, 0.35, 0.65, 0.5, 0.85, 0.75, 0.95, 0.55, 0.8, 0.6, 0.45, 0.35], voices: [
    V(88, 4, 3, -10, 'FORMANT CUBE', 30, 50, 30, { move: 45, rate: 44, swell: 30, fbDelay: 70, tone: 78, four: DRIFT(6, S('TONE', 40), S('PITCH', 14)) }),
    V(80, 11, -4, 40, 'FORMANT CUBE', 70, 40, 50, { move: 50, rate: 40, swell: 45, fbDelay: 65, tone: 74, four: DRIFT(2, S('TONE', 40), S('PITCH', 14)) }),
    V(66, 1, 0, 0, 'ANALOG CUBE', 30, 20, 20, { move: 18, rate: 30, fbPitch: 22, four: { shape: 10, rate: 12, to: [S('Z', 30), S('FBP', 16)] } }),
    V(54, 16, 6, -45, 'SYNC CUBE', 30, 70, 20, { move: 55, rate: 48, swell: 50, fbDelay: 60, tune: 12, tone: 82, four: DRIFT(10, S('PAN', 60), S('R3', 25)) })] },
  { id: 'west', level: 74, spread: 90, name: 'WEST COAST DRIFT', root: 7, oct: 2, drive: 0.52, space: 0.8, bands: [0.4, 0.85, 0.3, 0.9, 0.25, 0.55, 0.9, 0.3, 0.7, 0.85, 0.35, 0.2], voices: [
    V(78, 4, -8, -35, 'FM CUBE', 40, 60, 30, { move: 60, rate: 34, fbPitch: 45, next: 30, on: { 1: [S('FBP', 25)], 2: [S('D4', 40)] }, four: { shape: 0, rate: 112, depth: 25, to: [S('PITCH', 34)] } }),
    V(64, 11, 7, 35, 'FM CUBE', 70, 30, 60, { move: 55, rate: 28, fbPitch: 35, next: 35, four: DRIFT(8, S('Z', 60), S('R1', 40), S('R2', -40)) }),
    V(80, 1, -4, 0, 'SYNC CUBE', 20, 20, 0, { move: 30, rate: 22, noise: 15, fbFilter: 55, cutoff: 32, four: { shape: 12, rate: 26, to: [S('CUT', 45)] } }),
    V(62, 14, 9, 60, 'FM CUBE', 90, 80, 40, { move: 65, rate: 38, swell: 45, next: 25, nextMode: 1, four: { shape: 6, rate: 30, to: [S('X', 40), S('PAN', 50)] } })] },
  { id: 'glass', level: 84, spread: 90, name: 'GLASS CATHEDRAL', root: 4, oct: 3, drive: 0.08, space: 0.92, bands: [0.05, 0.08, 0.18, 0.32, 0.45, 0.7, 0.88, 0.95, 0.92, 0.84, 0.72, 0.55], voices: [
    V(66, 4, 2, -30, 'ORGAN CUBE', 60, 30, 70, { move: 30, rate: 26, swell: 50, fbDelay: 55, tune: 12, tone: 85, four: DRIFT(-10, S('Z', 40), S('PAN', 40)) }),
    V(74, 11, -3, 30, 'ORGAN CUBE', 90, 60, 50, { move: 35, rate: 24, swell: 55, fbDelay: 60, tune: 7, tone: 85, four: DRIFT(-16, S('Z', 40), S('PAN', 40)) }),
    V(40, 1, 0, 0, 'ORGAN CUBE', 20, 0, 30, { move: 15, rate: 20, four: DRIFT(-20, S('LEVEL', 20)) }),
    V(72, 21, 4, 65, 'FM CUBE', 20, 10, 20, { move: 25, rate: 30, swell: 60, fbFilter: 50, cutoff: 76, four: DRIFT(12, S('CUT', 40), S('FBF', 40), S('PAN', 30)) })] },
  { id: 'sub', level: 68, name: 'SUBTERRANEAN SUB', root: 2, oct: 1, drive: 0.42, space: 0.45, bands: [1.0, 0.92, 0.75, 0.45, 0.22, 0.14, 0.08, 0.06, 0.05, 0.04, 0.03, 0.02], voices: [
    V(86, 4, 0, 0, 'ANALOG CUBE', 10, 40, 10, { move: 18, rate: 18, noise: 20, fbPitch: 40, four: DRIFT(-20, S('FBP', 25), S('Z', 25)) }),
    V(40, 11, 4, -30, 'SYNC CUBE', 40, 30, 0, { move: 30, rate: 22, fbFilter: 60, cutoff: 18, four: { shape: 1, rate: -12, to: [S('CUT', 30), S('PAN', 40)] } }),
    V(88, 16, -2, 0, 'ANALOG CUBE', 0, 10, 0, { move: 10, rate: 14, fbDelay: 45, tune: -12, tone: 30, four: DRIFT(-24, S('FBD', 40)) }),
    V(20, 19, 0, 50, 'FORMANT CUBE', 60, 60, 60, { move: 40, rate: 26, noise: 30, four: DRIFT(0, S('Z', 60), S('PAN', 60)) })] },
  { id: 'choir', level: 97, spread: 45, name: 'SPECTRAL CHOIR', root: 9, oct: 2, drive: 0.16, space: 0.84, bands: [0.1, 0.15, 0.25, 0.95, 0.35, 0.98, 0.2, 0.18, 0.82, 0.7, 0.25, 0.12], voices: [
    V(100, 4, 5, -40, 'VOWEL CUBE', 20, 60, 40, { move: 65, rate: 32, swell: 30, noise: 8, fbDelay: 25, four: DRIFT(8, S('Z', 50), S('PITCH', 22)), ins: [{ type: 'ENSEMBLE', mix: 50, p: [30, 50, 80, 60] }] }),
    V(74, 11, -6, 40, 'VOWEL CUBE', 80, 40, 60, { move: 70, rate: 28, swell: 40, fbFilter: 35, cutoff: 56, four: DRIFT(4, S('CUT', 40), S('PITCH', 22)), ins: [{ type: 'ENSEMBLE', mix: 50, p: [36, 50, 80, 60] }] }),
    V(68, 1, 0, 0, 'VOWEL CUBE', 40, 20, 20, { move: 40, rate: 20, four: DRIFT(-12, S('Z', 40)) }),
    V(84, 16, 7, 0, 'VOWEL CUBE', 100, 90, 80, { move: 75, rate: 36, swell: 50, fbFilter: 40, cutoff: 68, four: DRIFT(14, S('CUT', 45), S('PAN', 70), S('R3', 30)) })] },
];
D.preset = id => { const p = JSON.parse(JSON.stringify(D.PRESETS.find(x => x.id === id) || D.PRESETS[0])); return { preset: p.id, root: p.root, oct: p.oct, drive: p.drive, space: p.space, bands: p.bands, level: p.level, spread: p.spread || 0, voices: p.voices }; };

// a voice's pitch: the note its track plays, what is left over in cents, and its frequency
D.pitch = (s, v) => {
  const at = clamp((s.oct + 1) * 12 + s.root + 12 * Math.log2(D.RATIOS[v.ratio][1]), 12, 120), note = Math.round(at), cents = clamp((at - note) * 100 + v.fine, -100, 100);
  return { note, cents, hz: 440 * Math.pow(2, (note + cents / 100 - 69) / 12) };
};
const heard = (s, v) => (s.voices.some(x => x.solo) ? !!v.solo : !v.mute);
D.heard = heard;

// Every value a slider moves, as [path under the track, value]: what the running engine is told, and what the song is built of.
D.values = (s, k) => {
  const v = s.voices[k], p = D.pitch(s, v), prev = s.voices[(k + 3) % 4], out = [];
  const set = (path, x) => out.push([path, x]);
  set(['level'], heard(s, v) ? v.level / headroom(v) : 0); set(['pan'], v.pan);
  const A = ['patch', 'ops', 0], B = ['patch', 'ops', 1];
  set([...A, 'fine'], p.cents); set([...A, 'table'], v.cube); set([...A, 'pos'], v.x); set([...A, 'posY'], v.y); set([...A, 'posZ'], v.z);
  set([...A, 'fb'], v.fbPitch * 1.27);
  set([...B, 'level'], v.noise);
  v.lfo.forEach((l, i) => { const L = ['patch', 'lfo', i];
    set([...L, 'shape'], l.shape); set([...L, 'rate'], l.rate); set([...L, 'div'], l.div); set([...L, 'depth'], l.depth); set([...L, 'phase'], (((l.phase + (l.trim || 0) + k * (s.spread || 0)) % 360) + 360) % 360);
    set([...L, 'retrig'], D.RANDOM.includes(l.shape) ? 1 : 0); // (a random one throws its dice as the note starts; the rest run on, all four voices in step)
    if (l.shape === 13) { set([...L, 'table'], l.table); set([...L, 'pos'], l.pos); set([...L, 'posY'], l.posY); set([...L, 'posZ'], l.posZ); }
    else { set([...L, 'table'], 'LFO SHAPES'); set([...L, 'pos'], M().lfoPlace(l.shape) < 0 ? 0 : M().lfoPlacePos(M().lfoPlace(l.shape))); set([...L, 'posY'], 0); set([...L, 'posZ'], 0); }
    l.to.forEach((t, q) => { const p = D.place(t.dst), R = ['patch', 'mod', i * D.SENDS + q]; set([...R, 'dst'], p ? p.dst : 'OFF'); set([...R, 'amt'], !p ? 0 : t.dst === 'PITCH' ? semis(t.amt) / 0.24 : t.amt * p.scale / 100); }); });
  set(['patch', 'n9Input', 0, 2], D.NEXT_MODES[prev.nextMode][1]); set(['patch', 'n9Input', 0, 3], heard(s, prev) ? prev.next * (prev.nextMode === 1 ? 0.8 : 1) / headroom(prev) : 0);
  // (RING all the way round the four at full would hold them silent: it stops at 80. A swinging LEVEL adds nothing to the ring of four)
  const L = ['inserts', 0, 'p'];
  [v.fbDelay, (v.tune + p.cents / 100 + 24) / 0.48, v.tone, v.fbFilter, v.cutoff].forEach((x, i) => set([...L, i], clamp(x, 0, 100)));
  v.ins.forEach((x, i) => { const I = ['inserts', i + 1]; set([...I, 'type'], x.type); set([...I, 'on'], x.on); set([...I, 'mix'], x.mix); set([...I, 'mode'], x.mode || 0); for (let j = 0; j < D.KNOBS; ++j) set([...I, 'p', j], x.p[j] ?? 50); });
  return out;
};
const put = (o, path, x) => { for (let i = 0; i < path.length - 1; ++i) o = o[path[i]]; o[path[path.length - 1]] = x; };
// The four tracks, at place `base` of a song, their programs at `prog`, into GROUP `group` (1..4; 0 the master)
D.tracks = (s, base = 0, prog = 0, group = 1) => s.voices.map((v, k) => {
  const m = M(), env = { a: 900, d: 100, s: 100, r: 1400 };
  const patch = m.patch({ name: 'DRONE ' + (k + 1), filter: 0, cut: 127, res: 0, level: 80, slop: 8, glide: 180, width: 0,
    ops: [m.op({ type: 'TABLE', table: v.cube, ratio: 3, level: 100, vel: 0, env }), m.op({ type: 'TABLE', table: 'NOISE', ratio: 3, level: 0, vel: 0, pos: 20, posY: 40, posZ: 30, env: { ...env } })],
    lfo: v.lfo.map(() => ({})), mod: v.lfo.flatMap((_, i) => Array.from({ length: D.SENDS }, () => ({ src: [2, 3, 12, 13][i], dst: 'OFF', amt: 0 }))) });
  patch.n9Input = [[base + (k + 3) % 4, 0, 1, 0]];
  const tr = m.newTrack(base + k, { name: 'DRONE ' + (k + 1), mode: 1, patch, out: group, follow: 'OFF', inserts: [
    Object.assign(m.insert({ type: 'USER' }), { p: Array(16).fill(50), mix: 100, on: 1, prog }), m.insert({ type: 'OFF' }), m.insert({ type: 'OFF' })] });
  tr.inserts.slice(1).forEach(x => { x.p = Array(D.KNOBS).fill(50); x.mix = 100; x.on = 1; x.mode = 0; });
  for (const [path, x] of D.values(s, k)) put(tr, path, x);
  return tr;
});
// the four voices' bus: DRIVE, the bank of bands (which lets no offset past), HALL
D.groupValues = s => { const out = [[['level'], s.level]]; s.bands.forEach((b, i) => out.push([['inserts', 1, 'p', i], clamp(b * 100, 0, 100)]));
  out.push([['inserts', 0, 'p', 0], s.drive * 70], [['inserts', 0, 'mix'], clamp(s.drive * 140, 0, 100)], [['inserts', 2, 'mix'], s.space * 60]); return out; };
D.group = (s, prog = 1) => {
  const m = M(), g = Object.assign(m.GROUP_DEFAULTS(0), { name: 'DRONE', inserts: [Object.assign(m.insert({ type: 'DRIVE' }), { p: [0, 60, 0, 60], on: 1 }),
    Object.assign(m.insert({ type: 'USER' }), { p: Array(16).fill(50), mix: 100, on: 1, prog }), Object.assign(m.insert({ type: 'HALL' }), { p: [85, 20, 45, 90], on: 1 })] });
  for (const [path, x] of D.groupValues(s)) put(g, path, x);
  return g;
};
// the song the lab's own engine plays. Three GROUPs sit empty: each brings the machine a DSP-88 card, so every insert loads
D.song = s => {
  const m = M(), g = m.initSong(4);
  const none = g.fx.map(f => Object.assign(f, { type: 'OFF', ret: 0 }));
  return Object.assign(g, { name: 'DRONE', id: 'drone-lab', scale: 'CHROMATIC', fx: none, tracks: D.tracks(s, 0, 0, 1), micro: [P.LOOP, P.BANK],
    groups: [D.group(s, 1)].concat([1, 2, 3].map(k => m.GROUP_DEFAULTS(k))), mix: Object.assign(m.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, monoBass: 1, limiter: 1, ceiling: -3 }) });
};
// what the running engine is told when the lab's state moves: only what changed
D.allValues = s => { const out = []; for (let k = 0; k < 4; ++k) for (const [p, x] of D.values(s, k)) out.push([['tracks', k, ...p], x]); for (const [p, x] of D.groupValues(s)) out.push([['groups', 0, ...p], x]); return out; };
D.changes = (was, now) => now.filter(([p, x], i) => was[i][1] !== x);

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

// ---------------------------------------------------------------- KEEP: the drone into the song
// a track that holds its voice's note for `len` steps
D.hold = (s, tr, k, len, E) => { const m = M(), v = s.voices[k], p = m.newPattern('DRONE', len); p.notes = [m.note({ s: 0, n: D.pitch(s, v).note, l: len, v: 100 })]; tr.patterns = [E.pattern3(p)]; tr.level = v.level / headroom(v); tr.mute = heard(s, v) ? 0 : 1; };
// a song of the drone alone, for when the user's has no room
D.newSong = (s, E, bpm = 120, bars = 8) => { s = D.inStep(s); const g = D.song(s); g.id = M().newId(); g.bpm = bpm; g.sections[0].bars = bars; g.tracks.forEach((tr, k) => D.hold(s, tr, k, bars * 16, E)); return g; };
// ops for the user's song (one undo step), or { error }. The drone plays `bars` bars of held notes in the current scene.
D.keep = (s, song, O, E, bars = 8) => {
  s = D.inStep(s);
  const m = M(), max = m.MAX_TRACKS || 8, n = song.tracks.length;
  if (n + 4 > max) return { error: '4 FREE TRACKS NEEDED. THE SONG HAS ' + (max - n), full: true };
  const micro = (song.micro || []).slice(), find = p => { let i = micro.findIndex(x => x && x.name === p.name && O.equal(x.code, p.code)); if (i < 0) i = micro.push(p) - 1; return i; };
  const loop = find(P.LOOP), groups = (song.groups || []).slice(), room = groups.length < (m.MAX_GROUPS || 4), bank = room ? find(P.BANK) : -1;
  if (micro.length > 64) return { error: 'THE SONG HAS 64 EFFECT PROGRAMS, THE MOST IT HOLDS' };
  const len = Math.min(256, bars * 16), group = room ? groups.length + 1 : 0;
  const tracks = D.tracks(s, n, loop, group);
  tracks.forEach((tr, k) => { D.hold(s, tr, k, len, E); tr.midiCh = Math.min(16, n + k + 1); tr.color = m.COLORS[(n + k) % 8]; });
  const ops = [O.set(['micro'], micro)];
  if (room) ops.push(O.set(['groups'], groups.concat([D.group(s, bank)])));
  tracks.forEach((tr, k) => ops.push(O.insert(['tracks'], n + k, tr)));
  song.scenes.forEach((sc, k) => { const at = k === (song.curScene || 0) ? 0 : -1; ops.push(O.set(['scenes', k, 'pats'], Array.from({ length: n }, (_, t) => sc.pats[t] ?? -1).concat([at, at, at, at]))); });
  return { ops, bus: room };
};

if (typeof module !== 'undefined' && module.exports) module.exports = D;
root.S88DroneVoices = D;
})(typeof window !== 'undefined' ? window : globalThis);
