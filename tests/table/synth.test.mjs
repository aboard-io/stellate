// A synth in the room (src/stellate88/table/Synth.h, docs/ROOM-SYNTHS.md): its track keeps its own sound, and is heard from the loudspeaker
import test from 'node:test';
import assert from 'node:assert/strict';
import { T, M, SR, table, rms, db, peak, same } from './harness.mjs';
import { band, play } from './room.test.mjs';
import { check } from '../../tools/table-things.mjs';

const ROOM = { w: 800, d: 600, h: 300, walls: 'WOOD', mix: 50 }, LONG = [[0, 48, 60, 100]], WIDE = { cut: 127, filter: 0 };
const saw = (vel = 80) => M.patch({ name: 'S', ...WIDE, res: 0, ops: [M.op({ type: 'OSC', wave: 'SAW', level: vel, vel: 0, env: { a: 0, d: 100, s: 100, r: 10 } })] });
const stage = (more = {}, room = {}, things = []) => { const s = table([['synth', 0, -60, more.set || {}], ...things], [], { from: 'KEYS', chosen: -1 }); Object.assign(s.things[0], { box: [59, 36, 24] }, more.horn ? { horn: more.horn } : {}); return T.state({ ...s, room: { ...ROOM, ...room } }); };
const one = (state, o = {}) => { const s = band(state, [{ notes: o.notes || LONG, more: { patch: saw(), ...(o.apart ? {} : { stands: 0 }), ...o.more } }, ...(o.also || [])], { bpm: 120, ...o }); return s; };

