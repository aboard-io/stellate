// FIFTY HERTZ: the music driver's demo song (docs/STELLATE88.md section 24), a STELLATE 84 tune in A minor at 125 BPM (where
// six ticks a sixteenth is the PAL 50 Hz). Six tracks: the S84 DRUMS kit (each pad a driver program: noise into a
// falling tone, a digi clap), the SWEEP BASS (a FILTER table program, hard restart), chords struck as triads and folded
// onto one voice that arpeggiates them at the tick rate, the S84 VIBRATO LEAD (PWM, delayed vibrato, slides), RING BELLS
// through the ARP mangle (the tempo arpeggiator on held chords, each note running its own tick tables), and the STELLATE 84 SYNC
// LEAD in the break. The rest of the machine as a song uses it: SUBs vary the hats and the lead's last bar, inserts
// (GLUE on the drums, BASS CONTROL, an AUTOPAN on the chords), the three sends, LEVEL and EQ lanes (the intro's and
// the outro's fades, the chords' highs opening, the bass's lows thinning in the break) and parameter lanes (the bass's
// CUTOFF opening, the chords' DRIVER SPEED, the lead's VIB DEPTH). Version 3, written as it plays; make_songs.js writes it.
'use strict';
const { named } = require('../ui/library.js'); // (a preset by the name it has or one it had)
const fs = require('fs'), path = require('path');
const UI = path.join(__dirname, '..', 'ui');
const PRE = f => JSON.parse(fs.readFileSync(path.join(UI, 'presets', f)));
const clone = o => JSON.parse(JSON.stringify(o));

