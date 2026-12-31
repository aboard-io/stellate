// What the tests of the things on the Table share (docs/TABLE-THINGS.md): the engine, a table on it, and the measures every
// thing is held to. A thing's own test begins with standard('its name') and then says what only it does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { check, load } from '../../tools/table-things.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), ui = f => join(root, 'ui', f), require = createRequire(import.meta.url);
const ctx = vm.createContext({ console, setTimeout, clearTimeout, performance, S88L10n: require(ui('lib/l10n/index.js')) });
ctx.window = ctx;
for (const f of ['model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/music/automata.js', 'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/schema.js', 'os/doc/edits.js',
  'table/things.js', 'table/solid.js', 'os/core/rack-tracks.js', 'os/core/hosts.js', 'os/core/tabletop.js']) vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
export const T = ctx.S88Tabletop, M = ctx.S88, H = ctx.S88Hosts, E = ctx.S88Edits, SR = 48000;
const base = resolve(process.env.S88_ENGINE_DIR || ui(''), 's88engine'), S88Engine = require(base + '.js'), wasmBinary = readFileSync(base + '.wasm');

export async function engine(block = 128, rate = SR) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr(t) { if (process.env.SAY) console.log(t); } });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(rate, 512);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
  /** so many seconds of it: { L, R, ms, worst }, total and longest block in ms. blocks: the sizes it is asked for, in turn */
  const render = (secs, blocks = [block]) => {
    const n = Math.round(secs * rate), L = new Float32Array(n), R = new Float32Array(n); let ms = 0, worst = 0;
    for (let at = 0, k = 0; at < n; ++k) {
      const b = Math.min(blocks[k % blocks.length], n - at), t = process.hrtime.bigint(); m._s88_process(b);
      const elapsed = Number(process.hrtime.bigint() - t) / 1e6;
      ms += elapsed;
      worst = Math.max(worst, elapsed);
      const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2; L.set(m.HEAPF32.subarray(l, l + b), at); R.set(m.HEAPF32.subarray(r, r + b), at); at += b;
    }
    return { L, R, ms, worst };
  };
  const heap = () => [m._s88_heap(1), m._s88_heap(0), m._s88_heap(3)];
  return { call, render, heap, midi: (status, a, b, at = 0) => m._s88_midi(at, status, a, b), status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))) };
}

/** a table with these things and strings on it. things: [kind, x, y, dials, turn], in their slots */
export const table = (things, /** @type {(number|boolean)[][]} */ strings = [], more = {}) => T.state({ things: things.map(([kind, x = 0, y = 0, set = {}, turn = 0], slot) => ({ slot, kind, x, y, set, turn })), strings, ...more });
/** a song of one track with this table on it. note: what the track plays, held; null for none. voice: what it plays into the table with; patch: or a whole sound */
export function song(state, { note = null, bars = 8, bpm = 120, voice = 'SAW', notes = null, patch = null } = {}) {
  const s = M.initSong(1), len = 16 * bars, p = M.newPattern('A', Math.min(256, len));
  const list = notes || (note == null ? [] : [[0, note, len]]);
  p.notes = list.map(([at, n, l, v]) => {
    const s = Math.round(at);
    return M.note({ s, o: Math.round((at - s) * 100), n, l, v: v || 100 });
  });
  const tr = M.newTrack(0, { name: 'T', mode: 0, patch: patch ? M.patch(patch) : M.patch({ name: 'T', filter: 0, cut: 127, res: 0, ops: [M.op({ type: 'OSC', wave: voice, level: 80, vel: 0, env: { a: 0, d: 100, s: 100, r: 20 } })] }), patterns: [ctx.S88Edits.fillPattern(p)], out: 0, inserts: [] });
  Object.assign(tr, { level: 80, pan: 0, sends: [], host: { id: T.ID, v: 1, name: 'T', notes: 'KEYS', state } });
  s.sections = [Object.assign({}, s.sections[0], { bars: Math.max(bars, 8) })];
  return Object.assign(s, { bpm, buses: [], tracks: [tr], scale: 'CHROMATIC', mix: Object.assign(M.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, limiter: 0 }) });
}
/** an engine with that song on it. from: the bar it begins at; playing: false leaves the song stopped */
export async function start(state, o = {}) {
  const e = await engine(o.block), s = song(state, o); e.song = s;
  assert.equal(e.call('setSong', JSON.stringify(H.expand(s, false))), true, 'the engine took the song');
  e.call('transport', { mode: 'SONG' });
  if (o.from) e.call('locate', { bar: o.from }); // (from: the bar it begins at)
  if (o.playing !== false) e.call('play');
  return e;
}
/** the table changed while it sounds */
export const change = (e, state) => e.call('setValues', [[['tracks', 0, 'inserts', 0, 'tabletop'], T.spec(state, e.song)]]);

