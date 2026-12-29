import { createHash } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, song, table, H, M, T, start, change, rms, db, same, SR } from './harness.mjs';
import { landing, volley, crash, centre } from './fall-scenes.mjs';
import { display, drawn } from './drawn.mjs';

const options = { bpm: 60, bars: 32 };
function wear(e, slot, what) {
  const w = e.call('tabletopWorn', 0, 0, slot);
  return w.filter((x, i) => i % 3 === 2 && T.WORN[w[i - 2]] === what);
}
const state = e => e.status().tabletop;

// Keep only the scars. Replaying the throws would hide a failed restoration.
async function reopen(s, e, slots) {
  let saved = T.state({ ...s, flings: [] });
  for (const slot of slots) {
    const raw = e.call('tabletopWorn', 0, 0, slot), list = [];
    for (let i = 0; i < raw.length; i += 3) list.push([T.WORN[raw[i]], raw[i + 1], raw[i + 2]]);
    saved = T.acts.scars(saved, { slot, list, broken: T.shards(e.call('tabletopBroken', 0, 0, slot)) });
  }
  const again = await start(T.state(JSON.parse(JSON.stringify(saved))), { playing: false });
  again.render(.2);
  const t = state(again);
  for (const slot of slots) {
    const frame = q => q.bodies.find(b => b[1] === slot && b[2] <= -2);
    const before = frame(state(e)), after = frame(t);
    assert.equal(after?.[2], before?.[2]);
    if (before) for (let i = 3; i < 10; i++)
      assert(Math.abs(before[i] - after[i]) < (i < 6 ? .1 : .001), [before, after].join(' / '));
    if (s.things[slot].kind === 'piano') {
      // At rest the frame energy measures its mass at this height.
      if (before) assert(Math.abs(after[14] - before[14]) < 2, [after[14], before[14]].join(' / '));
      assert.deepEqual(t.damage[slot], state(e).damage[slot]);
      const shapes = q => q.bodies.filter(b => b[1] === slot && b[2] >= 0)
        .map(b => [b[2], b[14]]).sort();
      assert.deepEqual(shapes(t), shapes(state(e)));
      assert.equal(t.things[slot][15], state(e).things[slot][15]);
      assert.equal(T.more(t, slot)[573], T.more(state(e), slot)[573]);
    }
  }
  return t;
}

test('the rack gives up its bars and resonators and the loose wood comes to rest', async () => {
  const s = T.state({ ...crash('marimba'), bars: 16 }), e = await start(s, { bars: 16 });
  const impact = e.render(3);
  for (const block of [1, 7, 16]) same(impact, (await start(s, { block, bars: 16 })).render(3));
  const pieces = () => state(e).bodies.filter(b => b[1] === 1 && b[2] >= 0 && b[14] > 0);
  const before = pieces();
  assert.equal(before.length, 37 + 37);
  for (const b of before) {
    const p = centre('marimba', b);
    assert(p[2] > 0 && p.every(Number.isFinite));
  }
  const draw = display();
  assert(draw(s, state(e)).every(([, matrix]) => matrix.every(Number.isFinite)));
  const rolling = before.filter(b => b[2] >= 2 && Math.hypot(...b.slice(10, 12)) > 10);
  assert(rolling.length > 2, 'individual pipes still rolling at three seconds');
  e.render(1);
  assert.notDeepEqual(pieces(), before);
  const jump = await start(s, { from: 2, bars: 16 });
  jump.render(.1);
  e.render(.1);
  assert.deepEqual(state(jump).bodies, state(e).bodies);
  e.render(19);
  const rest = pieces();
  e.render(1);
  assert.deepEqual(pieces(), rest);
  const opened = await reopen(s, e, [1]);
  assert.deepEqual(opened.things[1].slice(12, 15), [37, 1, 1]);
  assert.equal(opened.bodies.filter(b => b[1] === 1 && b[2] >= 0).length, rest.length);
  change(e, T.acts.mend(s, {}));
  e.render(.03);
  assert.equal(pieces().length, 0);
  assert.deepEqual(state(e).things[1].slice(12, 15), [0, 0, 0]);
});

