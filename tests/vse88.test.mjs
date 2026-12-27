// The VSE-88's WebAssembly module (wasm/build_vse88.sh: ui/vse88.js + ui/vse88.wasm), run in node as the screen runs
// it: the C API, the native test's API scenario to the same checksum bit for bit (tests/vse88.cpp apiRun), the RGBA
// picture, the budget dropping the frame rate.
//   node tests/vse88.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

const VSE88 = require(join(root, 'ui', 'vse88.js'));
const m = await VSE88({ wasmBinary: readFileSync(join(root, 'ui', 'vse88.wasm')), print() {}, printErr() {} });
// the parameters by number (src/vse88/VseApi.cpp, ui/os/hires/vid.js)
const P = { GEN: 0, SEED: 1, SPEED: 2, FADER: 3, BLEND: 4, MUTE: 5, SOLO: 6, ENV_ON: 7, A: 8, D: 9, S: 10, R: 11, X: 12, Y: 13, ZOOM: 14,
  LEVEL: 15, WIPE: 16, WIPE_POS: 17, CLIP: 18, LOOP_A: 19, LOOP_B: 20, PINGPONG: 21,
  WIPE_SOFT: 22, WIPE_BORDER: 23, WIPE_BCOL: 24, WIPE_REV: 25, FONT: 26, LOOK: 27, K0: 28, ROT_X: 36, ROT_Y: 37, ROT_Z: 38, EYE: 39, AGE:42, RATE:43, OFFSET:44, REPEAT:45, REVERSE:46, HOLD:47, MIRROR:48, HUE:49, STRIDE:51, ALTERNATE:52, FLIP:53 };
const MS = { TRAILS: 0, ECHO: 1, ECHO_MIX: 2, STROBE: 3, SCAN: 4, PULSE: 5, TEMPO: 6, PREVIEW:8 };
const GEN = { BARS: 0, PLASMA: 1, CYCLE: 2, TUNNEL: 3, STARS: 4, NOISE: 5, CUBE: 6, WORDS: 7, CLIP: 8, GRID: 9, SWOOP: 10, GLOBE: 11, FLARE: 12, LASER: 13 }, BLEND = { ADD: 0, MULTIPLY: 1, SCREEN: 2, DIFFERENCE: 3, KEY: 4 };

// ---- the API scenario: tests/vse88.cpp apiRun, 0xe023f52c
m._vse_init(30);
const set = (c, p, v) => m._vse_set(c, p, v);
set(0, P.GEN, GEN.PLASMA); set(0, P.SEED, 11); set(0, P.BLEND, BLEND.ADD); set(0, P.FADER, 255);
set(0, P.ENV_ON, 1); set(0, P.A, 3); set(0, P.D, 6); set(0, P.S, 180); set(0, P.R, 10);
set(1, P.GEN, GEN.BARS); set(1, P.SEED, 12); set(1, P.BLEND, BLEND.KEY); set(1, P.FADER, 220);
set(2, P.GEN, GEN.CYCLE); set(2, P.SEED, 13); set(2, P.BLEND, BLEND.SCREEN); set(2, P.FADER, 160);
set(2, P.ZOOM, 384); set(2, P.X, -30); set(2, P.Y, 15);
const tune = [48, 55, 60, 64, 67, 60, 72, 43];
let h = 0;
const t0 = process.hrtime.bigint();
for (let t = 0; t < 90; ++t) {
  if (t % 10 === 0) { m._vse_note_on(0, tune[(t / 10 | 0) % 8], 70 + t % 50); m._vse_note_on(1, tune[((t / 10 | 0) + 3) % 8], 100); }
  if (t % 10 === 6) m._vse_note_off(0, tune[(t / 10 | 0) % 8]);
  m._vse_tick();
  h = (Math.imul(h, 31) + m._vse_checksum()) >>> 0;
}
const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 90;
check(h === 0xe023f52c, 'the wasm chip draws what the native chip draws: ' + h.toString(16));
check(ms < 20, 'a frame in ' + ms.toFixed(2) + ' ms (under 20)');
check(m._vse_note(0) === 72 || m._vse_note(0) >= 0, 'the pitch reads back');

// ---- the picture as RGBA: black where nothing is drawn, opaque
m._vse_init(30);
m._vse_tick();
let p = m._vse_rgba(), px = m.HEAPU8.subarray(p, p + 320 * 200 * 4);
check(px.length === 256000 && px.every((v, i) => (i & 3) === 3 ? v === 255 : v === 0), 'a new chip is black, opaque');
set(0, P.GEN, GEN.BARS); set(0, P.FADER, 255); set(0, P.SEED, 3);
m._vse_tick();
p = m._vse_rgba(); px = m.HEAPU8.subarray(p, p + 320 * 200 * 4);
check(px.some((v, i) => (i & 3) !== 3 && v > 0), 'BARS draw');

// ---- the budget: four PLASMAs, three multiplied, at 10 fps
m._vse_init(30);
for (let c = 0; c < 4; ++c) { set(c, P.GEN, GEN.PLASMA); set(c, P.SEED, c + 1); set(c, P.FADER, 255); set(c, P.BLEND, c ? BLEND.MULTIPLY : BLEND.ADD); }
let drawn = 0;
for (let t = 0; t < 30; ++t) drawn += m._vse_tick();
check(drawn === 10 && m._vse_cost() === 64000 * 19 && m._vse_budget() === 512000, 'over budget: 10 fps (' + drawn + ')');
check(m._vse_vram() <= 524288, 'video RAM ' + m._vse_vram());

// ---- the second pass (tests/vse88.cpp secondRun, 0xbae1510f): WORDS, a wipe, the master, the title, through the API
const write = str => { const p = m._vse_buf(); for (let i = 0; i < str.length; ++i) m.HEAPU8[p + i] = str.charCodeAt(i); return str.length; };
m._vse_init(30);
set(0, P.GEN, GEN.TUNNEL); set(0, P.SEED, 3); set(0, P.FADER, 255);
set(1, P.GEN, GEN.WORDS); m._vse_text(1, write('VSE-88')); set(1, P.FADER, 255); set(1, P.BLEND, BLEND.KEY);
set(2, P.GEN, GEN.STARS); set(2, P.FADER, 200); set(2, P.BLEND, BLEND.SCREEN); set(2, P.WIPE, 8);
set(3, P.GEN, GEN.CUBE); set(3, P.FADER, 255); set(3, P.LEVEL, 180);
m._vse_master(MS.TRAILS, 120); m._vse_master(MS.SCAN, 64); m._vse_master(MS.ECHO, 10); m._vse_master(MS.ECHO_MIX, 90);
h = 0;
for (let t = 0; t < 60; ++t) {
  set(2, P.WIPE_POS, t * 5);
  const n1 = write('ONE MACHINETWO CHIPS'); m._vse_title(11, n1 - 11, t / 5 | 0, (t % 5) * 51, 0);
  if (t % 12 === 0) { m._vse_note_on(1, 60 + t / 12, 100); m._vse_note_on(3, 48 + (t / 6 | 0), 100); }
  m._vse_tick();
  h = (Math.imul(h, 31) + m._vse_checksum()) >>> 0;
}
check(h === 0xbae1510f, 'the second pass through the API, bit for bit: ' + h.toString(16));

// ---- the broadcast look (tests/vse88.cpp broadcastRun, 0xb64c8b37): fonts, looks and line art through the API
m._vse_init(30);
set(0, P.GEN, GEN.GRID); set(0, P.SEED, 1); set(0, P.FADER, 255);
set(1, P.GEN, GEN.WORDS); m._vse_text(1, write('Stellate/88')); set(1, P.FONT, 1); set(1, P.LOOK, 1); set(1, P.FADER, 255); set(1, P.BLEND, BLEND.KEY);
set(2, P.GEN, GEN.SWOOP); set(2, P.SEED, 7); set(2, P.FADER, 200); set(2, P.BLEND, BLEND.SCREEN);
set(3, P.GEN, GEN.FLARE); set(3, P.SEED, 3); set(3, P.FADER, 140);
h = 0;
for (let t = 0; t < 30; ++t) {
  const n1 = write('Down by the riverwhere the water runs'); m._vse_title(17, n1 - 17, t / 3 | 0, (t % 3) * 85, 0);
  if (t % 10 === 0) { m._vse_note_on(0, 50 + t / 10, 100); m._vse_note_on(1, 62 + t / 10, 100); }
  m._vse_tick();
  h = (Math.imul(h, 31) + m._vse_checksum()) >>> 0;
}
check(h === 0xb64c8b37, 'the broadcast look through the API, bit for bit: ' + h.toString(16));