test('synth: its folder has all it needs', () => assert.deepEqual(check('synth'), []));
test('synth: its case is as large as its rack, its loudspeaker beside it, and both are solid', () => {
  const s = stage(), t = s.things[0]; assert.equal(t.box.join(), '59,36,24'); assert(t.horn[0] - 17 > 29.5, 'beside the case'); const all = T.bodies(s)[0].solids, a = all[0], b = all.at(-1); assert.equal(a[4], 59); assert.equal(b[4], 34);
  assert.equal(a[3], T.lift(t.box), 'on a stand'); assert.equal(b[3], T.TRAY, 'and so is its loudspeaker'); assert(all.some(q => q[3] === 0), 'which stand on the floor');
  assert.equal(JSON.stringify(T.state(s)), JSON.stringify(s), 'said twice it is the same'); const q = JSON.parse(T.spec(s)).things[0]; assert.equal(JSON.stringify([q.box, q.horn]), JSON.stringify([t.box, t.horn]));
});
test('synth: its track is heard from its loudspeaker, on its own strip, at once', async () => {
  const near = await (await play(one(stage({}, { mix: 0 })))).render(1.5), plain = await (await play(one(stage({}, { mix: 0 }), { apart: true }))).render(1.5);
  assert(rms(near) > 0.01 && peak(near) < 3.9, db(rms(near))); const d = db(rms(near, SR / 2)) - db(rms(plain, SR / 2)); assert(Math.abs(d) < 1.5, `with no room it is as loud as the track: ${d.toFixed(2)} dB`);
  const first = b => b.L.findIndex(v => Math.abs(v) > 1e-3); assert(Math.abs(first(near) - first(plain)) < 130, `and not late: ${first(near) - first(plain)} samples`);
});
test('synth: muted it is silent, and so it is with its loudspeaker shut', async () => {
  const m = await (await play(one(stage(), { more: { mute: 1 } }))).render(1); assert(peak(m) < 1e-4, 'muted: ' + peak(m));
  const l = await (await play(one(stage({ set: { LEVEL: 0 } })))).render(1); assert(peak(l) < 1e-3, 'shut: ' + peak(l));
});
test('synth: the pair hears where it stands, and which way its loudspeaker faces', async () => {
  // Solo the return. The seated strip is still present at mix 100. Use a
  // chromatic run above 2 kHz where the cone is directional. At a single
  // bass pitch the reflections can cancel more sound in front than behind.
  const notes = Array.from({ length: 12 }, (_, i) => [i, 96 + i, 1, 100]);
  /** @param {number[]} horn @param {number[][]} [mics] */
  const pair = async (horn, mics) => {
    const state = stage({ horn }, { mix: 100, walls: 'CURTAIN' });
    const e = await play(one({ ...state, mics: mics ?? state.mics }, { notes, room: { solo: 1 } }));
    return e.render(1.5);
  };
  const front = rms(await pair([52, 0, 0]), SR / 2), back = rms(await pair([52, 0, 180]), SR / 2);
  assert(back > 0 && front > back * 1.1, `in front ${db(front).toFixed(1)}, behind ${db(back).toFixed(1)}`);
  /** @param {Float32Array} channel */
  const power = channel => channel.subarray(SR / 2).reduce((sum, v) => sum + v * v, 0);
  const side = await pair([-250, 0, 0]);
  assert(power(side.L) > power(side.R) * 1.1, 'a loudspeaker to the left is heard to the left');
  // Also spread the pair to face the two positions at cone height. A fixed
  // imbalance between the channels cannot pass both ways.
  const mics = [[-250, 62, 95], [250, 62, 95]];
  for (const x of [-250, 250]) {
    const { L, R } = await pair([x, 0, 0], mics);
    const left = power(L), right = power(R);
    assert(x < 0 ? left > right * 1.1 : right > left * 1.1, `speaker at ${x}, L/R power ${left / right}`);
    if (process.env.SAY) console.log('speaker', x, 'L/R power', left / right, 'front/back dB', db(front), db(back));
  }
});
test('synth: the piano beside it rings with it', async () => {
  const go = async apart => { const e = await play(one(stage({}, {}, [['piano', 0, 120, { PEDAL: 100 }, 270]]), { apart, notes: [[0, 48, 8, 120]] })); e.render(1); return e.status().tabletop.things[1][0]; };
  const w = await go(false), o = await go(true); assert(w > o * 3 && w > 1e-4, `with it ${w}, without ${o}`);
});
test('synth: the same twice, in blocks of any size; one that nobody plays, or that is not there, harms nothing', async () => {
  const go = async blocks => (await play(one(stage()))).render(2, blocks), a = await go([128]); same(a, await go([128])); same(a, await go([64]), 1e-5);
  const alone = await (await play(band(stage(), [], { bpm: 120 }))).render(1); assert(peak(alone) < 1e-6);
  const lost = await (await play(one(stage(), { more: { stands: 7 } }))).render(1); assert(rms(lost) > 0.01, 'a track that stands nowhere plays as any track does');
});
test('synth: it costs next to nothing over its track', async () => {
  const ms = async o => { const e = await play(one(stage(), o)); e.render(1); return e.render(4).ms / 40; }, runs = []; for (let i = 0; i < 3; ++i) runs.push([await ms({}), await ms({ apart: true })]);
  const [w, o] = [0, 1].map(k => Math.min(...runs.map(r => r[k]))); console.log(`  in the room ${w.toFixed(2)} % of a core, beside it ${o.toFixed(2)} %`); assert(w - o < 3, `${w} against ${o}`);
});
test('synth: turned down in the room, its own channel stays as loud as it was, and the pair hears less of it', async () => {
  /** @param {number} LEVEL @param {number} mix @param {{ solo?: number, mute?: number }} room */
  const at = async (LEVEL, mix, room) => {
    const e = await play(one(stage({ set: { LEVEL } }, { mix, walls: 'CURTAIN' }), { room }));
    const level = rms(e.render(1.5), SR / 2);
    assert(level > 0, 'the measured channel must sound');
    return db(level);
  };
  const dry = await at(50, 0, {}), near = await at(15, 0, {}) - dry;
  const pair = { solo: 1 }, far = await at(15, 100, pair) - await at(50, 100, pair);
  const full = await at(50, 100, { mute: 1 }) - dry;
  assert(Math.abs(full) <= 1, `the strip at full Room: ${full.toFixed(2)} dB`);
  if (process.env.SAY) console.log('LEVEL 15 vs 50, strip and pair dB', near, far, 'strip at full Room', full);
  assert(Math.abs(near) < 0.5, `its channel: ${near.toFixed(2)} dB`); assert(far < -8, `the pair: ${far.toFixed(1)} dB`);
});
