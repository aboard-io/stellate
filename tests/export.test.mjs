// EXPORT (docs/machine/export.md, ui/export-core.js), through the shipping engine: the WAV, MIDI and zip files read back
// by readers of their own here (and by python's and unzip, where the machine has them), the render against what the
// engine plays live, the stems against the mix.   node tests/export.test.mjs
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runInThisContext } from 'node:vm';
const ui = f => new URL('../ui/' + f, import.meta.url), read = f => readFileSync(ui(f)), require = createRequire(import.meta.url);
// (the worker's own list, so that a file it forgets is missed here too)
const loaded = [...read('export-worker.js').toString().matchAll(/importScripts\(([^)]*)\)/g)].flatMap(m => [...m[1].matchAll(/'([^']+)'/g)]).map(m => m[1]).filter(f => !f.startsWith('s88engine'));
if (loaded.length < 4) throw new Error('no list of files found in export-worker.js');
for (const f of loaded) runInThisContext(read(f).toString());
const X = globalThis.S88Export, built = process.env.ENGINE, factory = require(built ? resolve(built, 's88engine.js') : '../ui/s88engine.js'); // (ENGINE=folder: a test build)
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const buf = f => { const b = read(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const roms = { program: built ? new Uint8Array(readFileSync(join(built, 's88engine.wasm'))).buffer : buf('s88engine.wasm'), lib: { json: read('samples.json').toString(), buf: buf('samples.wav') }, tables: { json: read('tables.json').toString(), buf: buf('tables.wav') },
  cards: readdirSync(ui('cards')).filter(f => /^(vox-ml|singer|neural9-).*\.bin$/.test(f)).map(f => ({ name: f.slice(0, -4), buf: buf('cards/' + f) })) };
const joined = async f => new Uint8Array(await new Blob(f.parts).arrayBuffer());
const dB = x => 20 * Math.log10(Math.max(1e-12, x));

// a WAV read from its bytes alone
function wav(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length), id = at => String.fromCharCode(...b.subarray(at, at + 4)), r = {};
  if (id(0) !== 'RIFF' || id(8) !== 'WAVE' || v.getUint32(4, true) !== b.length - 8) return null;
  for (let at = 12; at + 8 <= b.length;) {
    const n = v.getUint32(at + 4, true), p = at + 8;
    if (id(at) === 'fmt ') Object.assign(r, { tag: v.getUint16(p, true), ch: v.getUint16(p + 2, true), rate: v.getUint32(p + 4, true), align: v.getUint16(p + 12, true), bits: v.getUint16(p + 14, true) });
    if (id(at) === 'fact') r.fact = v.getUint32(p, true);
    if (id(at) === 'data') {
      const k = n / r.align; r.frames = k; r.x = [new Float32Array(k), new Float32Array(k)];
      for (let i = 0; i < k; ++i) for (let c = 0; c < 2; ++c) { const q = p + i * r.align + c * r.bits / 8; r.x[c][i] = r.tag === 3 ? v.getFloat32(q, true) : r.bits === 16 ? v.getInt16(q, true) / 32768 : (v.getInt8(q + 2) * 65536 + v.getUint16(q, true)) / 8388608; }
    }
    at = p + n + (n & 1);
  }
  return r;
}
// a MIDI file read from its bytes alone: the tempos, and each track's notes in ticks
function midi(b) {
  let at = 0; const u = n => { let x = 0; while (n--) x = x * 256 + b[at++]; return x; }, s = n => new TextDecoder().decode(b.subarray(at, at += n)), vl = () => { let x = 0, c; do { c = b[at++]; x = x * 128 + (c & 127); } while (c & 128); return x; };
  if (s(4) !== 'MThd' || u(4) !== 6) return null;
  const r = { format: u(2), n: u(2), ppq: u(2), tracks: [] };
  for (let k = 0; k < r.n; ++k) {
    if (s(4) !== 'MTrk') return null;
    const end = u(4) + at, t = { name: '', notes: [], tempo: [], cc: 0, bend: 0, hung: 0 }, on = new Map(); let tick = 0, ended = false;
    while (at < end) {
      tick += vl(); const st = b[at++], hi = st & 0xF0;
      if (st === 0xFF) { const m = b[at++], n = vl(); if (m === 3) t.name = s(n); else if (m === 0x51) t.tempo.push([tick, 6e7 / u(3)]); else if (m === 0x58) { t.sig = [b[at], 1 << b[at + 1]]; at += n; } else { if (m === 0x2F) ended = true; at += n; } continue; }
      const d1 = b[at++], d2 = hi === 0xC0 || hi === 0xD0 ? 0 : b[at++];
      if (hi === 0x90 && d2) { const l = on.get(d1) || []; l.push([tick, d1, d2]); on.set(d1, l); } else if (hi === 0x80 || hi === 0x90) { const l = on.get(d1), q = l && l.shift(); if (q) t.notes.push([q[0], tick - q[0], q[1], q[2]]); } else if (hi === 0xB0) t.cc++; else if (hi === 0xE0) t.bend++;
    }
    for (const l of on.values()) t.hung += l.length;
    if (!ended || at !== end) return null;
    t.notes.sort((x, y) => x[0] - y[0] || x[2] - y[2]); r.tracks.push(t);
  }
  return at === b.length ? r : null;
}

// ---------------------------------------------------------------- the formats
{ const n = 48000, L = Float32Array.from({ length: n }, (_, i) => 0.25 * Math.sin(i * 0.05)), R = Float32Array.from(L, v => -v), dir = mkdtempSync(join(tmpdir(), 's88wav-'));
  for (const [f, tol] of [['16', 1.6 / 32768], ['24', 0.51 / 8388608], ['32f', 0]]) {
    const F = X.FORMATS[f], e = X.encoder(F), body = e.write(L, R), h = X.wavHeader({ rate: 44100, ...F, frames: n }), b = new Uint8Array(h.length + body.length); b.set(h); b.set(body, h.length);
    const w = wav(b), err = Math.max(...[0, 1].map(c => w.x[c].reduce((m, v, i) => Math.max(m, Math.abs(v - (c ? R : L)[i])), 0)));
    check(w && w.ch === 2 && w.rate === 44100 && w.bits === F.bits && w.tag === (F.float ? 3 : 1) && w.frames === n && err <= tol && e.over === 0, `a ${f} WAV: ${w.frames} frames, within ${dB(err).toFixed(0)} dB`);
    if (!F.float) { const p = join(dir, f + '.wav'); writeFileSync(p, b); const q = spawnSync('python3', ['-I', '-c', 'import wave,sys\nw=wave.open(sys.argv[1]);print(w.getnchannels(),w.getsampwidth(),w.getframerate(),w.getnframes())', p], { encoding: 'utf8' }); if (!q.error) check(q.stdout.trim() === `2 ${F.bits / 8} 44100 ${n}`, 'python reads it: ' + q.stdout.trim() + q.stderr.slice(-80)); }
  }
  rmSync(dir, { recursive: true });
  // dither: a sine a quarter of a step high is still there under the noise; rounded without it, nothing is
  const q = Float32Array.from({ length: 1 << 16 }, (_, i) => 0.25 / 32768 * Math.sin(2 * Math.PI * i / 64)), level = dither => { const b = X.encoder({ ...X.FORMATS['16'], dither }).write(q, q), v = new Int16Array(b.buffer); let s = 0; for (let i = 0; i < q.length; ++i) s += v[2 * i] * Math.sin(2 * Math.PI * i / 64); return s * 2 / q.length; };
  check(level(false) === 0 && Math.abs(level(true) - 0.25) < 0.03, 'dither keeps a tone under one step of 16 bits: ' + level(true).toFixed(3) + ' of 0.25');
  const over = X.encoder(X.FORMATS['24']); over.write(Float32Array.of(1.5, -2), Float32Array.of(0, 0)); check(over.over === 2, 'samples past full scale are counted'); }
check(X.crc32(new TextEncoder().encode('123456789')) === 0xCBF43926, 'the checksum is CRC-32');

// ---------------------------------------------------------------- a song
const own = JSON.parse(read('songs/init.json').toString()), patch = extra => ({ ...JSON.parse(JSON.stringify(own.tracks[1].patch)), ...extra });
const song = { v: 5, name: 'Test: song', bpm: 96, swing: 50, key: 0, scale: 'MINOR', master: 80, seed: 7, meter: { num: 4, den: 4 },
  tracks: [
    { name: 'BASS', mode: 1, level: 80, patch: patch(), patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 36, l: 3, v: 100 }, { s: 4, n: 43, l: 2, v: 80 }, { s: 10, n: 39, l: 4, v: 110 }] }] },
    { name: 'KEYS / É', mode: 0, level: 70, pan: -30, sends: [0, 40], out: 1, patch: patch({ slop: 0 }), patterns: [{ name: 'A', len: 32, notes: [{ s: 0, n: 60, l: 8, v: 90 }, { s: 0, n: 63, l: 8, v: 90 }, { s: 16, n: 67, l: 12, v: 70 }] }] },
    { name: 'LEAD', mode: 0, level: 60, pan: 40, sends: [0, 60], patch: patch(), patterns: [{ name: 'A', len: 16, notes: [{ s: 2, n: 72, l: 2, v: 100 }, { s: 6, n: 75, l: 2, v: 100 }], mangles: [{ type: 'ARP', on: true }] }] }],
  buses: [{ name: 'BUS', level: 90, pan: 10, inserts: [{ type: 'LIMITLAB', on: 1 }] }, { name: 'Echo', level: 60, inserts: [{ type: 'DELAYLAB', on: 1 }] }],
  scenes: [{ id: 's1', name: 'A', pats: [0, 0, 0] }], sections: [{ scene: 's1', bars: 4 }] };