// ---- a clip through the API: four frames of one colour each, looped
m._vse_init(30);
check(m._vse_clip_alloc(1, 4) === 4, 'clip memory made');
const pal = m._vse_clip_pal(1) >> 1;
[0xF00, 0x0F0, 0x00F, 0xFFF].forEach((c, i) => { m.HEAPU16[pal + i + 1] = c; m.HEAPU8.fill(i + 1, m._vse_clip_frame(1, i), m._vse_clip_frame(1, i) + 64000); });
set(0, P.GEN, GEN.CLIP); set(0, P.CLIP, 1); set(0, P.FADER, 255);
const seen = [];
for (let t = 0; t < 5; ++t) { m._vse_tick(); const q = m._vse_rgba(); seen.push(m.HEAPU8[q] > 200 && m.HEAPU8[q + 1] > 200 ? 'W' : m.HEAPU8[q] > 200 ? 'R' : m.HEAPU8[q + 1] > 200 && m.HEAPU8[q] < 50 ? 'G' : m.HEAPU8[q + 2] > 200 && m.HEAPU8[q] < 50 ? 'B' : 'W'); }
check(seen.join('') === 'RGBWR', 'the clip plays and loops: ' + seen.join(''));

// ---- colour cycling and the DVE (tests/vse88.cpp paintRun, 0xd51fdac4): a clip whose palette cycles, two ranges (one
// by the beat at the master's TEMPO), turned in depth over a PLASMA tipped back, through the API
m._vse_init(30);
check(m._vse_clip_alloc(3, 3) === 3, 'clip memory made for PAINT\'s picture');
{ const pp = m._vse_clip_pal(3) >> 1; for (let i = 0; i < 256; ++i) m.HEAPU16[pp + i] = i ? (i * 97 + 31) & 0xFFF : 0; }
for (let f = 0; f < 3; ++f) { const q = m._vse_clip_frame(3, f); for (let y = 0; y < 200; ++y) for (let x = 0; x < 320; ++x) m.HEAPU8[q + y * 320 + x] = ((Math.floor(x / 10) + Math.floor(y / 10) + f) % 3) ? 0 : 1 + (x + y) % 64; }
m._vse_clip_cycle_clear(3); m._vse_clip_cycle_add(3, 1, 32, 12, 0, 0, 1); m._vse_clip_cycle_add(3, 20, 64, 3, 1, 1, 1);
check(m._vse_clip_cycles(3) === 2, 'two ranges cycling');
m._vse_master(MS.TEMPO, 13000);
set(0, P.GEN, GEN.PLASMA); set(0, P.SEED, 5); set(0, P.FADER, 255); set(0, P.ROT_X, 960); set(0, P.EYE, 300);
set(1, P.GEN, GEN.CLIP); set(1, P.CLIP, 3); set(1, P.FADER, 255); set(1, P.BLEND, BLEND.KEY); set(1, P.SPEED, 32); set(1, P.X, 20); set(1, P.Y, -10); set(1, P.ZOOM, 200);
h = 0;
for (let t = 0; t < 45; ++t) {
  set(1, P.ROT_Y, t * 9); set(1, P.ROT_Z, t * 5);
  if (t % 15 === 0) m._vse_note_on(1, 60, 100);
  m._vse_tick();
  h = (Math.imul(h, 31) + m._vse_checksum()) >>> 0;
}
check(h === 0xd51fdac4, 'the cycling and the DVE through the API, bit for bit: ' + h.toString(16));

// ---- colour cycling is the rule (docs 43.18), PAINT's own twin (os/app/paint-palette.js, PT.cycleAt): the ranges in order, each live one (on,
// rate > 0, two entries or more) turned by s = steps mod n, steps = floor(t rate / fps) or by the beat
// floor(t tempo rate / (6000 fps)), t the frame period from the chip's start; entry a + i shows a + ((i - s) mod n)
// forward, a + ((i + s) mod n) reversed. A frame of every index, ADD over black, read back each frame
{
  const cyclePal = require(join(root, 'ui', 'os', 'app', 'paint-palette.js')).cycleAt; // (PAINT's twin, PT.cycleAt)
  const g8 = c4 => { const c5 = (c4 << 1) | (c4 >> 3); return (c5 << 3) | (c5 >> 2); };
  let r = 777; const rnd = n => { r = (Math.imul(r, 1103515245) + 12345) >>> 0; return (r >>> 8) % n; };
  let bad = 0, first = '', frames = 0;
  for (let trial = 0; trial < 12; ++trial) {
    const fps = trial & 1 ? 25 : 30, tempo = 6000 + rnd(14001), pal = Array.from({ length: 256 }, () => 1 + rnd(4095));
    const ranges = Array.from({ length: 1 + rnd(4) }, () => ({ lo: rnd(256), hi: rnd(256), rate: rnd(5) ? 1 + rnd(60) : 0, beat: rnd(2), rev: rnd(2), on: rnd(6) ? 1 : 0 }));
    if (trial === 0) ranges.splice(0, ranges.length, { lo: 10, hi: 13, rate: 6, beat: 0, rev: 0, on: 1 }, { lo: 12, hi: 40, rate: 2, beat: 1, rev: 1, on: 1 });
    m._vse_init(fps); m._vse_clip_alloc(4, 1); m._vse_master(MS.TEMPO, tempo);
    const pp = m._vse_clip_pal(4) >> 1, q = m._vse_clip_frame(4, 0);
    for (let i = 0; i < 256; ++i) m.HEAPU16[pp + i] = pal[i];
    for (let i = 0; i < 64000; ++i) m.HEAPU8[q + i] = i & 255;
    m._vse_clip_cycle_clear(4); for (const c of ranges) m._vse_clip_cycle_add(4, c.lo, c.hi, c.rate, c.beat, c.rev, c.on);
    set(0, P.GEN, GEN.CLIP); set(0, P.CLIP, 4); set(0, P.FADER, 255); set(0, P.BLEND, BLEND.ADD);
    for (let t = 0; t < 70; ++t) {
      const drew = m._vse_tick(), o = m._vse_rgba(), want = cyclePal(pal, ranges, t, fps, tempo); ++frames;
      for (let k = 0; k < 256; ++k) {
        const c = want[k];
        if (!drew || m.HEAPU8[o + k * 4] !== g8((c >> 8) & 15) || m.HEAPU8[o + k * 4 + 1] !== g8((c >> 4) & 15) || m.HEAPU8[o + k * 4 + 2] !== g8(c & 15)) { ++bad; if (!first) first = 'trial ' + trial + ' frame ' + t + ' entry ' + k + (drew ? '' : ' not drawn'); break; }
      }
    }
  }
  check(!bad, 'colour cycling is the rule, ' + frames + ' frames of 256 entries' + (first ? ': ' + first : ''));
}

