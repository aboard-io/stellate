// Vendored browser libraries (ui/vendor/): inventory, licenses, UMD isolation,
// and integration tests for fflate, mp4-muxer, webm-muxer, marked, midi-file, and tonal.
//   node tests/third-party-web.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UI = path.join(ROOT, 'ui');
const VENDOR = path.join(UI, 'vendor');
const LICENSES = path.join(VENDOR, 'licenses');
const require = createRequire(import.meta.url);

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log('ok   ' + name);
  ++passed;
}

function makeCtx(globals = {}) {
  const ctx = {
    console,
    Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Float32Array, Float64Array,
    ArrayBuffer, DataView, Blob, Response, CompressionStream, DecompressionStream,
    TextEncoder, TextDecoder, atob, btoa, Math, String, Number, Array, Object, Set, Map, Error, RegExp, Date, JSON, Promise,
    ...globals,
  };
  ctx.window = ctx;
  ctx.self = ctx;
  ctx.globalThis = ctx;
  return vm.createContext(ctx);
}

// ---------------------------------------------------------------- 1. vendor inventory, licenses, README, hygiene
await test('every JS/TTF file in ui/vendor/ has a README entry and matching license file', () => {
  const readme = fs.readFileSync(path.join(VENDOR, 'README.md'), 'utf8');
  const files = fs.readdirSync(VENDOR).filter(f => /\.(js|ttf)$/i.test(f)).sort();
  assert.ok(files.length >= 8, 'expected all 8 vendor assets');
  const licenseMap = {
    'abc2svg-1.js': 'abc2svg.LICENSE',
    'abc2svg.ttf': 'abc2svg.LICENSE',
    'fflate.js': 'fflate.LICENSE',
    'mp4-muxer.js': 'mp4-muxer.LICENSE',
    'webm-muxer.js': 'webm-muxer.LICENSE',
    'marked.js': 'marked.LICENSE',
    'midi-file.js': 'midi-file.LICENSE',
    'tonal.js': 'tonal.LICENSE',
  };
  for (const f of files) {
    assert.ok(readme.includes(f), `README.md missing entry for ${f}`);
    const lic = licenseMap[f];
    assert.ok(lic, `no license mapping for ${f}`);
    const full = path.join(LICENSES, lic);
    assert.ok(fs.existsSync(full) && fs.statSync(full).size > 200, `missing or empty license file ${lic}`);
  }
  // Check the 6 new bundles have no S88 globals or dangling sourceMappingURL, and our bundled midi-file/tonal have no require()/process.
  for (const f of ['fflate.js', 'mp4-muxer.js', 'webm-muxer.js', 'marked.js', 'midi-file.js', 'tonal.js']) {
    const src = fs.readFileSync(path.join(VENDOR, f), 'utf8');
    assert.equal(/\bS88[A-Z]/.test(src), false, `${f} must not define S88* globals`);
    assert.equal(/sourceMappingURL=/.test(src), false, `${f} must not dangle sourceMappingURL`);
  }
  for (const f of ['midi-file.js', 'tonal.js']) {
    const src = fs.readFileSync(path.join(VENDOR, f), 'utf8');
    assert.equal(/\brequire\s*\(/.test(src), false, `${f} must not call require()`);
    assert.equal(/\bprocess\./.test(src), false, `${f} must not reference process.*`);
  }
});

// ---------------------------------------------------------------- 2. fflate + S88PNG
await test('fflate + S88PNG round-trip song JSON and sample PCM in stLa chunk', async () => {
  const ctx = makeCtx();
  vm.runInContext(fs.readFileSync(path.join(VENDOR, 'fflate.js'), 'utf8'), ctx, { filename: 'fflate.js' });
  assert.equal(typeof ctx.fflate?.zlibSync, 'function');
  assert.equal(typeof ctx.fflate?.unzlibSync, 'function');
  vm.runInContext(fs.readFileSync(path.join(UI, 'os/core/png.js'), 'utf8'), ctx, { filename: 'png.js' });
  const P = ctx.S88PNG;

  const song = { name: 'FLOPPY TEST', bpm: 124, key: 2, scale: 'DORIAN', tracks: [{ name: 'BASS' }], clips: [{ t: 0, bar: 0, len: 4 }] };
  const pcm = Int16Array.from({ length: 2048 }, (_, i) => Math.round(Math.sin(i * 0.1) * 16000));
  const png = await P.exportSong(song, { NOTE_NAMES: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] }, [{ name: 'Tone', rate: 48000, root: 62, pcm }]);
  assert.deepEqual(Array.from(png.slice(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
  const stLa = P.chunks(png).find(c => c.type === 'stLa');
  assert.ok(stLa, 'stLa chunk present');

  const got = await P.importSong(png);
  assert.deepEqual(JSON.parse(got.json), song);
  assert.equal(got.samples.length, 1);
  assert.equal(got.samples[0].name, 'Tone');
  assert.equal(got.samples[0].rate, 48000);
  assert.equal(got.samples[0].root, 62);
  assert.deepEqual(Array.from(got.samples[0].pcm), Array.from(pcm));

  // Cross-compatibility: fflate output inflates via native DecompressionStream('deflate')
  const sample = new TextEncoder().encode('hello zlib '.repeat(50));
  const z = await P.deflate(sample);
  const inflatedStream = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  assert.deepEqual(Array.from(inflatedStream), Array.from(sample));

  // Fallback without fflate still round-trips
  const fbCtx = makeCtx();
  vm.runInContext(fs.readFileSync(path.join(UI, 'os/core/png.js'), 'utf8'), fbCtx, { filename: 'png.js' });
  const gotFb = await fbCtx.S88PNG.importSong(png);
  assert.deepEqual(JSON.parse(gotFb.json), song);
});

// ---------------------------------------------------------------- 3. mp4-muxer + webm-muxer
await test('Mp4Muxer produces fast-start MP4 (ftyp + moov before mdat) from synthetic chunks', () => {
  const ctx = makeCtx();
  vm.runInContext(fs.readFileSync(path.join(VENDOR, 'mp4-muxer.js'), 'utf8'), ctx, { filename: 'mp4-muxer.js' });
  const Mp4Muxer = ctx.Mp4Muxer;
  assert.equal(typeof Mp4Muxer?.Muxer, 'function');
  assert.equal(typeof Mp4Muxer?.ArrayBufferTarget, 'function');

  // Minimal valid avcC (Baseline L3.1, SPS/PPS stubs)
  const avcC = Uint8Array.from([
    0x01, 0x42, 0xe0, 0x1f, 0xff,
    0xe1, 0x00, 0x04, 0x67, 0x42, 0xe0, 0x1f,
    0x01, 0x00, 0x02, 0x68, 0xce,
  ]);
  const aacDesc = Uint8Array.from([0x11, 0x90]); // AAC-LC, 48 kHz, stereo
  const target = new Mp4Muxer.ArrayBufferTarget();
  const muxer = new Mp4Muxer.Muxer({
    target,
    video: { codec: 'avc', width: 320, height: 180, frameRate: 30 },
    audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 },
    fastStart: 'in-memory',
  });
  const idr = Uint8Array.from([0, 0, 0, 4, 0x65, 0x88, 0x80, 0x40]);
  const nonIdr = Uint8Array.from([0, 0, 0, 4, 0x41, 0x9a, 0x20, 0x10]);
  muxer.addVideoChunkRaw(idr, 'key', 0, 33333, { decoderConfig: { codec: 'avc1.42E01F', codedWidth: 320, codedHeight: 180, description: avcC } });
  muxer.addVideoChunkRaw(nonIdr, 'delta', 33333, 33333);
  muxer.addAudioChunkRaw(Uint8Array.from([0x21, 0x00, 0x49, 0x90]), 'key', 0, 21333, { decoderConfig: { codec: 'mp4a.40.2', numberOfChannels: 2, sampleRate: 48000, description: aacDesc } });
  muxer.finalize();

  const bytes = new Uint8Array(target.buffer);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const boxes = [];
  for (let o = 0; o + 8 <= bytes.length;) {
    const size = dv.getUint32(o);
    const type = String.fromCharCode(bytes[o + 4], bytes[o + 5], bytes[o + 6], bytes[o + 7]);
    boxes.push(type);
    if (size < 8) break;
    o += size;
  }
  assert.equal(boxes[0], 'ftyp', 'MP4 must start with ftyp');
  assert.ok(boxes.includes('moov') && boxes.includes('mdat'), 'MP4 must contain moov and mdat');
  assert.ok(boxes.indexOf('moov') < boxes.indexOf('mdat'), 'fastStart in-memory must place moov before mdat');
  assert.ok(require(path.join(VENDOR, 'mp4-muxer.js')).Muxer, 'CommonJS require exports Muxer');
});

await test('WebMMuxer produces valid EBML/WebM header from synthetic VP9 + Opus chunks', () => {
  const ctx = makeCtx();
  vm.runInContext(fs.readFileSync(path.join(VENDOR, 'webm-muxer.js'), 'utf8'), ctx, { filename: 'webm-muxer.js' });
  const WebMMuxer = ctx.WebMMuxer;
  assert.equal(typeof WebMMuxer?.Muxer, 'function');
  const opusHead = new TextEncoder().encode('OpusHead\x01\x02\x38\x01\x80\xbb\x00\x00\x00\x00\x00');
  const target = new WebMMuxer.ArrayBufferTarget();
  const muxer = new WebMMuxer.Muxer({
    target,
    video: { codec: 'V_VP9', width: 320, height: 180, frameRate: 30 },
    audio: { codec: 'A_OPUS', numberOfChannels: 2, sampleRate: 48000 },
  });
  muxer.addVideoChunkRaw(Uint8Array.from([0x82, 0x49, 0x83, 0x42, 0x00]), 'key', 0);
  muxer.addVideoChunkRaw(Uint8Array.from([0x86, 0x01, 0x02, 0x03]), 'delta', 33333);
  muxer.addAudioChunkRaw(Uint8Array.from([0xfc, 0x01, 0x02, 0x03]), 'key', 0, { decoderConfig: { codec: 'opus', numberOfChannels: 2, sampleRate: 48000, description: opusHead } });
  muxer.finalize();

  const bytes = new Uint8Array(target.buffer);
  assert.deepEqual(Array.from(bytes.slice(0, 4)), [0x1a, 0x45, 0xdf, 0xa3], 'WebM must start with EBML magic');
  const ascii = String.fromCharCode(...bytes.slice(0, 64));
  assert.ok(ascii.includes('webm'), 'WebM DocType header must say webm');
  assert.ok(require(path.join(VENDOR, 'webm-muxer.js')).Muxer, 'CommonJS require exports Muxer');
});

// ---------------------------------------------------------------- 4. marked + S88Chapter
await test('marked + S88Chapter.prose renders anchors, tables, nested lists, SPL code, figures, and escapes HTML', () => {
  const ctx = makeCtx();
  vm.runInContext(fs.readFileSync(path.join(VENDOR, 'marked.js'), 'utf8'), ctx, { filename: 'marked.js' });
  vm.runInContext(fs.readFileSync(path.join(UI, 'chapter.js'), 'utf8'), ctx, { filename: 'chapter.js' });
  const Ch = ctx.S88Chapter;
  const md = [
    '# Title',
    '',
    '## First `Step`',
    '',
    '## First Step',
    '',
    '> Helpful note',
    '',
    '![Diagram](../pic/flow.png)',
    '',
    '```spl',
    'bpm 120',
    'note C4',
    '```',
    '',
    '| Col A | Col B |',
    '| --- | --- |',
    '| 1 | `two` |',
    '',
    '- Outer',
    '  - Inner',
    '',
    '[Next](other.md#part) [Bad](javascript:alert(1)) <script>alert(2)</script>',
  ].join('\n');
  const html = Ch.prose(md);
  assert.ok(!html.includes('<h1'), 'h1 consumed without rendering');
  assert.ok(html.includes('<h2 data-at="first-step">First <code>Step</code></h2>'), 'heading anchor matches slug');
  assert.ok(html.includes('<h2 data-at="first-step-2">First Step</h2>'), 'duplicate heading gets -2 suffix');
  assert.ok(html.includes('<div class="wnote"><p>Helpful note</p>'), 'blockquote renders as .wnote');
  assert.ok(html.includes('<figure><img src="docs/pic/flow.png" alt="" loading="lazy" decoding="async"><figcaption>Diagram</figcaption></figure>'), 'figure src strips ../ and prefixes docs/');
  assert.ok(html.includes('<pre><code class="language-spl">bpm 120\nnote C4</code></pre>'), 'SPL code fence preserves language-spl');
  assert.ok(html.includes('<table>') && html.includes('<th>Col A</th>') && html.includes('<td><code>two</code></td>'), 'GFM table renders cleanly');
  assert.ok(html.includes('<ul>') && (html.match(/<ul>/g) || []).length >= 2, 'nested list renders nested ul');
  assert.ok(html.includes('<a href="other.md#part">Next</a>'), 'relative .md link preserved');
  assert.ok(!html.includes('javascript:'), 'javascript: URL blocked');
  assert.ok(!html.includes('<script>'), 'raw HTML script escaped');
  assert.ok(html.includes('&lt;script&gt;alert(2)&lt;/script&gt;'), 'escaped raw HTML kept as text');

  // Inline API + fallback without marked
  assert.ok(Ch.inline('**Bold** `code` ![drop](x.png)').includes('<strong>Bold</strong>'));
  assert.ok(!Ch.inline('![drop](x.png)').includes('<img'));
  const fbCtx = makeCtx();
  vm.runInContext(fs.readFileSync(path.join(UI, 'chapter.js'), 'utf8'), fbCtx, { filename: 'chapter.js' });
  const fbHtml = fbCtx.S88Chapter.prose(md);
  assert.ok(fbHtml.includes('data-at="first-step"') && fbHtml.includes('class="language-spl"'), 'fallback without marked keeps anchors and language-spl');
});

// ---------------------------------------------------------------- 5. midi-file + S88MidiFile
await test('MidiFileLib + S88MidiFile handles Format 0/1, running status, SysEx, tempo, lyrics, UTF-8, and fallback', () => {
  const ctx = makeCtx();
  vm.runInContext(fs.readFileSync(path.join(VENDOR, 'midi-file.js'), 'utf8'), ctx, { filename: 'midi-file.js' });
  assert.equal(typeof ctx.MidiFileLib?.parseMidi, 'function');
  assert.equal(typeof ctx.MidiFileLib?.writeMidi, 'function');
  assert.equal(typeof require(path.join(VENDOR, 'midi-file.js')).parseMidi, 'function');
  vm.runInContext(fs.readFileSync(path.join(UI, 'os/doc/midi-file.js'), 'utf8'), ctx, { filename: 'midi-file.js' });
  const MF = ctx.S88MidiFile;

  const u16 = n => [n >> 8, n & 255];
  const u32 = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const enc = s => Array.from(new TextEncoder().encode(s));
  const meta = (k, d) => [0xff, k, d.length, ...d];
  const smf = (format, div, ...tracks) => Uint8Array.from([
    ...enc('MThd'), ...u32(6), ...u16(format), ...u16(tracks.length), ...u16(div),
    ...tracks.flatMap(t => [...enc('MTrk'), ...u32(t.length + 4), ...t, 0, 0xff, 0x2f, 0]),
  ]);

  // Format 0 with running status, SysEx, tempo, lyrics, note-on vel 0 note-off
  const f0 = smf(0, 480, [
    0, ...meta(0x51, [0x07, 0xa1, 0x20]), // 120 BPM
    0, ...meta(0x58, [4, 2, 24, 8]),
    0, 0xf0, 0x05, 0x7e, 0x7f, 0x06, 0x01, 0xf7, // SysEx
    0, 0xc0, 73, // Flute
    0, ...meta(0x05, enc('La ')),
    0, 0x90, 60, 100,
    0x81, 0x70, 60, 0, // VLQ 240, running status note-off
    0, ...meta(0x05, enc('la')),
    0, 64, 90, // running status note-on
    0x81, 0x70, 64, 0,
  ]);
  const r0 = MF.read(f0, 'f0.mid');
  assert.equal(r0.tempos[0].bpm, 120);
  assert.equal(r0.parts.length, 1);
  assert.deepEqual(Array.from(r0.parts[0].notes, n => [n.n, n.v, n.w]), [[60, 100, 'La'], [64, 90, 'la']]);

  // Format 1 write -> read round-trip including non-ASCII UTF-8 track name + lyrics + tempo + marker
  const score = {
    name: 'Café',
    end: 4,
    tempos: [{ t: 0, bpm: 105 }],
    meters: [{ t: 0, num: 4, den: 4 }],
    keys: [{ t: 0, key: 0, fifths: 0, minor: false }],
    marks: [{ t: 2, text: 'Chorus' }],
    parts: [{
      name: 'Keys É',
      program: 0,
      drums: false,
      level: 100,
      pan: 64,
      notes: [
        { t: 0, d: 1, n: 60, v: 96, w: 'Hel-' },
        { t: 1, d: 1, n: 64, v: 88, w: 'lo' },
      ],
    }],
  };
  const bytes = MF.write(score);
  assert.ok(MF.is(bytes));
  const r1 = MF.read(bytes, 'cafe.mid');
  assert.equal(r1.name, 'Café');
  assert.equal(r1.parts[0].name, 'Keys É');
  assert.equal(r1.marks[0].text, 'Chorus');
  assert.ok(Math.abs(r1.tempos[0].bpm - 105) < 0.05);
  assert.deepEqual(Array.from(r1.parts[0].notes, n => [n.n, n.v, n.w]), [[60, 96, 'Hel-'], [64, 88, 'lo']]);

  // Damaged file still falls back cleanly without throwing
  const damaged = MF.read(f0.slice(0, -5), 'broken.mid');
  assert.match(damaged.left.join(' '), /damaged/);
});

// ---------------------------------------------------------------- 6. tonal + S88Chords
await test('Tonal + S88Chords handles chord intervals, enharmonic spellings, intervals, and diatonic queries', () => {
  const ctx = makeCtx();
  vm.runInContext(fs.readFileSync(path.join(VENDOR, 'tonal.js'), 'utf8'), ctx, { filename: 'tonal.js' });
  assert.equal(typeof ctx.Tonal?.ChordType?.get, 'function');
  assert.equal(typeof require(path.join(VENDOR, 'tonal.js')).Note?.chroma, 'function');
  vm.runInContext(fs.readFileSync(path.join(UI, 'model.js'), 'utf8'), ctx, { filename: 'model.js' });
  vm.runInContext(fs.readFileSync(path.join(UI, 'os/music/theory.js'), 'utf8'), ctx, { filename: 'theory.js' });
  const H = ctx.S88Chords;

  assert.deepEqual(Array.from(H.intervals('MAJ')), [0, 4, 7]);
  assert.deepEqual(Array.from(H.intervals('MIN')), [0, 3, 7]);
  assert.deepEqual(Array.from(H.intervals('M7B5')), [0, 3, 6, 10]);
  assert.deepEqual(Array.from(H.intervals('11')), [0, 4, 7, 10, 14, 17], '11 preserves Stellate 6-note voicing');
  assert.deepEqual(Array.from(H.intervals('maj9')), [0, 4, 7, 11, 14], 'extended Tonal chord symbol resolved');
  assert.equal(H.enharmonic('C#'), 'Db');
  assert.equal(H.enharmonic('Gb'), 'F#');
  assert.equal(H.intervalName('C4', 'G4'), '5P');
  assert.equal(H.intervalName(7), '5P');
  assert.equal(H.rootPc({ root: 'Fx' }, { key: 0, scale: 'MAJOR' }), 7, 'double sharp handled via Tonal.Note.chroma');
  assert.equal(H.diatonic('II', { key: 0, scale: 'MAJOR' }), 'MIN');
  assert.equal(H.diatonic('VII', { key: 0, scale: 'MAJOR' }), 'DIM');

  // Fallback without Tonal
  const fbCtx = makeCtx();
  vm.runInContext(fs.readFileSync(path.join(UI, 'model.js'), 'utf8'), fbCtx, { filename: 'model.js' });
  vm.runInContext(fs.readFileSync(path.join(UI, 'os/music/theory.js'), 'utf8'), fbCtx, { filename: 'theory.js' });
  assert.deepEqual(Array.from(fbCtx.S88Chords.intervals('MAJ7')), [0, 4, 7, 11]);
  assert.equal(fbCtx.S88Chords.enharmonic('C#'), 'Db');
  assert.equal(fbCtx.S88Chords.intervalName(7), '5P');
});

console.log(`third-party-web: ${passed} passed`);