test('the two grands break open and the undamped wires die away through the long bass decay', async () => {
  const s = landing(), e = await start(s, options), a = e.render(2);
  for (const block of [1, 7, 16, 128]) {
    const other = await start(s, options);
    same(a, other.render(2, [block]));
    assert.deepEqual(state(other).bodies, state(e).bodies);
  }
  // Retuning is persisted for each pin. Within a course the offsets
  // must part, including both raised tension and slack terminations.
  const offsets = slot => {
    const pins = new Map(), raw = e.call('tabletopWorn', 0, 0, slot);
    for (let i = 0; i < raw.length; i += 3) {
      const which = T.WORN[raw[i]];
      if (/^tune[123]$/.test(which)) pins.set(raw[i + 1] * 3 + Number(which[4]) - 1, raw[i + 2]);
    }
    return pins;
  };
  const first = offsets(0);
  for (const pins of [first, offsets(1)]) {
    const cents = [...pins.values()];
    assert(cents.filter(x => x < -480).length > 20);
    assert(cents.filter(x => x > 50).length > 10);
    assert([...pins].filter(([k, x]) => k % 3 && Math.abs(x - pins.get(k - 1)) > 120).length > 40);
  }
  assert(!state(e).bodies.some(b => b[2] === 9), 'the castings are still mounted at two seconds');
  const initial = wear(e, 0, 'string').length;
  assert(initial > 0 && wear(e, 1, 'string').length > 0, 'both rails release wires on failure');
  const b = e.render(8);
  for (let i = 0; i < 2; ++i) assert(wear(e, i, 'string').length < 44);
  e.render(4);
  const t = state(e);
  for (let i = 0; i < 2; i++) {
    const forms = t.bodies.filter(row => row[1] === i).map(row => row[2]);
    assert.equal(t.damage[i][0], i ? 3 : 4);
    assert(i ? t.things[i][5] && t.things[i][5] !== 7 : t.things[i][5] === 7);
    // On both frames the timber separates from the casting after
    // the surviving wires have worked the cracked rail loose.
    const tail = t.bodies.filter(row => row[1] === i && row[2] === 9);
    assert.deepEqual(tail.map(row => row[14]).sort(), [3, 4]);
    const frame = t.bodies.find(row => row[1] === i && row[2] <= -2);
    assert(frame[5] < (i ? 95 : -15), 'the frame came down');
    assert(t.things[i][15] & 0x3ffff);
    assert(forms.includes(8) && forms.includes(7) && forms.some(f => f === 5 || f === 6));
    assert.equal(wear(e, i, 'damper').length, 88);
  }
  assert(t.bodies.filter(b => b[1] === 0 && b[2] === 0).length > 1, 'the bottom lid split');
  assert(display()(s, t).every(([, matrix]) => matrix.every(Number.isFinite)));
  assert(wear(e, 0, 'string').length > initial);
  const last = offsets(0);
  assert([...first].filter(([k, x]) => Math.abs(x - last.get(k)) > 80).length > 50,
    'the later support failures move surviving wires again');
  assert(rms(b) > 0);
  const jump = await start(s, { ...options, from: 3 });
  jump.render(2.2);
  e.render(.2);
  assert.deepEqual(state(e).bodies, state(jump).bodies);
  for (const i of [0, 1]) assert.deepEqual(jump.call('tabletopWorn', 0, 0, i), e.call('tabletopWorn', 0, 0, i));
  await reopen(s, e, [0, 1]);
  // Both castings have already hit. Require new physical breaks
  // well after that, including a second wave after twenty seconds.
  const torn = () => [0, 1].map(i => wear(e, i, 'string').length);
  const keys = () => [0, 1].map(i => wear(e, i, 'key').length);
  const loose = keys();
  const early = torn();
  e.render(6);
  const halfway = torn();
  // Querying scars can resize the text buffer. Measure only playback.
  const heap = e.heap();
  const late = e.render(6);
  assert.deepEqual(e.heap(), heap);
  const final = torn();
  const spilled = keys();
  for (let i = 0; i < 2; ++i) {
    assert(spilled[i] > loose[i] + 12, 'each action keeps shedding keys');
    assert(halfway[i] > early[i] && final[i] > halfway[i], [early, halfway, final]);
    assert(final[i] < 66, 'some courses still hold tension');
  }
  assert(db(rms(late)) > db(rms(a, SR)) - 12, 'late breaks shake the soundboard');
  const tail = e.render(7);
  const decay = db(rms(a, SR)) - db(rms(tail, 5 * SR, 6 * SR));
  assert(decay > 24 && decay < 54, decay + ' dB');
  assert(rms(tail, 6 * SR) > 0);
  change(e, T.acts.mend(s, {}));
  e.render(.03);
  for (const slot of [0, 1]) {
    assert.equal(state(e).things[slot][5], 0);
    assert.deepEqual(e.call('tabletopWorn', 0, 0, slot), []);
  }
});

