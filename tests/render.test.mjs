// RENDER KARAOKE's pure parts (docs/STELLATE88.md 43.30): the film's container as os/host/mkv.js writes it, read back
// (and by ffprobe, where the machine has one), and the plan: which samples each frame holds, where the bars fall.
//   node tests/render.test.mjs
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
const ctx = vm.createContext({ S88L10n, window: {}, Uint8Array, Uint32Array, DataView, Math, String, Set, Array, Error });
vm.runInContext(readFileSync(new URL('../ui/os/host/mkv.js', import.meta.url), 'utf8'), ctx);
const Mkv = ctx.window.S88Mkv;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

// ---------------------------------------------------------------- the container
// three seconds: 90 pictures at 30 a second (a key frame every 2 s), 150 packets of sound of 20 ms
const chunks = [];
for (let k = 0; k < 90; ++k) chunks.push({ track: 1, ms: k * 1000 / 30, key: k % 60 === 0, data: Uint8Array.from({ length: 40 + k }, (_, i) => (i * 7 + k) & 255) });
for (let k = 0; k < 150; ++k) chunks.push({ track: 2, ms: k * 20, key: true, data: Uint8Array.from({ length: 30 }, (_, i) => i ? (i + k) & 255 : 0xFC) }); // (0xFC: an Opus packet of one 20 ms frame, so a reader's parser takes it)
const film = { video: { codec: 'V_VP9', w: 960, h: 600, fps: 30 }, audio: { codec: 'A_OPUS', rate: 48000, channels: 2, priv: Mkv.opusHead(2, 48000, 312), delayNs: 6500000, prerollNs: 80000000 }, chunks, ms: 3000, app: 'TEST' };
const padded = Mkv.read(Mkv.mux({...film, chunks:[...chunks.slice(0,-1), {...chunks.at(-1), discardNs:13500000}]}));
check(padded.blocks.length === chunks.length && padded.blocks.at(-1).discardNs === 13500000 &&
  padded.blocks.at(-1).track === 2 && padded.cuesOk, 'terminal Opus padding survives the block group and cue offsets');
const bytes = Mkv.mux(film), r = Mkv.read(bytes);
check(bytes[0] === 0x1A && bytes[1] === 0x45 && bytes[2] === 0xDF && bytes[3] === 0xA3, 'an EBML file');
check(r && r.doc === 'webm' && r.ms === 3000 && r.scale === 1000000, 'a WebM, 3 s long, in milliseconds');
check(r.tracks.length === 2 && r.tracks[0].type === 'video' && r.tracks[0].codec === 'V_VP9' && r.tracks[0].w === 960 && r.tracks[0].h === 600, 'the video track: VP9, 960 x 600');
check(r.tracks[1].type === 'audio' && r.tracks[1].codec === 'A_OPUS' && r.tracks[1].rate === 48000 && r.tracks[1].channels === 2 && String.fromCharCode(...r.tracks[1].priv.slice(0, 8)) === 'OpusHead', 'the audio track: Opus, 48 kHz, stereo, its head');
const v = r.blocks.filter(b => b.track === 1), a = r.blocks.filter(b => b.track === 2);
check(v.length === 90 && a.length === 150, 'every picture and every packet is in it: ' + v.length + ', ' + a.length);
check(v.every((b, k) => b.ms === Math.round(k * 1000 / 30) && b.size === 40 + k && b.key === (k % 60 === 0)), 'the pictures at their times, their bytes whole, the key frames marked');
check(a.every((b, k) => b.ms === k * 20 && b.key), 'the sound at its times');
check(r.blocks.every((b, i) => i === 0 || b.ms >= r.blocks[i - 1].ms), 'the blocks in the order of their times');
check(r.clusters === 2 && r.cues.length === 2 && r.cues[1].ms === 2000 && r.cuesOk, 'a cluster from each key frame, a cue to each, pointing at it');
// a long film: no block's time past the 16 bits it has from its cluster (a key frame only every 40 s)
{ const long = []; for (let k = 0; k < 100; ++k) long.push({ track: 1, ms: k * 1000, key: k % 40 === 0, data: new Uint8Array(5) });
  const q = Mkv.read(Mkv.mux({ video: film.video, audio: null, chunks: long, ms: 100000 }));
  check(q && q.blocks.length === 100 && q.blocks.every((b, k) => b.ms === k * 1000) && q.clusters >= 4 && q.tracks.length === 1, 'a film whose key frames are 40 s apart: clusters cut before a time overflows; no audio track when there is none'); }
