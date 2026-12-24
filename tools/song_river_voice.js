// RIVER's opening: a voice reads over the first eight bars, on a row of recordings, with the music held down under it until it
// ends. The recording is one the program comes with (ui/os/doc/recordings.js). Each phrase is a clip: where it stands in the
// file, in seconds, and where it goes on the song, in sixteenths. A new reading under the same name wants new places here.
//   node tools/song_river_voice.js     puts it in ui/songs/river.json and ui/spl/songs/river.spl (again: the same)
// tools/make_songs.js uses it too, when it writes the song.
'use strict';
const ID = 900001, RATE = 44100, f = s => Math.round(s * RATE), copy = x => JSON.parse(JSON.stringify(x));
const far = (gain, more) => ({ gain, fadeIn: f(0.06), fadeOut: f(0.2), ...more }), low = more => far(-11, { pitch: -12, mode: 'TONES', ...more });
const PHRASES = [ // [name, sixteenth, from, to, what else]. Cut at the breaths and between words, with room left for the echo
  ['Fair, once', 1, 0.08, 0.46, far(-13)], ['Fair river', 4, 0.08, 1.42],
  ['In thy bright', 16, 1.92, 3.36], ['Clear flow', 28, 3.47, 5.11], ['Of crystal', 42, 5.14, 5.95],
  ['Crystal, a chip', 50, 5.4, 5.56, far(-10, { fadeIn: f(0.01), fadeOut: f(0.06) })], ['Crystal, a chip', 52, 5.4, 5.56, far(-13, { fadeIn: f(0.01), fadeOut: f(0.06) })], ['Crystal, a chip', 55, 5.4, 5.56, far(-16, { fadeIn: f(0.01), fadeOut: f(0.06) })],
  ['Wandering water', 58, 6.24, 7.6], ['Backwards, into the line', 69.6, 8.12, 8.96, { rev: 1, gain: -9, fadeIn: f(0.6), fadeOut: f(0.02) }],
  ['An emblem', 76, 8.12, 9.87, { gain: 3 }], ['Of beauty', 90, 9.9, 11.62, { gain: 4 }], ['Unhidden heart', 104, 12.1, 13.6, { gain: 5 }],
  ['Heart, an octave down', 115, 12.98, 13.6, low({ gain: -6 })], // (under it, as if from another room)
  ['Fair river, turned round', 119.3, 0.12, 1.37, { rev: 1, gain: -7, fadeIn: f(0.8), fadeOut: f(0.02) }], // (backwards, up to the bar the verse starts on)
];
/** what it goes through: tape to warm it, a dark echo a dotted eighth behind, and a hall that rises an octave as it dies away */
const CHAIN = [['TAPE', [46, 24, 0, 0], 100], ['TAPE ECHO', [3, 38, 24, 46], 24], ['SHIMMER', [72, 34, 62, 90], 26]];
const LEVEL = 34;
const EQ = { on: 1, low: 70, lowF: 70, mid: 60, midF: 72, midQ: 40, high: 50, highF: 84 }; // (fuller underneath, the edge taken off)
const clip = ([name, at, from, to, more]) => ({ media: ID, at, from: f(from), len: f(to - from), fadeIn: f(0.02), fadeOut: f(0.12), gain: 0, lock: 0, name, ...more });
const own = ['UNDER', 'COMING IN'];

/** @param {any} song @param {any} M the song's tables (ui/model.js) */
const voice = (song, M) => {
  const T = song.tracks, tr = n => T.find(t => t.name === n), scene = n => song.scenes.find(x => x.name === n), at = n => T.findIndex(t => t.name === n);
  for (const t of T) t.patterns = t.patterns.filter(p => !own.includes(p.name));
  song.tracks = T.filter(t => t.name !== 'VOICE');
  /** a pattern played again as another, held down by a lane of the track's level */
  const under = (track, name, vals) => { const p = copy(track.patterns[0]); p.name = name; p.lanes = (p.lanes || []).concat([{ dst: 'LEVEL', vals, play: 'LOOP', on: 1 }]); return track.patterns.push(p) - 1; };
  const intro = scene('INTRO').pats, next = scene('INTRO B').pats, drums = tr('DRUMS');
  intro[at('PAD')] = under(tr('PAD'), 'UNDER', Array(64).fill(5)); intro[at('TEXTURE')] = under(tr('TEXTURE'), 'UNDER', Array(32).fill(14));
  // the drums from bar 5: their two bars twice, up from nearly nothing to where they stay
  const GONG = 7, d = copy(drums.patterns[0]), n = d.notes; delete d.subs;
  Object.assign(d, { name: 'COMING IN', len: 64, notes: n.concat(copy(n).filter(x => x.n !== GONG).map(x => ({ ...x, s: x.s + 32 }))),
    lanes: [{ dst: 'SEND C', vals: [...Array(4).fill(90), ...Array(60).fill(15)], play: 'LOOP', on: 1 }, { dst: 'LEVEL', vals: Array.from({ length: 64 }, (_, i) => Math.round(5 + 18 * (i / 63) ** 1.6)), play: 'LOOP', on: 1 }] });
  next[at('DRUMS')] = drums.patterns.push(d) - 1;
  const v = song.tracks.length; for (const x of song.scenes) { x.pats.length = v; x.pats.push(-1); }
  song.tracks.push({ ...M.newTrack(v, { mode: 4 }), name: 'VOICE', color: 'TEAL', level: LEVEL, sends: [0, 0, 18], eq: EQ, inserts: CHAIN.map(([type, p, mix]) => ({ on: 1, type, p, steps: 65535, mix })), clips: PHRASES.map(clip) });
  return song;
};
const ABOUT = 'The demo on nine tracks. D dorian: a voice over the intro, two verses, a choir chorus, a gated breakdown, a peak and an outro.';
module.exports = { voice, ABOUT };

if (require.main === module) (async () => {
  const fs = require('fs'), path = require('path'), UI = path.join(__dirname, '..', 'ui'), J = path.join(UI, 'songs', 'river.json');
  const H = require('../tests/headless').boot(); await H.ready;
  const w = global.window, song = voice(JSON.parse(fs.readFileSync(J, 'utf8')), w.S88), bad = w.S88Schema.validate(song); if (bad.length) throw new Error(bad[0]);
  fs.writeFileSync(J, JSON.stringify(song)); w.S88SongSpl.reserved = w.S88Spl.KEYWORDS; // (plain words as they are; keys is a function's name too, so the track is not called that)
  fs.writeFileSync(path.join(UI, 'spl', 'songs', 'river.spl'), w.S88SongSpl.write(song, { about: ABOUT }).replace(/^(let )?keys( = |\.)/gm, '$1keys_track$2').replace('bass, keys,', 'bass, keys_track,')); process.exit(0);
})();