test('the long volley marks and weakens the piano without breaking a leg', async () => {
  const s = volley(), e = await start(s, options);
  e.render(6);
  assert.equal(state(e).things[0][5], 0);
  assert(T.more(state(e), 0)[574] > 0);
  const draw = display();
  assert(draw(s, state(e)).every(([, matrix]) => matrix.every(Number.isFinite)));
  const early = state(e).things[0][4];
  assert(early > 0 && early < 1);
  const there = await start(s, { ...options, from: 15 });
  there.render(.1);
  assert.equal(state(there).things[0][5], 0);
  assert(state(there).things[0][4] > early);
  there.render(24);
  const t = state(there);
  assert.equal(t.damage[0][0], 1); // MARKED
  assert.equal(t.things[0][5], 0);
  assert(!t.bodies.some(b => b[2] === -3));
  assert(wear(there, 0, 'leg').some(loss => loss > 90));
  await reopen(s, there, [0]);
  assert(wear(there, 0, 'string').length > 0);
  assert(t.bodies.some(b => b[1] === 0 && [5, 6].includes(b[2])));
  const jump = await start(s, { ...options, from: 21 });
  jump.render(.1);
  assert.deepEqual(t.bodies, state(jump).bodies);
  assert.deepEqual(there.call('tabletopWorn', 0, 0, 0), jump.call('tabletopWorn', 0, 0, 0));
});

test('a corner gives under load in the full volley', async () => {
  const s = volley(true);
  assert.equal(s.flings.length, 250);
  const e = await start(s, { ...options, from: 13 });
  e.render(.1);
  assert.equal(state(e).things[0][5], 0);
  e.render(20);
  const t = state(e), frame = t.bodies.find(b => b[2] === -3);
  assert(frame && t.things[0][5]);
  assert(Math.hypot(frame[6], frame[7]) > .02);
  await reopen(s, e, [0]);
});

test('a late throw lands on the same sample in blocks of 1 and 128', async () => {
  // A slow tempo and a late start expose clock accumulation in one bar.
  const s = table([['piano']], [], {
    bars: 32, flings: [[496, 0, 0, 0, 160, 0, 0, -750]],
  });
  const play = async block => (await start(s, { bars: 32, bpm: 32, from: 30, block })).render(8);
  const a = await play(128);
  assert(rms(a) > 0);
  same(a, await play(1));
});

// Stereo float32 samples with timed key lifts, 48 kHz, 128 frames.
// Include the near-silent decay and the response to another instrument.
const sound = async (s, block = 128) => {
  const e = await engine(block);
  assert(e.call('setSong', JSON.stringify(H.expand(s, false))));
  e.call('transport', { mode: 'SONG' });
  e.call('play');
  const { L, R } = e.render(5);
  return createHash('sha256').update(L).update(R).digest('hex');
};