const ctxM = () => { const w = {}; new Function('window', 'fetch', read('model.js').toString())(w, () => Promise.reject(new Error('none'))); return w.S88; };
const table = (bpm, steps) => Float64Array.from({ length: steps + 1 }, (_, i) => i * 15 / bpm);
const job = o => ({ song, rate: 48000, format: '32f', times: table(96, 64), from: 0, to: 64, tail: 0, meter: song.meter, ...o });
const run = async (o, io) => { const e = await X.openEngine(factory, roms, o.rate || 48000); return X.render(e, job(o), io); };

const r = await run({ stems: true, midi: 'played', tail: 8 }, { sum: true }), mix = wav(await joined(r.files[0]));
console.log(`     ${r.seconds.toFixed(2)} s of sound in ${r.took.toFixed(2)} s (${(r.seconds / r.took).toFixed(1)} times faster), mix and stems; the output's delay ${r.late}, of it the PDC ${r.pdc}`);
const loud = w => Math.max(...w.x.map(x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
check(loud(mix) > 0.05, 'there is sound in it: ' + dB(loud(mix)).toFixed(1) + ' dB at its loudest'); // (nothing below means anything without it)
check(mix.rate === 48000 && mix.frames === Math.round(r.seconds * 48000) && r.seconds > 10 && r.seconds <= 18, 'the mix: 10 s of song and its tail, ' + r.seconds.toFixed(2) + ' s');
const files = Object.fromEntries(await Promise.all(r.stems.files.map(async f => [f.name, wav(await joined(f))]))), pre = wav(await joined(r.stems.pre));
{ let worst = 0; for (let c = 0; c < 2; ++c) for (let i = 0; i < pre.frames; ++i) { let v = -pre.x[c][i]; for (const n of r.stems.adds) v += files[n].x[c][i]; worst = Math.max(worst, Math.abs(v)); }
  check(worst < 1e-5 && Object.values(files).every(f => f.frames === mix.frames) && r.stems.adds.length === 4, `the stems (${r.stems.adds.map(n => n.slice(6, -4)).join(', ')}) add up to the mix before the master, within ${dB(worst).toFixed(0)} dB`);
  check(files['Stems/In buses/02 KEYS É.wav'] && !r.stems.adds.includes('Stems/In buses/02 KEYS É.wav'), 'a track in a bus is there apart, and not counted twice'); }

// live: the engine as the page runs it, a block of 128 at a time with the status taken 30 times a second, PLAY pressed
// at some moment after the song was set
for (const wait of [401, 1024]) {
  const e = await X.openEngine(factory, roms, 48000); e.call('setSong', JSON.stringify(song)); let n = 0; const go = () => { const o = e.process(128); if (++n % 13 === 0) e.status(); return o; };
  for (let i = 0; i < wait; ++i) go();
  e.call('transport', { mode: 'SONG', rec: false, metro: false }); e.call('play');
  let worst = 0, sum = 0, of = 0; for (let i = 0; i < 9.9 * 48000; i += 128) { const o = go(); for (let c = 0; c < 2; ++c) for (let k = 0; k < 128; ++k) { const at = i + k - r.late; if (at < 0) continue; const d = o[c][k] - mix.x[c][at]; worst = Math.max(worst, Math.abs(d)); sum += d * d; of += mix.x[c][at] ** 2; } }
  check(worst < 1e-3, `offline against live, PLAY after ${wait} blocks: at most ${dB(worst).toFixed(0)} dBFS apart, ${(10 * Math.log10((sum + 1e-30) / of)).toFixed(0)} dB under the sound`);
}

// a song with parts that run free of the bar (choruses, LFOs, breath): the same to the bit as a play begun at the
// moment the render begins it, a second after the song came; two plays by hand differ from each other as much
// (four bars and no more, as the render: the next pass has a note that comes before its bar)
{ const s = JSON.parse(read('songs/channel-88.json').toString()), q = await run({ song: s, times: table(s.bpm, 64), to: 64 }), m = wav(await joined(q.files[0])), e = await X.openEngine(factory, roms, 48000);
  e.call('setSong', JSON.stringify(s)); for (let i = 0; i < 375; ++i) { e.process(128); if (i % 13 === 0) e.status(); }
  e.call('transport', { mode: 'SONG', rec: false, metro: false }); e.call('locate', { bar: 0 }); e.call('play', 64); let worst = 0;
  for (let i = 0; i + 128 < m.frames; i += 128) { const o = e.process(128); for (let k = 0; k < 128; ++k) if (i + k >= q.late) worst = Math.max(worst, Math.abs(o[0][k] - m.x[0][i + k - q.late])); }
  check(loud(m) > 0.05 && worst < 1e-6, 'CHANNEL 88, begun at the same moment: ' + dB(worst).toFixed(0) + ' dBFS apart'); }

// the MIDI file
{ const m = midi(r.midi), [c, bass, keys, lead] = m.tracks;
  check(m.format === 1 && m.ppq === 960 && m.tracks.length === 4 && c.sig.join('/') === '4/4' && c.tempo.length === 1 && Math.abs(c.tempo[0][1] - 96) < 1e-3 && bass.name === 'BASS', 'a format 1 file: ' + m.tracks.map(t => t.name).join(', ') + ' at ' + c.tempo[0][1].toFixed(3));
  const off = Math.max(...bass.notes.map((x, i) => Math.abs(x[0] - (Math.floor(i / 3) * 16 + [0, 4, 10][i % 3]) * 240)));
  check(bass.notes.length === 12 && bass.notes.map(x => x[2]).slice(0, 3).join() === '36,43,39' && bass.notes[1][3] === 80 && off <= 1 && bass.hung === 0, 'as played: each note on its place within ' + off + ' of 960 ticks a beat, its velocity, let go');
  check(keys.notes.length === 6 && lead.notes.length > 8, 'the arpeggio is in it: ' + lead.notes.length + ' notes for 8 written');
  const w = midi(X.noteFiles(job({ midi: 'written' })).files[0].bytes);
  check(w.tracks[3].notes.length === 8 && w.tracks[3].notes[0].join() === '480,480,72,100' && w.tracks[1].notes.length === 12, 'as written: the notes of the patterns and no more');
  const p = await run({ musicxml: 'played', midi: 'written', split: true }), n = p.notes.map(f => f.name), page = globalThis.S88MusicXml.read(new TextDecoder().decode(p.notes[p.notes.length - 1].bytes)); check(n.length === 5 && n[1] === 'MIDI/01 BASS.mid' && n[4] === 'Test song.musicxml' && page.parts[0].notes.length === 12 && page.parts[0].notes.every((x, i) => Math.abs(x.t * 4 - (Math.floor(i / 3) * 16 + [0, 4, 10][i % 3])) < 0.01) && page.parts[2].notes.length === lead.notes.length, 'as played on the page, each note on its step, and a MIDI file a track: ' + n.join(', ')); }

// THE SINGER in a file: her stem is what the engine plays, it is not SUNG's, and without her card the file says so
{ const read6 = await import('../tools/sing/engine/hear.mjs'), her = { v: 5, name: 'Her', bpm: 120, tracks: [
    { name: 'HER', mode: 1, level: 80, sends: [0, 0, 0], patch: read6.patchOf(), patterns: [{ name: 'A', len: 32, notes: [{ s: 4, n: 64, l: 8, v: 100, w: 'hel' }, { s: 12, n: 67, l: 12, v: 100, w: 'lo' }] }] },
    { name: 'BASS', mode: 1, level: 60, sends: [0, 0, 0], patch: patch(), patterns: [{ name: 'A', len: 32, notes: [{ s: 0, n: 36, l: 30, v: 80 }] }] }],
    scenes: [{ id: 's1', name: 'A', pats: [0, 0] }], sections: [{ scene: 's1', bars: 2 }] };
  const stemOf = async cards => {
    const e = await X.openEngine(factory, { ...roms, cards }, 48000);
    const q = await X.render(e, job({ song: her, times: table(120, 32), to: 32, stems: true }), {sum:true});
    const f = q.stems.files.find(x => /HER/.test(x.name)); // (her track's own file)
    if (q.left.length) {
      const zip = require('../ui/os/doc/zip.js');
      const files = await zip.readAsync(new Uint8Array(await new Blob(X.folder(q, job({stems:true}))).arrayBuffer()));
      const info = new TextDecoder().decode(files.get(q.name+'/Read me.txt'));
      check(/Singer did not load.*SUNG.*HER/.test(info), 'the ZIP identifies the replacement voice and track');
    }
    return { left: q.left, x: wav(await joined(f)).x[0] };
  };
  const level = (x, a, b) => { let s = 0; for (let i = a; i < b; ++i) s += x[i] ** 2; return 10 * Math.log10(s / (b - a) + 1e-20); };
  const apart = (a, b) => level(a.map((v, i) => v - (b[i] || 0)), 24000, 140000) - level(a, 24000, 140000);
  const she = await stemOf(roms.cards), other = await stemOf(roms.cards.filter(c => c.name !== 'singer-soprano'));
  const live = await X.openEngine(factory, roms, 48000);
  live.call('setSong', JSON.stringify({ ...her, tracks: [her.tracks[0]], scenes: [{ id: 's1', name: 'A', pats: [0] }] }));
  live.call('transport', { mode: 'SONG', rec: false, metro: false }); live.call('play');
  const played = new Float32Array(4 * 48000); for (let i = 0; i + 128 <= played.length; i += 128) played.set(live.process(128)[0], i);
  const at = x => x.findIndex(v => Math.abs(v) > 0.01);
  check(level(she.x, 40000, 90000) > -45 && she.left.length === 0, 'the singer is in her stem: ' + level(she.x, 40000, 90000).toFixed(0) + ' dB');
  check(Math.abs(at(she.x) - at(played)) < 480 && Math.abs(level(she.x, 60000, 90000) - level(played, 60000, 90000)) < 12, 'as she is heard when it plays: begun ' + Math.abs(at(she.x) - at(played)) + ' samples apart');
  check(apart(she.x, other.x) > -10 && other.left.some(w => /Singer did not load.*HER/.test(w)), 'and without her card it is another voice, and the file says so: ' + other.left.join()); }
// what a score has the hands do is on the page, though the notes come back by MIDI, which has no word for it
{ const n = (s, key, j, l = 3) => ({ s, n: key, l, v: 90, ...(j ? { j } : {}) }), notes = [n(0, 60, 0), n(4, 64, 4), n(8, 67, 12), n(12, 67, 8)];
  const s = { ...song, tracks: [{ ...song.tracks[1], out: 0, patterns: [{ name: 'A', len: 16, notes }] }], buses: [], scenes: [{ id: 's1', name: 'A', pats: [0] }], sections: [{ scene: 's1', bars: 1 }] };
  const how = async as => { const q = await run({ song: s, times: table(96, 16), to: 16, musicxml: as }); return globalThis.S88MusicXml.read(new TextDecoder().decode(q.notes.at(-1).bytes)).parts[0].notes.map(x => x.how || 0).join(); };
  const a = await how('written'), b = await how('played'); check(a === '0,4,12,8' && b === a, 'pizz. and con sord. on the page, as written ' + a + ' and as played ' + b); }

// the folder
{ const b = new Uint8Array(await new Blob(X.folder(r, job({ stems: true, midi: 'played' }))).arrayBuffer()), dir = mkdtempSync(join(tmpdir(), 's88zip-')), p = join(dir, 'x.zip'); writeFileSync(p, b);
  const q = spawnSync('python3', ['-I', '-c', 'import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None\nprint("\\n".join(z.namelist()))', p], { encoding: 'utf8' });
  if (q.error) console.log('     (no python here: the zip not read by it)'); else { const l = q.stdout.trim().split('\n'); check(q.status === 0 && l.includes('Test song/Test song.mid') && l.includes('Test song/Stems/In buses/02 KEYS É.wav') && l.includes('Test song/Tempo.txt') && l.length === 10, 'python opens the zip and its sums agree: ' + l.length + ' files ' + q.stderr.slice(-200)); }
  rmSync(dir, { recursive: true }); }

// with latency: an oversampled insert on one track (PDC) and the limiter. Taken off, so bar 1 is still at 0
{ const plain = { ...song, tracks: [song.tracks[0]], buses: [] }, withIt = { ...plain, mix: { ...ctxM().MIX_DEFAULTS(), limiter: 1 } };
  const a = await run({ song: { ...plain, mix: { ...ctxM().MIX_DEFAULTS(), limiter: 0, comp: 0, tape: 0, glue: 0 } }, stems: true }), b = await run({ song: withIt, stems: true });
  const first = w => { const p = loud(w) * 0.05; return w.x[0].findIndex(v => Math.abs(v) > p); }, x = first(wav(await joined(a.files[0]))), y = first(wav(await joined(b.files[0]))), z = first(wav(await joined(b.stems.pre)));
  check(Math.abs(x - y) <= 24 && Math.abs(x - z) <= 3 && Math.abs(x - y) <= 3 && b.late > 0, `the mix (${b.late} samples late in the engine) and the stems start together: ${x}, ${y}, ${z}`); }

// a range, the rates, a tempo curve, stopping
{ const a = await run({ from: 16, to: 48, format: '24' }), w = wav(await joined(a.files[0])); check(w.frames === Math.round(5 * 48000) && w.bits === 24, 'bars 2 and 3 with no tail: exactly 5 s');
  const w441 = await run({ rate: 44100, to: 16, format: '16' }), w96 = await run({ rate: 96000, to: 16, format: '32f' }), f1 = wav(await joined(w441.files[0])), f2 = wav(await joined(w96.files[0]));
  check(f1.frames === 110250 && f1.rate === 44100 && f2.frames === 240000 && f2.rate === 96000, 'one bar at 44.1 and 96 kHz: 110250 and 240000 frames');
  let n = 0; const s = await run({}, { stopped: () => ++n > 20 }); check(s === null, 'stopped half way: nothing');
  const curve = { ...song, tempo: [{ bar: 0, bpm: 90, to: 'LINE' }, { bar: 4, bpm: 150 }] }, map = ctxM().tempoMap(curve), times = Float64Array.from({ length: 65 }, (_, i) => map.at(i)), c = await run({ song: curve, times, midi: 'played', format: '16' }), m = midi(c.midi);
  const off = Math.max(...m.tracks[1].notes.map((x, i) => Math.abs(x[0] - (Math.floor(i / 3) * 16 + [0, 4, 10][i % 3]) * 240)));
  check(m.tracks[0].tempo.length > 50 && off <= 2 && Math.abs(c.seconds - map.secs) < 1e-4, 'a tempo that climbs from 90 to 150: ' + m.tracks[0].tempo.length + ' tempos in the file, the notes within ' + off + ' ticks of the grid'); }
// a score whose players wait at the end of bar 2: bars 1 and 2 are longer by that wait, all of their notes are in the file, whole, and none of bar 3's
{ const score = { ...song, play: { amount: 100, phrases: [0, 20, 32, 40, 64, 64], tune: [[0, 0]] } }, map = ctxM().tempoMap(score), times = Float64Array.from({ length: 65 }, (_, i) => i === 64 ? map.secs : map.at(i));
  const c = await run({ song: score, times, to: 32, midi: 'played', format: '16' }), notes = midi(c.midi).tracks[1].notes, plain = midi(r.midi).tracks[1].notes.filter(x => x[0] < 32 * 240);
  const off = Math.max(...notes.map((x, i) => Math.max(Math.abs(x[0] - plain[i][0]), Math.abs(x[1] - plain[i][1]))));
  check(Math.abs(c.seconds - times[32]) < 1e-4 && c.seconds > 5.05 && notes.length === plain.length && off <= 4, `two bars of a score that waits at their end: ${c.seconds.toFixed(3)} s, ${notes.length} notes, within ${off} ticks`);
  const whole = await run({ song: score, times, midi: 'played', format: '16' }), last = midi(whole.midi).tracks[1].notes; check(Math.abs(whole.seconds - times[64]) < 1e-4 && last.length === 12, 'and the whole of it ends with its players: ' + whole.seconds.toFixed(3) + ' s'); }

// the song's automation, which the engine plays: a master that rises
{ const w = { S88: ctxM(), S88Export: X, S88L10n: require('../ui/lib/l10n/index.js') }; for (const f of ['song-automation.js', 'export-page.js']) new Function('window', read(f).toString())(w);
  w.S88.songForEngine = s => JSON.stringify({ ...s, autos: w.S88Automation.forEngine(s) });
  const lane = { id: 'a', on: 1, target: { module: 'master', param: 'master', lo: 0, hi: 100 }, points: [{ bar: 0, val: 0.1 }, { bar: 4, val: 0.9 }] };
  const j = w.S88ExportPage.plan({ ...song, automation: [lane] }, { mix: true, tail: 0 }), flat = w.S88ExportPage.plan(song, { mix: true, tail: 0 }), e = await X.openEngine(factory, roms, 48000), g = await X.openEngine(factory, roms, 48000);
  const a = wav(await joined((await X.render(e, j)).files[0])), b = wav(await joined((await X.render(g, { ...flat, song: { ...flat.song, mix: j.song.mix } })).files[0])), rms = (z, k) => Math.sqrt(z.x[0].subarray(k * 120000, k * 120000 + 120000).reduce((m, v) => m + v * v, 0));
  const gain = [0, 3].map(k => rms(a, k) / rms(b, k)); // (the master is 80 in the song: a value of 20 and of 80 half way through bars 1 and 4)
  check(j.auto.length === 0 && j.song.master === song.master && gain[0] < 0.4 && gain[1] > 0.85 && gain[1] < 1.1, 'automation is in the file: the master at ' + gain.map(x => (x * 80).toFixed(0)).join(' and ') + ' in bars 1 and 4, written as 20 and 80'); }

// songs of the library: how fast, and live against offline
for (const f of process.argv.slice(2)) {
  const s = JSON.parse(readFileSync(f)), steps = s.sections.reduce((a, x) => a + (x.bars || 4) * (x.repeat || 1), 0) * 16, e = await X.openEngine(factory, roms, 48000), q = await X.render(e, { song: s, rate: 48000, format: '24', times: table(s.bpm, steps), from: 0, to: Math.min(steps, 256), stems: true });
  console.log(`     ${s.name}: ${q.seconds.toFixed(1)} s in ${q.took.toFixed(1)} s, ${(q.seconds / q.took).toFixed(1)} times faster; the rest ${dB(q.stems.rest).toFixed(0)} dB`);
}
console.log(failures ? failures + ' failed' : 'all passed'); process.exit(failures ? 1 : 0);
