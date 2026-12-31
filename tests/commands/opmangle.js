// An operator's MANGLE tab (docs/STELLATE88.md 30): each operator card (A to D) has SOUND and MANGLE tabs; the MANGLE tab
// holds that operator's own chain, edited with the strip NOTES edits a pattern's chain with (the same mangle commands,
// with { op: k }), every edit one undo step. With a chain the operator plays its mangled notes as a layer, lifted out of
// the algorithm (drawn so, its card says A LAYER). A has one too; not on a drum track, nor on an OFF operator.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, D = window.S88D, LO = V.lo, S = window.S88Schema;
  const T = {};
  const trackOfMode = mode => M.song.tracks.findIndex(t => (t.mode === 2 ? 1 : t.mode) === mode);
  const ops = () => V.patch().ops;

  T['opmangle: the band\'s planner counts a layer\'s notes from its chain (ECHO repeats, ARP steps, ROLL counts), never fewer than one a note'] = async () => {
    const B = M.band, osc = (o) => Object.assign(D.initOp(), { type: 'OSC', env: { a: 2, d: 300, s: 80, r: 100 } }, o);
    const patchOf = ops => Object.assign(D.initPatch(), { ops }), n = x => ({ s: 0, n: x, l: 4, v: 100 });
    const song = pt => ({ bpm: 120, sections: [{ scene: 'a', bars: 1 }], scenes: [{ id: 'a', pats: [0] }], tracks: [{ mode: 0, patch: pt, patterns: [{ len: 16, notes: [n(60), n(64), n(67)] }] }] });
    const mg = (type, p) => [{ type, on: 1, p }];
    const plain = B.budget(song(patchOf([osc({ unison: 2 }), osc({}), osc({}), osc({ type: 'OFF' })]))).peak;
    const echo = B.budget(song(patchOf([osc({ unison: 2, mangles: mg('ECHO', { time: 2, repeats: 3, decay: 40, pitch: 0 }) }), osc({}), osc({}), osc({ type: 'OFF' })]))).peak;
    const roll = B.budget(song(patchOf([osc({ unison: 2, mangles: mg('ROLL', { chance: 100, count: 2, decay: 30 }) }), osc({}), osc({}), osc({ type: 'OFF' })]))).peak;
    assert.strictEqual(plain, 3 * (4 + 1), 'three notes of four slots, and each its filter (section 22.10)');
    assert.strictEqual(echo, 3 * 2 + 2 * 8, 'the echo layer: 3 notes and 3 repeats each, its eight voices at most (' + echo + ')');
    assert.strictEqual(roll, 3 * 2 + 2 * 6, 'the ratchet layer: each note twice (' + roll + ')');
    const arp = B.budget(song(patchOf([osc({ unison: 2, env: { a: 2, d: 300, s: 80, r: 250 }, mangles: mg('ARP', { mode: 0, rate: 1, oct: 2, gate: 60 }) }), osc({}), osc({}), osc({ type: 'OFF' })]))).peak;
    assert.strictEqual(arp, 3 * 2 + 2 * 3, 'the arpeggio layer: a note a sixteenth, its 250 ms tail over two more (' + arp + ')');
    const both = B.budget(song(patchOf([osc({ unison: 2, mangles: mg('ROLL', { chance: 100, count: 2, decay: 30 }) }), osc({ mangles: mg('ECHO', { time: 2, repeats: 1, decay: 40, pitch: 0 }) }), osc({}), osc({ type: 'OFF' })]))).peak;
    assert.strictEqual(both, 3 * 1 + 2 * 6 + 1 * 6, 'two layers side by side, each its own (' + both + ')');
  };
  return T;
};
