// RESAMPLE TO CUBE (docs/STELLATE88.md section 46), against the real engine (WebAssembly): a POLY track's sound made a
// cube (32 notes rendered a slice at a time), the cube in song.cubes and among the table sets (8 x 4 x 8, its pictures
// from the engine), its sound on a new track wired (KEY to X, VELOCITY to Y, the operator's MORPH envelope through Z), one undo step;
// an AUDIO take's selection made one too; the song file carries the cube; MEMORY counts it; the lints on TABLE and AUDIO.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, L } = H, C = window.S88C, S = window.S88Schema, Doc = window.S88Doc, D = window.S88D;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const json = o => JSON.stringify(o);
  // a WAV of n frames: a plucked 196 Hz note, its upper partials dying first
  const wav = n => {
    const b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
    b.writeUInt32LE(44100, 24); b.writeUInt32LE(44100 * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
    for (let i = 0; i < n; ++i) { const t = i / 44100; let v = 0; for (let h = 1; h <= 10; ++h) v += Math.sin(2 * Math.PI * 196 * h * t) / h * Math.exp(-t * 0.5 * h); v = Math.round(v * 9000); b.writeInt16LE(v, 44 + i * 4); b.writeInt16LE(v, 46 + i * 4); }
    return b.toString('base64');
  };

  T['cube: RESAMPLE TO CUBE makes the track\'s sound a cube, a set the TABLE operators play, its sound wired on a new track, one undo step; an AUDIO selection too; the file carries it'] = async () => {
    const start = V.clone(M.song), t = M.song.tracks.findIndex(x => x.mode === 0), n0 = M.song.tracks.length;
    if (n0 >= V.maxTracks()) { V.selectTrack(n0 - 1); C.exec('track.remove'); }
    const nt = M.song.tracks.length;
    V.selectTrack(t); H.page('sample'); H.frames(1);
    assert(H.hit('sm.cube'), 'RESAMPLE TO CUBE on SAMPLE, beside RESAMPLE');
    const before = json(M.song), steps = Doc.history.length;
    await C.exec('table.cube');
    const cubes = M.song.cubes || []; assert.strictEqual(cubes.length, 1, 'a cube in the song');
    const cb = cubes[0]; assert(cb.media > 0 && /CUBE/.test(cb.name) && json(cb.dims) === '[8,4,8]', 'its name, its media, 8 x 4 x 8: ' + json(cb));
    assert.deepStrictEqual(S.validate(M.song), []);
    assert.strictEqual(Doc.history.length, steps + 1, 'one undo step');
    const nu = M.song.tracks[nt]; assert(nu && nu.mode === 0, 'its sound on a new track');
    const op = nu.patch.ops[0]; assert(op.type === 'TABLE' && op.table === cb.name, 'a TABLE operator on the cube');
    const routes = nu.patch.mod.filter(r => r.amt).map(r => [r.src, r.dst, r.amt]);
    assert.deepStrictEqual(routes, [[6, 5, 29], [5, 21, 100]], 'KEY to X, VELOCITY to Y');
    const mo = op.morph; assert(mo && mo.on && mo.mode === 'ENV' && mo.axis === 'Z' && mo.depth === -100, 'the MORPH envelope walks Z: ' + json(mo));
    const take = M.takes.find(x => x.id === cb.media); assert(take && take.kind === 'CUBE' && take.bytes === 256 * 1024 * 2, 'the cube in the store: ' + json(take));
    // among the table sets, read-only, its shape and (once the engine answers) its pictures
    let set = D.tableSets(M.song).find(s => s.name === cb.name); assert(set && set.rom && set.cube && set.frames.length === 256, 'among the sets');
    for (let i = 0; i < 6; ++i) { D.tableSets(M.song); await H.tick(2); }
    set = D.tableSets(M.song).find(s => s.name === cb.name);
    assert(set.frames.some(f => f.some(v => Math.abs(v) > 0.2)), 'its pictures from the engine');
    assert.deepStrictEqual(V.tableDims(set), [8, 4, 8], 'its shape');
    U.table.set = D.tableSets(M.song).findIndex(s => s.name === cb.name); V.selectTrack(nt); U.op = 0; H.page('sound'); C.exec('go.table'); assert.strictEqual(U.page, 'table');
    H.frames(1); lints('TABLE with the cube'); // (RESAMPLE TO CUBE has one home: SAMPLE)
    // undo takes both out; redo puts both back
    V.undo(); assert.strictEqual(json(M.song), before, 'one undo takes the cube and its track out');
    V.redo(); assert.strictEqual(M.song.cubes.length, 1); assert.strictEqual(M.song.tracks.length, nt + 1);
    // the tally: MEMORY counts it
    const R = await M.call('budget'); assert(R.kinds && R.kinds.cubes === 256 * 1024 * 2 && (R.items || []).some(x => x.kind === 'cubes' && x.name === take.name), 'MEMORY counts the cube: ' + json(R.kinds));
    // the song file carries it under a new id, the same bytes
    assert(L.mediaOf(M.song).includes(cb.media), 'the file\'s media include the cube');
    const h0 = await M.call('audioHash', cb.media), back = await L.songFromPNG(await L.songPNG());
    assert(back.cubes[0].media > 0 && back.cubes[0].media !== cb.media && await M.call('audioHash', back.cubes[0].media) === h0, 'the file\'s cube back under a new id, the same bytes');
    // an AUDIO take's selection as a cube
    Doc.load(start); H.frames(1);
    const a = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(a); C.exec('track.mode', { v: 3 }); H.page('audio');
    const id = await M.audioImport(wav(44100 * 2), 'PLUCK'); await M.refreshTakes(); C.exec('audio.place', { id });
    C.exec('audio.select', { from: 0, to: 60000 });
    for (let i = 0; i < 3; ++i) { H.frames(1); await H.tick(2); }
    assert(H.hit('au.cube'), 'CUBE on AUDIO'); lints('AUDIO with CUBE');
    await C.exec('audio.cube');
    assert.strictEqual((M.song.cubes || []).length, 1, 'the selection a cube'); assert(/PLUCK CUBE/.test(M.song.cubes[0].name), M.song.cubes[0].name);
    assert.strictEqual(V.errors.length, 0);
    Doc.load(start); H.frames(1);
  };
  return T;
};
