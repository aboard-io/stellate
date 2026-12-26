import test from 'node:test';
import assert from 'node:assert/strict';
import { A, M, SR, engine, init } from './hosts-kit.mjs';

const { meter, hz, match, average, balance, differences } = A.referenceMath;
const near = (actual, expected, tol = 0.05) =>
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) < tol,
    actual + ' expected ' + expected + ' within ' + tol);
const sine = (db, rate = SR, f = 997) => Float32Array.from({ length: rate },
  (_, i) => 10 ** (db / 20) * Math.sin(2 * Math.PI * f * i / rate));

test('997 Hz at −23 dBFS, stereo and one channel, in irregular chunks', () => {
  for (const rate of [44100, 48000, 96000, 192000]) {
    const s = sine(-23, rate), m = meter(rate);
    for (let i = 0; i < s.length; i += 139) m.push(s.subarray(i, i + 139));
    const r = m.finish();
    for (const k of ['lufsM', 'lufsS', 'lufsI', 'truePeak']) near(r[k], -23);
    near(hz(r.bands.indexOf(Math.max(...r.bands))), 997, 75);
    const mono = meter(rate);
    mono.push(s, new Float32Array(rate));
    near(mono.finish().lufsI, -26.01);
  }
});

test('absolute and relative gates reject silence and a long quiet ending', () => {
  const m = meter(SR), quiet = sine(-80);
  m.push(quiet);
  assert.equal(m.finish().lufsI, null);
  const mix = meter(SR);
  for (let i = 0; i < 8; i++) mix.push(sine(-23));
  for (let i = 0; i < 8; i++) mix.push(sine(-49));
  const result = mix.finish();
  near(result.lufsI, -23, 0.12);
  near(result.lufsS, -49);
});

test('true peak finds crests between samples', () => {
  const m = meter(SR);
  const x = Float32Array.from({ length: SR }, (_, i) =>
    Math.sin(Math.PI * (i + 0.5) / 2) * Math.min(1, i / 100, (SR - i) / 100));
  near(20 * Math.log10(Math.max(...x)), -3.01);
  m.push(x);
  near(m.finish().truePeak, 0);
});

test('rolling mean in power, relative tone, and attenuation only', () => {
  const a = average(2), flat = Array(96).fill(-20);
  a.add(flat.map(() => 0));
  a.add(flat);
  a.add(flat.map(() => -40));
  near(a.read()[4], -22.967);
  const dull = flat.map((v, i) => hz(i) >= 8000 ? v - 6 : v);
  assert.equal(differences(dull, flat)[0].k, 4);
  assert.ok(differences(dull, flat)[0].delta < -3);
  const aLevel = balance(flat, -20), bLevel = balance(flat.map(x => x + 12), -8);
  assert.deepEqual(differences(aLevel, bLevel), []);
  near(balance(flat, -14)[20], -6);
  const spike = flat.map((_, i) => i === 50 ? 0 : -100);
  const smooth = balance(spike, -4);
  near(smooth[50] - smooth[51], 12.0412 * (3 * Math.log2(hz(51) / hz(50))) ** 2);
  assert.equal(balance(flat, null), null);
  assert.deepEqual(match(-18, -12), [0, -6]);
  assert.deepEqual(match(-12, -18), [-6, 0]);
  assert.deepEqual(match(null, -18), [0, 0]);
});

test('the same stereo samples as the WASM master, within 0.2 LU', async () => {
  await init(1);
  const e = await engine(JSON.parse(M.songForEngine()));
  e.call('play');
  e.midi(144, 69, 100);
  const { l, r } = e.stereo(2), m = meter(SR);
  m.push(l, r);
  const result = m.finish(), live = e.status().mix;
  assert.ok(live.lufsI > -60);
  for (const k of ['lufsM', 'lufsS', 'lufsI', 'truePeak']) near(result[k], live[k], 0.2);
});

