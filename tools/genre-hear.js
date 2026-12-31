// A genre's song, to look at and listen to while its script is written. Run tools/genres.js first: it plays ui/genres.json.
//   node tools/genre-hear.js NAME[,NAME]             its sections, and every track's sound, notes a bar, bars and range
//   node tools/genre-hear.js NAME --notes TRACK      one track's bars, as step.note.length
//   node tools/genre-hear.js NAME --solo             how loud each track is alone, in dB, and where its sound lies, in Hz
//   node tools/genre-hear.js NAME --wav FOLDER       a recording, and its loudness every two seconds
// With any of them: --seed 7, --from 0 (the first bar), --secs 30 (8 for --solo), --bars 4 (for --notes).
'use strict';
const fs = require('fs'), path = require('path'), offline = require('./spl-engine.js'), argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; }, on = k => argv.includes('--' + k);
const seed = +opt('seed', 7), from = +opt('from', 0), RATE = 48000, BLOCK = 128, dB = x => (10 * Math.log10(x + 1e-12)).toFixed(0) + ' dB';
/** the song from a bar on: the whole sections after it */
function cut(song) {
  let b = 0; while (song.sections.length > 1 && b < from) b += song.sections.shift().bars;
  if (song.tempo && b) song.tempo = [{ ...song.tempo.filter(p => p.bar <= b).at(-1), bar: 0 }, ...song.tempo.filter(p => p.bar > b).map(p => ({ ...p, bar: p.bar - b }))];
  song.tracks.forEach((t, i) => { t.midiCh = i + 1; }); return song;
}
async function play(song, secs, each) {
  const e = await offline(RATE); e.call('setSong', JSON.stringify(song), 1); e.call('transport', { mode: 'SONG' }); e.call('play');
  for (let i = 0; i < Math.floor(secs * RATE / BLOCK); ++i) { const [l, r] = e.process(BLOCK); each(l, r); } e.free();
}
function cast(B, name) {
  const s = B.build(null, { genre: name, seed });
  console.log(name + '  ' + Math.round(s.bpm) + ' bpm, ' + B.pulse(s.band.meter).name + ', ' + s.band.bars + ' bars: ' + s.band.form.map(f => (f.label || f.role) + ' ' + f.bars).join(', '));
  s.tracks.forEach((t, i) => {
    const flat = B.flatten(s, i), l = Array.from({ length: s.band.bars }, (_, b) => flat[b] || []), n = l.flat(), full = l.filter(b => b.length).length, kit = t.kit && t.mode === 3, ns = n.map(x => x.n);
    console.log('  ' + t.name.padEnd(13) + String(t.sound).padEnd(28) + (n.length ? (n.length / full).toFixed(1) + ' notes a bar in ' + full + ' bars, ' + (kit ? [...new Set(ns)].map(k => t.kit[k]?.name || k).join(' ').toLowerCase() : Math.min(...ns) + ' to ' + Math.max(...ns)) : 'silent'));
  });
}
(async () => {
  const { band } = await import('./genre_songs.mjs'), B = band(), names = (argv[0] || '').toUpperCase().split(',').filter(n => B.genre(n)); if (!names.length) throw Error('Give a genre\'s name, such as HOUSE');
  for (const name of names) {
    const song = () => cut(B.build(null, { genre: name, seed }));
    if (on('notes')) {
      const s = B.build(null, { genre: name, seed }), t = s.tracks.findIndex(x => x.name === String(opt('notes')).toUpperCase()); if (t < 0) throw Error('no such track. There are ' + s.tracks.map(x => x.name).join(', '));
      const l = B.flatten(s, t); for (let b = from; b < from + +opt('bars', 4); ++b) console.log(b + '  ' + (l[b] || []).map(n => n.s + '.' + n.n + '.' + n.l).join(' '));
    } else if (on('solo')) {
      const s = song(); for (let k = -1; k < s.tracks.length; ++k) {
        const one = JSON.parse(JSON.stringify(s)); if (k >= 0) one.tracks.forEach((t, i) => { t.mute = i === k ? 0 : 1; });
        let sum = 0, step = 0, was = 0, n = 0; await play(one, +opt('secs', 8), (l, r) => { for (let i = 0; i < BLOCK; ++i) { const x = (l[i] + r[i]) / 2; sum += x * x; step += (x - was) ** 2; was = x; ++n; } });
        console.log('  ' + (k < 0 ? name : s.tracks[k].name).padEnd(14) + dB(sum / n).padStart(8) + String(sum / n < 1e-9 ? '' : Math.round(Math.acos(Math.max(-1, 1 - step / (2 * sum))) * RATE / 2 / Math.PI) + ' Hz').padStart(9));
      }
    } else if (on('wav')) {
      const dir = opt('wav'), secs = +opt('secs', 30), parts = [], loud = []; let sum = 0, n = 0, peak = 0; fs.mkdirSync(dir, { recursive: true });
      await play(song(), secs, (l, r) => { const b = Buffer.alloc(BLOCK * 4); for (let i = 0; i < BLOCK; ++i) { [l[i], r[i]].forEach((x, c) => { sum += x * x; peak = Math.max(peak, Math.abs(x)); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), i * 4 + c * 2); }); if (++n === RATE * 2) { loud.push(Math.round(10 * Math.log10(sum / n / 2 + 1e-12))); sum = n = 0; } } parts.push(b); });
      const data = Buffer.concat(parts), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
      const file = path.join(dir, name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.wav'); fs.writeFileSync(file, Buffer.concat([h, data])); console.log(file + '  peak ' + peak.toFixed(2) + ', dB every two seconds: ' + loud.join(' '));
    } else cast(B, name);
  }
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