export const rms = ({ L, R }, from = 0, to = L.length) => { let s = 0; for (let i = from; i < to; ++i) s += L[i] * L[i] + R[i] * R[i]; return Math.sqrt(s / (2 * Math.max(1, to - from))); };
export const db = x => 20 * Math.log10(Math.max(1e-9, x));
export const peak = ({ L, R }) => { let p = 0; for (const b of [L, R]) for (const v of b) { if (!Number.isFinite(v)) return Infinity; p = Math.max(p, Math.abs(v)); } return p; };
/** how loud it is, a value each `every` samples */
export const swell = ({ L, R }, every = 64) => Array.from({ length: Math.floor(L.length / every) }, (_, k) => rms({ L, R }, k * every, (k + 1) * every));
/** how strongly a list swings at a frequency, against its middle: 0 not at all. rate: values a second */
export const swing = (list, hz, rate) => { let re = 0, im = 0, sum = 0; list.forEach((v, i) => { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / list.length), a = 2 * Math.PI * hz * i / rate; re += v * w * Math.cos(a); im += v * w * Math.sin(a); sum += v * w; }); return 2 * Math.hypot(re, im) / Math.max(1e-9, sum); };
export const same = (a, b, upTo = 0) => { let d = 0; const n = Math.min(a.L.length, b.L.length); for (let i = 0; i < n; ++i) d = Math.max(d, Math.abs(a.L[i] - b.L[i]), Math.abs(a.R[i] - b.R[i])); assert(d <= upTo, 'they differ by ' + d); };

/** a table with the thing on it as it is most used: the track sung into it if anything goes in, and the way out */
export const usual = (name, set = {}) => {
  const k = T.kind(name), into = k.ins.length > 0;
  return table([['in', -60, 0], [name, 0, 0, set, 90], ['out', 60, 0]], [...(into ? [[0, 0, 1, 0]] : []), ...(k.outs.length ? [[1, 0, 2, 0]] : [])], { from: into ? 'TRACK' : 'KEYS', chosen: 1 });
};

/** what every thing has to do, whoever made it */
// o.near: how far two block sizes may differ, where a thing rings so long that it magnifies the last digit of what is led into it (that
// alone differs by 1e-7). It then has a test of its own that without anything led in it is the same to the last digit
// o.air: what it does depends on what was played into it before, which a song begun in its middle cannot know
export function standard(name, o = {}) {
  const k = load(name).thing, note = 'note' in o ? o.note : 48, mine = set => usual(name, { ...o.set, ...set });
  test(name + ': the five questions are answered, and the rest of its folder is there', () => assert.deepEqual(check(name), []));
  test(name + ': the same twice, in blocks of any size, and after a jump', async () => {
    const go = async blocks => (await start(mine(), { note })).render(3, blocks);
    const a = await go([128]);
    same(a, await go([128])); same(a, await go([64]), o.near || 2e-6); same(a, await go([128, 32, 256, 16]), o.near || 2e-6);
    assert(peak(a) < 4, 'its peak is ' + peak(a));
    // (a song begun at bar 7 of 8: in the middle of a round, everything stands where it would have come to. A bar is 2 seconds)
    const hand = o.air ? null : note;
    const long = await start(mine(), { note: hand }); long.render(12.5, [128]);
    const there = await start(mine(), { note: hand, from: 6 }); there.render(0.5, [128]);
    const told = e => e.status().tabletop.things.map(t => t.slice(3)).flat(), x = told(long), y = told(there);
    x.forEach((v, i) => assert(Math.abs(v - y[i]) < Math.max(0.02, Math.abs(v) * 0.02) || Math.abs(Math.abs(v - y[i]) - 1) < 0.02, `number ${i % 12} of thing ${Math.floor(i / 12)}: ${v}, and after a jump ${y[i]}`));
  });
  test(name + ': no more comes out than it may, whatever its dials', async () => {
    for (const v of [0, 50, 100]) {
      const e = await start(mine(Object.fromEntries(k.dials.map(d => [d.id, v]))), { note }); const p = peak(e.render(2)); assert(p < 3.9, 'with every dial at ' + v + ' its peak is ' + p);
    }
  });
  test(name + ': no click when a dial is moved while it sounds', async () => {
    const e = await start(mine(), { note }), was = e.render(1), jump = b => { let d = 0; for (const x of [b.L, b.R]) for (let i = 2; i < x.length; ++i) d = Math.max(d, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2])); return d; }, calm = Math.max(jump(was), 0.02);
    for (const d of k.dials.filter(x => x.curve === 'linear' || x.curve === 'exp')) { change(e, mine({ [d.id]: 100 })); const up = jump(e.render(0.25)); change(e, mine({ [d.id]: 0 })); const down = jump(e.render(0.25)); assert(Math.max(up, down) < calm * (o.edge?.[d.id] || o.edge?.all || (Number(o.edge) || 5)), `${d.id}: ${Math.max(up, down)} beside ${calm}`); }
  });
  test(name + ': it costs what it says, and silence costs next to nothing', async () => {
    const e = await start(mine(), { note }); e.render(1); const on = e.render(4).ms / 40, none = await start(table([['out', 0, 0]]), { note: null }); none.render(1); const base = none.render(4).ms / 40;
    // (a shared machine: it may take twice its price, and half of one hundredth over)
    console.log(`  ${name}: ${(on - base).toFixed(2)} % of a core, says ${k.price}`); assert(on - base < k.price * 2 + 0.5, `${on - base} % where it says ${k.price} %`);
    const q = await start(mine(o.silent || {}), { note: null }); q.render(3); const quiet = q.render(2); if (o.silent) assert(peak(quiet) < 1e-5, 'left alone it is silent: ' + peak(quiet));
  });
  test(name + ': a knock on the table and a wind do it no harm', async () => {
    const s = mine(), more = { ...s, things: [...s.things, { slot: 3, kind: 'fan', x: 0, y: 70, turn: 270, set: { SPEED: 100, AIR: 0 } }] };
    const e = await start(T.state(more), { note }); assert(peak(e.render(2)) < 3.9);
  });
}

