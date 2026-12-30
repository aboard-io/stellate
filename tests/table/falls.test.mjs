import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, song, table, H, M, T, start, change, rms, db, same, SR, peak, note, near, click } from './harness.mjs';
import { landing, volley, crash, centre } from './fall-scenes.mjs';
import { display, drawn } from './drawn.mjs';

/** @typedef {{ call(cmd: string, ...args: unknown[]): number[]; status(): { tabletop: { bodies: number[][]; damage: unknown[]; things: number[][] } }; render(secs: number): void }} FallEngine */
const options = { bpm: 60, bars: 32 };
/** @param {FallEngine} e @param {number} slot @param {string} what */
function wear(e, slot, what) {
  const w = e.call('tabletopWorn', 0, 0, slot);
  return w.filter((_x, i) => i % 3 === 2 && Reflect.get(Object(T), 'WORN')[w[i - 2] ?? 0] === what);
}
/** @param {FallEngine} e */
const state = e => e.status().tabletop;

/** @param {number[] | undefined} before @param {number[] | undefined} after @param {boolean} piano */
function compareFrame(before, after, piano) {
  assert(before && after, 'missing frame');
  assert.equal(after[2], before[2]);
  for (const i of [2, 3, 4, 5, 6, 7, 8, 9, ...(piano ? [14] : [])]) {
    const a = before[i], b = after[i];
    assert(typeof a === 'number' && Number.isFinite(a) && typeof b === 'number' && Number.isFinite(b), 'frame field ' + i);
    // At rest the piano frame energy measures its mass at this height.
    assert(Math.abs(a - b) < (i === 14 ? 2 : i < 6 ? .1 : .001), [before, after].join(' / '));
  }
}

test('a truncated frame cannot stand in for a resting body', () => {
  const rest = [0, 1, -2, ...Array(12).fill(0)];
  assert.throws(() => compareFrame(rest, rest.slice(0, 9), false));
  assert.throws(() => compareFrame(rest.slice(0, 14), rest, true));
});

// Keep only the scars. Replaying the throws would hide a failed restoration.
/** @param {{ things: { kind: string }[]; flings?: unknown[] }} s @param {FallEngine} e @param {number[]} slots */
async function reopen(s, e, slots, mounted = false) {
  /** @type {{ WORN: string[]; state(x: object): object; shards(x: unknown): unknown; more(t: object, slot: number): number[]; acts: { scars(saved: object, o: object): object } }} */
  const TT = Object(T);
  let saved = TT.state({ ...s, flings: [] });
  for (const slot of slots) {
    const raw = e.call('tabletopWorn', 0, 0, slot);
    /** @type {[string | undefined, number | undefined, number | undefined][]} */
    const list = [];
    for (let i = 0; i < raw.length; i += 3) list.push([TT.WORN[raw[i] ?? 0], raw[i + 1], raw[i + 2]]);
    saved = TT.acts.scars(saved, { slot, list, broken: TT.shards(e.call('tabletopBroken', 0, 0, slot)) });
  }
  const again = await start(TT.state(JSON.parse(JSON.stringify(saved))), { playing: false });
  again.render(.2);
  const t = state(again);
  for (const slot of slots) {
    /** @param {{ bodies: number[][] }} q */
    const frame = q => q.bodies.find(b => b[1] === slot && (b[2] ?? 0) <= -2);
    const before = frame(state(e)), after = frame(t);
    if (mounted) {
      assert.equal(before, undefined);
      assert.equal(after, undefined);
    } else compareFrame(before, after, s.things[slot]?.kind === 'piano');
    if (s.things[slot]?.kind === 'piano') {
      assert.deepEqual(t.damage[slot], state(e).damage[slot]);
      /** @param {{ bodies: number[][] }} q */
      const shapes = q => q.bodies.filter(b => b[1] === slot && (b[2] ?? 0) >= 0)
        .map(b => [b[2], b[14]]).sort();
      assert.deepEqual(shapes(t), shapes(state(e)));
      assert.equal(t.things[slot]?.[15], state(e).things[slot]?.[15]);
      assert.equal(TT.more(t, slot)[573], TT.more(state(e), slot)[573]);
    }
  }
  return t;
}

