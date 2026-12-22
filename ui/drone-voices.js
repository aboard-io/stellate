// The Drone Lab's sound, as data: four voices, their presets, and the STELLATE 88 song that plays them. The lab runs that
// song on an engine of its own (ui/drone-lab.js), so the project is never touched; KEEP adds the same four tracks to it.
// A voice is one mono track: a wave cube with its own phase feedback (operator A), noise (operator B), three slow LFOs
// (through the cube, and its level), and three inserts: DRONE LOOP (the tuned delay and the ringing filter, its two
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

D.voice = (o = {}) => Object.assign({ on: 1, mute: 0, solo: 0, ratio: 4, fine: 0, level: 80, pan: 0, noise: 0,
  cube: 'ANALOG CUBE', x: 40, y: 40, z: 20, move: 25, rate: 30, swell: 20,
  fbPitch: 0, fbDelay: 0, fbFilter: 0, tune: 0, tone: 60, cutoff: 50, next: 0, nextMode: 0 }, o, { ins: [0, 1].map(k => D.slot((o.ins || [])[k])) });
D.KNOBS = 4; // (the most an insert here shows)
D.slot = o => { const x = Object.assign({ type: 'OFF', mix: 100, mode: 0, on: 1 }, o); x.p = Array.from({ length: D.KNOBS }, (_, i) => (o && o.p && o.p[i]) ?? 50); return x; };

