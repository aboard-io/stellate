// Writes the STELLATE 88 demo songs into ui/songs/ as version 4 songs (docs/STELLATE88.md sections 11 and 30). The hand-made
// ones are written here as version 2 and moved by the engine itself (ui/s88engine.*: migrateSong, then adoptFollow: every
// pitched track that can follows the chords, its notes written against the home chord, playing the same); the band's
// are version 4 from the composer:
//   river.json        RIVER, the 16-bar D dorian groove of ui/model.js demo(), finished as a whole song on eight tracks
//   acid-jam.json     BOOM kit, an acid bass with slides and accents, CLUB hats; SUBs vary the hats and the acid line (tools/acid_subs.js)
//   trance-gate.json  a gated supersaw pad, four on the floor
//   choir.json        a hymn for a four-voice formant choir
//   euclid.json       polyrhythmic euclidean percussion
//   band-*.json, chant-beat.json   made by the Stellate band composer (ui/stellate.js)
//   fifty-hertz.json  FIFTY HERTZ: the music driver (section 24), a STELLATE 84 tune (tools/c64_song.js)
//   channel-88.json, karaoke-mall.json   the doomed workstation's: its last singers and its bad effects (written in SPL:
//                     ui/spl/songs/channel-88.spl, karaoke-mall.spl; listed here, see the SPL songs below)
//   init.json         the empty song to start from
//   index.json        what is here
//   node tools/make_songs.js
'use strict';
const { named } = require('../ui/library.js');
const fs = require('fs'), path = require('path');
const UI = path.join(__dirname, '..', 'ui'), OUT = process.env.S88_SONGS_OUT || path.join(UI, 'songs'); // (S88_SONGS_OUT: elsewhere, for tools/check_songs.js)
global.window = {};
require(path.join(UI, 'model.js'));
const M = window.S88;
const LIB = JSON.parse(fs.readFileSync(path.join(UI, 'samples.json')));
M.samples = LIB;                                       // (names only: the demo looks its samples up by name)
const PRE = f => JSON.parse(fs.readFileSync(path.join(UI, 'presets', f)));
const PATCHES = PRE('patches.json'), KITS = PRE('kits.json'), INSERTS = PRE('inserts.json'), FXP = PRE('fx.json'), MANGLES = PRE('mangles.json');
const band = require(path.join(UI, 'stellate.js'));
band.setGenres(JSON.parse(fs.readFileSync(path.join(UI, 'genres.json'))));
band.usePresets({ patches: PATCHES, kits: KITS });
const clone = o => JSON.parse(JSON.stringify(o));
const patchOf = name => { const p = named(PATCHES, name); if (!p) throw new Error('no patch ' + name); return clone(p.patch); };
const kitOf = name => { const k = named(KITS, name); if (!k) throw new Error('no kit ' + name); return clone(k.kit); };
const insertsOf = name => [Object.assign({ on: 1 }, clone(named(INSERTS, name).insert))];
const fxOf = name => clone(named(FXP, name).fx);
const manglesOf = name => clone(named(MANGLES, name).mangles);
const OFF_INSERT = () => ({ type: 'OFF', p: [50, 50, 50, 50], steps: 0xFFFF, mix: 100 });

// ======================================================================= v1 to v2 (as the loader migrates)
const OPV2 = { table: '', morph: { on: 0, from: 0, stages: [], loop: 0 }, damp: 50, snap: 0, choir: 1, harmony: 0, voiceType: 1 };
function opV2(o) {
  o = Object.assign(clone(OPV2), o);
  if (o.type === 'OSC' && o.wave >= 8) { o.table = ['SAW', 'SQUARE', 'DRAWN'][o.wave - 8]; o.type = 'TABLE'; o.wave = 0; }
  if (o.type === 'SAMPLE' && typeof o.sample === 'number') o.sample = (LIB[o.sample] || {}).group || 'GRAND PIANO';
  if (o.type === 'VOICE' && o.unison > 1) { o.choir = Math.min(4, o.unison); o.unison = 1; }
  if (o.type !== 'SAMPLE') o.sample = '';
  return o;
}
function patchV2(p) {
  p = clone(p);
  if (p.algo === 7) p.algo = 11;
  p.glideMode = p.glideMode || 0; p.accent = p.accent == null ? 50 : p.accent; p.bits = p.bits || 16; p.rate = p.rate || 0;
  p.ops = p.ops.map(opV2);
  return p;
}
function trackV2(t, i) {
  t = clone(t);
  if (t.mode === 2) { t.mode = 1; if (t.patch) t.patch.glideMode = 1; }
  if (t.patch) t.patch = patchV2(t.patch);
  if (t.kit) t.kit = t.kit.map(patchV2);
  t.inserts = t.inserts || (t.insert && t.insert.type !== 'OFF' ? [Object.assign({ on: 1 }, t.insert)] : []); delete t.insert; t.mangles = t.mangles || []; t.midiCh = i + 1;
  delete t.word; delete t.snap;
  return t;
}
const N = (s, n, l, v, o) => Object.assign({ s, n, l: l || 1, v: v || 100, p: 100, c: 0, r: 1, o: 0 }, o || {});
const pat = (name, len, notes, lane) => ({ name, len, notes: notes.sort((a, b) => a.s - b.s || a.n - b.n), lane: lane || { dst: 0, vals: Array(len).fill(-1) } });
const track = (i, o) => Object.assign(band.initTrack(i), { patterns: [] }, o, { midiCh: i + 1 });
function finish(song) {                                // the song's own bookkeeping: an id, the defaults, the loop
  if (song.v >= 3) { song.id = song.id || 'demo-' + song.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'); song.tracks.forEach((t, i) => { t.midiCh = i + 1; }); return song; } // (the band's: version 3 already)
  song.v = 2; song.id = song.id || 'demo-' + song.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  song.master = song.master || 85; song.perform = song.perform || { smooth: 'STEP' }; song.tables = song.tables || [];
  song.tracks.forEach((t, i) => { t.midiCh = i + 1; t.cur = 0; });
  song.scenes.forEach(sc => { while (sc.pats.length < song.tracks.length) sc.pats.push(0); while (sc.on.length < song.tracks.length) sc.on.push(0); sc.pats.length = sc.on.length = song.tracks.length; });
  song.clips.sort((a, b) => a.bar - b.bar || a.t - b.t);
  return song;
}
// clips: a pattern on track t from bar a for n bars
const clipper = clips => (t, bar, n, p) => clips.push({ t, bar, p, len: n });

