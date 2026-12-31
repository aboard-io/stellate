// Vendored browser libraries (ui/vendor/): inventory, licenses, UMD isolation,
// and what mp4-muxer and marked do here.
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
  assert.ok(files.length >= 4, 'expected all 4 vendor assets');
  const licenseMap = {
    'abc2svg-1.js': 'abc2svg.LICENSE',
    'abc2svg.ttf': 'abc2svg.LICENSE',
    'mp4-muxer.js': 'mp4-muxer.LICENSE',
    'marked.js': 'marked.LICENSE',
    'codemirror.js': 'codemirror.LICENSE',
  };
  for (const f of files) {
    assert.ok(readme.includes(f), `README.md missing entry for ${f}`);
    const lic = licenseMap[f];
    assert.ok(lic, `no license mapping for ${f}`);
    const full = path.join(LICENSES, lic);
    assert.ok(fs.existsSync(full) && fs.statSync(full).size > 200, `missing or empty license file ${lic}`);
  }
  // no S88 globals and no dangling sourceMappingURL
  for (const f of ['mp4-muxer.js', 'marked.js']) {
    const src = fs.readFileSync(path.join(VENDOR, f), 'utf8');
    assert.equal(/\bS88[A-Z]/.test(src), false, `${f} must not define S88* globals`);
    assert.equal(/sourceMappingURL=/.test(src), false, `${f} must not dangle sourceMappingURL`);
  }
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

  // Inline API, and before marked has come
  assert.ok(Ch.inline('**Bold** `code` ![drop](x.png)').includes('<strong>Bold</strong>'));
  assert.ok(!Ch.inline('![drop](x.png)').includes('<img'));
  const bare = makeCtx();
  vm.runInContext(fs.readFileSync(path.join(UI, 'chapter.js'), 'utf8'), bare, { filename: 'chapter.js' });
  assert.throws(() => bare.S88Chapter.prose(md), /ready\(\)/, 'without marked it says to wait');
});


console.log(`third-party-web: ${passed} passed`);