// The six presets the lab had, voiced again: the old root, octave, voice levels, noise, movement, drive, space and bands,
// now with a cube, a place, a pan and a feedback for each voice.
const V = (level, ratio, fine, pan, cube, x, y, z, o = {}) => D.voice(Object.assign({ level, ratio, fine, pan, cube, x, y, z }, o));
D.PRESETS = [
  { id: 'cab55', level: 92, name: 'CABINET 55 DRONE', root: 2, oct: 2, drive: 0.18, space: 0.72, bands: [0.12, 0.22, 0.92, 0.24, 0.22, 1.0, 0.22, 0.22, 0.9, 0.2, 0.12, 0.08], voices: [
    V(90, 4, -2, -20, 'ANALOG CUBE', 20, 30, 10, { move: 22, rate: 36, noise: 12, fbDelay: 35, tone: 55 }),
    V(68, 11, 5, 45, 'ANALOG CUBE', 60, 60, 20, { move: 30, rate: 30, fbFilter: 40, cutoff: 40 }),
    V(80, 1, 3, 0, 'ANALOG CUBE', 0, 20, 0, { move: 10, rate: 22, fbPitch: 18 }),
    V(36, 19, -6, -55, 'SYNC CUBE', 50, 40, 0, { move: 40, rate: 40, next: 15 })] },
  { id: 'tanpura', level: 62, name: 'TANPURA / RAGA', root: 0, oct: 2, drive: 0.34, space: 0.58, bands: [0.2, 0.35, 0.65, 0.5, 0.85, 0.75, 0.95, 0.55, 0.8, 0.6, 0.45, 0.35], voices: [
    V(88, 4, 3, -10, 'FORMANT CUBE', 30, 50, 30, { move: 45, rate: 44, swell: 30, fbDelay: 70, tone: 78 }),
    V(80, 11, -4, 40, 'FORMANT CUBE', 70, 40, 50, { move: 50, rate: 40, swell: 45, fbDelay: 65, tone: 74 }),
    V(66, 1, 0, 0, 'ANALOG CUBE', 30, 20, 20, { move: 18, rate: 30, fbPitch: 22 }),
    V(54, 16, 6, -45, 'SYNC CUBE', 30, 70, 20, { move: 55, rate: 48, swell: 50, fbDelay: 60, tune: 12, tone: 82 })] },
  { id: 'west', level: 74, name: 'WEST COAST DRIFT', root: 7, oct: 2, drive: 0.52, space: 0.8, bands: [0.4, 0.85, 0.3, 0.9, 0.25, 0.55, 0.9, 0.3, 0.7, 0.85, 0.35, 0.2], voices: [
    V(78, 4, -8, -35, 'FM CUBE', 40, 60, 30, { move: 60, rate: 34, fbPitch: 45, next: 30 }),
    V(64, 11, 7, 35, 'FM CUBE', 70, 30, 60, { move: 55, rate: 28, fbPitch: 35, next: 35 }),
    V(80, 1, -4, 0, 'SYNC CUBE', 20, 20, 0, { move: 30, rate: 22, noise: 15, fbFilter: 55, cutoff: 32 }),
    V(62, 14, 9, 60, 'FM CUBE', 90, 80, 40, { move: 65, rate: 38, swell: 45, next: 25, nextMode: 1 })] },
  { id: 'glass', level: 62, name: 'GLASS CATHEDRAL', root: 4, oct: 3, drive: 0.08, space: 0.92, bands: [0.05, 0.08, 0.18, 0.32, 0.45, 0.7, 0.88, 0.95, 0.92, 0.84, 0.72, 0.55], voices: [
    V(66, 4, 2, -30, 'ORGAN CUBE', 60, 30, 70, { move: 30, rate: 26, swell: 50, fbDelay: 55, tune: 12, tone: 85 }),
    V(74, 11, -3, 30, 'ORGAN CUBE', 90, 60, 50, { move: 35, rate: 24, swell: 55, fbDelay: 60, tune: 7, tone: 85 }),
    V(40, 1, 0, 0, 'ORGAN CUBE', 20, 0, 30, { move: 15, rate: 20 }),
    V(72, 21, 4, 65, 'FM CUBE', 20, 10, 20, { move: 25, rate: 30, swell: 60, fbFilter: 50, cutoff: 76 })] },
  { id: 'sub', level: 68, name: 'SUBTERRANEAN SUB', root: 2, oct: 1, drive: 0.42, space: 0.45, bands: [1.0, 0.92, 0.75, 0.45, 0.22, 0.14, 0.08, 0.06, 0.05, 0.04, 0.03, 0.02], voices: [
    V(86, 4, 0, 0, 'ANALOG CUBE', 10, 40, 10, { move: 18, rate: 18, noise: 20, fbPitch: 40 }),
    V(40, 11, 4, -30, 'SYNC CUBE', 40, 30, 0, { move: 30, rate: 22, fbFilter: 60, cutoff: 18 }),
    V(88, 16, -2, 0, 'ANALOG CUBE', 0, 10, 0, { move: 10, rate: 14, fbDelay: 45, tune: -12, tone: 30 }),
    V(20, 19, 0, 50, 'FORMANT CUBE', 60, 60, 60, { move: 40, rate: 26, noise: 30 })] },
  { id: 'choir', level: 97, name: 'SPECTRAL CHOIR', root: 9, oct: 2, drive: 0.16, space: 0.84, bands: [0.1, 0.15, 0.25, 0.95, 0.35, 0.98, 0.2, 0.18, 0.82, 0.7, 0.25, 0.12], voices: [
    V(82, 4, 5, -40, 'VOWEL CUBE', 20, 60, 40, { move: 65, rate: 32, swell: 30, noise: 8, fbDelay: 25, ins: [{ type: 'ENSEMBLE', mix: 50, p: [30, 50, 80, 60] }] }),
    V(60, 11, -6, 40, 'VOWEL CUBE', 80, 40, 60, { move: 70, rate: 28, swell: 40, fbFilter: 35, cutoff: 56, ins: [{ type: 'ENSEMBLE', mix: 50, p: [36, 50, 80, 60] }] }),
    V(56, 1, 0, 0, 'VOWEL CUBE', 40, 20, 20, { move: 40, rate: 20 }),
    V(68, 16, 7, 0, 'VOWEL CUBE', 100, 90, 80, { move: 75, rate: 36, swell: 50, fbFilter: 40, cutoff: 68 })] },
];
D.preset = id => { const p = JSON.parse(JSON.stringify(D.PRESETS.find(x => x.id === id) || D.PRESETS[0])); return { preset: p.id, root: p.root, oct: p.oct, drive: p.drive, space: p.space, bands: p.bands, level: p.level, voices: p.voices }; };

