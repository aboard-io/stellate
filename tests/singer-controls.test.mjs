import test from 'node:test';
import assert from 'node:assert/strict';
import { start, patchOf } from '../tools/sing/engine/hear.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };

async function open(patch, { mode = 0, cards, notes = [] } = {}) {
  const e = await start({ cards });
  const song = { v: 5, bpm: 120, mix: { gain: 1, glue: 0, tape: 0 },
    tracks: [{ mode, level: 80, midiCh: 1, patch, patterns: [{ name: 'A', len: 32, notes }] }] };
  assert(e.call('setSong', JSON.stringify(song)));
  e.process(4800);
  return e;
}
const energy = x => x.reduce((s, a) => s + a * a, 0);
const difference = (x, y) => 10 * Math.log10(energy(x.map((a, i) => a - y[i])) / Math.max(energy(x), energy(y)));

test('Neural Breath has two audible halves', async () => {
  async function take(breath) {
    const patch = structuredClone(bank.find(p => p.name === 'Soprano, sung').patch);
    Object.assign(patch.ops[0], { engine: 4, breath });
    const e = await open(patch, { cards: ['vox-ml'], notes: [{ s: 1, n: 64, l: 8, v: 100, w: 'shine' }] });
    e.call('play');
    return e.process(72000)[0];
  }
  const middle = await take(50);
  for (const b of [0, 100]) {
    const db = difference(middle, await take(b));
    assert(db > -30, 'Breath ' + b + ' vs 50, ' + db + ' dB');
  }
});

test('the coda follows the same filter after a short or long carrier release', async () => {
  async function tail(r, mode) {
    const patch = patchOf({ phrasing: 0, env: { a: 1, d: 0, s: 100, r } });
    Object.assign(patch, { filter: 1, cut: 25, fenv: 90, menv: { a: 1, d: 10, s: 100, r: 600 },
      mod: [{ src: 2, dst: 'CUTOFF', amt: 30 }] });
    const e = await open(patch, { mode, notes: [{ s: 0, n: 64, v: 95, l: 6, w: 'streams' }] });
    e.midi(0x90, 64, 95);
    e.process(48000);
    e.midi(0x80, 64, 0);
    e.process(6240);
    assert(e.call('setValues', [[['tracks', 0, 'patch', 'cut'], 48]]));
    return e.process(9600)[0];
  }
  for (const mode of [0, 1]) {
    const x = await tail(50, mode), y = await tail(1000, mode);
    assert(energy(y) > 1e-6 && difference(x, y) < -90);
  }
});

/** a choir of three on the tune, a part under it and the first at SINGS @param {number} sings */
const trio = sings => [{ sings }, { sings: 1 }, { sings: -4 }];
/** the operator with FIELD at V, and the edit that puts it at TO. A member's part is a value of its own
 * @param {string} field @param {number} v */
const put = (field, v) => field === 'members' ? { members: trio(v) } : { members: trio(5), [field]: v };
const at = (/** @type {string} */ field) => field === 'members' ? ['members', 0, 'sings'] : [field];
test('an edit reaches a note already scheduled ahead', async () => {
  async function take(field, initial, target, n) {
    const e = await open(patchOf({ choir: 3, phrasing: 0, ...put(field, initial) }), {
      notes: [{ s: 12, n, l: 6, v: 95, w: 'moon' }] });
    e.call('play');
    e.process(4800);
    assert(e.call('setValues', [[['tracks', 0, 'patch', 'ops', 0, ...at(field)], target]]));
    return e.process(108000)[0];
  }
  // A low note needs automatic octave placement only at zero transpose.
  for (const [field, from, to, n] of [['members', 1, 5, 64], ['choir', 1, 3, 64], ['singCoarse', 0, 12, 47]]) {
    const x = await take(field, from, to, n), y = await take(field, to, to, n);
    assert(energy(y) > 1e-6 && difference(x, y) < -90, field);
  }
});

/** @type {[route: string, field: string, from: number, to: number][]} */
const queued = [
  ['own', 'vowel', 0, 100], ['own', 'choir', 2, 8],
  ['wordsFrom', 'members', 1, 5], ['playsInto', 'members', 1, 5],
];
for (const [route, field, from, to] of queued) test(`a queued ${route} syllable uses the new ${field}`, async () => {
  async function take(initial) {
    const e = await start();
    const note = { s: field === 'vowel' ? 2 : 6, n: 64, l: 5, v: 95, w: 'shine' };
    const track = (notes, patch) => ({ mode: 0, level: 80, patch, patterns: [{ name: 'A', len: 32, notes }] });
    const lead = track([note], patchOf({ choir: 3, phrasing: 0, ...put(field, initial) }));
    const tracks = [lead];
    if (route === 'wordsFrom') {
      tracks.unshift({ ...track([note], patchOf()), level: 0 });
      lead.wordsFrom = 0;
      lead.patterns[0].notes = [{ ...note, w: undefined }];
    } else if (route === 'playsInto') {
      lead.patterns[0].notes = [];
      tracks.push({ ...track([note], {}), playsInto: 0 });
    }
    assert(e.call('setSong', JSON.stringify({ v: 5, bpm: 120, tracks })));
    e.process(4800);
    e.call('play');
    e.process(4800);
    assert(e.call('setValues', [[['tracks', tracks.indexOf(lead), 'patch', 'ops', 0, ...at(field)], to]]));
    // The leading consonant may already have begun. Compare the vowel from
    // 100 ms past its beat in that case.
    const x = e.process(72000)[0];
    return field === 'vowel' ? x.subarray(12000) : x;
  }
  const x = await take(from), y = await take(to);
  assert(energy(y) > 1e-6 && difference(x, y) < -90, String(difference(x, y)));
});