test('the rack gives up its bars and resonators and the loose wood comes to rest', async () => {
  /** @type {{ state(x: object): { things: { kind: string }[] }; acts: { mend(s: object, o: object): unknown }; WORN: string[] }} */
  const TT = Object(T);
  const s = TT.state({ ...crash('marimba'), bars: 16 }), e = await start(s, { bars: 16 });
  const impact = e.render(3);
  for (const block of [1, 7, 16]) same(impact, (await start(s, { block, bars: 16 })).render(3));
  assert(db(rms(impact)) > -40 && peak(impact) < 2 && click(impact) < 0.2, 'marimba impact');
  const pieces = () => state(e).bodies.filter(b => b[1] === 1 && (b[2] ?? 0) >= 0 && (b[14] ?? 0) > 0);
  const before = pieces();
  assert.equal(before.length, 37 + 37);
  for (const b of before) {
    const p = centre('marimba', b);
    assert(p[2] > 0 && p.every(Number.isFinite));
  }
  const draw = display();
  assert(draw(s, state(e)).every((/** @type {[unknown, number[]]} */ [, matrix]) => matrix.every(Number.isFinite)));
  const rolling = before.filter(b => (b[2] ?? 0) >= 2 && Math.hypot(...b.slice(10, 12)) > 10);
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
  assert.deepEqual(opened.things[1]?.slice(12, 15), [37, 1, 1]);
  assert.equal(opened.bodies.filter(b => b[1] === 1 && (b[2] ?? 0) >= 0).length, rest.length);
  change(e, TT.acts.mend(s, {}));
  e.render(.03);
  assert.equal(pieces().length, 0);
  assert.deepEqual(state(e).things[1]?.slice(12, 15), [0, 0, 0]);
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

test('a falling grand roars with undamped string energy on landing and decays naturally', async () => {
  // Moderate drop (dmg=2): whole grand lands without shattering into long-running creep/relax tears,
  // isolating the damper-throw roar and its natural decay.
  const drop = table([['piano', 0, 0, { LID: 66.7 }]], [], {
    bars: 16, flings: [[0, 100, 0, 0, 30, 0, 0, 0]],
  });
  const e = await start(drop, { bpm: 60, bars: 16 });
  const audio = e.render(4.0);
  const hitAt = audio.L.findIndex((v, i) => Math.max(Math.abs(v), Math.abs(audio.R[i])) > 0.005);
  assert(hitAt > 0, 'falling grand made an audible landing');
  const roarStart = hitAt + Math.round(0.15 * SR);
  const roarEnd = Math.min(audio.L.length, roarStart + Math.round(0.6 * SR));
  const tailStart = Math.min(audio.L.length - Math.round(0.6 * SR), hitAt + Math.round(1.8 * SR));
  const tailEnd = Math.min(audio.L.length, tailStart + Math.round(0.6 * SR));
  const roarDb = db(rms(audio, roarStart, roarEnd));
  const tailDb = db(rms(audio, tailStart, tailEnd));
  assert(roarDb > -20, `undamped string roar on landing: ${roarDb.toFixed(1)} dB`);
  assert(roarDb > tailDb + 20, `landing roar decays cleanly: roar=${roarDb.toFixed(1)} tail=${tailDb.toFixed(1)}`);
  assert(Number.isFinite(peak(audio)) && peak(audio) < 8, `landing peak=${peak(audio)}`);

  // High drop (dmg=4, burst): ringing strings stay open and unattenuated on landing as well.
  const burstDrop = table([['piano', 0, 0, { LID: 66.7 }]], [], {
    bars: 16, flings: [[0, 100, 0, 0, 260, 0, 0, 0]],
  });
  const e2 = await start(burstDrop, { bpm: 60, bars: 16 });
  const audio2 = e2.render(2.0);
  const hit2 = audio2.L.findIndex((v, i) => Math.max(Math.abs(v), Math.abs(audio2.R[i])) > 0.005);
  assert(hit2 > 0, 'bursting grand made an audible landing');
  const burstRoar = db(rms(audio2, hit2 + Math.round(0.15 * SR), Math.min(audio2.L.length, hit2 + Math.round(0.95 * SR))));
  assert(burstRoar > -10, `burst landing strings roar without .29x case attenuation: ${burstRoar.toFixed(1)} dB`);
  assert(Number.isFinite(peak(audio2)) && peak(audio2) < 8, `burst landing peak=${peak(audio2)}`);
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
  await reopen(s, there, [0], true);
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
  return e.render(5);
};

// Keep both channels through the key lifts and decay. Tight enough to
// catch a halved level (-6 dB) or an isolated click.
async function phrase(s, label, level, block = 128) {
  const a = await sound(s);
  same(a, await sound(s, block));
  near(db(rms(a)), level, 3.5, label);
  assert(peak(a) < 2, label + ' peak');
  assert(click(a) < 0.2, label + ' click');
  assert(db(rms(a, 4 * SR)) < level - 24, label + ' did not decay');
  return a;
}

test('Room instruments repeat alone and respond to the grand beside them', async () => {
  for (const [kind, level] of Object.entries({ piano: -30, marimba: -15, cello: -29, guitar: -28 })) {
    const played = table([[kind], ['out', 80]], [[0, 0, 1, 0]], { chosen: 0 });
    const a = await phrase(song(played, { notes: [[0, 36, 1, 20], [16, 55, 1, 127]] }), kind, level);
    const soft = db(rms(a, 0, SR / 8)), loud = db(rms(a, 2 * SR, 2.125 * SR));
    assert(soft > -60 && loud > soft + 6, kind + ' dynamics');
    near(note(a, 2.03, 6000), 55, .2, kind);
    if (kind === 'piano') continue;
    const things = [['piano', -160, 0, { LID: 66.7, PEDAL: 30 }], [kind, 80, 80], ['out', 0, 140]];
    const beside = strings => song(table(things, strings, { chosen: 0 }),
      { notes: [[0, 36, 6, 50], [4, 43, 6, 78], [8, 48, 6, 106]] });
    const pair = await phrase(beside([[0, 0, 2, 0], [1, 0, 2, 0]]), 'piano+' + kind, -30, kind === 'marimba' ? 128 : 1);
    // Listen to just the unplayed neighbour so a silent response cannot
    // hide under the piano's much louder direct signal.
    const answer = await sound(beside([[1, 0, 2, 0]]));
    assert(rms(answer) > .001 && rms(answer) < rms(pair) / 2, kind + ' response');
  }
});

test('track models repeat the pitch, chord and decay', async () => {
  const tracks = {
    'PHYS/VIOLIN': -18, 'PHYS/VIOLA': -25, 'PHYS/CELLO': -33, 'PHYS/ARCO BASS': -32,
    'PHYS/VIOLINS': -25, 'PHYS/VIOLAS': -34, 'PHYS/CELLOS': -29, 'PHYS/BASSES': -30,
    'PHYS/PIZZ VIOLINS': -34, 'PHYS/PIZZ CELLOS': -37, 'PHYS/VIOL': -34,
    'PHYS/SARANGI': -31, 'PHYS/JINGHU': -23, 'PHYS/ERHU': -28,
    'NET/CELLO IN WOOD': -30, 'PIANO/GRAND 3': -44, 'STRUCK/GRAND': -33,
    'STRUCK/STAGE GRAND': -30, 'STRUCK/UPRIGHT': -32, 'STRUCK/MARIMBA': -33,
    'BUILT/PREPARED': -36, 'GUITAR/NYLON': -46, 'GUITAR/STEEL': -40, 'GUITAR/CELLO': -41
  };
  for (const [label, level] of Object.entries(tracks)) {
    const [type, name] = label.split('/');
    const wave = M.KINDS[type].models.findIndex(m => (m.name || m) === name);
    assert(wave >= 0, label);
    const patch = { name: 'T', filter: 0, cut: 127, res: 0, ops: [M.op({ type, wave, level: 85 })] };
    const s = song(table([]), { patch, notes: [[0, 36, 1, 20], [4, 48, 8, 90], [16, 60, 2, 120], [16, 64, 2, 85], [16, 67, 2, 70]] });
    delete s.tracks[0].host;
    const a = await phrase(s, label, level);
    near(note(a, .035, 3648), 36, .5, label);
    near(note(a, .55, 3648), 48, .2, label + ' mid');
    const soft = db(rms(a, 0, SR / 8)), mid = db(rms(a, .5 * SR, 1.5 * SR)), chord = db(rms(a, 2 * SR, 2.2 * SR));
    assert(soft > -75 && mid > level - 8 && chord > soft + 6, label + ' dynamics');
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
