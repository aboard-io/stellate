// An operator's MANGLE tab (docs/STELLATE88.md 30): each operator card (A to D) has SOUND and MANGLE tabs; the MANGLE tab
// holds that operator's own chain, edited with the strip NOTES edits a pattern's chain with (the same mangle commands,
// with { op: k }), every edit one undo step. With a chain the operator plays its mangled notes as a layer, lifted out of
// the algorithm (drawn so, its card says A LAYER). A has one too; not on a drum track, nor on an OFF operator. A version 3
// song's MANGLE operator loads as its chain on the operator to its left. LO-RES's OPERATOR view has the tabs too.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, D = window.S88D, LO = V.lo, S = window.S88Schema;
  const T = {};
  const trackOfMode = mode => M.song.tracks.findIndex(t => (t.mode === 2 ? 1 : t.mode) === mode);
  const ops = () => V.patch().ops;

  T['opmangle: a version 3 song\'s MANGLE operator loads as its chain on the operator to its left, the socket OFF (as the engine migrates it)'] = async () => {
    const arp = { type: 'ARP', on: 1, p: { mode: 0, rate: 1, oct: 1, gate: 60 } }, roll = { type: 'ROLL', on: 1, p: { chance: 30, count: 2, decay: 20 } };
    const o = (type, extra) => Object.assign({ type, level: 100 }, extra || {});
    const v3 = { v: 3, name: 'OLD', tracks: [
      { name: 'P', mode: 0, patch: { ops: [o('FM'), o('MANGLE', { mangles: [arp] }), o('OSC'), o('MANGLE', { mangles: [roll] })] }, patterns: [{ len: 16 }],
        sounds: [{ name: 'Q', patch: { ops: [o('MANGLE', { mangles: [arp] }), o('OSC'), o('OFF'), o('MANGLE', { mangles: [roll] })] } }] },
      { name: 'D', mode: 3, kit: [{ ops: [o('DRUM'), o('MANGLE', { mangles: [arp] }), o('OFF'), o('OFF')] }], patterns: [{ len: 16 }] },
      { name: 'S', mode: 0, patch: { ops: [o('OSC', { mangles: [roll] }), o('OSC'), o('MANGLE', { mangles: [] }), o('OFF')] }, patterns: [{ len: 16 }] }],
      scenes: [{ id: 's1', pats: [0, 0, 0] }], sections: [{ scene: 's1', bars: 1 }] };
    const s = S.migrateRaw(v3), P = s.tracks[0].patch.ops, Q = s.tracks[0].sounds[0].patch.ops;
    assert.strictEqual(s.v, 4);
    assert.deepStrictEqual(P.map(x => x.type), ['FM', 'OFF', 'OSC', 'OFF'], 'the sockets OFF');
    assert.deepStrictEqual(P[0].mangles, [arp], 'B\'s chain on A'); assert.deepStrictEqual(P[2].mangles, [roll], 'D\'s on C');
    assert(P[1].mangles === undefined && P[3].mangles === undefined, 'no chain left on the sockets');
    assert.deepStrictEqual(Q.map(x => x.type), ['OFF', 'OSC', 'OFF', 'OFF'], 'a track sound\'s too');
    assert(Q.every(x => x.mangles === undefined), 'a MANGLE in A, and one beside OFF, did nothing: no chain');
    assert.strictEqual(s.tracks[1].kit[0].ops[1].type, 'OFF'); assert(s.tracks[1].kit[0].ops[0].mangles === undefined, 'a pad\'s did nothing either');
    assert.deepStrictEqual(s.tracks[2].patch.ops[0].mangles, [roll], 'another operator\'s chain left as it is'); assert(s.tracks[2].patch.ops[2].mangles === undefined, 'an empty MANGLE leaves none');
    assert.deepStrictEqual(S.migrateRaw(s), s, 'idempotent');
    // a sound kept before version 4 loads the same way (M.patch, the library's)
    const kept = M.patch({ ops: [o('PLUCK'), o('PLUCK'), o('MANGLE', { mangles: [roll] })] });
    assert.deepStrictEqual(kept.ops.map(x => x.type), ['PLUCK', 'PLUCK', 'OFF', 'OFF']); assert.deepStrictEqual(kept.ops[1].mangles, [roll], 'a kept sound\'s chain on B');
  };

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
