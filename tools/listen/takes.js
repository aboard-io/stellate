// Takes to be judged by ear: every genre as a band, and every modelled instrument alone in a song that uses it, so that each
// is heard as it is really played. Mono, 24 kHz, 16 bits; the list of them beside, as takes.json. Nothing here goes into git.
//   node tools/listen/takes.js bands [NAME,NAME]      forty seconds of each genre, from its fullest section
//   node tools/listen/takes.js players ['SOUND; SOUND'] fourteen seconds of each model, the rest of its band silent
//   node tools/listen/takes.js these JOBS.json        songs asked for one by one: [{ id, genre, seed, dials, ... }], and any of
//     at: 0 to 1, where it begins; secs; whole: true, from the first bar to the last and the ringing after it
//     bar, bars, spoil: those bars laid out plain, or spoilt in a known way (tools/listen/spoil.js)
//     shorter: true, no part a third time but the last
//     score: a printed score of ui/spl/scores in place of a genre; players: the genre whose instruments and room it is given
// With either: --out FOLDER (build/listen/takes), --secs N, --seed 7, --jobs 6 (processes at once).
'use strict';
const fs = require('fs'), path = require('path'), { fork } = require('child_process');
const offline = require('../spl-engine.js');
const RATE = 48000, BLOCK = 128, OUT_RATE = 24000;
const argv = process.argv.slice(2), kind = argv[0], names = argv[1] && !argv[1].startsWith('--') ? argv[1].split(kind === 'bands' ? ',' : ';') : null;
const these = kind === 'these' ? JSON.parse(fs.readFileSync(argv[1], 'utf8')) : null;
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const out = path.resolve(opt('out', 'build/listen/takes')), seed = +opt('seed', 7), secs = +opt('secs', kind === 'bands' ? 40 : 14);
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** the song from about a place on (0 to 1), whole sections only */
function from(song, place) {
  const all = song.sections.reduce((n, s) => n + s.bars, 0), want = Math.floor(place * all + 1e-6);
  let bar = 0;
  while (song.sections.length > 1 && bar < want) bar += song.sections.shift().bars;
  if (song.tempo && bar) {
    const was = song.tempo.filter(p => p.bar <= bar).at(-1) || song.tempo[0];
    song.tempo = [{ ...was, bar: 0 }, ...song.tempo.filter(p => p.bar > bar).map(p => ({ ...p, bar: p.bar - bar }))];
  }
  song.tracks.forEach((t, i) => { t.midiCh = i + 1; });
  return song;
}

/** how long a song is, its changes of tempo and all */
function length(song) {
  const steps = song.sections.reduce((n, s) => n + s.bars, 0) * 16, marks = [...(song.tempo || [])].sort((a, b) => a.bar - b.bar); let t = 0;
  for (let i = 0; i < steps; ++i) {
    const at = i / 16, k = marks.findLastIndex(m => m.bar <= at), m = marks[k], next = marks[k + 1];
    const bpm = !m ? song.bpm : m.to === 'LINE' && next ? m.bpm + (next.bpm - m.bpm) * (at - m.bar) / (next.bar - m.bar) : m.bpm;
    t += 15 / bpm;
  }
  return t;
}

/** nothing after the last bar for as long as a take listens on, so that a song rings out and does not begin again */
function ringOut(song) {
  song.scenes.push({ ...song.scenes.at(-1), id: 'rest', name: 'REST', pats: song.tracks.map(() => -1) }); song.sections.push({ scene: 'rest', bars: Math.ceil(5 * song.bpm / 240) + 1 });
  return song;
}

/** a band's song and how much of it to hear: a song shorter than the take rings out, and does not begin again */
function ended(song) { const n = Math.min(secs, length(song) + 2.5); return [ringOut(song), n]; }

/** a printed score, on a genre's instruments and in its room if one is named */
async function printed(B, j) {
  const song = await require('./scores.js')(j.score); if (!j.players) return song;
  const band = B.build(null, { genre: j.players, seed: 7 }), own = t => band.tracks.find(x => x.sound === (t.patch && t.patch.name)) || band.tracks.find(x => x.mode !== 3 && x.patch);
  song.tracks = song.tracks.map(t => { const p = own(t); return { ...t, patch: p.patch, pan: p.pan, sends: p.sends, inserts: p.inserts, eq: p.eq }; });
  return Object.assign(song, { fx: band.fx, mix: band.mix, master: band.master });
}

/** one of `these`: its song, and how many seconds of it */
async function asked(B, j) {
  let song = j.score ? await printed(B, j) : B.build(null, { genre: j.genre, seed: j.seed ?? seed, ...(j.dials ? { dials: j.dials } : {}), ...(j.returns ? { returns: j.returns } : {}) });
  if (j.shorter) song = require('./spoil.js').shorter(song);
  if (j.bars) song = require('./spoil.js').layOut(B, song, { ...j, seed: 1 }).song; else if (!j.whole && j.at) song = from(song, j.at);
  const all = length(song), want = j.whole || j.bars ? all + 2.5 : Math.min(j.secs || secs, all + 2.5);
  song.tracks.forEach((t, i) => { t.midiCh = i + 1; });
  return [ringOut(song), want];
}

async function play(song, seconds) {
  const e = await offline(RATE), half = [];
  e.call('setSong', JSON.stringify(song), 1); e.call('transport', { mode: 'SONG' }); e.call('play');
  let last = 0;
  for (let i = 0; i < seconds * RATE / BLOCK; ++i) {
    const [l, r] = e.process(BLOCK);
    for (let k = 0; k < BLOCK; k += 2) { // (two samples to one, with a gentle filter: enough for a listener)
      const a = (l[k] + r[k]) / 2, b = (l[k + 1] + r[k + 1]) / 2; half.push(last / 4 + a / 2 + b / 4); last = b;
    }
  }
  e.free();
  return half;
}