// ======================================================================= RIVER, finished
// Eight tracks (docs/STELLATE88.md 22): it was eleven. The PERC kit's congas, bongos and shaker sit on the DRUMS kit's
// pads in place of its clap and metal (the frame drum's hits go to the conga); the RISER is a sound on TEXTURE (it
// plays where the drips rest), the gated SUPERSAW a sound on SINGER (from the breakdown to the peak, where the singer
// rests). The drum fills are SUBs; the perc's sevens are EUCLID mangles against the bar; riverPost (after the engine's
// migration) adds the track sounds and their sound changes, the SUBs, the inserts, the EQs and the lanes.
function river() {
  const s = M.newSong();
  const D0 = s.tracks[0], PE = s.tracks[4];
  const keep = ['DRUMS', 'BASS', 'KEYS', 'PAD', 'TEXTURE', 'LEAD', 'SINGER'].map(n => s.tracks.find(t => t.name === n));
  keep.forEach(t => { t.sends = [t.sends[2], t.sends[0], t.sends[1]]; }); // (the demo's sends, its hall in C, as this song writes them: hall first)
  const song = { name: 'RIVER', bpm: s.bpm, swing: s.swing, swingDiv: s.swingDiv, key: s.key, scale: s.scale, master: 85, tracks: keep.map(trackV2),
    fx: [{ type: 'HALL', p: [70, 25, 50, 80], ret: 80, sync: 0 }, { type: 'PING-PONG', p: [45, 45, 50, 70], ret: 70, sync: 1, div: 3 }, { type: 'ENSEMBLE', p: [30, 50, 80, 60], ret: 60, sync: 0 }],
    prog: { text: 'i7 VI7 VII7 v7', bars: 1 } };
  const T = song.tracks, [DR, BA, KE, PA, TX, LE, SI] = [0, 1, 2, 3, 4, 5, 6];
  // the keys sit under the lead and the choir; the carriers come in over 9 ms; the tine (the modulators) a gentle bell,
  // not a click: less of it and less with velocity; the top a little darker
  {
    const P = T[KE].patch;
    P.ops.forEach((o, k) => {
      if (k === 1 || k === 3) o.env.a = 9;                        // carriers (algorithm 2: A into B, C into D)
      else { o.level = Math.round(o.level * 0.6); o.vel = Math.round(o.vel * 0.55); }
    });
    P.cut = 92;
  }
  // the pad plays a cube (docs/STELLATE88.md 14.4): its TABLE operator reads the ANALOG CUBE (X saw > square > triangle,
  // Y the resonant filter open > half > closed, Z the pulse width), and each two-bar chord walks a path through it and
  // back (BACK AND FORTH): saw > hollow > soft > hollow > saw. A TABLE Y lane on SWELL closes the filter over the four
  // bars. One voice on the cube, not a unison of four: the budget's choice (two chords of three, one ringing into the
  // next, take 48 slots, not 102)
  {
    const P = T[PA].patch, A = P.ops[0];
    Object.assign(A, { table: 'ANALOG CUBE', pos: 0, posY: 0, posZ: 0, unison: 1,
      morph: { on: 1, from: { x: 0, y: 18, z: 64 }, loop: 2,
        stages: [{ x: 58, y: 40, z: 22, time: 0, sync: 4 }, { x: 112, y: 70, z: 96, time: 0, sync: 4 }] } });
    A.level = 80; P.ops[2].level = 22; P.cut = 88;
    P.mod[0] = { src: 0, dst: 0, amt: 0 };                       // no MOD ENV jump along X on the attack (the path does it)
    P.mod[1] = { src: 2, dst: 5, amt: 10 };                       // LFO 1 drifts X a little
  }
  // the lead (Paul: "the lead on river sounds like an angry baby"): a saw pair a little apart, a triangle an octave
  // under, a touch of FM for warmth, a darker filter that blooms a little on each note, a 5 Hz vibrato of 12 cents that
  // comes in after half a second, a short glide only between notes played legato
  {
    const R = r => [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5, 4].indexOf(r), env = (a, d, s2, r) => ({ a, d, s: s2, r });
    const O = (o) => opV2(Object.assign({ type: 'OSC', wave: 0, pos: 0, ratio: R(1), fine: 0, fixed: 0, hz: 440, level: 100, fb: 0, unison: 1, detune: 12, pan: 0, pw: 50, bend: 0,
      sample: '', rrMode: 1, slice: -1, start: 0, rev: 0, keytrack: 1, vel: 40 }, o));
    const P = T[LE].patch;
    Object.assign(P, { name: 'RIVER LEAD', algo: 5, filter: 2, cut: 86, res: 10, drive: 6, keytrack: 45, fenv: 0, glide: 35, glideMode: 1, width: 55,
      menv: env(15, 600, 25, 400), panMode: 0 });
    P.ops = [O({ wave: 0, ratio: R(1), level: 16, env: env(10, 700, 30, 350), vel: 30 }),
      O({ wave: 2, unison: 2, detune: 7, level: 63, env: env(22, 1200, 80, 380) }),
      O({ wave: 1, ratio: R(0.5), level: 34, env: env(22, 1200, 85, 380) }),
      O({ type: 'OFF', level: 100, env: env(2, 400, 80, 300) })];
    P.lfo = [{ shape: 0, rate: Math.round(127 / 12 * Math.log2(5.2 / 0.02)), sync: 0, delay: 500, retrig: 1, uni: 0 }, P.lfo[1]];
    P.mod = [{ src: 2, dst: 1, amt: 0.5 }, { src: 1, dst: 2, amt: 12 }, { src: 0, dst: 0, amt: 0 }, { src: 0, dst: 0, amt: 0 }, { src: 0, dst: 0, amt: 0 }, { src: 0, dst: 0, amt: 0 }];
    T[LE].sends = [30, 35, 18];
  }
  const D = 50;
  // ---- DRUMS: the kit's kick, snare and hats, the PERC kit's conga, bongo and shaker, the gong. The two kits' notes onto
  // the eight pads (the clap and the metal hit go; the agogo, claves and log drum play on the bongo and the conga)
  const DRUM_PAD = [0, 1, 2, 3, -1, 4, -1, 7], PERC_PAD = [4, 5, 6, 5, 4, 5, 6, 6];
  const percTrim = Math.round(20 * Math.log10((PE.level || 80) / (D0.level || 100)) * 10) / 10;
  const pk = n => Object.assign(patchV2(PE.kit.find(p => p.name === n)), { gain: percTrim });
  // the gong is percussion and colour, not a part (Paul: "mixed so that it sounds musical and atonal, not percussive, and
  // throws off the mix"): its recording is cut off 17 dB down at 2 s, so it decays to silence inside that (a strike, then
  // its ring), 6 dB lower, its lows cleared under the bass (HIGH 12 at about 120 Hz), and tuned: its pitch centre is
  // 142.1 Hz (C#3 and 43 cents: measured), 57 cents up to D, the song's root
  const gong = patchV2(D0.kit[7]);
  Object.assign(gong, { filter: 4, cut: 34, res: 0, keytrack: 0 });
  Object.assign(gong.ops[0], { level: 50, fine: 57, env: { a: 0, d: 1500, s: 0, r: 750 } });
  T[DR].kit = [0, 1, 2, 3].map(k => patchV2(D0.kit[k])).concat([pk('CONGA'), pk('BONGO'), pk('SHAKER'), gong]);
  const remap = (notes, map) => notes.map(x => Object.assign(clone(x), { n: map[x.n] })).filter(x => x.n >= 0);
  const tile = (notes, len, n) => { const out = []; for (let k = 0; k < n; ++k) for (const x of notes) out.push(Object.assign(clone(x), { s: x.s + k * len })); return out; };
  const dp = name => D0.patterns.find(p => p.name === name).notes, groove = remap(PE.patterns.find(p => p.name === 'GROOVE').notes, PERC_PAD);
  const BUILD = [N(0, 0), N(4, 0), N(8, 0), N(12, 0), ...[0, 2, 4, 6, 8, 10, 12, 14].map(k => N(k, 1, 1, 60 + k * 2)), ...[8, 9, 10, 11, 12, 13, 14, 15].map(k => N(k, 1, 1, 80 + k * 2))];
  const CHORUS = [N(0, 0), N(8, 0), N(10, 0, 1, 80), N(4, 1), N(12, 1), ...[0, 4, 8, 12].map(k => N(k, 2, 1, 90)), ...[2, 6, 10, 14].map(k => N(k, 3, 2, 80)), N(15, 2, 1, 60, { r: 2 })];
  const END = [N(0, 0, 1, 110, { a: 1 }), N(0, 7, 1, 90), N(0, 3, 1, 100)];
  const noGong = notes => notes.filter(x => x.n !== 7); // (the gong only where a phrase starts: below)
  const two = notes => tile(remap(notes, DRUM_PAD), 16, 2);
  T[DR].patterns = [
    pat('INTRO', 32, noGong(two(dp('SPARSE'))).concat(groove, [N(0, 7, 1, 80)])),
    pat('VERSE', 32, two(dp('BEAT')).concat(groove)),
    pat('BUILD', 64, tile(BUILD, 16, 4).concat([N(63, 7, 1, 70)])),
    pat('CHORUS', 32, tile(CHORUS, 16, 2).concat(groove)),
    pat('VERSE 2', 32, two(dp('BEAT'))),
    pat('SEVENS', 16, []),
    pat('PEAK', 32, tile(CHORUS, 16, 2)),
    pat('TAIL', 64, groove.concat(groove.map(x => Object.assign(clone(x), { s: x.s + 32 }))).concat(END.map(x => Object.assign(x, { s: x.s + 48 })))),
  ];
  // ---- BASS, KEYS, LEAD: the riff, the pulse into the chorus, the held root; the keys pushed for the peak; the lead's
  // answer and its hook up an octave
  T[BA].patterns.push(pat('PULSE', 64, [38, 34, 36, 33].flatMap((r, b) => [0, 2, 4, 6, 8, 10, 12, 14].map((k, i) => N(b * 16 + k, i === 7 ? r + 12 : r, 1, 84 + i * 4)))));
  T[BA].patterns.push(pat('HOLD', 16, [N(0, D - 12, 16, 85)]));
  const ch = (s0, notes, l, v) => notes.map(n => N(s0, n, l, v || 85));
  const CH = [[62, 65, 69, 72], [58, 62, 65, 69], [60, 64, 67, 71], [57, 60, 64, 67]];
  T[KE].patterns.push(pat('PUSH', 64, CH.flatMap((c, i) => [...ch(i * 16, c, 3, 95), ...ch(i * 16 + 6, c, 2, 75), ...ch(i * 16 + 10, c, 4, 85)])));
  T[LE].patterns.push(pat('ANSWER', 32, [N(4, 69, 2), N(6, 72, 2), N(8, 74, 6), N(16, 72, 2), N(18, 69, 2), N(20, 67, 4), N(26, 65, 2), N(28, 62, 4)]));
  T[LE].patterns.push(pat('HOOK HIGH', 32, T[LE].patterns[0].notes.map(n => Object.assign(clone(n), { n: n.n + 12 }))));
  // ---- SINGER: its verse and its last line; and (sound 1, from the breakdown to the peak) the gated SUPERSAW's chords
  T[SI].patterns.push(pat('LAST LINE', 64, [N(0, 62, 3), N(4, 62, 2), N(6, 65, 2), N(8, 69, 10), N(32, 67, 3), N(36, 65, 3), N(40, 62, 20)]));
  T[SI].patterns.push(pat('GATED', 64, CH.flatMap((c, i) => c.map(n => N(i * 16, n, 16, 80)))));
  // ---- TEXTURE: the drips (an echo mangle on them); and (sound 1, in the builds) the riser
  T[TX].mangles = manglesOf('Note echo');
  T[TX].patterns.push(pat('RISE', 64, [N(0, 62, 64, 90)]));
  // ---- CHOIR: the chorus lines and the breakdown's ooh
  const CHOIR = T.length;
  T.push(track(CHOIR, { name: 'CHOIR', color: 'PINK', mode: 0, patch: patchOf('Soprano quartet, sung'), lyric: 'river carry me home oh', level: 78, sends: [50, 10, 25], pan: 0 }));
  T[CHOIR].patterns.push(pat('CHORUS A', 64, [N(0, 69, 12, 90), N(16, 70, 6, 85), N(24, 74, 6, 92), N(32, 72, 14, 95), N(48, 69, 12, 80)]));
  T[CHOIR].patterns.push(pat('CHORUS B', 64, [N(0, 65, 12, 90), N(16, 74, 6, 88), N(24, 70, 6, 85), N(32, 76, 14, 98), N(48, 72, 14, 85)]));
  T[CHOIR].patterns.push(pat('OOH', 64, [N(0, 62, 30, 70), N(32, 64, 30, 70)]));
  // the form: 96 bars at 104 BPM, three and a half minutes
  const clips = [], put = clipper(clips);
  const P_ = { INTRO: 0, VERSE: 1, BUILD: 2, CHORUS: 3, VERSE2: 4, SEVENS: 5, PEAK: 6, TAIL: 7 };
  // intro: the pad and the drips, the drums and perc from bar 4 with the choir's ooh
  put(PA, 0, 8, 0); put(TX, 0, 8, 0); put(DR, 4, 4, P_.INTRO); put(CHOIR, 4, 4, 2);
  // verse 1: the groove (its fill a SUB, bar 23); the keys come in halfway, the singer at bar 16
  put(DR, 8, 16, P_.VERSE); put(BA, 8, 16, 0); put(PA, 8, 16, 0); put(KE, 16, 8, 0); put(SI, 16, 8, 0); put(TX, 8, 8, 0);
  // build 1: the snare rolls, the bass pulses, the riser (TEXTURE's sound 1)
  put(DR, 24, 4, P_.BUILD); put(BA, 24, 4, 1); put(KE, 24, 4, 0); put(PA, 24, 4, 0); put(TX, 24, 4, 1);
  // chorus 1: the choir sings, the hook answers
  put(DR, 28, 16, P_.CHORUS); put(BA, 28, 16, 0); put(KE, 28, 16, 0); put(PA, 28, 16, 0);
  for (let b = 28; b < 44; b += 8) { put(CHOIR, b, 4, 0); put(CHOIR, b + 4, 4, 1); }
  put(LE, 36, 8, 0);
  // verse 2: the singer and the lead's answer, the perc in sevens against the bar
  put(DR, 44, 16, P_.VERSE2); put(BA, 44, 16, 0); put(KE, 44, 16, 0); put(PA, 44, 16, 0); put(SI, 44, 16, 0); put(LE, 52, 8, 1); put(TX, 44, 16, 0);
  // the breakdown: no drums, no bass; the gated pad (SINGER's sound 1), the choir's ooh, the drips, the sevens
  put(SI, 60, 8, 2); put(CHOIR, 60, 8, 2); put(TX, 60, 8, 0); put(DR, 64, 4, P_.SEVENS); put(BA, 64, 4, 2);
  // build 2
  put(DR, 68, 4, P_.BUILD); put(BA, 68, 4, 1); put(SI, 68, 4, 2); put(TX, 68, 4, 1); put(KE, 68, 4, 0);
  // the peak: everyone; the keys pushed, the hook up high, the sevens
  put(DR, 72, 16, P_.PEAK); put(BA, 72, 16, 0); put(KE, 72, 16, 1); put(PA, 72, 16, 0); put(SI, 72, 16, 2); put(LE, 72, 16, 2); put(TX, 72, 16, 0);
  for (let b = 72; b < 88; b += 8) { put(CHOIR, b, 4, 0); put(CHOIR, b + 4, 4, 1); }
  // the outro: the groove thins and stops; the singer's last line
  put(DR, 88, 4, P_.INTRO); put(DR, 92, 4, P_.TAIL); put(BA, 88, 4, 2); put(PA, 88, 8, 0); put(SI, 88, 4, 1); put(TX, 88, 8, 0); put(CHOIR, 92, 4, 2);
  song.clips = clips; song.loop = [0, 96];
  const on = (...ts) => T.map((_, t) => ts.includes(t) ? 1 : 0);
  const pats = o => T.map((_, t) => o[t] || 0);
  song.scenes = [
    { name: 'INTRO', pats: pats({ [DR]: P_.INTRO, [CHOIR]: 2 }), on: on(DR, PA, TX, CHOIR), color: 'SKY' },
    { name: 'VERSE', pats: pats({ [DR]: P_.VERSE }), on: on(DR, BA, KE, PA, SI, TX), color: 'GREEN' },
    { name: 'BUILD', pats: pats({ [DR]: P_.BUILD, [BA]: 1, [TX]: 1 }), on: on(DR, BA, KE, PA, TX), color: 'YELLOW' },
    { name: 'CHORUS', pats: pats({ [DR]: P_.CHORUS }), on: on(DR, BA, KE, PA, LE, CHOIR), color: 'ORANGE' },
    { name: 'VERSE 2', pats: pats({ [DR]: P_.VERSE2, [LE]: 1 }), on: on(DR, BA, KE, PA, SI, LE, TX), color: 'GREEN' },
    { name: 'BREAKDOWN', pats: pats({ [DR]: P_.SEVENS, [CHOIR]: 2, [BA]: 2, [SI]: 2 }), on: on(SI, CHOIR, TX), color: 'TEAL' },
    { name: 'PEAK', pats: pats({ [DR]: P_.PEAK, [KE]: 1, [LE]: 2, [SI]: 2 }), on: on(DR, BA, KE, PA, LE, SI, TX, CHOIR), color: 'RED' },
    { name: 'OUTRO', pats: pats({ [DR]: P_.INTRO, [BA]: 2, [SI]: 1, [CHOIR]: 2 }), on: on(DR, BA, PA, SI, TX, CHOIR), color: 'PURPLE' },
  ];
  return finish(song);
}
// RIVER's scenes by what they do (Paul: "functional names, not PART A"): the migration cuts the clip grid into scenes
// named PART A, B ...; each is named for the part of the form it starts in (a second scene in the same part: B, C ...),
// and the version 2 file's own scenes, which no section plays, go
function riverNames(song) {
  const FORM = [[0, 'INTRO'], [8, 'VERSE'], [24, 'BUILD'], [28, 'CHORUS'], [44, 'VERSE 2'], [60, 'BREAKDOWN'], [68, 'BUILD 2'], [72, 'PEAK'], [88, 'OUTRO']];
  const used = new Set(song.sections.map(x => x.scene)), named = new Map(), count = {};
  let bar = 0;
  song.sections.forEach(x => {
    if (!named.has(x.scene)) {
      const part = FORM.filter(f => f[0] <= bar).pop()[1];
      count[part] = (count[part] || 0) + 1;
      named.set(x.scene, count[part] > 1 ? (part + ' ' + ' ABCDEFGH'[count[part]]).slice(0, 16) : part);
    }
    bar += x.bars * (x.repeat || 1);
  });
  song.scenes = song.scenes.filter(sc => used.has(sc.id));
  song.scenes.forEach(sc => { sc.name = named.get(sc.id); });
  song.curScene = 0;
}
// RIVER after the engine's migration (version 3): what version 2 cannot say. The track sounds and where they change; the drum
// fills and a bass turnaround as SUBs; the perc's sevens as EUCLID mangles; inserts, EQs and lanes, so the sections build
function riverPost(song) {
  riverNames(song);
  const T = song.tracks, tr = n => T.find(t => t.name === n), at = (t, name) => t.patterns.find(p => p.name === name);
  const ti = n => T.findIndex(t => t.name === n);
  const NN = (s, n, l, v, o) => Object.assign({ s, n, l: l || 1, v: v || 100, p: 100, c: 0, r: 1, o: 0 }, o || {});
  const lane = (dst, vals, play) => ({ dst, vals, play: play || 'LOOP', on: 1 });
  const ramp = (len, a, b) => Array.from({ length: len }, (_, i) => Math.round(a + (b - a) * i / Math.max(1, len - 1)));
  const dB = (a, b) => Math.round(20 * Math.log10(a / b) * 10) / 10;
  // ---- the sounds: the riser on TEXTURE, the gated SUPERSAW on SINGER, each at its own level against the track's
  const DR = tr('DRUMS'), BA = tr('BASS'), KE = tr('KEYS'), PA = tr('PAD'), TX = tr('TEXTURE'), LE = tr('LEAD'), SI = tr('SINGER'), CH = tr('CHOIR');
  // the budget's choices (section 22: the peak asks the most of the pool): the gated SUPERSAW with three and three saws, not
  // seven and five, its release under the gate's own (a chord no longer rings under the next); the choir three singers
  const riser = patchOf('Riser'), saw = patchOf('Supersaw');
  saw.ops[0].unison = 3; saw.ops[1].unison = 3; saw.ops[0].level = 75; saw.ops[1].level = 34; // (three saws were always louder here than seven)
  saw.ops.forEach(o => { if (o.env) o.env.r = Math.min(o.env.r, 250); });
  saw.name = 'GATE SAW';
  riser.gain = Math.round(((riser.gain || 0) + dB(60, 70)) * 10) / 10;
  saw.gain = Math.round(((saw.gain || 0) + dB(64, 82)) * 10) / 10;
  TX.sounds = [{ name: 'RISER', patch: riser }];
  SI.sounds = [{ name: 'GATE PAD', patch: saw }];
  // where they change: the sections that play the riser or the gated chords, and back where the track's own plays
  const scene = x => song.scenes.find(q => q.id === x.scene);
  const progFor = (t, want) => { let now = 0; song.sections.forEach(x => { const p = scene(x).pats[t], v = p >= 0 ? want(T[t].patterns[p].name) : -1; if (v >= 0 && v !== now) { x.pc = (x.pc || []).concat(Array(Math.max(0, t + 1 - (x.pc || []).length)).fill(-1)); x.pc[t] = v; now = v; } }); };
  progFor(ti('TEXTURE'), n => n === 'RISE' ? 1 : 0);
  progFor(ti('SINGER'), n => n === 'GATED' ? 1 : 0);
  // the gate is the singer track's first insert, open only where the gated chords play (INSERT 1 MIX); its sends there
  // are the gated pad's (SEND A, SEND B)
  SI.inserts = insertsOf('Trance gate').map(x => Object.assign(x, { mix: 0 })).concat(insertsOf('Vocal leveller'));
  const gated = at(SI, 'GATED');
  gated.lanes = [lane('INSERT 1 MIX', Array(64).fill(127)), lane('SEND A', Array(64).fill(38)), lane('SEND B', Array(64).fill(32))];
  // ---- DRUMS: the fill (the old FILL's kick and snare, and the gong) on the eighth time round, as SUBs over the second
  // bar; the sevens as EUCLID mangles against the bar (conga on 0 and 3, bongo on 2 and 5, the shaker on 6 of each 7)
  const fill = [NN(0, 0), NN(4, 1), NN(8, 0), NN(12, 1, 1, 90, { r: 3 }), NN(13, 1, 1, 70), NN(14, 1, 1, 85, { r: 2 }), NN(15, 1)];
  const fillSubs = () => [{ s: 16, len: 16, lo: 0, hi: 3, sel: 0, vars: [{ rep: 7, notes: [] }, { rep: 1, notes: fill }] },
    { s: 16, len: 1, lo: 7, hi: 7, sel: 0, vars: [{ rep: 7, notes: [] }, { rep: 1, notes: [NN(0, 0, 1, 80)] }] }];
  ['VERSE', 'CHORUS', 'VERSE 2', 'PEAK'].forEach(n => { at(DR, n).subs = fillSubs(); });
  const euclid = (note, hits, rot, vel) => ({ type: 'EUCLID', on: 1, p: { steps: 7, hits, rot, note, vel, accent: 0, len: 1 } });
  const sevens = () => [euclid(4, 2, 0, 100), euclid(5, 2, 5, 90), euclid(6, 1, 1, 70)];
  ['VERSE 2', 'SEVENS', 'PEAK'].forEach(n => { at(DR, n).mangles = sevens(); });
  // the builds: the drums' low end comes back as the bars go (EQ LOW), the snare roll brightening (EQ HIGH)
  at(DR, 'BUILD').lanes = [lane('EQ LOW', ramp(64, 22, 64)), lane('EQ HIGH', ramp(64, 56, 84))];
  // the gong: on the first bar of every other loop of the intro (a SUB: it, then nothing), and thrown into the hall where
  // it strikes (SEND A up for a beat, then back to the kit's own), so it blooms behind the band
  const intro = at(DR, 'INTRO'), tail = at(DR, 'TAIL'), hall = Math.round(DR.sends[0] * 127 / 100);
  intro.subs = [{ s: 0, len: 1, lo: 7, hi: 7, sel: 0, vars: [{ rep: 1, notes: [] }, { rep: 1, notes: [] }] }]; // (the shown variant: the strike; the second a rest)
  const throwAt = (len, at) => Array.from({ length: len }, (_, i) => at.some(s => i >= s && i < s + 4) ? 90 : hall);
  intro.lanes = [lane('SEND A', throwAt(32, [0]))];
  tail.lanes = [lane('SEND A', throwAt(64, [48]))];
  DR.inserts = insertsOf('Bus glue').concat(insertsOf('More attack'));
  // ---- BASS: a turnaround up to the root at the end of the riff, every fourth time round
  const D = 50, riff = at(BA, 'RIFF');
  riff.subs = [{ s: 24, len: 8, lo: D - 14, hi: D + 5, sel: 0, vars: [{ rep: 3, notes: [] }, { rep: 1, notes: [NN(0, 7, 1, 100), NN(2, 9, 1, 90), NN(3, 11, 1, 90), NN(4, 12, 2, 105), NN(6, 14, 2, 110, { a: 1 })] }] }];
  BA.inserts = insertsOf('Bass leveller');
  BA.eq = Object.assign(M.EQ_DEFAULTS(), { low: 72, mid: 58, midF: 40 });
  // ---- KEYS: the pushed chords open up over the peak's four bars (CUTOFF); a little low cut under the pad
  at(KE, 'PUSH').lanes = [lane('CUTOFF', ramp(64, 78, 112))];
  KE.eq = Object.assign(M.EQ_DEFAULTS(), { low: 50 });
  // ---- PAD: the cube's filter closes over the swell (TABLE Y); its lows out of the bass's way
  at(PA, 'SWELL').lanes = [lane('TABLE Y', ramp(64, 52, 82))];
  PA.eq = Object.assign(M.EQ_DEFAULTS(), { low: 44, high: 70 });
  // ---- TEXTURE: the riser's filter opens over its four bars
  at(TX, 'RISE').lanes = [lane('CUTOFF', ramp(64, 40, 124))];
  // ---- LEAD: echo throws at the hook's phrase ends (SEND B)
  const throws = Array.from({ length: 32 }, (_, i) => i >= 14 && i < 16 || i >= 28 ? 96 : 44);
  at(LE, 'HOOK').lanes = [lane('SEND B', throws)];
  at(LE, 'HOOK HIGH').lanes = [lane('SEND B', throws), lane('CUTOFF', ramp(32, 96, 112))];
  // ---- CHOIR: the breakdown's ooh swells in and back (LEVEL, from the track's own level), a level the choir holds
  // (VOCAL LEVEL); its air a little brighter
  const lv = Math.round(CH.level * 127 / 100);
  at(CH, 'OOH').lanes = [lane('LEVEL', Array.from({ length: 64 }, (_, i) => Math.round(lv * (0.55 + 0.45 * Math.sin(Math.PI * i / 63)))))];
  CH.inserts = insertsOf('Vocal leveller');
  CH.patch.ops[0].choir = 3; CH.patch.name = 'CHOIR 3';
  CH.eq = Object.assign(M.EQ_DEFAULTS(), { low: 52, high: 72 });
  return song;
}

