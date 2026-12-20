// The one oscillator (docs/CUBE.md): a TABLE on a generated set (BASICS, COMBINED, PD) is the oscillator its frame
// names. Standing still on a frame it renders the very samples the OSC or PD operator does; moving between frames it
// is finite, sounding, and different from either end.
//   node tests/cube.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = f => join(root, 'ui', f);
const require = createRequire(import.meta.url);
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const S88Engine = require(ui('s88engine.js'));
const wasmBinary = readFileSync(ui('s88engine.wasm'));
const demo = JSON.parse(readFileSync(ui('songs/river.json'), 'utf8'));
const sr = 48000, block = 128;

async function render(song, secs = 2, onStatus = null) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  const tw = readFileSync(ui('tables.wav')), tj = str(readFileSync(ui('tables.json'), 'utf8')), pt = m._malloc(tw.length);
  m.HEAPU8.set(tw, pt); m._s88_load_tables(tj, pt, tw.length); m._free(tj); m._free(pt);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
  if (call('setSong', JSON.stringify(song)) !== true) throw new Error('setSong');
  call('transport', { mode: 'PATTERN' }); call('play');
  const out = new Float32Array(secs * sr);
  for (let done = 0, b = 0; done + block <= out.length; done += block, ++b) {
    m._s88_process(block); out.set(m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + block), done);
    if (onStatus && b % 4 === 3) onStatus(JSON.parse(m.UTF8ToString(m._s88_status(0))), (done + block) / sr);
  }
  return out;
}
// the demo song with one track sounding, its sound one operator: op, and nothing that moves it but what the test adds
const songOf = (op, more = {}) => {
  const s = JSON.parse(JSON.stringify(demo));
  s.tracks.forEach((t, i) => { t.mute = i !== 1; t.solo = false; });
  const p = s.tracks[1].patch, base = p.ops[0];
  p.algo = 11; p.chip = undefined; p.drv = undefined;
  p.mod = p.mod.map(() => ({ src: 0, dst: 'OFF', amt: 0, via: 0 }));
  p.ops = p.ops.map((o, k) => k ? Object.assign({}, o, { type: 'OFF' }) : Object.assign({}, base, { type: 'OSC', wave: 2, level: 100, fb: 0, unison: 1, sub: 0, pw: 50, pos: 0, posY: 64, posZ: 0, morph: { on: 0 } }, op));
  Object.assign(p, more);
  return s;
};
// how far apart two renders are: the largest gap, the RMS of the difference; and how loud the first is, its level
const diff = (a, b) => {
  let d = 0, e = 0, l = 0;
  for (let i = 0; i < a.length; ++i) { d = Math.max(d, Math.abs(a[i] - b[i])); e += (a[i] - b[i]) ** 2; l += a[i] * a[i]; }
  return { max: d, rms: Math.sqrt(e / a.length), level: Math.sqrt(l / a.length) };
};
const fine = a => a.every(Number.isFinite);