// ---- for the instruments (docs/TABLE-THINGS.md, An instrument on the Table)
/** instrument('clarinet')({ WATER: 12 }, [['hole', 6, 60]]): it on a table and nothing else, its dials in their own units, and what was done to it */
export const instrument = kind => (o = {}, lies = []) => {
  const K = T.kind(kind), s = table([[kind, 0, 0, Object.fromEntries(Object.entries(o).map(([k, x]) => [k, T.asked(T.dial(K, k), x)]))], ['out', 60, 20]], [[0, 0, 1, 0, 100, 0]]);
  s.things[0].lies = lies; return T.state(s);
};
/** a loudspeaker near a thing that nobody plays, and of the two only the thing is heard: what it answers. o: how the thing is set, where the
 * speaker stands ([x, y]), and what else of the song (notes: what it plays). lies: what was put on the thing */
export const answers = async (kind, set, o = {}) => {
  const s = table([[kind, 0, 0, set], ['in', ...(o.at || [-60, 0])], ['out', 90, 90], ['fan', 0, -240, { SPEED: 0, AIR: 0 }]], [[0, 0, 2, 0], [1, 0, 2, 0, 0]], { chosen: 3, ...o.more }); // (the fan stands still, and has the keys)
  s.things[0].lies = o.lies || []; return start(T.state(s), { note: 48, ...o });
};
/** the note that it has at `from` seconds (a MIDI number), by how well it follows itself */
export const note = (b, from, n = 8192, long = 1100) => {
  const x = b.L, o = Math.round(from * SR), r = []; let top = 0;
  for (let l = 24; l < long; ++l) { let s = 0, p = 0, q = 0; for (let i = 0; i < n; i += 2) { const u = x[o + i], w = x[o + i + l]; s += u * w; p += u * u; q += w * w; } r[l] = s / Math.sqrt(p * q + 1e-20); if (l > 40) top = Math.max(top, r[l]); }
  for (let l = 25; l < long - 1; ++l) if (r[l] > 0.93 * top && r[l] >= r[l - 1] && r[l] >= r[l + 1]) return 69 + 12 * Math.log2(SR / (l + (r[l - 1] - r[l + 1]) / (2 * (r[l - 1] - 2 * r[l] + r[l + 1]))) / 440);
  return 0;
};
export const near = (a, b, by, what) => assert(Math.abs(a - b) < by, `${what}: ${a.toFixed(2)}, not ${b}`), level = (b, from = SR) => db(rms(b, from));
/** largest isolated second-difference spike (a click or step), against its 48 neighbours on each side
 * @param {Float32Array | { L: Float32Array; R: Float32Array }} audio */
export const click = audio => {
  const chans = 'L' in audio ? [audio.L, audio.R] : [audio];
  let worst = 0;
  for (const ch of chans) {
    const n = ch.length;
    if (n < 100) continue;
    const d2 = new Float32Array(n);
    for (let i = 2; i < n; ++i) d2[i] = Math.abs((ch[i] ?? 0) - 2 * (ch[i - 1] ?? 0) + (ch[i - 2] ?? 0));
    for (let i = 50; i < n - 50; ++i) {
      const v = d2[i] ?? 0;
      if (v <= worst || v < 0.05) continue;
      let nbr = 0;
      for (let j = 4; j <= 48; ++j) {
        const a = d2[i - j] ?? 0, b = d2[i + j] ?? 0;
        if (a > nbr) nbr = a;
        if (b > nbr) nbr = b;
      }
      if (v > 8 * Math.max(nbr, 1e-4)) worst = v;
    }
  }
  return worst;
};

/** thrown at what stands on the table (tabletopThrow): which of Throw.KINDS, from where [x, y, z up], how fast. It is true if it went */
export const tosses = (e, what, from, way = [0, 0, 0], spin = [0, 0, 0]) => !!e.call('tabletopThrow', 0, 0, ['brick', 'ball', 'coin', 'mallet', 'axe'].indexOf(what), from, way, spin, [0, 0, 0, 1], -1);