// ======================================================================= ACID JAM
function acidJam() {
  const kit = kitOf('Boom kit'), k909 = kitOf('Club kit');
  kit[3] = k909[3]; kit[4] = k909[4]; kit[7] = k909[7];   // CLUB hats and ride over the BOOM kit
  const T = [
    track(0, { name: 'DRUMS', mode: 3, kit, level: 96, sends: [8, 0, 0] }),
    track(1, { name: 'ACID', color: 'ORANGE', mode: 1, patch: patchOf('Acid bass'), level: 86, sends: [10, 30, 0], inserts: insertsOf('Tape drive') }),
    track(2, { name: 'SCREAM', color: 'YELLOW', mode: 1, patch: patchOf('Screaming acid bass'), level: 70, sends: [15, 40, 0], mangles: manglesOf('Acid line') }),
    track(3, { name: 'BOOM SUB', color: 'GREEN', mode: 1, patch: patchOf('Boom sub bass'), level: 82 }),
    track(4, { name: 'STAB', color: 'PURPLE', mode: 0, patch: patchOf('Rave chord stab'), level: 64, sends: [25, 35, 0] }),
  ];
  const lanes = (spec, len = 16) => { const out = []; Object.entries(spec).forEach(([k, s]) => s.split('').forEach((c, i) => { if (c !== '.' && i < len) out.push(N(i, 'KSCHOTRB'.indexOf(k), 1, c === 'X' ? 122 : k === 'H' ? 78 : 104, c === 'X' ? { a: 1 } : {})); })); return out; };
  T[0].patterns = [pat('KICK HAT', 16, lanes({ K: 'x...x...x...x...', H: '..x...x...x...x.' })),
    pat('FULL', 16, lanes({ K: 'x...x...x...x...', C: '....x.......x...', H: 'x.X.x.X.x.X.x.X.', O: '..x.......x...x.', B: 'x...............' })),
    pat('ROLL', 16, lanes({ K: 'x...x...x...x...', S: '........xxxxXXXX', H: 'x.x.x.x.x.x.x.x.' })),
    pat('BREAK', 16, lanes({ H: 'x.x.x.x.x.x.x.x.', O: '..............x.', R: '...x..x....x..x.' }))];
  // the acid line: C minor, slides (g) into notes run legato, accents (a) on the push
  const C = 36, A = (s, n, l, g, a) => N(s, C + n, l || 1, a ? 120 : 96, Object.assign(g ? { g: 1 } : {}, a ? { a: 1 } : {}));
  T[1].patterns = [pat('SQUELCH', 16, [A(0, 0, 1, 0, 1), A(2, 12), A(3, 0, 2, 1), A(5, 3, 1, 0, 1), A(6, 0, 2, 1), A(8, 7, 1, 0, 1), A(10, 10, 1), A(11, 12, 2, 1), A(13, 0, 1, 0, 1), A(14, 15, 2, 1)],
    { dst: 1, vals: Array.from({ length: 16 }, (_, k) => 30 + k * 4) }),
    pat('ANSWER', 32, [A(0, 0, 1, 0, 1), A(1, 0), A(3, 12, 2, 1, 1), A(6, 10, 1, 1), A(8, 7, 2, 0, 1), A(11, 3, 1), A(12, 5, 2, 1), A(14, 7, 2, 1, 1),
      A(16, 0, 1, 0, 1), A(18, 0), A(19, 15, 2, 1, 1), A(22, 12, 1, 1), A(24, 10, 3, 1), A(27, 7, 1, 1, 1), A(28, 3, 2), A(30, 2, 2, 1)],
    { dst: 1, vals: Array.from({ length: 32 }, (_, k) => 40 + Math.round(45 * Math.sin(k / 32 * Math.PI))) })];
  T[2].patterns = [pat('SEED', 16, [A(0, 12, 1, 0, 1), A(4, 24, 2, 1), A(8, 19, 1, 0, 1), A(12, 22, 3, 1)])];
  T[3].patterns = [pat('SUB', 16, [N(0, C - 12 + 12, 3, 110), N(6, C, 1, 90), N(8, C, 3, 105), N(14, C + 3, 2, 90, { g: 1 })])];
  T[4].patterns = [pat('STABS', 32, [[0, 0], [3, 0], [10, 0], [16, 1], [19, 1], [26, 1]].flatMap(([s, w]) => (w ? [58, 63, 67] : [60, 63, 67]).map(n => N(s, n, 2, 100))))];
  const clips = [], put = clipper(clips);
  put(0, 0, 8, 0); put(1, 0, 16, 0);
  put(0, 8, 7, 1); put(0, 15, 1, 2); put(3, 8, 24, 0);
  put(0, 16, 16, 1); put(1, 16, 16, 1); put(2, 16, 16, 0); put(4, 24, 8, 0);
  put(0, 32, 4, 3); put(1, 32, 4, 0);
  put(0, 36, 11, 1); put(0, 47, 1, 2); put(1, 36, 12, 1); put(2, 36, 12, 0); put(3, 36, 12, 0); put(4, 36, 12, 0);
  const song = { name: 'ACID JAM', bpm: 128, swing: 54, swingDiv: 16, key: 0, scale: 'MINOR', tracks: T, clips, loop: [0, 48],
    fx: [fxOf('Drum room'), fxOf('Dotted-eighth echo'), fxOf('Jet flanger')], prog: { text: 'i', bars: 1 },
    scenes: [{ name: 'KICK+ACID', pats: [0, 0, 0, 0, 0], on: [1, 1, 0, 0, 0], color: 'ORANGE' }, { name: 'SUB', pats: [1, 0, 0, 0, 0], on: [1, 1, 0, 1, 0], color: 'GREEN' },
      { name: 'FULL ACID', pats: [1, 1, 0, 0, 0], on: [1, 1, 1, 1, 1], color: 'RED' }, { name: 'BREAK', pats: [3, 0, 0, 0, 0], on: [1, 1, 0, 0, 0], color: 'TEAL' }] };
  return finish(song);
}