// H.264 or AAC make a Matroska file, not a WebM
check(Mkv.read(Mkv.mux({ video: { codec: 'V_MPEG4/ISO/AVC', w: 320, h: 200, fps: 25, priv: new Uint8Array(8) }, audio: null, chunks: [], ms: 0 })).doc === 'matroska' && !Mkv.webm({ codec: 'V_VP9' }, { codec: 'A_AAC' }), 'H.264 or AAC: a .mkv');
check(Mkv.read(new Uint8Array(40)) === null && Mkv.read(bytes.slice(0, bytes.length - 9)) === null, 'not a film, or a film cut short: null');
// ffprobe, where there is one: the same file as another program reads it
{ const dir = mkdtempSync(join(tmpdir(), 's88mkv-')), f = join(dir, 't.webm'); writeFileSync(f, bytes);
  const p = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,sample_rate,channels:format=format_name,duration', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'json', f], { encoding: 'utf8' });
  if (p.error || p.status == null) console.log('     (no ffprobe here: not checked by it)');
  else { let j = null; try { j = JSON.parse(p.stdout); } catch (e) { /* said below */ }
    const st = (j && j.streams) || [];
    check(p.status === 0 && st.length === 2 && st[0].codec_name === 'vp9' && st[0].width === 960 && +st[0].nb_read_packets === 90 && st[1].codec_name === 'opus' && +st[1].nb_read_packets === 150 && /webm/.test(j.format.format_name) && Math.abs(+j.format.duration - 3) < 0.05,
      'ffprobe reads it: vp9 960 wide with 90 packets, opus with 150, 3 s: ' + (p.stderr || '').slice(0, 200)); }
  rmSync(dir, { recursive: true, force: true }); }

// ---------------------------------------------------------------- the plan
const app = { vid: { of: () => ({}) } }, pc = vm.createContext({ S88L10n, window: { S88Host: {}, S88: {}, S88C: { defs() {} }, S88App: app, S88Edits: {} }, Math, String, Float32Array, Promise, Object, Error });
vm.runInContext(readFileSync(new URL('../ui/os/app/render.js', import.meta.url), 'utf8'), pc);
const R = app.render;
{ const p = R.plan({ bpm: 120, bars: 8, fps: 30 });
  check(p.songFrames === 480 && p.frames === 480 + 90 && p.stopAt === 16 * 48000 && p.samples === 19 * 48000 && p.ms === 19000, '8 bars at 120: 16 s, 480 frames, then 3 s of ring-out');
  check(p.at(0) === 0 && p.at(1) === 1600 && p.at(p.frames) === p.samples, '1600 samples a frame at 30 a second');
  check(p.frameOfBar(0) === 0 && p.frameOfBar(1) === 60 && p.frameOfBar(8) === p.songFrames && p.stepAt(60) === 16 && p.stepAt(30) === 8, 'a bar every 60 frames: bar 2 begins on frame 60, step 16'); }
{ const p = R.plan({ bpm: 104, bars: 96, fps: 25, tail: 0 }); let ok = true, sum = 0;
  for (let k = 0; k < p.frames; ++k) { const n = p.at(k + 1) - p.at(k); sum += n; if (n !== 1920) ok = false; }
  check(ok && sum === p.samples && p.frames === p.songFrames && p.songFrames === Math.ceil(96 * 240 / 104 * 25), '25 a second: 1920 samples a frame, the frames of 96 bars at 104');
  check(Math.abs(p.stopAt / 48000 - 96 * 240 / 104) < 1 / 48000 && p.stopAt <= p.samples, 'the song ends on its sample, inside the last frame');
  let late = 0; for (let b = 0; b <= 96; ++b) { const k = p.frameOfBar(b), d = k / 25 - b * 240 / 104; if (d < -1e-9 || d >= 1 / 25) late++; }
  check(late === 0, 'each bar\'s first frame begins within a frame of the bar: nothing drifts over the song'); }
{ const p = R.plan({ bpm: 133, bars: 7, fps: 30, rate: 44100 }); let sum = 0, bad = 0;
  for (let k = 0; k < p.frames; ++k) { const n = p.at(k + 1) - p.at(k); sum += n; if (n !== 1470) bad++; }
  check(!bad && sum === p.samples, 'at 44.1 kHz: 1470 samples a frame'); }

console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