test('unhit Room instruments retain their original sound, alone and beside the grand', async () => {
  const room = {
    piano: '723bac0487ceaf2692980b313995d95a56113e9b1988aa0ed9bb302faf2d4991',
    marimba: '27ec0814e49942984554420e46ee50bcf58d6e698913376658579d27b3cb5643',
    'piano+marimba': '1307dc0efb1cdfda181ae85b9b5258e28af3a049cbd9b69288bfbbd9c0dab6c5',
    cello: '58edb14290e2b28128a453295b88b4c580bd2644b2a117bf7465c6c66ed98b21',
    'piano+cello': 'fbf3d991a050a949eff73c23b7e3ab381d3dce7c37e15a998f17c2e1da5a6835',
    guitar: '3f2c345f9642f417e3356fe3c99854cdf6bbe50c1f5faea6a923e6e4a8de6ec0',
    'piano+guitar': '53706583370525b9c77dbb6f29dee07c88935e7e9f7390f152d8c5e6b3534ec0'
  };
  for (const kind of ['piano', 'marimba', 'cello', 'guitar']) {
    const played = table([[kind], ['out', 80]], [[0, 0, 1, 0]], { chosen: 0 });
    assert.equal(await sound(song(played, { notes: [[0, 36, 1, 20], [16, 55, 1, 127]] })), room[kind], kind);
    if (kind === 'piano') continue;
    const beside = table([['piano', -160, 0, { LID: 66.7, PEDAL: 30 }], [kind, 80, 80], ['out', 0, 140]], [[0, 0, 2, 0], [1, 0, 2, 0]], { chosen: 0 });
    const response = song(beside, { notes: [[0, 36, 6, 50], [4, 43, 6, 78], [8, 48, 6, 106]] });
    const pair = 'piano+' + kind;
    assert.equal(await sound(response), room[pair], pair);
    if (kind === 'cello' || kind === 'guitar')
      assert.equal(await sound(response, 1), room[pair], pair + ' one sample at a time');
  }
});

test('the original track models retain their sound through the decay', async () => {
  const tracks = {
    'PHYS/VIOLIN': '3a2a28776f32f7209597a09db08aeac1528720625e1df9e95959beb00340f461',
    'PHYS/VIOLA': 'cc57fb94ffcee2de1f2ba08a7b9238ce415280501f2d1f0988b403618ac208fe',
    'PHYS/CELLO': 'e0e163d9c23112c7e7212aa0f29af83e8988e942a0e3fbe0befba4ac269dcd92',
    'PHYS/ARCO BASS': '56c77bfba845a434ed4406bbc4e9807d243788488bb8c38474bc6bbcee3a8c6a',
    'PHYS/VIOLINS': '19b4b4441ad0ec191097edcbc348fd8d85df7e42af45647fd64fa221bb52f380',
    'PHYS/VIOLAS': '04f41dd5111c7d5e51c7d0bcd13b2a9f069f61b6240507c338043ee69549ab49',
    'PHYS/CELLOS': '45d7434ff6b61bdb08f6f3be6ee69c917ca9be8b4bf5d824be5543f796156cd9',
    'PHYS/BASSES': 'ec1a046145287ff85b8d0bf90db355b067850b78764063af5d9248aac6a1d967',
    'PHYS/PIZZ VIOLINS': 'fdeb398396c1e9036658572f580e8757637101124aaa42b760de7598b9e8711f',
    'PHYS/PIZZ CELLOS': 'b5ef9649be30d2821bfd451e1795b92ec543821a2c8adff3a475cbe5507f9aca',
    'PHYS/VIOL': '2b699b44225c0675514b2b954ce1916bbb7790d2be5f80548411002460c68aa0',
    'PHYS/SARANGI': '8d692cd7da5eb784fdc4cbb0551a94f4629996e9089209b9317dae1f875d886b',
    'PHYS/JINGHU': 'bef1e4122d26ee497fabc104c6477e3de95baa2dfa079d31b60cfb8f3ebf8ead',
    'PHYS/ERHU': '99bb784cd5c3b96da1914e4faaab8ae66cf6c3200297d82a3e1a2897bace91fa',
    'NET/CELLO IN WOOD': 'eea7e69c0a12be1eac0d2e3543503f54f3f08bb252c05406ad02f40d743a9a83',
    'PIANO/GRAND 3': 'b952322fb23aa17edf409e512bdd04bfcb22a31f16132394e97604d9e0bd896e',
    'STRUCK/GRAND': '26e7dcddc239b03da0dab6769c533b3a44492f1b7ec9f750456bb9f3ff91fef3',
    'STRUCK/STAGE GRAND': '61a8676700425e9d4f974b5c8eaaf8523bbc68e591b149ac88bf804956ada524',
    'STRUCK/UPRIGHT': '86a2af7d0237140ab9e3dd3445f0040538eade5613a0cf1c91eff344127ecb87',
    'STRUCK/MARIMBA': '8304e8e19851859433c750531c35780ec48e6e6bc4c5b84a2ac544654c557b39',
    'BUILT/PREPARED': '4d94fb277ab252a2e58b71ffc9723232dcfb5e7004cd4f7fcf38f4213970bb16',
    'GUITAR/NYLON': 'bebb49c58818c2810df6a5a817bf5aba6f2a35c43501888b1783b0e86517cf5a',
    'GUITAR/STEEL': '70b61343c30585719b885db85a6af58fed7ef7f01be2d20969868327502b4e72',
    'GUITAR/CELLO': 'dbee57e13b38cd0cdd0bbca4df63736a70108cbc95c3385c3e6206d09ac13b39'
  };
  for (const [label, expected] of Object.entries(tracks)) {
    const [type, name] = label.split('/');
    const wave = M.KINDS[type].models.findIndex(m => (m.name || m) === name);
    assert(wave >= 0, label);
    const patch = { name: 'T', filter: 0, cut: 127, res: 0, ops: [M.op({ type, wave, level: 85 })] };
    const s = song(table([]), { patch, notes: [[0, 36, 1, 20], [4, 48, 8, 90], [16, 60, 2, 120], [16, 64, 2, 85], [16, 67, 2, 70]] });
    delete s.tracks[0].host;
    assert.equal(await sound(s), expected, label);
  }
});

