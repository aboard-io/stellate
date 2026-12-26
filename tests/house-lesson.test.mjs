// The house lesson's ear (ui/house-ear.js): the song is what was written, and every remark's own fix answers it.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), H = require('../ui/house-ear.js');
globalThis.window ??= {};
require('../ui/model.js');
const M = globalThis.window.S88, patches = require('../ui/presets/patches.json'), kits = require('../ui/presets/kits.json');
const find = (l, n, k) => { const p = l.find(x => x.name === n); assert.ok(p, 'no preset ' + n); return p[k]; };
const make = { blank: () => M.initSong(4), patch: n => find(patches, n, 'patch'), kit: n => find(kits, n, 'kit') };

// every sound on offer is there, and the kit's pads are the ones the lesson writes
for (const l of ['bass', 'chords', 'hook']) for (const n of Object.values(H.SOUND[l])) make.patch(n);
assert.deepEqual(make.kit(H.SOUND.kit).slice(0, 5).map(p => p.name), ['CLUB KICK', 'CLUB SNARE', 'CLUB CLAP', 'CLUB HAT', 'CLUB OPEN']);

// the bass: A1, its octave, and the same shape on each other chord stays in the key
assert.equal(H.bassNote(0, 'A', 0), 33); assert.equal(H.bassNote(7, 'A', 0), 45); assert.equal(H.bassNote(4, 'A', 0), 40);
for (const c of Object.keys(H.SECOND)) for (const deg of H.BASS_ROWS) assert.ok('ABCDEFG'.includes(H.letter(H.bassNote(deg, c, 0))), c + deg);
assert.equal(H.letter(H.bassNote(4, 'F', 0)), 'C');

// what a musician found wrong with the first version of this lesson, and may not come back
const ids = (x, k) => H.listen({ ...H.blank(), kick: H.fill(H.BEATS), ...x }, k).map(r => r.id);
assert.ok(!ids({ bass: { 2: 7, 6: 0 } }, 'bass').includes('bass-first'), 'a high A is home too');
assert.ok(ids({ bass: { 0: 0, 8: 0 } }, 'time').includes('bass-kick'), 'a bass that is all on the kick is not in the gaps');
assert.ok(!ids({ bass: { 2: 0 } }, 'time').includes('bass-off'), 'one note does not answer every kick');
assert.ok(ids({ plan: { ...H.PLAN, kick: [1, 1, 1, 1, 1, 0] } }, 'plan').includes('plan-floor'), 'a kick that never returns is not a break');
assert.ok(!ids({ colour: 'seventh', hook: { 0: 76, 2: 77, 3: 79 } }, 'hook').includes('hook-rub'), 'a passing note is spice');
assert.ok(ids({ colour: 'seventh', hook: { 0: 76, 4: 77 } }, 'hook').includes('hook-rub'), 'a held one is not');
for (const c of Object.keys(H.SECOND)) for (const deg of H.BASS_ROWS) assert.notEqual((H.bassNote(deg, c, 0) - H.bassNote(0, c, 0)) % 12, 6, 'a tritone over ' + c);

// taking the advice at every step writes a whole track, and no remark is left that its own fix does not answer
let d = H.blank();
for (const k of ['kick', 'clap', 'hats', 'time', 'bass', 'chords', 'second', 'hook', 'plan'])
  for (let i = 0; ; ++i) {
    assert.ok(i < 8, k + ' never satisfied');
    const r = H.listen(d, k).find(x => x.fix); if (!r) break;
    const was = JSON.stringify(d); d = r.fix(d);
    assert.notEqual(JSON.stringify(d), was, r.id + ' changes nothing');
    assert.ok(!H.listen(d, k).some(x => x.id === r.id), r.id + ' is still said');
  }
assert.ok(H.review(d).every(x => x.good));

// any draft at all makes a song and is heard without a fault
let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n, some = (v, p) => Object.fromEntries([...Array(16).keys()].filter(() => rnd(100) < p).map(s => [s, v()]));
const pick = o => Object.keys(o)[rnd(Object.keys(o).length)];
for (let i = 0; i < 400; ++i) {
  const x = { ...H.blank(), swing: [50, 56, 62][rnd(3)], kick: some(() => 1, 30), clap: some(() => 1, 20), open: some(() => 1, 20), closed: some(() => 1, 50),
    bass: some(() => H.BASS_ROWS[rnd(6)], 40), bassUp: rnd(3) - 1, colour: ['', ...Object.keys(H.COLOUR)][rnd(4)], stab: some(() => 1, 30), second: ['', ...Object.keys(H.SECOND)][rnd(6)],
    hook: some(() => H.HOOK_ROWS[rnd(8)], 30), hookUp: rnd(3) - 1, answer: ['same', 'home', 'rest'][rnd(3)], bassSound: pick(H.SOUND.bass), chordSound: pick(H.SOUND.chords), hookSound: pick(H.SOUND.hook) };
  for (const r of H.review(x)) if (r.fix) r.fix(x);
  for (const step of [0, 3, 6, 9, undefined]) {
    const s = H.song(x, make, { step });
    assert.deepEqual(s.tracks.map(t => t.mode === 3), [true, true, true, false, false, false]); // (the drums are drums, whatever song it began from)
    for (const t of s.tracks) for (const n of t.patterns[0].notes) assert.ok(n.s >= 0 && n.s + n.l <= 32 && n.l > 0 && n.n >= 0 && n.n < 128, JSON.stringify(n));
    assert.equal(s.sections.reduce((a, b) => a + b.bars, 0), step == null ? 48 : 2);
  }
}
console.log('house lesson: the ear and the song');