// a voice's pitch: the note its track plays, what is left over in cents, and its frequency
D.pitch = (s, v) => {
  const at = clamp((s.oct + 1) * 12 + s.root + 12 * Math.log2(D.RATIOS[v.ratio][1]), 12, 120), note = Math.round(at), cents = clamp((at - note) * 100 + v.fine, -100, 100);
  return { note, cents, hz: 440 * Math.pow(2, (note + cents / 100 - 69) / 12) };
};
// a rate slider 0..100 to an LFO's: 0.02 Hz to about 2.5 Hz
const rate = v => clamp(v, 0, 100) * 0.74;
const heard = (s, v) => (s.voices.some(x => x.solo) ? !!v.solo : !v.mute);
D.heard = heard;

// Every value a slider moves, as [path under the track, value]: what the running engine is told, and what the song is built of.
D.values = (s, k) => {
  const v = s.voices[k], p = D.pitch(s, v), prev = s.voices[(k + 3) % 4], out = [];
  const set = (path, x) => out.push([path, x]);
  set(['level'], heard(s, v) ? v.level : 0); set(['pan'], v.pan);
  const A = ['patch', 'ops', 0], B = ['patch', 'ops', 1];
  set([...A, 'fine'], p.cents); set([...A, 'table'], v.cube); set([...A, 'pos'], v.x); set([...A, 'posY'], v.y); set([...A, 'posZ'], v.z);
  set([...A, 'fb'], v.fbPitch * 1.27);
  set([...B, 'level'], v.noise);
  set(['patch', 'lfo', 0, 'rate'], rate(v.rate)); set(['patch', 'lfo', 1, 'rate'], rate(v.rate) * 0.86); set(['patch', 'lfo', 2, 'rate'], rate(v.rate) * 0.93);
  set(['patch', 'mod', 0, 'amt'], v.move * 0.5); set(['patch', 'mod', 1, 'amt'], v.move * 0.5); set(['patch', 'mod', 2, 'amt'], v.swell * 0.6);
  set(['patch', 'n9Input', 0, 2], D.NEXT_MODES[prev.nextMode][1]); set(['patch', 'n9Input', 0, 3], heard(s, prev) ? prev.next * (prev.nextMode === 1 ? 0.8 : 1) : 0);
  // (RING all the way round the four at full would hold them silent: it stops at 80)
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
    lfo: [0, 1, 2].map(i => ({ shape: i === 1 ? 1 : 0, retrig: 0, rate: 30 })),
    mod: [{ src: 2, dst: 'OP A TABLE X', amt: 0 }, { src: 3, dst: 'OP A TABLE Y', amt: 0 }, { src: 12, dst: 'VOICE VOLUME', amt: 0 }] });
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
D.hold = (s, tr, k, len, E) => { const m = M(), v = s.voices[k], p = m.newPattern('DRONE', len); p.notes = [m.note({ s: 0, n: D.pitch(s, v).note, l: len, v: 100 })]; tr.patterns = [E.pattern3(p)]; tr.level = v.level; tr.mute = heard(s, v) ? 0 : 1; };
// a song of the drone alone, for when the user's has no room
D.newSong = (s, E, bpm = 120, bars = 8) => { const g = D.song(s); g.id = M().newId(); g.bpm = bpm; g.sections[0].bars = bars; g.tracks.forEach((tr, k) => D.hold(s, tr, k, bars * 16, E)); return g; };
// ops for the user's song (one undo step), or { error }. The drone plays `bars` bars of held notes in the current scene.
D.keep = (s, song, O, E, bars = 8) => {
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