test('the prop leaves the lid, the folded leaf carries its dent and unbroken rim sections stay', () => {
  const more = new Uint8Array(580), set = { LID: 66 };
  more[573] = 24;
  const down = drawn('piano', { set, more, flight: true, detached: form => +(form === 8) });
  assert(!down.some(p => p.name === 'prop'));
  assert(down.some(p => p.name === 'case-rim'));
  more.set([1, 38, 50, 4, 178], 574); // one mark at x = -100 cm on the leaf
  const raised = drawn('piano', { set, more });
  assert(raised.some(p => p.name === 'prop'));
  const dent = raised.find(p => p.name === 'dent');
  assert(dent && dent.points.every(([x]) => x > -86.1), 'the dent folded across the hinge');
});

test('after a long seek the first sound from the moving rack starts at its current position', async () => {
  const all = T.START.find(s => s.id === 'cello-everything');
  const film = T.state({ ...all, flings: all.flings.filter(f => f[1] >= 100) }); // (the instruments only)
  const listen = async block => (await start(film, { bpm: 33, bars: 32, from: 16, block })).render(7.4);
  const reference = await listen(128);
  assert(rms(reference, 7 * SR) > 0);
  same(reference, await listen(1));
});

test('the burst and its loose wires run inside the starting heap', async () => {
  const e = await start(landing(), options);
  e.render(.2);
  const heap = e.heap();
  assert.equal(heap[2], 64 * 1024 * 1024);
  for (let i = 0; i < 750; ++i) {
    e.render(128 / SR);
    assert.deepEqual(e.heap(), heap);
  }
  assert.equal(state(e).damage[0][0], 4);
});

// Run alone with S88_BACH_FILM pointing at the film with the full volley.
if (process.env.S88_BACH_FILM) test('the warmed Bach film repeats within a block', async () => {
  const { readFileSync } = await import('node:fs');
  const { room } = await import('../room/machine.mjs');
  const film = JSON.parse(readFileSync(process.env.S88_BACH_FILM, 'utf8'));
  assert.equal(film.flings.length, 262);
  const m = await room();
  m.fresh();
  Object.assign(m.T.START.find(t => t.id === film.id), film);
  assert((await m.did('room.use', { preset: film.id, t: 1 })).ok);
  const expanded = JSON.stringify(m.w.S88Hosts.expand(m.M.song, false));
  const blocks = Math.ceil((350 - 160) * 15 / m.M.song.bpm * SR / 128);
  async function take() {
    const e = await engine();
    assert(e.call('setSong', expanded));
    e.call('transport', { mode: 'SONG' });
    e.call('locate', { bar: 10 });
    e.call('play');
    e.render(128 / SR);
    const heap = e.heap();
    const audio = e.render(blocks * 128 / SR);
    assert.deepEqual(e.heap(), heap);
    return { audio, bodies: state(e).bodies };
  }
  const first = await take(), again = await take();
  same(first.audio, again.audio);
  assert.deepEqual(first.bodies, again.bodies);
  console.log('Warmed peak in ms', again.audio.worst);
  assert(again.audio.worst <= 128000 / SR);
});
