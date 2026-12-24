// RIVER's opening: a voice reads over the first eight bars, on a row of recordings, with the music held down under it until it
// ends. The recording is one the program comes with (ui/os/doc/recordings.js). Each phrase is a clip: where it stands in the
// file, in seconds, and where it goes on the song, in sixteenths. A new reading under the same name wants new places here.
//   node tools/song_river_voice.js     puts it in ui/songs/river.json and ui/spl/songs/river.spl (again: the same)
// tools/make_songs.js uses it too, when it writes the song.
'use strict';
const ID = 900001, RATE = 44100, f = s => Math.round(s * RATE), copy = x => JSON.parse(JSON.stringify(x));
const PHRASES = [ // [name, sixteenth, from, to, what else]
  ['Fair river', 4, 0.08, 1.42], ['In thy bright', 16, 1.92, 5.95], ['Wandering water', 48, 6.24, 7.6], ['An emblem', 64, 8.15, 11.62], ['Unhidden heart', 92, 12.1, 13.7],
  ['Unhidden heart, again', 106, 12.1, 13.7, { gain: -8, fadeIn: f(0.3), fadeOut: f(0.6) }], // (said again, further off)
  ['Fair river, turned round', 119.3, 0.12, 1.37, { rev: 1, gain: -4, fadeIn: f(0.8), fadeOut: f(0.02) }], // (backwards, up to the bar the verse starts on)
];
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
  song.tracks.push({ ...M.newTrack(v, { mode: 4 }), name: 'VOICE', color: 'TEAL', level: 45, sends: [0, 0, 30], clips: PHRASES.map(clip) });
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