module.exports = () => {
  const PATCHES = PRE('patches.json'), KITS = PRE('kits.json'), INSERTS = PRE('inserts.json'), FX = PRE('fx.json');
  const patchOf = n => { const p = named(PATCHES, n); if (!p) throw new Error('no patch ' + n); return clone(p.patch); };
  const kitOf = n => clone(named(KITS, n).kit);
  const ins = n => Object.assign({ on: 1 }, clone(named(INSERTS, n).insert));
  const fx = n => clone(named(FX, n).fx);
  const N = (s, n, l, v, o) => Object.assign({ s, n, l: l || 1, v: v || 100, p: 100, c: 0, r: 1, o: 0 }, o || {});
  const lane = (dst, vals, play) => ({ dst, vals, play: play || 'LOOP', on: 1 });
  const ramp = (len, a, b) => Array.from({ length: len }, (_, i) => Math.round(a + (b - a) * i / (len - 1)));
  const pat = (name, len, notes, o) => Object.assign({ name, len, notes: notes.sort((a, b) => a.s - b.s || a.n - b.n), mangles: [], lanes: [] }, o || {});
  const track = (i, name, color, mode, o) => Object.assign({ name, color, mode, lyric: '', level: 80, pan: 0, sends: [0, 0, 0], mute: 0, solo: 0, patterns: [], cur: 0, div: 1,
    groove: 0, human: 0, midiCh: i + 1, inserts: [], follow: 'OFF' }, o);
  const ROOTS = [45, 41, 48, 43]; // A F C G, a bar each

  // ---- the drums (pads: KICK SNARE DIGI-CLAP HAT OPEN-HAT TOM BLIP BELL)
  const hats = (from, to, step, v) => { const o = []; for (let s = from; s < to; s += step) o.push(N(s, 3, 1, v + (s % 4 ? 0 : 16))); return o; };
  const DR = track(0, 'DRUMS', 'RED', 3, { kit: kitOf('Chip noise kit'), sends: [14, 0, 0], inserts: [ins('Bus glue')] });
  DR.patterns.push(pat('INTRO', 16, [N(0, 0, 1, 110), N(8, 0, 1, 100), ...hats(0, 16, 2, 70)], { lanes: [lane('LEVEL', ramp(16, 60, 100), 'ONCE')] }));
  const beat = () => [N(0, 0, 1, 118), N(8, 0, 1, 108), N(10, 0, 1, 92), N(4, 1, 1, 110), N(12, 1, 1, 112), ...hats(0, 16, 2, 72), N(14, 4, 1, 80)];
  // the hats of the second half bar vary: as written three times, then sixteenths, then the open hat on the offbeats
  const hatSub = { s: 8, len: 8, lo: 3, hi: 4, sel: 0, vars: [{ rep: 3, notes: [] },
    { rep: 1, notes: [0, 1, 2, 3, 4, 5, 6, 7].map(s => N(s, 0, 1, s % 2 ? 64 : 92)) },
    { rep: 1, notes: [N(0, 0, 1, 84), N(2, 1, 1, 96), N(4, 0, 1, 84), N(6, 1, 1, 104)] }] };
  DR.patterns.push(pat('BEAT', 16, beat(), { subs: [clone(hatSub)] }));
  DR.patterns.push(pat('BEAT CLAP', 16, beat().concat([N(4, 2, 1, 100), N(12, 2, 1, 104)]), { subs: [clone(hatSub)] }));
  DR.patterns.push(pat('FILL', 16, [N(0, 0, 1, 118), N(4, 1, 1, 100), N(6, 1, 1, 80), N(8, 5, 1, 110), N(10, 5, 1, 100), N(12, 5, 1, 96), N(13, 1, 1, 90), N(14, 1, 1, 100), N(15, 1, 1, 116), N(15, 6, 1, 90)]));
  DR.patterns.push(pat('OUTRO', 64, [0, 1, 2, 3].flatMap(b => beat().map(n => Object.assign({}, n, { s: n.s + b * 16 }))).concat([N(60, 7, 4, 100)]),
    { lanes: [lane('LEVEL', ramp(64, 100, 20), 'ONCE')] }));

  // ---- the bass: octaves in eighths, each note through the FILTER table; the B section opens the cutoff
  const BA = track(1, 'BASS', 'ORANGE', 1, { patch: patchOf('Chip filter bass'), sends: [6, 0, 0], inserts: [ins('Bass leveller')] });
  const roots = () => ROOTS.flatMap((r, b) => [0, 2, 4, 6, 8, 10, 12, 14].map((k, i) => N(b * 16 + k, i % 2 ? r + 12 : r, 1.5, i % 4 === 0 ? 112 : 92)));
  BA.patterns.push(pat('ROOTS', 64, roots()));
  BA.patterns.push(pat('ROOTS OPEN', 64, roots(), { lanes: [lane('CUTOFF', ramp(64, 34, 72))] }));
  BA.patterns.push(pat('ROOTS THIN', 64, roots(), { lanes: [lane('EQ LOW', ramp(64, 64, 30)), lane('CUTOFF', ramp(64, 40, 60))] }));

  // ---- the chords: triads struck twice a bar, folded onto one voice (the driver's CHORD: a tone a tick)
  const chordP = patchOf('Chip major chord');
  chordP.name = 'S84 CHORD FOLD'; chordP.drv.arp.rows = []; chordP.drv.chord = 1; // (the chord's own tones, not a fixed shape)
  const CH = track(2, 'CHORDS', 'YELLOW', 0, { patch: chordP, sends: [20, 18, 30], inserts: [ins('Quick autopan')] });
  const TRIADS = [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]];
  const chords = () => TRIADS.flatMap((t, b) => [0, 8].flatMap(k => t.map(n => N(b * 16 + k, n, 6, k ? 84 : 100))));
  CH.patterns.push(pat('FOLD', 64, chords()));
  CH.patterns.push(pat('FOLD BRIGHT', 64, chords(), { lanes: [lane('EQ HIGH', ramp(64, 64, 100))] }));
  CH.patterns.push(pat('FOLD FAST', 64, chords(), { lanes: [lane('DRIVER SPEED', ramp(64, 64, 98)), lane('EQ HIGH', ramp(64, 90, 64))] }));
  CH.patterns.push(pat('FOLD OUT', 64, chords(), { lanes: [lane('LEVEL', ramp(64, 100, 10), 'ONCE')] }));

  // ---- the lead: four bars in A minor, slides marked; its last bar varies (a SUB); the vibrato deepens in A2
  const LE = track(3, 'LEAD', 'GREEN', 1, { patch: patchOf('Chip vibrato lead'), sends: [16, 34, 0] });
  const melody = () => [N(0, 76, 4, 110), N(4, 74, 2, 96), N(6, 72, 2, 96), N(8, 71, 2, 100), N(10, 72, 2, 96), N(12, 69, 4, 104),
    N(16, 72, 6, 106), N(22, 74, 2, 96, { g: 1 }), N(24, 76, 8, 110),
    N(32, 79, 4, 112), N(36, 76, 2, 96), N(38, 77, 2, 96), N(40, 76, 4, 104), N(44, 72, 4, 96),
    N(48, 74, 6, 106), N(54, 71, 2, 96), N(56, 74, 4, 100), N(60, 76, 4, 110, { g: 1 })];
  const leadSub = { s: 48, len: 16, lo: 64, hi: 88, sel: 0, vars: [{ rep: 1, notes: [] },
    { rep: 1, notes: [N(0, 7, 2, 106), N(2, 10, 2, 96), N(4, 12, 2, 100), N(6, 14, 2, 96, { g: 1 }), N(8, 15, 8, 112)] },
    { rep: 1, notes: [N(0, 10, 4, 104), N(4, 7, 4, 96), N(8, 5, 2, 96), N(10, 7, 6, 110, { g: 1 })] }] };
  LE.patterns.push(pat('MELODY', 64, melody(), { subs: [clone(leadSub)] }));
  LE.patterns.push(pat('MELODY DEEP', 64, melody(), { subs: [clone(leadSub)], lanes: [lane('VIB DEPTH', ramp(64, 4, 9))] }));
  LE.patterns.push(pat('MELODY OUT', 64, melody(), { lanes: [lane('LEVEL', ramp(64, 100, 10), 'ONCE')] }));

  // ---- the bells: chords held a bar, through the ARP mangle (up, sixteenths, two octaves); each note rings
  const BE = track(4, 'BELLS', 'SKY', 0, { patch: patchOf('Chip ring bells'), sends: [24, 30, 0], pan: 25 });
  BE.patterns.push(pat('ARP', 64, TRIADS.flatMap((t, b) => t.map(n => N(b * 16, n + 12, 16, 84))), { mangles: [{ type: 'ARP', on: 1, p: { mode: 0, rate: 1, oct: 2, gate: 55, latch: 0 } }] }));

  // ---- the sync lead: long notes swept by its sync, in the break and the last A
  const SY = track(5, 'SYNC', 'PURPLE', 1, { patch: patchOf('Chip sync lead'), sends: [20, 26, 12], pan: -20, role: 'KEYS' }); // (a counter-line under the lead, not a second lead)
  SY.patterns.push(pat('LINE', 64, [N(0, 69, 14, 100), N(16, 65, 14, 96), N(32, 67, 8, 100), N(40, 72, 6, 96, { g: 1 }), N(48, 71, 16, 104)]));

  const T = [DR, BA, CH, LE, BE, SY];
  const scene = (id, name, color, pats) => ({ id, name, color, pats, prog: 'p1' });
  const scenes = [
    scene('s1', 'INTRO', 'TEAL', [0, 0, -1, -1, -1, -1]),
    scene('s2', 'A', 'GREEN', [1, 0, 0, 0, -1, -1]),
    scene('s3', 'B', 'ORANGE', [2, 1, 1, 0, 0, -1]),
    scene('s4', 'BREAK', 'PURPLE', [-1, 2, 2, -1, 0, 0]),
    scene('s5', 'FILL', 'RED', [3, 2, 2, -1, 0, 0]),
    scene('s6', 'A AGAIN', 'YELLOW', [2, 1, 1, 1, 0, 0]),
    scene('s7', 'OUTRO', 'SKY', [4, 0, 3, 2, -1, -1]),
  ];
  const sections = [{ scene: 's1', bars: 4 }, { scene: 's2', bars: 8 }, { scene: 's3', bars: 8 }, { scene: 's4', bars: 3 }, { scene: 's5', bars: 1 }, { scene: 's6', bars: 8 }, { scene: 's7', bars: 4 }];
  const deg = (d, q) => ({ deg: d, q, inv: 0, beats: 4 });
  return { name: 'FIFTY HERTZ', bpm: 125, swing: 50, swingDiv: 16, key: 9, scale: 'MINOR', tracks: T,
    fx: [fx('Drum room'), fx('Dotted-eighth echo'), fx('Ensemble chorus')], prog: { text: 'i VI III VII', bars: 1 }, v: 4, id: 'demo-fifty-hertz', master: 85,
    perform: { smooth: 'STEP' }, tables: [], curScene: 1, scenes, sections,
    progs: [{ id: 'p1', name: 'CHORDS', chords: [deg('i', 'MIN'), deg('VI', 'MAJ'), deg('III', 'MAJ'), deg('VII', 'MAJ')], home: deg('i', 'MIN') }], mix: {} };
};
// the LEVEL lanes are fractions of the track's level (its trim from the leveller applied): written into 0..127 here
module.exports.post = song => {
  for (const t of song.tracks) for (const p of t.patterns) for (const l of p.lanes || []) if (l.dst === 'LEVEL') l.vals = l.vals.map(v => Math.round(Math.min(127, (t.level == null ? 80 : t.level) * v / 100 * 127 / 100)));
  return song;
};