// ======================================================================= TRANCE GATE
function tranceGate() {
  const T = [
    track(0, { name: 'DRUMS', mode: 3, kit: kitOf('Club kit'), level: 94, sends: [10, 0, 0] }),
    track(1, { name: 'BASS', color: 'ORANGE', mode: 1, patch: patchOf('Fat saw bass'), level: 84, sends: [0, 0, 0],
      eq: { on: 1, low: 51.2, lowF: 49.8, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 } }), // the sub under 70 Hz left to the kick, -3 dB (ROOM's work, cut in round 12)
    track(2, { name: 'GATE PAD', color: 'TEAL', mode: 0, patch: patchOf('Supersaw'), level: 76, sends: [35, 30, 20], inserts: insertsOf('Trance gate') }),
    track(3, { name: 'LEAD', color: 'GREEN', mode: 1, patch: patchOf('Saw lead'), level: 70, sends: [35, 40, 0] }),
    track(4, { name: 'RISER', color: 'SKY', mode: 0, patch: patchOf('Riser'), level: 58, sends: [40, 20, 0] }),
    track(5, { name: 'CHOIR', color: 'PINK', mode: 0, patch: patchOf('Wide choir, sung'), lyric: 'ooh ah ooh ah', level: 62, sends: [60, 20, 20] }),
  ];
  const lanes = spec => { const out = []; Object.entries(spec).forEach(([k, s]) => s.split('').forEach((c, i) => { if (c !== '.') out.push(N(i, 'KSCHOTRB'.indexOf(k), 1, c === 'X' ? 120 : k === 'H' ? 76 : 104)); })); return out; };
  T[0].patterns = [pat('FLOOR', 16, lanes({ K: 'x...x...x...x...', C: '....x.......x...', O: '..x...x...x...x.', H: 'xxxxxxxxxxxxxxxx' })),
    pat('INTRO', 16, lanes({ K: 'x...x...x...x...', H: '..x...x...x...x.' })), pat('ROLL', 16, lanes({ K: 'x...x...x...x...', S: 'x.x.x.x.xxxxXXXX' }))];
  // A minor: i VI III VII (Am F C G); the bass on the offbeats, the pad a chord a bar, gated
  const roots = [45, 41, 48, 43], chords = [[57, 60, 64, 69], [57, 60, 65, 69], [55, 60, 64, 67], [55, 59, 62, 67]];
  T[1].patterns = [pat('OFFBEAT', 64, roots.flatMap((r, i) => [2, 6, 10, 14].map(k => N(i * 16 + k, r - 12 + 12, 2, 100))))];
  T[2].patterns = [pat('CHORDS', 64, chords.flatMap((c, i) => c.map(n => N(i * 16, n, 16, 90))))];
  T[3].patterns = [pat('THEME', 64, [N(0, 76, 4), N(4, 72, 2), N(6, 74, 2), N(8, 76, 6), N(16, 77, 4), N(20, 76, 2), N(22, 72, 2), N(24, 69, 6), N(32, 72, 4), N(36, 76, 4), N(40, 79, 6), N(48, 74, 6), N(56, 71, 6)])];
  T[4].patterns = [pat('RISE', 64, [N(0, 57, 64, 90)])];
  T[5].patterns = [pat('AAH', 64, chords.map((c, i) => N(i * 16, c[3] + 12, 15, 80)))];
  const clips = [], put = clipper(clips);
  put(2, 0, 8, 0); put(0, 4, 4, 1);
  put(0, 8, 15, 0); put(0, 23, 1, 2); put(1, 8, 16, 0); put(2, 8, 16, 0); put(5, 16, 8, 0);
  put(2, 24, 8, 0); put(5, 24, 8, 0); put(4, 28, 4, 0); put(0, 28, 4, 2);
  put(0, 32, 16, 0); put(1, 32, 16, 0); put(2, 32, 16, 0); put(3, 32, 16, 0); put(5, 32, 16, 0);
  put(2, 48, 4, 0);
  const song = { name: 'TRANCE GATE', bpm: 138, swing: 50, swingDiv: 16, key: 9, scale: 'MINOR', tracks: T, clips, loop: [0, 52],
    fx: [fxOf('Big hall'), fxOf('Eighth ping-pong'), fxOf('Ensemble chorus')], prog: { text: 'i VI III VII', bars: 1 },
    scenes: [{ name: 'GATE', pats: [1, 0, 0, 0, 0, 0], on: [0, 0, 1, 0, 0, 0], color: 'TEAL' }, { name: 'FLOOR', pats: [0, 0, 0, 0, 0, 0], on: [1, 1, 1, 0, 0, 1], color: 'GREEN' },
      { name: 'BREAK', pats: [2, 0, 0, 0, 0, 0], on: [0, 0, 1, 0, 1, 1], color: 'SKY' }, { name: 'PEAK', pats: [0, 0, 0, 0, 0, 0], on: [1, 1, 1, 1, 0, 1], color: 'RED' }] };
  return finish(song);
}

