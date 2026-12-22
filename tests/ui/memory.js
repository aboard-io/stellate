// The MEMORY page (docs/STELLATE88.md section 45), against the real engine's tally (the harness sends it 'budget'): the
// gauge on the top bar opens the page; the ROM and RAM bars and the ROM cards' slots; cubes in RAM; a limit on the
// song's memory, and what does not fit it said plainly; the lints.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, S = window.S88Schema, Doc = window.S88Doc, O = window.S88Ops;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  // (the song committed to the engine first, on the screen's clock; then the engine's own answer, and the page's copy refreshed)
  const tally = async () => { H.wait(500); await H.tick(4); const R = await M.call('budget'); V.budgetAsk(); H.frames(1); for (let i = 0; i < 4; ++i) await H.tick(2); H.frames(1); return R; };

  T['memory: the gauge opens MEMORY; ROM and RAM as they fill; what does not fit the song\'s limit is said'] = async () => {
    C.exec('memory.view', { value: 0 }); // (the stores: a walk may have left CPU or SYSTEM)
    const start = V.clone(M.song), song = V.clone(M.song); delete song.limits; Doc.load(song);
    H.page('arrange'); H.frames(1);
    assert(H.hit('t.budget'), 'the gauge is on the top bar');
    H.clickId('t.budget'); assert.strictEqual(U.page, 'memory', 'it opens MEMORY');
    let R = await tally();
    assert(R.rom > 0 && R.romUsed > 0 && Array.isArray(R.items) && Array.isArray(R.cards), 'the engine\'s tally, item by item: ' + Object.keys(R));
    assert.strictEqual(R.ram, M.BUDGET.ram, 'a song without a limit has it all, the same number on both sides'); assert.strictEqual(R.pool, M.BUDGET.pool);
    H.frames(1); ['mem.rom', 'mem.ram', 'mem.gm', 'mem.archive'].forEach(id => assert(H.hit(id), id + ' is drawn'));
    assert(!H.hit('mem.without'), 'nothing that does not fit: not drawn');
    lints('MEMORY');
    // three cubes of 1 MB in RAM. A take is not counted: it has a room of its own
    const pcm = Buffer.alloc(1 << 20); for (let i = 0; i < 1 << 19; ++i) pcm.writeInt16LE(Math.round(Math.sin(i / 7) * 8000), i * 2);
    const cubes = []; for (const name of ['CUBE A', 'CUBE B', 'CUBE C']) cubes.push({ name, media: await M.call('audioPut', 0, { kind: 'CUBE', name, pts: 1024, dims: [8, 8, 8] }, pcm.toString('base64')), dims: [8, 8, 8] });
    assert(cubes.every(q => q.media > 0), 'three cubes'); await M.refreshTakes(); Doc.dispatch([O.set(['cubes'], cubes)], { label: 'CUBES' }); assert.deepStrictEqual(S.validate(M.song), []);
    R = await tally();
    const it = R.items.find(x => x.name === 'CUBE C'); assert(it && it.store === 'ram' && it.kind === 'cubes', 'a cube in RAM: ' + JSON.stringify(it));
    assert(R.takes && R.takes.room > 1e8 && R.kinds.audio === undefined, 'the takes have their own room'); assert(!R.unloaded.length, 'all loaded');
    lints('MEMORY with cubes');
    // a limit of 2 MB: the last cube is not loaded, and the page says so
    C.exec('limits.set', { key: 'memory', value: 2048 }); R = await tally();
    assert.strictEqual(R.ram, 2 << 20); assert(R.unloaded.some(u => u.id === cubes[2].media), 'under the limit the last is not loaded'); H.frames(1);
    assert(H.hit('mem.without') && H.texts.some(x => /NOT LOADED/.test(x.s)) && H.texts.some(x => /CUBE C/.test(x.s) && /SILENT/.test(x.s)), 'the page says what is not loaded');
    lints('MEMORY with a cube that does not fit');
    // (LO-RES's MEMORY card is drawn and linted by the LO-RES walk, tests/ui/lores.js)
    assert.strictEqual(V.errors.length, 0);
    Doc.load(start); H.frames(1);
  };
  return T;
};