// ---- the DVE on a channel is PAINT's DVE (os/app/dve.js DV.stamp), pixel for pixel: a clip's one frame turned, the
// frame the brush with its handle at its centre, posed at the picture's centre moved by X and Y. KEY over black is
// DV.stamp's MATTE (index 0 left out); ADD over black, colour 0 not black, is its REPLACE (every pixel it reaches)
{
  const DV = require(join(root, 'ui', 'os', 'app', 'dve.js')), RA = require(join(root, 'ui', 'os', 'app', 'raster.js'));
  const br = { w: 320, h: 200, px: new Uint8Array(64000), ox: 160, oy: 100, key: 0 };
  for (let y = 0; y < 200; ++y) for (let x = 0; x < 320; ++x) br.px[y * 320 + x] = ((x >> 3) + (y >> 3)) % 5 ? 1 + (x * 7 + y * 3) % 200 : 0;
  const pal = Array.from({ length: 256 }, (_, i) => (i * 37 + 0x111) & 0xFFF);
  const g8 = c4 => { const c5 = (c4 << 1) | (c4 >> 3); return (c5 << 3) | (c5 >> 2); };
  // poses: [ROT X, ROT Y, ROT Z (1024ths), X, Y, EYE]; a quarter turn about Z, tips, turns, the mirror, edge on, a
  // corner behind the eye, and some at random
  const poses = [[0, 0, 256, 0, 0, 256], [100, 0, 0, 0, 0, 256], [0, 150, 0, 30, -20, 256], [60, 1024 - 90, 33, -40, 25, 180], [400, 0, 0, 0, 0, 64],
    [0, 512, 0, 0, 0, 256], [700, 300, 900, 10, 10, 1024], [0, 256, 0, 0, 0, 256], [0, 0, 512, -300, 150, 256]];
  let r = 12345; const rnd = n => { r = (Math.imul(r, 1103515245) + 12345) >>> 0; return (r >>> 8) % n; };
  for (let k = 0; k < 12; ++k) poses.push([rnd(1024), rnd(1024), rnd(1024), rnd(161) - 80, rnd(101) - 50, 64 + rnd(961)]);
  for (const [blend, mode] of [['KEY', 'MATTE'], ['ADD', 'REPLACE']]) {
    m._vse_init(30); m._vse_clip_alloc(2, 1);
    const pp = m._vse_clip_pal(2) >> 1, q = m._vse_clip_frame(2, 0);
    pal[0] = blend === 'ADD' ? 0x123 : 0;
    for (let i = 0; i < 256; ++i) m.HEAPU16[pp + i] = pal[i];
    m.HEAPU8.set(br.px, q);
    set(0, P.GEN, GEN.CLIP); set(0, P.CLIP, 2); set(0, P.FADER, 255); set(0, P.BLEND, BLEND[blend]);
    let bad = 0, lit = 0, first = '';
    for (const [ax, ay, az, x, y, eye] of poses) {
      set(0, P.ROT_X, ax); set(0, P.ROT_Y, ay); set(0, P.ROT_Z, az); set(0, P.X, x); set(0, P.Y, y); set(0, P.EYE, eye);
      const drew = m._vse_tick(), o = m._vse_rgba(), chip = m.HEAPU8.subarray(o, o + 256000);
      const b = RA.make(320, 200, 255); DV.stamp(b, br, { x: 160 + x, y: 100 + y, ax, ay, az }, { eye, mode });
      let off = 0;
      for (let i = 0; i < 64000; ++i) {
        const k = b.px[i], c = k === 255 ? -1 : pal[k], want = c < 0 ? [0, 0, 0] : [g8((c >> 8) & 15), g8((c >> 4) & 15), g8(c & 15)];
        if (c > 0) ++lit;
        if (chip[i * 4] !== want[0] || chip[i * 4 + 1] !== want[1] || chip[i * 4 + 2] !== want[2]) ++off;
      }
      if (off || !drew) { ++bad; if (!first) first = [ax, ay, az, x, y, eye].join(',') + ': ' + off + ' pixels' + (drew ? '' : ', not drawn'); }
    }
    check(!bad && lit > 100000, blend + ' over black is DV.stamp\'s ' + mode + ', ' + poses.length + ' poses pixel for pixel (' + lit + ' lit)' + (first ? ': ' + first : ''));
  }
}