// ---- standing still: the same samples as the oscillator it names
for (const [name, osc, cube] of [
  ['SINE', { wave: 0 }, { table: 'BASICS', pos: 0 }],
  ['TRIANGLE', { wave: 1 }, { table: 'BASICS', pos: 42 }],
  ['SAW', { wave: 2 }, { table: 'BASICS', pos: 85 }],
  ['PULSE at 50', { wave: 3, pw: 50 }, { table: 'BASICS', pos: 127, posY: 64 }],
  ['PULSE at 35', { wave: 3, pw: 35 }, { table: 'BASICS', pos: 127, posY: 44 }],
  ['PULSE&SAW', { wave: 5, pw: 50 }, { table: 'COMBINED', pos: 42, posY: 64 }],
  ['a PD square at DCW 80', { type: 'PD', wave: 1, pos: 80 }, { table: 'PD', pos: 18, posY: 80 }],
]) {
  const a = await render(songOf(osc)), b = await render(songOf(Object.assign({ type: 'TABLE' }, cube)));
  const d = diff(a, b);
  check(fine(b) && d.level > 0.005 && d.max === 0, `${name}: a cube standing on its frame is the oscillator, sample for sample (level ${d.level.toFixed(3)}, apart ${d.max.toExponential(1)})`);
}
// ---- a frame worked out by the cube itself (an envelope on X of no depth keeps it off the lowered path): the same wave
{
  const a = await render(songOf({ wave: 2 })), b = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 85, morph: { on: 1, mode: 'ENV', depth: 0, axis: 0, env: { a: 0, d: 100, s: 50, r: 100 } } }));
  const d = diff(a, b);
  check(fine(b) && d.max < 0.02, `SAW worked out by the cube's own read: the oscillator's wave (apart ${d.max.toExponential(1)})`);
}
// ---- moving: between SAW and PULSE by an envelope on X; and the width by an envelope on Y
{
  const saw = await render(songOf({ wave: 2 })), pul = await render(songOf({ wave: 3 }));
  const mv = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 85, morph: { on: 1, mode: 'ENV', depth: 33, axis: 0, env: { a: 300, d: 300, s: 50, r: 100 } } }));
  check(fine(mv) && diff(mv, saw).level > 0.005 && diff(mv, saw).max > 0.01 && diff(mv, pul).max > 0.01, 'SAW to PULSE by MORPH ENV on X: sounding, and neither end');
  const still = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 127, posY: 64 }));
  const pwm = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 127, posY: 64, morph: { on: 1, mode: 'ENV', depth: -40, axis: 1, env: { a: 200, d: 400, s: 30, r: 100 } } }));
  check(fine(pwm) && diff(pwm, still).max > 0.01, 'the pulse\'s width by MORPH ENV on Y: the square narrows');
  const pd = await render(songOf({ type: 'TABLE', table: 'PD', pos: 0, posY: 20, morph: { on: 1, mode: 'ENV', depth: 70, axis: 1, env: { a: 0, d: 500, s: 10, r: 100 } } }));
  check(fine(pd) && diff(pd, pd).level > 0.005, 'a PD saw with its DCW on an envelope: sounding');
}
// ---- a meta cube: NOISE at one end (a generator), SINE at the other; between, both; Y the noise's TONE
{
  const at = (pos, posY = 85, posZ = 0) => render(songOf({ type: 'TABLE', table: 'NOISE', pos, posY, posZ }));
  const sine = await render(songOf({ wave: 0 })), n0 = await at(0), n1 = await at(127), mid = await at(64), dark = await at(0, 0);
  const saw = await render(songOf({ wave: 2 })), nsaw = await at(127, 85, 85), ntw = await at(127, 85, 64), half = await at(64, 85, 85), viol = await at(0, 127);
  check(diff(nsaw, saw).max === 0, 'its far end on Z: the saw, sample for sample');
  check(fine(ntw) && diff(ntw, saw).max > 0.01 && diff(ntw, sine).max > 0.01, 'Z between two waves: both');
  check(fine(half) && diff(half, mid).max > 0.01, 'noise and the saw is not noise and the sine');
  check(fine(viol) && diff(viol, n0).max > 0.01, 'COLOUR up: violet, not white');
  check(diff(n1, sine).max === 0, 'NOISE cube on its right: the sine, sample for sample');
  check(fine(n0) && diff(n0, sine).rms > 0.003 && diff(n0, sine).max > 0.05, 'on its left: noise, sounding, not the sine');
  check(fine(mid) && diff(mid, sine).rms > 0.003 && diff(mid, n0).rms > 0.003, 'between: neither end');
  check(fine(dark) && diff(dark, n0).rms > 0.003, 'COLOUR down: brown, a darker noise');
}
// ---- the chip and the cube: a cube register stepped a tick, a stepped read, wave RAM as a set
{
  const mac = (v = [], loop = -1) => ({ v, loop, rel: -1, mode: 0 });
  const chip = more => Object.assign({ on: 1, rate: 0, sync: 6, voice: [0, 0, 0, 0], clock: 0, mix: 0, nw: 1, wram: [], arp: mac(), pitch: mac(), vol: mac(), duty: mac(), noise: mac(), cube: mac(), step: 0 }, more);
  const withChip = (op, c) => { const s = songOf(op); s.tracks[1].patch.chip = chip(c); return s; };
  const saw = { type: 'TABLE', table: 'BASICS', pos: 85, posY: 64 }, still = await render(withChip(saw, {}));
  const swept = await render(withChip(saw, { cube: mac([0, 42, 85, 127], 0) }));
  check(fine(swept) && diff(swept, still).max > 0.02, 'a CUBE macro steps a generated cube through its shapes, a tick each');
  const noise = { type: 'TABLE', table: 'NOISE', pos: 0, posY: 85, posZ: 85 };
  const nsw = await render(withChip(noise, { cube: mac([0, 127], 0) })), n0 = await render(withChip(noise, {}));
  check(fine(nsw) && diff(nsw, n0).max > 0.02, 'and a meta cube: noise, then the saw, by turns');
  const between = { type: 'TABLE', table: 'BASICS', pos: 100, posY: 64 }, mixed = await render(withChip(between, {})), stepped = await render(withChip(between, { step: 1 }));
  check(diff(mixed, still).max > 0.01 && diff(stepped, still).max < 1e-6, 'STEP: between saw and pulse it plays the nearer, the saw, not a mix');
  const ramp = Array.from({ length: 32 }, (_, i) => Math.round(i * 15 / 31)), sq = Array.from({ length: 32 }, (_, i) => i < 16 ? 15 : 0);
  const ram = pos => render(withChip({ type: 'TABLE', table: 'CHIP RAM', pos, posY: 0 }, { nw: 2, wram: [ramp, sq] }));
  const r0 = await ram(0), r1 = await ram(127), other = await render(withChip({ type: 'TABLE', table: 'CHIP RAM', pos: 0, posY: 0 }, { nw: 2, wram: [sq, ramp] }));
  check(fine(r0) && diff(r0, r0).level > 0.003 && diff(r0, r1).max > 0.02, 'CHIP RAM as a set: its waves are frames, X moves between them');
  check(diff(other, r1).max < 1e-6, 'and they are the chip\'s own: the waves swapped, the frames swap');
}
// ---- the LFO cube: a CUBE LFO reads its shape from a set's frames; LFO n SHAPE moves it between them
{
  const lfoSong = (lfo0, routes = []) => { const s = songOf({ wave: 2 }); const p = s.tracks[1].patch; p.cut = 50; p.res = 40;
    p.lfo[0] = Object.assign({}, p.lfo[0], { rate: 90, div: 0, depth: 100, delay: 0, retrig: 1, uni: 0 }, lfo0);
    p.lfo[1] = Object.assign({}, p.lfo[1], { shape: 1, rate: 60, div: 0, depth: 100, delay: 0, retrig: 1, uni: 0 });
    [{ src: 2, dst: 'CUTOFF', amt: 60, via: 0 }].concat(routes).forEach((r, i) => { p.mod[i] = r; }); return s; };
  const sine = await render(lfoSong({ shape: 0 })), cube0 = await render(lfoSong({ shape: 13, table: 'LFO SHAPES', pos: 0 }));
  const d0 = diff(sine, cube0);
  check(fine(cube0) && d0.level > 0.003 && d0.max < 0.05, `a CUBE LFO on the SINE frame moves the filter as the SINE LFO does (apart ${d0.max.toExponential(1)})`);
  const cubeFace = { shape: 13, table: 'DIGITAL CUBE', pos: 53, posY: 78 };
  const front = await render(lfoSong(cubeFace), 1);
  let depth;
  const back = await render(lfoSong({...cubeFace, posZ:127}), 1, st => { depth = st.lfoPos?.[1]?.[0]?.[2] ?? depth; });
  check(depth === 127 && fine(back) && diff(front,back).max > 0.001, 'Wavecube LFO depth selects another slice and reports Z');
  const cube8 = await render(lfoSong({ shape: 13, table: 'LFO SHAPES', pos: 127 }));
  check(fine(cube8) && diff(cube8, cube0).max > 0.02, 'on the last frame (EXPO RISE): another shape');
  const moved = await render(lfoSong({ shape: 13, table: 'LFO SHAPES', pos: 0 }, [{ src: 3, dst: 'LFO 1 SHAPE', amt: 100, via: 0 }]));
  check(fine(moved) && diff(moved, cube0).max > 0.02, 'LFO 2 on LFO 1 SHAPE: the shape turns as it runs');
  // every LFO a point in its cube: a closed-form shape is its place in LFO SHAPES, and a route to its SHAPE bends it
  // along the set from there, as it would a CUBE LFO standing on that place
  const bend = [{ src: 3, dst: 'LFO 1 SHAPE', amt: 100, via: 0 }], sineBent = await render(lfoSong({ shape: 0 }, bend));
  const db = diff(sineBent, moved);
  check(fine(sineBent) && diff(sineBent, sine).max > 0.02 && db.max < 0.05, `SINE with a route to its SHAPE bends as a CUBE LFO on the SINE place does (apart ${db.max.toExponential(1)})`);
  const saw = await render(lfoSong({ shape: 2 })), sawPlace = await render(lfoSong({ shape: 13, table: 'LFO SHAPES', pos: 2 * 127 / 8 })), ds = diff(saw, sawPlace);
  check(fine(saw) && ds.level > 0.003 && ds.max < 0.05, `SAW UP is the frame at its place, 2 of 8 (apart ${ds.max.toExponential(1)})`);
  // and every other place: a step is held, not ramped, so SQUARE, PULSE and STEPS are themselves there too (every edge
  // on one of the frame's 256 samples: PULSE's at 51 of 256)
  for (const [i, sh, nm] of [[0, 0, 'SINE'], [1, 1, 'TRIANGLE'], [3, 3, 'SAW DOWN'], [4, 4, 'SQUARE'], [5, 5, 'PULSE'], [6, 8, 'STEPS'], [7, 9, 'BOUNCE'], [8, 10, 'EXPO RISE']]) {
    const d = diff(await render(lfoSong({ shape: sh })), await render(lfoSong({ shape: 13, table: 'LFO SHAPES', pos: i * 127 / 8 })));
    check(d.level > 0.003 && d.max < 0.05, `${nm} is the frame at its place, ${i} of 8 (apart ${d.max.toExponential(1)})`); }
  // the status says where each LFO stands now, its SHAPE routes added: lfoPos[t][k] = [x, y, z] (null for a generator)
  let seen = null, moving = new Set(); const withGen = lfoSong({ shape: 0 }, bend); withGen.tracks[1].patch.lfo[2] = Object.assign({}, withGen.tracks[1].patch.lfo[2], { shape: 6 });
  await render(withGen, 1, st => { const q = st.lfoPos && st.lfoPos[1]; if (q) { seen = q; if (q[0]) moving.add(Math.round(q[0][0])); } });
  check(!!seen && Array.isArray(seen[0]) && Math.abs(seen[1][0] - 127 / 8) < 0.01 && seen[2] === null, 'lfoPos: LFO 1 (SINE) a place, LFO 2 (TRIANGLE) at its place, LFO 3 (S&H, a generator) none: ' + JSON.stringify(seen));
  check(moving.size > 3, 'and LFO 1\'s point moves while LFO 2 bends it: ' + [...moving].slice(0, 8).join(' '));
  // the filter's place: filtPos[t] = [cut, res, env] on the newest voice, its routes in it (LFO 1 on CUTOFF moves CUT
  // about the patch's 50; RES stays the patch's 40)
  const cuts = new Set(); let fp = null;
  await render(lfoSong({ shape: 0 }), 1, st => { const q = st.filtPos && st.filtPos[1]; if (q) { fp = q; cuts.add(Math.round(q[0])); } });
  check(!!fp && fp.length === 3 && Math.abs(fp[1] - 40) < 3 && Math.min(...cuts) < 45 && Math.max(...cuts) > 55 && cuts.size > 8, 'filtPos: the filter\'s CUT moves with LFO 1 either side of 50 (' + Math.min(...cuts) + ' to ' + Math.max(...cuts) + '), RES 40: ' + JSON.stringify(fp));
}
// ==================================================================== part two (docs/CUBE.md): paths, drive, rules, wrap, origin
const PATH1 = 16; // (M.MOD_SRCS: PATH 1 X, then Y, Z, then PATH 2 X ...)
const route = (src, dst, amt = 100) => ({ src, dst, amt, via: 0 });
const withMod = (song, routes) => { const p = song.tracks[1].patch; routes.forEach((r, i) => { p.mod[i] = r; }); return song; };
// one held note (a step at 104 BPM is 144 ms) on the soloed track
const oneNote = (song, steps) => { const t = song.tracks[1]; t.patterns[t.cur || 0].notes = [{ s: 0, n: 50, l: steps, v: 100, p: 100, c: 0, r: 1, o: 0, g: 0, a: 0 }]; return song; };
const pl = (x, y = 0, z = 0, time = 400, more = {}) => Object.assign({ x, y, z, time }, more);
// ---- THE PATH: PATH 1 X routed to TABLE X is the same sweep a MORPH envelope on X makes
{
  const sweep = 85; // (sine to saw on BASICS)
  const viaPath = await render(withMod(songOf({ type: 'TABLE', table: 'BASICS', pos: 0, posY: 64 }, { paths: [{ places: [pl(0), pl(sweep, 0, 0, 300)] }] }), [route(PATH1, 'TABLE X')]));
  const viaEnv = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 0, posY: 64, morph: { on: 1, mode: 'ENV', depth: sweep / 127 * 100, axis: 'X', env: { a: 300, d: 1, s: 100, r: 10000 } } }));
  const sine = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 0, posY: 64 }));
  const d = diff(viaPath, viaEnv);
  check(fine(viaPath) && diff(viaPath, sine).max > 0.05 && d.max < 0.02, `a path on PATH 1 X to TABLE X: the MORPH envelope's sweep (apart ${d.max.toExponential(1)}), not the sine standing still`);
}
// ---- its loop point and its release point, as the engine reports the path's place
{
  const trace = async (path, steps) => { const pts = []; await render(oneNote(songOf({ type: 'TABLE', table: 'BASICS', pos: 0, posY: 64 }, { paths: [path], slop: 0 }), steps), 2, (st, t) => { const q = st.pathPos && st.pathPos[1] && st.pathPos[1][0]; if (q) pts.push([t].concat(q)); }); return pts; };
  const at = (pts, t) => pts.reduce((b, p) => Math.abs(p[0] - t) < Math.abs(b[0] - t) ? p : b, pts[0]);
  const once = await trace({ places: [pl(0), pl(127, 0, 0, 200), pl(64, 0, 0, 200)] }, 12);
  check(once.length > 10 && Math.abs(at(once, 0.1)[1] - 63.5) < 15 && Math.abs(at(once, 1.5)[1] - 64) < 0.01, `a path runs once through its places and stays on the last (${at(once, 0.1)[1].toFixed(0)} at 0.1 s, ${at(once, 1.5)[1].toFixed(1)} at 1.5 s)`);
  const loop = await trace({ places: [pl(0, 0, 0, 200), pl(127, 0, 0, 200), pl(64, 0, 0, 200)], loop: 1 }, 12);
  const late = loop.filter(p => p[0] > 0.6 && p[0] < 1.6), back = late.some(p => p[4] === 2 && p[5] === 1);
  check(back && late.some(p => p[1] > 120) && late.some(p => p[1] < 70) && late.every(p => p[1] >= 63.9), 'a loop point: from the last place back to it, round and round (never to the first again)');
  const rel = await trace({ places: [pl(0), pl(127, 0, 0, 100), pl(20, 0, 0, 100)], rel: 1 }, 4); // (let go after 577 ms)
  check(Math.abs(at(rel, 0.4)[1] - 127) < 0.01 && Math.abs(at(rel, 1.2)[1] - 20) < 0.01, `a release point: held there while the key is down (${at(rel, 0.4)[1].toFixed(1)}), on to the next once let go (${at(rel, 1.2)[1].toFixed(1)})`);
  const relLoop = await trace({ places: [pl(0, 0, 0, 100), pl(127, 0, 0, 100), pl(20, 0, 0, 100)], loop: 0, rel: 1 }, 6);
  const held = relLoop.filter(p => p[0] > 0.25 && p[0] < 0.8);
  check(held.some(p => p[1] < 30) && held.some(p => p[1] > 100) && Math.abs(at(relLoop, 1.6)[1] - 20) < 0.01, 'a loop before the release point: round while held, then out past it when let go');
  // FREE: a second note picks the path up where the first had it; RESET (the default) starts it again
  const twoNotes = (path) => { const song = songOf({ type: 'TABLE', table: 'BASICS', pos: 0, posY: 64 }, { paths: [path], slop: 0 }), t = song.tracks[1];
    t.patterns[t.cur || 0].notes = [{ s: 0, n: 50, l: 2, v: 100, p: 100, c: 0, r: 1, o: 0, g: 0, a: 0 }, { s: 4, n: 50, l: 2, v: 100, p: 100, c: 0, r: 1, o: 0, g: 0, a: 0 }]; return song; };
  const walk = async free => { const pts = []; await render(twoNotes({ places: [pl(0, 0, 0, 1500), pl(127, 0, 0, 1500)], loop: 0, free }), 1.5, (st, t) => { const q = st.pathPos && st.pathPos[1] && st.pathPos[1][0]; if (q) pts.push([t].concat(q)); }); return pts; };
  const reset = await walk(0), freed = await walk(1), step = 60 / (demo.bpm || 120) / 4 * 4; // (the second note: four steps in)
  const after = (pts) => pts.filter(p => p[0] > step + 0.05 && p[0] < step + 0.15).map(p => p[1]);
  const rs = after(reset), fr = after(freed);
  check(rs.length > 0 && fr.length > 0 && Math.max(...rs) < Math.min(...fr), `FREE: the second note goes on from where the first left the path (${fr[0] && fr[0].toFixed(0)}), RESET starts it again (${rs[0] && rs[0].toFixed(0)})`);
}
// ---- DRIVE: one path moves an operator's X, Y and Z at once: the same as three routes, and every axis moves
{
  const path = { places: [pl(0, 0, 0), pl(127, 127, 127, 600)] };
  let first = null, last = null;
  const driven = await render(oneNote(songOf({ type: 'TABLE', table: 'NOISE', pos: 0, posY: 0, posZ: 0, drive: 1 }, { paths: [path] }), 12), 1.5, st => { const c = st.cubePos && st.cubePos[1] && st.cubePos[1][0]; if (c) { if (!first) first = c; last = c; } });
  const routed = await render(withMod(oneNote(songOf({ type: 'TABLE', table: 'NOISE', pos: 0, posY: 0, posZ: 0 }, { paths: [path] }), 12), [route(PATH1, 'TABLE X'), route(PATH1 + 1, 'TABLE Y'), route(PATH1 + 2, 'TABLE Z')]), 1.5);
  const d = diff(driven, routed);
  check(fine(driven) && d.max < 1e-4, `a path driving an operator is the three routes of PATH 1 X, Y, Z (apart ${d.max.toExponential(1)})`);
  check(!!first && !!last && first.every(v => v < 20) && last.every(v => v > 120), `DRIVE moves X, Y and Z: from [${(first || []).map(v => v.toFixed(0))}] to [${(last || []).map(v => v.toFixed(0))}]`);
}
// ---- STEP, the operator's own rule: no chip needed
{
  const still = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 85, posY: 64 }));
  const mixed = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 100, posY: 64 })), stepped = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 100, posY: 64, rule: 1 }));
  check(diff(mixed, still).max > 0.01 && diff(stepped, still).max < 1e-6, 'rule STEP without a chip: between saw and pulse it plays the nearer, the saw');
  const swept = await render(withMod(songOf({ type: 'TABLE', table: 'BASICS', pos: 0, posY: 64, rule: 1 }, { paths: [{ places: [pl(0), pl(127, 0, 0, 1500)] }] }), [route(PATH1, 'TABLE X')]));
  const smooth = await render(withMod(songOf({ type: 'TABLE', table: 'BASICS', pos: 0, posY: 64 }, { paths: [{ places: [pl(0), pl(127, 0, 0, 1500)] }] }), [route(PATH1, 'TABLE X')]));
  check(fine(swept) && diff(swept, smooth).max > 0.01, 'and moving, STEP jumps from shape to shape where MIX blends');
}
// ---- WRAP: an axis as a circle, the last frame mixed with the first
{
  const cyc = f => Array.from({ length: 256 }, (_, i) => f(i / 256));
  const A = cyc(p => Math.sin(2 * Math.PI * p)), B = cyc(p => 2 * p - 1), Cq = cyc(p => p < 0.5 ? 1 : -1), Dt = cyc(p => p < 0.5 ? 4 * p - 1 : 3 - 4 * p);
  const withSets = (op) => { const s = songOf(op); s.tables = [{ name: 'RING4', frames: [A, B, Cq, Dt] }, { name: 'LAST FIRST', frames: [Dt, A] }]; return s; };
  const wrapped = await render(withSets({ type: 'TABLE', table: 'RING4', pos: 112, wrapX: 1 })); // (one turn 128: frame 3 at 96, halfway on to frame 0 at 112)
  const pair = await render(withSets({ type: 'TABLE', table: 'LAST FIRST', pos: 63.5 }));
  const clamped = await render(withSets({ type: 'TABLE', table: 'RING4', pos: 127 }));
  const d = diff(wrapped, pair);
  check(fine(wrapped) && wrapped.some(Math.abs) && d.max < 1e-5 && diff(wrapped, clamped).max > 0.01, `WRAP on X: past the last frame it reads the last mixed with the first, as a set of those two halfway (apart ${d.max.toExponential(1)}); clamped it stays on the last`);
  const round = await render(withSets({ type: 'TABLE', table: 'RING4', pos: 112 + 128, wrapX: 1 }));
  check(diff(round, wrapped).max < 1e-6, 'and a whole turn more is the same place');
}
// ---- ORIGIN: added to the point; moving it is moving the point
{
  const moved = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 20, posY: 64, originX: 40 })), point = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 60, posY: 64 }));
  check(fine(moved) && diff(moved, point).max === 0, 'an origin of 40 under a point at 20 reads where a point at 60 does, sample for sample');
  const still = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 0, posY: 64, originX: 85 })), saw = await render(songOf({ wave: 2 }));
  check(diff(still, saw).max === 0, 'standing still with its origin on a shape it is that oscillator (lowered)');
  const lfo = (dst) => { const s = songOf({ type: 'TABLE', table: 'BASICS', pos: 30, posY: 64 }); const p = s.tracks[1].patch; p.lfo[0] = Object.assign({}, p.lfo[0], { shape: 0, rate: 40, div: 0, depth: 100, delay: 0, retrig: 1, uni: 0 }); return withMod(s, [route(2, dst, 30)]); };
  const byOrigin = await render(lfo('OP A ORIGIN X')), byPoint = await render(lfo('OP A TABLE X')), none = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 30, posY: 64 }));
  const d = diff(byOrigin, byPoint);
  check(fine(byOrigin) && diff(byOrigin, none).max > 0.02 && d.max < 1e-6, `an LFO on OP A ORIGIN X moves the read as the same LFO on the point, OP A TABLE X (apart ${d.max.toExponential(1)})`);
}
// ---- the chip's Y and Z registers
{
  const mac = (v = [], loop = -1) => ({ v, loop, rel: -1, mode: 0 });
  const chip = more => Object.assign({ on: 1, rate: 0, sync: 6, voice: [0, 0, 0, 0], clock: 0, mix: 0, nw: 1, wram: [], arp: mac(), pitch: mac(), vol: mac(), duty: mac(), noise: mac(), cube: mac(), step: 0 }, more);
  const withChip = (op, c) => { const s = songOf(op); s.tracks[1].patch.chip = chip(c); return s; };
  const noise = { type: 'TABLE', table: 'NOISE', pos: 127, posY: 85, posZ: 0 };
  const still = await render(withChip(noise, {})), zSwept = await render(withChip(noise, { cubeZ: mac([0, 42, 85, 127], 0) }));
  check(fine(zSwept) && diff(zSwept, still).max > 0.02, 'a CUBE Z macro steps the meta cube\'s far end through its four waves, a tick each');
  const n0 = Object.assign({}, noise, { pos: 0 }), dark = await render(withChip(n0, { cubeY: mac([0], -1) })), white = await render(withChip(n0, {}));
  check(fine(dark) && diff(dark, white).rms > 0.003, 'a CUBE Y register sets the noise\'s colour');
}
console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