// ======================================================================= CHOIR: a hymn in four parts
function choir() {
  // F major, 72 BPM: soprano, alto, tenor, bass, each its own singer, the same words in the same rhythm
  const words = 'glory be to the light and the river of night we sing and the morning comes home';
  const parts = [['SOPRANO', 3, 'PINK'], ['ALTO', 2, 'PURPLE'], ['TENOR', 1, 'SKY'], ['BASS', 0, 'TEAL']];
  // the chorale: [step, length, S, A, T, B], four bars of half notes and quarters a phrase, two phrases
  const H = [
    [0, 8, 69, 65, 60, 53], [8, 4, 70, 65, 62, 50], [12, 4, 72, 65, 57, 53], [16, 8, 72, 67, 60, 48], [24, 8, 70, 67, 64, 48],
    [32, 8, 69, 65, 60, 53], [40, 4, 67, 64, 60, 52], [44, 4, 65, 62, 57, 50], [48, 16, 67, 64, 60, 48],
    [64, 8, 72, 69, 65, 53], [72, 4, 74, 70, 65, 46], [76, 4, 72, 69, 64, 48], [80, 8, 70, 67, 62, 43], [88, 8, 69, 65, 60, 45],
    [96, 8, 67, 62, 58, 46], [104, 4, 69, 65, 60, 48], [108, 4, 67, 64, 58, 48], [112, 16, 65, 60, 57, 41],
  ];
  const T = parts.map(([name, vt, color], i) => {
    const p = patchOf(['Soprano, sung', 'Alto, sung', 'Cantor, sung', 'Bass choir, sung'][i]);
    p.ops[0].choir = 1; p.ops[0].harmony = 0; p.ops[0].voiceType = vt; p.ops[0].env = { a: 60, d: 800, s: 90, r: 500 };
    return track(i, { name, color, mode: 1, patch: p, lyric: words, level: [80, 74, 74, 80][i], pan: [-30, -10, 10, 30][i], sends: [55, 0, 15] });
  });
  T.forEach((t, i) => {
    t.patterns = [pat('VERSE 1', 64, H.filter(h => h[0] < 64).map(h => N(h[0], h[2 + i], h[1] - 1, 88))), pat('VERSE 2', 64, H.filter(h => h[0] >= 64).map(h => N(h[0] - 64, h[2 + i], h[1] - 1, 92)))];
  });
  const organ = track(4, { name: 'ORGAN', color: 'GREEN', mode: 0, patch: patchOf('Church organ, sampled'), level: 50, sends: [60, 0, 0] });
  organ.patterns = [pat('BED', 64, H.filter(h => h[0] < 64).flatMap(h => [h[5] + 12, h[4]].map(n => N(h[0], n, h[1] - 1, 70)))), pat('BED 2', 64, H.filter(h => h[0] >= 64).flatMap(h => [h[5] + 12, h[4]].map(n => N(h[0] - 64, n, h[1] - 1, 70))))];
  T.push(organ);
  const clips = [], put = clipper(clips);
  for (let v = 0; v < 3; ++v) { const b = v * 8; [0, 1, 2, 3].forEach(t => { put(t, b, 4, 0); put(t, b + 4, 4, 1); }); if (v) { put(4, b, 4, 0); put(4, b + 4, 4, 1); } }
  const song = { name: 'CHOIR', bpm: 72, swing: 50, swingDiv: 16, key: 5, scale: 'MAJOR', tracks: T, clips, loop: [0, 24],
    fx: [fxOf('Big hall'), fxOf('Quarter echo'), fxOf('Ensemble chorus')], prog: { text: 'I V I I IV I V I vi V I V7 I IV I I', bars: 1 },
    scenes: [{ name: 'VOICES', pats: [0, 0, 0, 0, 0], on: [1, 1, 1, 1, 0], color: 'PINK' }, { name: 'WITH ORGAN', pats: [0, 0, 0, 0, 0], on: [1, 1, 1, 1, 1], color: 'GREEN' }] };
  return finish(song);
}