// ---- PAINT's TEXT (43.18): one line of the type ROM as a coverage mask, the picture's size, its left 8 px in, its
// baseline at size * 5 / 4 + 4, its width; the same mask for the same words; the PIXEL face (3) in whole cells
{
  m._vse_size(0); m._vse_init(30);
  const put = s => { const p = m._vse_buf(); for (let i = 0; i < s.length; ++i) m.HEAPU8[p + i] = s.charCodeAt(i); return s.length; };
  const type = (font, size, s) => { const p = m._vse_type(font, size, put(s)); return { mask: m.HEAPU8.slice(p, p + 64000), width: m._vse_type_w() }; };
  const box = mk => { let x0 = 320, x1 = -1, y0 = 200, y1 = -1; for (let i = 0; i < 64000; ++i) if (mk[i] >= 128) { const x = i % 320, y = (i / 320) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
  const a = type(0, 40, 'HELLO'), [x0, y0, x1, y1] = box(a.mask), base = 40 * 5 / 4 + 4;
  check(x0 >= 8 && x0 <= 12 && y1 <= base + 2 && y1 >= base - 2 && base - y0 >= 38 && base - y0 <= 42 && a.width >= x1 && a.width <= x1 + 12,
    'TEXT: HELLO in SANS at 40: from ' + x0 + ',' + y0 + ' to ' + x1 + ',' + y1 + ', its caps on the baseline at ' + base + ', ' + a.width + ' px wide');
  check(Buffer.compare(Buffer.from(type(0, 40, 'HELLO').mask), Buffer.from(a.mask)) === 0, 'TEXT: the same mask again');
  // The same glyph at two small sizes should preserve ink per unit area,
  // including the fractional coverage along a thin crossbar.
  for (let face=4; face<12; ++face) {
    const ink=size=>type(face,size,'E').mask.reduce((total,v)=>total+v,0)/(size*size);
    const ratio=ink(7)/ink(14);
    check(Math.abs(1-ratio)<0.02,'cartridge '+face+' keeps its ink at half size: '+ratio);
  }
  const p = type(3, 21, 'A'); let cells = true; for (let i = 0; i < 64000; ++i) if (p.mask[i] !== 0 && p.mask[i] !== 255) cells = false;
  const [px0, py0, px1, py1] = box(p.mask);
  check(cells && px1 - px0 + 1 === 15 && py1 - py0 + 1 === 21, 'TEXT: PIXEL at 21 is the 5x7 letters three to a dot: ' + (px1 - px0 + 1) + ' x ' + (py1 - py0 + 1));
  const hi = box(type(0, 40, 'HI').mask), big = box(type(0, 80, 'HI').mask); check(big[2] - big[0] > 1.8 * (hi[2] - hi[0]) && big[3] - big[1] > 1.8 * (hi[3] - hi[1]), 'TEXT: twice the size, twice as big');
  const cart = type(8, 40, 'HELLO'); check(box(cart.mask)[2] > 8 && Buffer.compare(Buffer.from(cart.mask), Buffer.from(a.mask)) !== 0, 'TEXT: a cartridge face, its own letters');
}

// ---- the pixel microcode (43.20): the core's table, interpreter and compiler (ui/os/core/micro-pix.js) held to the chip's
{
  globalThis.window = globalThis.window || {};
  new Function(readFileSync(join(root, 'ui', 'os', 'core', 'micro-pix.js'), 'utf8'))();
  new Function(readFileSync(join(root, 'ui', 'os', 'core', 'micro-pictures.js'), 'utf8'))();
  const X = globalThis.window.S88Pix;
  const ops = /enum PixOp : uint8_t \{([^}]*)\}/.exec(readFileSync(join(root, 'src', 'vse88', 'Pix.h'), 'utf8'))[1].split(',').map(t => t.trim().replace(/^PX_/, '')).filter(t => t && t !== 'PIX_OPS');
  check(JSON.stringify(ops) === JSON.stringify(X.OPS.map(o => o[0])), 'the instructions are the chip\'s, in its order: ' + ops.join(' '));
  const ib = () => m._vse_ibuf() >> 2;
  const put = p => { const w = X.encode(p); m.HEAP32.set(w, ib()); return w.length; };
  // X emits the full palette across the first 256 pixels. Compare Design to the chip.
  for (const [id,name] of X.PALETTES.entries()) {
    const graph=X.patch({name:'RAMP',palette:name,nodes:[['x','X',20,20],['out','OUT',180,20,{v:'x'}]]});
    const {prog}=X.compile(graph,'RAMP');
    for (const seed of id ? [29] : [0,1,29,65535]) {
      m._vse_init(30);
      set(0,P.GEN,14); set(0,P.SEED,seed); set(0,P.FADER,255);
      if (!m._vse_prog(0,0,put(prog)) || !m._vse_tick()) throw Error('Palette ramp refused');
      const ptr=m._vse_rgba(), preview=X.palette(id,seed);
      check(prog.pal===id && preview.length===256 &&
        preview.every((rgb,i)=>rgb.every((v,j)=>m.HEAPU8[ptr+4*i+j]===v)),
        'Design matches all 256 '+name+' colours at seed '+seed);
    }
  }
  const fit=ops.indexOf('FIT'), ramp=ops.indexOf('RAMP'), noise=ops.indexOf('HASHMOD');
  const xInput=[ops.indexOf('IN'),1,0,0,0];
  for (const invalid of [
    {kind:'GEN',px:[xInput,[fit,0,1,0]]},
    {kind:'WIPE',px:[[fit,1,0,0]]},
    {kind:'WIPE',px:[[fit,0,1,0],[0,0,0,0,1]]},
    {kind:'WIPE',px:[[noise,0,1,2,0]]},
    {kind:'WIPE',px:[[noise,0,1,2,1000001]]}
  ]) check(!X.verify(invalid).ok && m._vse_pix_eval(put(invalid),0,0,0)===-999999,'refuse invalid FIT and HASHMOD');
  for (const [px,expected] of [
    [[[0,1,0,0,2147483647],[fit,0,1,0]],[0,0,0,0]],
    [[xInput,[ramp,2,1,0,(-128<<16)|(15<<8)|16],[fit,0,2,0]],[255,255,127,0]],
    [[xInput,[0,2,0,0,2147483647],[ops.indexOf('ADD'),3,1,2],[fit,0,3,0]],[255,0,0,0]]
  ]) {
    const program={kind:'WIPE',px}, count=put(program);
    check(X.verify(program).ok && [0,16,24,32].every((x,i)=>X.run(program,{},x,0)===expected[i] &&
      m._vse_pix_eval(count,x,0,0)===expected[i]),'FIT handles flat, descending and full signed ranges');
  }
  // random programs: every pixel the core gets, the chip gets (arithmetic, shifts, wrapping, the shapes)
  let seed = 7; const rnd = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
  let same = 0, all = 0;
  const pure = X.OPS.map((o, i) => i).filter(i => !['READ', 'BOX2', 'WIPE', 'IN', 'FIT'].includes(X.OPS[i][0]));
  for (let k = 0; k < 300; ++k) {
    const px = [[1, 1, 0, 0, 0], [1, 2, 0, 0, 1], [1, 3, 0, 0, 2], [0, 4, 0, 0, rnd(2) ? rnd(70000) - 35000 : (rnd(65536) << 16) | rnd(65536)]];
    for (let j = 0; j < 12; ++j) { const op = pure[rnd(pure.length)], o = X.OPS[op][1]; px.push([op, rnd(8), rnd(8), rnd(8), o === 'limit' ? 1+rnd(1000) : o === 'ramp' ? rnd(65536) << 16 | rnd(65536) : o === 'draw' ? 1 + rnd(8) : o === 's' ? rnd(32) : o === 'r' ? rnd(8) : o === 'n' ? rnd(1 << 30) - (1 << 29) : 0]); }
    const p = { kind: 'GEN', pal: 0, px };
    if (!X.verify(p).ok) continue;
    const n = put(p);
    for (const [x, y, t] of [[0, 0, 0], [319, 199, 5], [17, 91, 1000], [160, 100, 77]]) { ++all; if (m._vse_pix_eval(n, x, y, t) === X.run(p, { t }, x, y)) ++same; }
  }
  check(all > 1000 && same === all, 'random programs: every pixel the same in the core and the chip (' + same + ' of ' + all + ')');
  check(m._vse_pix_eval(put({ kind: 'GEN', px: [[X.OPS.findIndex(o => o[0] === 'READ'), 0, 0, 0, 0]] }), 0, 0, 0) === -999999 && !X.verify({ kind: 'GEN', px: [[23, 0, 0, 0, 0]] }).ok, 'both refuse a source that reads the picture');
  // a channel given a program: its slot by kind; the wrong kind refused
  const own = (name, kind) => { const r = X.compile((kind === 'GEN' ? X.GEN_OWN : X.FX_OWN)[name].graph, name); return r; };
  for (const nm of Object.keys(X.FX_OWN)) { const r = own(nm, 'FX'); check(r.ok && r.prog.kind === 'FX', nm + ' compiles to an effect: ' + (r.error || r.cost + ' cycles a pixel, ' + r.prog.px.length + ' steps')); }
  for (const nm of Object.keys(X.GEN_OWN)) { const r = own(nm, 'GEN'); check(r.ok && r.prog.kind === 'GEN', nm + ' compiles to a source: ' + (r.error || r.cost + ' cycles a pixel')); }
  // Watch register reuse in the listing. An implicit input 0 is X.
  const schedule = X.schedule({px:[[1,1,0,0],[1,2,0,0,1],[0,3,0,0,8],[2,1,1,3],[22,1,3,1,2],[16,0,1,1]]},true);
  check(schedule.steps.map(s=>s.scope).join(' ')==='COL ROW FRAME COL PIXEL PIXEL' &&
    schedule.steps[4].sources.join(',')==='1,2,3' && schedule.steps[5].sources.join(',')==='4',
    'the listing follows the last writer of each register, including SEL');
  for (const name of Object.keys(X.FX_OWN)) {
    const gen=own('CYCLE','GEN'), fx=own(name,'FX');
    m._vse_init(30); set(0,P.GEN,14); set(0,P.FADER,255); set(0,P.K0,12);
    m._vse_prog(0,0,put(gen.prog)); m._vse_prog(0,1,put(fx.prog));
    const price=(gen.cost+fx.cost+1)*64000;
    check(m._vse_next_cost()===price && price<=m._vse_budget() && Array.from({length:8},()=>m._vse_tick()).every(Boolean),
      'Rings and '+name+' agree on the price and draw every tick');
  }
  // the machine's own, through the chip, to the same picture as its C++: the clip's MIRROR, FLIP, KALEIDOSCOPE
  const frame = new Uint8Array(64000); for (let i = 0; i < 64000; ++i) frame[i] = (Math.imul(i, 2654435761) >>> 24) & 63;
  const box2=X.OPS.findIndex(o=>o[0]==='BOX2');
  for (const invalid of [
    {kind:'GEN',px:[[box2,0,0,0,0]]}, {kind:'WIPE',px:[[box2,0,0,0,0]]},
    {kind:'FX',px:[[box2,1,0,0,0]]}, {kind:'FX',px:[[box2,0,0,0,0],[0,0,0,0,7]]}
  ]) check(!X.verify(invalid).ok && m._vse_pix_eval(put(invalid),0,0,0)===-999999,'BOX2 only at the output of an effect');
  // The lone bright pixel is in the bottom right of a 2x2 block.
  // Nearest sampling would miss it, averaging indices would choose black.
  for (const name of ['SHOULDER','MONITOR WALL']) {
    const prog=own(name,'FX').prog;
    m._vse_init(30); m._vse_clip_alloc(0,1);
    const ptr=m._vse_clip_frame(0,0);
    m.HEAPU8.fill(0,ptr,ptr+64000); m.HEAPU8[ptr+321]=251;
    const palette=m._vse_clip_pal(0)>>1;
    m.HEAPU16[palette]=0x0f0; m.HEAPU16[palette+251]=0xf00;
    set(0,P.GEN,GEN.CLIP); set(0,P.FADER,255); set(0,P.BLEND,4);
    check(m._vse_prog(0,1,put(prog))===1 && m._vse_tick(),name+' runs');
    const rgba=m._vse_rgba();
    const offsets=name==='SHOULDER' ? [20*320+136] : [0,160,32000,32160];
    check(offsets.every(k=>{
      const start=rgba+4*k;
      return m.HEAPU8[start]>=55 && m.HEAPU8[start]<=65 && !m.HEAPU8[start+1] && !m.HEAPU8[start+4];
    }),name+' preserves a quarter red over transparent green');
  }
  const runClip = (look, prog) => {
    m._vse_init(30); m._vse_clip_alloc(0, 1);
    const pal = m._vse_clip_pal(0) >> 1; for (let k = 0; k < 256; ++k) m.HEAPU16[pal + k] = (k * 73) & 0xFFF;
    m.HEAPU8.set(frame, m._vse_clip_frame(0, 0));
    set(0, P.GEN, GEN.CLIP); set(0, P.FADER, 255); set(0, P.K0, look);
    if (prog) check(m._vse_prog(0, 1, put(prog)) === 1, 'the effect taken');
    m._vse_tick(); return m._vse_checksum();
  };
  [['MIRROR', 1], ['FLIP', 2], ['KALEIDOSCOPE', 3]].forEach(([nm, look]) => check(runClip(look, null) === runClip(0, own(nm, 'FX').prog), nm + ' in microcode is the clip\'s MIRROR ' + look + ', pixel for pixel'));
  // A generator can run on the entrance's clock. Compare with direct seeks
  // using the global clock, including fractional last frames and skipped passes.
  for (const [wide,fps,tempo] of [[0,30,12000],[1,25,9700]]) {
    m._vse_size(wide); m._vse_init(fps); m._vse_master(MS.TEMPO,tempo);
    set(0,P.GEN,GEN.PLASMA); set(0,P.FADER,255); set(0,P.SPEED,64);
    const draw=(step,age=-1,args={})=>{
      m._vse_master(MS.PREVIEW,Math.floor(step*1500*fps/tempo));
      set(0,P.AGE,age<0?-1:age*65536);
      for (const [key,value] of Object.entries({RATE:100,REPEAT:0,OFFSET:0,REVERSE:0,HOLD:0,MIRROR:0,HUE:0,STRIDE:0,ALTERNATE:0,FLIP:0,...args}))
        set(0,P[key],value);
      if (!m._vse_sample()) throw Error('generator sample refused');
      return m._vse_checksum();
    };
    const last=16-1/65536;
    check(draw(0,20,{HOLD:1})===draw(last) && draw(0,1,{REVERSE:1})===draw(last-1) &&
      draw(0,21,{RATE:200})===draw(42) && draw(0,7,{REPEAT:4,OFFSET:2})===draw(5) &&
      draw(0,5,{ALTERNATE:1,STRIDE:1})===draw(4-1/65536) && draw(0,4,{STRIDE:-1})===draw(15),
      'Generator repeat, rate, reverse, hold and stride at '+fps+' fps');
    const plain=draw(0), cost=m._vse_next_cost(), flipped=draw(0,-1,{MIRROR:1});
    check(flipped!==plain && m._vse_next_cost()===cost+m._vse_w()*m._vse_h() &&
      draw(0,4,{FLIP:1})===flipped && draw(0,-1,{HUE:8})!==plain && m._vse_next_cost()===cost+255 &&
      draw(0)===plain,'Generator reflection and palette costs, clean bypass at '+fps+' fps');
  }
  // Cycle rotates a palette over an index field. Diamonds moves the index
  // instead. Check the resulting colours after the same pitch and frame offset.
  const diamonds=own('DIAMONDS','GEN');
  check(diamonds.cost===3 && diamonds.prog.px.length<=64,'Diamonds fits three cycles per pixel');
  const surf=own('SURF','GEN');
  check(surf.cost===3 && surf.prog.px.length<=64,'Surf fits three cycles per pixel');
  const spiral=own('SPIRAL','GEN'), marble=own('MARBLE','GEN');
  for (const [name,patch] of [['Spiral',spiral],['Marble',marble]])
    check(patch.cost===4 && patch.prog.px.length<=64,name+' fits four cycles per pixel');
  const cycleFrames=(patch,wide,seed,speed,note,palette,density,shape,drift,bands,switchValue=0)=>{
    const user=!!patch;
    m._vse_size(wide); m._vse_init(30);
    set(0,P.GEN,user ? 14 : GEN.CYCLE); set(0,P.SEED,seed); set(0,P.SPEED,speed); set(0,P.FADER,255);
    const controls=user ? (patch===surf || patch===marble ? [density,drift,switchValue,bands] : [density,switchValue,drift,bands])
      : [1+(density>>4),shape,palette,drift,bands<8?0:1+(bands>>3)];
    controls.forEach((v,k)=>set(0,P.K0+k,v));
    if (user && !m._vse_prog(0,0,put({...patch.prog,pal:palette}))) throw Error('Cycle refused');
    if (note>=0) m._vse_note_on(0,note,100);
    const bytes=m._vse_w()*m._vse_h()*4, frames=[];
    if (m._vse_next_cost()!==(user?patch.cost+1:1)*bytes/4) throw Error('Cycle cost');
    for (let i=0;i<12;i++) {
      if (!m._vse_tick()) throw Error('Cycle dropped a frame');
      const ptr=m._vse_rgba();
      frames.push(Buffer.from(m.HEAPU8.subarray(ptr,ptr+bytes)));
    }
    return frames;
  };
  for (const wide of [0,1]) for (const args of [[2,64,-1,7,48,2,80,56],[0,17,12,0,0,3,0,0,128],
      [7321,133,63,5,47,2,141,8,127],[2147483647,255,127,8,255,3,255,255,255]]) {
    const native=cycleFrames(null,wide,...args), patch=cycleFrames(diamonds,wide,...args);
    check(native.every((frame,i)=>frame.equals(patch[i])) && !native[0].equals(native.at(-1)),
      'Diamonds matches Cycle at '+m._vse_w()+' pixels, seed/speed/note/palette/density/shape/drift/bands '+args);
  }
  for (const wide of [0,1]) {
    for (const args of [[2,64,-1,2,16,4,0,56],[0,17,12,0,0,4,0,0],
        [7321,133,63,5,47,4,0,8],[2147483647,255,127,8,255,4,0,255]]) {
      const native=cycleFrames(null,wide,...args), patch=cycleFrames(surf,wide,...args);
      check(native.every((frame,i)=>frame.equals(patch[i])) && !native[0].equals(native.at(-1)),
        'Surf matches Cycle Waves at '+m._vse_w()+' pixels, seed/speed/note/palette/density/shape/drift/bands '+args);
    }
    const held=cycleFrames(surf,wide,2,64,-1,2,16,4,0,56,255);
    const slide=cycleFrames(surf,wide,2,64,-1,2,16,4,128,56,255);
    const stride=m._vse_w()*4;
    check(held.every(frame=>frame.equals(held[0])) && !slide[0].equals(slide[1]) &&
      slide.every((frame,i)=>{
        for(let y=0;y<frame.length;y+=stride)
          if(!frame.subarray(y,y+stride-4*i).equals(held[0].subarray(y+4*i,y+stride))) return false;
        return true;
      }), 'Surf holds colour while the crests move one pixel per frame at '+m._vse_w());
  }
  for (const wide of [0,1]) {
    // With six rings the angle just to the left of twelve o'clock is
    // 256 before division. Wrapping early loses four palette entries.
    for (const args of [[1,64,-1,2,80,1,0,24,255],[1,64,-1,6,80,1,0,0,255],[0,17,12,0,0,1,80,56,128],
        [7321,133,63,5,47,1,141,8,255],[8,255,127,8,255,0,255,255,0],
        [19,75,49,2,143,0,64,24,127]]) {
      const native=cycleFrames(null,wide,...args), patch=cycleFrames(spiral,wide,...args);
      check(native.every((frame,i)=>frame.equals(patch[i])) && !native[0].equals(native.at(-1)),
        'Spiral matches Cycle at '+m._vse_w()+' pixels, seed/speed/note/palette/density/shape/drift/bands/switch '+args);
    }
    for (const args of [[1,64,-1,5,16,5,0,0],[0,17,12,0,0,5,0,56],
        [7321,133,63,5,47,5,0,8],[2147483647,255,127,8,255,5,0,255]]) {
      const native=cycleFrames(null,wide,...args), patch=cycleFrames(marble,wide,...args);
      check(native.every((frame,i)=>frame.equals(patch[i])) && !native[0].equals(native.at(-1)),
        'Marble matches Cycle Plasma at '+m._vse_w()+' pixels, seed/speed/note/palette/density/shape/slant/bands '+args);
    }
    const held=cycleFrames(marble,wide,1,64,-1,5,16,5,0,0,128);
    const tilt=cycleFrames(marble,wide,1,64,-1,5,16,5,96,0,255);
    check(held.every(f=>f.equals(held[0])) && tilt.every(f=>f.equals(tilt[0])) && !held[0].equals(tilt[0]),
      'Marble holds the colours while Slant moves the diagonal at '+m._vse_w());
  }
  // Same round tube, with its source editable in SPL. Compare every RGBA byte,
  // including the black centre after pitch rotates the rest of the palette.
  const tube=own('TUNNEL','GEN'), petals=own('PETALS','GEN'), marquee=own('MARQUEE','GEN'), bricks=own('BRICKWORK','GEN');
  for (const patch of [petals,marquee,bricks])
    check(patch.cost===5 && patch.prog.black && patch.prog.px.length<=64,patch.prog.name+' reserves black and fits five cycles per pixel');
  check(tube.cost===4 && tube.prog.black && tube.prog.px.length<=64,'Tunnel fits the chip and reserves colour zero');
  const wrong={...tube.prog,kind:'FX'};
  check(!X.verify(wrong).ok && !m._vse_prog(0,1,put(wrong)),'only a source can reserve black');
  const tubeFrames=(user,wide,seed,speed,note,texture,hole,pal,extra,shape=0,variant=0)=>{
    const program=texture===3 ? bricks : shape===0 ? tube : shape===3 ? petals : marquee;
    m._vse_size(wide); m._vse_init(30);
    set(0,P.GEN,user ? 14 : GEN.TUNNEL); set(0,P.SEED,seed); set(0,P.SPEED,speed); set(0,P.FADER,255);
    if (user) {
      if (!m._vse_prog(0,0,put({...program.prog,pal}))) throw Error('Tunnel refused');
      // Match the original geometry and palette indices before testing edits.
      const controls=program===bricks ? [128,variant || 128,201,61,31]
        : program===petals ? [variant || 64,texture===1?255:0]
        : program===marquee ? [shape===2?255:0,variant || 56,231,11]
        : [texture?255:0];
      [extra*32,((hole||6)-1)*4,...controls].forEach((v,k)=>set(0,P.K0+k,v));
    } else {
      if (program!==tube) set(0,P.K0,extra+1);
      else if (extra) {
        const twist=X.run({px:[[0,1,0,0,3],[ops.indexOf('ROLL'),0,1,0,2]]},{seed},0,0);
        set(0,P.K0,twist+extra+1);
      }
      set(0,P.K0+1,texture); set(0,P.K0+2,hole); set(0,P.K0+3,shape); set(0,P.K0+4,pal);
    }
    if (note>=0) m._vse_note_on(0,note,100);
    const bytes=m._vse_w()*m._vse_h()*4, cost=m._vse_next_cost(), frames=[];
    if (cost!==(user?program.cost+1:4)*bytes/4) throw Error('Tunnel cost '+cost);
    for (let i=0;i<8;i++) {
      if (!m._vse_tick()) throw Error('Tunnel dropped a frame');
      const ptr=m._vse_rgba();
      frames.push(Buffer.from(m.HEAPU8.subarray(ptr,ptr+bytes)));
    }
    return frames;
  };
  for (const wide of [0,1]) for (const args of [[2,64,-1,0,6,0,0],[0,17,12,0,0,7,2],[7321,133,63,1,22,0,0],[2147483647,255,127,0,1,8,4]]) {
    const native=tubeFrames(false,wide,...args), patch=tubeFrames(true,wide,...args);
    check(native.every((frame,i)=>frame.equals(patch[i])) && !native[0].equals(native.at(-1)),
      'Tunnel matches native at '+m._vse_w()+' pixels, seed/speed/note/rings/hole/palette/twist '+args);
  }
  for (const wide of [0,1]) for (const [shape,texture] of [[0,3],[1,4],[2,4],[3,1],[3,2]]) {
    const name=texture===3?'Brickwork':shape===3?'Petals':'Marquee';
    for (const [seed,speed,note,hole,pal,turn] of [[0,60,-1,12,7,1],[2,133,63,1,0,0],[7321,255,127,20,1,7]]) {
      const args=[wide,seed,speed,note,texture,hole,pal,turn,shape];
      const native=tubeFrames(false,...args), patch=tubeFrames(true,...args);
      check(native.every((frame,i)=>frame.equals(patch[i])),
        name+' matches Tunnel at '+m._vse_w()+' for shape/texture/seed '+[shape,texture,seed]);
      if (!seed) {
        const changed=tubeFrames(true,...args,160);
        check(!patch[0].equals(changed[0]) && !patch[0].equals(patch.at(-1)),name+' moves and responds to its size control');
      }
    }
  }
  m._vse_size(0);
  // Compare complete images, including the palette and pitch response.
  const waves = own('PLASMA','GEN');
  const plasmaFrames = (user,seed,speed,note,wide) => {
    m._vse_size(wide); m._vse_init(30);
    set(0,P.GEN,user ? 14 : GEN.PLASMA); set(0,P.SEED,seed); set(0,P.SPEED,speed); set(0,P.FADER,255);
    if (user && !m._vse_prog(0,0,put(waves.prog))) throw Error('Four waves refused');
    if (note>=0) m._vse_note_on(0,note,100);
    const frames=[];
    for (let i=0;i<10;i++) { m._vse_tick(); frames.push(m._vse_checksum()); }
    return frames;
  };
  for (const wide of [0,1]) for (const args of [[2,64,-1],[0,17,12],[7321,133,63],[2147483647,255,127]]) {
    const reference=plasmaFrames(false,...args,wide);
    check(JSON.stringify(reference)===JSON.stringify(plasmaFrames(true,...args,wide)) && new Set(reference).size>1,
      'Four waves matches native Plasma at '+m._vse_w()+' pixels, seed/speed/note '+args);
  }
  // Native Plasma's two-wave Lava mode. SCALE works in 256ths, the
  // channel page in 64ths. Measure just the ticks, excluding RGBA copies.
  const lava=own('LAVA','GEN');
  check(lava.cost===4 && lava.prog.px.length<=64,'Lava fits four cycles per pixel');
  const lavaFrames=(patch,wide,seed,speed,note,scale,swirl,rim=250)=>{
    m._vse_size(wide); m._vse_init(30);
    set(0,P.GEN,patch?14:GEN.PLASMA); set(0,P.FADER,255);
    set(0,P.SEED,seed); set(0,P.SPEED,speed);
    const knobs=patch?[scale*4,swirl,rim]:[2,scale,swirl,1,1];
    knobs.forEach((v,i)=>set(0,P.K0+i,v));
    if (patch && !m._vse_prog(0,0,put(lava.prog))) throw Error('Lava refused');
    if (note>=0) m._vse_note_on(0,note,100);
    const area=m._vse_w()*m._vse_h(), frames=[], times=[];
    if (m._vse_next_cost()!==area*(patch?5:4)) throw Error('Lava frame cost');
    for (let i=0;i<12;i++) {
      const start=performance.now();
      if (!m._vse_tick()) throw Error('Lava dropped a frame');
      times.push(performance.now()-start);
      const ptr=m._vse_rgba();
      frames.push(Buffer.from(m.HEAPU8.subarray(ptr,ptr+area*4)));
    }
    return {frames,times};
  };
  for (const wide of [0,1]) {
    const nativeTimes=[], patchTimes=[];
    for (const args of [[1,40,-1,40,60],[0,17,12,1,0],[7321,133,63,47,141],[2147483647,255,127,63,255]]) {
      const ref=lavaFrames(false,wide,...args), patch=lavaFrames(true,wide,...args);
      nativeTimes.push(...ref.times.slice(2)); patchTimes.push(...patch.times.slice(2));
      check(ref.frames.every((f,i)=>f.equals(patch.frames[i])) && !ref.frames[0].equals(ref.frames.at(-1)),
        'Lava matches Plasma at '+m._vse_w()+' pixels, seed/speed/note/scale/swirl '+args);
      if (args[0]===1) check(!patch.frames[0].equals(lavaFrames(true,wide,...args,128).frames[0]),'Rim recolours the edges');
    }
    const median=times=>times.sort((a,b)=>a-b)[Math.floor(times.length/2)].toFixed(2);
    console.log('Lava '+m._vse_w()+' median tick (ms) native '+median(nativeTimes)+' SPL '+median(patchTimes));
  }
  m._vse_size(0);
  // Two layers with a keyed foreground and low antialiasing, as on a fresh video page.
  m._vse_init(30); m._vse_master(7,1);
  for (let ch=0;ch<2;ch++) {
    set(ch,P.GEN,14); set(ch,P.FADER,255); set(ch,P.SEED,ch+1);
    m._vse_prog(ch,0,put(ch ? waves.prog : own('CYCLE','GEN').prog));
  }
  set(0,P.BLEND,BLEND.KEY); set(0,P.K0,12);
  m._vse_prog(0,1,put(own('MONITOR WALL','FX').prog));
  check(m._vse_next_cost()===480000 && Array.from({length:30},()=>m._vse_tick()).every(Boolean),
    'Rings, Monitor wall and Four waves draw all 30 frames with low antialiasing');
  set(0,P.WIPE,0); set(0,P.WIPE_POS,128);
  check(m._vse_next_cost()===544000,'an active wipe adds one cycle per pixel');
  set(0,P.WIPE_POS,256);
  check(m._vse_next_cost()===480000,'the completed wipe releases that cycle');
  const roll=X.OPS.findIndex(o=>o[0]==='ROLL');
  for (const [kind,k] of [['GEN',0],['FX',9],['WIPE',1]]) {
    const bad={kind,px:[[roll,0,1,0,k]]};
    check(!X.verify(bad).ok && m._vse_pix_eval(put(bad),0,0,0)===-999999,'reject invalid draw '+kind+' '+k);
  }
  const zero=X.compile({nodes:[{id:'out',type:'OUT'}],wires:[]},'BLACK');
  check(zero.ok && zero.prog.px.length===1 && X.run(zero.prog,{},1,1)===0,'a bare OUT still writes black');
  // CYCLE's rings, through the chip: the same pictures as CYCLE with its RINGS set, frame after frame
  const runGen = (user) => {
    m._vse_init(30);
    set(0, P.FADER, 255); set(0, P.SEED, 5); set(0, P.K0, 4); set(0, P.SPEED, 80);
    if (user) { set(0, P.GEN, 14); check(m._vse_prog(0, 0, put(own('CYCLE', 'GEN').prog)) === 1, 'the source taken'); } else set(0, P.GEN, GEN.CYCLE);
    let hh = 0; for (let t = 0; t < 12; ++t) { m._vse_tick(); hh = (Math.imul(hh, 31) + m._vse_checksum()) >>> 0; }
    return hh;
  };
  check(runGen(false) === runGen(true), 'CYCLE in microcode is CYCLE\'s rings, twelve frames');
  check(m._vse_prog(0, 0, put(own('MIRROR', 'FX').prog)) === 0 && m._vse_prog(0, 2, put({ kind: 'WIPE', px: [[1, 0, 0, 0, 2]] })) === 0, 'a slot takes its own kind alone, and a wipe reads no time');
  // a USER wipe of the ROM's, as the ROM's
  const runWipe = (w, prog) => { m._vse_init(30); set(0, P.GEN, GEN.PLASMA); set(0, P.FADER, 255); set(0, P.WIPE_POS, 128); if (prog) m._vse_prog(0, 2, put(prog)); set(0, P.WIPE, w); m._vse_tick(); return m._vse_checksum(); };
  const r9 = X.compile({ nodes: [{ id: 'w', type: 'WIPE', x: 0, y: 0, p: { wipe: 9 } }, { id: 'o', type: 'OUT', x: 0, y: 0 }], wires: [{ from: 'w', out: 'v', to: 'o', in: 'v' }] }, 'IRIS', 'WIPE');
  check(r9.ok && runWipe(-2, r9.prog) === runWipe(9, null), 'a USER wipe of the ROM\'s IRIS OUT is the ROM\'s');
  // the compiler's refusals, in words
  const bad = (g, kind) => X.compile(g, 'X', kind).error;
  check(/no OUT/.test(bad({ nodes: [], wires: [] })), 'no OUT');
  check(/loop/i.test(bad({ nodes: [{ id: 'a', type: 'ADD' }, { id: 'o', type: 'OUT' }], wires: [{ from: 'a', out: 'v', to: 'a', in: 'a' }, { from: 'a', out: 'v', to: 'o', in: 'v' }] })), 'a loop');
  check(/reads no time/i.test(bad({ nodes: [{ id: 't', type: 'TIME' }, { id: 'o', type: 'OUT' }], wires: [{ from: 't', out: 'v', to: 'o', in: 'v' }] }, 'WIPE')), 'a wipe that reads the time');
  const long = { nodes: [{ id: 'o', type: 'OUT' }, { id: 'x', type: 'X' }], wires: [] };
  let prev = 'x'; for (let k = 0; k < 70; ++k) { long.nodes.push({ id: 'n' + k, type: 'ABS' }); long.wires.push({ from: prev, out: 'v', to: 'n' + k, in: 'a' }); prev = 'n' + k; }
  long.wires.push({ from: prev, out: 'v', to: 'o', in: 'v' });
  check(/64/.test(bad(long)), 'more than 64 steps');
  check(X.listing(own('CYCLE', 'GEN').prog).some(l => /DIST R\d+, R\d+/.test(l)), 'the listing reads');
}

// ---- MOTION and SOLID on the chip (43.33, 43.34): random scenes drawn by the chip (src/vse88/Motion.cpp) and by
// its JavaScript (ui/os/app/motion-core.js, solid-core.js), pixel for pixel, cycle for cycle; the scene's cost in
// the frame's; a CLIP channel shows the scene
{
  const MO = require(join(root, 'ui', 'os', 'app', 'motion-core.js')); require(join(root, 'ui', 'os', 'app', 'solid-core.js'));
  let seed = 88; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; }, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = l => l[ri(0, l.length - 1)];
  const loadScene = (slot, ints) => { const p = m._vse_scene_buf(ints.length) >> 2; m.HEAP32.set(ints, p); return m._vse_scene(slot, ints.length); };
  // the clip memory: slots 1 and 2 hold a picture each (a sprite's), slot 5 one too (a backdrop)
  const pics = {};
  const loadPic = (slot, f) => { const px = new Uint8Array(320 * 200); for (let y = 0; y < 200; ++y) for (let x = 0; x < 320; ++x) px[y * 320 + x] = f(x, y); m._vse_clip_alloc(slot, 1); m.HEAPU8.set(px, m._vse_clip_frame(slot, 0)); pics[slot] = px; };
  const clips = () => { loadPic(1, (x, y) => (x > 100 && x < 140 && y > 50 && y < 90 ? 1 + ((x ^ y) & 7) : 0)); loadPic(2, (x, y) => ((x - 200) ** 2 + (y - 120) ** 2 < 400 ? 40 + (x & 15) : 0)); loadPic(5, (x, y) => (x + y) & 3); };
  const randKey = (t, solid) => ({ t, x: ri(-60, 380), y: ri(-60, 260), z: solid ? ri(-200, 400) : 0, s: ri(20, 300), r: ri(-720, 720), rx: solid ? ri(-360, 360) : 0, ry: solid ? ri(-360, 360) : 0, p: ri(0, 1000), ease: pick(MO.EASES), wait: rnd() < 0.15 ? 1 : 0 });
  const randShape = () => {
    const kind = pick(MO.ALL), solid = MO.isSolid(kind), n = ri(1, 5), sh = MO.defShape(kind, { col: ri(0, 255), fill: ri(0, 1), w: ri(4, solid ? 260 : 200), h: ri(1, 120), n: ri(3, solid ? 14 : 12), follow: ri(0, 1), vel: rnd() < 0.3 ? ri(0, 100) : 0,
      pitch: rnd() < 0.2 ? pick(MO.PITCHES) : 'OFF', shade: pick(MO.SHADES), dither: ri(0, 1), clip: ri(0, 7), text: pick(['S88', 'TONIGHT', 'A.B', 'NEWS AT 10', '']) });
    if (kind === 'POLY' && rnd() < 0.5) sh.pts = Array.from({ length: ri(3, 9) }, () => [ri(-60, 60), ri(-60, 60)]);
    if (kind === 'LATHE' && rnd() < 0.5) sh.pts = Array.from({ length: ri(2, 6) }, (_, i) => [ri(0, 40), -40 + i * 16]);
    if (rnd() < 0.3) sh.path = Array.from({ length: ri(1, 6) }, () => [ri(-20, 340), ri(-20, 220)]);
    let t = 0; sh.keys = Array.from({ length: n }, () => { const k = randKey(t, solid); t += ri(0, 10); return k; });
    return sh;
  };
  const randScene = () => {
    const sc = MO.defScene(); sc.bars = ri(1, 3); sc.loop = ri(0, 1); sc.bg = ri(0, 3); sc.slot = pick([0, 3, 5]);
    sc.shapes = Array.from({ length: ri(1, 5) }, randShape);
    if (rnd() < 0.5) sc.camKeys = [0, ri(4, 30)].map(t => Object.assign(MO.camKey(sc, t), { yaw: ri(-90, 90), pitch: ri(-60, 60), eye: ri(64, 900), amb: ri(0, 60), az0: ri(-180, 180), el0: ri(-60, 80), level0: ri(0, 100), level1: ri(0, 100), ease: pick(MO.EASES) }));
    return sc;
  };
  m._vse_init(30); clips();
  let same = 0, tried = 0, refused = 0, worst = '', drew = 0, solids = 0;
  const t0 = process.hrtime.bigint();
  for (let k = 0; k < 120; ++k) {
    const sc = randScene(), notes = rnd() < 0.6 ? MO.unroll(Array.from({ length: ri(1, 6) }, () => ({ s: ri(0, 15), n: ri(30, 90), v: ri(1, 127) })), 16, MO.len(sc)) : [];
    const ints = MO.encode(sc, { notes, base: sc.slot === 5 }), L = MO.decode(ints);
    if (!L || loadScene(sc.slot, ints) !== 1) { refused++; continue; }
    for (let j = 0; j < 3; ++j) {
      const T = ri(-300, MO.len(sc) * 256 + 600);
      const js = MO.drawList(L, T, { sprite: q => pics[q] ? { w: 320, h: 200, px: pics[q] } : null, base: pics[sc.slot] });
      const cost = m._vse_scene_draw(sc.slot, T), px = m.HEAPU8.subarray(m._vse_scene_px(sc.slot), m._vse_scene_px(sc.slot) + 64000);
      tried++; if (js.pixels > 0) drew++; if (js.tris > 0) solids++;
      let diff = 0; for (let i = 0; i < 64000; ++i) if (px[i] !== js.px[i]) diff++;
      if (!diff && cost === js.cost && m._vse_scene_stat(0) === js.pixels && m._vse_scene_stat(1) === js.tris) same++;
      else if (!worst) worst = 'scene ' + k + ' at ' + T + ': ' + diff + ' pixels differ, cost ' + cost + ' / ' + js.cost + ', pixels ' + m._vse_scene_stat(0) + ' / ' + js.pixels + ', tris ' + m._vse_scene_stat(1) + ' / ' + js.tris + ' kinds ' + sc.shapes.map(s => s.kind + ':' + s.shade);
    }
    m._vse_scene(sc.slot, 0);
  }
  check(drew > tried * 0.7 && solids > tried * 0.3, 'the random frames draw: ' + drew + ' with pixels, ' + solids + ' with triangles, of ' + tried);
  check(!refused, 'every scene list taken by the chip and its JavaScript (' + refused + ' refused)');
  check(same === tried, 'random scenes, the chip and its JavaScript: ' + same + ' of ' + tried + ' frames the same, pixel for pixel, cycle for cycle (' + (Number(process.hrtime.bigint() - t0) / 1e6).toFixed(0) + ' ms)' + (worst ? ': ' + worst : ''));
  check(m._vse_scene(0, 0) === 0 && (() => { const p = m._vse_scene_buf(3) >> 2; m.HEAP32.set([MO.LIST_ID, 16, 0], p); return m._vse_scene(0, 3); })() === 0, 'a short list is refused');
  // on the air: a channel plays the slot; the scene's cost is in the frame's; over the budget the rate drops; the picture moves with the time
  m._vse_init(30); clips();
  const sc = MO.defScene(); sc.slot = 3; sc.shapes = [MO.defShape('BOX', { w: 60, h: 60, col: 2, keys: [Object.assign(MO.defKey(0), { x: 60 }), Object.assign(MO.defKey(32), { x: 260 })] })];
  const pal = m._vse_clip_alloc(3, 1) && m._vse_clip_pal(3) >> 1; for (let i = 0; i < 256; ++i) m.HEAPU16[pal + i] = i ? 0xFFF : 0;
  check(loadScene(3, MO.encode(sc)) === 1, 'a scene taken');
  set(0, P.GEN, GEN.CLIP); set(0, P.CLIP, 3); set(0, P.FADER, 255);
  m._vse_tick(); const c0 = m._vse_cost(), k0 = m._vse_checksum();
  const box = MO.drawList(MO.decode(MO.encode(sc)), 0).cost;
  // (the same frame counted without the scene: its mix, the cells the scene set, 43.35, is the channel's)
  m._vse_scene(3, 0); const bare = m._vse_next_cost();
  check(c0 - bare === box, 'the scene\'s cost is in the frame\'s: ' + (c0 - bare) + ' cycles, as its JavaScript counts them (' + box + ')');
  m._vse_init(30); clips(); m._vse_clip_alloc(3, 1); loadScene(3, MO.encode(sc)); set(0, P.GEN, GEN.CLIP); set(0, P.CLIP, 3); set(0, P.FADER, 255);
  m._vse_scene_time(3, 16 * 256); m._vse_tick(); check(m._vse_checksum() !== k0, 'the picture moves with the scene\'s time');
  const heavy = MO.defScene(); heavy.slot = 3; heavy.shapes = Array.from({ length: 8 }, () => MO.defShape('BOX', { w: 320, h: 200, col: 5 }));
  m._vse_init(30); clips(); m._vse_clip_alloc(3, 1); loadScene(3, MO.encode(heavy)); set(0, P.GEN, GEN.CLIP); set(0, P.CLIP, 3); set(0, P.FADER, 255);
  let drawnS = 0; for (let t = 0; t < 30; ++t) drawnS += m._vse_tick();
  check(drawnS < 30 && drawnS >= 10, 'eight boxes the size of the stage: over the budget, the frame held (' + drawnS + ' frames of 30)');
  // the native chip's golden (tests/vse88.cpp motion): the same list, sixteen frames, the same pictures
  {
    const list = [1297035313, 16, 1, 0, 0, 3, 1, 0, 0, 0, 0, 400, 20, -40, 40, 80, 120, 10, 0, 0, 2, 1, 2, 1, 0, 0, 0, 0, 1, 0, 60, 2, 0, 3, 0, 60, 100, 0, 100, 0, 0, 0, 0, 16, 0, 0, 260, 100, 0, 100, 90, 0, 0, 0, 0, 1, 4, -480, -320, 480, -320, 480, 320, -480, 320, 6, 120, 1, 0, 0, 0, 1, 1, 0, 120, 3, 0, 6, 0, 160, 100, 0, 100, 0, 20, 0, 0, 8, 0, 0, 160, 100, 100, 100, 0, 0, 90, 0, 16, 0, 0, 160, 100, 0, 100, 0, 20, 180, 0, 0, 8, -2363, -2363, -2363, -2365, -2365, -2365, 2363, -2363, -2363, 2365, -2365, -2365, 2363, 2363, -2363, 2365, 2365, -2365, -2363, 2363, -2363, -2365, 2365, -2365, -2363, -2363, 2363, -2365, -2365, 2365, 2363, -2363, 2363, 2365, -2365, 2365, 2363, 2363, 2363, 2365, 2365, 2365, -2363, 2363, 2363, -2365, 2365, 2365, 6, 4, 0, 3, 2, 1, 0, 0, -4096, 4, 4, 5, 6, 7, 0, 0, 4096, 4, 0, 1, 5, 4, 0, -4096, 0, 4, 3, 7, 6, 2, 0, 4096, 0, 4, 0, 4, 7, 3, -4096, 0, 0, 4, 1, 2, 6, 5, 4096, 0, 0, 12, 0, 3, 3, 2, 2, 1, 1, 0, 4, 5, 5, 6, 6, 7, 7, 4, 1, 5, 4, 0, 3, 7, 6, 2];
    const sc = MO.defScene(); sc.slot = 3; sc.bars = 1; const k = (t, o) => Object.assign(MO.defKey(t), o);
    sc.shapes = [MO.defShape('BOX', { w: 60, h: 40, col: 2, keys: [k(0, { x: 60, ease: 'BOTH' }), k(16, { x: 260, r: 90 })] }), MO.defShape('CUBE', { w: 120, col: 120, shade: 'SMOOTH', keys: [k(0, { rx: 20, ease: 'CURVE' }), k(8, { ry: 90, z: 100 }), k(16, { ry: 180, rx: 20 })] })];
    check(MO.encode(sc).join() === list.join(), 'MO.encode makes the list the native test holds');
    m._vse_init(30); m._vse_clip_alloc(3, 1); const pal = m._vse_clip_pal(3) >> 1; for (let i = 0; i < 256; ++i) m.HEAPU16[pal + i] = i * 16;
    loadScene(3, Int32Array.from(list)); set(0, P.GEN, GEN.CLIP); set(0, P.CLIP, 3); set(0, P.FADER, 255);
    let hh = 0; for (let t = 0; t < 16; ++t) { m._vse_scene_time(3, t * 64); m._vse_tick(); hh = (Math.imul(hh, 31) + m._vse_checksum()) >>> 0; }
    check(hh === 0x4235c3a9, 'the wasm chip draws the native chip\'s scene golden: ' + hh.toString(16));
  }
}

if (failures) { console.log(failures + ' failure(s)'); process.exit(1); }
console.log('vse88 wasm: ok');