test('offline meter receives exactly the samples of a float export', async () => {
  const { createRequire } = await import('node:module');
  const { readFileSync } = await import('node:fs');
  const require = createRequire(import.meta.url);
  require('../ui/export-core.js');
  require('../ui/export-page.js');
  const read = name => readFileSync(new URL('../ui/' + name, import.meta.url));
  const X = window.S88Export;
  const roms = { wasm: read('s88engine.wasm'),
    tables: { json: read('tables.json').toString(), buf: read('tables.wav') } };
  const open = () => X.openEngine(require('../ui/s88engine.js'), roms, SR);
  await init(1);
  const song = structuredClone(M.song);
  song.sections = [{ ...song.sections[0], bars: 1, repeat: 1 }];
  song.tracks[0].patterns[0].notes = [M.note({ s: 0, n: 50, l: 16, v: 100 })];
  const job = window.S88ExportPage.plan(song, { format: '32f', tail: 0 });
  const file = await X.render(await open(), job);
  const bytes = await new Blob(file.files[0].parts.slice(1)).arrayBuffer();
  const samples = new Float32Array(bytes), m = meter(SR);
  let k = 0;
  const offline = await X.render(await open(), { ...job, mix: false }, {
    samples(l, r) {
      m.push(l, r);
      for (let i = 0; i < l.length; i++) {
        assert.equal(l[i], samples[k++]);
        assert.equal(r[i], samples[k++]);
      }
    }
  });
  assert.equal(offline.files.length, 0);
  assert.equal(k, samples.length);
  assert.ok(m.finish().lufsI > -65);
});

test('local decode, gain ramps, loop start and monitor reset without a browser', async () => {
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const channel = sine(-12);
  const buffer = { numberOfChannels: 1, duration: 1, sampleRate: SR,
    getChannelData: () => channel };
  const gain = value => ({
    gain: { value, cancelAndHoldAtTime() {},
      linearRampToValueAtTime(v, at) { assert.ok(at > 0); this.value = v; } },
    connect(out) { return out; }, disconnect() {}
  });
  const bus = { mine: gain(1), reference: gain(0), release() {} };
  let reset, offset, source;
  const ctx = { currentTime: 0, createBuffer: () => buffer,
    decodeAudioData: async () => buffer, createGain: () => gain(1),
    createBufferSource: () => source = { ...gain(1),
      start(_, when) { offset = when; }, stop() { this.onended(); } } };
  // Simulate opening a fresh page with only the private store carried over.
  const store = new Map(), commands = [];
  const indexedDB = {
    open(name) {
      assert.equal(name, 'stellate88_reference');
      const q = { result: { close() {}, transaction() {
        const tx = { objectStore: () => ({
          get: key => ({ result: store.get(key) }),
          put: (value, key) => ({ result: store.set(key, value) }),
          delete: key => ({ result: store.delete(key) })
        }) };
        queueMicrotask(() => tx.oncomplete());
        return tx;
      } } };
      queueMicrotask(() => q.onsuccess());
      return q;
    }
  };
  const win = { indexedDB,
    S88: { status: { mix: { lufsI: -18 } }, song: { bpm: 120 },
      heardSteps: () => 2, tempoMap: () => null },
    S88Rooms: {}, S88App: { referenceMath: A.referenceMath, reference: { current: () => null } },
    S88Takes: { kept: async () => new Map() },
    S88Web: { context: () => ctx, compare(fn) { reset = fn; return bus; } },
    S88C: { exec(id, args = {}) { commands.push([id, args]); return monitor.choose(args); } }
  };
  const file = new URL('../ui/room-reference-audio.js', import.meta.url);
  const boot = () => runInNewContext(readFileSync(file, 'utf8'), {
    window: win, document: { hidden: false }, clearTimeout, setTimeout
  });
  boot();
  const monitor = win.S88Rooms.referenceAudio({ playing: () => true }, null, () => {});
  assert.equal(await monitor.file({ name: 'private', arrayBuffer: async () => null }), true);
  assert.deepEqual(commands, [['reference.choose', {}]]);
  assert.equal(monitor.compare({}), true);
  near(offset, 0.25);
  near(bus.mine.gain.value, 0);
  near(bus.reference.gain.value, 10 ** (-6 / 20));
  reset();
  near(bus.mine.gain.value, 1);
  near(bus.reference.gain.value, 0);
  assert.equal(monitor.loop({ from: 1, to: 0 }), false);
  assert.ok(await monitor.loop({ from: 0.4, to: 0.9 }));
  monitor.compare({});
  near(offset, 0.4);
  near(source.loopEnd, 0.9);
  monitor.close();
  assert.equal(monitor.record, null, 'closing drops the decoded buffer');
  near(bus.mine.gain.value, 1);
  near(bus.reference.gain.value, 0);
  assert.equal(store.size, 1);
  const reopened = win.S88Rooms.referenceAudio({ playing: () => true }, null, () => {});
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(reopened.record.name, 'private');
  assert.equal(reopened.record.from, 0.4);
  assert.equal(reopened.on, false);
  assert.equal(await reopened.clear(), true);
  assert.equal(store.size, 0);
  assert.equal(reopened.record, null);
  reopened.close();
});