// ======================================================================= EUCLID
function euclid() {
  const bj = (steps, hits, rot) => { const out = []; for (let i = 0; i < steps; ++i) out.push(Math.floor((i * hits) / steps) !== Math.floor(((i - 1) * hits) / steps) ? 1 : 0); return out.map((_, i) => out[(i + rot + steps) % steps]); };
  const hitsOn = (steps, hits, rot, pad, v) => bj(steps, hits, rot).map((h, i) => h ? N(i, pad, 1, v - (i % 4 ? 15 : 0)) : null).filter(Boolean);
  const kit = kitOf('Hand drum kit, sampled'), world = kitOf('World kit, sampled');
  const T = [
    track(0, { name: 'KICK 5/16', mode: 3, kit: kitOf('Boom kit'), level: 92, mangles: [{ type: 'EUCLID', on: 0, p: { steps: 16, hits: 5, rot: 0, note: 0, vel: 110, accent: 0, len: 1 } }] }),
    track(1, { name: 'CONGA 7/12', color: 'ORANGE', mode: 3, kit, level: 82, pan: -20, sends: [15, 0, 0], human: 12, mangles: [{ type: 'EUCLID', on: 0, p: { steps: 12, hits: 7, rot: 2, note: 0, vel: 100, accent: 3, len: 1 } }] }),
    track(2, { name: 'SHAKE 9/16', color: 'YELLOW', mode: 3, kit, level: 70, pan: 25, human: 10, mangles: [{ type: 'EUCLID', on: 0, p: { steps: 16, hits: 9, rot: 1, note: 2, vel: 90, accent: 2, len: 1 } }] }),
    track(3, { name: 'WORLD 3/7', color: 'GREEN', mode: 3, kit: world, level: 78, pan: 10, sends: [20, 15, 0], mangles: [{ type: 'EUCLID', on: 0, p: { steps: 7, hits: 3, rot: 0, note: 0, vel: 100, accent: 0, len: 1 } }] }),
    track(4, { name: 'BELL 5/12', color: 'TEAL', mode: 3, kit: world, level: 66, pan: -35, sends: [25, 30, 0], mangles: [{ type: 'EUCLID', on: 0, p: { steps: 12, hits: 5, rot: 0, note: 3, vel: 90, accent: 0, len: 1 } }] }),
    track(5, { name: 'LOG 4/9', color: 'SKY', mode: 0, patch: patchOf('Log drum, sampled'), level: 74, sends: [20, 25, 0], mangles: [{ type: 'EUCLID', on: 0, p: { steps: 9, hits: 4, rot: 1, note: 57, vel: 100, accent: 0, len: 1 } }, { type: 'SCALE', on: 1, p: { how: 0 } }] }),
    track(6, { name: 'BASS 3/8', color: 'PURPLE', mode: 1, patch: patchOf('FM bass'), level: 80, mangles: [{ type: 'EUCLID', on: 0, p: { steps: 8, hits: 3, rot: 0, note: 33, vel: 105, accent: 0, len: 1 } }] }),
  ];
  // the generators baked into patterns (the mangles sit there, off: switch one on to hear it live)
  T[0].patterns = [pat('5 IN 16', 16, hitsOn(16, 5, 0, 0, 110)), pat('4 FLOOR', 16, hitsOn(16, 4, 0, 0, 110))];
  T[1].patterns = [pat('7 IN 12', 12, hitsOn(12, 7, 2, 0, 100).concat(hitsOn(12, 2, 0, 1, 90)))];
  T[2].patterns = [pat('9 IN 16', 16, hitsOn(16, 9, 1, 2, 90).concat(hitsOn(16, 3, 2, 4, 80)))];
  T[3].patterns = [pat('3 IN 7', 7, hitsOn(7, 3, 0, 0, 100).concat(hitsOn(7, 2, 3, 6, 85)))];
  T[4].patterns = [pat('5 IN 12', 12, hitsOn(12, 5, 0, 3, 90))];
  const scale = [57, 60, 62, 64, 67, 69];
  T[5].patterns = [pat('4 IN 9', 9, bj(9, 4, 1).map((h, i) => h ? N(i, scale[(i * 2) % scale.length], 1, 100) : null).filter(Boolean))];
  T[6].patterns = [pat('3 IN 8', 8, bj(8, 3, 0).map((h, i) => h ? N(i, i === 0 ? 33 : 40, 2, 105) : null).filter(Boolean)), pat('5 IN 16', 16, bj(16, 5, 0).map((h, i) => h ? N(i, [33, 36, 40, 33, 43][Math.floor(i / 4) % 5], 2, 100) : null).filter(Boolean))];
  const clips = [], put = clipper(clips);
  put(1, 0, 32, 0); put(3, 4, 28, 0); put(2, 8, 24, 0); put(0, 8, 8, 0); put(6, 8, 8, 0); put(4, 12, 20, 0); put(5, 16, 16, 0); put(0, 16, 16, 1); put(6, 16, 16, 1);
  const song = { name: 'EUCLID', bpm: 112, swing: 50, swingDiv: 16, key: 9, scale: 'PENTA MINOR', tracks: T, clips, loop: [0, 32],
    fx: [fxOf('Drum room'), fxOf('Triplet ping-pong'), fxOf('Ensemble chorus')], prog: { text: 'i', bars: 1 },
    scenes: [{ name: 'CONGAS', pats: Array(7).fill(0), on: [0, 1, 0, 1, 0, 0, 0], color: 'ORANGE' }, { name: 'CIRCLE', pats: Array(7).fill(0), on: [1, 1, 1, 1, 1, 0, 1], color: 'GREEN' },
      { name: 'ALL WHEELS', pats: [1, 0, 0, 0, 0, 0, 1], on: [1, 1, 1, 1, 1, 1, 1], color: 'RED' }] };
  return finish(song);
}