function wav(file, x) {
  let sum = 0, top = 1e-9;
  for (const v of x) { sum += v * v; top = Math.max(top, Math.abs(v)); }
  const rms = Math.sqrt(sum / x.length), gain = Math.min(0.1 / (rms || 1), 0.9 / top), b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(OUT_RATE, 24); b.writeUInt32LE(OUT_RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(v * gain * 32767), 44 + i * 2));
  fs.writeFileSync(file, b);
  return { rms, top };
}

/** how many notes each track has in each section: [{ at: 0 to 1, notes: [a track's, ...] }] */
function sections(B, s) {
  const flat = s.tracks.map((_, i) => B.flatten(s, i)), all = s.band.bars, rows = []; let bar = 0;
  for (const f of s.band.form) {
    rows.push({ at: bar / all, bars: f.bars, notes: flat.map(t => { let n = 0; for (let b = bar; b < bar + f.bars; ++b) n += (t[b] || []).length; return n; }) });
    bar += f.bars;
  }
  return rows;
}

async function band() { return (await import('../genre_songs.mjs')).band(); }

async function plan() {
  if (argv.includes('--list')) return JSON.parse(fs.readFileSync(opt('list'), 'utf8'));
  if (these) return these.filter(j => !fs.existsSync(path.join(out, j.id + '.wav')) || argv.includes('--again'));
  const B = await band(), genres = Object.keys(JSON.parse(fs.readFileSync('ui/genres.json', 'utf8')).genres), jobs = [], best = {};
  const list = genres.map(g => (isNaN(g) ? g : JSON.parse(fs.readFileSync('ui/genres.json', 'utf8')).genres[g].name));
  for (const genre of kind === 'bands' && names ? names.map(n => n.toUpperCase()) : list) {
    let s; try { s = B.build(null, { genre, seed }); } catch (e) { console.error(genre + ': ' + e.message); continue; }
    const rows = sections(B, s);
    if (kind === 'bands') {
      const busy = r => r.notes.filter(n => n).length, left = at => length(from(structuredClone(s), at)), // (the engine begins a song again at its end: a scrap would be heard as a loop)
        room = rows.filter(r => left(r.at) >= secs + 2), rowsIn = room.length > 1 ? room : rows.slice(0, 1),
        most = Math.max(...rowsIn.map(busy)), at = (rowsIn.slice(1).find(r => busy(r) === most) || rowsIn.find(r => busy(r) === most)).at;
      jobs.push({ id: 'band-' + slug(genre), kind: 'band', genre, at, sounds: s.tracks.map(t => t.name + ': ' + t.sound) });
      continue;
    }
    s.tracks.forEach((t, i) => {
      const sound = String(t.sound); if (!/, model\b/.test(sound) || (names && !names.some(n => n.trim() === sound))) return;
      for (const r of rows) {
        const rate = r.notes[i] / r.bars, score = Math.min(rate, 12) + (r.bars >= 4 ? 2 : 0);
        if (r.notes[i] >= 6 && (!best[sound] || score > best[sound].score)) best[sound] = { id: 'solo-' + slug(sound), kind: 'solo', sound, genre, track: i, at: r.at, score };
      }
    });
  }
  return kind === 'bands' ? jobs : Object.values(best);
}

async function work(jobs) {
  const B = await band();
  for (const j of jobs) {
    if (these) { const x = await play(...await asked(B, j)); j.file = path.join(out, j.id + '.wav'); Object.assign(j, wav(j.file, x), { secs: Math.round(x.length / OUT_RATE) }); process.send(j); continue; }
    const song = from(B.build(null, { genre: j.genre, seed }), j.at);
    if (j.kind === 'solo') song.tracks.forEach((t, i) => { t.mute = i === j.track ? 0 : 1; });
    let x = j.kind === 'solo' ? await play(song, secs + 12) : await play(...ended(song)); // (a band's song may be shorter than the take)
    if (j.kind === 'solo') { const at = Math.max(0, x.findIndex(v => Math.abs(v) > 1e-3) - 2400); x = x.slice(at, at + secs * OUT_RATE); } // (from its first note on)
    j.file = path.join(out, j.id + '.wav'); Object.assign(j, wav(j.file, x));
    process.send(j);
  }
}

(async () => {
  if (process.send) { process.on('message', async jobs => { await work(jobs); process.exit(0); }); return; }
  fs.mkdirSync(out, { recursive: true });
  const jobs = await plan(), n = +opt('jobs', 6), done = [];
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise(ok => {
    const mine = jobs.filter((_, i) => i % n === k), c = fork(__filename, argv);
    c.on('message', j => { done.push(j); if (done.length % 20 === 0) console.log(done.length + ' of ' + jobs.length); }); c.on('exit', ok); c.send(mine);
  })));
  done.sort((a, b) => (a.id < b.id ? -1 : 1));
  const file = path.join(out, (these ? path.basename(argv[1], '.json') : kind) + '.json'), had = these && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  done.unshift(...had.filter(h => !done.some(d => d.id === h.id))); // (these: those made before stay in the list)
  fs.writeFileSync(file, JSON.stringify(done, null, 1));
  console.log(done.length + ' takes of ' + jobs.length + ' in ' + file + '; silent: ' + (done.filter(j => j.rms < 1e-4).map(j => j.id).join(', ') || 'none'));
})();