// ======================================================================= the band
function bandSong(genre, seed, name, o) {
  const s = band.build(null, Object.assign({ genre, seed, name }, o || {}));
  return finish(s);
}
function chantBeat() {
  let s = band.build(null, { genre: 'GREGORIAN', seed: 3, name: 'CHANT + BEAT' });
  s = band.addMember(s, { role: 'drums', genre: 'TRIP HOP', track: 'new', seed: 5 });
  s = band.addMember(s, { role: 'bass', genre: 'DUB', track: 'new', seed: 5 });
  return finish(s);
}

function init() {
  const blank = () => Object.assign(patchOf('Init'), { name: 'INIT' }); // (as song.init leaves it)
  const T = [track(0, { name: 'DRUMS', mode: 3, kit: kitOf('Init kit') }), track(1, { name: 'BASS', color: 'ORANGE', mode: 1, patch: blank() }),
    track(2, { name: 'KEYS', color: 'YELLOW', mode: 0, patch: blank() }), track(3, { name: 'LEAD', color: 'GREEN', mode: 1, patch: blank() })];
  T.forEach(t => t.patterns = [pat('A', 16, [])]);
  return finish({ name: 'INIT', bpm: 120, swing: 50, swingDiv: 16, key: 0, scale: 'MINOR', tracks: T, clips: [], loop: [0, 4], scenes: [{ name: 'LOOP', pats: [0, 0, 0, 0], on: [1, 1, 1, 1], color: 'GREEN' }],
    fx: [fxOf('Small hall'), fxOf('Dotted-eighth echo'), fxOf('Ensemble chorus')], prog: { text: 'i', bars: 1 } });
}

// ======================================================================= GENERAL MIDI: THE GM CARD's demo (section 58)
// Five tracks on five of the card's sounds: its drum kit on a POLY track (the GM notes: 36 kick, 38 snare, 42 and
// 46 hats, 49 crash), a fingered bass, a grand piano, strings and a flute. The song asks for the card (machine.gm):
// the screen puts it in when the song loads; without it the tracks are silent. Each sound as Studio::gmPatch writes it.
const GM = JSON.parse(fs.readFileSync(path.join(UI, 'cards', 'gm.json'), 'utf8'));
const gmPatch = p => {
  const pr = p === 128 ? GM.drums : GM.programs[p], pa = clone(patchOf('Init'));
  Object.assign(pa, { name: (p === 128 ? 'GM DRUMS' : 'GM ' + pr.name).slice(0, 24), filter: 0, drive: 0, grit: 0, fenv: 0, bits: 16, rate: 0, crush: 0, age: 0,
    glide: 0, level: 90, gain: 0, panMode: 0 });
  pa.ops = [Object.assign(clone(pa.ops[0]), { type: 'SAMPLE', sample: pr.group, rrMode: 0, slice: -1, start: 0, rev: 0, keytrack: 1, level: 100, vel: 70, unison: 1,
    pan: 0, ratio: 3, fine: 0, env: clone(pr.env) })].concat([1, 2, 3].map(() => M.op({})));
  pa.mod = Array.from({ length: 6 }, () => ({ src: 0, dst: 'OFF', amt: 0 }));
  return pa;
};
function generalMidi() {
  const T = [
    track(0, { name: 'GM DRUMS', mode: 0, patch: gmPatch(128), level: 90, sends: [12, 0, 0] }),
    track(1, { name: 'BASS', color: 'ORANGE', mode: 1, patch: gmPatch(33), level: 86, sends: [0, 0, 0] }),
    track(2, { name: 'PIANO', color: 'YELLOW', mode: 0, patch: gmPatch(0), level: 78, sends: [25, 0, 0] }),
    track(3, { name: 'STRINGS', color: 'TEAL', mode: 0, patch: gmPatch(48), level: 66, sends: [40, 0, 10] }),
    track(4, { name: 'FLUTE', color: 'GREEN', mode: 1, patch: gmPatch(73), level: 74, sends: [35, 20, 0] }),
  ];
  const lanes = (spec, vel) => { const out = []; Object.entries(spec).forEach(([k, st]) => st.split('').forEach((c, i) => { if (c !== '.') out.push(N(i, +k, 1, c === 'X' ? 120 : vel[k] || 100)); })); return out; };
  const V = { 36: 112, 38: 104, 42: 76, 46: 84, 49: 110 };
  T[0].patterns = [pat('GROOVE', 16, lanes({ 36: 'x.....x...x.....', 38: '....x.......x...', 42: 'x.x.x.x.x.x.x...', 46: '..............x.' }, V)),
    pat('CRASH', 16, lanes({ 36: 'x.....x...x.....', 38: '....x.......x...', 42: '..x.x.x.x.x.x...', 46: '..............x.', 49: 'x...............' }, V))];
  // C major: I vi IV V (C Am F G), a chord a bar
  const roots = [36, 33, 41, 43], chords = [[60, 64, 67], [57, 60, 64], [57, 60, 65], [55, 59, 62]];
  T[1].patterns = [pat('LINE', 64, roots.flatMap((r, i) => [N(i * 16, r, 3, 110), N(i * 16 + 6, r, 2, 96), N(i * 16 + 10, r + 7, 2, 100), N(i * 16 + 14, r + 12, 2, 92)]))];
  T[2].patterns = [pat('COMP', 64, chords.flatMap((c, i) => [0, 6, 10].flatMap(k => c.map(n => N(i * 16 + k, n, k ? 3 : 5, k ? 82 : 96)))))];
  T[3].patterns = [pat('PAD', 64, chords.flatMap((c, i) => c.map(n => N(i * 16, n - 12, 16, 84))))];
  T[4].patterns = [pat('TUNE', 64, [N(0, 79, 6), N(6, 76, 2), N(8, 77, 2), N(10, 79, 6), N(16, 81, 6), N(22, 79, 2), N(24, 76, 8), N(32, 77, 4), N(36, 76, 2), N(38, 74, 2),
    N(40, 72, 8), N(48, 74, 6), N(54, 76, 2), N(56, 74, 8)])];
  const clips = [], put = clipper(clips);
  put(2, 0, 4, 0); put(3, 0, 4, 0);
  put(0, 4, 1, 1); put(0, 5, 7, 0); put(1, 4, 8, 0); put(2, 4, 8, 0); put(3, 4, 8, 0); put(4, 8, 4, 0);
  put(0, 12, 1, 1); put(0, 13, 7, 0); put(1, 12, 8, 0); put(2, 12, 8, 0); put(3, 12, 8, 0); put(4, 12, 8, 0);
  put(2, 20, 4, 0); put(3, 20, 4, 0); put(0, 20, 1, 1);
  const song = { name: 'GENERAL MIDI', bpm: 100, swing: 50, swingDiv: 16, key: 0, scale: 'MAJOR', tracks: T, clips, loop: [0, 24], machine: { gm: 1 },
    fx: [fxOf('Small hall'), fxOf('Dotted-eighth echo'), fxOf('Ensemble chorus')], prog: { text: 'I vi IV V', bars: 1 },
    scenes: [{ name: 'KEYS', pats: [0, 0, 0, 0, 0], on: [0, 0, 1, 1, 0], color: 'YELLOW' }, { name: 'BAND', pats: [0, 0, 0, 0, 0], on: [1, 1, 1, 1, 1], color: 'GREEN' }] };
  return finish(song);
}
// (the kit is not a pitched part: its notes stay the GM notes, whatever the chords)
const gmPost = song => { song.tracks[0].follow = 'OFF'; song.machine = Object.assign({}, song.machine || {}, { gm: 1 }); };

// ======================================================================= write: version 4, by the engine's own migration
const S88Engine = require(path.join(UI, 's88engine.js'));
let engine = null;
const toV3 = song => {
  if (song.v >= 3) return song;
  const m = engine, str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  const a = str('adoptFollow'), b = str(JSON.stringify([JSON.stringify(song)]));
  const r = JSON.parse(m.UTF8ToString(m._s88_call(a, b)));
  m._free(a); m._free(b);
  if (!r || r.v !== 4) throw new Error('the engine did not migrate ' + song.name);
  return r;
};
fs.mkdirSync(OUT, { recursive: true });
const idx = [];
const ML = require('./mix_levels.js'); // ---- MXA-88: the songs' track trims and song.mix.gain (tools/levels.json, from build/s88level songs --write)
// every route names its destination (M.destId: an old number as its name; the songs once wrote the numbers, 2026-12-09)
const namedDsts = x => {
  if (Array.isArray(x)) x.forEach(namedDsts);
  else if (x && typeof x === 'object') { if (typeof x.dst === 'number' && 'amt' in x) x.dst = M.destId(x.dst); Object.values(x).forEach(namedDsts); }
};
const write = (file, song0, kind, about, post) => {
  const song = toV3(song0);
  ML.applySongTrims(file, song);
  if (kind !== 'template' && !(song.mix && 'glue' in song.mix && 'tape' in song.mix)) song.mix = Object.assign({ glue: 30, tape: 20 }, song.mix); // (the master these songs were mixed through; a new song has neither)
  if (song.limits && !Object.keys(song.limits).length) delete song.limits; // (none is none)
  if (post) post(song); // (after the engine's migration and adoptFollow: ACID JAM's SUBs, section 19)
  namedDsts(song);
  if (kind !== 'band') band.moveSlots(song, band.BAND_SLOTS); // (written above hall first, as the band writes them: the reverb to C, the chain A B C, 3.1)
  fs.writeFileSync(path.join(OUT, file), JSON.stringify(song));
  const bars = song.sections.reduce((a, x) => a + (x.bars || 1) * (x.repeat || 1), 0), secs = Math.round(bars * 4 * 60 / song.bpm);
  idx.push({ file, name: song.name, kind, about, bpm: song.bpm, bars, length: Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), tracks: song.tracks.length });
  console.log(file.padEnd(22), song.name.padEnd(16), song.tracks.length + ' tracks', bars + ' bars', idx[idx.length - 1].length,
    'follow: ' + song.tracks.map(t => t.follow === 'DEGREE' ? 'D' : t.follow === 'OFF' ? '-' : '?').join(''));
};
(async () => {
engine = await S88Engine({ wasmBinary: fs.readFileSync(path.join(UI, 's88engine.wasm')), print() {}, printErr() {} });
engine._s88_init(48000, 128);
write('river.json', river(), 'demo', 'The demo on eight tracks. D dorian: intro, two verses, a choir chorus, a gated breakdown, a peak and an outro.', riverPost);
// NEW RIVER is written the other way round: its SPL program is the source (ui/spl/songs/new-river.spl, run from an empty
// machine by tools/spl.js, with every command's checks), and the song is what that run leaves
{ const out = path.join(OUT, 'new-river.json');
  require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'spl.js'), path.join(UI, 'spl', 'songs', 'new-river.spl'), out], { stdio: 'pipe' });
  const song = JSON.parse(fs.readFileSync(out, 'utf8'));
  const bars = song.sections.reduce((a, x) => a + (x.bars || 1) * (x.repeat || 1), 0), secs = Math.round(bars * 4 * 60 / song.bpm);
  idx.push({ file: 'new-river.json', name: song.name, kind: 'demo', about: 'The tour of the machine, written in SPL. A sung verse and chorus, a drop into the STELLATE 84, and karaoke on VID.', bpm: song.bpm, bars, length: Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), tracks: song.tracks.length }); }
write('acid-jam.json', acidJam(), 'showcase', 'A BOOM kit with CLUB hats, a sliding acid bass, a second one from the ACID mangle, a sub and rave stabs. SUBs vary the hats and the acid line each time round.', require('./acid_subs.js'));
write('trance-gate.json', tranceGate(), 'showcase', 'A supersaw pad through the TRANCE GATE insert, four on the floor, an offbeat bass and a riser.');
write('choir.json', choir(), 'showcase', 'A hymn for four singers: soprano, alto, tenor and bass.');
write('euclid.json', euclid(), 'showcase', 'Euclidean rhythms against each other: 5 in 16, 7 in 12, 9 in 16, 3 in 7, 5 in 12, 4 in 9, 3 in 8.');
write('band-bossa.json', bandSong('BOSSA', 11, 'BOSSA BAND'), 'band', 'Built by the band from BOSSA.');
write('band-afrobeat.json', bandSong('AFROBEAT', 4, 'AFROBEAT BAND'), 'band', 'Built by the band from AFROBEAT.');
write('band-jazz.json', bandSong('JAZZ', 2, 'JAZZ HEAD'), 'band', 'A jazz head built by the band: head, traded solos, head, tag.');
write('band-acid-house.json', bandSong('ACID HOUSE', 7, 'ACID HOUSE BAND'), 'band', 'A dance plan from ACID HOUSE: builds, drops and an acid line that slides.');
write('chant-beat.json', chantBeat(), 'band', 'GREGORIAN chant over a drone, with a TRIP HOP drummer and a DUB bass added.');
{ const c64 = require('./c64_song.js'); write('fifty-hertz.json', c64(), 'showcase', 'A STELLATE 84 tune on the music driver: chords on one voice at 50 Hz, STELLATE 84 drums, a PWM lead with slides and late vibrato.', c64.post); }
// the songs written in SPL (docs/STELLATE88.md 54): ui/spl/songs/NAME.spl is the source, run by `node tools/spl.js ui/spl/songs/NAME.spl ui/songs/NAME.json`
// (tests/commands/spl.js holds the two together); here the song it made is listed, and written again as the others are
const spl = (file, kind, about) => { const song = JSON.parse(fs.readFileSync(path.join(UI, 'songs', file), 'utf8')); fs.writeFileSync(path.join(OUT, file), JSON.stringify(song));
  const bars = song.sections.reduce((a, x) => a + (x.bars || 1) * (x.repeat || 1), 0), secs = Math.round(bars * 4 * 60 / song.bpm);
  idx.push({ file, name: song.name, kind, about, bpm: song.bpm, bars, length: Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), tracks: song.tracks.length }); };
spl('channel-88.json', 'showcase', 'Closing time at a cable station, 1990: the ident, the announcer, the forecast as a chorus, a word from the sponsor, good night. The VSE-88 plays the station\'s picture: the test card, the globe, the forecast as karaoke.');
spl('karaoke-mall.json', 'showcase', 'The VSE-88 karaoke gamble, 1989: five of its singers in the food court, the tenor\'s words lit a syllable at a time over a neon grid. The bars bought laser discs instead.');
spl('necklaces.json', 'showcase', 'Grown from the euclid library in SPL: a table of necklaces (beads spread evenly round a ring of steps), each turned for the second half, the tunes walks from the seeded random source. The same piece every run.');
spl('fugue.json', 'showcase', 'A short fugue in A minor for three voices, written out as plain notes: a subject and a countersubject as lists, and everything else those two moved (the answer, the bass, the major, the stretto).');
spl('acid-line.json', 'showcase', 'An acid track a part at a time: a line written by hand with slides and accents, its filter on a lane; a second line the ACID mangle writes from a seed; DEVELOP and HUMANIZE on the rest.');
spl('matrix-room.json', 'showcase', 'Four matrix cabinets and nothing else, slow, in D minor: strings of two wandering pulses, a filter knocked like wood, a bell of two sines multiplied, a bass. Every sound is patched in its SPL.');
spl('matrix-motor.json', 'showcase', 'A night road in A minor: a ten-step sequencer\'s line, chords cut up by the mix-sequencer, a brass tune, all from matrix cabinets, and a drum machine.');
spl('six-in-a-room.json', 'showcase', 'Two minutes in A minor on the six classics: two drum machines, an acid line that opens, a bass, a five-voice synthesizer\'s chords, and a semi-modular one twice, as a droid and with the tune.');
spl('quarterly-results.json', 'showcase', 'The 1988 sales conference song, with its film: a folding SHAPER bass, a resynthesised choir, a transition into every section, a 3D business chart that builds itself, the words on cues, the plasma pulsed by the bass.');
spl('fugue-stellate.json', 'showcase', 'A fugue in D minor for harpsichord, violin, organ and cello: the subject written by hand, the rest by the machine from it (the answer, the countersubject, an episode, a stretto). Its film names each part as it comes in.');
spl('turnstile.json', 'showcase', 'A dance track sung by people who are not singing: one shout played up and down the keys, a gang on the off-beat, a stadium in the break, a stamping press for a clap. No recordings: all of it is the WILD kind.');
spl('first-light.json', 'showcase', 'A tune said by birds: the birdsong library turns a melody into rises, falls and trills. A bird blows a cello\'s string, a swarm holds the chord, and a harp plays the tune plainly.');
spl('night-shift.json', 'showcase', 'A works at night: gears for the bass, a press for the time, steam on the off-beat, a brake with the tune, a shout into a bell, and a press given a mouth.');
spl('band-river-road.json', 'band', 'The band\'s DREAM POP from a lyric of RIVER\'s, its transitions suggested by ARRANGE, sung as karaoke over a starfield.');
// (an extra, not a demo: it needs THE GM CARD, 9 MB the machine fetches when the card is put in; the files list it apart
// and opening it says so first)
write('general-midi.json', generalMidi(), 'extra', 'THE GM CARD: its drum kit, a fingered bass, a grand piano, strings and a flute, five of its 128 programs. An extra: opening it puts the card in, 9 MB fetched then.', gmPost); idx[idx.length - 1].needs = 'THE GM CARD';
write('init.json', init(), 'template', 'An empty song: four tracks, an INIT kit and INIT sounds.');
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(idx, null, 1));
require('./words_demo.js').apply(); // (the words on the notes, CHANT BEAT in Latin, HYMN: spec 21.x)
})();
